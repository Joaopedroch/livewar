import {simulation} from '../../shared/catalog'
import {through} from '../../shared/time'
import {DAY,PERIOD,type LonLat} from '../../shared/types'

export const start=Date.parse(simulation.start)
export const atDay=(day:number)=>start+Math.round(day*DAY)

// Match the dated control maps. Times are offsets from the scenario's UTC
// origin, never from page load. Each line describes what has changed so far.
const stages:[number,string,Site,string][]=[
  [0,'Initial line','Port Meridian','North Union holds the port. The Coastal Republic blocks the supply road.'],
  [1.7,'Coastal advance','Ferry terminal','Port Meridian falls. North Union holds only the ferry terminal on the southern island.'],
  [3.1,'Port contested','Orion Strait','The terminal falls. A North Union ship moves to block the crossing.'],
  [5.2,'Crossing established','North landing','Coastal troops land on the north shore. Their supplies still have to cross open water.'],
  [6.8,'Northern advance','Fort Caspia','The landing force moves inland. Fort Caspia stands between it and the ridge.'],
  [7.7,'Inland offensive','Sable Ridge','Coastal troops take Fort Caspia and turn west toward the Northport road.'],
  [9.4,'Ridge contested','Sable Ridge','The Coastal Republic takes Sable Ridge, cutting the road to Northport.'],
  [11.25,'North Union response','Sable Ridge','North Union retakes the ridge and reopens its only road to the coast.'],
  [12.3,'Coastal withdrawal','Fort Caspia','Coastal troops leave the fort. Both sides discuss a route to evacuate the wounded.'],
  [14.8,'Hill line changes hands','Fort Caspia','Fighting resumes at Fort Caspia. The evacuation route closes again.'],
  [15.6,'Airfield contested','Northport airfield','Coastal forces reach the airfield perimeter. Northport diverts its remaining flights.'],
  [16.1,'Eastern withdrawal','Northport airfield','Coastal units pull back from the runway as negotiators agree on a buffer zone.'],
  [16.95,'Ceasefire line','Orion Strait','Both sides stop firing. Observers take over the crossing between the two islands.']
]
export const phases=stages.map(([day,label,place,brief])=>({day,label,place,brief,at:atDay(day)}))
export const ceasefire=phases.at(-1)!.at
export const phaseAt=(time:number)=>phases[Math.max(0,through(phases,time,p=>p.at)-1)]

export const sites={
  'Northport':[9.15,41.84],'Sable Ridge':[8.89,41.65],'Fort Caspia':[9.25,41.617],
  'Orion Strait':[9.115,41.346],'Port Meridian':[9.404,41.15],'Westhaven':[8.835,40.933],
  'East Bay':[9.55,40.938],'Ferry terminal':[9.195,41.235],'North landing':[9.17,41.395],
  'Northport airfield':[9.084,41.753],'Western approaches':[8.52,41.37],'East channel':[9.64,41.415],
  'Meridian depot':[9.21,41.004],'Caspia road':[9.18,41.542],'Ridge road':[9.04,41.705]
} satisfies Record<string,LonLat>
export type Site=keyof typeof sites
const places:Site[]=['Northport','Sable Ridge','Fort Caspia','Orion Strait','Port Meridian','Westhaven','East Bay',
  'Ferry terminal','North landing','Northport airfield','Meridian depot','Caspia road']
export const simPlaces:[string,LonLat][]=places.map(name=>[name,sites[name]])

// The same time and ground point drive the aircraft pass, the report and the
// impact layer. A burst ends before the next change of control.
export const impacts={
  terminal:{day:2.41,until:2.75,place:'Ferry terminal'},
  depot:{day:5.94,until:6.25,place:'Meridian depot'},
  ridge:{day:8.61,until:9,place:'Ridge road'},
  road:{day:11.72,until:11.96,place:'Caspia road'},
  field:{day:15.78,until:15.96,place:'Northport airfield'}
} as const

// Each handoff starts where the last one ended. The single service report
// follows the same schedule as the aircraft, even after reloading the page.
export const firstRelief=17.35
const service=Math.ceil(atDay(firstRelief)/PERIOD)*PERIOD
const stops:Site[][]=[['North landing','Ferry terminal'],['Northport','Westhaven','Fort Caspia'],['Port Meridian','East Bay','Sable Ridge']]
function stop(index:number){
  const group=stops[index%stops.length]
  return group[(Math.floor(index/3)+Math.floor(index/11)+Math.floor(index/47))%group.length]
}
export function reliefMission(time:number){
  if(time<service)return
  const index=Math.floor((time-service)/PERIOD)
  const from=stop(index),to=stop(index+1),at=service+index*PERIOD
  const title=`Medical shuttle from ${from} to ${to}`
  return {at,from,to,title,index}
}
