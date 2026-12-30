import {useLayoutEffect,useRef,useState,type MouseEvent,type PointerEvent,type KeyboardEvent} from 'react'
import {archive} from '../../shared/catalog'
import {daysPath,route} from '../../shared/routes'
import {DAY} from '../../shared/types'
import {coversDay,eraDate,eraDayAt,eraLayout,eraRatio,eraStart,eraTicks} from '../../shared/era'
import {clamp,dateOf,dayFloor} from '../../shared/time'
import {store,useStore,isSmall} from '../app/store'
import {archivePeriod,matchesConflict} from '../app/archive'
import {useNow} from '../app/clock'
import {DateChooser,useKeyboardDate} from './DateChooser'

const span=(start:string,end?:string)=>{
  const from=start.slice(0,4),to=end?.slice(0,4)
  return !to||from===to?from:from+'–'+to
}
const wars=archive.map(c=>({...c,label:c.name+'  '+span(c.start,c.end)}))
const byId=new Map(archive.map(c=>[c.id,c]))
const openings=archive.slice().reverse()
const percent=(value:number)=>value*100+'%'

// The date cursor and the individual replay links are separate hit targets.
export function Era(){
  const end=dayFloor(useNow()),hovered=useStore(s=>s.hovered),day=useStore(s=>s.archiveDate)
  const setDay=useStore(s=>s.setArchiveDate),query=useStore(s=>s.query)
  const body=useRef<HTMLElement>(null),track=useRef<HTMLDivElement>(null),axis=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(0),[compact,setCompact]=useState(false)
  const [tip,setTip]=useState<number|null>(null)
  const drag=useRef<{id:number;previous:number|null}|null>(null)
  const {step,...finishKey}=useKeyboardDate(setDay)
  useLayoutEffect(()=>{
    const panel=body.current!,el=track.current!
    const measure=()=>{
      const w=el.clientWidth
      setWidth(w);setCompact(isSmall()||w<595||innerHeight<615)
      if(panel.offsetHeight!==store().eraHeight)store().set({eraHeight:panel.offsetHeight})
    }
    measure()
    const watch=new ResizeObserver(measure)
    watch.observe(el);watch.observe(panel)
    window.addEventListener('resize',measure)
    return ()=>{watch.disconnect();window.removeEventListener('resize',measure)}
  },[])
  const lane=compact?13:26
  const rows=width?eraLayout(wars,{start:eraStart,end,width,charWidth:compact?0:6.4}):[]
  const lanes=Math.max(1,...rows.map(r=>r.lane+1))
  const open=(e:MouseEvent<HTMLAnchorElement>,id:string)=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault();store().select(byId.get(id)!)
  }
  function at(e:PointerEvent<HTMLDivElement>){
    const rect=track.current!.getBoundingClientRect()
    const x=e.clientX-rect.left
    if(x<=0)return eraStart
    if(x>=rect.width)return end
    const year=(e.target as HTMLElement).dataset.year
    if(year&&!drag.current)return year==='today'?end:Date.UTC(Number(year),0,1)
    // Let even a single-day operation be reached with a mouse on a century-wide axis.
    for(const c of archive){
      const start=Date.parse(c.start),finish=Date.parse(c.end!)
      const a=eraRatio(start,end)*rect.width,b=eraRatio(finish,end)*rect.width
      if(b-a<4&&Math.abs(x-(a+b)/2)<2)return dayFloor(start)
    }
    return eraDayAt(x/rect.width,end)
  }
  const link=(target:EventTarget)=>(target as HTMLElement).closest('a')
  function down(e:PointerEvent<HTMLDivElement>){
    if(e.button!==0||!e.isPrimary||link(e.target))return
    const value=at(e)
    e.preventDefault()
    axis.current?.focus({preventScroll:true})
    drag.current={id:e.pointerId,previous:day}
    e.currentTarget.setPointerCapture(e.pointerId)
    setTip(value);setDay(value,false)
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(!e.isPrimary||!drag.current&&(link(e.target)||e.pointerType==='touch')){setTip(null);return}
    const value=at(e)
    setTip(value)
    if(drag.current?.id===e.pointerId)setDay(value,false)
  }
  function finish(e:PointerEvent<HTMLDivElement>){
    if(drag.current?.id!==e.pointerId)return
    const cancel=e.type==='pointercancel'
    const value=cancel?drag.current.previous:store().archiveDate
    drag.current=null;setTip(null);setDay(value)
  }
  function key(e:KeyboardEvent<HTMLDivElement>){
    const current=store().archiveDate??eraStart
    const steps:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,PageDown:-365,PageUp:365}
    if(e.key==='Home')step(e,eraStart)
    else if(e.key==='End')step(e,end)
    else if(e.key==='Escape')step(e,null)
    else if(steps[e.key])step(e,clamp(current+steps[e.key]*DAY,eraStart,end))
    else return
    setTip(null)
  }
  return <section ref={body} className={'era glass'+(compact?' compact':'')+(day!==null?' dated':'')} aria-label="Wars since 1914">
    <div className="era-head">
      <b>Wars since 1914</b>
      <span className="era-hint">Click or drag to explore by date</span>
      <a className="era-days" href={daysPath+(day===null?'':'?date='+eraDate(day))}>Every day since 1914</a>
      <DateChooser day={day} end={end} setDay={setDay} label="Choose archive date" range="1914 and today" openings={openings}/>
    </div>
    <div ref={track} className="era-scrub" onPointerDown={down} onPointerMove={move}
      onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish} onPointerLeave={()=>{if(!drag.current)setTip(null)}}>
      <div className="era-track" style={{height:lanes*lane+7}}>
        {eraTicks(eraStart,end,10).map(t=><i key={t.label} className="era-grid" style={{left:percent(t.at)}}/>)}
        {rows.map(r=>{
          const c=byId.get(r.id)!
          const dim=day!==null&&!coversDay(c,day)||!matchesConflict(c,query)
          return <a key={r.id} href={route(c)} className={'era-war'+(hovered===r.id?' focused':'')+(r.flip?' flip':'')+(dim?' dim':'')} style={{left:r.x,top:r.lane*lane,width:r.w}}
            aria-label={'Replay '+c.name} title={c.name+' · '+archivePeriod(c)}
            onClick={e=>open(e,r.id)} onMouseEnter={()=>{setTip(null);if(!isSmall())store().set({hovered:c.id})}} onMouseLeave={()=>store().set({hovered:null})}
            onFocus={()=>store().set({hovered:r.id})} onBlur={()=>store().set({hovered:null})}>
            <span className="era-label">{c.name}<small>{span(c.start,c.end)}</small></span><i/>
          </a>
        })}
      </div>
      <div className="era-axis" ref={axis} tabIndex={0} role="slider" aria-label="Archive date" aria-valuetext={day===null?'All dates':dateOf(day)}
        aria-valuemin={0} aria-valuemax={(end-eraStart)/DAY} aria-valuenow={((day??eraStart)-eraStart)/DAY} onKeyDown={key} {...finishKey}>
        <span data-year="1914" style={{left:0}}>1914</span>
        {eraTicks(eraStart,end,width<330?40:20).filter(t=>t.at*width>52&&(1-t.at)*width>60)
          .map(t=><span data-year={t.label} key={t.label} style={{left:percent(t.at)}}>{t.label}</span>)}
        <span data-year="today" className="era-now">Today</span>
      </div>
      {day!==null&&<div className="era-cursor" style={{left:percent(eraRatio(day,end))}}/>}
      {tip!==null&&<><i className="era-guide" style={{left:percent(eraRatio(tip,end))}}/>
        <div className="era-tip" style={{left:'clamp(50px,'+percent(eraRatio(tip,end))+',100% - 50px)'}}>{dateOf(tip)}</div></>}
    </div>
  </section>
}
