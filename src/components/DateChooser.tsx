import {useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {ArrowRight,CalendarDays,ChevronLeft,ChevronRight,RotateCcw} from 'lucide-react'
import {DAY} from '../../shared/types'
import {eraDate,eraStart,parseEraDate} from '../../shared/era'
import {clamp,dateOf,dayFloor} from '../../shared/time'

// write is false while a key is held or a pointer drags. The last day is then sent once more.
export type SetDay=(day:number|null,write?:boolean)=>void

// Keyboard repeat can exceed the browser's history write limit. Keep the
// page responsive during a hold, then publish the final day on release.
export function useKeyboardDate(setDay:SetDay){
  const pending=useRef<{day:number|null}|null>(null)
  const step=(e:KeyboardEvent,day:number|null)=>{
    e.preventDefault()
    pending.current={day}
    setDay(day,false)
  }
  const commit=()=>{
    if(!pending.current)return
    const {day}=pending.current
    pending.current=null
    setDay(day)
  }
  return {step,onKeyUp:commit,onBlur:commit}
}

export function DateChooser({day,end,setDay,label,range,openings,clearable=true}:{day:number|null;end:number;setDay:SetDay;label:string;range:string;openings:{name:string;start:string}[];clearable?:boolean}){
  const button=useRef<HTMLButtonElement>(null),popup=useRef<HTMLFormElement>(null),field=useRef<HTMLInputElement>(null)
  const [open,setOpen]=useState(false),[error,setError]=useState(false)
  const {step,...finishKey}=useKeyboardDate(setDay)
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
      const tall=form.offsetHeight,above=b.top-9-tall,below=b.bottom+9
      form.style.top=clamp(above<top&&below+tall<=top+h?below:above,top,top+h-tall)+'px'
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
    {clearable&&day!==null&&<button type="button" className="era-reset" onClick={()=>setDay(null)} title="Show all dates"><RotateCcw size={13}/>All dates</button>}
    <div className="era-picker">
      {day!==null&&<button aria-label="Previous day" disabled={day<=eraStart} {...dayButton(day-DAY)}><ChevronLeft size={16}/></button>}
      <button ref={button} className="era-date" aria-haspopup="dialog" aria-expanded={open} aria-label={label}
        onClick={show}><CalendarDays size={15}/>{day===null?'Pick a date':dateOf(day)}</button>
      {day!==null&&<button aria-label="Next day" disabled={day>=end} {...dayButton(day+DAY)}><ChevronRight size={16}/></button>}
    </div>
    <form className="era-popup glass" popover="auto" ref={popup} role="dialog" aria-label={label}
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
      {error&&<p role="alert">Enter a year or YYYY-MM-DD between {range}.</p>}
      <strong>Jump to an opening date</strong>
      {openings.map(c=><button type="button" key={c.name} onClick={()=>pick(dayFloor(Date.parse(c.start)))}>
        <span>{c.name}</span><time>{dateOf(c.start)}</time></button>)}
    </form>
  </div>
}
