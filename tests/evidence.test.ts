import {it,expect} from 'vitest'
import {fixture} from './fixture'
import {byId} from '../shared/catalog'
import type {WarEvent} from '../shared/types'
import {parseFeed} from '../worker/ingestion/feed'
import {makeCandidate} from '../worker/ingestion/extract'
import {storeCandidates} from '../worker/ingestion/record'
import type {Source} from '../worker/ingestion/sources'
import {clusterId,originOf} from '../worker/ingestion/judging'
const now=Date.parse('2026-12-28T13:00:00Z')
const source=(id:string,group=id):Source=>({id,group,name:'Desk '+id,url:'https://'+id+'.example/feed',role:'press',scope:['ukraine','cuba'],kind:'rss',language:'en',perspective:'International'})
const row=(s:Source,title:string,description='',published=now,id='ukraine')=>makeCandidate(byId.get(id)!,s,{title,url:'https://'+s.id+'.example/news',description,published},now)
type Fixture=Awaited<ReturnType<typeof fixture>>
async function add(f:Fixture,r:Awaited<ReturnType<typeof row>>,time=now){return storeCandidates(f.env,r.source,[r],time)}
const event=(f:Fixture,id:string)=>JSON.parse(f.db.prepare('SELECT details FROM events WHERE id=?').get(id)!.details as string) as WarEvent
it('extracts wire attribution, a canonical link and an updated timestamp from an Atom feed',async()=>{
  const {rows}=parseFeed('<feed><entry><link rel="alternate" href="https://a.example/one?utm_campaign=x"/><title>Ukraine reports an airstrike in Kyiv</title><published>2026-12-28T12:15:00Z</published><updated>2026-12-28T12:45:00Z</updated><author><name>Reuters</name></author></entry></feed>',source('a'),now)
  expect(rows[0].url).toBe('https://a.example/one')
  expect(rows[0].updated).toBe(now-900000)
  expect(originOf(await makeCandidate(byId.get('ukraine')!,source('a'),rows[0],now))).toBe('wire:Reuters')
})
it('counts independent reporting, not two editions of a paper or a repeated wire',async()=>{
  const f=await fixture()
  const a=await row(source('a','group-one'),'Russian airstrike reported in Kyiv','Reuters')
  const b=await row(source('b','group-two'),'Kyiv hit by Russian missile strikes this morning','Reuters')
  const c=await row(source('c','group-one'),'Residents in Kyiv describe Russian air raids')
  const d=await row(source('d','group-four'),'Power disrupted across Kyiv during a Russian aerial bombardment')
  expect(a.event?.place).toBe('Kyiv')
  const id=(await add(f,a)).ids[0]
  await add(f,b);await add(f,c)
  expect(event(f,id).assessment?.independent).toBe(1)
  expect(event(f,id).status).toBe('reported')
  await add(f,d)
  const verified=event(f,id)
  expect(verified.assessment?.independent).toBe(2)
  expect(verified.status).toBe('corroborated')
  expect(verified.title).toBe('Airstrike · Kyiv')
  expect((await add(f,a)).conflicts).toEqual([])
  expect(f.count('article_revisions')).toBe(4)
  const denial=await row(source('f'),'Russia denies airstrikes in Kyiv')
  await add(f,denial)
  expect(event(f,id).status).toBe('disputed')
  expect(f.db.prepare('SELECT corroborated_at FROM events WHERE id=?').get(id)?.corroborated_at).toBeNull()
})
it('retracts superseded evidence on a changing live URL and keeps an audit trail',async()=>{
  const f=await fixture()
  const a=await row(source('a'),'Airstrike in Kyiv')
  const b=await row(source('b'),'Explosions heard across Kyiv during air raids')
  const id=(await add(f,a)).ids[0]
  await add(f,b)
  expect(event(f,id).status).toBe('corroborated')
  const edit=await row(source('b'),'Correction to earlier coverage of Kyiv')
  await add(f,edit,now+2000)
  expect(event(f,id).status).toBe('reported')
  expect(event(f,id).assessment?.total).toBe(1)
  expect(f.count('article_revisions')).toBe(3)
  expect(f.objects.size).toBe(3)
  expect(f.db.prepare('SELECT first_seen FROM news_articles WHERE id=?').get(b.article.id)?.first_seen).toBe(now)
})
it('separates time windows, parties, repeated waves and events without coordinates',async()=>{
  const e=(await row(source('q'),'Airstrike in Kyiv')).event!
  const id=await clusterId(e,'a')
  for(const change of [{timestamp:e.timestamp+21600000},{actor:'Another party'},{title:'Second airstrike in Kyiv'},{coordinates:null}])expect(await clusterId({...e,...change},'a')).not.toBe(id)
})
it('distinguishes the Havana strike, its stated rationale and a single official injury account',async()=>{
  const f=await fixture()
  const titles=['Cuba’s president says US rationale for the attack is slanderous and false','President reports one injured in Havana','Cuba confirma un herido tras el ataque de EE UU','US launches military strikes on Cuba','Cuba confirms US attack in Havana']
  for(const [i,title] of titles.entries())await add(f,await row(source('pub'+i),title,'',now,'cuba'))
  expect(event(f,'cuba-onset').status).toBe('corroborated')
  expect(event(f,'cuba-onset').assessment?.total).toBeGreaterThanOrEqual(2)
  expect(event(f,'cuba-us-statement').status).toBe('disputed')
  expect(event(f,'cuba-impact').assessment?.independent).toBe(1)
  expect(event(f,'cuba-impact').status).toBe('reported')
  expect(f.row("SELECT count(*) n FROM events WHERE conflict_id='cuba'").n).toBe(8)
})

it('selects the most recent eligible edition even on an older URL and orders the feed by update time',async()=>{
  const desk=source('rolling')
  const item=(url:string,title:string,published:string,updated:string)=>'<entry><link href="https://a.example/'+url+'"/><title>'+title+'</title><published>'+published+'</published><updated>2026-12-28T'+updated+'Z</updated></entry>'
  const old='2026-12-12T10:00:00Z',today='2026-12-28T12:15:00Z'
  const first=item('one','Ukraine reports an airstrike in Kyiv',old,'12:25:00')
  const recent=item('one','Russian airstrike reported in Kyiv',old,'12:58:02')
  const another=item('two','Statement about Kyiv',today,'12:34:18')
  const early=item('next','Ukraine updates',today,'13:01:00')
  for(const order of [[first,recent,another,early],[another,early,recent,first]]){
    const xml='<feed>'+order.join('')+'</feed>'
    const feed=parseFeed(xml,desk,now)
    expect(feed.rows.map(r=>r.title)).toEqual(['Russian airstrike reported in Kyiv','Statement about Kyiv'])
    expect(feed.latest).toBe(now-118000)
    expect(feed.queued).toBe(true)
    const next=parseFeed(xml,desk,now+60000)
    expect(next.queued).toBe(false)
    expect(next.rows[0].title).toBe('Ukraine updates')
    const row=await makeCandidate(byId.get('ukraine')!,desk,feed.rows[0],now)
    expect(row.event?.timestamp).toBe(feed.latest)
    expect(row.article.published).toBe(Date.parse(old))
    const f=await fixture()
    await add(f,row)
    expect(f.row('SELECT published,revised FROM news_articles WHERE simulated=0')).toMatchObject({published:Date.parse(old),revised:feed.latest})
  }
})
