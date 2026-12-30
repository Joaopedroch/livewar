import {DAY,PERIOD,type Unit,type EventType,type LonLat,type WarEvent,type NewsArticle} from '../../shared/types'
import {simulation as c} from '../../shared/catalog'
import {clamp} from '../../shared/time'
const start=Date.parse(c.start)
export const simPlaces:[string,LonLat][]=[
  ['Northport',[9.15,41.84]],['Sable Ridge',[8.89,41.65]],['Fort Caspia',[9.298,41.605]],
  ['Orion Strait',[9.115,41.346]],['Port Meridian',[9.404,41.15]],['Westhaven',[8.795,40.93]],['East Bay',[9.589,40.97]]
]
type Track={id:string;unit:Unit;side:number;name:string;type:EventType;place:string;path:LonLat[];period:number}
export const tracks:Track[]=[
 {id:'north-base',unit:'base',side:0,name:'Northport radar station',type:'base',place:'Northport',path:[[9.07,41.858]],period:0},
 {id:'patrol',unit:'airforce',side:0,name:'Fighter patrol crosses the strait',type:'troop_movement',place:'Western corridor',path:[[8.86,41.77],[8.628,41.58],[8.548,41.291],[8.63,41.086],[8.83,41.25],[8.895,41.56],[8.86,41.77]],period:9},
 {id:'scout',unit:'drone',side:1,name:'Drone survey over the eastern channel',type:'drone',place:'Eastern channel',path:[[9.618,41.273],[9.747,41.57],[9.562,41.71],[9.499,41.452],[9.618,41.273]],period:68},
 {id:'fleet',unit:'naval',side:0,name:'Naval group patrols the western approaches',type:'naval_patrol',place:'Western approaches',path:[[8.32,41.19],[8.491,41.482],[8.438,41.668],[8.229,41.462],[8.32,41.19]],period:176},
 {id:'armor',unit:'armor',side:0,name:'Armored column moves along Sable Ridge',type:'troop_movement',place:'Sable Ridge',path:[[8.923,41.713],[9.024,41.719],[9.198,41.765]],period:126},
 {id:'infantry',unit:'infantry',side:1,name:'Infantry rotation at Fort Caspia',type:'troop_movement',place:'Fort Caspia',path:[[9.152,41.471],[9.197,41.548],[9.295,41.588]],period:110},
 {id:'arty',unit:'artillery',side:1,name:'Artillery activity reported near Westhaven',type:'artillery',place:'Westhaven',path:[[8.878,40.922]],period:0},
 {id:'south-base',unit:'base',side:1,name:'Port Meridian support base',type:'base',place:'Port Meridian',path:[[9.403,41.077]],period:0},
 {id:'carrier',unit:'carrier',side:1,name:'Carrier group on a southern patrol',type:'naval_patrol',place:'East Bay',path:[[9.806,41.156],[9.91,41.003],[9.854,40.907],[9.75,41.029],[9.806,41.156]],period:178},
 {id:'heli',unit:'helicopter',side:0,name:'Rescue helicopter over the central crossing',type:'humanitarian',place:'Orion Strait',path:[[8.945,41.36],[9.129,41.331],[9.39,41.399],[9.26,41.314],[8.945,41.36]],period:72}
]
const dispatches:[string,EventType,Unit|null,number,LonLat,string,number][]=[
 ['Maritime patrol enters the western corridor','naval_patrol','naval',0,[8.51,41.446],'Western approaches',28],
 ['Talks resume over a medical passage','diplomatic_shift',null,2,[9.213,41.33],'Orion Strait',14],
 ['Armored vehicles leave the ridge depot','troop_movement','armor',0,[9.022,41.712],'Sable Ridge',56],
 ['Observation drone circles East Bay','drone','drone',1,[9.675,41.348],'East Bay',33],
 ['Field hospital receives a supply flight','humanitarian','helicopter',0,[8.938,41.469],'Caspia coast',14],
 ['Shelling reported near the old causeway','artillery','strike',1,[9.049,41.594],'Caspia causeway',87],
 ['Negotiators propose a pause in fighting','ceasefire',null,2,[9.4,41.11],'Port Meridian',19],
 ['Coastal patrol returns to the outer harbor','naval_patrol','carrier',1,[9.718,41.094],'Outer harbor',22],
 ['North Union reports new air patrols','troop_movement','airforce',0,[8.656,41.685],'Northern coast',49],
 ['Aid convoy reaches Westhaven','humanitarian',null,2,[8.847,40.9],'Westhaven',13],
 ['Infantry unit rotates near the pass','troop_movement','infantry',1,[9.218,41.566],'Caspia pass',52],
 ['Radar contact over the crossing','drone','drone',1,[9.001,41.306],'Orion Strait',55],
 ['Airstrike hits an empty supply yard','airstrike','strike',0,[9.251,41.018],'Meridian valley',91],
 ['A delegation arrives on the southern coast','diplomatic_shift',null,2,[9.35,41.11],'Port Meridian',22],
 ['Maritime authorities reopen the ferry lane','humanitarian',null,2,[9.363,41.358],'Eastern channel',11],
 ['Northport requests international monitors','diplomatic_shift',null,0,[9.062,41.853],'Northport',29],
 ['An air patrol turns back over the headland','troop_movement','airforce',0,[8.779,41.524],'Sable coast',33],
 ['Coastal Republic reinforces the ferry road','troop_movement','armor',1,[9.073,41.085],'Ferry road',62],
 ['Reports of explosions near Sable Ridge','artillery','strike',1,[8.864,41.636],'Sable Ridge',86],
 ['Maritime observers begin a new watch','naval_patrol','naval',2,[9.826,41.245],'East Bay',26],
]
const outlets=['Northport Dispatch','Meridian Radio','Strait Observer']
export function simTick(at:number){
  const timestamp=Math.floor(at/PERIOD)*PERIOD,i=Math.max(0,Math.floor((timestamp-start)/PERIOD))
  const index=(i+3*Math.floor(i/20)+Math.floor(i/73))%dispatches.length
  const [title,type,unit,side,p,place,tone]=dispatches[index]
  const actor=c.parties[side]??'Joint observers',source=outlets[side]
  const event:WarEvent={id:'mock-'+timestamp,conflictId:'strait',timestamp,title,event_type:type,actor,unit_type:unit,source,source_urls:[],status:'simulated',precision:'minute',confidence:null,precisionKm:3,coordinates:p,place,side,summary:'Fictional field report from '+source+'. This event is part of the Orion Strait simulation.'}
  const article:NewsArticle={id:'news-'+event.id,conflictId:'strait',title,url:'',source,perspective:actor,language:'en',published:timestamp,fetched:timestamp,rhetoric:Math.round(clamp(tone+13*Math.cos(i/131),0,100)),simulated:true}
  event.articleIds=[article.id]
  return {event,article}
}
export function generateTraining(now:number){
  const records:WarEvent[]=[],articles:NewsArticle[]=[]
  const through=Math.floor(now/PERIOD)*PERIOD
  for(let t=start;t<=through;){
    const tick=simTick(t)
    records.push(tick.event)
    if(t>through-6*DAY)articles.push(tick.article)
    t+=t<through-7*DAY?PERIOD*24:PERIOD
  }
  return {records,articles:articles.reverse()}
}
export function simUnits(time:number,replay=false):WarEvent[]{
  const dt=time-start,season=Math.max(0,dt/DAY)
  return tracks.filter(x=>season>=1.2||!['arty','carrier','infantry'].includes(x.id)).map((t,index)=>{
    const duration=t.period*1000*(replay?6600:1)
    const elapsed=duration?(dt+index*29227*(replay?6600:1))%duration:0
    const path=t.unit==='infantry'&&season<5?t.path.map(([x,y]):LonLat=>[x,y-.42]):t.path
    return {id:t.id,conflictId:'strait',timestamp:time-elapsed,end:time-elapsed+duration,actor:c.parties[t.side],title:t.name,coordinates:path[0],precisionKm:0,precision:'minute',confidence:null,status:'simulated',side:t.side,source:'Orion Strait scenario',source_urls:[],unit_type:t.unit,event_type:t.type,path,place:t.place}
  })
}
