import {Info} from 'lucide-react'
import type {WarEvent} from '../../shared/types'
import {DAY} from '../../shared/types'
import {dateOf} from '../../shared/time'
import {periods,perDay,spanOf,statusCounts,statusKinds,statusNames,type StatusKind} from '../../shared/insight'
import {store,useStore} from '../app/store'

// Shape, not colour, tells the status apart. Colour stays with escalation.
export function Claim({kind,size=11}:{kind:StatusKind;size?:number}){
  return <svg className={'claim claim-'+kind} width={size} height={size} viewBox="0 0 12 12" aria-hidden>
    {kind==='corroborated'?<path d="M6 0 12 6 6 12 0 6Z" fill="currentColor"/>:
      <><path d="M6 1 11 6 6 11 1 6Z" fill="none" stroke="currentColor" strokeWidth="1.6"/>{kind==='disputed'&&<path d="M6 1 11 6 6 11Z" fill="currentColor"/>}</>}
  </svg>
}
export function inPeriod(events:WarEvent[],time:number,span:number){
  return events.filter(e=>e.timestamp<=time&&e.timestamp>time-span)
}
// Period and status filters for a monitored conflict's live feed.
export function FeedFilters({all,time}:{all:WarEvent[];time:number}){
  const hide=useStore(s=>s.hide),period=useStore(s=>s.period)
  const span=spanOf(period)
  const within=inPeriod(all,time,span)
  const counts=statusCounts(within)
  const shown=within.filter(e=>!hide.includes(e.status as StatusKind)).length
  const bars=perDay(all,time,30),peak=Math.max(1,...bars)
  const lit=period==='all'?30:Math.round(span/DAY)
  const toggle=(k:StatusKind)=>{
    const next=hide.includes(k)?hide.filter(h=>h!==k):[...hide,k]
    if(next.length<statusKinds.length)store().set({hide:next})
  }
  return <section className="feed-filters" aria-label="Filter events">
    <div className="period-seg" role="group" aria-label="Period">
      {periods.map(([id,label])=><button key={id} aria-pressed={period===id} onClick={()=>store().set({period:id})}>{label}</button>)}
    </div>
    <div className="day-bars" aria-hidden>{bars.map((n,i)=><i key={i} className={i>=30-lit?'on':''} style={{height:Math.max(n?8:2,n/peak*100)+'%'}}/>)}</div>
    <div className="day-axis"><span>{dateOf(time-29*DAY,true)}</span><span>Events per day</span><span>{dateOf(time,true)}</span></div>
    <div className="claim-counts" role="group" aria-label="Show events by status">
      {statusKinds.map(k=><button key={k} aria-pressed={!hide.includes(k)} title={(hide.includes(k)?'Show ':'Hide ')+statusNames[k].toLowerCase()+' events'} onClick={()=>toggle(k)}>
        <Claim kind={k}/><b>{counts[k].toLocaleString('en-US')}</b><span>{statusNames[k]}</span>
      </button>)}
    </div>
    <p className="feed-note"><span>{shown===within.length?'':shown.toLocaleString('en-US')+' of '}{within.length.toLocaleString('en-US')} events{period==='all'?' since the start':''}</span>
      <button className="link" onClick={()=>store().set({section:'sources'})}>About status<Info size={12}/></button></p>
  </section>
}
