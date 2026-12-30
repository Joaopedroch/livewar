import {useLayoutEffect,useMemo,useRef} from 'react'
import {ChevronDown,ChevronRight} from 'lucide-react'
import {alone,dayOf,onDay,timeOf,wall,warYears,type War} from '../../shared/days'
import {route} from '../../shared/routes'
import {dateOf} from '../../shared/time'
import {External} from '../components/Shared'
import {fillOf,type Tones} from './paint'
import {many} from './text'

const ucdpStart=dayOf(Date.UTC(1946,0,1))
const date=(day:number)=>dateOf(timeOf(day)).replaceAll(' ','\u00a0')

type Props={wars:War[];out:ReadonlySet<string>;day:number;holder:War|null;colors:Tones;open:string|null|undefined
  onOpen:(id:string|null)=>void;onLight:(id:string|null)=>void;onToggle:(id:string)=>void}
export function WarList({wars,out,day,holder,colors,open,onOpen,onLight,onToggle}:Props){
  const before=useMemo(()=>wars.filter(w=>[...w.sure,...w.maybe].some(([from])=>from<ucdpStart)).length,[wars])
  const original=useMemo(()=>wall(wars),[wars])
  // The order never changes when a war is left out, so the way back stays under the same pointer.
  const first=original.find(b=>b.from<=day&&day<=b.to)?.war
  const list=onDay(wars,day).sort((a,b)=>Number(b.war===first)-Number(a.war===first))
  const left=list.filter(x=>!out.has(x.war.id)),run=left.length<2?alone(wars,day,out):null
  const shown=open===undefined?list[0]?.war.id:open
  // The question and its way back take each other's place, so the focus moves between them.
  const rows=useRef<HTMLUListElement>(null),asked=useRef<string|null>(null)
  const ask=(id:string)=>{asked.current=id;onToggle(id)}
  useLayoutEffect(()=>{
    const row=asked.current&&rows.current?.querySelector('[data-war="'+asked.current+'"]')
    asked.current=null
    if(!row)return
    (row.querySelector<HTMLElement>('.days-ask')??row.querySelector<HTMLElement>('.days-war'))!.focus({preventScroll:true})
    row.scrollIntoView({block:'nearest'})
  },[out])
  return <>
    <h2 className="days-count" aria-live="polite">{left.length===list.length?many(left.length,'war')+' on record':left.length?left.length+' of '+list.length+' wars left':'No war left on record'}</h2>
    <div className="days-list" key={day}>
      <ul aria-label="Wars on this day" ref={rows}>{list.map(({war,sure})=>{
        const gone=out.has(war.id),active=!gone&&shown===war.id
        const page=war.page&&war.page[1]<=day?war.page[0]:null
        return <li key={war.id} data-war={war.id} className={(gone?'gone':'')+(active?' open':'')}
          onPointerEnter={e=>{if(e.pointerType==='mouse'&&!gone)onLight(war.id)}} onPointerLeave={()=>onLight(null)}>
          <button className="days-war" aria-expanded={active} disabled={gone} onClick={()=>{onOpen(active?null:war.id);onLight(active?null:war.id)}}
            onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))onLight(war.id)}} onBlur={()=>onLight(null)}>
            <i style={war===holder?{background:fillOf(war,colors),boxShadow:'none'}:undefined}/>
            <span><b>{war.name}</b><small>On record {warYears(war,day)}{!sure&&' · date uncertain'}</small></span>
            {!gone&&list.length>1&&<ChevronDown size={15}/>}
          </button>
          {active&&<div className="days-more">
            <p>{war.sides}</p>
            <p className="days-links">
              {page&&<a href={route(page)} aria-label={war.name+' on LiveWar'}>On LiveWar <ChevronRight size={13}/></a>}
              {war.sources.map(([label,url])=><External key={label} url={url}>{label}</External>)}
            </p>
            <button className="days-ask" aria-label={'Without this war? '+war.name} onClick={()=>ask(war.id)}>Without this war?</button>
          </div>}
          {gone&&<button className="days-ask" aria-label={'Count again: '+war.name} onClick={()=>ask(war.id)}>Count again</button>}
        </li>
      })}</ul>
      {run&&<p className="days-alone"><b>{many(run[1]-run[0]+1,'day')}</b> No {left.length?'other war':'war left'} on record from {date(run[0])} to {date(run[1])}</p>}
      {day<ucdpStart&&<p className="days-note">Before 1946 this page has {before} selected wars, not every war fought.</p>}
    </div>
  </>
}
