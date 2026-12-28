import {it,expect} from 'vitest'
import {fixture} from './fixture'
import {eventStatement} from '../worker/storage'
import {byId} from '../shared/catalog'
import {parseFeed} from '../worker/ingestion/feed'
import {fold} from '../worker/ingestion/actors'
import {sourceIndex} from '../worker/ingestion/sources'
import {makeCandidate} from '../worker/ingestion/extract'
import {conditional} from '../worker/ingestion/qualifiers'
import {reviewExisting,storeCandidates} from '../worker/ingestion/record'
import {openingClaims,originOf,judgeVersion} from '../worker/ingestion/judging'
const time=(s:string)=>Date.parse('2026-12-28T'+s+'Z')
const now=time('15:05:00')
const cuba=byId.get('cuba')!
const outlet=(id:string)=>sourceIndex.get(id)!
const item=(title:string,published=now,key='one')=>({title,published,description:'',url:'https://news.example/'+key})
const ties='Cuba anuncia la ruptura de las relaciones diplomáticas con EEUU'
const last=(db:Awaited<ReturnType<typeof fixture>>)=>db.row('SELECT published,revised,observed_update,first_seen,assessed FROM news_articles WHERE simulated=0')
it('uses local time only for a zone-less newsroom date, respecting AM, PM and daylight saving',()=>{
  const results=[
    ['Mon, Dec 28 2026 09:57:03 AM','2026-12-28T14:57:03.000Z'],
    ['Mon, Dec 28 2026 12:05:09 AM','2026-12-28T05:05:09.000Z'],
    ['Tue, Jul 28 2026 12:05:09 PM','2026-07-28T16:05:09.000Z'],
    ['Tue, 28 Jul 2026 10:05:09 +0000','2026-07-28T10:05:09.000Z'],
    ['2026-12-28T09:57:03-05:00','2026-12-28T14:57:03.000Z']
  ]
  for(const [stamp,expected] of results){
    const xml='<rss><channel><item><title>'+ties+'</title><link>https://news.example/ties</link><pubDate>'+stamp+'</pubDate></item></channel></rss>'
    for(const id of ['tlm-51','nbc-m']){
      const data=parseFeed(xml,outlet(id),Date.parse(expected)+5000)
      expect(new Date(data.rows[0].published).toISOString()).toBe(expected)
    }
  }
})
it('corrects the historical Miami clock once and retires the duplicate without changing the observation',async()=>{
  const f=await fixture(),s=outlet('tlm-51')
  const observed=time('15:00:59'),early=time('09:57:03')
  const row=await makeCandidate(cuba,s,item(ties,early),observed)
  await storeCandidates(f.env,s,[row],observed)
  // Recreate the old early duplicate and its only evidence link.
  const oldId='report-old'
  await eventStatement(f.env,{...row.event!,id:oldId,timestamp:early},observed).run()
  f.db.exec("UPDATE news_articles SET assessed=6,observed_update=NULL;UPDATE event_evidence SET event_id='report-old'")
  expect(f.row("SELECT count(*) n FROM events WHERE id='report-old'").n).toBe(1)
  await reviewExisting(f.env,s,now)
  await reviewExisting(f.env,s,now+60000)
  expect(last(f)).toMatchObject({published:time('14:57:03'),assessed:judgeVersion,revised:null,observed_update:null,first_seen:observed})
  expect(f.row('SELECT event_id FROM event_evidence').event_id).toBe('cuba-relations')
  expect(f.row("SELECT count(*) n FROM events WHERE id LIKE 'report-%'").n).toBe(0)
  expect(f.count('article_revisions')).toBe(2)
})
it('links a late edition of an older article without dating the announcement to the morning',async()=>{
  const f=await fixture(),s=outlet('vennews')
  const published=time('08:37:00'),seen=time('14:59:28')
  const update=await makeCandidate(cuba,s,item(ties,published),seen)
  await storeCandidates(f.env,s,[update],seen)
  expect(last(f)).toMatchObject({published,revised:null,observed_update:seen,first_seen:seen})
  const detail=JSON.parse(String(f.row("SELECT details FROM events WHERE id='cuba-relations'").details))
  expect(detail.timestamp).toBe(time('14:05:51'))
  expect(detail.assessment.sources[0]).toMatchObject({published:seen,observed:true})
  expect(f.row("SELECT count(*) n FROM events WHERE id LIKE 'report-%'").n).toBe(0)
})
it('distinguishes a denial of contact from a separate announcement in one headline',async()=>{
  const f=await fixture(),source=outlet('tn-mundo')
  const title='Cuba anunció la ruptura de las relaciones diplomáticas con EE.UU. y rechazó las versiones de contactos con la Casa Blanca'
  const row=await makeCandidate(cuba,source,item(title),now)
  expect(openingClaims(row).map(o=>[o.event.id,o.stance])).toEqual([['cuba-relations','report'],['cuba-contact','dispute'],['cuba-contact-denial','report']])
  await storeCandidates(f.env,source,[row],now)
  expect(f.row("SELECT status FROM events WHERE id='cuba-contact'").status).toBe('disputed')
  expect(f.row("SELECT status FROM events WHERE id='cuba-relations'").status).toBe('reported')
  expect(f.row("SELECT status FROM events WHERE id='cuba-onset'").status).toBe('corroborated')
  const denial=await makeCandidate(cuba,source,item('Cuba niega cualquier contacto con Estados Unidos antes, durante o después del ataque en La Habana'),now)
  expect(originOf(denial)).toBe('statement:Cuban foreign ministry')
  expect(openingClaims(denial).map(o=>o.event.id)).toEqual(['cuba-contact','cuba-contact-denial'])
})
it('keeps conditional statements out of observed events across all ten feed languages',async()=>{
  const examples=[
    'US does not rule out new strikes on Cuba','Trump will not rule out a second strike in Havana',
    'Trump no descarta nuevos ataques en Cuba','Trump não descarta novos ataques a Cuba',
    'Trump n’exclut pas de nouvelles frappes à Cuba','Trump schließt neue Angriffe auf Kuba nicht aus',
    'Trump non esclude altri attacchi a Cuba','Трамп не исключает новых ударов по Кубе',
    'Трамп не виключає нових ударів по Кубі','ترامب لا يستبعد شن هجمات جديدة على كوبا','ترامپ احتمال حمله جدید به کوبا را رد نکرد'
  ]
  for(const title of examples){
    expect(conditional(fold(title)),title).toBe(true)
    const row=await makeCandidate(cuba,outlet('cbs'),item(title),now)
    expect(row.event,title).toBeUndefined()
    expect(openingClaims(row),title).toEqual([])
  }
  const real=await makeCandidate(cuba,outlet('cbs'),item('US launches a second airstrike in Havana'),now)
  expect(real.event?.event_type).toBe('airstrike')
})
it('groups reactions to the press conference and never labels a possible follow-up as another attack',async()=>{
  const f=await fixture()
  for(const [source,title] of [
    ['elpais','Trump califica la operación en Cuba de “absoluto éxito” y no descarta nuevos ataques'],
    ['g1','Trump diz que ataque contra Cuba foi um completo sucesso'],['cbs','Trump calls Cuba strikes a complete success']
  ]){
    const s=sourceIndex.get(source)??{...outlet('cbs'),id:source}
    const row=await makeCandidate(cuba,s,item(title,now,source),now)
    expect(row.event).toBeUndefined()
    expect(originOf(row)).toBe('statement:US administration')
    expect(openingClaims(row).map(x=>x.event.id)).toEqual(['cuba-us-assessment'])
    await storeCandidates(f.env,s,[row],now)
  }
  const e=JSON.parse(String(f.row("SELECT details FROM events WHERE id='cuba-us-assessment'").details))
  expect(e.assessment).toMatchObject({total:3,independent:1})
  expect(e.status).toBe('reported')
  expect(f.row("SELECT count(*) n FROM events WHERE id LIKE 'report-%'").n).toBe(0)
})

