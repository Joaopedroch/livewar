import type {Map as MapGL} from 'maplibre-gl'
import type {Conflict} from '../../shared/types'
import {clamp} from '../../shared/time'

export type Box=[number,number,number,number]
type Pos={x:number;y:number}
const preference=['cuba','haiti','colombia','ukraine','gaza','sudan','myanmar','iran-war','mali','dr-congo','pakistan','nigeria','yemen','somalia','mexico','colombia','haiti','ethiopia','syria','ecuador','india','philippines','mozambique','west-papua']
const intersect=(a:Box,b:Box)=>a[2]>b[0]&&a[0]<b[2]&&a[3]>b[1]&&a[1]<b[3]
// Project every visible record, then declutter in screen space. An offset marker
// retains its geographic anchor via a short leader, like Geowatch.
export function positionPins(map:MapGL,items:Conflict[],root:HTMLElement,hovered:string|null,hide:boolean,browsing=false,tools:Box[]=[]){
  const w=map.getContainer().clientWidth,h=map.getContainer().clientHeight
  const small=w<=760,center=map.getCenter(),padding={left:0,bottom:0,...map.getPadding()},zoom=map.getZoom()
  const cx=map.project(center)
  const R=512*2**zoom/(2*Math.PI*Math.cos(center.lat*Math.PI/180))
  const d=h/(2*Math.tan(map.getVerticalFieldOfView()*Math.PI/360))
  const rad=R/Math.sqrt(1+2*R/d)
  const shade=root.parentElement!.querySelector<HTMLElement>('.limb')!
  shade.style.cssText='left:'+cx.x+'px;top:'+cx.y+'px;width:'+rad*2+'px;height:'+rad*2+'px;opacity:'+(map.getPitch()<2?clamp((3.45-zoom)*2):0)
  shade.style.display=zoom>3.5?'none':''
  const occupied=tools.slice(),positions=new Map<string,Pos>()
  const priority=(c:Conflict)=>browsing?items.indexOf(c):preference.indexOf(c.id)<0?200:preference.indexOf(c.id)
  const list=items.slice().sort((a,b)=>priority(a)-priority(b))
  const anchors:Pos[]=[]
  const gap=browsing&&items.length<=12?(small?24:31):small?13:19
  const blocked=(x:number,y:number)=>anchors.some(a=>(a.x-x)**2+(a.y-y)**2<gap**2)
    ||tools.some(box=>intersect(box,[x-10,y-10,x+10,y+10]))
  for(const c of list){
    const pin=root.querySelector<HTMLElement>('[data-pin="'+c.id+'"]')
    if(!pin)continue
    if(hide){pin.hidden=true;continue}
    const p=map.project(c.center)
    if(p.x<-25||p.y<-25||p.x>w+25||p.y>h+25||!Number.isFinite(p.x+p.y)){
      pin.hidden=true;continue
    }
    // A tilted globe projects points on the far hemisphere into the same
    // pixels as nearer countries. Invert that projection on the visible surface.
    const surface=map.unproject(p)
    const delta=Math.abs(((surface.lng-c.center[0])%360+540)%360-180)
    if(!Number.isFinite(surface.lat+delta)||delta>.05||Math.abs(surface.lat-c.center[1])>.05){
      pin.hidden=true;continue
    }
    pin.hidden=false
    let x=p.x,y=p.y
    for(let i=1;i<=128&&blocked(x,y);i++){
      x=p.x+Math.sqrt(i)*6*cos(i)
      y=p.y+Math.sqrt(i)*6*Math.sin(i*2.399963)
    }
    const distance=Math.hypot(p.y-y,p.x-x)
    const leader=pin.firstElementChild as HTMLElement
    leader.style.width=(distance>4?distance:0)+'px'
    leader.style.transform='rotate('+Math.atan2(p.y-y,p.x-x)+'rad)'
    const major=priority(c)<14||zoom>3.2
    pin.dataset.minor=String(!major)
    pin.style.transform='translate3d('+x+'px,'+y+'px,0)'
    anchors.push({x,y})
    occupied.push([x-gap*.5,y-gap*.5,x+gap*.5,y+gap*.5])
    positions.set(c.id,{x,y})
  }
  for(const c of list){
    const p=positions.get(c.id)
    if(!p)continue
    const pin=root.querySelector<HTMLElement>('[data-pin="'+c.id+'"]')!
    const label=pin.querySelector<HTMLElement>('.pin-label')!
    const wLabel=Math.ceil((label.textContent?.length??c.label.length)*(small?6.3:7.25)+9)
    // Keep label boxes outside the larger hit areas of archived wars.
    const r=Math.ceil(gap/2)+4
    label.hidden=true
    if((priority(c)>=(small?6:13)&&zoom<3.15)||hovered===c.id)continue
    const dx=p.x-cx.x,dy=p.y-cx.y
    const opts=[[r,-10],[-wLabel-r,-10],[-wLabel/2,-r-20],[-wLabel/2,r]]
    if(dx<0)opts.reverse()
    if(dy<-30)opts.unshift([-wLabel/2,-r-20])
    for(const [a,b] of opts){
      const x=p.x+a,y=p.y+b
      const box:Box=[x-3,y-2,x+wLabel+3,y+22]
      if(x<Math.max(4,padding.left-7)||x+wLabel>w-4||y<8||y>h-padding.bottom-22||occupied.some(q=>intersect(q,box)))continue
      label.style.cssText='left:'+a+'px;top:'+b+'px;width:'+wLabel+'px;'
      label.hidden=false;occupied.push(box);break
    }
  }
  const popup=root.querySelector<HTMLElement>('.map-tip')
  if(popup&&hovered){
    const p=positions.get(hovered)
    popup.hidden=!p
    if(p){
      const tw=popup.offsetWidth||262,th=popup.offsetHeight||160
      popup.style.left=clamp(p.x-tw/2,Math.max(8,padding.left),w-tw-8)+'px'
      popup.style.top=clamp(p.y<th+32?p.y+20:p.y-th-20,10,h-th-10-(browsing?padding.bottom:0))+'px'
    }
  }
}
const cos=(i:number)=>Math.cos(i*2.399963)
