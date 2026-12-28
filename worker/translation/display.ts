import {headlineFigures} from '../../shared/briefing'
import {eventNames,type LinkedArticle,type NewsArticle,type WarEvent} from '../../shared/types'
import {stmt,type Env} from '../env'
import {foreignScript,publisherName,sourceLanguage} from './language'

type Row={original:string;language:string;english:string|null}
type Citation=LinkedArticle&{language?:string}
type Content={articles?:NewsArticle[];events?:WarEvent[];items?:Citation[]}
type Item=WarEvent|NewsArticle|Citation

// Only run on freshly read public response objects, after filtering, evidence
// matching and alert eligibility. This never updates the stored source edition.
// No public request can cause a model call.
export async function presentEnglish(env:Env,content:Content){
  const articles=(content.articles??[]).filter(a=>!a.simulated)
  const events=(content.events??[]).filter(e=>e.status!=='simulated'&&e.status!=='reconstruction'&&e.status!=='dataset')
  const items:Item[]=[...articles,...events,...(content.items??[])]
  if(!items.length)return
  const titles=[...new Set(items.map(item=>item.title))]
  const saved=await stmt(env,`SELECT original,language,english FROM headline_translations
    WHERE original IN (SELECT value FROM json_each(?))`,JSON.stringify(titles)).all<Row>()
  const cache=new Map(saved.results.map(row=>[row.original,row]))
  for(const item of items){
    if('source' in item)item.source=publisherName(item.source)
    else item.publisher=publisherName(item.publisher)
    if('event_type' in item){
      if(item.assessment)item.assessment={...item.assessment,sources:item.assessment.sources.map(s=>({...s,publisher:publisherName(s.publisher)}))}
      if(item.summary&&sourceLanguage(item.summary)!=='en')delete item.summary
      if(item.place&&foreignScript(item.place))delete item.place
      if(foreignScript(item.actor))item.actor='Attribution pending'
    }
    const original=item.title
    const row=cache.get(original)
    // Corroboration can replace a foreign headline with an English event label.
    const normalized='event_type' in item&&(item.status==='corroborated'||!!item.relations)
    const language=row?.language??sourceLanguage(original,normalized?'en':item.language)
    if(language==='en')continue
    const english=row?.english
    const ready=!!english&&!foreignScript(english)
    if('source' in item){
      item.language='en'
      item.translation={from:language,figures:headlineFigures(original,language),...(!ready?{pending:true}:{})}
    }
    // A verified place and event label can be shown while the translation runs.
    // Never use an unrelated previous edition, or fall back to the raw text.
    if(ready)item.title=english
    else if('event_type' in item)item.title=[eventNames[item.event_type],item.place].filter(Boolean).join(' · ')
    else item.title='Translation pending'
  }
}
