import type {AlertPrefs} from '../../shared/alerts'
import {cities} from '../../shared/alerts'
import {byId} from '../../shared/catalog'
import {DAY,type WarEvent} from '../../shared/types'
import {dayFloor} from '../../shared/time'
import {type Env,stmt,batch,fingerprint} from '../env'
import {deliveryMode} from './subscriptions'
import {open,proof,reserve} from './security'
import {sendDigest} from './templates'
type Category='global'|'conflict'|'city'
export interface NoticeEvent {e:WarEvent;verified:number}
type Subscriber={version:string;prefs:string;identity_key:string;checked:number;digest_through:number;verified:number}
const combat=new Set(['airstrike','artillery','drone','clash'])
const material=new Set(['ceasefire','territorial_capture'])
const valid=(e:WarEvent)=>byId.get(e.conflictId)?.mode==='monitored'&&e.status==='corroborated'&&e.source_urls.length>=2
const named=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replace(/[^\p{Letter}0-9]/gu,'')
export function majorCity(e:WarEvent):string|undefined{
  if(!valid(e)||!e.coordinates||!e.place||!combat.has(e.event_type)||(e.confidence??0)<.65||(e.precisionKm??Infinity)>30)return
  const [x,y]=e.coordinates
  const place=named(e.place)
  // Place name and coarse geography must agree. Neither a route nor an outlook
  // is a source of city warnings.
  const city=cities.find(c=>Math.abs(c.y-y)<.3&&Math.hypot((c.x-x)*Math.cos(y*Math.PI/180),c.y-y)*111.2<=30&&named(c.name)===place)
  return city?.id
}
function advancement(e:WarEvent){
  return material.has(e.event_type)||e.event_type==='troop_movement'&&/\b(advanc(?:e|es|ed|ing)|retreat(?:ed|s|ing)?|withdraw(?:s|al|n)?|withdrew|repell?ed)\b/i.test(e.title)
}
export function eligible(prefs:AlertPrefs,items:NoticeEvent[],since:number,digestSince:number,until:number,now:number){
  const groups=new Map<Category,WarEvent[]>()
  function add(name:Category,e:WarEvent){
    const rows=groups.get(name)??[]
    rows.push(e)
    groups.set(name,rows)
  }
  for(const {e,verified} of items){
    if(!valid(e)||e.timestamp>now||now-e.timestamp>3*DAY||verified>now)continue
    const city=majorCity(e),advance=advancement(e)
    if(prefs.global&&verified>digestSince&&verified<=until&&(advance||city))add('global',e)
    if(verified<=since||now-verified>DAY)continue
    if(prefs.cityAlerts&&city&&(!prefs.cities.length||prefs.cities.includes(city)))add('city',e)
    else if(advance&&prefs.conflicts.includes(e.conflictId))add('conflict',e)
  }
  return groups
}
export async function planAlerts(env:Env,now:number,after=''){
  if(deliveryMode(env)==='disabled')return
  const limit=25,cut=dayFloor(now-8*3600000)+8*3600000
  const subs=await stmt(env,`SELECT identity_key,version,prefs,verified,checked,digest_through FROM subscriptions
    WHERE identity_key>? AND verified<=? ORDER BY identity_key LIMIT ?`,after,now,limit).all<Subscriber>()
  if(!subs.results.length)return
  const rows=await stmt(env,`SELECT details,corroborated_at FROM events WHERE corroborated_at>? AND corroborated_at<=?
    AND status='corroborated' ORDER BY corroborated_at DESC`,cut-DAY,now).all<{details:string;corroborated_at:number}>()
  const items=rows.results.map(r=>({e:JSON.parse(r.details) as WarEvent,verified:r.corroborated_at}))
  for(const s of subs.results){
    if(now<=s.checked)continue
    const choices=JSON.parse(s.prefs) as AlertPrefs
    const groups=eligible(choices,items,s.checked,Math.max(s.digest_through,cut-DAY),cut,now)
    const statements=[]
    for(const [category,events] of groups){
      const ids=events.map(e=>e.id).sort()
      const key=await fingerprint(s.version+'/'+category+'/'+ids.join('/'))
      statements.push(stmt(env,`INSERT OR IGNORE INTO deliveries(id,version,category,event_ids,created,state,updated,next_try)
        SELECT ?,?,?,?,?,'pending',?,? FROM subscriptions WHERE version=? AND checked=?`,
        key,s.version,category,JSON.stringify(ids),now,now,now,s.version,s.checked))
    }
    statements.push(stmt(env,`UPDATE subscriptions SET checked=?,digest_through=MAX(digest_through,?) WHERE version=? AND checked=?`,now,cut,s.version,s.checked))
    await env.DB.batch(statements)
  }
  if(subs.results.length===limit)await env.POLL.send({kind:'alerts',at:now,after:subs.results.at(-1)!.identity_key})
  if(!after||subs.results.length<limit)await enqueueDeliveries(env,now)
}
async function enqueueDeliveries(env:Env,now:number){
  const due=await stmt(env,`SELECT id FROM deliveries WHERE state='pending' AND next_try<=? AND created>? ORDER BY created LIMIT 70`,now,now-DAY).all<{id:string}>()
  if(due.results.length)await env.POLL.sendBatch(due.results.map(row=>({body:{kind:'deliver' as const,id:row.id}})))
}
export async function deliver(env:Env,id:string){
  if(deliveryMode(env)==='disabled')return
  const now=Date.now()
  const job=await stmt(env,`UPDATE deliveries SET state='sending',attempts=attempts+1,updated=?
    WHERE id=? AND state='pending' AND next_try<=? AND created>? RETURNING event_ids,category,version,attempts`,now,id,now,now-DAY)
    .first<{event_ids:string;category:Category;version:string;attempts:number}>()
  if(!job)return
  async function finish(state:string,delay=0){
    await stmt(env,'UPDATE deliveries SET state=?,updated=?,next_try=? WHERE id=?',state,Date.now(),Date.now()+delay,id).run()
  }
  try{
    const rows=await stmt(env,`SELECT details FROM events WHERE id IN (SELECT value FROM json_each(?))
      AND status='corroborated' ORDER BY occurred DESC`,job.event_ids).all<{details:string}>()
    let events=rows.results.map(r=>JSON.parse(r.details) as WarEvent).filter(valid)
    // Keep the daily digest compact, with one latest item per affected conflict.
    if(job.category==='global'){
      const used=new Set<string>()
      events=events.filter(e=>{if(used.has(e.conflictId))return false;used.add(e.conflictId);return true})
    }
    if(!events.length)return finish('cancelled')
    if(!await reserve(env,false,now))return finish('pending',1800000)
    const token=await proof(env,'unsubscribe',job.version)
    const active=await stmt(env,'SELECT mailbox,identity_key FROM subscriptions WHERE version=?',job.version).first<{mailbox:string;identity_key:string}>()
    if(!active)return
    const email=await open(env,active.mailbox,active.identity_key)
    await sendDigest(env,email,token,job.category,events)
    await finish('sent')
  }catch(error){
    const code=(error as {code?:string})?.code
    // Requeue only an explicit refusal. Retrying an ambiguous send could double-mail a person.
    if(['E_DAILY_LIMIT_EXCEEDED','E_RATE_LIMIT_EXCEEDED'].includes(code??'')&&job.attempts<4)await finish('pending',1800000)
    else await finish('review')
  }
}
export async function purgeSignups(env:Env,now:number){
  await env.DB.batch([
    stmt(env,'DELETE FROM email_challenges WHERE expires<=?',now),
    stmt(env,'DELETE FROM signup_attempts WHERE purge_at<=?',now)
  ])
}
export async function cleanExpired(env:Env,now:number){
  await batch(env,[
    stmt(env,'DELETE FROM rate_limits WHERE until_utc<=?',now),
    stmt(env,'DELETE FROM deliveries WHERE created<?',now-14*DAY),
    stmt(env,'DELETE FROM mail_budget WHERE day_utc<?',now-32*DAY),
    stmt(env,'DELETE FROM ingest_runs WHERE tick<?',now-7*DAY),
    stmt(env,'DELETE FROM predictions WHERE as_of<?',now-30*DAY),
    stmt(env,"UPDATE deliveries SET state='review' WHERE state='sending' AND updated<?",now-3600000)
  ])
}
