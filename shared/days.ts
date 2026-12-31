import {DAY} from './types'
import {eraDate,eraStart,parseEraDate} from './era'
import {daysPath} from './routes'

// A day is a whole number: 0 is 1 January 1914. Spans include both ends.
export type Span=[from:number,to:number]
export type War={
  id:string; name:string; sides:string
  // sure: days between dates the source fixes. maybe: days in doubt, when it gives a month or a year.
  sure:Span[]; maybe:Span[]
  sources:[label:string,url:string][]
  // The LiveWar conflict that covers this war, from the day its page starts.
  page?:[id:string,from:number]
  // coded: how UCDP names it. began: the first year, when the war is older than the wall.
  coded?:string; began?:number; world?:boolean
}
export type Band={war:War|null;from:number;to:number;sure:boolean}
// UCDP/PRIO 26.1 stops here.
export const daysEnd=Date.UTC(2025,11,31)
export const dayOf=(time:number)=>Math.floor((time-eraStart)/DAY)
export const timeOf=(day:number)=>eraStart+day*DAY
export const dayCount=dayOf(daysEnd)+1
export const openingDay=dayOf(Date.UTC(1935,6,1))
const none:ReadonlySet<string>=new Set()
const holds=(spans:Span[],day:number)=>spans.find(([a,b])=>a<=day&&day<=b)

export function onDay(wars:War[],day:number,out=none){
  return wars.filter(w=>!out.has(w.id)).map(war=>({war,sure:!!holds(war.sure,day)}))
    .filter(x=>x.sure||holds(x.war.maybe,day)).sort((a,b)=>Number(b.sure)-Number(a.sure))
}

// The wall has room for one war per day. A war keeps it until it ends, then the one with the most
// days ahead takes over. The world wars always keep their own days. This only decides the color.
export function wall(wars:War[],out=none):Band[]{
  const left=wars.filter(w=>!out.has(w.id)),bands:Band[]=[]
  const longest=(day:number,field:'sure'|'maybe',from=left)=>{
    let best:{war:War;span:Span}|null=null
    for(const war of from){
      const span=holds(war[field],day)
      if(span&&(!best||span[1]>best.span[1]||span[1]===best.span[1]&&span[0]<best.span[0]))best={war,span}
    }
    return best
  }
  const worlds=left.filter(w=>w.world)
  const starts=[...new Set(left.flatMap(w=>[...w.sure,...w.maybe]).flatMap(([a,b])=>[a,b+1]))].sort((a,b)=>a-b)
  for(let day=0;day<dayCount;){
    const world=longest(day,'sure',worlds),fixed=world??longest(day,'sure')
    const pick=fixed??longest(day,'maybe')
    // Only a certain day settles it for longer than the next change in the records.
    let next=fixed?fixed.span[1]+1:starts.find(n=>n>day)??dayCount
    if(!world)for(const w of worlds)for(const [a] of w.sure)if(a>day&&a<next)next=a
    next=Math.min(next,dayCount)
    const war=pick?.war??null,sure=!pick||!!fixed,last=bands.at(-1)
    if(last&&last.war===war&&last.sure===sure)last.to=next-1
    else bands.push({war,from:day,to:next-1,sure})
    day=next
  }
  return bands
}
export function countDays(bands:Band[]){
  const total=(pick:(b:Band)=>boolean)=>bands.filter(pick).reduce((n,b)=>n+b.to-b.from+1,0)
  return {empty:total(b=>!b.war),doubt:total(b=>!b.sure)}
}
// The unbroken run around a day with this war and no other, or with no war at all.
export function alone(wars:War[],day:number,out=none):Span|null{
  const same=onDay(wars,day,out)
  if(same.length>1)return null
  const matches=(d:number)=>{const l=onDay(wars,d,out);return l.length===same.length&&l[0]?.war===same[0]?.war}
  let from=day,to=day
  while(from>0&&matches(from-1))from--
  while(to<dayCount-1&&matches(to+1))to++
  return [from,to]
}

const yearOf=(day:number)=>new Date(timeOf(day)).getUTCFullYear()
// "1927-1936, 1946-1949", or only the stretch that holds the given day.
export function warYears(war:War,day?:number){
  const runs:Span[]=[]
  for(const [a,b] of [...war.sure,...war.maybe].sort((x,y)=>x[0]-y[0])){
    const last=runs.at(-1)
    if(last&&last[1]===a-1)last[1]=b;else runs.push([a,b])
  }
  return runs.filter(([a,b])=>day===undefined||a<=day&&day<=b).map(([a,b])=>{
    const from=a===0&&war.began||yearOf(a),to=yearOf(b)
    return from===to?String(from):from+'-'+to
  }).join(', ')
}

export function daysLink(day:number,out=none){
  return daysPath+'?date='+eraDate(timeOf(day))+(out.size?'&without='+[...out].sort().join(','):'')
}
export function readDays(search:string,wars:War[]){
  const query=new URLSearchParams(search),known=new Set(wars.map(w=>w.id))
  const time=parseEraDate(query.get('date'),daysEnd)
  return {day:time===null?openingDay:dayOf(time),out:new Set((query.get('without')??'').split(',').filter(id=>known.has(id)))}
}
