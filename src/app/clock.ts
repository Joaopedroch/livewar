import {useSyncExternalStore} from 'react'
let now=Date.now(),timer=0
const listeners=new Set<()=>void>()
function listen(fn:()=>void){
  listeners.add(fn)
  if(!timer)timer=window.setInterval(()=>{now=Date.now();listeners.forEach(l=>l())},1000)
  return ()=>{listeners.delete(fn);if(!listeners.size){clearInterval(timer);timer=0}}
}
export function useNow(){return useSyncExternalStore(listen,()=>now)}
