import type {Map as MapGL} from 'maplibre-gl'
import type {Conflict,LonLat} from '../../../shared/types'
import {simPlaces} from '../../../data/simulated/strait'
import {store} from '../../app/store'
type Corners=[LonLat,LonLat,LonLat,LonLat]
const names:Record<string,[string,LonLat][]>={
  ww1:[
    ['Paris',[2.35,48.86]],['Berlin',[13.4,52.52]],['London',[-.12,51.5]],['Vienna',[16.37,48.2]],['Belgrade',[20.46,44.81]],['Warsaw',[21,52.23]],
    ['Brussels',[4.35,50.85]],['Rome',[12.49,41.9]],['Petrograd',[30.31,59.94]],['Moscow',[37.62,55.75]],['Constantinople',[28.97,41.01]],
    ['Brest-Litovsk',[23.69,52.09]],['Budapest',[19.04,47.5]],['Sarajevo',[18.42,43.86]],['Bucharest',[26.1,44.43]],['Sofia',[23.32,42.7]],
    ['Ypres',[2.89,50.85]],['Lille',[3.06,50.63]],['Amiens',[2.3,49.89]],['Verdun',[5.39,49.16]],['Reims',[4.03,49.25]],['Metz',[6.17,49.12]],
    ['Strasbourg',[7.75,48.58]],['Antwerp',[4.4,51.22]],['Arras',[2.78,50.29]],['Venice',[12.33,45.43]],['Trieste',[13.77,45.65]],['Caporetto',[13.58,46.25]],
    ['Lemberg',[24.03,49.84]],['Königsberg',[20.5,54.71]],['Breslau',[17.03,51.11]],['Tannenberg',[20.16,53.49]],['Kraków',[19.94,50.06]],['Riga',[24.11,56.95]],
    ['Kiev',[30.52,50.45]],['Gallipoli',[26.65,40.41]],['Cairo',[31.23,30.04]],['Jerusalem',[35.22,31.78]],['Baghdad',[44.39,33.32]],['Damascus',[36.3,33.51]],
    ['Gaza',[34.46,31.51]],['Beersheba',[34.79,31.25]],['Kut',[45.82,32.51]],['Tsingtao',[120.32,36.07]],['Apia',[-171.76,-13.83]],['Tanga',[39.1,-5.07]],
    ['Albert',[2.65,50]],['Bapaume',[2.85,50.1]],['Péronne',[2.93,49.93]],['Vimy',[2.81,50.37]],['Douala',[9.7,4.05]],['Lomé',[1.21,6.14]],['Athens',[23.73,37.98]]
  ],
  ww2:[
    ['Berlin',[13.4,52.52]],['Paris',[2.35,48.86]],['London',[-.12,51.5]],['Warsaw',[21.01,52.23]],['Moscow',[37.62,55.75]],['Rome',[12.49,41.9]],
    ['Tokyo',[139.7,35.67]],['Pearl Harbor',[-157.96,21.36]],['Midway',[-177.37,28.21]],['Singapore',[103.82,1.35]],['Manila',[120.98,14.6]],['Guadalcanal',[160,-9.6]],
    ['Leningrad',[30.31,59.94]],['Stalingrad',[44.52,48.71]],['Kyiv',[30.52,50.45]],['Kursk',[36.19,51.73]],['Minsk',[27.56,53.91]],['Brest',[23.69,52.09]],
    ['Hamburg',[9.99,53.55]],['Breslau',[17.03,51.11]],['Vienna',[16.37,48.21]],['Brussels',[4.35,50.85]],['Dunkirk',[2.36,51.04]],['Caen',[-.37,49.18]],
    ['Cherbourg',[-1.62,49.64]],['Rouen',[1.1,49.44]],['Metz',[6.17,49.12]],['Amsterdam',[4.9,52.37]],['Cologne',[6.96,50.94]],['Dresden',[13.74,51.05]],
    ['Budapest',[19.04,47.5]],['Prague',[14.42,50.08]],['Munich',[11.58,48.14]],['Danzig',[18.65,54.35]],['Kraków',[19.94,50.06]],['Smolensk',[32.04,54.78]],
    ['Milan',[9.19,45.46]],['Naples',[14.27,40.85]],['Tunis',[10.18,36.81]],['Algiers',[3.06,36.76]],['Tripoli',[13.18,32.89]],['Cairo',[31.23,30.04]],
    ['El Alamein',[28.96,30.82]],['Malta',[14.49,35.9]],['Rangoon',[96.16,16.79]],['Imphal',[93.94,24.82]],['Chongqing',[106.55,29.56]],['Shanghai',[121.47,31.23]],
    ['Hiroshima',[132.46,34.39]],['Nagasaki',[129.88,32.77]],['Port Moresby',[147.18,-9.46]],['Saipan',[145.73,15.18]],['Iwo Jima',[141.32,24.77]],['Okinawa',[127.73,26.35]],
    ['Bayeux',[-.7,49.28]],['Carentan',[-1.25,49.3]],['Saint-Lô',[-1.09,49.12]],['Falaise',[-.196,48.9]],['Le Havre',[.11,49.49]],['Honolulu',[-157.86,21.31]],['Guam',[144.76,13.43]],['Kokoda',[147.73,-8.88]]
  ],
  vietnam:[
    ['Saigon',[106.7,10.78]],['Hanoi',[105.85,21.04]],['Đà Nẵng',[108.2,16.08]],['Huế',[107.58,16.47]],['Hải Phòng',[106.69,20.86]],
    ['Pleiku',[108.01,13.98]],['Buôn Ma Thuột',[108.04,12.67]],['Quảng Trị',[107.19,16.75]],['Cần Thơ',[105.78,10.03]],
    ['Nha Trang',[109.19,12.24]],['Vinh',[105.68,18.67]],['Khe Sanh',[106.73,16.66]],['Đồng Hới',[106.62,17.47]],['Đà Lạt',[108.44,11.94]],
    ['Kon Tum',[108,14.35]],['Tây Ninh',[106.1,11.31]],['Biên Hòa',[106.81,10.94]],['Quy Nhơn',[109.22,13.77]],['Xuân Lộc',[107.24,10.93]],['Mỹ Tho',[106.36,10.36]],
    ['Phnom Penh',[104.92,11.56]],['Vientiane',[102.61,17.97]],['Bangkok',[100.5,13.76]],['Phan Rang',[108.99,11.57]],['Phước Long',[106.99,11.82]]
  ],
  strait:simPlaces,
  venezuela:[['Caracas',[-66.91,10.49]],['La Guaira',[-66.93,10.6]],['Catia La Mar',[-67.03,10.6]],['Charallave',[-66.86,10.24]],['Maracay',[-67.59,10.25]],['Los Teques',[-67.04,10.35]]],
  falklands:[['Stanley / Puerto Argentino',[-57.851,-51.695]],['Goose Green',[-58.967,-51.827]],['Port Howard',[-59.53,-51.617]],['Darwin',[-58.97,-51.809]],['San Carlos',[-59.056,-51.554]],['Bluff Cove',[-58.147,-51.765]],['Fitzroy',[-58.204,-51.785]],['Teal Inlet',[-58.442,-51.549]],['Port Stephens',[-60.84,-52.09]],['Fox Bay',[-60.043,-51.949]],['Pebble Island',[-59.58,-51.312]]],
  gulf:[['Kuwait City',[47.978,29.385]],['Basra',[47.815,30.523]],['Khafji',[48.482,28.435]],['Jahra',[47.659,29.34]],['Al Ahmadi',[48.087,29.075]],['Bubiyan',[48.24,29.76]],['Safwan',[47.716,30.119]],['Wafra',[47.993,28.551]]]
}
export function attachRelief(map:MapGL,c:Conflict){
  const clean=new AbortController()
  const labels=names[c.id]
  if(c.views){
    const name=c.id==='ww1'?'borders_1914':c.id==='ww2'?'borders_1938':'vietnam'
    map.addSource('period-borders',{type:'geojson',data:location.origin+'/maps/historical/'+name+'.geojson',tolerance:.48})
    map.addLayer({id:'period-borders',type:'line',source:'period-borders',layout:{visibility:store().toggles.borders?'visible':'none'},
      paint:{'line-color':'#adc3dc','line-opacity':.53,'line-width':['interpolate',['linear'],['zoom'],2,.55,5,1.02,8,1.46]}},'countries')
  }
  if(labels){
    map.addSource('replay-places',{type:'geojson',data:{type:'FeatureCollection',features:labels.map(([name,coordinates])=>({type:'Feature',properties:{name},geometry:{type:'Point',coordinates}}))}})
    map.addLayer({id:'replay-names',type:'symbol',source:'replay-places',minzoom:c.views?2.36:4.55,layout:{'text-field':['get','name'],'text-font':['Inter'],'text-size':c.views?['interpolate',['linear'],['zoom'],2.3,10,5,12.5,7,14]:13,'text-radial-offset':1.32,'text-variable-anchor':['top','bottom','left','right'],'text-padding':10},paint:{'text-color':'#f1f5ff','text-halo-color':'#06101c','text-halo-width':1.65}})
  }
  const additions=new Set<string>()
  let areas:Record<string,Corners>={}
  function addRelief(){
    if(clean.signal.aborted||map.getZoom()<5.55||!c.views)return
    for(const [id,coordinates] of Object.entries(areas)){
      if(!id.startsWith(c.id+'-')||additions.has(id))continue
      const center=map.getCenter()
      const [west,north]=coordinates[0],[east,south]=coordinates[2]
      if(center.lat<south-1||center.lat>north+1||center.lng<west-1||center.lng>east+1)continue
      additions.add(id)
      map.addSource('relief-'+id,{type:'image',url:'/maps/relief/'+id+'.webp',coordinates})
      map.addLayer({id:'terrain-'+id,type:'raster',source:'relief-'+id,minzoom:5.5,paint:{'raster-fade-duration':125,'raster-opacity':store().toggles.lights?.95:0}},'borders')
    }
  }
  map.on('moveend',addRelief)
  fetch('/maps/relief/index.json',{signal:clean.signal}).then(r=>r.json() as Promise<Record<string,Corners>>).then((lookup)=>{
    if(clean.signal.aborted||!lookup[c.id])return
    map.addSource('local-relief',{type:'image',url:'/maps/relief/'+c.id+'.webp',coordinates:lookup[c.id]})
    map.addLayer({id:'terrain-detail',type:'raster',source:'local-relief',minzoom:3.85,paint:{'raster-fade-duration':120,'raster-opacity':store().toggles.lights?.88:0}},'borders')
    areas=lookup
    addRelief()
  }).catch(err=>{if(!clean.signal.aborted)console.warn(err)})
  return ()=>{
    clean.abort()
    map.off('moveend',addRelief)
    for(const id of additions){
      if(map.getLayer('terrain-'+id))map.removeLayer('terrain-'+id)
      if(map.getSource('relief-'+id))map.removeSource('relief-'+id)
    }
    for(const id of ['terrain-detail','replay-names','period-borders'])if(map.getLayer(id))map.removeLayer(id)
    for(const id of ['local-relief','replay-places','period-borders'])if(map.getSource(id))map.removeSource(id)
  }
}
