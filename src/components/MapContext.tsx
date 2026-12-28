import {History,X} from 'lucide-react'
import {type Conflict,type WarEvent,descriptions,eventNames} from '../../shared/types'
import {dateOf} from '../../shared/time'
import {useNow} from '../app/clock'
import {store,useStore} from '../app/store'
import {snapshotAt} from '../simulation/engine'
import {External} from './Shared'
import {EventIcon,eventDate} from './Details'
const names={dataset:'UCDP GED',candidate:'UCDP candidate',reported:'Reported',disputed:'Conflicting reports',corroborated:'Corroborated',reconstruction:'Reconstruction',simulated:'Simulation'}
function Focus({e}:{e:WarEvent}){
  const replay=useStore(s=>s.replay)
  const isTrack=e.status==='simulated'&&!e.id.startsWith('mock-')
  const isData=e.status==='dataset'||e.status==='candidate'
  return <section className="event-focus glass" role="region" aria-label="Event details">
    <button className="plain-btn" aria-label="Close event" onClick={()=>store().set({focus:null})}><X size={17}/></button>
    <div className="focus-row"><EventIcon e={e}/><div>
      <span className="time-stamp">{isTrack?'Simulated unit':eventDate(e)}</span>
      <h2>{e.title}</h2></div></div>
    {e.summary&&<p>{e.summary}</p>}
    <dl>
      <dt>Party</dt><dd>{e.actor}</dd>
      <dt>Type</dt><dd>{eventNames[e.event_type]}{e.unit_type&&descriptions[e.unit_type]!==eventNames[e.event_type]&&' · '+descriptions[e.unit_type]}</dd>
      <dt>Evidence</dt><dd>{names[e.status]}{e.weight&&e.weight>1?' · '+e.weight+' events here':''}</dd>
      {e.place&&<><dt>Area</dt><dd>{e.place}</dd></>}
      {!isTrack&&<><dt>Location</dt><dd>{!e.coordinates?'Unresolved':e.precisionKm?'Within ~'+e.precisionKm+' km':e.status==='simulated'?'Fictional':'Approximate'}{e.confidence!==null?' · '+Math.round(e.confidence*100)+'% confidence':''}</dd></>}
      <dt>Source</dt><dd>{e.source}</dd>
    </dl>
    {isData&&<p>Dates and positions are generalized. Event types are inferred from source descriptions.</p>}
    <div className="citations">{e.source_urls.map((u,i)=><External key={i} url={u} className="cite">{isData?'UCDP record '+e.id.split('-')[1]:new URL(u).hostname.replace(/^www\./,'')}</External>)}</div>
    {!isTrack&&!replay&&<button className="link" onClick={()=>store().seek(e.timestamp)}><History size={15}/>Replay from this event</button>}
  </section>
}
export function MapContext({c}:{c:Conflict}){
  const focus=useStore(s=>s.focus),replay=useStore(s=>s.replay),time=useStore(s=>s.time)
  const control=useStore(s=>s.toggles.control),frames=useStore(s=>s.snapshots)
  const now=useNow(),frame=snapshotAt(frames,replay?time:now)
  const groups=new Map(frame?.data.features.map(f=>[f.properties.side,f.properties.label]))
  return <>
    {frame&&control&&<button className="territory-key glass" title={frame.source+' · '+dateOf(frame.timestamp)+' · View sources'} onClick={()=>store().set({section:'sources'})}>
      {[...groups].sort(([a],[b])=>(a===-1?3:a)-(b===-1?3:b)).map(([side,label])=><span key={side} className={side===-1?'front-key':''}><i className={'group-'+side}/>{side===-1?'Frontline':c.id==='ukraine'&&side===0?'Ukraine':label}</span>)}
      <small>{c.id==='ukraine'?'VIINA · ':c.mode==='archive'?'Reconstruction · ':''}{dateOf(frame.timestamp)}</small>
    </button>}
    {focus&&<Focus e={focus}/>}
  </>
}
