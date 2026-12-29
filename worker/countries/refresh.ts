import {countries,indicators,type CountryField,type Indicator} from '../../shared/countries'
import {DAY} from '../../shared/types'
import {type Env,batch,stmt,textBody} from '../env'
import {type Fact,parseWorldBank,parseUnhcr,parseWikidata} from './parse'
type Get=(url:string)=>Promise<Response>
const get:Get=url=>fetch(url,{headers:{Accept:'application/json','User-Agent':'LiveWar/0.1 (https://livewar.org)'},signal:AbortSignal.timeout(45000)})
const codes=Object.keys(countries)
const query=`SELECT ?code ?c ?capitalLabel ?inception ?headLabel ?since WHERE {
  VALUES ?code {${codes.map(c=>'"'+c.toUpperCase()+'"').join(' ')}}
  ?c wdt:P297 ?code .
  OPTIONAL{?c wdt:P36 ?capital} OPTIONAL{?c wdt:P571 ?inception}
  OPTIONAL{?c p:P35 ?s . ?s ps:P35 ?head . ?s a wikibase:BestRank . OPTIONAL{?s pq:P580 ?since}}
  SERVICE wikibase:label{bd:serviceParam wikibase:language "en".}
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
    {url:'https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),parse:parseWikidata}
  ]
}
// Only successful answers are written, so a failing source leaves its last values.
export async function refreshCountries(env:Env,now:number,request:Get=get){
  const results=await Promise.all(requests(now).map(async({url,parse}):Promise<Fact[]>=>{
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
  await batch(env,facts.map(({code,field,...data})=>stmt(env,`INSERT INTO country_facts(code,field,data,checked) VALUES(?,?,?,?)
    ON CONFLICT(code,field) DO UPDATE SET data=excluded.data,checked=excluded.checked`,code,field,JSON.stringify(data),now)))
}
export async function scheduleCountries(env:Env,now:number){
  if(env.LIVE_FEEDS!=='true')return
  const due=await stmt(env,`INSERT INTO system_meta(key,value) VALUES('countries_refresh',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(value AS INTEGER)<=? RETURNING key`,String(now),now-DAY).first()
  if(due)await env.POLL.send({kind:'countries'})
}
export async function readCountries(env:Env,wanted:string[]){
  const list=wanted.filter(code=>countries[code])
  if(!list.length)return []
  const read=await stmt(env,'SELECT code,field,data,checked FROM country_facts WHERE code IN ('+list.map(()=>'?').join(',')+')',...list)
    .all<{code:string;field:CountryField;data:string;checked:number}>()
  return list.map(code=>({code,name:countries[code].name,facts:Object.fromEntries(read.results.filter(r=>r.code===code).map(r=>[r.field,{...JSON.parse(r.data),checked:r.checked}]))}))
}
