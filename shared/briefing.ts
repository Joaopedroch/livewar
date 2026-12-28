import type {WarEvent} from './types'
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
    detail:'Both governments acknowledged the strike. CBS News places the start at about 02:00 local time.'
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
  }
}
export const claimTabs=Object.entries(havanaClaims)
const outcomes=[
  ['Injuries',/\b((?:at least |more than |up to )?\d{1,3}(?:,\d{3})*|\d{4,6}|one)\s+(?:people\s+|persons?\s+|civilians?\s+)?(?:(?:were|are|reported)\s+)?(?:injured|wounded|hurt|injur(?:y|ies))\b/i],
  ['Deaths',/\b((?:at least |more than |up to )?\d{1,3}(?:,\d{3})*|\d{4,6}|one)\s+(?:people\s+|persons?\s+|civilians?\s+)?(?:(?:were|are|reported)\s+)?(?:dead|killed|deaths?)\b/i]
] as const
export function reportedFigures(e:WarEvent):Fact[]{
  if(e.status!=='reported'||!e.timeBasis||e.title.includes('?')||/\b(?:no|not|never|none|without|false|untrue|may|could|previously|denies|denied|deny|denial|rejects?|rejecting|fears?|feared|between|estimated|reportedly|no more than|less than|around|nearly|over|about|upwards of)\b|\d\s*(?:[.\/–-]|to)\s*\d/i.test(e.title))return []
  const facts:Fact[]=[]
  for(const [name,rx] of outcomes){
    const matches=[...e.title.matchAll(new RegExp(rx,'gi'))]
    if(matches.length!==1)continue
    const n=matches[0][1].toLowerCase()
    facts.push({name,value:(n==='one'?'1':n)+' reported',kind:'reported'})
  }
  return facts
}
export const conciseHeadline=(s:string)=>s.replace(/^(?:(?:breaking news|breaking|live updates?|live|en vivo|en directo|ultim[oa] hora|última hora|direct|updates?)\s*[:|—–-]\s*)+/i,'').replace(/\s*(?:\||—|–|-)\s*(?:live updates?|live|en directo|en vivo)\s*$/i,'').trim()||s
