import {it,expect} from 'vitest'
import {reportedFigures,conciseHeadline,havanaClaims} from '../shared/briefing'
import {sourceIndex,sources} from '../worker/ingestion/sources'
import {relate,makeCandidate} from '../worker/ingestion/extract'
import {parseFeed} from '../worker/ingestion/feed'
import {openingClaims} from '../worker/ingestion/judging'
import {byId} from '../shared/catalog'
import type {WarEvent} from '../shared/types'
import cuba from '../public/history/cuba.json'

const now=Date.parse('2026-12-28T13:40:00Z')
const entry=(title:string,description='')=>({title,description,published:now,url:'https://example.org/news'})
it('keeps outcome counts attributed and excludes totals for uncertain, negative and conflicting reports',()=>{
  const base=(cuba as WarEvent[]).find(e=>e.id==='cuba-impact')!
  const counts=(title:string)=>reportedFigures({...base,title}).map(f=>f.value)
  expect(havanaClaims[base.id].fact.value).toBe('1 reported')
  expect(counts('Attack leaves at least 3 people injured')).toEqual(['at least 3 reported'])
  expect(counts('One dead and 2 wounded')).toEqual(['2 reported','1 reported'])
  for(const s of ['At least 3 casualties','No one injured','Between 1 and 2 injured','1.5 injured','3 injured, later 4 injured','Four may be dead','Several killed','20 to 30 wounded'])expect(counts(s),s).toEqual([])
  expect(reportedFigures({...base,status:'disputed',title:'10 dead'})).toEqual([])
  expect(conciseHeadline('Live updates: Officials announce talks — live')).toBe('Officials announce talks')
})
it('keeps a second reported strike separate from an attributed warning about one',async()=>{
  const c=byId.get('cuba')!,s=sourceIndex.get('cbs')!
  const a=await makeCandidate(c,s,entry('Cuba warns it will respond forcefully to any further US attacks'),now)
  expect(a.event).toBeUndefined()
  expect(openingClaims(a).map(x=>x.event.id)).toEqual(['cuba-warning'])
  const b=await makeCandidate(c,s,entry('US launches a second airstrike in Havana'),now)
  expect(b.event?.event_type).toBe('airstrike')
  expect(openingClaims(b)).toEqual([])
  const live=await makeCandidate(c,s,entry('Live updates: US launches a second airstrike in Havana'),now)
  expect(live.event?.event_type).toBe('airstrike')
  const reaction=await makeCandidate(c,s,entry('Cuba warns of a second US airstrike in Havana'),now)
  expect(reaction.event).toBeUndefined()
  expect(relate(s,entry('Iran dismisses US proposal of direct talks','Related stories. US strikes Cuba.')).map(c=>c.id)).not.toContain('cuba')
})
it('parses local Kyiv publication times on both sides of daylight saving',()=>{
  const s=sourceIndex.get('kyiv-p')!
  for(const [date,hour] of [['2026-12-28',13],['2026-07-28',12]]){
    const xml='<rss><channel><item><title>Ukraine reports ceasefire</title><link>https://example.org/story</link><pubDate>'+date+' 15:05:11</pubDate></item></channel></rss>'
    const t=Date.parse(date+'T16:00:00Z')
    expect(new Date(parseFeed(xml,s,t).rows[0].published).getUTCHours()).toBe(hour)
  }
})
it('registers each catalog feed once and covers every monitored conflict',()=>{
  expect(sources.filter(s=>s.fast)).toHaveLength(60)
  expect(new Set(sources.map(s=>s.id)).size).toBe(sources.length)
  expect(new Set(sources.map(s=>s.url)).size).toBe(sources.length)
  for(const c of byId.values())if(c.mode==='monitored'){
    expect(sources.some(s=>s.kind==='rss'&&s.scope.includes(c.id)&&s.scope.length<20),c.id).toBe(true)
  }
})
