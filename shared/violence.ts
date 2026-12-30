import type {WarEvent} from './types'

// UCDP records fighting and attacks on civilians as separate types. News
// reports and milestones carry no such type, so they are never counted as either.
export type Violence='fighting'|'attacks'
export const violenceOf=(e:WarEvent):Violence|undefined=>
  e.event_type==='civilian_attack'?'attacks':e.id.startsWith('ucdp-')?'fighting':undefined
