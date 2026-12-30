import type {Map as MapGL,GeoJSONSource} from 'maplibre-gl'
import type {Conflict,LonLat,Snapshot} from '../../../shared/types'
import {landmark,type Landmark} from '../../simulation/comparison'
import {store} from '../../app/store'
import {names} from './relief'
import type {Glyph} from './flight'

type Kind='objective'|'town'|'blue'|'red'|'region'
type Label={kind:Kind;xy:LonLat;node:HTMLElement;caption:HTMLElement;w:number;h:number}
type Rect=[number,number,number,number]
type Mark={xy:LonLat;radius:number}
type Pixel={x:number;y:number}
type Segment=[Pixel,Pixel]

// Prefer leaving the gold line continuous. The box axes and the segment's
// normal are the three possible separating axes for a segment and a box.
function touches([a,b]:Segment,[left,top,right,bottom]:Rect){
  if(Math.max(a.x,b.x)<left||Math.min(a.x,b.x)>right||Math.max(a.y,b.y)<top||Math.min(a.y,b.y)>bottom)return false
  const dx=b.x-a.x,dy=b.y-a.y
  const distance=dx*((top+bottom)/2-a.y)-dy*((left+right)/2-a.x)
  return Math.abs(distance)*2<=Math.abs(dx)*(bottom-top)+Math.abs(dy)*(right-left)
}
function segments(map:MapGL,frame:Snapshot){
  const paths:Segment[]=[]
  for(const {geometry,properties} of frame.data.features){
    if(properties.side!==-1)continue
    const lines=geometry.type==='MultiLineString'?geometry.coordinates:geometry.type==='LineString'?[geometry.coordinates]:[]
    for(const line of lines){
      const points=line.map(([x,y])=>map.project([x,y]))
      for(let i=1;i<points.length;i++)paths.push([points[i-1],points[i]])
    }
  }
  return paths
}
const overlaps=(a:Rect,b:Rect)=>a[2]>b[0]&&a[0]<b[2]&&a[3]>b[1]&&a[1]<b[3]
const positions={above:[0,-1],below:[0,1],left:[-1,0],right:[1,0]} as const
const directions:Record<string,(keyof typeof positions)[]>={
  above:['above','below','right','left'],below:['below','above','left','right'],
  left:['left','below','above','right'],right:['right','above','below','left']
}
const reserved='.archive-context,.archive-inset,.nav-tools,.screen-tools,.timeline,.sources-link,.reopen,.mobile-brand,.rail'
const frontSides=['blue','red'] as const

// Paint text after deck.gl, so neither the gradient nor hatching obscures
// it. Coordinates stay attached to MapLibre's terrain projection as it moves.
export function archiveLabels(map:MapGL,c:Conflict,root:HTMLDivElement){
  const towns=new Map(names[c.id])
  let last='',filter='',labels:Label[]=[]
  const add=(kind:Kind,xy:LonLat|undefined,text:string,sub?:string)=>{
    if(!xy)return
    const node=document.createElement('div')
    const caption=document.createElement('span')
    node.className='map-note '+kind
    caption.textContent=text
    if(text.includes(' / '))node.classList.add('bilingual')
    if(sub){
      const role=document.createElement('small')
      role.textContent=sub
      caption.appendChild(role)
    }
    node.appendChild(caption)
    root.appendChild(node)
    labels.push({kind,xy,node,caption,w:0,h:0})
  }
  const setFilter=(key:string)=>{
    if(key===filter||!map.getLayer('replay-names'))return
    filter=key
    map.setFilter('replay-names',key?['==',['get','name'],'']:null)
  }
  function draw(frame:Snapshot|undefined,marks:Mark[]){
    const s=store()
    const focus=landmark(s.atlas,frame,s.comparison)
    const w=map.getContainer().clientWidth,h=map.getContainer().clientHeight
    const small=w<=760||h<=590,pair=s.comparison
    const show=s.toggles.labels&&!s.focus&&!!focus
    const local=show&&!!pair&&map.getZoom()>=3.5
    setFilter(show?'*':'')
    const key=[show?focus.place:'',show?focus.role:'',local?pair.id:'',s.toggles.control,w,h].join('|')
    if(key!==last){
      last=key
      root.replaceChildren()
      labels=[]
      if(show){
        add('objective',towns.get(focus.place),focus.place,focus.role)
        if(local){
          if(s.toggles.control&&pair.anchors&&pair.sides){
            const sides=pair.sides
            pair.anchors.forEach((xy,i)=>add(frontSides[i],xy,sides[i]))
          }
          if(pair.region)add('region',[pair.region[1],pair.region[2]],pair.region[0])
        }
        const ordered=new Set([...(local?pair.towns:[]),...towns.keys()])
        for(const name of ordered)if(name!==focus.place)add('town',towns.get(name),name)
        for(const label of labels){
          label.w=label.caption.offsetWidth
          label.h=label.caption.offsetHeight
        }
      }
    }
    if(!show)return
    const occupied:Rect[]=[]
    for(const element of document.querySelectorAll(reserved)){
      const rect=element.getBoundingClientRect()
      if(rect.width>0&&rect.height>0)occupied.push([rect.left-5,rect.top-5,rect.right+5,rect.bottom+5])
    }
    const units=marks.map(({xy,radius}):Rect=>{
      const p=map.project(xy)
      return [p.x-radius,p.y-radius,p.x+radius,p.y+radius]
    })
    const blocked=(r:Rect)=>r[0]<5||r[1]<5||r[2]>w-5||r[3]>h-5||occupied.some(b=>overlaps(r,b))
    const center=map.getCenter()
    const inside=pair&&local&&center.lng>pair.bounds[0]&&center.lng<pair.bounds[2]&&center.lat>pair.bounds[1]&&center.lat<pair.bounds[3]
    const front=s.toggles.control&&frame&&map.getZoom()>=3.5?segments(map,frame):[]
    let used=0
    for(const label of labels){
      const {kind,xy,node,caption,w:width,h:height}=label
      const p=map.project(xy)
      const x=Math.round(p.x),y=Math.round(p.y)
      node.style.visibility='hidden'
      if(!Number.isFinite(x+y)||blocked([x-3,y-3,x+3,y+3]))continue
      if(map.getZoom()<5.6){
        const back=map.unproject(p)
        if(!Number.isFinite(back.lat)||Math.abs(back.lat-xy[1])>.05||Math.abs(back.lng-xy[0])>.05)continue
      }
      const city=kind==='town'||kind==='objective'
      if(kind==='town'){
        if(used>=(small?6:local?10:17))continue
        if(inside&&used>2&&!pair.towns.includes(caption.textContent??''))continue
      }
      const box:Rect=[x-7,y-7,x+7,y+7]
      const hasUnit=units.some(b=>overlaps(box,b))
      const face=kind==='objective'?orientation(focus,pair?.id,small):'above'
      const offsets:readonly (readonly number[])[]=city?directions[face].map(k=>positions[k]):[[0,0]]
      const gap=hasUnit?(small?24:31):kind==='objective'?(small?13:18):9
      const layouts=kind==='objective'?[...offsets,[.42,-1],[-.42,-1],[.42,1],[-.42,1],
        [1.22,0],[-1.22,0],[0,-1.62],[0,1.62],[-1,-1],[1,-1],[-1,1],[1,1],[0,-2.14],[0,2.14]]:offsets
      let choice:{dx:number;dy:number;b:number;r:Rect}|undefined
      for(const [a,b] of layouts){
        let dx=Math.round(a*(width/2+gap)-width/2)
        const dy=Math.round(b*(height/2+gap)-height/2)
        // Let long names align just inside the viewport above their dot.
        if(Math.abs(a)<1&&kind==='objective')dx=Math.max(12-x,Math.min(w-12-width-x,dx))
        const r:Rect=[x+dx-5,y+dy-3,x+dx+width+5,y+dy+height+3]
        if(blocked(r)||units.some(b=>overlaps(r,b)))continue
        const free=!front.some(line=>touches(line,r))
        if(free||!choice)choice={dx,dy,b,r}
        if(free)break
      }
      if(!choice)continue
      const {dx,dy,b,r}=choice
      node.style.transform='translate3d('+x+'px,'+y+'px,0)'
      node.classList.toggle('with-unit',hasUnit&&kind!=='objective')
      node.classList.toggle('over-unit',hasUnit&&kind==='objective')
      node.style.setProperty('--leader',Math.abs(b)>1.5?Math.abs(dy+(b<0?height:0))+'px':'0px')
      node.classList.toggle('to-north',b<0)
      caption.style.transform='translate('+dx+'px,'+dy+'px)'
      node.style.visibility='visible'
      occupied.push(r,box)
      if(kind==='town')used++
    }
  }
  return draw
}
function orientation(focus:Landmark,id:string|undefined,small:boolean){
  if(id==='amiens'||id==='marne'&&!small)return 'left'
  if(focus.place==='Paris'||id==='quang-tri')return 'below'
  return 'above'
}

// MapLibre cannot see deck.gl's models. A transparent symbol reserves their
// screen space so MapLibre can place a city name beside a stationary unit.
export function unitClearance(map:MapGL){
  const id='unit-clearance'
  map.addImage(id,{width:1,height:1,data:new Uint8Array(4)})
  map.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features:[]}})
  map.addLayer({id,type:'symbol',source:id,minzoom:4.65,layout:{
    'icon-image':id,'icon-size':['get','size'],'icon-allow-overlap':true,'icon-padding':0
  }})
  const src=map.getSource<GeoJSONSource>(id)!
  let key=''
  function draw(models:Glyph[]){
    // Keep labels stable during flight animations and skip unchanged frames.
    const units=models.filter(g=>!g.visual&&!g.path.length)
    const next=units.map(g=>[g.pos[0],g.pos[1],g.size].join(',')).join('|')
    if(next===key)return
    key=next
    src.setData({type:'FeatureCollection',features:units.map(({pos,size})=>({
      type:'Feature',properties:{size:size*2.7},geometry:{type:'Point',coordinates:[pos[0],pos[1]]}
    }))})
  }
  function release(){
    if(map.getLayer(id))map.removeLayer(id)
    if(map.getSource(id))map.removeSource(id)
    if(map.hasImage(id))map.removeImage(id)
  }
  return {draw,release}
}
