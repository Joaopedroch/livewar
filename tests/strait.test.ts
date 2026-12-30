import {afterEach,expect,it,vi} from 'vitest'
import inside from '@turf/boolean-point-in-polygon'
import {simulation} from '../shared/catalog'
import {DAY,PERIOD,type LiveState,type WarEvent} from '../shared/types'
import {decodeMaps,type ControlPack} from '../shared/territory'
import maps from '../public/territory/strait.json'
import {atDay,ceasefire,phaseAt,phases,start} from '../data/simulated/campaign'
import {simUnits} from '../data/simulated/movements'
import {generateTraining,simTick,watchBrief} from '../data/simulated/strait'
import {mapEvents,sampleJet,samplePath,snapshotAt} from '../src/simulation/engine'
import {campaignClock,overviewDuration,overviewNext} from '../src/simulation/playback'
import {measure} from '../worker/intelligence/escalation'
import {weightedOutlook} from '../worker/intelligence/predictions'
import {api} from '../worker/api/state'
import {eventStatement,writeSimulation} from '../worker/storage'
import {fixture} from './fixture'

const frames=decodeMaps(simulation,maps as ControlPack)
const now=atDay(19.5)
const {records,articles}=generateTraining(now)
afterEach(()=>vi.useRealTimers())

it('aligns the story and all 13 control changes down to the seek boundary',()=>{
  expect(phases).toHaveLength(13)
  expect(frames.map(f=>[f.timestamp,f.label])).toEqual(phases.map(p=>[p.at,p.label]))
  for(const stage of phases){
    expect(phaseAt(stage.at)).toBe(stage)
    expect(snapshotAt(frames,stage.at)?.label).toBe(stage.label)
    expect(records.some(e=>e.timestamp===stage.at)).toBe(true)
    if(stage.at>start)expect(phaseAt(stage.at-1)).not.toBe(stage)
  }
})

it('plays the opening fighter pass once in nine seconds without accelerating as the truce ages',()=>{
  const jet=simUnits(start,true).find(e=>e.id==='patrol')!
  expect(jet.path[0]).not.toEqual(jet.path.at(-1))
  for(const end of [now,now+365*DAY]){
    const advance=(t:number,d:number)=>overviewNext(simulation,start,end,t,d)
    expect(advance(start,9000)).toBe(jet.end)
    expect(advance(start,54000)).toBe(ceasefire)
    const clock=campaignClock(end)
    expect(clock.elapsed(ceasefire)).toBe(54000)
    for(const point of [...records.map(e=>e.timestamp),now,end]){
      expect(clock.date(clock.elapsed(point))).toBeCloseTo(point,1)
    }
    expect(advance(start,overviewDuration(simulation))).toBeCloseTo(end,0)
    expect(advance(advance(start,4264),4736)).toBeCloseTo(jet.end,0)
  }
  expect(simUnits(jet.end,true)).not.toContainEqual(jet)
  expect(simUnits(start,true)).toContainEqual(jet)
})

it('keeps ground units on land, vessels in water and consecutive legs connected',()=>{
  const seen=new Set<string>()
  const failures:string[]=[]
  for(let i=0;i<1900;i++){
    const t=atDay(i/100),features=snapshotAt(frames,t)!.data.features
    const actors=simUnits(t,true)
    if(new Set(actors.map(e=>e.id)).size!==actors.length)failures.push('duplicate at '+t)
    for(const e of actors){
      const key=e.id+e.timestamp
      if(!seen.has(key)){
        seen.add(key)
        if(e.path.length>1)expect(e.path[0]).not.toEqual(e.path.at(-1))
        const next=Number.isFinite(e.end)&&simUnits(e.end,true).find(n=>n.id===e.id)
        if(next)expect(e.path.at(-1)).toEqual(next.path[0])
      }
      if(['airforce','drone','helicopter'].includes(e.unit_type!))continue
      const u=(t-e.timestamp)/(e.end-e.timestamp)
      const xy=samplePath(e.path,u*u*(3-2*u)).position
      const onLand=features.some(f=>f.geometry.type==='MultiPolygon'&&inside(xy,f.geometry))
      if(onLand===['naval','carrier'].includes(e.unit_type!))failures.push(e.id+' at '+xy)
    }
  }
  expect(failures).toEqual([])
})

it('ends each impact and puts strike aircraft over the right location at impact',()=>{
  const visible=(t:number)=>mapEvents(simulation,records,t)
  expect(visible(start)).toEqual([])
  const hits=records.filter(e=>e.unit_type==='strike')
  expect(hits.length).toBe(5)
  for(const e of hits){
    expect(visible(e.timestamp-1)).toEqual([])
    expect(visible(e.timestamp)).toEqual([e])
    expect(visible(e.end!-1)).toEqual([e])
    expect(visible(e.end!)).toEqual([])
    if(e.event_type==='airstrike'){
      const plane=simUnits(e.timestamp,true).find(a=>a.event_type==='airstrike')!
      const progress=(e.timestamp-plane.timestamp)/(plane.end-plane.timestamp)
      const [x,y]=sampleJet(plane.path,progress).position
      expect(x).toBeCloseTo(e.coordinates![0],2)
      expect(y).toBeCloseTo(e.coordinates![1],2)
    }
  }
  for(const t of [ceasefire,now,now+DAY*120]){
    expect(visible(t)).toEqual([])
    expect(simUnits(t).some(e=>e.unit_type==='airforce')).toBe(false)
  }
})

it('advances the watch without repeating headlines or changing past events',()=>{
  expect(generateTraining(start-1)).toEqual({records:[],articles:[]})
  expect(simTick(start-1)).toBeUndefined()
  expect(simTick(now)?.event).toEqual(records.at(-1))
  expect(simTick(now+PERIOD)?.event).toEqual(simTick(now)?.event)
  expect(simTick(now+PERIOD)?.watch?.title).not.toBe(simTick(now)?.watch?.title)
  expect(simTick(now)?.watch?.title).toBe(simUnits(now).find(e=>e.unit_type==='helicopter')?.title)
  expect(watchBrief(now+PERIOD)).not.toBe(watchBrief(now))
  const later=generateTraining(atDay(100))
  expect(later.records).toEqual(generateTraining(atDay(1000)).records)
  expect(later.records.slice(0,records.length)).toEqual(records)
  expect(new Set(later.records.map(e=>e.title)).size).toBe(later.records.length)
  expect(later.records.every((e,i)=>!i||later.records[i-1].timestamp<e.timestamp)).toBe(true)
  expect(later.records.filter(e=>e.timestamp>ceasefire).every(e=>['ceasefire','humanitarian','diplomatic_shift'].includes(e.event_type))).toBe(true)
  const peak=generateTraining(atDay(9.4))
  const reading=measure(simulation,records,articles,now)
  expect(reading.score).toBeLessThan(measure(simulation,peak.records,peak.articles,atDay(9.4)).score)
  const outlook=weightedOutlook(simulation,reading,records,articles,now)!
  expect(outlook.scenarios.map(s=>s.title)).toContain('Ceasefire holds')
  expect(outlook.scenarios.flatMap(s=>s.citations).every(id=>articles.some(a=>a.id===id&&a.published>=ceasefire))).toBe(true)
})

it('deduplicates scheduled writes and keeps legacy D1 samples out of both feeds',async()=>{
  vi.useFakeTimers().setSystemTime(now)
  const {env,row}=await fixture()
  const old:WarEvent={...records[0],id:'mock-'+now,timestamp:now,title:'Old repeated strike',unit_type:'strike'}
  await eventStatement(env,old,now).run()
  expect(await writeSimulation(env,now)).toBe(records.at(-1)!.id)
  await writeSimulation(env,now+PERIOD)
  expect(row("SELECT count(*) n FROM events WHERE conflict_id='strait'").n).toBe(2)
  expect(row("SELECT count(*) n FROM news_articles WHERE conflict_id='strait'").n).toBe(2)
  expect(row("SELECT title FROM news_articles WHERE id='news-orion-watch'").title).toBe(simTick(now+PERIOD)?.watch?.title)
  const data=await (await api.request('/conflicts/strait',{},env)).json() as LiveState
  expect(data.events).toEqual(records)
  expect(data.lastCheck).toBe(now)
  expect(data.articles).toEqual(articles)
  expect(await (await api.request('/conflicts/strait/events',{},env)).json()).toEqual({events:records,next:null})
})
