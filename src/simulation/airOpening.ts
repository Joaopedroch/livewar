import cuba from '../../public/history/cuba.json'
import type {Conflict,LonLat,WarEvent} from '../../shared/types'
import {clamp} from '../../shared/time'

// The three reviewed milestones are shared by the timeline, playback and renderer.
// No flight coordinates are attached to either of the pre-impact records.
const opening=['cuba-order','cuba-release','cuba-onset'].map(id=>(cuba as WarEvent[]).find(e=>e.id===id)!)
const [order,release,impact]=opening
export const havana={
  order,release,impact,
  city:impact.coordinates as LonLat,
  end:impact.timestamp+6*60000
}
export function openingEvent(e:Pick<WarEvent,'id'|'conflictId'>){
  return e.conflictId==='cuba'&&opening.some(m=>m.id===e.id)
}
export function openingPhase(c:Conflict|null,time:number){
  if(c?.id!=='cuba'||time<order.timestamp||time>=havana.end)return null
  return time<release.timestamp?'approach':time<impact.timestamp?'release':'impact'
}
export function openingFrame(time:number){
  const approach=clamp((time-order.timestamp)/(release.timestamp-order.timestamp))
  const glide=clamp((time-release.timestamp)/(impact.timestamp-release.timestamp))
  const aftermath=clamp((time-impact.timestamp)/(havana.end-impact.timestamp))
  return {approach,glide,aftermath}
}

// Keep the opening legible even as the rest of the war grows. The two
// intervals together still take three minutes at 1×. Wall time bypasses this.
export function overviewNext(c:Conflict,start:number,end:number,time:number,delta:number){
  const duration=180000,span=end-start
  if(c.id!=='cuba'||end<=havana.end)return time+delta*Math.max(1,span/duration)
  const intro=havana.end-start
  const screen=Math.max(9500,duration*intro/span)
  const restRate=(end-havana.end)/(duration-screen)
  if(time>=havana.end)return time+delta*restRate
  const remaining=(havana.end-time)*screen/intro
  return delta<=remaining?time+delta*intro/screen:havana.end+(delta-remaining)*restRate
}

// During rollout an older Worker or an open tab can still supply the rounded
// first timestamp. Keep its assessments, with the reviewed chronology.
export function reconcileOpening(events:WarEvent[]){
  if(!events.some(e=>openingEvent(e)))return events
  const live=new Map(events.map(e=>[e.id,e]))
  for(const record of opening){
    const prior=live.get(record.id)
    if(!prior)live.set(record.id,record)
    else if(prior.timestamp!==record.timestamp)live.set(record.id,{...prior,timestamp:record.timestamp,summary:record.summary,
      source_urls:[...new Set([...record.source_urls,...prior.source_urls])]})
  }
  return [...live.values()].sort((a,b)=>a.timestamp-b.timestamp)
}
