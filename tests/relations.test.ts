import {it,expect} from 'vitest'
import {fixture} from './fixture'
import {byId} from '../shared/catalog'
import type {WarEvent} from '../shared/types'
import {makeCandidate,relate} from '../worker/ingestion/extract'
import {relationship} from '../worker/ingestion/relations'
import {reviewExisting,storeCandidates} from '../worker/ingestion/record'
import type {Source} from '../worker/ingestion/sources'
import {clusterId,openingClaims,originOf} from '../worker/ingestion/judging'
const now=Date.parse('2026-12-28T14:26:00Z')
const c=byId.get('cuba')!
const outlet=(id:string):Source=>({id,name:'Desk '+id,url:'https://'+id+'.example/feed',role:'press',scope:['ukraine','cuba'],kind:'rss',language:'en',perspective:'International'})
const feed=(title:string,id:string,published=now,updated?:number)=>({title,url:'https://'+id+'.example/news',description:'',published,updated})
const reports=[
  'Cuba rompe relaciones diplomáticas con Estados Unidos tras un ataque',
  'En vivo | Cuba rompe relaciones diplomáticas con EE.UU.',
  'Kuba-News: Kuba bricht diplomatische Beziehungen zu USA ab',
  'Cuba anuncia rompimento de relações diplomáticas com os americanos',
  'Cuba rompre relaciones diplomáticas con EEUU',
  'Após ataque dos EUA, chanceler de Cuba anuncia rompimento de relações diplomáticas e pede ação da ONU',
  'Cuba severs diplomatic ties with the US after strike',
  'Cuba rompt les relations diplomatiques avec les États-Unis',
  'El gobierno de Cuba anunció la ruptura de las relaciones diplomáticas con EE.UU. y rechazó las versiones de contactos con la Casa Blanca',
  'Cuba rompe relaciones con Estados Unidos tras el ataque militar en La Habana',
  'Havana cuts ties with Washington and expels diplomats'
]
it('matches fresh reporting across languages even in an ongoing story and counts a repeated announcement once',async()=>{
  const f=await fixture()
  for(const [i,title] of reports.entries()){
    const s=outlet('outlet'+i),entry=feed(title,s.id,i===1?now-5400000:now-600000,now-480000)
    expect(relate(s,entry).map(c=>c.id),title).toContain('cuba')
    const row=await makeCandidate(c,s,entry,now)
    expect(row.event?.relations,title).toEqual({partner:'United States',action:'sever'})
    expect(row.event?.timestamp).toBe(now-480000)
    expect(row.event?.coordinates).toBeNull()
    expect(openingClaims(row).map(o=>o.event.id)).toEqual(title.includes('versiones de contactos')?['cuba-relations','cuba-contact','cuba-contact-denial']:['cuba-relations'])
    expect(originOf(row)).toBe('statement:Cuban foreign ministry')
    await storeCandidates(f.env,s,[row],now)
  }
  const evt=JSON.parse(f.row("SELECT details FROM events WHERE id='cuba-relations'").details as string) as WarEvent
  expect(evt.status).toBe('reported')
  expect(evt.assessment).toMatchObject({total:reports.length,publishers:reports.length+3,independent:1})
  expect(evt.timestamp).toBe(Date.parse('2026-12-28T14:05:51Z'))
  expect(f.row("SELECT count(*) n FROM event_evidence WHERE event_id='cuba-onset'").n).toBe(0)
  expect(f.row("SELECT count(*) n FROM events WHERE corroborated_at IS NOT NULL").n).toBe(0)
})
it('avoids hypothetical, historical, unspecified and unrelated actions',async()=>{
  for(const title of ['Cuba could sever diplomatic relations with the US','Would Cuba cut diplomatic ties with the United States?',
    'Cuba talks about diplomatic ties with the US','Cuba threatens to sever diplomatic ties with Washington',
    'Cuba quiere romper relaciones diplomáticas con Estados Unidos','Cuba corta relaciones diplomáticas con España',
    'Cuba suspends diplomatic ties with Peru after US attack','US cuts diplomatic ties with Cuba in 1961',
    'Cuba says Mexico cuts diplomatic ties with the United States','Cuba refuses to sever diplomatic ties with the US',
    'Cuba cuts diplomatic ties with Spain after US attacks','Cuba fights to prevent attacks on diplomatic relations with Washington',
    'After the US attack, Cuba considers a break in diplomatic relations','Cuba severs diplomatic ties with the US and Canada',
    'US ends negotiations over diplomatic relations with Havana','Cuba breaks military ties with Washington',
    'Cuba rompe relaciones comerciales con Estados Unidos','Cuba cuts flights and discusses diplomatic ties with the US']){
    expect(relationship(c,title),title).toBeUndefined()
    const item=await makeCandidate(c,outlet('press'),feed(title,'press'),now)
    expect(item.event,title).toBeUndefined()
    expect(openingClaims(item),title).toEqual([])
  }
})
it('separates restoration, reversal, and denial and supports additional bilateral pairs',async()=>{
  const examples=['Cuba severs diplomatic relations with Washington','Cuba restores diplomatic relations with Washington',
    'US cuts diplomatic ties with Cuba','Cuba suspends diplomatic ties with the US','Cuba denies severing diplomatic relations with Washington']
  const rows=await Promise.all(examples.map(t=>makeCandidate(c,outlet('x'),feed(t,'x'),now)))
  const ids=await Promise.all(rows.map(r=>clusterId(r.event!,'hash')))
  expect(new Set(ids.slice(0,4)).size).toBe(4)
  expect(ids[4]).toBe(ids[0])
  expect(openingClaims(rows[4])[0].stance).toBe('dispute')
  expect(relationship(byId.get('ukraine')!,'Ukraine restores diplomatic relations with Russia')?.relations).toEqual({action:'restore',partner:'Russia'})
})
it('rechecks previously ingested stories when the rule changes without losing wire attribution',async()=>{
  const f=await fixture(),s=outlet('world')
  const rows=await Promise.all([reports[0],'US attacks Cuba in overnight airstrike'].map((t,i)=>makeCandidate(c,s,{...feed(t,'item'+i),byline:'Reuters'},now)))
  await storeCandidates(f.env,s,rows,now)
  f.db.exec("UPDATE news_articles SET assessed=2; DELETE FROM event_evidence WHERE event_id='cuba-relations'")
  await reviewExisting(f.env,s,now+60000)
  expect(f.row("SELECT count(*) n FROM event_evidence WHERE event_id='cuba-relations'").n).toBe(1)
  expect(f.row("SELECT origin,revision FROM news_articles WHERE url LIKE '%item1.%'")).toMatchObject({origin:'wire:Reuters',revision:1})
})

it('folds a same-day suspension headline into context, preserving the original and counting no extra account',async()=>{
  const f=await fixture(),s=outlet('press'),other=outlet('reporter')
  const title='Cuba suspends diplomatic relations with the US'
  const first=await makeCandidate(c,s,feed(reports[0],s.id),now)
  const next=await makeCandidate(c,other,feed(title,other.id),now)
  expect(openingClaims(next)[0].stance).toBe('context')
  await storeCandidates(f.env,s,[first],now)
  await storeCandidates(f.env,other,[next],now)
  expect(f.row("SELECT count(*) n FROM events WHERE id LIKE 'report-%'").n).toBe(0)
  expect(f.row("SELECT title FROM news_articles WHERE source_id='reporter'").title).toBe(title)
  const status=JSON.parse(String(f.row("SELECT details FROM events WHERE id='cuba-relations'").details))
  expect(status.assessment).toMatchObject({independent:1,total:2,disputed:0})
  expect(status.assessment.sources.some((e:any)=>e.weight==='context')).toBe(true)
  for(const [t,at] of [[title,now+86400000],[title,now-3000000],['US suspends diplomatic relations with Cuba',now],['Cuba denies suspending diplomatic relations with the US',now]] as const){
    const row=await makeCandidate(c,other,feed(t,other.id,at),at)
    expect(row.event,t).toBeDefined()
    expect(openingClaims(row),t).toEqual([])
  }
})

it('timestamps rolling headlines with no publisher revision from the first observed change',async()=>{
  const f=await fixture(),s=outlet('rolling')
  const published=Date.parse('2026-12-28T08:50:16Z')
  const candidate=(t:string,at:number,update?:number)=>makeCandidate(c,s,feed(t,s.id,published,update),at)
  await storeCandidates(f.env,s,[await candidate('US attacks on Cuba',now-3600000)],now-3600000)
  const title='Cuba rompe relaciones con EE UU y expulsa a su personal diplomático'
  await storeCandidates(f.env,s,[await candidate(title,now)],now)
  expect(f.row('SELECT published,revised,observed_update FROM news_articles')).toMatchObject({published,revised:null,observed_update:now})
  expect(f.row("SELECT count(*) n FROM events WHERE id LIKE 'report-%'").n).toBe(0)
  expect(f.row('SELECT event_id FROM event_evidence').event_id).toBe('cuba-relations')
  const stored=JSON.parse(String(f.row("SELECT details FROM events WHERE id='cuba-relations'").details))
  expect(stored.assessment.sources[0]).toMatchObject({published:now,observed:true})
  expect(stored.timestamp).toBe(Date.parse('2026-12-28T14:05:51Z'))
  const same=await storeCandidates(f.env,s,[await candidate(title,now+60000)],now+60000)
  expect(same.conflicts).toEqual([])
  f.db.exec('UPDATE news_articles SET assessed=4')
  await reviewExisting(f.env,s,now+120000)
  expect(f.row('SELECT observed_update FROM news_articles').observed_update).toBe(now)
  expect(f.row('SELECT event_id FROM event_evidence').event_id).toBe('cuba-relations')
  await storeCandidates(f.env,s,[await candidate(title,now+180000,now+156000)],now+180000)
  expect(f.row('SELECT published,revised,observed_update FROM news_articles')).toMatchObject({published,revised:now+156000,observed_update:null})
})
