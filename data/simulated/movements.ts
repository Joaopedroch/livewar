import {simulation} from '../../shared/catalog'
import {PERIOD,type Unit,type LonLat,type WarEvent} from '../../shared/types'
import {atDay,firstRelief,impacts,reliefMission,sites,start,type Site} from './campaign'

type Route=WarEvent & {end:number;path:LonLat[];arrivalYaw?:number}
type Side=0|1|2
function leg(id:string,unit:Unit,side:Side,timestamp:number,end:number,title:string,place:Site,path:LonLat[]):Route{
  const actor=simulation.parties[side]??'Joint observers'
  const event_type=unit==='base'?'base':unit==='helicopter'||side===2?'humanitarian':unit==='naval'||unit==='carrier'?'naval_patrol':unit==='drone'?'drone':unit==='artillery'?'artillery':'troop_movement'
  return {id,conflictId:simulation.id,actor,side,unit_type:unit,event_type,timestamp,end,title,place,path,
    coordinates:path[0],precisionKm:0,precision:'minute',confidence:null,status:'simulated',source:'Orion Strait scenario',source_urls:[]}
}

// A ground or sea unit stays at its last stop until ordered elsewhere. Every
// movement starts at that exact point. A transfer across water uses a boat.
type Stop=[depart:number,arrive:number,title:string,at:Site,destination:LonLat,...via:LonLat[]]
function journey(id:string,unit:Unit,side:Side,name:string,from:number,until:number,place:Site,point:LonLat,stops:Stop[]=[]){
  const legs:Route[]=[]
  let arrivalYaw:number|undefined
  function hold(end:number){
    if(end>from)legs.push({...leg(id,unit,side,atDay(from),atDay(end),name+' · '+place,place,[point]),arrivalYaw})
  }
  for(const [depart,arrive,title,at,destination,...via] of stops){
    hold(depart)
    legs.push({...leg(id,unit,side,atDay(depart),atDay(arrive),title,at,[point,...via,destination]),arrivalYaw})
    const [x,y]=via.at(-1)??point
    arrivalYaw=Math.atan2(destination[1]-y,(destination[0]-x)*Math.cos(destination[1]*Math.PI/180))*180/Math.PI
    place=at;point=destination;from=arrive
  }
  hold(until)
  return legs
}

// Keep the incoming heading while parked, then turn the short way when
// departing. Scrubbing back reconstructs the turn without mutable history.
export function surfaceHeading(e:WarEvent&{arrivalYaw?:number},elapsed:number,yaw:number){
  if(e.arrivalYaw===undefined)return yaw
  if(e.path?.length===1)return e.arrivalYaw
  const delta=(yaw-e.arrivalYaw+540)%360-180
  const t=Math.min(1,elapsed*6)
  return e.arrivalYaw+delta*t*t*(3-2*t)
}
const base:LonLat=[9.4,41.025],radar:LonLat=[9.07,41.858]
const surface=[
  ...journey('north-base','base',0,'Radar station',0,Infinity,'Northport',radar),
  ...journey('south-base','base',1,'Support base',0,Infinity,'Port Meridian',base),
  ...journey('fleet','naval',0,'North Union patrol ship',0,17.92,'Western approaches',[8.28,41.72],[
    [.1,1.8,'Patrol ship heads south to the ferry lane','Western approaches',[8.48,41.32],[8.309,41.55],[8.365,41.43]],
    [2.28,3.85,'Patrol ship moves to block the crossing','Orion Strait',[8.985,41.327],[8.738,41.272]],
    [4.57,6.43,'Patrol ship clears the landing area','Western approaches',[8.61,41.49],[8.88,41.392],[8.765,41.477]],
    [8.14,10.03,'Ship heads for the evacuation point','Western approaches',[8.57,41.696],[8.501,41.606]],
    [12.3,13.03,'Patrol ship opens the medical corridor','Orion Strait',[8.848,41.344],[8.57,41.49],[8.72,41.39]],
    [14.8,16.1,'Patrol ship stands off the west coast','Western approaches',[8.43,41.455],[8.639,41.371]],
    [16.45,17.92,'Patrol ship returns to northern waters','Western approaches',[8.4,42.14],[8.325,41.68],[8.321,41.87]]
  ]),
  ...journey('carrier','carrier',1,'Coastal carrier',1.7,17.35,'East Bay',[9.904,40.804],[
    [1.7,4.57,'Carrier escorts the convoy north','East channel',[9.7,41.36],[9.827,40.996],[9.71,41.188]],
    [6.8,8.61,'Carrier moves offshore from Fort Caspia','East channel',[9.627,41.62],[9.632,41.503]],
    [11.25,12.3,'Carrier leaves the evacuation corridor','East channel',[9.942,41.325],[9.87,41.521]],
    [15.2,17.35,'Carrier withdraws to the south','East Bay',[9.811,40.68],[9.886,41.132],[9.75,40.938]]
  ]),
  ...journey('coastal','infantry',1,'Coastal landing force',0,3.85,'Meridian depot',[9.258,41.083],[
    [0,1.7,'Coastal troops advance to Port Meridian','Port Meridian',sites['Port Meridian'],[9.33,41.118]],
    [2.26,3.1,'Infantry heads west for the ferry terminal','Ferry terminal',sites['Ferry terminal'],[9.286,41.165],[9.225,41.19]]
  ]),
  ...journey('transport','naval',1,'Landing craft',3.85,5.2,'Ferry terminal',[9.182,41.25],[
    [3.85,5.2,'Landing craft carries troops across the strait','North landing',[9.158,41.386],[9.232,41.306],[9.201,41.353]]
  ]),
  ...journey('coastal','infantry',1,'Coastal infantry',5.2,18.85,'North landing',sites['North landing'],[
    [5.36,6.8,'Landing force heads inland','Caspia road',sites['Caspia road'],[9.15,41.468]],
    [6.94,7.7,'Infantry advances to Fort Caspia','Fort Caspia',sites['Fort Caspia']],
    [8.14,9.4,'Coastal troops move west to Sable Ridge','Sable Ridge',[8.974,41.652],[9.126,41.642]],
    [10.5,11.25,'Coastal infantry abandons the ridge','Fort Caspia',[9.204,41.598],[9.071,41.612]],
    [11.85,12.3,'Infantry falls back to the north landing','North landing',[9.184,41.469],[9.249,41.573],[9.219,41.517]],
    [14.04,14.8,'Coastal troops return to Fort Caspia','Fort Caspia',sites['Fort Caspia'],[9.198,41.558]],
    [14.92,15.6,'Infantry reaches the airfield perimeter','Northport airfield',[9.149,41.705],[9.217,41.68]],
    [15.89,16.45,'Troops pull back from the airfield','Fort Caspia',[9.236,41.602],[9.213,41.672]],
    [16.95,18.85,'Infantry leaves the buffer zone','North landing',[9.173,41.447],[9.193,41.535]]
  ]),
  ...journey('armor','armor',0,'North Union armor',3.1,18.85,'Northport',[9.327,41.799],[
    [3.44,5.2,'Armored reserves approach the airfield','Northport airfield',[9.115,41.777],[9.223,41.767]],
    [5.94,7.23,'Armored column moves to Sable Ridge','Sable Ridge',[8.97,41.682],[9.018,41.745]],
    [8.24,9.4,'Armor pulls back to higher ground','Northport',[8.853,41.831],[8.902,41.761]],
    [10.22,11.25,'Armored column returns to the ridge','Sable Ridge',[8.94,41.68],[8.91,41.768]],
    [11.68,12.45,'Armor secures the western road','Sable Ridge',[8.877,41.603]],
    [14.8,15.6,'Armored reserves withdraw north','Northport',[8.909,41.807],[8.935,41.708]],
    [16.1,16.7,'Armor holds north of the buffer zone','Ridge road',[8.998,41.733]],
    [16.95,18.85,'Armored column leaves the ridge','Northport',[8.937,41.964],[8.978,41.845]]
  ]),
  ...journey('battery','artillery',1,'Coastal artillery',.55,3.1,'Westhaven',[8.878,40.922],[
    [.55,2.1,'Artillery moves up from Westhaven','Port Meridian',[9.105,41.077],[9.015,40.995]]
  ]),
  ...journey('field-battery','artillery',1,'Field artillery',7.7,12.3,'Caspia road',[9.041,41.552],[
    [10.67,12.3,'Artillery withdraws toward the coast','North landing',[9.176,41.423],[9.136,41.513]]
  ]),
  ...journey('field-battery','artillery',1,'Field artillery',14.8,16.95,'Caspia road',[9.163,41.557],[
    [14.8,15.6,'Field artillery heads to the hill line','Fort Caspia',[9.06,41.616]],
    [16.1,16.95,'Field artillery leaves the hill line','North landing',[9.177,41.453],[9.139,41.526]]
  ])
]

function flight(id:string,unit:'airforce'|'helicopter'|'drone',side:Side,from:number,until:number,title:string,place:Site,path:LonLat[]){
  return leg(id,unit,side,atDay(from),atDay(until),title,place,path)
}
// Two equal halves put the aircraft above the reported point on the impact
// frame. It continues on past the site instead of stopping on the explosion.
function pass(id:string,hit:typeof impacts.depot|typeof impacts.road,duration:number,dx:number,dy:number){
  const p=sites[hit.place]
  const e=flight(id,'airforce',0,hit.day-duration/2,hit.day+duration/2,'North Union strike flight',hit.place,
    [[p[0]-dx,p[1]-dy],p,[p[0]+dx,p[1]+dy]])
  e.event_type='airstrike'
  return e
}
const flights=[
  flight('patrol','airforce',0,0,3.1,'Fighter patrol covers the departing ferry','Western approaches',
    [[8.81,41.943],[8.53,41.59],[8.68,41.244],[9.096,41.295],[9.562,41.475],[9.93,41.685]]),
  flight('survey','drone',1,1.7,4.57,'Drone surveys the east channel','East channel',
    [[9.55,40.938],[9.654,41.214],[9.564,41.389],[9.33,41.429]]),
  pass('depot-flight',impacts.depot,2.08,.68,-.46),
  flight('ridge-survey','drone',1,6.8,9.4,'Drone surveys the ridge road','Sable Ridge',
    [[9.647,41.473],[9.321,41.677],[9.022,41.761],[8.739,41.621],[9.034,41.428]]),
  flight('evacuation','helicopter',0,8.61,10.03,'Medical flight to Northport','Northport',
    [[8.569,41.563],[8.714,41.895],[8.94,41.975],[9.192,41.899],[9.15,41.84]]),
  flight('intercept','airforce',0,9.4,11.25,'Fighter patrol covers the ridge','Ridge road',
    [[9.894,41.772],[9.516,41.752],[9.056,41.843],[8.752,41.699],[8.345,41.598]]),
  pass('road-flight',impacts.road,1.04,-.65,-.295),
  flight('medical','helicopter',0,13.03,13.92,'Medical helicopter leaves Fort Caspia','Northport',
    [sites['Fort Caspia'],[9.362,41.714],sites.Northport]),
  flight('diversion','airforce',0,14.8,15.78,'Northport diverts a returning fighter','Northport airfield',
    [[8.185,41.491],[8.473,41.689],[8.866,41.793],[9.218,41.937],[9.608,42.084]]),
  flight('observers','drone',2,16.1,16.95,'Observers check the buffer zone','Sable Ridge',
    [[9.55,41.69],[9.287,41.789],[8.971,41.636],[8.703,41.537]]),
  flight('relief','helicopter',0,16.95,firstRelief,'First relief flight to the north landing','North landing',
    [sites.Northport,[9.348,41.762],[9.357,41.486],sites['North landing']])
]

// Short local trips are visible on the live and wall clocks. Drawing them in
// the compressed overview would flash hundreds of flights per second.
function reliefFlight({from,to,index,at,title}:NonNullable<ReturnType<typeof reliefMission>>){
  const [x,y]=sites[from],[u,v]=sites[to]
  return leg('relief-'+index,'helicopter',2,at,at+PERIOD,title,to,
    [sites[from],[(x+u)/2+.11*Math.sin(index),(y+v)/2+.065*Math.cos(index)],sites[to]])
}

export function simUnits(time:number,overview=false):Route[]{
  if(time<start)return []
  const active=surface.filter(e=>time>=e.timestamp&&time<e.end)
  for(const e of flights)if(time>=e.timestamp&&time<e.end)active.push(e)
  const mission=!overview&&reliefMission(time)
  if(mission)active.push(reliefFlight(mission))
  return active
}
