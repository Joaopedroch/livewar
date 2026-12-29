import {useEffect,useState} from 'react'
import {monitored,byId} from '../../shared/catalog'
import {route} from '../../shared/routes'
import {atUTC,dateOf} from '../../shared/time'
import {percent,shiftsSince,trendNames,trendOf,type TrendKind} from '../../shared/insight'
import {store,useStore} from '../app/store'
import {savedVisit,saveVisit} from '../app/visit'
import {Flags} from './Shared'

const arrows:Record<TrendKind,string>={rising:'▲',steady:'■',easing:'▼',quiet:'·'}
export function TrendTag({values}:{values:number[]}){
  const t=trendOf(values)
  if(t.kind==='quiet')return null
  return <em className={'trend trend-'+t.kind} title={trendNames[t.kind]+': '+t.current+' UCDP events in the last 30 days, '+t.before+' in the 30 before'}>
    {arrows[t.kind]} {t.kind==='steady'?trendNames.steady:percent(t.change)}
  </em>
}
export type TrendFilter='all'|Exclude<TrendKind,'quiet'>
export function TrendTabs({value,onChange}:{value:TrendFilter;onChange:(v:TrendFilter)=>void}){
  const counts={rising:0,steady:0,easing:0}
  for(const c of monitored){const k=trendOf(c.trend).kind;if(k!=='quiet')counts[k]++}
  const tabs:[TrendFilter,string,number][]=[['all','All',monitored.length],['rising','Rising',counts.rising],['steady','Steady',counts.steady],['easing','Easing',counts.easing]]
  return <div className="trend-tabs" role="group" aria-label="Filter by 30-day trend" title="UCDP events in the last 30 days compared with the 30 before. Steady: within 10%.">
    {tabs.map(([id,label,n])=><button key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{label}<span>{n}</span></button>)}
  </div>
}
// Escalation changes of 5 points or more since the reader last marked the map as seen.
export function SinceVisit(){
  const ready=useStore(s=>!!s.service),readings=useStore(s=>s.readings)
  const [visit,setVisit]=useState(savedVisit)
  const scores=Object.fromEntries(monitored.map(c=>[c.id,readings[c.id]?.score??0]))
  useEffect(()=>{
    // The first visit only records a starting point.
    if(ready&&!savedVisit()){saveVisit(scores);setVisit(savedVisit())}
  },[ready])// eslint-disable-line react-hooks/exhaustive-deps
  if(!visit||!ready)return null
  const shifts=shiftsSince(visit,scores)
  if(!shifts.length)return null
  const rose=shifts.filter(s=>s.after>s.before).length
  return <section className="since-visit" aria-label="Changes since your last visit">
    <div className="since-head"><h2>Since your last visit</h2><span>{dateOf(visit.at,true)}, {atUTC(visit.at)} UTC</span></div>
    <p className="since-sum"><b>{rose}</b> {rose===1?'conflict':'conflicts'} escalated · <b>{shifts.length-rose}</b> eased</p>
    {shifts.slice(0,4).map(s=>{
      const c=byId.get(s.id)!
      return <a key={s.id} href={route(c)} className="since-row" onClick={e=>{e.preventDefault();store().select(c)}}>
        <Flags c={c}/><b>{c.name}</b><span className={s.after>s.before?'up':'down'}>{s.before} → {s.after}</span>
      </a>
    })}
    <div className="since-foot"><span>Saved in this browser only</span><button onClick={()=>{saveVisit(scores);setVisit(savedVisit())}}>Mark as seen</button></div>
  </section>
}
