import {DAY,eventNames,eventTypes,unitFor,type Conflict,type Control,type HistoryPack,type Snapshot,type WarEvent,type LonLat} from '../../shared/types'
import {clamp,dateOf,through} from '../../shared/time'
import {store,rangeOf} from '../app/store'
import {campaign} from '../../data/historical/campaigns'
import {generateTraining} from '../../data/simulated/strait'
const source='https://ucdp.uu.se/downloads/'
export const byTime=(a:WarEvent,b:WarEvent)=>a.timestamp-b.timestamp
export function decode(c:Conflict,d:HistoryPack):WarEvent[]{
  const start=Date.parse(c.start),base=Math.floor(start/DAY)*DAY
  return d.rows.map(([days,x,y,region,code,actors,precisionKm,id,sources,prec,duration])=>{
    const timestamp=Math.max(start,base+days*DAY)
    const event_type=eventTypes[code]
    const candidate=timestamp>=Date.UTC(2026,0,1)
    return {id:'ucdp-'+id,conflictId:c.id,timestamp,end:duration?timestamp+duration*DAY:undefined,event_type,unit_type:unitFor[event_type],actor:d.names[actors],title:eventNames[event_type]+' · '+d.names[region],place:d.names[region],coordinates:[x,y],precisionKm,precision:prec===1?'day':'range',source_urls:[source],source:d.names[sources]||'UCDP',confidence:null,status:candidate?'candidate':'dataset'}
  })
}
type ControlPack={base?:Control['features'][0];source:string;snapshots:{date:string|number;label?:string;features:Control['features']}[]}
async function loadJSON<T>(path:string,signal:AbortSignal):Promise<T>{
  const alternate='/api/packs'+path.slice(0,-5)
  let r=await fetch(alternate,{signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])}).catch(()=>null)
  if(!r?.ok||!r.headers.get('content-type')?.includes('json'))r=await fetch(path,{signal})
  if(!r.ok||r.headers.get('content-type')?.includes('html'))throw new Error('Unavailable: '+path)
  return r.json()
}
export async function snapshots(c:Conflict,signal:AbortSignal):Promise<Snapshot[]>{
  if(!['ukraine','falklands','gulf','strait'].includes(c.id))return []
  const raw=await loadJSON<ControlPack>('/territory/'+c.id+'.json',signal)
  const sim=c.mode==='simulation',ua=c.id==='ukraine'
  return raw.snapshots.map((f,i)=>{
    const timestamp=typeof f.date==='number'?Date.parse(c.start)+f.date*DAY:Date.parse(f.date)
    return {id:c.id+'-control-'+i,conflictId:c.id,timestamp,label:f.label??dateOf(timestamp),source:ua?'VIINA 2.0':sim?'Orion Strait':'Campaign reconstruction',url:raw.source,status:ua?'reported':sim?'simulated':'reconstruction',data:{type:'FeatureCollection',features:raw.base?[raw.base,...f.features]:f.features}}
  })
}
export async function loadTheater(c:Conflict,signal:AbortSignal){
  try{
    const control=snapshots(c,signal)
    const events=c.emerging?loadJSON<WarEvent[]>('/history/'+c.id+'.json',signal):c.mode==='monitored'?loadJSON<HistoryPack>('/history/'+c.id+'.json',signal).then(d=>decode(c,d)):c.mode==='archive'?campaign(c):generateTraining(Date.now()).records
    const [rows,frames]=await Promise.all([events,control])
    if(signal.aborted||store().selected?.id!==c.id)return
    store().set({events:rows,snapshots:frames,phase:'ready'})
  }catch(e){if(!signal.aborted){console.error(e);store().set({phase:'error'})}}
}
export function eventCursor(events:WarEvent[],time:number){return through(events,time,e=>e.timestamp)}
export function snapshotAt(snapshots:Snapshot[],time:number){return snapshots[through(snapshots,time,s=>s.timestamp)-1] as Snapshot|undefined}
export function merged(events:WarEvent[],extra:WarEvent[]|undefined){
  if(!extra?.length)return events
  const toAdd=new Map(extra.map(e=>[e.id,e]))
  return [...events.filter(e=>!toAdd.has(e.id)),...toAdd.values()].sort(byTime)
}
export function samplePath(path:LonLat[],t:number){
  if(path.length===1)return {position:path[0],yaw:0}
  const last=path.length-1,loop=last>2&&path[0][0]===path[last][0]&&path[0][1]===path[last][1]
  const at=(i:number)=>path[loop?(i%last+last)%last:clamp(i,0,last)]
  const k=clamp(t)*last,i=Math.min(Math.floor(k),last-1),u=k-i
  const p=at(i-1),a=at(i),b=at(i+1),q=at(i+2)
  function component(d:number){
    const c1=.5*(b[d]-p[d]),c2=p[d]-2.5*a[d]+2*b[d]-.5*q[d],c3=.5*(q[d]-p[d])+1.5*(a[d]-b[d])
    return [a[d]+u*(c1+u*(c2+u*c3)),c1+u*(2*c2+3*u*c3)]
  }
  const [x,dx]=component(0),[y,dy]=component(1)
  return {position:[x,y] as LonLat,yaw:Math.atan2(dy,dx*Math.cos(y*Math.PI/180))*180/Math.PI}
}
export function mapEvents(c:Conflict,events:WarEvent[],time:number){
  const end=eventCursor(events,time)
  const count=c.mode==='monitored'?850:45
  const points=new Map<string,WarEvent>()
  const lookback=c.mode==='archive'?13*DAY:c.mode==='simulation'?100*60000:30*DAY
  // In an active view the latest available observations stay visible, with their dates.
  const reference=store().replay?time:events[end-1]?.timestamp??time
  for(let i=end-1;i>=Math.max(0,end-count);i--){
    const e=events[i]
    if(e.timestamp<reference-lookback&&(store().replay||points.size))break
    if(!e.coordinates)continue
    if(c.mode==='simulation'&&e.unit_type!=='strike')continue
    const key=e.coordinates.join('/')+(c.mode==='archive'?e.id:'')
    const match=points.get(key)
    if(match){match.weight=(match.weight||1)+1;continue}
    points.set(key,{...e,weight:1})
    if(c.mode==='archive'&&points.size>=7)break
    if(c.mode==='simulation'&&points.size>=1)break
  }
  return [...points.values()]
}
export function advanceRealOrReplay(){
  let handle=0,previous=0
  function loop(now:number){
    const s=store()
    if(s.selected&&s.playing&&s.replay&&s.phase==='ready'&&!document.hidden){
      const [start,end]=rangeOf(s.selected)
      const rate=s.realTime?1:Math.max(1,(end-start)/180000)
      const next=Math.min(end,s.time+Math.min(250,now-(previous||now))*rate*s.speed)
      if(now-previous>=38){s.set({time:next,playing:next<end});previous=now}
    }else previous=now
    handle=requestAnimationFrame(loop)
  }
  handle=requestAnimationFrame(loop)
  return ()=>cancelAnimationFrame(handle)
}
