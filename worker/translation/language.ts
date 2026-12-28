import {eld} from 'eld/extrasmall'
import {eventNames} from '../../shared/types'

// Some publishers alternate languages on the same RSS endpoint. ELD is less
// reliable on short names, so keep the desk language unless the text gives us
// stronger evidence. A foreign script always beats an English feed tag.
const nonLatin=/[^\p{Script=Latin}\p{M}\p{Script=Common}\p{Script=Inherited}]/u
const labels=new Set<string>(Object.values(eventNames))
const latin=new Set(['es','pt','it','fr','de','nl','pl','tr','ro','vi','id','sw','hr','sq','cs','da','fi','no','sv'])
export const foreignScript=(s:string)=>nonLatin.test(s)
export function sourceLanguage(text:string,declared='en'){
  const hint=declared.toLowerCase().split(/[-_]/)[0]||'en'
  if(/\p{Script=Arabic}/u.test(text))return hint==='fa'||hint==='ur'?hint:/[پچژگکی]/u.test(text)?'fa':'ar'
  if(/\p{Script=Cyrillic}/u.test(text))return hint==='uk'||/[іїєґ]/iu.test(text)?'uk':'ru'
  if(foreignScript(text)){
    const lang=eld.detect(text).language
    return lang&&lang!=='en'?lang:'und'
  }
  // Our own structured-feed captions are English labels plus a place name.
  if(labels.has(text.split(' · ',1)[0]))return 'en'
  if(text.length<9)return hint
  const result=eld.detect(text)
  if(hint!=='en'){
    const scores=result.getScores()
    return result.language==='en'&&result.isReliable()&&scores.en-(scores[hint]??0)>.2?'en':hint
  }
  if(!latin.has(result.language)||!result.isReliable())return 'en'
  const scores=result.getScores()
  return scores[result.language]-(scores.en??0)>.11?result.language:'en'
}

// Preserve the identity of each outlet, including historical records stored
// under the publisher's native spelling. Never translate a URL or feed ID.
const names=new Map(Object.entries({
  'Українська правда':'Ukrainska Pravda','Укрінформ':'Ukrinform','Медуза':'Meduza',
  'Новая газета Европа':'Novaya Gazeta Europe','الجزيرة':'Al Jazeera Arabic',
  'France 24 Français':'France 24 French','France 24 Español':'France 24 Spanish',
  'RFI en español':'RFI Spanish','RFI Américas':'RFI Americas','DW Español':'DW Spanish',
  'Agencia Cubana de Noticias':'Cuban News Agency','Agência Brasil':'Brazil Agency',
  'Agence Nigérienne de Presse':'Niger Press Agency','Noticias ONU':'UN News Spanish'
}))
export function publisherName(name:string){
  return name.split(' · ').map(s=>names.get(s)??(foreignScript(s)?'News source':s)).join(' · ')
}
