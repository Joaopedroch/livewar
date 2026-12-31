import {Pause,Play,RotateCcw,X,History} from 'lucide-react'
import {useStore,store} from '../app/store'
import {clipDuration} from '../simulation/eventReplay'
import {conciseHeadline} from '../../shared/briefing'
import {eventDate} from '../../shared/time'

export function toggleClip(){
  const s=store(),clip=s.clip
  if(!clip)return
  const ended=clip.elapsed>=clipDuration
  if(ended)s.action('clip')
  s.setClip(ended?0:clip.elapsed,!clip.running)
}
export function DroneReplay(){
  const clip=useStore(s=>s.clip)
  if(!clip)return null
  const {event:e,elapsed,running}=clip
  const ended=elapsed>=clipDuration
  const Icon=running?Pause:ended?RotateCcw:Play
  const label=running?'Pause drone replay':ended?'Replay drone again':'Resume drone replay'
  const note=e.status==='simulated'?'Simulated flight':e.path?.length?'Recorded path':'Illustrative approach'
  return <section className="drone-replay glass" aria-label="Drone replay">
    <div className="flight-text">
      <b title={e.title}>{conciseHeadline(e.title)}</b>
      <span><em>{note}</em>{e.place&&' · '+e.place}<span className="flight-time">{eventDate(e)}</span></span>
    </div>
    <button className="plain-btn flight-close" aria-label="Exit drone replay" title={clip.previous.replay?'Back to replay':'Back to live'} onClick={()=>store().endClip()}><X size={19}/></button>
    <div className="flight-controls">
      <button className="clip-play" title={label} aria-label={label} onClick={toggleClip}><Icon size={16} fill={ended?'none':'currentColor'}/></button>
      <input type="range" min="0" max={clipDuration} step="10" value={Math.round(elapsed/10)*10} aria-label="Drone replay position"
        aria-valuetext={(elapsed/1000).toFixed(1)+' of '+clipDuration/1000+' seconds'} onChange={ev=>store().setClip(Number(ev.target.value),false)}/>
      <button className="link" onClick={()=>store().endClip(true)}><History size={15}/>Full timeline</button>
    </div>
  </section>
}
