import {useEffect,useRef,useState} from 'react'
import {X,ArrowLeft,ChevronRight,Download} from 'lucide-react'
import {store,useStore,type Section} from '../app/store'
import {monitored,datasetDate} from '../../shared/catalog'
import {dateOf,atUTC} from '../../shared/time'
import {External} from './Shared'
import {AlertForm} from './Alerts'
const names={sources:'Sources and methods',coverage:'Source coverage',guide:'Map guide',alerts:'Alert me',unsubscribe:'Email alerts'}
const tabs:[Section,string][]=[['sources','Methods'],['coverage','Coverage'],['guide','Controls']]
function Methods(){
  const c=useStore(s=>s.selected),frames=useStore(s=>s.snapshots),stream=useStore(s=>s.stream)
  const checked=useStore(s=>s.checked)
  return <>
    {c&&<section>
      <h3>{c.name}</h3>
      <p>{c.basis} · <External url={c.source}>{dateOf(c.start)}</External> · {atUTC(Date.parse(c.start))} UTC. {c.precision==='minute'?'The start time has minute precision.':(c.precision==='approximate'?'This is an approximate date. ':'')+'Only the date is known. The clock uses midnight UTC.'}</p>
      <p>{c.mode==='simulation'?'Orion Strait is a fictional exercise with invented reports, units and borders. The terrain is real.':c.mode==='archive'?'The timeline covers selected historical milestones. Routes, timings and control boundaries are illustrative reconstructions. Each event links to its references.':c.emerging?'The opening timeline draws on US, Cuban and international accounts. Markers cover a broad area. News times refer to publication unless the event time is documented.':c.count.toLocaleString('en-US')+' UCDP records from '+dateOf(c.firstRecord)+' through '+dateOf(c.last)+'. Reporting may cover only part of the clock period.'}</p>
      {frames.length>0?<p>{frames.length} dated territory snapshots, most recently {dateOf(frames.at(-1)!.timestamp)}. The map holds the last observation until the next snapshot. <a href={'/territory/'+c.id+'.json'} download>Download GeoJSON series <Download size={12}/></a></p>:c.mode==='monitored'&&<p>No verified control series is loaded for this theater.</p>}
    </section>}
    <section>
      <h3>Time and reporting</h3>
      <p>{stream==='connected'?'The update stream is connected.':'The live update stream is unavailable. Showing stored data.'}{checked?' Last check '+dateOf(checked)+' at '+atUTC(checked)+' UTC.':''} Priority feeds are checked every minute. The wider feed network and the escalation index refresh every five minutes. Publisher delays vary. A connected stream does not mean every source is current.</p>
      <p>For automatic corroboration, at least two distinct accounts must match on the reported incident, actor, area and six-hour window. At least one must come from the press. Matching headlines, shared publishers, wire copies and repeated official claims count once when identifiable. Explicit contradictions flag the claim for review. Corroboration covers the broad incident only.</p>
      <p>Reports may be incomplete or disputed. Symbols indicate reported event types and generalized locations. Only simulations and historical reconstructions show illustrative routes. Email alerts are informational. Follow official local warnings for emergencies.</p>
      <button className="link" onClick={()=>store().set({section:'coverage'})}>View coverage and gaps <ChevronRight size={14}/></button>
    </section>
    <section>
      <h3>Conflict coverage</h3>
      <p>{monitored.length} monitored conflicts and organized violence series. The catalog groups related UCDP campaigns, including state-based conflicts with recent records and selected non-state violence. It is not a definitive list of wars.</p>
      <p>Compiled from the <External url="https://ucdp.uu.se/downloads/">Uppsala Conflict Data Program</External> GED and UCDP/PRIO Armed Conflict Dataset 26.1, with provisional Candidate events through {dateOf(datasetDate)}. Locations are rounded and event labels inferred from headlines. Sparklines show the final 30 days of the dataset.</p>
      <p>Adapted under <External url="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</External>. Gleditsch et al. (2002), Sundberg &amp; Melander (2013), Hegre et al. (2020), and <External url="https://doi.org/10.1093/jopres/xjag046">Davies, Pettersson &amp; Öberg (2026)</External>.</p>
      <p>Ukraine control data from <External url="https://github.com/zhukovyuri/VIINA">VIINA 2.0</External>, Yuri Zhukov and Natalie Ayers (2023). Tessellations were merged and generalized. <a href="/territory/ukraine.json" download>Download the derived database</a> under <External url="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</External>. Boundaries do not imply recognition of sovereignty.</p>
    </section>
    <section>
      <h3>Escalation and outlook</h3>
      <p>The 0–100 indicator combines kinetic reports (50%), news velocity (30%) and the intensity of rhetoric (20%). The most recent 72 hours are compared with the previous 72. Repeated headlines are grouped and each reporting perspective gets equal weight for tone. Sparse samples retain some historical weight.</p>
      <p>Without recent coverage, the dated baseline combines 30-day UCDP event counts (64%) and source mentions (36%). Critical begins at 80, high at 55, elevated at 30. Missing reports can lower the score.</p>
      <p>The outlook shows relative weights for possible developments over 72 hours, with links to the evidence used. AI and indicator-based estimates are labeled separately. The percentages describe speculation, not validated probabilities.</p>
    </section>
    <section>
      <h3>Map and artwork</h3>
      <p>Imagery adapted from NASA Earth Observatory <External url="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/">Blue Marble</External> and <External url="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">Black Marble</External>. These are reference images, not current satellite observations.</p>
      <p>Vectors and place names from <External url="https://www.naturalearthdata.com/">Natural Earth</External>. Relief from <External url="https://registry.opendata.aws/terrain-tiles/">Mapzen Terrain Tiles</External>. <a href="/licenses/terrain.md" target="_blank" rel="noreferrer">Terrain provider credits</a>.</p>
      <p>Original LiveWar models using the <External url="https://geowatch.cc/">GeoWatch</External> sprite format. <a href="/licenses/Geowatch-NOTICE.txt" target="_blank" rel="noreferrer">Notices</a> · <a href="/licenses/flag-icons.txt" target="_blank" rel="noreferrer">Flag icons</a> · Inter by Rasmus Andersson.</p>
    </section>
  </>
}
type Gaps={through:string;unresolved:{id:string;label:string;count:number;last:string;reason:string}[]}
function Coverage(){
  const [gaps,setGaps]=useState<Gaps|null>(null)
  const c=useStore(s=>s.selected),live=useStore(s=>s.selected?s.live[s.selected.id]:undefined)
  useEffect(()=>{const cancel=new AbortController();fetch('/history/coverage.json',{signal:cancel.signal}).then(r=>r.json() as Promise<Gaps>).then(setGaps).catch(()=>{});return ()=>cancel.abort()},[])
  return <>
    {c?.mode==='simulation'?<section>
      <h3>Orion Strait</h3><p>Northport Dispatch, Meridian Radio and Strait Observer are fictional outlets. A new bulletin appears every five minutes. No simulation data is eligible for email alerts.</p>
    </section>:c?.mode==='monitored'?<section>
      <h3>{c.name}</h3>
      <p>{c.parties.join(' · ')}</p>
      <p>{live?.lastCheck?'Last checked '+dateOf(live.lastCheck)+' · '+atUTC(live.lastCheck)+' UTC.':'Awaiting first check.'} {live?.configured?'AI extraction':'Rule-based extraction'}</p>
      {live?.sources?.map(s=><div key={s.id} className="source-row">
        <div><External url={s.url}>{s.name}</External><small>{s.perspective} · {s.id==='acled'?'6 hr':s.fast?'1 min':'5 min'}{s.note?' · '+s.note:''}</small>
          {s.lastPublished&&<small>Latest in feed {dateOf(s.lastPublished,true)} {atUTC(s.lastPublished)} UTC</small>}</div>
        <span className={s.status==='ok'?'ok':''}>{s.status==='ok'?(s.count??0)+(s.count===1?' match':' matches'):s.status}<small>{s.lastCheck?'Checked '+atUTC(s.lastCheck)+' UTC':'No check yet'}</small>
          {s.status!=='ok'&&s.lastSuccess&&<small>Last OK {dateOf(s.lastSuccess,true)} {atUTC(s.lastSuccess)}</small>}</span>
      </div>)}
    </section>:<section><h3>Reporting by conflict</h3><p>Select an active conflict, then open Reports to see the outlets, groups and latest checks for that conflict. The archive uses curated historical sources.</p></section>}
    <section><h3>Catalog review</h3>
      <p>The catalog screens state-based series with at least 25 recorded deaths in 2026 and a September–November observation. Related conflicts are grouped. A few separately identified non-state series are included. Additional candidate codes, inactive series and unresolved non-state records remain visible below.</p>
      <p>Other records through {dateOf(datasetDate)} · <a href="/history/coverage.json" download>Download list</a></p>
      {gaps?.unresolved.map(v=><div className="source-row" key={v.id}><div>{v.label}<small>{v.id} · {v.count} records</small></div><span>{v.reason}<small>{dateOf(v.last)}</small></span></div>)}
    </section>
  </>
}
function Guide(){
  return <>
    <section><h3>The globe</h3>
    <p>Hover over a marker to see the parties, duration and escalation. Choose a marker or a conflict in the list to fly into its region. Use the layer menu to hide markers, borders or imagery.</p>
    <p>Drag to move the map with your hand. Select the orbit tool to rotate and tilt a regional view. In orbit mode drag down to raise the camera, up to lower it, or hold Shift to pan. Arrow keys follow each drag. Use a wheel or pinch to zoom.</p></section>
    <section><h3>Regional views</h3><p>Select an event on the map or in the panel for dates, location precision and sources. The rings group activity in the same area. Use Recenter map to return to the whole region.</p>
    <p>On a phone, drag the panel grip up for the full list and down for the map.</p></section>
    <section><h3>Replay</h3>
    <p>Use the histogram to scrub from day zero. Its bars show event density. Select the current date to enter a UTC date and time. The overview covers the whole conflict in three minutes at 1×. Switch to real time to follow elapsed seconds.</p>
    <p>Space plays or pauses. The [ and ] keys jump between events. The copy button shares a link to the current moment. Escape closes an open panel or returns to the globe.</p>
    </section>
  </>
}
export function InfoDialog(){
  const section=useStore(s=>s.section)
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current
    if(!dialog||!section)return
    if(!dialog.open)dialog.showModal()
    dialog.querySelector('.dialog-content')?.scrollTo(0,0)
    store().set({playing:false,hovered:null})
  },[section])
  if(!section)return null
  const close=()=>store().set({section:null})
  const alerts=section==='alerts'||section==='unsubscribe'
  return <dialog ref={ref} aria-label={names[section]} className={'dialog glass '+(alerts?'email-dialog':'')} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialog-inner">
      <div className="dialog-heading row-between"><h2>{names[section]}</h2><button className="plain-btn" aria-label="Close dialog" onClick={close}><X size={19}/></button></div>
      {!alerts&&<div className="dialog-tabs">{tabs.map(([key,label])=><button aria-pressed={section===key} key={key} onClick={()=>store().set({section:key})}>{label}</button>)}</div>}
      <div className="dialog-content" tabIndex={0}>{section==='guide'?<Guide/>:section==='coverage'?<Coverage/>:section==='sources'?<Methods/>:<AlertForm remove={section==='unsubscribe'}/>}</div>
    </div>
  </dialog>
}
