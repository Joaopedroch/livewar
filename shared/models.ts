import type {EventType,Model,WarEvent} from './types'

// A report can name the equipment involved. Only news records are read: datasets
// use generic labels, and archive packs and simulations choose their own model.
type Rule={model:Model;types:EventType[];words:RegExp}
export const reportRules:Rule[]=[
  {model:'convoy',types:['humanitarian'],words:/\bconvoys?\b|\baid (?:trucks?|lorr(?:y|ies))\b/i},
  {model:'submarine',types:['naval_patrol'],words:/\bsubmarines?\b/i},
  {model:'sam',types:['airstrike','drone','base'],words:/\bair[- ]defen[cs]es?\b|\bsurface-to-air\b|\banti-aircraft\b|\bintercept/i},
  {model:'fortification',types:['troop_movement','territorial_capture','clash','base'],words:/\btrench(?:es)?\b|\bfortif|\bbunkers?\b|\bdefensive lines?\b|\bdragon'?s teeth\b/i},
  {model:'mlrs',types:['artillery','airstrike'],words:/\brocket launchers?\b|\bmultiple[- ]rocket\b|\bMLRS\b|\bHIMARS\b|\bGrad\b|\brocket (?:fire|salvos?|barrages?)\b/i},
  {model:'missile',types:['airstrike'],words:/\bmissiles?\b/i},
  {model:'smoke',types:['airstrike','artillery','drone'],words:/\bsmoke\b|\bblaze\b|\bon fire\b|\bfire broke out\b|\bcaught fire\b|\bburning\b/i}
]
const reports=new Set<WarEvent['status']>(['reported','corroborated','disputed'])

// Match the qualification to the action in the same clause. "No rocket fire"
// is different from "no injuries after rocket fire". Preserve curated models.
const action=/\b(?:missiles?|rockets?|drones?|uavs?|air[- ]?strikes?|strik(?:es?|ing)|attacks?|bomb(?:ing|s)?|raids?|shelling|gunfire|artillery|convoys?|submarines?|trenches|intercept\w*|launch\w*|himars|mlrs|air defen[cs]es?)\b/i
const qualifier=/\b(?:brac(?:es?|ing|ed) for|prepar(?:es?|ing|ed)|plans?|planning|possibl[ey]|potential|imminent|threat\w*|fears?|risk of|warn\w* (?:of|about|that)|den(?:y|ies|ied|ying)|rules? out|might|could|would|may|did not|didn['’]t|never|no(?: evidence of)?)\b/i
const outcome=/\b(?:casualties|deaths?|injur\w*|victims?|damage|wounded|fatalities|harm|losses|killed)\b/i
export function qualifiedReport(e:WarEvent){
  if(e.model||!reports.has(e.status))return false
  const text=e.title+' '+(e.summary??'')
  if(!action.test(text))return false
  return [e.title,e.summary??''].some(line=>line.split(/[.!?;,:–—]/).some(clause=>{
    const cue=qualifier.exec(clause)
    if(cue){
      const after=clause.slice(cue.index+cue[0].length).trim().split(/\s+/).slice(0,7).join(' ')
      const at=after.search(action)
      if(at>=0&&!outcome.test(after.slice(0,at)))return true
    }
    return action.test(clause)&&/\b(?:did not|didn['’]t|never) (?:happen|occur|take place|launch|strike|hit|fire)|\b(?:strikes?|attacks?|raids?) (?:are |is |was |were )?(?:denied|expected|possible|planned|ruled out)\b/i.test(clause)
  }))
}
function matchReport(e:WarEvent):Model|null{
  if(e.model||!reports.has(e.status))return null
  const text=e.title+' '+(e.summary??'')
  return reportRules.find(r=>r.types.includes(e.event_type)&&r.words.test(text))?.model??null
}
export const reportModel=(e:WarEvent)=>qualifiedReport(e)?null:matchReport(e)
// The model drawn for an event, or null when it stays a map pin.
export const modelOf=(e:WarEvent):Model|null=>qualifiedReport(e)?null:e.model??matchReport(e)??e.unit_type
