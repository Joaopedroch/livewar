import {DAY,type Conflict} from './types'
import {clamp,dayFloor,iso} from './time'

// Archive dates represent whole UTC calendar days, including each end date.
export const eraStart=Date.UTC(1914,0,1)
export const eraDate=(day:number)=>iso(day).slice(0,10)
export const archivePath=(day:number|null)=>day===null?'/archive':'/archive?date='+eraDate(day)
export function parseEraDate(value:string|null,now=Date.now()){
  if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null
  const day=Date.parse(value)
  return day>=eraStart&&day<=dayFloor(now)&&eraDate(day)===value?day:null
}
export function coversDay(c:Pick<Conflict,'start'|'end'|'mode'>,day:number){
  return c.mode==='archive'&&!!c.end&&Date.parse(c.start)<day+DAY&&Date.parse(c.end)>=day
}
export function eraDayAt(fraction:number,end:number){
  return eraStart+Math.round(clamp(fraction)*(dayFloor(end)-eraStart)/DAY)*DAY
}
export function eraRatio(day:number,end:number){
  return clamp((day-eraStart)/Math.max(DAY,dayFloor(end)-eraStart))
}

// Layout for the archive's era bar: every historical war on one axis from 1914 to today.
type Span={id:string;label:string;start:string;end?:string}
// flip: the label ends at the bar's right edge because it would run past the axis.
export type EraRow={id:string;x:number;w:number;lane:number;flip:boolean}
const MIN=4,GAP=10

export function eraLayout(items:Span[],{start,end,width,charWidth=6.4}:{start:number;end:number;width:number;charWidth?:number}):EraRow[]{
  const scale=width/(end-start)
  const lanes:number[]=[]
  return [...items].sort((a,b)=>a.start.localeCompare(b.start)).map(c=>{
    const from=Date.parse(c.start),to=c.end?Date.parse(c.end):end
    const w=Math.max(MIN,(to-from)*scale)
    const x=Math.min(Math.max(0,(from-start)*scale),width-w)
    // A label starts at the bar and needs its own room, so it can collide even when the bars do not.
    const text=c.label.length*charWidth,flip=x+text>width
    const left=flip?Math.min(x,x+w-text):x,reach=Math.max(x+w,left+text)+GAP
    let lane=lanes.findIndex(edge=>edge<=left)
    if(lane<0)lane=lanes.length
    lanes[lane]=reach
    return {id:c.id,x,w,lane,flip}
  })
}

export function eraTicks(start:number,end:number,step:number){
  const ticks:{label:string;at:number}[]=[]
  for(let y=Math.ceil((new Date(start).getUTCFullYear()+1)/step)*step;Date.UTC(y,0,1)<end;y+=step)
    ticks.push({label:String(y),at:(Date.UTC(y,0,1)-start)/(end-start)})
  return ticks
}
