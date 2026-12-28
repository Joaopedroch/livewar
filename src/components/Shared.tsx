import type {CSSProperties,ReactNode} from 'react'
import {ArrowUpRight,Check,ChevronRight,Clock3} from 'lucide-react'
import {level} from '../../worker/intelligence/escalation'
import {elapsed,dateOf,atUTC} from '../../shared/time'
import type {Conflict,Model} from '../../shared/types'
import {useNow} from '../app/clock'
export function Flags({c}:{c:Conflict}){
  if(c.emblem)return <span className="flags archival"><Mini kind={c.emblem} size={46} animate={false}/></span>
  if(c.mode==='simulation')return <span className="flags fictional"><i/><i/></span>
  return <span className="flags" aria-hidden>{c.flags.slice(0,2).map((f,i)=><img key={i} alt="" src={'/flags/'+f+'.svg'}/>)}</span>
}
export function Mini({kind,size=36,animate=true}:{kind:Model;size?:number;animate?:boolean}){
  return <span className={'model-sprite '+(animate?'animated':'')} style={{width:size,height:size,backgroundImage:'url(/sprites/'+kind+'.webp)'}} aria-hidden/>
}
export function External({url,children,className=''}:{url:string;children:ReactNode;className?:string}){
  return /^https?:\/\//i.test(url)?<a href={url} rel="noreferrer noopener" target="_blank" className={className}>{children} <ArrowUpRight size={13}/></a>:<span className={className}>{children}</span>
}
export function Duration({c,time,compact=false}:{c:Conflict;time?:number;compact?:boolean}){
  const now=useNow(),until=time??(c.end?Date.parse(c.end):now)
  const [day,h,m,s]=elapsed(Date.parse(c.start),until)
  const title=(c.precision==='approximate'?'Approximate · ':'')+c.basis+' · '+dateOf(c.start)+' · '+(c.precision==='minute'?atUTC(Date.parse(c.start)):'date anchored at 00:00')+' UTC'
  if(compact)return <span className="duration-small" title={title}><Clock3 size={12}/>{c.precision==='approximate'?'≈ ':''}{day}d {h}h {m}m</span>
  return <div className="duration" title={title} aria-label={day+' days '+h+' hours '+m+' minutes '+s+' seconds'}>
    {[day,h,m,s].map((v,i)=><span key={i}><b>{v}</b><small>{['Days','Hours','Minutes','Seconds'][i]}</small></span>)}
  </div>
}
export function Score({value,words=false}:{value:number;words?:boolean}){
  const l=level(value)
  return <span className="score" style={{'--tone':l.color} as CSSProperties}>{words&&<><i/>{l.name} </>}{value}</span>
}
export function Spark({values,score}:{values:number[];score:number}){
  const pts=values.slice(-30)
  if(pts.length<2)return null
  const max=Math.max(...pts,1)
  const color=level(score).color
  const points=pts.map((y,i)=>[i*54/(pts.length-1),20-17*(y/max)] as const)
  let d='M0 '+points[0]?.[1]
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i],last=points[i-1]
    d+=' Q '+last[0]+' '+last[1]+' '+(x+last[0])*.5+' '+(y+last[1])*.5
  }
  d+=' L54 '+points.at(-1)?.[1]
  return <svg className="spark" viewBox="0 0 56 24" fill="none" style={{color}} aria-hidden><path d={d+'L54 24H0Z'} fill="currentColor" opacity=".1"/><path d={d} stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.55"/></svg>
}
export function Next(){return <ChevronRight className="next" size={17}/>}
export function Tick({on}:{on:boolean}){return <span className={'tick '+(on?'on':'')}>{on&&<Check size={12} strokeWidth={3}/>}</span>}
