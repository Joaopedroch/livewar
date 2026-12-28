import {it,expect,vi,afterEach} from 'vitest'
import {fixture} from './fixture'
import {api} from '../worker/api/state'
import {pollSource} from '../worker/scheduler'
import {byId} from '../shared/catalog'
import type {LiveState,NewsArticle} from '../shared/types'
import {maxChanges,feedSize,changeURL,type ChangeSet,type ChangeKeys} from '../shared/updates'
import {queueNotice,mergeChanges} from '../src/app/changes'
import {makeCandidate} from '../worker/ingestion/extract'
import {storeCandidates} from '../worker/ingestion/record'
import type {Source} from '../worker/ingestion/sources'

const now=Date.parse('2026-12-28T15:00:00Z')
const a='a'.repeat(40),b='b'.repeat(40)
const keys={articleIds:[a],eventIds:['one']}
const change={kind:'data' as const,checked:now,ids:['ukraine'],...keys}
const article=(id:string,published=now):NewsArticle=>({id,conflictId:'ukraine',title:'Desk coverage',source:'Desk',url:'https://example.org/'+id,perspective:'Regional',published,fetched:now,rhetoric:5,language:'en'})
const base:LiveState={seq:now-10,articles:[article(a),article(b)],events:[]}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()})

it('coalesces related changes and refreshes the world state only after a poll completes',()=>{
  const empty={state:false}
  expect(queueNotice(empty,change,'cuba')).toEqual(empty)
  expect(queueNotice(empty,change)).toEqual(empty)
  const pending=queueNotice(empty,change,'ukraine')
  expect(pending).toEqual({state:false,feed:{id:'ukraine',keys}})
  const next=queueNotice(pending,{...change,articleIds:[a,b],eventIds:['two']},'ukraine')
  expect(next.feed?.keys).toEqual({articleIds:[a,b],eventIds:['one','two']})
  const done=queueNotice(next,{kind:'data',ids:['ukraine'],checked:now},'ukraine')
  expect(done).toEqual({state:true,feed:{id:'ukraine'}})
  expect(queueNotice(done,change,'ukraine')).toEqual(done)
  expect(queueNotice(pending,{...change,articleIds:undefined},'ukraine').feed).toEqual({id:'ukraine'})
  const many=Array.from({length:maxChanges},(_,i)=>i.toString(16).padStart(40,'0'))
  expect(queueNotice(pending,{...change,articleIds:many},'ukraine').feed).toEqual({id:'ukraine'})
  expect(queueNotice(pending,{...change,ids:['cuba'],eventIds:['three'],articleIds:[b]},'cuba').feed).toEqual({id:'cuba',keys:{articleIds:[b],eventIds:['three']}})
})
it('applies edits by ID and keeps the original attribution, timestamp and cited history',()=>{
  const amended={...article(a,now-2000),revision:2,observedUpdate:now+1000,title:'Corrected coverage'}
  const patch={seq:now+2000,articles:[amended],events:[]}
  const merged=mergeChanges('ukraine',base,keys,patch)
  expect(merged.articles).toEqual([amended,base.articles[1]])
  expect(merged.updated).toBe(now+1000)
  expect(merged.lastCheck).toBe(now)
  expect(mergeChanges('ukraine',merged,keys,{...patch,articles:[],seq:now})).toBe(merged)
  expect(mergeChanges('ukraine',merged,keys,{...patch,articles:[],seq:now+3000}).articles).toEqual([base.articles[1]])
  expect(()=>mergeChanges('cuba',base,keys,patch)).toThrow('Mismatched')
  expect(()=>mergeChanges('ukraine',base,{articleIds:[b],eventIds:[]},patch)).toThrow('Mismatched')
  const history=Array.from({length:feedSize+3},(_,i)=>article('archive-'+i,now-3000-i))
  const outlook={asOf:now,model:'Weights',horizon:72,simulated:false,scenarios:[{title:'Talks',probability:100,reason:'Sources',citations:[history.at(-1)!.id]}]}
  const window=mergeChanges('ukraine',{...base,articles:history,outlook},keys,patch)
  expect(window.articles).toHaveLength(feedSize+1)
  expect(window.articles.at(-1)?.id).toBe(history.at(-1)?.id)
})

it('reconstructs the full feed after a real correction, including removal of an unsupported event',async()=>{
  vi.useFakeTimers({toFake:['Date']})
  vi.setSystemTime(now)
  const f=await fixture(),conflict=byId.get('ukraine')!
  const source:Source={id:'desk',group:'desk',name:'Desk',url:'https://desk.example/feed',role:'press',scope:['ukraine'],kind:'rss',language:'en',perspective:'International'}
  const save=async(title:string,url='https://desk.example/latest')=>{
    const row=await makeCandidate(conflict,source,{title,description:'',url,published:now-60000},Date.now())
    const {articleIds,ids}=await storeCandidates(f.env,source,[row],Date.now())
    return {articleIds,eventIds:ids}
  }
  const full=async()=>await (await api.request('/conflicts/ukraine',{},f.env)).json() as LiveState
  const get=async(k:ChangeKeys,id='ukraine')=>await (await api.request(changeURL(id,k),{},f.env)).json() as ChangeSet
  await save('Officials discuss cultural heritage in Kyiv','https://desk.example/first')
  const original=await full()
  vi.setSystemTime(now+3000)
  const fresh=await save('Airstrike in Kyiv')
  const first=await get(fresh)
  expect(first.articles).toHaveLength(1)
  expect(first.articles[0].claimIds).toEqual(fresh.eventIds)
  expect(first.events).toHaveLength(1)
  expect(first.events[0].id).toBe(fresh.eventIds[0])
  expect(first.articles[0]).not.toHaveProperty('raw_key')
  expect(first.articles[0]).not.toHaveProperty('fingerprint')
  expect(await get(fresh,'cuba')).toMatchObject({events:[],articles:[]})
  const updated=mergeChanges('ukraine',original,fresh,first)
  expect(updated.articles).toEqual((await full()).articles)
  expect(updated.events).toEqual((await full()).events)
  vi.setSystemTime(now+9000)
  const revised=await save('Correction to earlier coverage of Kyiv')
  expect(revised).toEqual(fresh)
  const correction=await get(revised)
  const removed=mergeChanges('ukraine',updated,revised,correction)
  expect(correction.events).toEqual([])
  expect(removed.events).toEqual([])
  expect(removed.articles[0].title).toContain('Correction')
  expect(removed.articles).toEqual((await full()).articles)
  expect(removed.events).toEqual((await full()).events)
})
it('limits public update requests to valid feed IDs and bounded lists',async()=>{
  const f=await fixture()
  for(const url of ['?articles=bad','?events=one','?articles='+a+'&events=??','?articles='+Array(maxChanges+1).fill(a).join(','),'?articles='+a+'&events='+Array(maxChanges+1).fill('one').join(',')]){
    expect((await api.request('/conflicts/cuba/updates'+url,{},f.env)).status).toBe(400)
  }
  for(const id of ['unknown','strait','venezuela']){
    expect((await api.request(changeURL(id,keys),{},f.env)).status).toBe(404)
  }
})

it('announces a bounded change after an RSS write, and sends nothing for a repeat',async()=>{
  vi.useFakeTimers({toFake:['Date']})
  vi.setSystemTime(now)
  const f=await fixture()
  f.env.LIVE_FEEDS='true'
  const title='Airlines cancel Cuba flights after US strikes on Havana'
  const xml='<rss><channel><item><title>'+title+'</title><link>https://desk.example/transport</link><pubDate>Mon, 28 Dec 2026 14:59:00 GMT</pubDate></item></channel></rss>'
  vi.stubGlobal('fetch',async()=>new Response(xml))
  for(const time of [now,now+60000]){
    vi.setSystemTime(time)
    f.db.prepare('INSERT INTO ingest_runs(tick,scheduled,expected) VALUES(?,?,1)').run(time,time)
    await pollSource(f.env,'cbs',time)
  }
  expect(f.signals,JSON.stringify(f.row("SELECT status,note,counts FROM sources WHERE id='cbs'"))).toHaveLength(1)
  const notice=f.signals[0] as ChangeKeys
  expect(notice).toMatchObject({kind:'data',checked:now,ids:['cuba']})
  expect(notice.articleIds).toHaveLength(1)
  expect(JSON.stringify(notice)).not.toContain(title)
  const response=await api.request(changeURL('cuba',notice),{},f.env)
  expect(response.status).toBe(200)
  const body=await response.json() as ChangeSet
  expect(body.articles[0].title).toBe(title)
})
