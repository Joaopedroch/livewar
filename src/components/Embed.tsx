import {useEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import {X,Copy,Check,ArrowUpRight} from 'lucide-react'
import type {Conflict} from '../../shared/types'
import {embedPath,route,site} from '../../shared/routes'
import {age,statusKinds,statusNames} from '../../shared/insight'
import {useStore} from '../app/store'
import {useNow} from '../app/clock'
import {Flags} from './Shared'
import {Claim} from './Feed'

// The frame shown inside another site: name, freshness, key and a way back to the sources.
export function EmbedFrame({c}:{c:Conflict}){
  const now=useNow(),live=useStore(s=>s.live[c.id])
  const last=live?.events.at(-1)?.timestamp
  return <>
    <header className="embed-head glass">
      <Flags c={c}/><div><h1>{c.name}</h1>
        <p>{c.mode==='archive'?c.subtitle??'Historical map':last?'Latest event '+age(last,now):'Live map'}</p></div>
    </header>
    <footer className="embed-foot glass">
      {c.mode==='monitored'&&<span className="embed-key">{statusKinds.map(k=><span key={k}><Claim kind={k} size={9}/>{statusNames[k]}</span>)}</span>}
      <a href={site+route(c)} target="_blank" rel="noopener">Sources and method on LiveWar<ArrowUpRight size={13}/></a>
    </footer>
  </>
}
export function embedCode(c:Conflict,theme:'dark'|'light'='dark'){
  return '<iframe\n  src="'+site+embedPath(c)+(theme==='light'?'?theme=light':'')+'"\n  width="100%" height="420"\n  title="LiveWar: '+c.name+'"\n  loading="lazy" style="border:0"></iframe>'
}
export function EmbedSheet({c,close}:{c:Conflict;close:()=>void}){
  const [copied,setCopied]=useState(false)
  const code=embedCode(c)
  useEffect(()=>{
    const key=(k:KeyboardEvent)=>{if(k.key==='Escape'){k.preventDefault();close()}}
    window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true)
  },[close])
  const copy=async()=>{try{await navigator.clipboard.writeText(code);setCopied(true);setTimeout(()=>setCopied(false),1500)}catch{setCopied(false)}}
  return createPortal(<div className="share-shade" onClick={close}>
    <section className="share-sheet embed-sheet" role="dialog" aria-modal="true" aria-label="Embed this map" onClick={x=>x.stopPropagation()}>
      <div className="share-head"><h2>Embed this map</h2><button className="plain-btn" aria-label="Close" onClick={close}><X size={18}/></button></div>
      <p>Paste the code into your page. The map updates itself. The credit and the link to the sources always stay visible.</p>
      <div className="embed-field"><span>Map</span><b>{c.name}</b></div>
      <pre>{code}</pre>
      <div className="share-actions"><button className="solid" onClick={copy}>{copied?<Check size={15}/>:<Copy size={15}/>}Copy code</button>
        <a className="embed-open" href={embedPath(c)} target="_blank" rel="noopener">Open the embed<ArrowUpRight size={13}/></a></div>
    </section>
  </div>,document.body)
}
