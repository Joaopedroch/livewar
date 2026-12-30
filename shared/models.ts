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

export function reportModel(e:WarEvent):Model|null{
  if(e.model||!reports.has(e.status))return null
  const text=e.title+' '+(e.summary??'')
  return reportRules.find(r=>r.types.includes(e.event_type)&&r.words.test(text))?.model??null
}
// The model drawn for an event, or null when it stays a map pin.
export const modelOf=(e:WarEvent):Model|null=>e.model??reportModel(e)??e.unit_type
