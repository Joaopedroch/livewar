import type {Map as MapGL} from 'maplibre-gl'

// The map reads the same tokens as the interface, so both themes stay in step.
export const token=(name:string)=>getComputedStyle(document.documentElement).getPropertyValue('--'+name).trim()
export const light=()=>document.documentElement.dataset.theme==='light'

export const reliefOpacity=()=>light()?.14:.45

export function paintTheme(map:MapGL,lights=true){
  const day=light(),text=token('text'),halo=token('space-bg'),muted=token('muted')
  const set=(id:string,key:string,value:unknown)=>{if(map.getLayer(id))map.setPaintProperty(id,key as Parameters<MapGL['setPaintProperty']>[1],value as never)}
  set('base','background-color',token('ocean'))
  set('land','fill-color',token('land'))
  // The imagery is kept only as a faint, colorless relief over the flat land.
  set('earth','raster-opacity',lights?(day?.07:.16):0)
  set('earth','raster-saturation',-1)
  for(const {id} of map.getStyle().layers)if(id.startsWith('terrain-'))set(id,'raster-opacity',lights?reliefOpacity():0)
  set('coast','line-color',token('coast'));set('borders','line-color',token('border'))
  set('period-borders','line-color',token('coast'));set('regions','line-color',token('border'))
  set('lakes','fill-color',token('ocean'));set('rivers','line-color',token('low'))
  set('cities','circle-color',text);set('cities','circle-stroke-color',halo)
  for(const id of ['countries','city-names','replay-names']){
    set(id,'text-color',id==='countries'?muted:text);set(id,'text-halo-color',halo)
  }
  // Street level is drawn for the dark theme; the light theme recolors the large areas.
  set('street-base','background-color',day?'#e9ebe6':'#1f2224')
  set('street-water','fill-color',token('ocean'));set('street-shore','line-color',token('coast'))
  set('street-river','line-color',token('low'));set('street-borders','line-color',token('border'))
  set('street-buildings','fill-extrusion-color',day?'#c3c6c0':'#55585a')
  for(const id of ['street-cover','street-landuse','street-park'])set(id,'fill-opacity',day?.12:.28)
  for(const {id,type} of map.getStyle().layers)if(id.startsWith('street-')&&type==='symbol'){
    set(id,'text-color',text);set(id,'text-halo-color',halo)
  }
}
