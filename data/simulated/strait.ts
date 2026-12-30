import {PERIOD,type Unit,type EventType,type WarEvent,type NewsArticle} from '../../shared/types'
import {simulation} from '../../shared/catalog'
import {atDay,ceasefire,firstRelief,impacts,reliefMission,sites,type Site} from './campaign'

type Side=0|1|2
type Entry=[day:number,side:Side,kind:EventType,unit:Unit|null,place:Site,title:string,tone:number,until?:number]
const outlets=['Northport Dispatch','Meridian Radio','Strait Observer']
const parties=[...simulation.parties,'Joint observers']
const hit=(key:keyof typeof impacts,side:Side,type:'artillery'|'airstrike',title:string):Entry=>{
  const {day,until,place}=impacts[key]
  return [day,side,type,'strike',place,title,91,until]
}

// Only changes of state go in the log. The five-minute clock can advance a
// mission without publishing another copy of its departure or arrival.
const entries:Entry[]=[
  [0,1,'troop_movement','infantry','Meridian depot','Coastal troops close the road to Port Meridian',47],
  [.55,0,'naval_patrol','naval','Western approaches','North Union sends a ship to keep the ferry lane open',34],
  [1.12,2,'humanitarian',null,'Ferry terminal','The last civilian ferry leaves for the north shore',25],
  [1.7,1,'territorial_capture','infantry','Port Meridian','Coastal troops capture Port Meridian',71],
  hit('terminal',1,'artillery','Shelling shuts down the ferry terminal'),
  [3.1,1,'territorial_capture',null,'Ferry terminal','North Union loses its last foothold on the southern island',76],
  [3.85,0,'naval_patrol','naval','Orion Strait','North Union blocks the western ferry lane',62],
  [4.57,1,'naval_patrol','carrier','East channel','A Coastal convoy heads north through the east channel',68],
  [5.2,1,'troop_movement','infantry','North landing','The first Coastal landing party reaches the north shore',79],
  hit('depot',0,'airstrike','A North Union jet hits the Meridian supply depot'),
  [6.43,2,'humanitarian',null,'Westhaven','Dockworkers divert food shipments to Westhaven',31],
  [6.8,1,'troop_movement','infantry','Caspia road','Coastal troops reach the road to Fort Caspia',69],
  [7.23,0,'troop_movement','armor','Sable Ridge','North Union moves armor to the ridge',73],
  [7.7,1,'territorial_capture','infantry','Fort Caspia','The Coastal Republic takes Fort Caspia',84],
  [8.14,1,'drone','drone','Sable Ridge','A Coastal drone spots vehicles on the ridge road',71],
  hit('ridge',1,'artillery','Shelling cuts the ridge road'),
  [9.4,1,'territorial_capture',null,'Sable Ridge','Coastal forces capture the pass above Sable Ridge',89],
  [10.03,0,'humanitarian','helicopter','Northport','Helicopters bring the first evacuees to Northport',36],
  [10.67,0,'troop_movement','armor','Ridge road','North Union armor approaches the pass from the north',76],
  [11.25,0,'territorial_capture','armor','Sable Ridge','North Union reopens the ridge road',65],
  hit('road',0,'airstrike','An airstrike blocks the road south of Fort Caspia'),
  [12.3,1,'troop_movement','infantry','Fort Caspia','Coastal troops withdraw from Fort Caspia',48],
  [13.03,2,'diplomatic_shift',null,'Orion Strait','Both sides agree to a medical evacuation window',19],
  [13.92,0,'humanitarian','helicopter','Northport','The final medical flight lands in Northport',12],
  [14.8,1,'territorial_capture','infantry','Fort Caspia','Coastal troops retake the fort as the pause expires',82],
  [15.2,2,'humanitarian',null,'Caspia road','Fighting cuts off access to the field hospital',71],
  [15.6,1,'troop_movement','infantry','Northport airfield','Coastal forces reach the airfield perimeter',88],
  hit('field',1,'artillery','Shells damage the southern end of the runway'),
  [16.1,1,'troop_movement','infantry','Northport airfield','Coastal troops leave the runway perimeter',44],
  [16.45,0,'diplomatic_shift',null,'Northport','North Union accepts a buffer zone along the ridge',24],
  [16.7,1,'diplomatic_shift',null,'Port Meridian','The Coastal Republic agrees to halt its advance',18],
  [16.95,2,'ceasefire',null,'Orion Strait','The ceasefire takes effect across Orion Strait',7],
  [17.12,1,'humanitarian',null,'Ferry terminal','Engineers clear the ferry ramp for aid trucks',15],
  [firstRelief,0,'humanitarian','helicopter','North landing','A medical flight brings supplies to the landing site',12],
  [17.72,2,'humanitarian',null,'Orion Strait','The first relief convoy crosses under observation',10],
  [18.1,0,'humanitarian',null,'Northport airfield','Northport reopens one runway for relief supplies',13],
  [18.45,1,'humanitarian',null,'Fort Caspia','The field hospital reconnects to the power grid',8],
  [18.85,2,'ceasefire',null,'Sable Ridge','Observers verify the withdrawal of heavy weapons',9],
  [19.08,1,'humanitarian',null,'Port Meridian','Port Meridian resumes passenger service',10],
  [19.62,0,'humanitarian',null,'Northport','Families return to Northport on the first through bus',12],
  [20.1,2,'diplomatic_shift',null,'Fort Caspia','Negotiators open talks on restoring the border crossing',17],
  [20.65,1,'humanitarian',null,'Westhaven','Westhaven releases its emergency food stocks',9],
  [21.25,0,'humanitarian',null,'Sable Ridge','The ridge road reopens to civilian vehicles',8],
  [22.35,1,'humanitarian',null,'East Bay','East Bay unloads replacement pumps for the water network',9],
  [23.84,2,'humanitarian',null,'Fort Caspia','Running water returns to the hospital and nearby homes',7],
  [25.1,0,'humanitarian',null,'Northport airfield','Northport clears the repaired runway for civilian flights',8],
  [27.5,1,'diplomatic_shift',null,'Ferry terminal','Port authorities agree to recognize travel documents from both islands',11],
  [30,2,'ceasefire',null,'Orion Strait','Both sides extend the ceasefire and open a joint monitoring office',5]
]

function report([day,side,event_type,unit_type,place,title,rhetoric,until]:Entry){
  const timestamp=atDay(day),actor=parties[side],source=outlets[side]
  const id='mock-orion-'+timestamp
  const article:NewsArticle={id:'news-'+id,conflictId:simulation.id,title,url:'',source,perspective:actor,
    language:'en',published:timestamp,fetched:timestamp,rhetoric,simulated:true}
  const event:WarEvent={id,conflictId:simulation.id,timestamp,title,event_type,actor,unit_type,source,source_urls:[],
    status:'simulated',precision:'minute',confidence:null,precisionKm:null,coordinates:sites[place],place,side,articleIds:[article.id],
    ...(until?{end:atDay(until)}:{})}
  return {event,article}
}
const story=entries.map(report)

// The watch is a single rolling report, never a new map event. Keep the
// finite campaign available in full even years after its last milestone.
function status(time:number):NewsArticle|undefined{
  const mission=reliefMission(time)
  if(!mission)return
  return {id:'news-orion-watch',conflictId:simulation.id,title:mission.title,url:'',source:outlets[2],
    perspective:parties[2],language:'en',published:mission.at,fetched:mission.at,rhetoric:5,simulated:true}
}
export function generateTraining(now:number){
  const past=story.filter(item=>item.event.timestamp<=now)
  const articles=past.map(item=>item.article).reverse()
  const watch=status(now)
  if(watch)articles.unshift(watch)
  return {records:past.map(item=>item.event),articles}
}
export function simTick(at:number){
  const timestamp=Math.floor(at/PERIOD)*PERIOD
  const latest=story.findLast(item=>item.event.timestamp<=timestamp)
  if(latest)return {...latest,watch:status(timestamp)}
}

export function watchBrief(time:number){
  const tick=Math.floor(time/PERIOD)*PERIOD
  if(tick<ceasefire)return
  const minutes=Math.floor((tick-ceasefire)/60000)
  const held=minutes<2880?Math.floor(minutes/60)+' h '+minutes%60+' min':Math.floor(minutes/1440).toLocaleString('en-US')+' days'
  return `Ceasefire in effect for ${held}. ${reliefMission(tick)?.title??'Observers monitor the crossing'}.`
}
