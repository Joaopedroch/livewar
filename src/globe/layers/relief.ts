import type {Map as MapGL} from 'maplibre-gl'
import type {Conflict,LonLat} from '../../../shared/types'
import {simPlaces} from '../../../data/simulated/strait'
import {store} from '../../app/store'
type Corners=[LonLat,LonLat,LonLat,LonLat]
const names:Record<string,[string,LonLat][]>={
  strait:simPlaces,
  venezuela:[['Caracas',[-66.91,10.49]],['La Guaira',[-66.93,10.6]],['Catia La Mar',[-67.03,10.6]],['Charallave',[-66.86,10.24]],['Maracay',[-67.59,10.25]],['Los Teques',[-67.04,10.35]]],
  falklands:[['Stanley / Puerto Argentino',[-57.851,-51.695]],['Goose Green',[-58.967,-51.827]],['Port Howard',[-59.53,-51.617]],['Darwin',[-58.97,-51.809]],['San Carlos',[-59.056,-51.554]],['Bluff Cove',[-58.147,-51.765]],['Fitzroy',[-58.204,-51.785]],['Teal Inlet',[-58.442,-51.549]],['Port Stephens',[-60.84,-52.09]],['Fox Bay',[-60.043,-51.949]],['Pebble Island',[-59.58,-51.312]]],
  gulf:[['Kuwait City',[47.978,29.385]],['Basra',[47.815,30.523]],['Khafji',[48.482,28.435]],['Jahra',[47.659,29.34]],['Al Ahmadi',[48.087,29.075]],['Bubiyan',[48.24,29.76]],['Safwan',[47.716,30.119]],['Wafra',[47.993,28.551]]]
}
export function attachRelief(map:MapGL,c:Conflict){
  const clean=new AbortController()
  const labels=names[c.id]
  if(labels){
    map.addSource('replay-places',{type:'geojson',data:{type:'FeatureCollection',features:labels.map(([name,coordinates])=>({type:'Feature',properties:{name},geometry:{type:'Point',coordinates}}))}})
    map.addLayer({id:'replay-names',type:'symbol',source:'replay-places',minzoom:4.55,layout:{'text-field':['get','name'],'text-font':['Inter'],'text-size':13,'text-radial-offset':1.32,'text-variable-anchor':['top','bottom','left','right'],'text-padding':10},paint:{'text-color':'#f1f5ff','text-halo-color':'#06101c','text-halo-width':1.65}})
  }
  fetch('/maps/relief/index.json',{signal:clean.signal}).then(r=>r.json() as Promise<Record<string,Corners>>).then((lookup)=>{
    if(clean.signal.aborted||!lookup[c.id])return
    map.addSource('local-relief',{type:'image',url:'/maps/relief/'+c.id+'.webp',coordinates:lookup[c.id]})
    map.addLayer({id:'terrain-detail',type:'raster',source:'local-relief',minzoom:3.85,paint:{'raster-fade-duration':120,'raster-opacity':store().toggles.lights?.88:0}},'borders')
  }).catch(err=>{if(!clean.signal.aborted)console.warn(err)})
  return ()=>{
    clean.abort()
    for(const id of ['terrain-detail','replay-names'])if(map.getLayer(id))map.removeLayer(id)
    for(const id of ['local-relief','replay-places'])if(map.getSource(id))map.removeSource(id)
  }
}
