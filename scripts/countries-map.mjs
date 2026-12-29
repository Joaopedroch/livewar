// Country shapes for the bloc highlight, from Natural Earth 1:50m (public domain).
// node scripts/countries-map.mjs <ne_50m_admin_0_countries.geojson>
import {readFileSync,writeFileSync} from 'node:fs'
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const round=p=>typeof p[0]==='number'?[Math.round(p[0]*100)/100,Math.round(p[1]*100)/100]:p.map(round)
const features=source.features.flatMap(f=>{
  const p=f.properties,code=[p.ISO_A2_EH,p.ISO_A2].find(c=>/^[A-Z]{2}$/.test(c))
  return code?[{type:'Feature',properties:{code:code.toLowerCase(),name:p.NAME_EN},geometry:{type:f.geometry.type,coordinates:round(f.geometry.coordinates)}}]:[]
})
writeFileSync(new URL('../public/maps/countries.geojson',import.meta.url),JSON.stringify({type:'FeatureCollection',features}))
