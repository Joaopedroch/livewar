import {create} from 'zustand'
import {lookup,route,formPaths} from '../../shared/routes'
import {archive,monitored} from '../../shared/catalog'
import type {Conflict,WarEvent,LiveState,Reading,Snapshot} from '../../shared/types'
import {baseline} from '../../worker/intelligence/escalation'
import {clamp} from '../../shared/time'
export const isSmall=()=>window.matchMedia('(max-width: 760px)').matches
export type Toggles={borders:boolean; streets:boolean; labels:boolean;lights:boolean;control:boolean;markers:boolean;paths:boolean;units:boolean;rings:boolean}
export type Page='active'|'archive'
export type Panel='overview'|'reports'|'outlook'
export const speeds=[1,5,10,50]
export type Section='sources'|'coverage'|'guide'|'alerts'|'unsubscribe'|null
export const defaults:Toggles={borders:true,streets:true,labels:true,lights:true,control:true,markers:true,paths:true,units:true,rings:true}
export const initialReadings=Object.fromEntries(monitored.map(c=>[c.id,baseline(c)]))
export type Stream='connecting'|'connected'|'offline'|'cached'
type Action='zoomIn'|'zoomOut'|'campaign'|'home'|'north'|'focus'|'reset'
interface Store{
  selected:Conflict|null; page:Page; panel:Panel; collapsed:boolean; expanded:boolean; hovered:string|null; query:string
  section:Section; toggles:Toggles; focus:WarEvent|null; focusHeight:number; mapAction:{kind:Action;token:number}|null; loaded:boolean
  view:string; switchView:(id:string,at?:number)=>void
  replay:boolean; playing:boolean; time:number; speed:number; realTime:boolean; pan:boolean
  events:WarEvent[]; snapshots:Snapshot[]; phase:'idle'|'loading'|'ready'|'error'; live:Record<string,LiveState>; readings:Record<string,Reading>; stream:Stream; checked:number; service?:import('./live').Stamp
  set:(v:Partial<Store>)=>void; setToggle:(k:keyof Toggles)=>void; select:(c:Conflict|null,at?:number,write?:boolean)=>void
  seek:(t:number,play?:boolean)=>void; goLive:()=>void; action:(what:Action)=>void; showEvent:(e:WarEvent)=>void
}
export const useStore=create<Store>((set,get)=>({
  selected:null,page:'active',panel:'overview',collapsed:false,expanded:false,query:'',hovered:null,section:null,toggles:defaults,focus:null,focusHeight:0,mapAction:null,loaded:false,
  view:'all',replay:false,playing:false,time:Date.now(),speed:1,realTime:false,pan:true,
  events:[],snapshots:[],phase:'idle',live:{},readings:initialReadings,stream:'connecting',checked:0,
  set:v=>set(v),
  setToggle:k=>set(s=>({toggles:{...s.toggles,[k]:!s.toggles[k]}})),
  action:kind=>set(s=>({mapAction:{kind,token:(s.mapAction?.token??0)+1}})),
  switchView:(id,at)=>{
    const s=get()
    if(!s.selected?.views||id!=='all'&&!s.selected.views.some(v=>v.id===id))return
    const [start,end]=rangeOf(s.selected)
    set({view:id,focus:null,section:null,expanded:false,
      ...(at===undefined?{}:{time:clamp(at,start,end),playing:false}),
      mapAction:{kind:at===undefined?'home':'campaign',token:(s.mapAction?.token??0)+1}})
  },
  select:(c,at,write=true)=>{
    let page=c?(c.mode==='archive'?'archive':'active'):get().page
    const replay=c?.mode==='archive'||at!==undefined
    const now=Date.now(),start=c?Date.parse(c.start):now,finish=c?.end?Date.parse(c.end):now
    const time=replay?clamp(at??start,start,finish):now
    const view=write?'all':c?.views?.find(v=>v.id===new URLSearchParams(location.search).get('view'))?.id??'all'
    set({selected:c,page,view,mapAction:null,panel:'overview',section:null,hovered:null,collapsed:false,expanded:false,pan:true,
      query:'',focus:null,playing:false,replay,time,speed:1,realTime:false,phase:c?'loading':'idle',events:[],snapshots:[]})
    if(write)history.pushState(null,'',c?route(c)+(at!==undefined?'?t='+Math.round(time):''):page==='archive'?'/archive':'/')
  },
  seek:(t,play=false)=>{
    const c=get().selected
    if(!c)return
    set({replay:true,time:clamp(t,Date.parse(c.start),c.end?Date.parse(c.end):Date.now()),playing:play,focus:null})
  },
  goLive:()=>set({replay:false,time:Date.now(),playing:false,focus:null}),
  showEvent:e=>{set({focus:e,playing:false,expanded:false});if(e.coordinates)get().action('focus')}
}))
export const store=useStore.getState
export function openRoute(){
  const legacy=location.hash.startsWith('#/')
  const url=legacy?new URL(location.hash.slice(1),location.origin):new URL(location.href)
  const path=url.pathname.replace(/\/+$/,'')||'/'
  const c=lookup(path)??null
  const at=url.searchParams.get('t')
  const cursor=c&&at&&Number.isFinite(Number(at))?Number(at):undefined
  const canonical=c?route(c):path==='/archive'||formPaths.includes(path)?path:'/'
  if(legacy||location.pathname!==canonical){
    const secret=path==='/unsubscribe'?url.searchParams.get('token'):null
    history.replaceState(null,'',canonical+(secret?'#token='+encodeURIComponent(secret):cursor!==undefined?'?t='+cursor:''))
  }
  store().select(c,cursor,false)
  if(!c)store().set({page:path==='/archive'?'archive':'active',section:path==='/unsubscribe'?'unsubscribe':path==='/alerts'?'alerts':null})
}
export const rangeOf=(c:Conflict)=>[Date.parse(c.start),c.end?Date.parse(c.end):Date.now()] as const
export const archived=archive
