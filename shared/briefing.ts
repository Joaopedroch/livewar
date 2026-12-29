import {localCounts} from './counts'
import {dayFloor,editionAt} from './time'
import type {WarEvent,NewsArticle} from './types'
export type Fact={name:string;value:string;kind?:'corroborated'|'disputed'|'reported'}
type Claim={
  label:string; fact:Fact; by?:string; detail:string
  sides?:{flag:string;party:string;account:string}[]
}
// Curated values belong to the cited event and its reporting date. They are never
// accumulated across articles or inferred from the number of sources.
export const havanaClaims:Record<string,Claim>={
  'cuba-onset':{
    label:'Strike',fact:{name:'Strike',value:'US airstrike'},by:'Havana port',
    detail:'Both governments acknowledged the strike. The US briefing places the order at 06:25 UTC and impact at 06:57 UTC.'
  },
  'cuba-us-statement':{
    label:'Purpose',fact:{name:'Purpose',value:'Disputed',kind:'disputed'},
    detail:'Washington described the target as an offensive weapons program. Havana denies having one.',
    sides:[{flag:'us',party:'United States',account:'Targeted a drone and missile program.'},{flag:'cu',party:'Cuba',account:'Denies having an offensive program.'}]
  },
  'cuba-impact':{
    label:'Injuries',fact:{name:'Injuries',value:'1 reported',kind:'reported'},by:'Cuban presidency',
    detail:'President Miguel Díaz-Canel reported one person wounded.'
  },
  'cuba-relations':{
    label:'Diplomacy',fact:{name:'Diplomatic ties',value:'Cuba announced a break'},by:'Cuban foreign minister',
    detail:'Bruno Rodríguez announced the decision.'
  },
  'cuba-contact-denial':{
    label:'Contact',fact:{name:'Official contact',value:'Disputed',kind:'disputed'},
    detail:'The two governments gave conflicting accounts.',
    sides:[{flag:'us',party:'United States',account:'Trump said Rubio spoke with Cuban officials.'},{flag:'cu',party:'Cuba',account:'Rodríguez denied any contact.'}]
  }
}
export const claimTabs=Object.entries(havanaClaims)

// Only quote counts explicitly linked to an outcome. Keep limitations and
// denials in the original headline instead of inventing a cumulative toll.
const count=String.raw`((?:at least |more than |up to )?(?:\d{1,3}(?:,\d{3})+|\d{1,6}|one))`
const subject=String.raw`(?:\s+(?:people|persons?|civilians?))?(?:\s+(?:were|are|reported))?`
const outcomes=[
  ['Injuries','(?:injured|wounded|hurt|injur(?:y|ies))','(?:injures?|wounds?|injuring|wounding)'],
  ['Deaths','(?:dead|killed|deaths?)','(?:kills?|killing)']
].map(([name,noun,verb])=>({name,rx:new RegExp('\\b(?:'+count+subject+'\\s+'+noun+'|'+verb+'\\s+'+count+'\\s+(?:people|persons?|civilians?))\\b','gi')}))
const ambiguous=/[?¿~≈<>≥≤%]|\b(?:no|not|never|none|without|false|untrue|may|could|previously|denies|denied|deny|denial|rejects?|rejecting|fears?|feared|between|estimated|estimates?|reportedly|no more than|less than|fewer than|around|nearly|over|about|upwards of|roughly|approximately|possible|possibly|suspected|potential|potentially|likely|unconfirmed|disputed|alleged|allegedly|retracts?|retracted|correction|corrected|rumou?rs?|hoax|unverified|either|or|might|would|if|including|among|actually|as many as|as few as)\b|\d\s*(?:[.\/–—-]|to|of|in)\s*\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:in|of|to)\s+\d|\d,\d{1,2}\b|\d\s+\d/i
export function headlineFigures(title:string,language='en'):Fact[]{
  const lang=language.split('-')[0]
  if(lang!=='en')return localCounts(title,lang)
  if(ambiguous.test(title))return []
  const facts:Fact[]=[]
  for(const {name,rx} of outcomes){
    const matches=[...title.matchAll(rx)]
    if(matches.length!==1)continue
    const n=(matches[0][1]??matches[0][2]).toLowerCase().replace(/\bone$/,'1')
    facts.push({name,value:n+' reported',kind:'reported'})
  }
  return facts
}
export function sourceFigures(item:NewsArticle|WarEvent):Fact[]{
  return item.translation?.figures??headlineFigures(item.title,item.language)
}
export function reportedFigures(e:WarEvent):Fact[]{
  return e.status==='reported'&&(e.timeBasis==='publication'||e.timeBasis==='observation')?sourceFigures(e):[]
}

// Remove coverage labels, never an attribution, denial, question or estimate.
// Keep the full English headline on expansion.
export function conciseHeadline(s:string){
  const short=s.trim().replace(/^(?:🔴\uFE0F?\s*)/u,'')
    .replace(/^(?:(?:breaking news|breaking|(?:watch )?live(?: updates?)?|en vivo|en directo?|ao vivo|[úu]ltim[oa] hora|direct|updates?)\s*[:|—–-]\s*)+/i,'')
    .replace(/^(.*[a-záéíóúñ]\b)\s+(?:Imagen de (?:la|el|las|los) |Foto de archivo|Image credit:|Photo caption:).+\.$/u,'$1')
    .replace(/^en direct,\s+([^:]{1,36})\s*:\s*/i,'$1 · ')
    .replace(/^[\p{L}\d .'’-]{2,52}(?:(?:,?\s+)(?:live updates?|en vivo|en directo|ao vivo)|-News)\s*[:|—–]\s*(?=.{14,})/iu,'')
    .replace(/\s*(?:\||—|–|-|;)\s*(?:live updates?|live|en directo|en vivo|ao vivo|acompanhe|suivez le direct)\s*$/i,'').trim()
  return short||s
}

// Only link a report to the reviewed claim it supports. Background references to
// the opening strike and opposing responses stay out of the group summary.
function specificClaim(a:NewsArticle){
  const claims=a.claimIds?.filter(id=>id!=='cuba-onset')??[]
  if(a.origin&&/^(statement|wire):/.test(a.origin)&&claims.length===1&&a.role!=='context')return claims[0]
}
export function reportKey(a:NewsArticle){
  const claim=specificClaim(a)
  if(!claim)return a.id
  const figures=sourceFigures(a).map(f=>f.name+f.value).join('|')
  return [a.conflictId,dayFloor(editionAt(a)),a.origin,claim,figures].join('|')
}
export function commonHeadline(lead:NewsArticle,events:WarEvent[]){
  const id=specificClaim(lead)
  const reviewed=id?.startsWith('cuba-')&&lead.conflictId==='cuba'&&events.find(e=>e.id===id&&e.conflictId===lead.conflictId)
  if(!reviewed)return conciseHeadline(lead.title)
  if(id==='cuba-us-statement'&&reviewed.status==='disputed')return 'US cites weapons program. Cuba denies it.'
  if(reviewed.status==='disputed')return conciseHeadline(lead.title)
  if(id==='cuba-relations')return 'Cuba announces diplomatic break with US'
  if(id==='cuba-impact')return conciseHeadline(lead.title)
  return reviewed.title
}
export function reportLabel(lead:NewsArticle,otherCount:number){
  if(!otherCount)return lead.source
  if(specificClaim(lead))return lead.origin!.split(':')[1]+' · '+(otherCount+1)+' reports'
  return lead.source+' · '+(otherCount+1)+' editions'
}

// A publisher may post the same story to its national and regional feeds.
// Keep every link. A repeated title or URL must never unite independent desks.
function editionKeys(a:NewsArticle){
  if(!a.group||a.simulated||a.translation?.pending)return [a.id]
  const at=editionAt(a)
  const title=conciseHeadline(a.title).normalize('NFC').toLowerCase().replace(/\s+/g,' ')
  const family=[a.conflictId,a.group,a.origin,a.role,a.translation?.from??a.language,[...(a.claimIds??[])].sort(),[...(a.subjects??[])].sort()]
  const keys=[JSON.stringify([...family,dayFloor(at),title])]
  // Permit modest edits to English regional headlines only at the exact same
  // revision, with the same substantive slug, lead words and no changed figures.
  if(a.translation||a.language!=='en'||ambiguous.test(title)||/\p{N}|\b(?:new|again|another|second|one|two|three|four|five|six|seven|eight|nine|ten|additional|extra|denies|didn.t|won.t|isn.t|aren.t|cannot|can.t|cancelled|reversed|resum\w*|lifted|reopened|retracted|updated)\b/u.test(title))return keys
  let path:URL
  try{path=new URL(a.url)}catch{return keys}
  const slug=path.pathname.split('/').filter(Boolean).at(-1)
  const words=title.match(/[\p{L}]+/gu)
  if(slug&&slug.length>=18&&/^(?:[a-z0-9]+-){3,}[a-z0-9]+(?:\.html?)?$/i.test(slug)&&words&&words.length>=8){
    keys.push(JSON.stringify([...family,at,path.host,slug,words.slice(0,5),words.slice(-3)]))
    // CBS declares the national /news/ URL canonical for regional copies.
    // These can have different endings despite identical issue and edit times.
    if(a.group==='cbs'&&path.hostname==='www.cbsnews.com'&&!path.search&&
      /^\/(?:[a-z-]+\/)?news\/[^/]+\/?$/.test(path.pathname)&&a.origin?.startsWith('statement:')&&a.claimIds?.length===1){
      const lead=title.replace(/\bu\.s\./g,'us').replace(/\bus military\b/g,'us').match(/\p{L}+/gu)
      if(lead&&lead.length>=5)keys.push(JSON.stringify([...family,at,path.host,slug,a.published,lead.slice(0,5)]))
    }
  }
  return keys
}
export function groupedReports(articles:NewsArticle[],perspective:string){
  type Group={lead:NewsArticle;related:NewsArticle[]}
  const groups:Group[]=[]
  const index=new Map<string,Group>()
  const seen=new Set<string>()
  for(const a of articles){
    if(perspective!=='All perspectives'&&a.perspective!==perspective||seen.has(a.id))continue
    seen.add(a.id)
    const claim=specificClaim(a)
    const keys=claim?[reportKey(a)]:editionKeys(a)
    const previous=keys.map(key=>index.get(key)).find(Boolean)
    if(previous){
      // Prefer the national link for simultaneous editions. A newer lead always wins.
      const lead=previous.lead
      if(!claim&&editionAt(a)===editionAt(lead)&&a.url.length<lead.url.length){
        previous.lead=a
        previous.related.unshift(lead)
      }else previous.related.push(a)
    }else{
      const group={lead:a,related:[]}
      groups.push(group)
      for(const key of keys)index.set(key,group)
    }
  }
  return groups
}
