import {DAY,PERIOD} from '../shared/types'
import {byId} from '../shared/catalog'
import {type Env,type Job,stmt} from './env'
import {sourceIndex,sources,type Source} from './ingestion/sources'
import {fetchFeed} from './ingestion/feed'
import {acled,gdelt} from './ingestion/structured'
import {makeCandidate,relate,type Candidate} from './ingestion/extract'
import {storeCandidates} from './ingestion/record'
import {initCatalog,storeBundle,writeSimulation} from './storage'
import {rollup} from './intelligence/rollup'
import {publish} from './realtime/hub'
import {planAlerts,deliver,cleanExpired,purgeSignups} from './alerts/dispatch'
export const enabled=(s:Source,env:Env)=>env.LIVE_FEEDS==='true'&&(s.kind!=='acled'||!!env.ACLED_EMAIL&&!!env.ACLED_PASSWORD)
const minute=60000
export async function schedule(env:Env,at:number){
  const tick=Math.floor(at/minute)*minute
  const full=tick%PERIOD===0||!(await env.DB.prepare("SELECT 1 FROM ingest_runs LIMIT 1").first())
  await initCatalog(env,at)
  const due=sources.filter(s=>(full||s.fast)&&enabled(s,env)&&(s.kind!=='acled'||tick%(6*3600000)===0))
  const run=await stmt(env,`INSERT INTO ingest_runs(tick,scheduled,expected) VALUES(?,?,?)
    ON CONFLICT(tick) DO UPDATE SET scheduled=excluded.scheduled,expected=excluded.expected,rollup_started=NULL,finished=NULL WHERE enqueued IS NULL OR (expected=0 AND excluded.expected>0) RETURNING tick`,tick,at,due.length).first()
  if(!run)return
  if(full){
    const aligned=Math.floor(tick/PERIOD)*PERIOD
    await writeSimulation(env,aligned)
    await publish(env,{kind:'data',checked:tick,ids:['strait'],eventIds:['mock-'+aligned]}).catch(()=>{})
  }
  due.sort((a,b)=>Number(!!b.fast)-Number(!!a.fast))
  for(let i=0;i<due.length;i+=95)
    await env.POLL.sendBatch(due.slice(i,i+95).map(s=>({body:{kind:'poll' as const,id:s.id,tick}})))
  // If a task fails repeatedly, publish a partial roll-up before the next cycle.
  await env.POLL.send({kind:'rollup',tick},{delaySeconds:due.length?(full?115:44):0})
  await stmt(env,'UPDATE ingest_runs SET enqueued=? WHERE tick=?',Date.now(),tick).run()
  await purgeSignups(env,at)
  if(tick%3600000===0)await cleanExpired(env,at)
}
export type FeedStatus={id:string;last_check:number;last_success?:number;etag?:string;modified?:string;counts:string;latest_key?:string;status:string;note?:string}
async function ingest(env:Env,source:Source,tick:number,prev:FeedStatus|null){
  let rows:Candidate[]=[],etag:string|undefined,modified:string|undefined
  let unchanged=false,stale=false
  const at=Date.now()
  if(source.kind==='gdelt'){
    const result=await gdelt(source,at,prev?.etag)
    rows=result.rows;unchanged=!!result.unchanged;etag=result.etag
  }else if(source.kind==='acled'){
    rows=(await acled(env,source,at)).rows
  }else{
    const pack=await fetchFeed(source,at,prev??{})
    unchanged=!!pack.unchanged;etag=pack.etag;modified=pack.modified
    stale=!!pack.latest&&at-pack.latest>7*DAY
    rows=await Promise.all(pack.rows.flatMap(entry=>relate(source,entry).map(c=>makeCandidate(c,source,entry,at))))
  }
  const counts:Record<string,number>=unchanged&&prev?JSON.parse(prev.counts):{}
  for(const row of rows)counts[row.c.id]=(counts[row.c.id]??0)+1
  const result=await storeCandidates(env,source,rows,at)
  const status=stale||unchanged&&prev?.status==='stale'?'stale':'ok'
  const note=status==='stale'?'No recent articles':result.note||null
  await stmt(env,`INSERT INTO sources(id,last_check,last_success,status,note,etag,modified,counts,latest_key) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET last_check=excluded.last_check,last_success=excluded.last_success,status=excluded.status,
    note=excluded.note,etag=excluded.etag,modified=excluded.modified,counts=excluded.counts,latest_key=coalesce(excluded.latest_key,sources.latest_key)
    WHERE sources.last_check<=excluded.last_check`,source.id,tick,at,status,note,unchanged?prev?.etag??null:etag??null,unchanged?prev?.modified??null:modified??null,JSON.stringify(counts),result.latestKey??null).run()
  return {status,updated:result.conflicts,events:result.ids}
}
export async function pollSource(env:Env,id:string,tick:number){
  const source=sourceIndex.get(id)
  if(!source||!enabled(source,env))return
  const existing=await stmt(env,'SELECT 1 FROM ingest_tasks WHERE tick=? AND feed_id=?',tick,id).first()
  if(existing)return
  const prev=await stmt(env,'SELECT * FROM sources WHERE id=?',id).first<FeedStatus>()
  let status='ok'
  if(!prev||prev.last_check<tick){
    try{
      const changed=await ingest(env,source,tick,prev)
      status=changed.status
      if(changed.updated.length)await publish(env,{kind:'data',checked:tick,ids:changed.updated,eventIds:changed.events.slice(0,40)}).catch(()=>{})
    }catch(error){
      const reason=error instanceof Error?error.message:''
      if(/D1_|R2_|too many subrequests|internal error/i.test(reason))throw error
      const msg=/^(HTTP \d{3}|ACLED HTTP \d{3}|Authorization HTTP \d{3}|No RSS or Atom content|Unsupported feed|Unusable article dates|Body too large|Invalid GDELT manifest|Unexpected GDELT export)$/.test(reason)?reason:/time/i.test(reason)?'Timed out':'Fetch or parse failed'
      status='unavailable'
      await stmt(env,`INSERT INTO sources(id,last_check,status,note) VALUES(?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET last_check=excluded.last_check,status=excluded.status,note=excluded.note WHERE sources.last_check<=excluded.last_check`,id,tick,status,msg).run()
    }
  }
  await stmt(env,'INSERT OR IGNORE INTO ingest_tasks VALUES(?,?,?,?)',tick,id,Date.now(),status).run()
  const done=await stmt(env,`SELECT 1 FROM ingest_runs WHERE tick=? AND finished IS NULL AND rollup_started IS NULL
    AND expected<=(SELECT count(*) FROM ingest_tasks WHERE tick=?)`,tick,tick).first()
  if(done)await env.POLL.send({kind:'rollup',tick})
}
async function finalize(env:Env,tick:number){
  const now=Date.now()
  const claim=await stmt(env,`UPDATE ingest_runs SET rollup_started=? WHERE tick=? AND finished IS NULL
    AND (rollup_started IS NULL OR rollup_started<?) RETURNING expected`,now,tick,now-3*minute).first()
  if(!claim)return
  const full=tick%PERIOD===0||Number(claim.expected)>sources.filter(s=>s.fast).length
  try{
    if(full){
    const failures=await rollup(env,now,Math.floor(tick/PERIOD)*PERIOD)
    await stmt(env,"INSERT OR REPLACE INTO system_meta VALUES('outlook_fallback',?)",JSON.stringify(failures)).run()
    }
    await env.POLL.send({kind:'alerts',at:now})
    await stmt(env,`UPDATE ingest_runs SET finished=?,errors=expected-(SELECT count(*) FROM ingest_tasks WHERE tick=? AND status='ok')
      WHERE tick=?`,Date.now(),tick,tick).run()
  }catch(e){
    await stmt(env,'UPDATE ingest_runs SET rollup_started=NULL WHERE tick=?',tick).run()
    throw e
  }
  await publish(env,{kind:'data',checked:tick,ids:full?[...byId.keys()]:['cuba']}).catch(()=>{})
}
async function handle(env:Env,job:Job){
  if(job.kind==='poll')return pollSource(env,job.id,job.tick)
  if(job.kind==='rollup')return finalize(env,job.tick)
  if(job.kind==='bundle')return storeBundle(env,job.id)
  if(job.kind==='deliver')return deliver(env,job.id)
  if(job.kind==='alerts')return planAlerts(env,job.at,job.after)
}
export async function consume(env:Env,messages:MessageBatch<Job>){
  await Promise.all(messages.messages.map(async message=>{
    try{await handle(env,message.body);message.ack()}
    catch(err){
      const reason=err instanceof Error?err.message.replace(/https?:\/\/[^ ]+/g,'[url]').slice(0,145):'worker failed'
      console.warn('Job retry',message.body.kind,message.body.kind==='poll'?message.body.id:'',reason)
      message.retry({delaySeconds:Math.min(120,message.attempts*15)})
    }
  }))
}
