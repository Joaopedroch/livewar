import type {FeatureCollection,MultiPolygon,Polygon,MultiLineString,LineString} from 'geojson'
import type {Conflict,LonLat,Snapshot} from '../../shared/types'
import {atUTC,dateOf} from '../../shared/time'
import {route} from '../../shared/routes'

// The archive packs describe presentation and comparisons only. A map and
// its effective time always come from the original dated observation.
export type Landmark={place:string;role:string;inset:string}
export type Bounds=[number,number,number,number]
type Land=FeatureCollection<Polygon|MultiPolygon>
export interface Comparison {
  id:string
  name:string
  theater:string
  times:[number,number]
  titles:[string,string]
  focus:Landmark
  bounds:Bounds
  towns:string[]
  sides?:[string,string]
  region?:[string,number,number]
  anchors?:[LonLat,LonLat]
  gain?:0|1
  movement?:string
  oneSided?:boolean
  context?:[Land,Land]
  change?:FeatureCollection<Polygon|MultiPolygon,{strength:number}>
  water?:FeatureCollection<LineString|MultiLineString>
  source?:[string,string]
  detail?:string
}
export type ReplayAtlas={notes:Record<string,Landmark>;pairs:Comparison[]}
export type Locator={title:string;path:string;lines?:string;year?:number;center:LonLat;scale:LonLat}
export type Insets=Record<string,Locator>
export const frameKey=(f:Snapshot)=>(f.theater??'all')+'/'+new Date(f.timestamp).toISOString().slice(0,10)
export const indexOfStage=(pair:Comparison,t:number):0|1=>t===pair.times[0]?0:1

export function pairForMap(atlas:ReplayAtlas|null,view:string,t:number){
  // When two comparisons meet, prefer the completed movement.
  return atlas?.pairs.find(p=>p.theater===view&&p.times[1]===t)
    ??atlas?.pairs.find(p=>p.theater===view&&p.times[0]===t)
}
export function landmark(atlas:ReplayAtlas|null,frame:Snapshot|undefined,pair:Comparison|null){
  if(pair)return pair.focus
  if(frame)return atlas?.notes[frameKey(frame)]
  return atlas?.pairs.find(p=>!p.change)?.focus
}
export function replayPath(c:Conflict,time:number,view:string,pair:Comparison|null){
  const search=new URLSearchParams({t:String(Math.round(time))})
  if(view!=='all')search.set('view',view)
  if(pair)search.set('compare',pair.id)
  return route(c)+'?'+search
}
export function dateButton(pair:Comparison,time:number,full=false){
  if(!pair.change)return atUTC(time)+' UTC'
  return dateOf(time,!full&&new Date(pair.times[0]).getUTCFullYear()===new Date(pair.times[1]).getUTCFullYear()).replace('Sept','Sep')
}
export function period(pair:Comparison){
  const [a,b]=pair.times
  if(!pair.change)return dateOf(a)
  const before=dateButton(pair,a),after=dateButton(pair,b)
  return (before.split(' ').slice(1).join(' ')===after.split(' ').slice(1).join(' ')?before.split(' ')[0]:before)+'–'+after
}
export function attachAtlas(atlas:ReplayAtlas,frames:Snapshot[],c:Conflict){
  // The Worker may serve an older R2 pack. Don't draw a derived comparison
  // unless both of its source observations are present on the same front.
  return {...atlas,pairs:atlas.pairs.filter(p=>p.change?
    p.times.every(t=>frames.some(f=>(f.theater??'all')===p.theater&&f.timestamp===t)):
    c.shortOperation&&p.times[0]===Date.parse(c.start)&&p.times[1]===Date.parse(c.end!))}
}
