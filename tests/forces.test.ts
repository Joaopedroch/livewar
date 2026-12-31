import {it,expect} from 'vitest'
import {ranking,band,usualYear,parseForces,pickCountry,forcesQuery,type ForceFact} from '../shared/forces'
import {parseWorldBank,parseWarheads} from '../worker/countries/parse'
import {refreshCountries} from '../worker/countries/refresh'
import worker from '../worker/index'
import {pageInfo,paths} from '../shared/routes'
import {fixture} from './fixture'

const fact=(code:string,value:number,field:ForceFact['field']='military_usd',year=2025):ForceFact=>({code,field,value,year,checked:1})
const warheads=`entity,code,year,number_of_warheads
China,CHN,2025,600
China,CHN,2026,620
France,FRA,2026,290
Israel,ISR,2026,90
South Africa,ZAF,2026,0
United States,USA,2026,3700
Russia,RUS,2026,4400
World,OWID_WRL,2026,12187
`

it('ranks each measure on its own and lets ties share a rank',()=>{
  const facts=[fact('us',900),fact('cn',300),fact('ru',300),fact('in',90),fact('de',90,'personnel'),fact('fr',0)]
  expect(ranking(facts,'spending').map(r=>[r.code,r.rank])).toEqual([['us',1],['cn',2],['ru',2],['in',4]])
  expect(ranking(facts,'personnel').map(r=>r.code)).toEqual(['de'])
  expect(ranking(facts,'warheads')).toEqual([])
})
it('shades the globe in bands and names the usual year',()=>{
  expect([band('spending',900e9),band('spending',60e9),band('spending',25e9),band('spending',1e9)]).toEqual([0,1,2,3])
  expect(band('warheads',90)).toBe(3)
  expect(usualYear(ranking([fact('us',3),fact('cn',2),fact('ye',1,'military_usd',2019)],'spending'))).toBe(2025)
})
it('reads the measure and up to two countries from the address',()=>{
  expect(parseForces('?measure=warheads&compare=CN,in,us')).toEqual({measure:'warheads',compare:['cn','in']})
  expect(parseForces('?measure=tanks&compare=zz,cn,cn')).toEqual({measure:'spending',compare:['cn']})
  expect(pickCountry(['cn','in'],'us')).toEqual(['in','us'])
  expect(pickCountry(['cn','in'],'cn')).toEqual(['in'])
  expect(forcesQuery('spending',[])).toBe('')
  expect(forcesQuery('personnel',['cn','in'])).toBe('measure=personnel&compare=cn,in')
})
it('reads every country from the World Bank and leaves out regions and income groups',()=>{
  const body=[{page:1},[
    {country:{id:'ZH',value:'Africa Eastern and Southern'},date:'2025',value:13e9},
    {country:{id:'EU',value:'European Union'},date:'2025',value:380e9},
    {country:{id:'DE',value:'Germany'},date:'2025',value:88e9},
    {country:{id:'UA',value:'Ukraine'},date:'2025',value:64e9}
  ]]
  expect(parseWorldBank('military_usd',body).map(f=>f.code)).toEqual(['de','ua'])
})
it('takes the latest warhead count of each nuclear state from Our World in Data',()=>{
  expect(parseWarheads(warheads)).toEqual([
    {code:'cn',field:'warheads',value:620,year:2026},{code:'fr',field:'warheads',value:290,year:2026},
    {code:'il',field:'warheads',value:90,year:2026},{code:'us',field:'warheads',value:3700,year:2026},
    {code:'ru',field:'warheads',value:4400,year:2026}
  ])
  expect(parseWarheads('entity,code,year,other\nChina,CHN,2026,1')).toEqual([])
})
it('collects the rankings with the country card and serves them with their check date',async()=>{
  const {env}=await fixture()
  await refreshCountries(env,1000,async url=>{
    if(url.includes('ourworldindata.org'))return new Response(warheads)
    if(url.includes('MS.MIL.XPND.CD'))return Response.json([{page:1},[{country:{id:'DE'},date:'2025',value:88e9},{country:{id:'1W'},date:'2025',value:2e12}]])
    if(url.includes('MS.MIL.TOTL.P1'))return Response.json([{page:1},[{country:{id:'DE'},date:'2020',value:180000}]])
    return Response.json([{page:1},[]])
  })
  const res=await worker.fetch(new Request('https://livewar.org/api/forces'),env,{} as ExecutionContext)
  const {forces}=await res.json() as {forces:ForceFact[]}
  expect(forces.filter(f=>f.field==='military_usd')).toEqual([{code:'de',field:'military_usd',value:88e9,year:2025,checked:1000}])
  expect(forces.filter(f=>f.field==='warheads').length).toBe(5)
  expect(res.headers.get('cache-control')).toContain('max-age')
})
it('does not cache incomplete rankings during the first refresh',async()=>{
  const {env}=await fixture()
  await refreshCountries(env,1000,async url=>url.includes('ourworldindata.org')?new Response(warheads):Response.json([{page:1},[]]))
  const res=await worker.fetch(new Request('https://livewar.org/api/forces'),env,{} as ExecutionContext)
  expect(res.headers.get('cache-control')).toBe('no-store')
})
it('gives the forces page its own address',()=>{
  expect(paths).toContain('/forces')
  expect(pageInfo('/forces').title).toContain('Military')
})
