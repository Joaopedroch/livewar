import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {X,Copy,Download,Link2,Check} from 'lucide-react'
import type {Feature,FeatureCollection,MultiPolygon,Polygon} from 'geojson'
import type {Conflict,WarEvent} from '../../shared/types'
import {conciseHeadline} from '../../shared/briefing'
import {route,site} from '../../shared/routes'
import {atUTC,dateOf} from '../../shared/time'
import {isClaim,statusNames} from '../../shared/insight'

const W=1200,H=630
let countries:Promise<FeatureCollection<Polygon|MultiPolygon>>|null=null
// The map already downloaded this file, so the card reads it from the cache.
const land=()=>countries??=fetch('/maps/countries.geojson').then(r=>r.json())
export const eventLink=(c:Conflict,e:WarEvent)=>site+route(c)+'?event='+encodeURIComponent(e.id)
function wrap(ctx:CanvasRenderingContext2D,text:string,width:number){
  const lines:string[]=[]
  let line=''
  for(const word of text.split(/\s+/)){
    const next=line?line+' '+word:word
    if(ctx.measureText(next).width>width&&line){lines.push(line);line=word}else line=next
  }
  if(line)lines.push(line)
  return lines
}
async function draw(canvas:HTMLCanvasElement,c:Conflict,e:WarEvent){
  // Theme colors when the page defines them, otherwise the current dark palette.
  const fallback:Record<string,string>={panel:'#0e141e',text:'#f1f4f9',muted:'#9ba6b7',faint:'#7d899d',line:'#ffffff16',border:'#ffffff24',
    land:'#1d2633',ocean:'#0a1019',high:'#e0b44a'}
  const css=getComputedStyle(document.documentElement),tone=(name:string)=>css.getPropertyValue('--'+name).trim()||fallback[name]
  const sans=getComputedStyle(document.body).fontFamily,mono=tone('mono')||'ui-monospace,Consolas,monospace'
  const ctx=canvas.getContext('2d')!
  await document.fonts.ready
  ctx.fillStyle=tone('panel');ctx.fillRect(0,0,W,H)
  // Locator map: a plain projection around the event, about 12 degrees across.
  const box=560,[lon,lat]=e.coordinates??c.center,k=Math.cos(lat*Math.PI/180),span=12,scale=box/span
  const P=([x,y]:number[])=>[box/2+(x-lon)*k*scale,H/2-(y-lat)*scale]
  ctx.save();ctx.beginPath();ctx.rect(0,0,box,H);ctx.clip()
  ctx.fillStyle=tone('ocean');ctx.fillRect(0,0,box,H)
  try{
    const data=await land()
    ctx.lineWidth=1.2;ctx.fillStyle=tone('land');ctx.strokeStyle=tone('border')
    for(const f of data.features as Feature<Polygon|MultiPolygon>[]){
      const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates
      ctx.beginPath()
      for(const poly of polys)for(const ring of poly){
        if(!ring.some(([x,y])=>Math.abs(x-lon)<span*1.6/k&&Math.abs(y-lat)<span))continue
        ring.forEach((pt,i)=>{const [x,y]=P(pt);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)})
        ctx.closePath()
      }
      ctx.fill();ctx.stroke()
    }
  }catch{/* the card still carries the coordinates in text */}
  const [x,y]=P([lon,lat])
  if(e.coordinates){
    if(e.precisionKm){
      ctx.setLineDash([6,6]);ctx.strokeStyle=tone('text');ctx.lineWidth=1.5
      ctx.beginPath();ctx.arc(x,y,Math.max(16,e.precisionKm/111*scale),0,Math.PI*2);ctx.stroke();ctx.setLineDash([])
    }
    ctx.fillStyle=tone('text');ctx.beginPath();ctx.moveTo(x,y-13);ctx.lineTo(x+13,y);ctx.lineTo(x,y+13);ctx.lineTo(x-13,y);ctx.closePath();ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle=tone('line');ctx.fillRect(box,0,1,H)
  // Text column
  const left=box+56,width=W-left-56
  const outlets=e.assessment?.publishers??e.assessment?.independent??e.source_urls.length
  const status=isClaim(e)?statusNames[e.status]:e.status==='dataset'?'UCDP record':e.status==='candidate'?'UCDP candidate':'Record'
  ctx.textBaseline='top';ctx.fillStyle=e.status==='disputed'?tone('high'):tone('muted')
  ctx.font='500 22px '+mono
  ctx.fillText(status+(outlets?' · '+outlets+(outlets===1?' source':' sources'):''),left,64)
  ctx.fillStyle=tone('text');ctx.font='650 46px '+sans
  const lines=wrap(ctx,conciseHeadline(e.title),width).slice(0,4)
  lines.forEach((l,i)=>ctx.fillText(l,left,112+i*56))
  let row=112+lines.length*56+30
  const facts:[string,string][]=[['When',dateOf(e.timestamp)+(e.precision==='minute'?', '+atUTC(e.timestamp)+' UTC':'')]]
  if(e.place)facts.push(['Where',e.place])
  if(e.coordinates&&e.precisionKm)facts.push(['Precision','about '+e.precisionKm+' km'])
  for(const [name,value] of facts){
    ctx.font='400 20px '+mono;ctx.fillStyle=tone('faint');ctx.fillText(name,left,row)
    ctx.font='500 25px '+sans;ctx.fillStyle=tone('text');ctx.fillText(value,left+140,row-3)
    row+=40
  }
  ctx.fillStyle=tone('line');ctx.fillRect(left,H-104,width,1)
  ctx.fillStyle=tone('text');ctx.font='700 30px '+sans;ctx.fillText('LIVEWAR',left,H-80)
  ctx.font='400 18px '+mono;ctx.fillStyle=tone('muted')
  const stamp=dateOf(Date.now(),true)+' '+atUTC(Date.now())+' UTC'
  ctx.fillText(stamp,W-56-ctx.measureText(stamp).width,H-72)
  ctx.fillText('livewar.org · '+c.name,left,H-40)
}
// A 1200 × 630 image of one event. It always carries the status, source count and date.
export function ShareCard({c,e,close}:{c:Conflict;e:WarEvent;close:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [done,setDone]=useState('')
  useEffect(()=>{if(canvas.current)void draw(canvas.current,c,e)},[c,e])
  useEffect(()=>{
    const key=(k:KeyboardEvent)=>{if(k.key==='Escape'){k.preventDefault();close()}}
    window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true)
  },[close])
  const flash=(what:string)=>{setDone(what);setTimeout(()=>setDone(''),1600)}
  const blob=()=>new Promise<Blob>((ok,fail)=>canvas.current!.toBlob(b=>b?ok(b):fail(Error('No image')),'image/png'))
  const copyImage=async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob()})]);flash('image')}catch{flash('fail')}}
  const copyLink=async()=>{try{await navigator.clipboard.writeText(eventLink(c,e));flash('link')}catch{flash('fail')}}
  const save=async()=>{
    const url=URL.createObjectURL(await blob()),a=document.createElement('a')
    a.href=url;a.download='livewar-'+e.id+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return createPortal(<div className="share-shade" onClick={close}>
    <section className="share-sheet" role="dialog" aria-modal="true" aria-label="Share event" onClick={x=>x.stopPropagation()}>
      <div className="share-head"><h2>Share event</h2><button className="plain-btn" aria-label="Close" onClick={close}><X size={18}/></button></div>
      <canvas ref={canvas} width={W} height={H}/>
      <div className="share-actions">
        <button className="solid" onClick={copyImage}>{done==='image'?<Check size={15}/>:<Copy size={15}/>}Copy image</button>
        <button onClick={copyLink}>{done==='link'?<Check size={15}/>:<Link2 size={15}/>}Copy event link</button>
        <button onClick={save}><Download size={15}/>Download PNG</button>
        <small>{done==='fail'?'This browser blocked the clipboard. Use Download.':'1200 × 630. The image always shows the status, source count and date.'}</small>
      </div>
    </section>
  </div>,document.body)
}
