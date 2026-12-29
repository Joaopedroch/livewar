import {useLayoutEffect,useRef,useState,type MouseEvent,type PointerEvent,type KeyboardEvent} from 'react'
import {ArrowRight,CalendarDays,ChevronLeft,ChevronRight,RotateCcw} from 'lucide-react'
import {archive} from '../../shared/catalog'
import {route} from '../../shared/routes'
import {DAY} from '../../shared/types'
import {coversDay,eraDate,eraDayAt,eraLayout,eraRatio,eraStart,eraTicks,parseEraDate} from '../../shared/era'
import {clamp,dateOf,dayFloor} from '../../shared/time'
import {store,useStore,isSmall} from '../app/store'
import {archivePeriod,matchesConflict} from '../app/archive'
import {useNow} from '../app/clock'

const span=(start:string,end?:string)=>{
  const from=start.slice(0,4),to=end?.slice(0,4)
  return !to||from===to?from:from+'–'+to
}
const wars=archive.map(c=>({...c,label:c.name+'  '+span(c.start,c.end)}))
const byId=new Map(archive.map(c=>[c.id,c]))
const percent=(value:number)=>value*100+'%'

// Keyboard repeat can exceed the browser's history write limit. Keep the
// globe responsive during a hold, then publish the final day on release.
function useKeyboardDate(){
  const pending=useRef(false)
  const step=(e:KeyboardEvent,day:number|null)=>{
    e.preventDefault()
    pending.current=true
    store().setArchiveDate(day,false)
  }
  const commit=()=>{
    if(!pending.current)return
    pending.current=false
    store().setArchiveDate(store().archiveDate)
  }
  return {step,onKeyUp:commit,onBlur:commit}
}

function DateChooser({day,end}:{day:number|null;end:number}){
  const button=useRef<HTMLButtonElement>(null),popup=useRef<HTMLFormElement>(null),field=useRef<HTMLInputElement>(null)
  const [open,setOpen]=useState(false),[error,setError]=useState(false)
  const setDay=useStore(s=>s.setArchiveDate)
  const {step,...finishKey}=useKeyboardDate()
  function dayButton(value:number){
    return {...finishKey,onClick:()=>setDay(value),onKeyDown:(e:KeyboardEvent)=>{
      if(e.key==='Enter')step(e,value)
    }}
  }
  function pick(value:number){
    popup.current?.hidePopover()
    setDay(value)
    button.current?.focus({preventScroll:true})
  }
  function show(){
    const form=popup.current!,input=field.current!
    setError(false)
    input.value=day===null?'':eraDate(day)
    form.showPopover()
    input.focus({preventScroll:true});input.select()
  }
  useLayoutEffect(()=>{
    const form=popup.current!
    const place=()=>{
      const v=window.visualViewport,b=button.current!.getBoundingClientRect()
      const left=(v?.offsetLeft??0)+8,top=(v?.offsetTop??0)+8
      const w=(v?.width??innerWidth)-16,h=(v?.height??innerHeight)-16
      const width=Math.min(w,334)
      Object.assign(form.style,{width:width+'px',maxHeight:h+'px',left:clamp(b.right-width,left,left+w-width)+'px'})
      form.style.top=clamp(b.top-9-form.offsetHeight,top,top+h-form.offsetHeight)+'px'
    }
    const toggle=()=>{const visible=form.matches(':popover-open');setOpen(visible);if(visible)place()}
    const observer=new ResizeObserver(()=>{if(form.matches(':popover-open'))place()})
    observer.observe(form)
    form.addEventListener('toggle',toggle)
    window.addEventListener('resize',place)
    window.visualViewport?.addEventListener('resize',place)
    return ()=>{
      observer.disconnect()
      form.removeEventListener('toggle',toggle)
      window.removeEventListener('resize',place)
      window.visualViewport?.removeEventListener('resize',place)
    }
  },[])
  return <div className="era-actions">
    {day!==null&&<button type="button" className="era-reset" onClick={()=>setDay(null)} title="Show all dates"><RotateCcw size={13}/>All dates</button>}
    <div className="era-picker">
      {day!==null&&<button aria-label="Previous day" disabled={day<=eraStart} {...dayButton(day-DAY)}><ChevronLeft size={16}/></button>}
      <button ref={button} className="era-date" aria-haspopup="dialog" aria-expanded={open} aria-label="Choose archive date"
        onClick={show}><CalendarDays size={15}/>{day===null?'Pick a date':dateOf(day)}</button>
      {day!==null&&<button aria-label="Next day" disabled={day>=end} {...dayButton(day+DAY)}><ChevronRight size={16}/></button>}
    </div>
    <form className="era-popup glass" popover="auto" ref={popup} role="dialog" aria-label="Choose archive date"
      onSubmit={e=>{
        e.preventDefault()
        const text=field.current!.value.trim()
        const value=parseEraDate(text.length===4?text+'-01-01':text,end)
        if(value===null){setError(true);field.current!.select()}
        else pick(value)
      }}>
      <label htmlFor="era-entry">Year or date in UTC</label>
      <div className="era-entry">
        <input ref={field} id="era-entry" placeholder="1944 or 1944-06-06" autoComplete="off" maxLength={10} aria-invalid={error} onChange={()=>setError(false)}/>
        <button type="submit" className="solid">Go <ArrowRight size={14}/></button>
      </div>
      {error&&<p role="alert">Enter a year or YYYY-MM-DD between 1914 and today.</p>}
      <strong>Jump to an opening date</strong>
      {archive.slice().reverse().map(c=><button type="button" key={c.id} onClick={()=>pick(dayFloor(Date.parse(c.start)))}>
        <span>{c.name}</span><time>{dateOf(c.start)}</time></button>)}
    </form>
  </div>
}

// The date cursor and the individual replay links are separate hit targets.
export function Era(){
  const end=dayFloor(useNow()),hovered=useStore(s=>s.hovered),day=useStore(s=>s.archiveDate)
  const setDay=useStore(s=>s.setArchiveDate),query=useStore(s=>s.query)
  const body=useRef<HTMLElement>(null),track=useRef<HTMLDivElement>(null),axis=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(0),[compact,setCompact]=useState(false)
  const [tip,setTip]=useState<number|null>(null)
  const drag=useRef<{id:number;previous:number|null}|null>(null)
  const {step,...finishKey}=useKeyboardDate()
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
      <DateChooser day={day} end={end}/>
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
