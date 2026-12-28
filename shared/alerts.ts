import cityData from '../data/conflicts/cities.json'
import {monitored} from './catalog'
export type AlertPrefs={conflicts:string[];global:boolean;cityAlerts:boolean;cities:string[]}
export type DeliveryMode='local'|'cloudflare'|'disabled'
export const cities=(cityData as [string,string,number,number][]).map(([country,name,x,y])=>({id:country+':'+name,label:name+' · '+country,name,country,x,y}))
const citySet=new Set(cities.map(c=>c.id)),conflictSet=new Set(monitored.map(c=>c.id))
export const validChoices=(arr:unknown,valid:Set<string>)=>Array.isArray(arr)&&arr.length<=valid.size&&arr.every(i=>typeof i==='string'&&valid.has(i))&&arr.length===new Set(arr).size
export function validatePrefs(p:unknown):p is AlertPrefs{
  if(!p||typeof p!=='object')return false
  const prefs=p as AlertPrefs
  return validChoices(prefs.conflicts,conflictSet)&&validChoices(prefs.cities,citySet)&&prefs.cities.length<=40&&
    typeof prefs.global==='boolean'&&typeof prefs.cityAlerts==='boolean'&&(!prefs.cities.length||prefs.cityAlerts)&&
    (prefs.global||prefs.cityAlerts||prefs.conflicts.length>0)
}
export const notificationTitles=['Conflict developments','Global summary','Major city threats']
export const consentVersion='2026-12-28.2'
export const cityLabel=(id:string)=>cities.find(c=>c.id===id)?.label??''

