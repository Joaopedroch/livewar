import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Layers,LocateFixed,Plus,Minus,Maximize2,Minimize2,Info,Compass,Hand,Orbit,Check,Radio,BookOpen} from 'lucide-react'
import {useNow} from '../app/clock'
import {atUTC,dateOf} from '../../shared/time'
import {hasTerritory} from '../../shared/territory'
import {levels} from '../../worker/intelligence/escalation'
import {store,useStore,type Toggles} from '../app/store'
import {Tick} from './Shared'
export function IconButton({title,click,children,on=false}:{title:string;click:()=>void;children:ReactNode;on?:boolean}){
  return <button aria-label={title} title={title} className={'tool '+(on?'chosen':'')} onClick={click}>{children}</button>
}
function Status(){
  const archive=useStore(s=>!s.selected&&s.page==='archive')
  const time=useStore(s=>s.replay?s.time:0),now=useNow(),sel=useStore(s=>s.selected),stream=useStore(s=>s.stream),replay=useStore(s=>s.replay),checked=useStore(s=>s.checked)
  if(archive)return <button className="status glass" onClick={()=>store().set({section:'sources'})} title="Historical coverage and sources"><BookOpen size={15}/><b>Archive</b></button>
  return <button className="status glass" onClick={()=>store().set({section:'sources'})} title="Time and data sources">
    <i className={replay?'blue':sel?.mode==='simulation'?'purple':stream!=='connected'?'amber':''}/>
    <b>{replay?'Replay':sel?.mode==='simulation'?'Simulation':stream==='connected'?'Live':stream==='connecting'?'Connecting':'Snapshot'}</b>
    <span>{replay?dateOf(time):atUTC(now,true)+' UTC'}</span>
  </button>
}
const options:[keyof Toggles,string][]=[['lights','Earth imagery'],['borders','Borders'],['labels','Place names'],['markers','Conflict markers'],['control','Territory'],['units','3D units'],['paths','Movement paths'],['rings','Event rings'],['streets','Street detail']]
export function Controls(){
  const [open,setOpen]=useState(false),[full,setFull]=useState(false)
  const ref=useRef<HTMLDivElement>(null)
  const t=useStore(s=>s.toggles),chosen=useStore(s=>s.selected),pan=useStore(s=>s.pan),archived=useStore(s=>s.page==='archive')
  useEffect(()=>{
    const close=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false)}
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)}
    const fs=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',fs);window.addEventListener('pointerdown',close);window.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('fullscreenchange',fs);window.removeEventListener('pointerdown',close);window.removeEventListener('keydown',key)}
  },[])
  return <>
    <div className="screen-tools"><Status/><div className="tool-set glass" ref={ref}>
    <IconButton title="Map layers" click={()=>setOpen(!open)} on={open}><Layers/></IconButton>
    {document.fullscreenEnabled&&<IconButton title={full?'Exit full screen':'Full screen'} click={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen()}}>{full?<Minimize2/>:<Maximize2/>}</IconButton>}
    {open&&<div className="layers glass"><strong>Map layers</strong>
    {options.filter(([key],i)=>i<3||key==='streets'&&chosen?.mode!=='simulation'||(!chosen?key==='markers':i>3)).filter(([key])=>chosen?.mode!=='simulation'||!['borders','streets'].includes(key)).filter(([key])=>key!=='control'||hasTerritory(chosen?.id??'')).map(([key,title])=><button key={key} role="switch" aria-checked={t[key]} onClick={()=>store().setToggle(key)}>{key==='borders'&&chosen?.views?chosen.id==='ww1'?'1914 borders':chosen.id==='ww2'?'1938 borders':'Country outline':title}<Tick on={t[key]}/></button>)}
    <button className="help-link" onClick={()=>{setOpen(false);store().set({section:'guide'})}}><BookOpen size={15}/>Map guide</button></div>}</div></div>
    <div className="nav-tools">
      <div className="tool-set glass">
        {chosen&&<IconButton title="North up" click={()=>store().action('north')}><Compass/></IconButton>}
        <IconButton title={pan?'Switch to orbit':'Switch to pan'} on={pan} click={()=>store().set({pan:!pan})}>{pan?<Hand/>:<Orbit/>}</IconButton>
        <IconButton title="Recenter map" click={()=>store().action('home')}><LocateFixed/></IconButton>
      </div>
      <div className="tool-set glass"><IconButton title="Zoom in" click={()=>store().action('zoomIn')}><Plus/></IconButton><IconButton title="Zoom out" click={()=>store().action('zoomOut')}><Minus/></IconButton></div>
    </div>
    {!chosen&&!archived&&<button className="legend glass" title="How escalation is calculated" onClick={()=>store().set({section:'sources'})}>
      {levels.map(l=><span key={l.name}><i style={{background:l.color}}/>{l.name}</span>)}
    </button>}
    <button className="sources-link" onClick={()=>store().set({section:'sources'})}><Info size={14}/>Sources</button>
  </>
}
