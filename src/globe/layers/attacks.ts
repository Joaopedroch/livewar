import {IconLayer,ScatterplotLayer} from '@deck.gl/layers'
import type {Layer} from '@deck.gl/core'
import type {LonLat,WarEvent} from '../../../shared/types'
import {violenceOf} from '../../../shared/violence'

export const isAttack=(e:WarEvent)=>violenceOf(e)==='attacks'
// A triangle, so the type never depends on color alone.
const triangle={id:'attack',width:64,height:64,url:'data:image/svg+xml,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path d="M32 8 58 54H6Z" fill="#b78cff" stroke="#f1e8ff" stroke-width="5" stroke-linejoin="round"/></svg>')}
const spot=(xy:LonLat)=>xy.join()
export function attackLayers(attacks:WarEvent[],others:LonLat[],focus:string|undefined):Layer[]{
  if(!attacks.length)return []
  const parameters={depthWriteEnabled:false,depthCompare:'always' as const}
  const taken=new Set(others.map(spot))
  const size=(e:WarEvent)=>e.id===focus?24:13+Math.min(10,2*Math.log(e.weight??1))
  return [
    new ScatterplotLayer<WarEvent>({id:'attack-glow',data:attacks,getPosition:e=>e.coordinates!,radiusUnits:'meters',getRadius:e=>(e.precisionKm??10)*1000,radiusMinPixels:8,radiusMaxPixels:28,
      getFillColor:e=>[183,140,255,e.id===focus?90:20],parameters}),
    // Beside, not on top of, a fighting marker at the same coordinates.
    new IconLayer<WarEvent>({id:'attacks',data:attacks,pickable:true,getPosition:e=>e.coordinates!,getIcon:()=>triangle,sizeUnits:'pixels',getSize:size,
      getPixelOffset:e=>[taken.has(spot(e.coordinates!))?6+size(e)/2:0,0],parameters})
  ]
}
