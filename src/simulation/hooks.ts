import {useEffect,useMemo,useRef} from 'react'
import type {StatusKind} from '../../shared/insight'
import {useStore,store} from '../app/store'
import {ofType} from '../../shared/violence'
import {havana,openingEvent,reconcileOpening} from './airOpening'
import {droneEvent} from './eventReplay'
import {advanceRealOrReplay,loadTheater,merged} from './engine'
export function useTheater(){
  const c=useStore(s=>s.selected)
  useEffect(()=>{
    if(!c)return
    const cancel=new AbortController()
    void loadTheater(c,cancel.signal)
    return ()=>cancel.abort()
  },[c])
  const events=useStore(s=>s.events),updates=useStore(s=>s.selected?s.live[s.selected.id]?.events:undefined)
  const ready=useStore(s=>s.loaded&&s.phase==='ready')
  const opened=useRef<string|null>(null)
  useEffect(()=>{
    // Shared clips resolve against the same published records as a map click.
    const id=new URLSearchParams(location.search).get('event')
    if(!id){opened.current=null;return}
    if(!ready||!c||opened.current===id||store().focus||store().clip)return
    const e=updates?.find(e=>e.id===id)??events.find(e=>e.id===id)
    if(!e||!droneEvent(e)&&!openingEvent(e))return
    opened.current=id
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    if(openingEvent(e)){
      store().seek(havana.order.timestamp,!reduced)
      return
    }
    store().replayEvent(e)
    if(reduced)store().setClip(0,false)
  },[c,ready,events,updates])
  useEffect(()=>advanceRealOrReplay(),[])
}
export function useEvents(all=false){
  const events=useStore(s=>s.events),view=useStore(s=>s.view),hide=useStore(s=>s.hide),only=useStore(s=>s.only)
  // A stale Worker or an old D1 sample cannot introduce a second storyline.
  const updates=useStore(s=>s.selected&&s.selected.mode!=='simulation'?s.live[s.selected.id]?.events:undefined)
  return useMemo(()=>{
    const combined=merged(events,updates)
    const list=combined[0]?.conflictId==='cuba'?reconcileOpening(combined):combined
    // Status chips hide claims of that status everywhere: list, map and timeline.
    const shown=hide.length&&!all?list.filter(e=>!hide.includes(e.status as StatusKind)):list
    return ofType(view==='all'?shown:shown.filter(e=>!e.theater||e.theater===view),only)
  },[events,updates,view,hide,all,only])
}
