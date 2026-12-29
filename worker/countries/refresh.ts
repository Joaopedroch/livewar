import {countries,indicators,type CountryField,type Indicator} from '../../shared/countries'
import {DAY} from '../../shared/types'
import {type Env,batch,stmt,textBody} from '../env'
import {type Reading,parseWorldBank,parseUnhcr,parseWikidata} from './parse'
type Get=(url:string)=>Promise<Response>
const get:Get=url=>fetch(url,{headers:{Accept:'application/json','User-Agent':'LiveWar/0.1 (https://livewar.org)'},signal:AbortSignal.timeout(45000)})
const codes=Object.keys(countries)
// Many names on Wikidata exist only under the multilingual "mul" label.
const query=`SELECT ?code ?c ?capitalLabel ?inception ?subjectLabel ?contextLabel ?causeLabel ?headLabel ?since ?until ?died ?dissolved WHERE {
  VALUES ?code {${codes.map(c=>'"'+c.toUpperCase()+'"').join(' ')}}
  ?c wdt:P297 ?code .
  OPTIONAL{?c wdt:P36 ?capital}
  OPTIONAL{?c p:P571 ?i . ?i ps:P571 ?inception; a wikibase:BestRank .
    OPTIONAL{?i pq:P805 ?subject} OPTIONAL{?i pq:P4649 ?context} OPTIONAL{?i pq:P1478 ?cause}}
  OPTIONAL{?c p:P35 ?s . ?s ps:P35 ?head; a wikibase:BestRank .
    OPTIONAL{?s pq:P580 ?since} OPTIONAL{?s pq:P582 ?until} OPTIONAL{?head wdt:P570 ?died}
    OPTIONAL{?head wdt:P576 ?dissolved}}
  SERVICE wikibase:label{bd:serviceParam wikibase:language "en,mul".}
}`
function requests(now:number){
  const year=new Date(now).getUTCFullYear()
  const bank=(field:Indicator)=>({
    url:'https://api.worldbank.org/v2/country/'+codes.join(';').toUpperCase()+'/indicator/'+indicators[field]+'?format=json&mrnev=1&per_page=400',
    parse:(body:unknown)=>parseWorldBank(field,body)
  })
  return [
    ...(Object.keys(indicators) as Indicator[]).map(bank),
    {url:'https://api.unhcr.org/population/v1/population/?limit=400&cf_type=ISO&yearFrom='+(year-2)+'&yearTo='+year+'&coo='+codes.map(c=>countries[c].iso3).join(','),parse:parseUnhcr},
    {url:'https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),parse:(body:unknown)=>parseWikidata(body,now)}
  ]
}
// Only successful answers are written, so a failing source leaves its last values.
export async function refreshCountries(env:Env,now:number,request:Get=get){
  const results=await Promise.all(requests(now).map(async({url,parse}):Promise<Reading[]>=>{
    try{
      const res=await request(url)
      if(!res.ok)throw new Error('HTTP '+res.status)
      return parse(JSON.parse(await textBody(res,2_000_000)))
    }catch(error){
      console.warn('Country source unavailable',new URL(url).hostname,error instanceof Error?error.name:'')
      return []
    }
  }))
  const facts=results.flat()
  if(!facts.length)throw new Error('Country sources unavailable')
  await batch(env,facts.map(({code,field,...data})=>data.value===undefined
    ?stmt(env,'DELETE FROM country_facts WHERE code=? AND field=?',code,field)
    :stmt(env,`INSERT INTO country_facts(code,field,data,checked) VALUES(?,?,?,?)
    ON CONFLICT(code,field) DO UPDATE SET data=excluded.data,checked=excluded.checked`,code,field,JSON.stringify(data),now)))
}
export async function scheduleCountries(env:Env,now:number){
  if(env.LIVE_FEEDS!=='true')return
  const due=await stmt(env,`INSERT INTO system_meta(key,value) VALUES('countries_refresh',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(value AS INTEGER)<=? RETURNING key`,String(now),now-DAY).first()
  if(!due)return
  try{await env.POLL.send({kind:'countries'})}
  catch(error){
    // Give the day's claim back, so the next cycle tries again.
    await stmt(env,"DELETE FROM system_meta WHERE key='countries_refresh' AND value=?",String(now)).run()
    throw error
  }
}
export async function readCountries(env:Env,wanted:string[]){
  const list=wanted.filter(code=>countries[code])
  if(!list.length)return []
  const read=await stmt(env,'SELECT code,field,data,checked FROM country_facts WHERE code IN ('+list.map(()=>'?').join(',')+')',...list)
    .all<{code:string;field:CountryField;data:string;checked:number}>()
  return list.map(code=>({code,name:countries[code].name,facts:Object.fromEntries(read.results.filter(r=>r.code===code).map(r=>[r.field,{...JSON.parse(r.data),checked:r.checked}]))}))
}
