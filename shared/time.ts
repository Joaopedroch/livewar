import {DAY,type WarEvent} from './types'
export const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n))
export const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0')
export function elapsed(from:number,to:number){
  const value=Math.max(0,to-from)
  return [Math.floor(value/DAY).toLocaleString('en-US'),pad(value/3600000%24),pad(value/60000%60),pad(value/1000%60)]
}
const normal=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const compact=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
export const dateOf=(ts:string|number,short=false)=>(short?compact:normal).format(new Date(ts))
export const atUTC=(ts:number,seconds=false)=>new Date(ts).toISOString().slice(11,seconds?19:16)
export function eventDate(e:WarEvent){
  const prefix=e.timeBasis==='observation'?'Seen ':e.timeBasis==='publication'?'Published ':e.timeBasis==='estimate'?'About ':''
  const date=dateOf(e.timestamp)
  if(e.calendarPrecision==='year')return date.slice(-4)+' · Year only'
  if(e.calendarPrecision==='month')return date.slice(date.indexOf(' ')+1)+' · Month only'
  const range=e.precision==='range'&&e.end
  return prefix+date+(e.precision==='minute'?' · '+atUTC(e.timestamp)+' UTC':range?date===dateOf(range)?' · '+atUTC(e.timestamp)+'–'+atUTC(range)+' UTC':' – '+dateOf(range):'')
}
export const iso=(ts:number)=>new Date(ts).toISOString()
export const editionAt=(entry:{published:number;revised?:number|null;updated?:number;observedUpdate?:number|null})=>entry.observedUpdate??entry.revised??entry.updated??entry.published
export const dayFloor=(ts:number)=>Math.floor(ts/DAY)*DAY
export function through<T>(rows:readonly T[],target:number,time:(val:T)=>number){
  let lo=0,hi=rows.length
  while(lo<hi){const mid=(lo+hi)>>1;if(time(rows[mid])<=target)lo=mid+1;else hi=mid}
  return lo
}
