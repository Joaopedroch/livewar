import {it,expect} from 'vitest'
import {monitored} from '../shared/catalog'
import {countries,taxdaqUrl} from '../shared/countries'
import {parseWorldBank,parseUnhcr,parseWikidata} from '../worker/countries/parse'
import {refreshCountries,scheduleCountries} from '../worker/countries/refresh'
import worker from '../worker/index'
import {fixture} from './fixture'

const bank=(iso:string,date:string,value:number|null)=>[{page:1},[{country:{id:iso},date,value}]]
const unhcr={items:[
  {year:2024,coo_iso:'UKR',refugees:5120036,idps:3665000},
  {year:2025,coo_iso:'UKR',refugees:5224131,idps:3712000},
  {year:2025,coo_iso:'PSE',refugees:48323,idps:'0'}
]}
const term=(value:string)=>({value})
const wikidata={results:{bindings:[
  {code:term('UA'),c:term('http://www.wikidata.org/entity/Q212'),capitalLabel:term('Kyiv'),inception:term('1991-08-24T00:00:00Z'),headLabel:term('Volodymyr Zelenskyy'),since:term('2019-05-20T00:00:00Z')},
  {code:term('RU'),c:term('http://www.wikidata.org/entity/Q159'),capitalLabel:term('Moscow'),inception:term('1263-01-01T00:00:00Z'),headLabel:term('Vladimir Putin')},
  {code:term('RU'),c:term('http://www.wikidata.org/entity/Q159'),capitalLabel:term('Moscow'),inception:term('1263-01-01T00:00:00Z'),headLabel:term('Vladimir Putin')}
]}}
function sources(url:string){
  if(url.includes('api.unhcr.org'))return Response.json(unhcr)
  if(url.includes('wikidata.org'))return Response.json(wikidata)
  if(url.includes('SP.POP.TOTL'))return Response.json(bank('UA','2025',38980376))
  return Response.json([{page:1},[]])
}

it('knows every country of a monitored conflict and links only real TaxDAQ pages',()=>{
  for(const code of monitored.flatMap(c=>c.flags))expect(countries[code],code).toBeDefined()
  expect(taxdaqUrl('ps')).toBe('https://taxdaq.org/countries/palestinian-territories')
  expect(taxdaqUrl('ye')).toBeUndefined()
})
it('reads public source formats and drops empty or zero values',()=>{
  expect(parseWorldBank('population',bank('UA','2025',38980376))).toEqual([{code:'ua',field:'population',value:38980376,year:2025}])
  expect(parseWorldBank('personnel',bank('PS','2020',0))).toEqual([])
  expect(parseWorldBank('personnel',bank('PS','2020',null))).toEqual([])
  expect(parseUnhcr(unhcr)).toEqual([
    {code:'ua',field:'refugees',value:5224131,year:2025},{code:'ua',field:'idps',value:3712000,year:2025},
    {code:'ps',field:'refugees',value:48323,year:2025}
  ])
  const facts=parseWikidata(wikidata)
  expect(facts.find(f=>f.code==='ua'&&f.field==='head')).toEqual({code:'ua',field:'head',value:'Volodymyr Zelenskyy',year:2019,url:'https://www.wikidata.org/wiki/Q212'})
  // A first-of-January inception is Wikidata shorthand for a bare year.
  expect(facts.find(f=>f.code==='ru'&&f.field==='established')?.value).toBe('1263')
  expect(facts.find(f=>f.code==='ua'&&f.field==='established')?.value).toBe('1991-08-24')
  expect(facts.filter(f=>f.code==='ru'&&f.field==='head').map(f=>f.value)).toEqual(['Vladimir Putin'])
})
it('keeps the last value when a source fails and serves it with its check date',async()=>{
  const {env}=await fixture()
  await refreshCountries(env,1000,async url=>sources(url))
  await refreshCountries(env,2000,async url=>url.includes('unhcr')?new Response(null,{status:503}):sources(url))
  const res=await worker.fetch(new Request('https://livewar.org/api/countries?codes=ua,zz'),env,{} as ExecutionContext)
  const {countries:rows}=await res.json() as {countries:{code:string;facts:Record<string,{value:number|string;checked:number}>}[]}
  expect(rows.map(r=>r.code)).toEqual(['ua'])
  expect(rows[0].facts.refugees).toMatchObject({value:5224131,checked:1000})
  expect(rows[0].facts.population).toMatchObject({value:38980376,checked:2000})
})
it('fails the job only when no source answers',async()=>{
  const {env}=await fixture()
  await expect(refreshCountries(env,1000,async()=>new Response(null,{status:503}))).rejects.toThrow('Country sources unavailable')
})
it('queues one refresh a day, only with live feeds',async()=>{
  const {env,jobs}=await fixture()
  await scheduleCountries(env,86400000*10)
  expect(jobs).toEqual([])
  env.LIVE_FEEDS='true'
  await scheduleCountries(env,86400000*10)
  await scheduleCountries(env,86400000*10+3600000)
  await scheduleCountries(env,86400000*11)
  expect(jobs).toEqual([{kind:'countries'},{kind:'countries'}])
})
