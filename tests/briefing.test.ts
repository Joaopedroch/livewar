import {it,expect} from 'vitest'
import {commonHeadline,reportLabel,reportKey,reportedFigures,conciseHeadline,havanaClaims,headlineFigures,groupedReports} from '../shared/briefing'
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

it('drops only live-blog wrappers and keeps the attribution and uncertainty in the brief',()=>{
  const examples=[
    ['Watch Live: US officials discuss the strike','US officials discuss the strike'],
    ['🔴 En direct : Les autorités annoncent une enquête','Les autorités annoncent une enquête'],
    ['Ataque de EE UU a Cuba, en vivo | Cuba rompe relaciones con Washington','Cuba rompe relaciones con Washington'],
    ['Cuba strike live updates: US warned Cuban leaders, sources say','US warned Cuban leaders, sources say'],
    ['Kuba-News: Kuba bricht diplomatische Beziehungen zu USA ab','Kuba bricht diplomatische Beziehungen zu USA ab'],
    ['EUA atacam Cuba, que anuncia rompimento; ACOMPANHE','EUA atacam Cuba, que anuncia rompimento'],
    ['Witnesses describe a live broadcast','Witnesses describe a live broadcast'],
    ['Direct talks could resume','Direct talks could resume'],
    ['Cuba rompe relaciones con Washington y expulsa a su personal diplomático Imagen de la bahía de La Habana la mañana de este lunes.','Cuba rompe relaciones con Washington y expulsa a su personal diplomático']
  ]
  for(const [full,brief] of examples)expect(conciseHeadline(full)).toBe(brief)
  expect(headlineFigures('Airstrikes injure one person — president')).toMatchObject([{name:'Injuries',value:'1 reported'}])
  expect(headlineFigures('Up to 5,140 people injured')).toMatchObject([{name:'Injuries',value:'up to 5,140 reported'}])
  expect(headlineFigures('At least 18 dead and 25 injured')).toMatchObject([{name:'Injuries',value:'25 reported'},{name:'Deaths',value:'at least 18 reported'}])
  for(const text of ['Will there be 40 injured?','Roughly 6 injured','1 in 5 injured','Fewer than 30 dead','One of 12 wounded','Hoax claims 10 dead','3 or 4 dead','3–4 wounded','1 500 injured','1.200 wounded','Correction to 4 injured','Claims of 12 dead unverified'])expect(headlineFigures(text),text).toEqual([])
})

it('recognizes explicit outcomes across all feed languages and retains the qualifiers',()=>{
  const examples=[
    ['es','Cuba confirma un herido tras el ataque','Injuries','1'],
    ['fr','Cuba : un blessé dans les frappes','Injuries','1'],
    ['de','Mindestens 7 Verletzte nach Explosion','Injuries','at least 7'],
    ['en','Airstrike leaves 9 wounded','Injuries','9'],
    ['pt','Ataque deixa pelo menos 3 mortos','Deaths','at least 3'],
    ['uk','Щонайменше 8 поранених у місті','Injuries','at least 8'],
    ['ru','В городе 12 погибших','Deaths','12'],
    ['ar','ما لا يقل عن ٧ جرحى','Injuries','at least 7'],
    ['fa','حداقل ۴ کشته','Deaths','at least 4'],
    ['it','Attacco aereo, 3 feriti','Injuries','3']
  ]
  for(const [lang,title,name,number] of examples)expect(headlineFigures(title,lang),title).toEqual([{name,value:number+' reported',kind:'reported'}])
  const withheld=[
    ['es','Falsa la cifra de 12 heridos'],['es','Entre 10 y 20 muertos'],['es','No hay un herido'],['es','Más de 1.500 heridos'],
    ['fr','Pas de preuve des 12 morts'],['fr','Près de 20 blessés'],['de','Etwa 30 Tote'],['pt','Quase 10 feridos'],
    ['uk','Майже 10 поранених'],['ru','Не подтверждены 9 погибших'],['ar','حوالي ٥ قتلى'],['fa','حدود ۱۲ مجروح'],
    ['it','Tra 5 e 9 morti'],['es','Un herido y 5 heridos en dos accidentes'],['es','Un herido en el primer informe, 4 heridos en el segundo']
  ]
  for(const [lang,title] of withheld)expect(headlineFigures(title,lang),title).toEqual([])
})

it('groups one cited claim without merging a different count, date, speaker, dispute or perspective',()=>{
  const base={id:'a',conflictId:'cuba',title:'Cuba reports one person wounded',claimIds:['cuba-impact'],published:now,language:'en',perspective:'US press',source:'Desk A',url:'https://a.example',origin:'statement:Cuban presidency',rhetoric:20,fetched:now}
  const items=[base,
    {...base,id:'b',language:'es',title:'Cuba confirma un herido',perspective:'Spanish press',source:'Desk B'},
    {...base,id:'c',title:'Cuba reports 2 people injured',source:'Desk C'},
    {...base,id:'d',origin:'wire:Associated Press',source:'Desk D'},
    {...base,id:'e',claimIds:undefined,source:'Desk E'},
    {...base,id:'f',published:now-86400000,source:'Desk F'},
    {...base,id:'g',claimIds:['another'],source:'Desk G'}]
  const groups=groupedReports(items,'All perspectives')
  expect(groups).toHaveLength(6)
  expect(groups[0].related.map(a=>a.id)).toEqual(['b'])
  expect(groupedReports(items,'Spanish press')).toEqual([{lead:items[1],related:[]}])
})

it('summarizes reviewed shared claims only and keeps the disclosure key stable across editions',()=>{
  const base={id:'a',conflictId:'cuba',title:'Kuba bricht diplomatische Beziehungen zu USA ab',claimIds:['cuba-relations'],published:now,language:'de',perspective:'German press',source:'Desk A',url:'https://a.example',origin:'statement:Cuban foreign ministry',rhetoric:20,fetched:now}
  const reviewed=cuba as WarEvent[]
  expect(commonHeadline(base,reviewed)).toBe('Cuba announces diplomatic break with US')
  expect(commonHeadline(base,[])).toBe(base.title)
  expect(commonHeadline({...base,role:'context'},reviewed)).toBe(base.title)
  expect(commonHeadline({...base,claimIds:['cuba-onset']},reviewed)).toBe(base.title)
  expect(commonHeadline({...base,claimIds:['cuba-impact','cuba-relations']},reviewed)).toBe(base.title)
  expect(commonHeadline({...base,conflictId:'ukraine'},reviewed)).toBe(base.title)
  const fresh={...base,id:'b',published:now+5*60000,language:'es',title:'Cuba rompe relaciones con EEUU'}
  expect(reportKey(fresh)).toEqual(reportKey(base))
  const later={...base,id:'c',published:now+86400000}
  expect(reportKey(later)).not.toEqual(reportKey(base))
  expect(groupedReports([later,fresh,base],'All perspectives')).toHaveLength(2)
})

it('keeps national and regional editions together, with all links and filters intact',()=>{
  const stub='news/american-airlines-cuba-flights-canceled-faa-airspace-ban/'
  const national={id:'a',conflictId:'cuba',title:'American Airlines, Delta cancel Cuba flights after U.S. strikes',claimIds:['cuba-onset'],published:now-60000,revised:now,language:'en',perspective:'US press',source:'CBS News',url:'https://www.cbsnews.com/'+stub,origin:'publisher:cbs',group:'cbs',rhetoric:20,fetched:now}
  const regional={...national,id:'b',url:'https://www.cbsnews.com/miami/'+stub,source:'CBS Miami',perspective:'South Florida reporting',title:'American Airlines, Delta cancel Cuba flights after FAA airspace ban amid U.S. strikes'}
  const all='All perspectives'
  const bundled=groupedReports([regional,national,regional],all)
  expect(bundled).toEqual([{lead:national,related:[regional]}])
  expect(reportLabel(bundled[0].lead,1)).toBe('CBS News · 2 editions')
  expect(groupedReports([regional,national],regional.perspective)).toEqual([{lead:regional,related:[]}])
  const sameTitle={...regional,title:national.title,url:'https://www.cbsnews.com/news/another-url/',revised:now-8000}
  expect(groupedReports([national,sameTitle],all)).toEqual([{lead:national,related:[sameTitle]}])
  for(const change of [{group:'other'},{origin:'wire:Associated Press'},{revised:now+1000},{observedUpdate:now+60000},
    {claimIds:['cuba-impact']},{subjects:['Another country']},{role:'context' as const},{url:'https://other.example/'+stub},{url:'https://www.cbsnews.com/news/'},
    ...[' after 12 further',' after another',' after unconfirmed',' after possible',' if more',' after reports deny'].map(text=>({title:'American Airlines, Delta cancel Cuba flights'+text+' U.S. strikes'})),
    {title:national.title+'?'},{title:national.title+' in another country'},{title:'Other airlines cancel Cuba flights after U.S. strikes'}]){
    expect(groupedReports([national,{...regional,...change}],all),JSON.stringify(change)).toHaveLength(2)
  }
  expect(groupedReports([national,{...sameTitle,revised:now+86400000}],all)).toHaveLength(2)
  expect(groupedReports([national,{...sameTitle,title:'Different'}],all)).toHaveLength(2)
  expect(groupedReports([national,{...sameTitle,group:'other'}],all)).toHaveLength(2)
})

it('groups CBS regional headlines with the same canonical story, publication and statement',()=>{
  const stub='news/cuba-us-military-strikes/'
  const national={id:'a',conflictId:'cuba',title:'U.S. launches strikes against Cuba, Trump announces',claimIds:['cuba-onset'],subjects:['Cuba','United States'],published:now-60000,revised:now,language:'en',perspective:'US press',source:'CBS News World',url:'https://www.cbsnews.com/'+stub,origin:'statement:US administration',group:'cbs',rhetoric:20,fetched:now}
  const regional={...national,id:'b',url:'https://www.cbsnews.com/miami/'+stub,source:'CBS Miami',perspective:'South Florida reporting',title:'U.S. military launches strikes against Cuba following weeks of anticipated action'}
  const all='All perspectives'
  expect(groupedReports([regional,national],all)).toEqual([{lead:national,related:[regional]}])
  for(const change of [{origin:'publisher:cbs'},{published:now-90000},{revised:now+1000},{subjects:['Cuba']},
    {url:'https://www.cbsnews.com/miami/video/cuba-us-military-strikes/'},{url:regional.url+'?story=3'},
    {claimIds:['cuba-warning']},{title:national.title+'?'},{title:regional.title+' with 15 wounded'},
    {title:'U.S. military considers strikes against Cuba following weeks of anticipated action'}]){
    expect(groupedReports([national,{...regional,...change}],all),JSON.stringify(change)).toHaveLength(2)
  }
})
