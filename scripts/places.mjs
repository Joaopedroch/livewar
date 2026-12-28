import {readFile, writeFile} from 'node:fs/promises'
const {features}=JSON.parse(await readFile('public/maps/places.geojson','utf8'))
const aliases={'UA:Lvov':'Lviv','UA:Zaporizhzhya':'Zaporizhzhia','UA:Kryvyy Rih':'Kryvyi Rih','UA:Mykolayiv':'Mykolaiv','UA:Khmelnytskyy':'Khmelnytskyi','UA:Makiyivka':'Makiivka','UA:Vinnytsya':'Vinnytsia','UA:Uzhgorod':'Uzhhorod','UA:Berdyansk':'Berdiansk','UA:Kamyanets-Podilskyy':'Kamianets-Podilskyi','UA:Izmayil':'Izmail','UA:Kupyansk':'Kupiansk','UA:Illichivsk':'Chornomorsk','UA:Chernobyl':'Chornobyl','UA:Odessa':'Odesa','UA:Kirovohrad':'Kropyvnytskyi','UA:Dnipropetrovsk':'Dnipro','UA:Zaporozhye':'Zaporizhzhia','UA:Kharkov':'Kharkiv','UA:Lugansk':'Luhansk','YE:Sanaa':'Sanaa'}
for(const {properties:p} of features)p.name=aliases[p.country+':'+p.name]||p.name
await writeFile('public/maps/places.geojson',JSON.stringify({type:'FeatureCollection',features}))
const cities=[], places=[]
const seen=new Set()
for(const {properties:{name,country,pop,capital},geometry:{coordinates:[x,y]}} of features){
  if(!name||!country)continue
  const label=aliases[country+':'+name]||name
  const row=[country,label,Math.round(x*100)/100,Math.round(y*100)/100]
  places.push(row)
  if((capital||pop>=500000)&&!seen.has(country+':'+label)){
    cities.push(row);seen.add(country+':'+label)
  }
}
const sort=(a,b)=>a[1].localeCompare(b[1],'en')
await writeFile('data/conflicts/cities.json',JSON.stringify(cities.sort(sort)))
await writeFile('data/conflicts/places.json',JSON.stringify(places.sort(sort)))
console.log(cities.length+' major cities, '+places.length+' geocoding entries')

