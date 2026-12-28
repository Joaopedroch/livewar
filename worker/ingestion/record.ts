import type {Source} from './sources'
import type {Candidate} from './extract'
import {fold} from './actors'
import {fingerprint,stmt,type Env,batch} from '../env'
import {dayFloor} from '../../shared/time'
import {articleStatement,eventStatement} from '../storage'
import type {WarEvent} from '../../shared/types'
import {augment} from '../intelligence/provider'

export const publisherGroup=(s:Source)=>s.group??s.id
function lexicon(s:string){
  return new Set(fold(s).split(' ').filter(t=>t.length>=4&&!['from','have','that','this','over','says','with','what','news'].includes(t)))
}
function similarity(a:string,b:string){
  const first=lexicon(a),second=lexicon(b)
  const common=[...first].filter(t=>second.has(t)).length
  return common/Math.max(1,Math.min(first.size,second.size))
}
export type Evidence={article_id:string;title:string;url:string;independent_key:string;stance:string;fingerprint:string;publisher:string}
export function consolidate(e:WarEvent,evidence:Evidence[]):WarEvent{
  const independent:Evidence[]=[]
  const disputed=evidence.some(s=>s.stance==='dispute')
  for(const s of evidence){
    if(s.stance!=='report'||!s.url||s.independent_key==='context')continue
    if(independent.some(i=>i.fingerprint===s.fingerprint||i.independent_key===s.independent_key||similarity(i.title,s.title)>.8))continue
    independent.push(s)
  }
  const eligible=!!e.place&&!!e.coordinates&&(e.confidence??0)>=.65&&(e.precisionKm??Infinity)<=30
  const corroborated=eligible&&independent.length>=2
  const status=disputed?'disputed':corroborated?'corroborated':'reported'
  const first=[...independent,...evidence.filter(r=>r.stance==='dispute'),...evidence]
  return {...e,status,source:[...new Set(first.map(s=>s.publisher))].slice(0,4).join(' · '),
    source_urls:[...new Set(first.map(s=>s.url))].slice(0,6),articleIds:[...new Set(first.map(s=>s.article_id))].slice(0,6)}
}
export async function clusterId(e:WarEvent,hash:string){
  const type=e.event_type
  const direction=/\b(withdraw\w*|retreat\w*|withdrew|retrait)\b/i.test(e.title)?'withdrawal':
    /\b(canceled|cancelled|breached|ends|ended|breakdown|violated)\b/i.test(e.title)?'end':''
  const location=e.place&&e.coordinates&&(e.confidence??0)>=.65?fold(e.place)+'|'+e.coordinates.join(','):hash
  return 'report-'+await fingerprint([e.conflictId,dayFloor(e.timestamp),type,direction,location].join('|'))
}
async function reconcile(env:Env,ids:string[],now:number){
  const query=JSON.stringify(ids)
  const [events,evidence]=await env.DB.batch([
    stmt(env,'SELECT id,details FROM events WHERE id IN (SELECT value FROM json_each(?))',query),
    stmt(env,'SELECT e.event_id,e.article_id,e.independent_key,e.stance,a.title,a.url,a.fingerprint,a.publisher FROM event_evidence e JOIN news_articles a ON a.id=e.article_id WHERE e.event_id IN (SELECT value FROM json_each(?)) ORDER BY a.published DESC,a.id',query)
  ])
  const map=new Map<string,Evidence[]>()
  for(const row of evidence.results as (Evidence&{event_id:string})[]){
    const list=map.get(row.event_id)??[]
    list.push(row);map.set(row.event_id,list)
  }
  const statements=[]
  for(const row of events.results as {id:string;details:string}[]){
    const list=map.get(row.id)
    if(!list||list.length<2)continue
    const event=consolidate(JSON.parse(row.details),list)
    statements.push(stmt(env,"UPDATE events SET updated=?,status=?,source_urls=?,details=?,corroborated_at=CASE WHEN ?='corroborated' THEN coalesce(corroborated_at,?) ELSE NULL END WHERE id=? AND (SELECT count(*) FROM event_evidence WHERE event_id=?)=?",
      now,event.status,JSON.stringify(event.source_urls),JSON.stringify(event),event.status,now,row.id,row.id,list.length))
  }
  await batch(env,statements)
}
export async function storeCandidates(env:Env,source:Source,rows:Candidate[],now:number){
  let note=''
  const conflicts=new Set<string>(),ids:string[]=[]
  let latestKey:string|undefined
  const byId=new Map(rows.map(r=>[r.article.id,r]))
  // Query existing IDs in bounded chunks even for large structured result sets.
  const values=[...byId.values()]
  for(let offset=0;offset<values.length;offset+=80){
    const chunk=values.slice(offset,offset+80)
    const existing=await stmt(env,'SELECT id FROM news_articles WHERE id IN (SELECT value FROM json_each(?))',JSON.stringify(chunk.map(r=>r.article.id))).all<{id:string}>()
    const known=new Set(existing.results.map(row=>row.id))
    const fresh=chunk.filter(r=>!known.has(r.article.id))
    if(!fresh.length)continue
    if(source.kind==='rss')note=await augment(env,fresh)||note
    const stamp=new Date(now).toISOString()
    const key='reports/'+stamp.slice(0,10)+'/'+source.id+'/'+stamp.slice(11,19).replaceAll(':','')+'-'+offset+'.json'
    latestKey=key
    // Store provenance and normalized facts only. HTML and full third-party stories are discarded.
    const writes:D1PreparedStatement[][]=[]
    for(const row of fresh){
      const statements:D1PreparedStatement[]=[]
      writes.push(statements)
      statements.push(articleStatement(env,row.article,source.id,row.fingerprint,key))
      conflicts.add(row.c.id)
      if(!row.event)continue
      const e=row.event
      e.id=await clusterId(e,row.fingerprint)
      ids.push(e.id)
      statements.push(eventStatement(env,e,now))
      statements.push(stmt(env,'INSERT OR IGNORE INTO event_evidence(event_id,article_id,independent_key,stance) VALUES(?,?,?,?)',e.id,row.article.id,source.role==='context'?'context':publisherGroup(source),row.stance))
    }
    await env.SNAPSHOTS.put(key,JSON.stringify(fresh.map(r=>({article:r.article,event:r.event,source:source.id}))),{httpMetadata:{contentType:'application/json'}})
    for(let i=0;i<writes.length;i+=20)await env.DB.batch(writes.slice(i,i+20).flat())
    if(ids.length)await reconcile(env,[...new Set(ids.slice(-80))],now)
  }
  return {conflicts:[...conflicts],ids,note,latestKey}
}
