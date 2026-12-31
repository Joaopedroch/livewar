import {it,expect} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {CountryFacts} from '../src/components/Countries'
import {dateOf} from '../shared/time'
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
  const facts=parseWikidata(wikidata,Date.now())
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
  // The earlier country-only job must not delay the first worldwide refresh.
  await env.DB.prepare("INSERT INTO system_meta(key,value) VALUES('countries_refresh',?)").bind(String(86400000*10)).run()
  env.LIVE_FEEDS='true'
  await scheduleCountries(env,86400000*10)
  await scheduleCountries(env,86400000*10+3600000)
  await scheduleCountries(env,86400000*11)
  expect(jobs).toEqual([{kind:'countries'},{kind:'countries'}])
})

const holder=(code:string,name:string,extra:Record<string,{value:string}>={})=>({code:term(code),c:term('http://www.wikidata.org/entity/Q1'),headLabel:term(name),since:term('2019-01-01T00:00:00Z'),...extra})
const heads=(...bindings:object[])=>parseWikidata({results:{bindings}},Date.parse('2026-12-29')).filter(f=>f.field==='head')

it('names a head of state only when the name resolves and the term is current',()=>{
  const gone=(code:string)=>({code,field:'head'})
  expect(heads(holder('CU','Q1932603'))).toEqual([gone('cu')])
  expect(heads(holder('MX','Former',{until:term('2024-10-01T00:00:00Z')}))).toEqual([gone('mx')])
  expect(heads(holder('MM','Late',{died:term('2025-08-07T00:00:00Z')}))).toEqual([gone('mm')])
  expect(heads(holder('UA','Future',{since:term('2030-01-01T00:00:00Z')}))).toEqual([gone('ua')])
  expect(heads(holder('UA','Former',{until:term('2019-05-20T00:00:00Z')}),holder('UA','Current',{until:term('2029-05-20T00:00:00Z')})))
    .toMatchObject([{value:'Current'}])
})
it('withdraws a governing council when it dissolves even if the term has no end date',async()=>{
  const {env}=await fixture()
  const at=Date.parse('2026-02-07T00:00:00Z')
  const council=holder('HT','Transitional Presidential Council',{
    since:term('2024-04-25T00:00:00Z'),dissolved:term(new Date(at).toISOString())
  })
  const load=async(url:string)=>{
    if(!url.includes('wikidata.org'))return sources(url)
    const query=new URL(url).searchParams.get('query')??''
    const included=query.split('WHERE')[0].includes('?dissolved')&&query.includes('wdt:P576 ?dissolved')
    return Response.json({results:{bindings:[included?council:{...council,dissolved:undefined}]}})
  }
  const read=async()=>{
    const res=await worker.fetch(new Request('https://livewar.org/api/countries?codes=ht'),env,{} as ExecutionContext)
    const body=await res.json() as {countries:{facts:Record<string,unknown>}[]}
    return body.countries[0].facts.head
  }
  await refreshCountries(env,at-1,load)
  expect(await read()).toMatchObject({value:'Transitional Presidential Council'})
  await refreshCountries(env,at,load)
  expect(await read()).toBeUndefined()
})
it('drops a stored head of state that can no longer be verified',async()=>{
  const {env}=await fixture()
  await refreshCountries(env,1000,async url=>sources(url))
  await refreshCountries(env,2000,async url=>url.includes('wikidata.org')
    ?Response.json({results:{bindings:[holder('UA','Q999')]}}):sources(url))
  const res=await worker.fetch(new Request('https://livewar.org/api/countries?codes=ua'),env,{} as ExecutionContext)
  const {countries:rows}=await res.json() as {countries:{facts:Record<string,unknown>}[]}
  expect(rows[0].facts.head).toBeUndefined()
})
it('names the event behind the established date',()=>{
  const row={code:term('US'),c:term('http://www.wikidata.org/entity/Q30'),inception:term('1784-05-12T00:00:00Z'),subjectLabel:term('Treaty of Paris (1783)'),causeLabel:term('independence recognized')}
  expect(parseWikidata({results:{bindings:[row]}},Date.parse('2026-12-29')).find(f=>f.field==='established'))
    .toMatchObject({value:'1784-05-12',event:'Treaty of Paris (1783)'})
})

const day=86400000
const render=(facts:object)=>renderToStaticMarkup(createElement(CountryFacts,{code:'sy',facts:facts as never}))
it('dates and cites each military spending value on its own',()=>{
  const html=render({military_gdp:{value:4.1,year:2010,checked:day},military_usd:{value:2.5e9,year:2011,checked:day}})
  expect(html).toMatch(/4\.1% of GDP.*?Data for 2010.*?MS\.MIL\.XPND\.GD\.ZS.*?US\$ 2\.5B.*?Data for 2011.*?MS\.MIL\.XPND\.CD/)
})
it('shows when each source was checked and cites the capital',()=>{
  const old=Date.parse('2026-12-24'),fresh=Date.parse('2026-12-29')
  const html=render({capital:{value:'Damascus',url:'https://www.wikidata.org/wiki/Q858',checked:old},population:{value:2e7,year:2025,checked:fresh}})
  expect(html).toContain('Damascus')
  expect(html).toContain('https://www.wikidata.org/wiki/Q858')
  expect(html).toContain('Checked '+dateOf(old))
  expect(html).toContain('Checked '+dateOf(fresh))
})
it('retries the same day when queuing the refresh fails',async()=>{
  const {env,jobs}=await fixture()
  env.LIVE_FEEDS='true'
  const send=env.POLL.send
  env.POLL.send=(async()=>{throw new Error('queue down')}) as typeof send
  await expect(scheduleCountries(env,day*10)).rejects.toThrow('queue down')
  env.POLL.send=send
  await scheduleCountries(env,day*10+60000)
  await scheduleCountries(env,day*10+120000)
  expect(jobs).toEqual([{kind:'countries'}])
})

it('lists the blocs a country belongs to, each with its source and the date checked',()=>{
  const card=(code:string)=>renderToStaticMarkup(createElement(CountryFacts,{code,facts:{}}))
  expect(card('ua')).toContain('In none of the listed blocs')
  expect(card('us')).toMatch(/<a [^>]*nato\.int[^>]*>NATO/)
  expect(card('us')).toContain('Membership checked '+dateOf(Date.parse('2026-12-29')))
  expect(card('us')).not.toContain('has not taken part')
  expect(card('cu')).toContain('has not taken part since 1962')
  expect(card('sd')).toContain('Includes suspended members')
})
