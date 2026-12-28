import type {Map as MapGL} from 'maplibre-gl'
import type {Conflict,LonLat} from '../../shared/types'
import bbox from '@turf/bbox'
import {clamp} from '../../shared/time'
import {store,isSmall} from '../app/store'
export const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const HOME:LonLat=[-24,26.5]
export function padding(w:number,h:number,selected=store().selected){
  const small=isSmall()
  const left=small||store().collapsed?0:Math.round(clamp(w*.256,318,370))+36
  const focused=store().focus
  const timeline=selected&&store().replay?108:0
  const bottom=small?(focused?Math.min(h*.67,store().focusHeight||255)+9:store().collapsed?44+timeline:selected?Math.min(h*.44,351)+timeline:Math.min(h*.45,376)):selected?(store().replay?117:40):0
  // A hidden or still-sizing container can report zero height during startup.
  const right=small?0:clamp(w-1,0,17),top=small?clamp(h-1,0,timeline&&!focused?75:45):0
  return {left:Math.min(left,Math.max(0,w-right-1)),right,top,bottom:Math.round(clamp(h-100,0,bottom))}
}
export function earthZoom(w:number,h:number,lat=HOME[1]){
  const p=padding(w,h,null)
  const r=Math.min((w-p.left-p.right)*(isSmall()?.466:.432),(h-p.bottom-p.top)*(isSmall()?.47:.414))
  const v=r/(1.5*Math.max(1,h))
  return Math.log2(Math.max(100,r*(v+Math.sqrt(1+v*v)))*Math.cos(lat*Math.PI/180)*2*Math.PI/512)
}
export function theaterZoom(w:number,h:number,c:Conflict,zoom?:number){
  const pad=padding(w,h)
  const view=c.views?.find(v=>v.id===store().view)
  return Math.max(c.views?1.52:4.62,(zoom??view?.zoom??c.zoom)+Math.log2(Math.min(Math.max(1,w-pad.left-pad.right)/915,Math.max(1,h-pad.bottom-pad.top)/704)))
}
function campaignTarget(c:Conflict,fitMap:boolean){
  const {time,view,snapshots}=store()
  if(time===Date.parse(c.start))return
  const jump=c.jumps?.find(j=>Date.parse(j.date)===time&&(j.view??'all')===view)
  if(jump)return jump
  if(!fitMap)return
  const frame=snapshots.find(f=>f.timestamp===time&&f.theater===view)
  if(!frame)return
  const [west,south,east,north]=bbox(frame.data)
  const center:LonLat=[(west+east)/2,(south+north)/2]
  const width=Math.max(.2,east-west),height=Math.max(.2,(north-south)/Math.cos(center[1]*Math.PI/180))
  const zoom=clamp(Math.log2(360/512*Math.min(713/width,477/height)),2,8.48)
  return {center,zoom}
}
export function cameraTarget(w:number,h:number,c:Conflict|null,jump:'campaign'|'initial'|null){
  const view=c?.views?.find(v=>v.id===store().view)
  const area=jump&&c?.views?campaignTarget(c,jump==='campaign'):undefined
  return {center:area?.center??view?.center??c?.center??HOME,zoom:c?theaterZoom(w,h,c,area?.zoom):earthZoom(w,h),pitch:c?.views?12:c?(isSmall()?26:35):0,bearing:0,padding:padding(w,h,c)}
}
export function home(map:MapGL,c:Conflict|null,ms=1550,jump:'campaign'|'initial'|null=null){
  const target=cameraTarget(map.getContainer().clientWidth,map.getContainer().clientHeight,c,jump)
  if(!ms||reduced())map.jumpTo(target)
  else map.flyTo({...target,duration:ms,curve:1.04,essential:false})
}
export function installOrbit(map:MapGL){
  const canvas=map.getCanvas()
  let dragging=false,px=0,py=0
  const orbit=(dx:number,dy:number)=>{
    const z=map.getZoom(),center=map.getCenter()
    if(z<4.4){
      const lat=center.lat
      const scale=clamp(360*Math.cos(lat*Math.PI/180)/(512*2**z),.01,.92)
      const next=clamp(lat+dy*scale,-83.9,83.9)
      const zoom=z+Math.log2(Math.cos(next*Math.PI/180)/Math.cos(lat*Math.PI/180))
      map.jumpTo({center:[center.lng-dx*scale,next],zoom})
    }else{
      map.jumpTo({bearing:map.getBearing()+dx*.39,pitch:clamp(map.getPitch()-dy*.35,0,68)})
    }
  }
  const down=(e:PointerEvent)=>{
    if(e.pointerType==='touch'||e.button!==0||e.shiftKey||store().pan)return
    dragging=true;px=e.clientX;py=e.clientY;map.stop()
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor='grabbing'
    e.preventDefault()
  }
  const move=(e:PointerEvent)=>{
    if(!dragging||e.pointerType==='touch')return
    const dx=e.clientX-px,dy=e.clientY-py;px=e.clientX;py=e.clientY
    if(dx||dy)orbit(dx,dy)
  }
  const up=(e:PointerEvent)=>{
    if(!dragging)return
    dragging=false;canvas.style.cursor=''
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
  }
  const key=(e:KeyboardEvent)=>{
    if(e.altKey||e.ctrlKey||e.metaKey||store().section||!(e.target===canvas||e.target===document.body))return
    const dir:Record<string,LonLat>={ArrowRight:[22,0],ArrowLeft:[-22,0],ArrowUp:[0,-22],ArrowDown:[0,22]}
    const d=dir[e.key]
    if(d){
      e.preventDefault();map.stop()
      if(store().pan||e.shiftKey)map.panBy([-d[0],-d[1]],{duration:0})
      else orbit(...d)
    }
    else if(e.key==='+'||e.key==='=')map.zoomIn()
    else if(e.key==='-')map.zoomOut()
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointercancel',up)
  canvas.addEventListener('lostpointercapture',up)
  window.addEventListener('keydown',key)
  return ()=>{
    canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move)
    canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up)
    window.removeEventListener('keydown',key)
  }
}
