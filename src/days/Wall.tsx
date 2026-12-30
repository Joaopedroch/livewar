import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react'
import {dayCount,onDay,timeOf,type Band,type War} from '../../shared/days'
import {clamp,dateOf} from '../../shared/time'
import {isSmall} from '../app/store'
import {dayAt,drawDay,drawWall,drawWar,gridOf,moveYears,type Grid,type Tones} from './paint'
import {many} from './text'

function paper(canvas:HTMLCanvasElement,g:Grid){
  const w=Math.round(g.width*g.dpr),h=Math.round(g.height*g.dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;canvas.style.width=g.width+'px';canvas.style.height=g.height+'px'}
  const c=canvas.getContext('2d')!
  c.setTransform(g.dpr,0,0,g.dpr,0,0)
  return c
}

// write is false while the pointer drags or a key is held, so the address changes once, at the end.
export function Wall({wars,out,bands,colors,day,lit,onChange,onTouch}:{wars:War[];out:ReadonlySet<string>;bands:Band[];colors:Tones;day:number;lit:War|null;onChange:(day:number,write:boolean)=>void;onTouch:()=>void}){
  const body=useRef<HTMLDivElement>(null),base=useRef<HTMLCanvasElement>(null),before=useRef<HTMLCanvasElement>(null),over=useRef<HTMLCanvasElement>(null)
  const tip=useRef<HTMLDivElement>(null),drag=useRef<number|null>(null),held=useRef<number|null>(null),painted=useRef<Band[]|null>(null)
  const [grid,setGrid]=useState<Grid|null>(null),[hover,setHover]=useState<{day:number;x:number;y:number}|null>(null),[fonts,setFonts]=useState(false)
  useLayoutEffect(()=>{
    const room=body.current!.parentElement!
    const measure=()=>{if(room.clientWidth>60&&room.clientHeight>60)setGrid(gridOf(room.clientWidth,room.clientHeight,isSmall(),clamp(devicePixelRatio||1,1,3)))}
    measure()
    const watch=new ResizeObserver(measure)
    watch.observe(room)
    document.fonts.load('650 20px Inter').catch(()=>{}).then(()=>setFonts(true))
    return ()=>watch.disconnect()
  },[])
  useLayoutEffect(()=>{
    if(!grid)return
    const old=before.current!
    if(painted.current&&painted.current!==bands){
      // Let the previous wall fade out over the new one.
      const c=paper(old,grid)
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,old.width,old.height);c.drawImage(base.current!,0,0)
      old.getAnimations().forEach(a=>a.cancel())
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)old.animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'})
    }
    painted.current=bands
    drawWall(paper(base.current!,grid),grid,bands,colors)
  },[grid,bands,colors,fonts])
  useLayoutEffect(()=>{
    if(!grid)return
    const c=paper(over.current!,grid)
    c.clearRect(0,0,grid.width,grid.height)
    base.current!.style.visibility=lit?'hidden':''
    if(lit)drawWar(c,grid,bands,colors,lit)
    drawDay(c,grid,day,hover?.day??null)
  },[grid,bands,colors,day,hover,lit,fonts])
  useEffect(()=>{
    const el=tip.current
    if(!el||!hover||!grid)return
    el.style.left=clamp(hover.x-el.offsetWidth/2,0,grid.width-el.offsetWidth)+'px'
    el.style.top=(hover.y<el.offsetHeight+18?hover.y+20:hover.y-el.offsetHeight-16)+'px'
  },[hover,grid])

  const point=(e:PointerEvent)=>{
    const box=body.current!.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top
    return {day:dayAt(grid!,x,y),x,y,inside:y>=grid!.top-6&&y<=grid!.bottom+6&&x>=grid!.left-6}
  }
  function down(e:PointerEvent<HTMLDivElement>){
    if(e.button||!e.isPrimary||!grid)return
    const p=point(e)
    if(!p.inside)return
    e.preventDefault()
    e.currentTarget.focus({preventScroll:true})
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current=p.day;setHover(p);onTouch();onChange(p.day,false)
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(!e.isPrimary||!grid)return
    const p=point(e)
    setHover(p.inside?p:null)
    if(drag.current!==null&&p.inside&&p.day!==drag.current){drag.current=p.day;onChange(p.day,false)}
  }
  function finish(e:PointerEvent<HTMLDivElement>){
    if(drag.current===null)return
    onChange(drag.current,true)
    drag.current=null
    if(e.pointerType!=='mouse')setHover(null)
  }
  function key(e:KeyboardEvent){
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const next:Record<string,()=>number>={
      ArrowLeft:()=>day-1,ArrowRight:()=>day+1,ArrowUp:()=>moveYears(day,-1),ArrowDown:()=>moveYears(day,1),
      PageUp:()=>moveYears(day,-10),PageDown:()=>moveYears(day,10),Home:()=>0,End:()=>dayCount-1
    }
    if(!next[e.key])return
    e.preventDefault()
    held.current=clamp(next[e.key](),0,dayCount-1)
    setHover(null);onTouch();onChange(held.current,false)
  }
  const release=()=>{if(held.current!==null){onChange(held.current,true);held.current=null}}
  const left=onDay(wars,day,out).length,under=hover?onDay(wars,hover.day,out):[]
  const holder=bands.find(b=>b.from<=day&&day<=b.to)?.war
  return <div className="days-wall" ref={body} style={{height:grid?.height}} tabIndex={0} role="slider" aria-label="Day" aria-orientation="horizontal"
    aria-valuemin={0} aria-valuemax={dayCount-1} aria-valuenow={day} aria-valuetext={dateOf(timeOf(day))+'. '+(left?many(left,'war')+' on record. '+holder?.name:'No war on record')}
    onKeyDown={key} onKeyUp={release} onBlur={release}
    onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onPointerLeave={()=>{if(drag.current===null)setHover(null)}}>
    <canvas ref={base} aria-hidden/><canvas ref={before} className="days-before" aria-hidden/><canvas ref={over} aria-hidden/>
    {hover&&<div className="days-tip" ref={tip} aria-hidden><b>{dateOf(timeOf(hover.day))}</b>{under.length===1?under[0].war.name:under.length?many(under.length,'war'):'No war on record'}</div>}
  </div>
}
