import {useMemo} from 'react'
import {archive,monitored} from '../../shared/catalog'
import {coversDay} from '../../shared/era'
import {dateOf} from '../../shared/time'
import type {Conflict} from '../../shared/types'
import {useStore} from './store'

const regions=new Intl.DisplayNames(['en'],{type:'region'})
const searchText=new Map([...archive,...monitored].map(c=>[
  c.id,[c.name,c.label,c.region,...c.parties,...c.keywords,...c.flags.map(f=>regions.of(f.toUpperCase()))].join(' ').toLowerCase()
]))
export const matchesConflict=(c:Conflict,query:string)=>searchText.get(c.id)!.includes(query.trim().toLowerCase())

// Picking a date narrows the completed catalog. Active conflicts have their
// own view, even when they started before the selected day.
export function archiveRows(day:number|null,query=''){
  const wars=day===null?archive:archive.filter(c=>coversDay(c,day))
  return query.trim()?wars.filter(c=>matchesConflict(c,query)):wars
}
export function useArchiveRows(){
  const day=useStore(s=>s.archiveDate),query=useStore(s=>s.query)
  return useMemo(()=>archiveRows(day,query),[day,query])
}
export function archivePeriod(c:Conflict){
  if(c.shortOperation)return dateOf(c.start)+' · 1 day'
  return dateOf(c.start)+' – '+dateOf(c.end!)
}
