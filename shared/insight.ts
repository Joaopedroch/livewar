import {DAY,type WarEvent} from './types'

// Small readings shown around the live feed. All of them come from data the
// client already holds, so they never add a request or a stored field.
const sum=(values:number[])=>values.reduce((s,n)=>s+n,0)

export type TrendKind='rising'|'steady'|'easing'|'quiet'
export const trendNames:Record<TrendKind,string>={rising:'Rising',steady:'Steady',easing:'Easing',quiet:'Few events'}
// The catalog keeps 60 daily UCDP counts. Compare the last 30 days with the 30 before.
// Below six events in total a percentage says more about noise than about the war.
export function trendOf(values:number[]){
  const current=sum(values.slice(-30)),before=sum(values.slice(-60,-30))
  if(current+before<6)return {kind:'quiet' as TrendKind,change:0,current,before}
  const change=(current-before)/Math.max(before,1)
  const kind:TrendKind=Math.abs(change)<=.1?'steady':change>0?'rising':'easing'
  return {kind,change,current,before}
}
export const percent=(change:number)=>(change>0?'+':change<0?'−':'')+Math.round(Math.abs(change)*100)+'%'

export function age(ts:number,now:number){
  const minutes=Math.max(0,Math.round((now-ts)/60000))
  if(minutes<1)return 'just now'
  if(minutes<60)return minutes+' min ago'
  const hours=Math.round(minutes/60)
  if(hours<36)return hours+' h ago'
  const days=Math.round(hours/24)
  return days+(days===1?' day ago':' days ago')
}
// Older than a month: still shown, with its date, but marked as old.
export const stale=(ts:number,now:number)=>now-ts>30*DAY

export type Visit={at:number;scores:Record<string,number>}
export type Shift={id:string;before:number;after:number}
// Only changes of at least `min` points count, so the daily drift stays quiet.
export function shiftsSince(visit:Visit,scores:Record<string,number>,min=5):Shift[]{
  return Object.entries(scores).flatMap(([id,after])=>{
    const before=visit.scores[id]
    return before===undefined||Math.abs(after-before)<min?[]:[{id,before,after}]
  }).sort((a,b)=>Math.abs(b.after-b.before)-Math.abs(a.after-a.before)||a.id.localeCompare(b.id))
}

export const statusKinds=['corroborated','reported','disputed'] as const
export type StatusKind=typeof statusKinds[number]
export const statusNames:Record<StatusKind,string>={corroborated:'Corroborated',reported:'Reported',disputed:'Disputed'}
export const isClaim=(e:WarEvent):e is WarEvent&{status:StatusKind}=>(statusKinds as readonly string[]).includes(e.status)
export function statusCounts(events:WarEvent[]){
  const counts:Record<StatusKind,number>={corroborated:0,reported:0,disputed:0}
  for(const e of events)if(isClaim(e))counts[e.status]++
  return counts
}

export const periods=[['day','24 h',DAY],['week','7 days',7*DAY],['month','30 days',30*DAY],['all','All',Infinity]] as const
export type Period=typeof periods[number][0]
export const spanOf=(p:Period)=>periods.find(([id])=>id===p)![2]
// Events per UTC day, oldest first, for the last `days` days up to `now`.
export function perDay(events:WarEvent[],now:number,days:number){
  const last=Math.floor(now/DAY),counts=Array<number>(days).fill(0)
  for(const e of events){
    const i=days-1-(last-Math.floor(e.timestamp/DAY))
    if(i>=0&&i<days&&e.timestamp<=now)counts[i]++
  }
  return counts
}

// When a publisher changed a story after first publishing it: a newer edition
// time from the feed, or a new headline seen by the crawler. Null otherwise.
export function updatedAt(a:{published:number;revised?:number|null;observedUpdate?:number|null}){
  const at=a.observedUpdate??a.revised
  return at&&at>a.published+60000?at:null
}
