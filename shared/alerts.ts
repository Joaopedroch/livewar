import cityData from '../data/conflicts/cities.json'
import {monitored} from './catalog'
export type AlertPrefs={conflicts:string[];cityAlerts:boolean;cities:string[]}
export type DeliveryMode='local'|'cloudflare'|'disabled'
export const cities=(cityData as [string,string,number,number][]).map(([country,name,x,y])=>({id:country+':'+name,label:country==='-99'?name:name+' · '+country,name,country,x,y}))
const citySet=new Set(cities.map(c=>c.id)),conflictSet=new Set(monitored.map(c=>c.id))
export const validChoices=(arr:unknown,valid:Set<string>)=>Array.isArray(arr)&&arr.length<=valid.size&&arr.every(i=>typeof i==='string'&&valid.has(i))&&arr.length===new Set(arr).size
export function validatePrefs(p:unknown):p is AlertPrefs{
  if(!p||typeof p!=='object')return false
  const prefs=p as AlertPrefs
  return validChoices(prefs.conflicts,conflictSet)&&validChoices(prefs.cities,citySet)&&prefs.cities.length<=40&&
    Object.keys(prefs).every(k=>k==='conflicts'||k==='cityAlerts'||k==='cities')&&
    typeof prefs.cityAlerts==='boolean'&&(!prefs.cities.length||prefs.cityAlerts)&&
    (prefs.cityAlerts||prefs.conflicts.length>0)
}
export type AlertCategory='conflict'|'city'
export const notificationTitles={conflict:'Major conflict developments',city:'Major city threats'}
export const consentVersion='2026-12-28.3'
export const cityLabel=(id:string)=>cities.find(c=>c.id===id)?.label??''

