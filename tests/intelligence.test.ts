import {afterEach,expect,it,vi} from 'vitest'
import {fixture} from './fixture'
import {byId,simulation} from '../shared/catalog'
import {DAY,type NewsArticle} from '../shared/types'
import {sourceIndex} from '../worker/ingestion/sources'
import {makeCandidate} from '../worker/ingestion/extract'
import {applyExtraction,augment,validateOutlook,aiOutlook} from '../worker/intelligence/provider'
import {measure} from '../worker/intelligence/escalation'

afterEach(()=>vi.unstubAllGlobals())
const now=Date.parse('2026-12-28T15:00:00Z')
const c=byId.get('cuba')!
const entry={title:'Officials announce humanitarian aid convoy in Havana',url:'https://desk.example/aid',published:now,description:'Officials announced the delivery of humanitarian supplies.'}
const row=(title=entry.title)=>makeCandidate(c,sourceIndex.get('cbs')!,{...entry,title},now)
const event={event_type:'humanitarian',actor:'Cuba',unit_type:null,place:'Havana',coordinates:{lat:23.1,lng:-82.4,confidence:.85,precision_km:2},
  timestamp:'2026-12-28T14:46:00Z',source_urls:[entry.url],summary:'Officials announced a relief convoy.'}
const extract=(id:string,data:unknown=event)=>({reports:[{id,rhetoric:40,disputed:false,event:data}]})
const response=(payload:unknown)=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(payload)}]}]})
const articles:NewsArticle[]=['a','b','c'].map((id,i)=>({
  id,conflictId:'cuba',language:'en',url:'https://'+id+'.example/story',title:['Officials report aid deliveries','Negotiations resume','Mediators request a truce'][i],
  source:'Desk '+id,perspective:'Regional',published:now-i*60000,fetched:now,rhetoric:20
}))
const scenarios=['Humanitarian access','Talks','Temporary lull'].map((title,i)=>({title,reason:'Recent reports describe discussions.',probability:i+1,citations:[articles[i].id]}))

it('requires an exact source URL and a known place, actor and valid timestamp',async()=>{
  const r=await row()
  const original=structuredClone(r)
  expect(()=>applyExtraction([r],extract(r.article.id,{...event,source_urls:['https://other.example/']}))).toThrow('Unverified')
  expect(r).toEqual(original)
  expect(()=>applyExtraction([r],extract('invented'))).toThrow('Unrecognized')
  applyExtraction([r],extract(r.article.id))
  expect(r.event).toMatchObject({coordinates:[-82.4,23.1],actor:'Cuba',precisionKm:25,confidence:.82,status:'reported',source_urls:[entry.url]})
  expect(r.event?.timestamp).toBe(Date.parse(event.timestamp))
  for(const stamp of [null,'yesterday','2026-12-32T23:59:00Z','2026-12-28T15:30:00Z','2026-12-28T12:00:00','2026-12-27T14:00:00Z']){
    applyExtraction([r],extract(r.article.id,{...event,actor:'invented',timestamp:stamp,coordinates:{...event.coordinates,lat:50}}))
    expect(r.event).toMatchObject({actor:'Attribution pending',coordinates:null,confidence:null,timeBasis:'publication',timestamp:entry.published})
  }
  applyExtraction([r],extract(r.article.id,{...event,place:'Paris',coordinates:null}))
  expect(r.event?.coordinates).toBeNull()
})

it('does not turn conditional reporting into a verified action with a model response',async()=>{
  const r=await row('US does not rule out new strikes on Cuba')
  applyExtraction([r],extract(r.article.id,{...event,event_type:'airstrike'}))
  expect(r.event).toBeUndefined()
  expect(r.stance).toBe('context')
})
it('accepts only recent citations and distinct scenarios with weights adding to 100',()=>{
  const result=validateOutlook({scenarios},articles,'test-model',now)
  expect(result.scenarios.map(s=>s.probability)).toEqual([50,33,17])
  for(const invalid of [
    {...scenarios[0],citations:[]},{...scenarios[0],citations:['unavailable']},{...scenarios[0],title:scenarios[1].title},
    {...scenarios[0],probability:-5},{...scenarios[0],reason:'See https://unverified.example'}
  ])expect(()=>validateOutlook({scenarios:[invalid,...scenarios.slice(1)]},articles,'test-model',now)).toThrow()
  for(const stamp of [now-8*DAY,now+1]){
    expect(()=>validateOutlook({scenarios},[{...articles[0],published:stamp},...articles.slice(1)],'test',now)).toThrow('evidence')
  }
})
it('shares a strict daily budget between extraction and outlook calls and excludes simulated data',async()=>{
  const {env,row:read}=await fixture()
  const item=await row(),reading=measure(c,[],articles,now)
  const sender=vi.fn(async(url:string,init:RequestInit)=>{
    expect(url).toBe('https://api.openai.com/v1/responses')
    const body=JSON.parse(String(init.body))
    expect(body).toMatchObject({store:false,model:'test-model',text:{format:{type:'json_schema',strict:true}}})
    expect(body.input).not.toContain('excluded.example')
    return response(body.text.format.name==='conflict_reports'?extract(item.article.id):{scenarios})
  })
  vi.stubGlobal('fetch',sender)
  expect(await augment(env,[item])).toBe('')
  expect(await aiOutlook(env,c,reading,[],articles,now)).toBeNull()
  env.OPENAI_API_KEY='fixture'
  expect(await aiOutlook(env,simulation,reading,[],articles,now)).toBeNull()
  expect(await aiOutlook(env,c,reading,[],articles.slice(0,2),now)).toBeNull()
  for(const cap of ['0','2.1','-1','abc']){
    env.AI_DAILY_REQUEST_LIMIT=cap
    expect(await augment(env,[item])).toContain('disabled')
  }
  expect(sender).not.toHaveBeenCalled()
  env.AI_DAILY_REQUEST_LIMIT='2'
  expect(await augment(env,[item])).toBe('')
  const result=await aiOutlook(env,c,reading,[],[...articles,{...articles[0],simulated:true,title:'excluded.example'}],now)
  expect(result?.model).toBe('test-model')
  expect(await augment(env,[item])).toContain('limit reached')
  expect(sender).toHaveBeenCalledTimes(2)
  expect(read("SELECT value FROM system_meta WHERE key LIKE 'inference-%'").value).toBe('2')
})
it('retains the rule-based result when the provider fails, refuses or returns invalid data',async()=>{
  const {env}=await fixture()
  env.OPENAI_API_KEY='fixture'
  for(const result of [new Response(null,{status:503}),Response.json({status:'incomplete'}),response(extract('wrong'))]){
    vi.stubGlobal('fetch',async()=>result)
    const r=await row(),before=structuredClone(r)
    expect(await augment(env,[r])).toContain('rule fallback')
    expect(r).toEqual(before)
  }
})


it('blocks a model-generated strike from a later reaction story',async()=>{
  const r=await makeCandidate(c,sourceIndex.get('cbs')!,{...entry,title:'Cubanos critican al régimen tras el bombardeo de La Habana',published:now+DAY},now+DAY)
  applyExtraction([r],extract(r.article.id,{...event,event_type:'airstrike',unit_type:'strike'}))
  expect(r.event).toBeUndefined()
  expect(r.stance).toBe('context')
})
