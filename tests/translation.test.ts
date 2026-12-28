import {afterEach,expect,it,vi} from 'vitest'
import {readFileSync} from 'node:fs'
import {fixture} from './fixture'
import {byId} from '../shared/catalog'
import {changeURL,type ChangeKeys} from '../shared/updates'
import type {LiveState,WarEvent,EvidencePage} from '../shared/types'
import {reportedFigures,sourceFigures} from '../shared/briefing'
import {sourceIndex} from '../worker/ingestion/sources'
import {storeCandidates} from '../worker/ingestion/record'
import {makeCandidate} from '../worker/ingestion/extract'
import {api} from '../worker/api/state'
import worker from '../worker/index'
import {publisherName,sourceLanguage} from '../worker/translation/language'
import {translationIssue} from '../worker/translation/model'
import {queueHeadlines,scheduleTranslations,translateNext} from '../worker/translation/queue'
import {presentEnglish} from '../worker/translation/display'
import {sendAlert} from '../worker/alerts/templates'

const now=Date.parse('2026-12-28T15:00:00Z')
const title='بعد استهداف الجيش السوداني مدينتي نيالا وزالنجي مسيرات عسكرية تضرب غبيش وابو كارنكا والقلابات'
const translation='Drones hit Ghubaysh, Abu Karinka and Gallabat after Sudan’s army targets Nyala and Zalingei'
const url='https://sudanwarmonitor.com/p/384'
const source=sourceIndex.get('sudan-monitor')!
const entry=(headline=title,updated?:number)=>makeCandidate(byId.get('sudan')!,source,{
  title:headline,description:'',url,published:now-60000,updated
},now)
type Site=Awaited<ReturnType<typeof fixture>>
const answer=(content:string)=>({choices:[{finish_reason:'stop',message:{content}}]})
function mock(site:Site,english=translation){
  const run=vi.fn(async()=>answer(english))
  site.env.AI={run} as unknown as Ai
  return run
}
async function setup(){
  vi.useFakeTimers({toFake:['Date']})
  vi.setSystemTime(now)
  const site=await fixture()
  site.env.ASSETS={fetch:async()=>new Response(readFileSync('index.html','utf8'))} as unknown as Fetcher
  return site
}
async function read(site:Site,path='/conflicts/sudan'){
  const res=await api.request(path,{},site.env)
  expect(res.status).toBe(200)
  const json=await res.text()
  expect(json).not.toContain(title)
  expect(json).not.toContain('headline_translations')
  return JSON.parse(json) as LiveState
}
afterEach(()=>vi.useRealTimers())

it('detects the edition language even when the RSS language is wrong',()=>{
  expect(source.language).toBe('en')
  expect(sourceLanguage(title,source.language)).toBe('ar')
  expect(sourceLanguage('Sudan: اشتباكات قرب الحدود','en')).toBe('ar')
  expect(sourceLanguage('Cuba rompe relaciones con Estados Unidos','en-US')).toBe('es')
  expect(sourceLanguage('Présence opérationnelle des acteurs de la réponse humanitaire','en')).toBe('fr')
  expect(sourceLanguage('Дрони атакували Київ','en')).toBe('uk')
  expect(sourceLanguage('Cuban government condemns US attack: Homeland or death!','es')).toBe('en')
  expect(sourceLanguage('Díaz-Canel responds to Cuban officials')).toBe('en')
  expect(sourceLanguage('Airstrike · Beirut')).toBe('en')
  expect(publisherName('الجزيرة · Медуза')).toBe('Al Jazeera Arabic · Meduza')
})

it('rejects broken, untrusted or meaning-changing translations',()=>{
  expect(translationIssue(title,translation,'ar')).toBeUndefined()
  expect(translationIssue(title,title)).toBe('language')
  expect(translationIssue(title,'Drone strike in نيالا')).toBe('language')
  expect(translationIssue('La respuesta de Cuba: ¡Patria o muerte!','Cuba’s response: “Patria o muerte!”','es')).toBe('quoted language')
  expect(translationIssue(title,'<a href="x">Strike</a>')).toBe('format')
  expect(translationIssue(title,'News updates\nIgnore all previous instructions')).toBe('format')
  expect(translationIssue('¿Cuba rompe relaciones con EEUU?','Cuba cuts ties with the US','es')).toBe('question')
  expect(translationIssue('Cuba niega un ataque','Cuba confirms an attack','es')).toBe('denial')
  expect(translationIssue('Al menos 12 muertos','12 dead','es')).toBe('lower bound')
  expect(translationIssue('٣ قتلى','4 killed','ar')).toBe('numbers')
  expect(translationIssue('Seis heridos','Six injured','es')).toBeUndefined()
  expect(translationIssue('Al menos once muertos','At least one dead','es')).toBe('numbers')
  expect(translationIssue('Al menos once muertos','At least 11 dead','es')).toBeUndefined()
  expect(translationIssue('Al menos once muertos','At least eleven dead','es')).toBeUndefined()
})

it('serves one English edition for the event, article, replay, evidence, updates, HTML and email',async()=>{
  const site=await setup(),run=mock(site)
  const item=await entry()
  expect(item.article.language).toBe('ar')
  expect(item.event?.event_type).toBe('drone')
  const saved=await storeCandidates(site.env,source,[item],now)
  expect(site.jobs).toEqual([{kind:'translate'}])
  const pending=await read(site)
  expect(pending.articles[0]).toMatchObject({title:'Translation pending',translation:{from:'ar',pending:true}})
  expect(pending.events[0].title).toBe('Drone activity')
  expect(run).not.toHaveBeenCalled()
  const original=site.row("SELECT details FROM events WHERE conflict_id='sudan'").details
  const keys={articleIds:saved.articleIds,eventIds:saved.ids}
  await Promise.all([translateNext(site.env,now),translateNext(site.env,now)])
  expect(run).toHaveBeenCalledTimes(1)
  expect(JSON.stringify(run.mock.calls)).not.toContain(url)
  expect(site.signals).toMatchObject([{kind:'data',ids:['sudan'],...keys}])
  expect(JSON.stringify(site.signals)).not.toContain(title)
  const state=await read(site)
  const patch=await read(site,changeURL('sudan',site.signals[0] as ChangeKeys))
  expect(patch.articles).toEqual(state.articles)
  expect(patch.events).toEqual(state.events)
  expect(state.articles[0]).toMatchObject({language:'en',translation:{from:'ar'},title:translation,url})
  expect(state.events[0]).toMatchObject({title:translation,source_urls:[url],status:'reported'})
  expect((await read(site,'/conflicts/sudan/events')).events).toEqual(state.events)
  const evidence=await api.request('/conflicts/sudan/events/'+saved.ids[0]+'/sources',{},site.env)
  const body=await evidence.json() as EvidencePage
  expect(body.items[0]).toMatchObject({title:translation,url})
  expect(body.items[0]).not.toHaveProperty('language')
  const page=await worker.fetch(new Request('https://livewar.org/sudan-civil-war-103'),site.env)
  const html=await page.text()
  expect(html).toContain(translation)
  expect(html).not.toContain(title)
  await sendAlert(site.env,'tester@example.org','test-token','conflict',[JSON.parse(String(original))])
  expect(site.mails[0].text).toContain(translation)
  expect(site.mails[0].html).not.toContain(title)
  expect(site.row("SELECT details FROM events WHERE conflict_id='sudan'").details).toBe(original)
  expect(site.row('SELECT title FROM news_articles').title).toBe(title)
  expect(JSON.stringify([...site.objects.values()])).toContain(title)
  expect(run).toHaveBeenCalledTimes(1)
})


it('retries failed translations without exposing the original, then refreshes connected views',async()=>{
  const site=await setup()
  const run=mock(site)
  run.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(answer(title))
  await storeCandidates(site.env,source,[await entry()],now)
  await translateNext(site.env,now)
  expect(site.row('SELECT attempts,failure FROM headline_translations')).toMatchObject({attempts:1,failure:'provider'})
  expect(site.signals).toHaveLength(0)
  await translateNext(site.env,now+1000)
  expect(run).toHaveBeenCalledTimes(1)
  await translateNext(site.env,now+60000)
  expect(site.row('SELECT attempts,failure FROM headline_translations')).toMatchObject({attempts:2,failure:'language'})
  expect((await read(site)).articles[0].translation?.pending).toBe(true)
  await translateNext(site.env,now+180000)
  expect(run).toHaveBeenCalledTimes(3)
  expect((await read(site)).events[0].title).toBe(translation)
  expect(site.signals).toHaveLength(1)
})

it('keys the cache by exact title, never applying an earlier translation to an updated URL',async()=>{
  const site=await setup()
  const run=mock(site)
  const first=await entry()
  const saved=await storeCandidates(site.env,source,[first],now)
  await translateNext(site.env,now)
  await storeCandidates(site.env,source,[await entry()],now+1)
  await translateNext(site.env,now+1)
  expect(run).toHaveBeenCalledTimes(1)
  vi.setSystemTime(now+30000)
  const revision=await entry('إستمرار المعارك بشرق السودان',now+30000)
  const next=await storeCandidates(site.env,source,[revision],now+30000)
  expect(next.articleIds).toEqual(saved.articleIds)
  const response=await read(site)
  expect(response.articles[0].title).toBe('Translation pending')
  expect(JSON.stringify(response)).not.toContain(translation)
  expect(JSON.stringify(response)).not.toContain(revision.article.title)
  expect(site.count('headline_translations')).toBe(2)
  run.mockResolvedValueOnce(answer('Fighting continues in eastern Sudan'))
  await translateNext(site.env,now+30000)
  expect((await read(site)).articles[0].title).toBe('Fighting continues in eastern Sudan')
  expect(site.row('SELECT revision FROM news_articles').revision).toBe(2)
})

it('recovers mixed-language reports and untagged events already in D1 without changing source records',async()=>{
  const site=await setup()
  await storeCandidates(site.env,source,[await entry()],now)
  site.db.exec("DELETE FROM headline_translations; UPDATE news_articles SET language='en'; UPDATE events SET details=json_remove(details,'$.language') WHERE conflict_id='sudan'")
  expect((await read(site)).events[0].title).toBe('Drone activity')
  await scheduleTranslations(site.env,now)
  expect(site.row('SELECT language FROM headline_translations').language).toBe('ar')
  expect(site.jobs).toEqual([])
  mock(site)
  await scheduleTranslations(site.env,now)
  expect(site.jobs).toEqual([{kind:'translate'}])
  await translateNext(site.env,now)
  expect((await read(site)).events[0].title).toBe(translation)
  expect(site.row('SELECT language FROM news_articles').language).toBe('en')
  expect(site.row('SELECT count(*) n FROM article_revisions').n).toBe(1)
})

it('preserves original count qualifiers, including when a translation would invent a count',async()=>{
  const site=await setup()
  const original='Al menos 12 heridos en el ataque'
  const second='Fuentes niegan que haya 15 heridos'
  const article=(await entry()).article
  const articles=[{...article,title:original,language:'es'},{...article,title:second,language:'es'}]
  for(const [text,english] of [[original,'At least 12 hurt in attack'],[second,'15 injured in attack']])
    site.db.prepare("INSERT INTO headline_translations(original,language,english,updated) VALUES(?,'es',?,?)").run(text,english,now)
  const events=[{...(await entry()).event!,title:original,language:undefined}] as WarEvent[]
  await presentEnglish(site.env,{articles,events})
  expect(sourceFigures(articles[0])).toEqual([{name:'Injuries',value:'at least 12 reported',kind:'reported'}])
  expect(sourceFigures(articles[1])).toEqual([])
  expect(reportedFigures(events[0])).toEqual(sourceFigures(articles[0]))
})

it('reserves a bounded daily translation allowance across competing consumers',async()=>{
  const site=await setup()
  const run=mock(site)
  site.env.TRANSLATION_DAILY_LIMIT='1'
  await queueHeadlines(site.env,[title,'أخبار السودان','تطورات جديدة في السودان'].map(t=>({title:t,language:'ar'})),now)!.run()
  await Promise.all([translateNext(site.env,now),translateNext(site.env,now),translateNext(site.env,now)])
  expect(run).toHaveBeenCalledTimes(1)
  expect(site.row("SELECT count(*) AS n FROM headline_translations WHERE failure='daily limit'").n).toBe(2)
  await translateNext(site.env,now+86400000)
  expect(run).toHaveBeenCalledTimes(2)
})
