import {useEffect} from 'react'
import {type LiveState,type Reading,type WarEvent,PERIOD} from '../../shared/types'
import {generateTraining} from '../../data/simulated/strait'
import {store,useStore,initialReadings} from './store'
import {merged} from '../simulation/engine'
import type {Notice} from '../../worker/realtime/hub'
export interface Stamp{
  enabled:boolean;readings:Record<string,Reading>;serverTime:number
  run:{tick:number;expected:number;errors:number;finished:number|null}|null
  coverage:{total:number;healthy:number;checked:number}
}
async function request<T>(path:string,signal:AbortSignal){
  const r=await fetch('/api'+path,{signal:AbortSignal.any([signal,AbortSignal.timeout(14000)]),cache:'no-store'})
  if(!r.ok||!r.headers.get('Content-Type')?.includes('application/json'))throw Error('Source service unavailable')
  return r.json() as Promise<T>
}
export function useLive(){
  const selected=useStore(s=>s.selected)
  useEffect(()=>{
    const abort=new AbortController()
    let socket:WebSocket|undefined,waiting=0,attempt=0,idle=0,deferred=0
    let needConflict=false,reloading=false,refreshAgain=false
    const refresh=async(loadConflict=true)=>{
      if(abort.signal.aborted)return
      if(reloading){refreshAgain=true;needConflict=needConflict||loadConflict;return}
      reloading=true
      try{
        const data=await request<Stamp>('/state',abort.signal)
        const fresh=data.enabled&&data.coverage.total>0&&data.coverage.healthy>0&&data.serverTime-data.coverage.checked<3*PERIOD
        store().set({readings:{...initialReadings,...data.readings},checked:data.coverage.checked??0,stream:fresh&&socket?.readyState===WebSocket.OPEN?'connected':'cached',service:data})
        if(loadConflict&&store().selected?.mode!=='archive'&&store().selected)await pull(store().selected!.id,abort.signal)
      }catch{if(!abort.signal.aborted)store().set({stream:navigator.onLine?'cached':'offline'})}
      finally{reloading=false;if(refreshAgain){refreshAgain=false;const need=needConflict;needConflict=false;void refresh(need)}}
    }
    const connect=()=>{
      if(abort.signal.aborted||socket&&socket.readyState<=WebSocket.OPEN)return
      if(!navigator.onLine){store().set({stream:'offline'});return}
      const url=new URL('/api/stream',location.href)
      url.protocol=location.protocol==='https:'?'wss:':'ws:'
      try{socket=new WebSocket(url)}catch{store().set({stream:'cached'});return}
      const current=socket
      current.onopen=()=>{attempt=0;idle=Date.now();void refresh()}
      current.onmessage=event=>{
        idle=Date.now()
        if(event.data==='pong'||typeof event.data!=='string')return
        let msg:Notice
        try{msg=JSON.parse(event.data)}catch{return}
        if(msg.kind!=='data'||!Array.isArray(msg.ids))return
        const c=store().selected
        if(c&&msg.ids.includes(c.id))needConflict=true
        if(!deferred)deferred=window.setTimeout(()=>{deferred=0;const need=needConflict;needConflict=false;void refresh(need)},420)
      }
      current.onclose=()=>{
        if(abort.signal.aborted||current!==socket)return
        store().set({stream:navigator.onLine?'cached':'offline'})
        clearTimeout(waiting)
        waiting=window.setTimeout(connect,Math.min(45000,1200*2**Math.min(6,attempt++))+Math.random()*800)
      }
      current.onerror=()=>current.close()
    }
    const heartbeat=setInterval(()=>{
      if(socket?.readyState===WebSocket.OPEN){
        if(Date.now()-idle>90000)socket.close()
        else socket.send('ping')
      }else connect()
    },30000)
    const fallback=setInterval(()=>{
      if(!document.hidden&&(store().stream!=='connected'||Date.now()-store().checked>PERIOD+90000))void refresh()
    },60000)
    const online=()=>{connect();void refresh()}
    const offline=()=>{socket?.close();store().set({stream:'offline'})}
    const visible=()=>{if(!document.hidden)online()}
    void refresh(false);connect()
    window.addEventListener('online',online);window.addEventListener('offline',offline)
    document.addEventListener('visibilitychange',visible)
    return ()=>{
      abort.abort();socket?.close();clearTimeout(waiting);clearTimeout(deferred);clearInterval(heartbeat);clearInterval(fallback)
      window.removeEventListener('online',online);window.removeEventListener('offline',offline)
      document.removeEventListener('visibilitychange',visible)
    }
  },[])
  useEffect(()=>{
    if(!selected||selected.mode==='archive')return
    const abort=new AbortController()
    void pull(selected.id,abort.signal,true).catch(()=>{})
    let handle=0
    if(selected.mode==='simulation'){
      let tick=Math.floor(Date.now()/PERIOD)
      handle=window.setInterval(()=>{
        const n=Math.floor(Date.now()/PERIOD)
        if(n===tick||store().selected?.id!==selected.id)return
        tick=n;store().set({events:generateTraining(Date.now()).records})
      },1000)
    }
    return ()=>{abort.abort();clearInterval(handle)}
  },[selected])
}
// The recent slice is authoritative. A correction can retire a report completely.
export function recentWindow(previous:WarEvent[]|undefined,fresh:WarEvent[]){
  if(!previous||fresh.length<500)return fresh
  const oldest=fresh[0]
  return merged(previous.filter(e=>e.timestamp<oldest.timestamp||e.timestamp===oldest.timestamp&&e.id<oldest.id),fresh)
}
async function pull(id:string,signal:AbortSignal,all=false){
  const data=await request<LiveState>('/conflicts/'+id,signal)
  if(signal.aborted||store().selected?.id!==id)return
  const commit=(events:WarEvent[],value:LiveState)=>{
    const existing=store().live[id]
    if(existing&&existing.seq>value.seq){
      if(existing.events.length<500)return
      events=recentWindow(events,existing.events)
      value=existing
    }
    const focused=store().focus
    // A card can open from the history pack before the first live response.
    // Update that card in place and close only a withdrawn live report.
    const updated=focused?.conflictId===id?events.find(e=>e.id===focused.id):undefined
    const withdrawn=focused?.conflictId===id&&!updated&&existing?.events.some(e=>e.id===focused.id)
    store().set({live:{...store().live,[id]:{...value,events}},...(updated||withdrawn?{focus:updated??null}:{})})
  }
  const old=store().live[id]?.events
  commit(recentWindow(old,data.events),data)
  if(!all||id==='strait'||data.events.length<500)return
  let next:string|null='',events:WarEvent[]=[]
  do{
    const pack:{events:WarEvent[];next:string|null}=await request('/conflicts/'+id+'/events?before='+encodeURIComponent(next),signal)
    events.unshift(...pack.events);next=pack.next
  }while(next&&!signal.aborted)
  if(!signal.aborted&&store().selected?.id===id)commit(events,data)
}
