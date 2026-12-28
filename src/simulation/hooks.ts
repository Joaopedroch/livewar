import {useEffect,useMemo} from 'react'
import {useStore} from '../app/store'
import {advanceRealOrReplay,loadTheater,merged} from './engine'
export function useTheater(){
  const c=useStore(s=>s.selected)
  useEffect(()=>{
    if(!c)return
    const cancel=new AbortController()
    void loadTheater(c,cancel.signal)
    return ()=>cancel.abort()
  },[c])
  useEffect(()=>advanceRealOrReplay(),[])
}
export function useEvents(){
  const events=useStore(s=>s.events)
  const updates=useStore(s=>s.selected?s.live[s.selected.id]?.events:undefined)
  return useMemo(()=>merged(events,updates),[events,updates])
}
