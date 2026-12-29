import {useLayoutEffect,useRef,useState,type MouseEvent} from 'react'
import {archive} from '../../shared/catalog'
import {route} from '../../shared/routes'
import {eraLayout,eraStart,eraTicks} from '../../shared/era'
import {dateOf} from '../../shared/time'
import {store,useStore,isSmall} from '../app/store'
import {useNow} from '../app/clock'

const LANE=26
const span=(start:string,end?:string)=>{
  const from=new Date(start).getUTCFullYear(),to=end?new Date(end).getUTCFullYear():null
  return to===null?from+'–':from===to?String(from):from+'–'+to
}
// Every archived war on one axis from 1914 to today. Each bar opens the war's existing replay.
export function Era(){
  const now=useNow(),hovered=useStore(s=>s.hovered)
  const track=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0)
  useLayoutEffect(()=>{
    const el=track.current
    if(!el)return
    const watch=new ResizeObserver(([entry])=>setWidth(entry.contentRect.width))
    watch.observe(el);return ()=>watch.disconnect()
  },[])
  const end=Math.max(now,Date.now())
  const rows=width?eraLayout(archive.map(c=>({...c,label:c.name+'  '+span(c.start,c.end)})),{start:eraStart,end,width}):[]
  const lanes=Math.max(1,...rows.map(r=>r.lane+1))
  const byId=new Map(archive.map(c=>[c.id,c]))
  const open=(e:MouseEvent<HTMLAnchorElement>,id:string)=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault();store().select(byId.get(id)!)
  }
  return <section className="era glass" aria-label="Wars since 1914">
    <div className="era-head"><b>Wars since 1914</b><span>Choose a war to replay it</span></div>
    <div className="era-track" ref={track} style={{height:lanes*LANE+8}}>
      {eraTicks(eraStart,end,10).map(t=><i key={t.label} className="era-grid" style={{left:t.at*100+'%'}}/>)}
      {rows.map(r=>{
        const c=byId.get(r.id)!
        return <a key={r.id} href={route(c)} className={'era-war'+(hovered===r.id?' focused':'')+(r.flip?' flip':'')} style={{left:r.x,top:r.lane*LANE,width:Math.max(r.w,1)}}
          title={c.name+' · '+dateOf(c.start)+(c.end&&!c.shortOperation?' – '+dateOf(c.end):'')}
          onClick={e=>open(e,r.id)} onMouseEnter={()=>{if(!isSmall())store().set({hovered:r.id})}} onMouseLeave={()=>store().set({hovered:null})}
          onFocus={()=>store().set({hovered:r.id})} onBlur={()=>store().set({hovered:null})}>
          <span className="era-label">{c.name}<small>{span(c.start,c.end)}</small></span><i style={{width:r.w}}/>
        </a>
      })}
    </div>
    <div className="era-axis" aria-hidden>
      <span style={{left:0}}>1914</span>
      {eraTicks(eraStart,end,20).filter(t=>t.at>.06&&t.at<.92).map(t=><span key={t.label} style={{left:t.at*100+'%'}}>{t.label}</span>)}
      <span className="era-now">Today</span>
    </div>
  </section>
}
