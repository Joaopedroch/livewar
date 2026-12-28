import {DAY} from '../../shared/types'
import {dayFloor} from '../../shared/time'
import {validChanges} from '../../shared/updates'
import {stmt,type Env} from '../env'
import {publish} from '../realtime/hub'
import {sourceLanguage} from './language'
import {translate,translationModel} from './model'

type Headline={title:string;language:string}
type Task={original:string;language:string;attempts:number;failure:string|null}
const width=3
function limit(env:Env){
  const n=Number(env.TRANSLATION_DAILY_LIMIT??1000)
  return env.AI&&Number.isSafeInteger(n)&&n>0?n:0
}

// This statement is written with the source edition, so a failed queue send
// cannot lose work. Bind the whole group to stay below D1's parameter limit.
export function queueHeadlines(env:Env,items:Headline[],now:number){
  const candidates=items.filter(a=>a.language!=='en').map(a=>[a.title,a.language])
  if(!candidates.length)return
  return stmt(env,`INSERT OR IGNORE INTO headline_translations(original,language,updated,next_try)
    SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,? FROM json_each(?)`,
    now,now,JSON.stringify(candidates))
}

async function legacy(env:Env,now:number){
  const prior=await env.DB.prepare("SELECT value FROM system_meta WHERE key='check_legacy_languages'").first<string>('value')
  if(prior===null)return
  const rows=await stmt(env,`SELECT rowid AS cursor,title,language FROM news_articles
    WHERE rowid>? AND simulated=0 ORDER BY rowid LIMIT 300`,Number(prior)).all<Headline&{cursor:number}>()
  const titles=rows.results.map(r=>({title:r.title,language:sourceLanguage(r.title,r.language)}))
  const insert=queueHeadlines(env,titles,now)
  const move=rows.results.length<300
    ?stmt(env,"DELETE FROM system_meta WHERE key='check_legacy_languages' AND value=?",prior)
    :stmt(env,"UPDATE system_meta SET value=? WHERE key='check_legacy_languages' AND value=?",String(rows.results.at(-1)!.cursor),prior)
  await env.DB.batch(insert?[insert,move]:[move])
}

export async function scheduleTranslations(env:Env,now:number){
  await legacy(env,now)
  if(!limit(env))return
  const due=await stmt(env,`SELECT 1 FROM headline_translations WHERE english IS NULL
    AND next_try<=? ORDER BY next_try LIMIT ?`,now,width*8).all()
  if(due.results.length)await env.POLL.sendBatch(Array.from({length:Math.ceil(due.results.length/width)},()=>({body:{kind:'translate' as const}})))
}

// A translation may serve multiple conflicts. Re-read current links so an
// older edition finishing late can never reinstate a withdrawn article.
async function announce(env:Env,titles:string[]){
  if(!titles.length)return
  const rows=await stmt(env,`SELECT id,conflict_id,
    (SELECT group_concat(event_id) FROM event_evidence WHERE article_id=a.id) AS links
    FROM news_articles a WHERE a.simulated=0 AND a.title IN (SELECT value FROM json_each(?))`,JSON.stringify(titles))
    .all<{id:string;conflict_id:string;links:string|null}>()
  const ids=[...new Set(rows.results.map(r=>r.conflict_id))]
  if(!ids.length)return
  const articleIds=rows.results.map(r=>r.id)
  const eventIds=[...new Set(rows.results.flatMap(r=>r.links?.split(',')??[]))]
  const keys={articleIds,eventIds}
  await publish(env,{kind:'data',checked:Date.now(),ids,...(validChanges(keys)?keys:{})}).catch(()=>{})
}

export async function translateNext(env:Env,now=Date.now()){
  const cap=limit(env),ai=env.AI
  if(!cap||!ai)return
  const lease=now+120000
  const tasks=await stmt(env,`UPDATE headline_translations SET next_try=?,updated=?
    WHERE rowid IN (SELECT rowid FROM headline_translations WHERE english IS NULL AND next_try<=?
      ORDER BY next_try LIMIT ?) RETURNING original,language,attempts,failure`,lease,now,now,Math.min(cap,width)).all<Task>()
  const published:string[]=[]
  await Promise.all(tasks.results.map(async task=>{
    const key='translations-'+dayFloor(now)
    const granted=await stmt(env,`INSERT INTO system_meta(key,value) VALUES (?,'1')
      ON CONFLICT(key) DO UPDATE SET value=CAST(CAST(value AS INTEGER)+1 AS TEXT) WHERE CAST(value AS INTEGER)<? RETURNING key`,key,cap).first()
    if(!granted){
      await stmt(env,`UPDATE headline_translations SET next_try=?,failure='daily limit'
        WHERE original=? AND next_try=? AND english IS NULL`,dayFloor(now)+DAY,task.original,lease).run()
      return
    }
    const result=await translate(ai,task.original,task.language,task.failure).catch(()=>({error:'provider',english:undefined}))
    const retry=now+Math.min(6*3600000,60000*2**Math.min(task.attempts,9))
    const row=await stmt(env,`UPDATE headline_translations SET english=?,method=?,updated=?,attempts=attempts+1,next_try=?,failure=?
      WHERE original=? AND english IS NULL AND next_try=? RETURNING original`,
      result.english??null,translationModel,Date.now(),result.english?0:retry,result.error??null,task.original,lease).first()
    if(row&&result.english)published.push(task.original)
  }))
  await announce(env,published)
}
