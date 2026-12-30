import type {Conflict,WarEvent} from '../../shared/types'
import {havana} from './airOpening'
import {atDay,phases} from '../../data/simulated/campaign'

const campaignDuration=60000
export const overviewDuration=(c:Conflict)=>c.mode==='simulation'?campaignDuration:c.shortOperation?12000:180000
export function jetRoute(e:WarEvent){
  return e.unit_type==='airforce'&&(!e.model||e.model==='airforce')&&(e.path?.length??0)>1
}

// The overview and scrubber share one two-way clock. Keep each change of
// control visible for 4.5 seconds regardless of how long the truce lasts.
// Reserve the last six seconds for relief work and the current watch.
const stages=phases.map(({at},i)=>({at,elapsed:i*4500}))
stages.push({at:atDay(18.85),elapsed:58000},{at:atDay(30),elapsed:59750})
export function campaignClock(end:number){
  const cuts=stages.filter(s=>s.at<end)
  cuts.push({at:end,elapsed:campaignDuration})
  function convert(value:number,from:'at'|'elapsed',to:'at'|'elapsed'){
    if(value<=cuts[0][from])return cuts[0][to]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i]
      if(value<=b[from])return a[to]+(b[to]-a[to])*((value-a[from])/(b[from]-a[from]))
    }
    return cuts.at(-1)![to]
  }
  return {
    elapsed:(time:number)=>convert(time,'at','elapsed'),
    date:(elapsed:number)=>convert(elapsed,'elapsed','at')
  }
}

type Interval={start:number;end:number;screen:number}
export function archivePacing(c:Conflict,events:WarEvent[]):Interval[]{
  const start=Date.parse(c.start),end=Date.parse(c.end!),duration=overviewDuration(c)
  if(c.shortOperation){
    // At 10× a minute between consecutive reports can otherwise fall entirely
    // between two frames. Reserve screen time for the closest distinct events.
    const times=[...new Set([start,...events.map(e=>e.timestamp).filter(t=>t>start&&t<end),end])]
    const screen=Math.min(1800,duration/times.length)
    return times.slice(1).flatMap((t,i)=>
      duration*(t-times[i])/(end-start)<screen?[{start:times[i],end:t,screen}]:[])
  }
  // Events are chronological. Count overlapping passes only once.
  const flights:Interval[]=[]
  for(const e of events){
    if(!jetRoute(e)||!e.end||e.end<=e.timestamp||e.timestamp<start||e.end>end)continue
    const previous=flights.at(-1)
    if(previous&&e.timestamp<previous.end)previous.end=Math.max(previous.end,e.end)
    else flights.push({start:e.timestamp,end:e.end,screen:0})
  }
  for(const leg of flights){
    const linear=duration*(leg.end-leg.start)/(end-start)
    leg.screen=Math.min(2400,linear*.65)
  }
  return flights
}

// Only the overview changes pace. UTC dates, scrubbing and wall time always
// refer to the same point on the route. Carry unused frame time across cuts.
export function overviewNext(c:Conflict,start:number,end:number,time:number,delta:number,intervals:Interval[]=[]){
  const duration=overviewDuration(c),span=end-start
  if(c.mode==='simulation'){
    const clock=campaignClock(end)
    return clock.date(clock.elapsed(time)+delta)
  }
  if(c.id==='cuba'&&end>havana.end){
    const screen=Math.max(5500,duration*(havana.end-start)/span)
    intervals=[{start,end:havana.end,screen}]
  }
  if(!intervals.length)return time+delta*Math.max(1,span/duration)
  let rest=span,budget=duration
  for(const f of intervals){
    rest-=f.end-f.start
    budget-=f.screen
  }
  if(rest<=0||budget<=0)return time+delta*span/duration
  const rate=rest/budget
  for(const f of intervals){
    if(time>=f.end)continue
    if(time<f.start){
      const gap=(f.start-time)/rate
      if(delta<=gap)return time+delta*rate
      delta-=gap
      time=f.start
    }
    const speed=(f.end-f.start)/f.screen
    const remaining=(f.end-time)/speed
    if(delta<=remaining)return time+delta*speed
    delta-=remaining
    time=f.end
  }
  return time+delta*rate
}
