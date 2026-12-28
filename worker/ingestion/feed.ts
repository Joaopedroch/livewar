import {XMLParser} from 'fast-xml-parser'
import {DAY} from '../../shared/types'
import {readBody,textBody} from '../env'
import type {Source} from './sources'

export type Entry={title:string;description:string;url:string;published:number;updated?:number;observedUpdate?:number;byline?:string}
export type FeedData={rows:Entry[];modified?:string;etag?:string;unchanged?:boolean;latest?:number;queued?:boolean}
type Node=Record<string,unknown>
const array=(v:unknown)=>Array.isArray(v)?v:v?[v]:[]
function value(v:unknown):string{
  if(typeof v==='number'||typeof v==='string')return String(v)
  if(Array.isArray(v))return v.map(value).join(' ')
  if(!v||typeof v!=='object')return ''
  const o=v as Node
  return value(o['#text']??o['#cdata']??o['@_href']??o['@_url'])
}
const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',nbsp:' ',quot:'"',apos:"'",rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…'}
function unescape(s:string){
  return s.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi,(all,key:string)=>{
    if(key[0]!=='#')return entities[key.toLowerCase()]??all
    const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1))
    return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):''
  })
}
export const clean=(v:unknown,max=500)=>unescape(unescape(value(v).slice(0,20000))).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<[^>]{1,2048}>/gi,' ').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max)
export function normalizeURL(raw:string,base?:string){
  if(!raw?.trim()||raw.length>1500)return ''
  try{
    const u=new URL(unescape(raw.trim()),base)
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||u.hostname.endsWith('.local'))return ''
    for(const k of [...u.searchParams.keys()])if(/^(?:utm_|fbclid|gclid|mc_cid|mc_eid)/i.test(k))u.searchParams.delete(k)
    u.hash=''
    return u.href
  }catch{return ''}
}
const zoneClocks=new Map<string,Intl.DateTimeFormat>()
// An RSS item can use a local 12-hour clock even when the channel has an
// explicit offset. Convert within the configured newsroom's time zone.
export function zonedClock(clock:number,zone:string){
  if(!Number.isFinite(clock))return NaN
  const fmt=zoneClocks.get(zone)??new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  zoneClocks.set(zone,fmt)
  const wall=(instant:number)=>Date.parse(fmt.format(instant).replace(' ','T')+'Z')+instant%1000
  let utc=clock
  for(let i=0;i<3;i++){
    const offset=clock-wall(utc)
    if(!offset)return utc
    utc+=offset
  }
  return NaN // The wall time fell in the gap at the spring clock change.
}
function parseDate(date:string,zone?:string){
  const hasZone=/(?:Z|GMT|\b(?!AM\b|PM\b)[A-Z]{2,4}|[+-]\d\d:?\d\d)$/i.test(date)
  if(!hasZone&&zone){
    if(zone.includes('/')){
      const iso=/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(date)
      return zonedClock(Date.parse(iso?date.replace(' ','T')+'Z':date+' UTC'),zone)
    }
    if(/^\d{4}-\d\d-\d\d[ T]/.test(date))return Date.parse(date.replace(' ','T')+zone)
    return Date.parse(date+' '+zone.replace(':',''))
  }
  return Date.parse(date)
}
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,trimValues:true,processEntities:false,removeNSPrefix:true,htmlEntities:false,allowBooleanAttributes:true})
export function parseFeed(xml:string,source:Source,now:number):FeedData{
  if(/<!ENTITY\b|<!DOCTYPE\b|<html[\s>]/i.test(xml.slice(0,2048)))throw new Error('Unsupported feed')
  const root=parser.parse(xml) as Record<string,any>
  const feed=root?.rss?.channel??root?.feed??root?.RDF
  if(!feed)throw new Error('No RSS or Atom content')
  const latestByUrl=new Map<string,Entry>()
  let latest=0,queued=false
  for(const item of array(feed.item??feed.entry).slice(0,250)){
    const title=clean(item.title,245)
    const link=array(item.link).find(q=>typeof q!=='object'||!q['@_rel']||q['@_rel']==='alternate')
    const url=normalizeURL(value(link??item.guid),source.url)
    const published=parseDate(value(item.pubDate??item.published??item.date??item.updated),source.zone)
    if(!title||!url||!Number.isFinite(published)||published>now+5*60000)continue
    const stamp=parseDate(value(item.updated??item.modified),source.zone)
    if(published>now||stamp>now&&stamp<=now+5*60000){queued=true;continue}
    const updated=Number.isFinite(stamp)&&stamp>published&&stamp<=now?stamp:undefined
    const at=updated??published
    latest=Math.max(latest,at)
    if(at<now-7*DAY)continue
    const prior=latestByUrl.get(url)
    if(prior&&(prior.updated??prior.published)>=at)continue
    const description=clean(item.description??item.summary??item.encoded??item.content,700)
    const byline=clean([item.creator,item.author?.name??item.author,item.source?.title??item.source,item.credit],220)
    latestByUrl.set(url,{title,url,published,description,byline,updated})
  }
  if(!latest&&!queued&&array(feed.item??feed.entry).length)throw new Error('Unusable article dates')
  return {rows:[...latestByUrl.values()].sort((a,b)=>(b.updated??b.published)-(a.updated??a.published)),latest,queued}
}
export const userAgent='LiveWar/0.1 (+https://livewar.org/)'
export async function fetchFeed(source:Source,now:number,cache:{etag?:string|null;modified?:string|null}):Promise<FeedData>{
  const headers=new Headers({Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.1','User-Agent':userAgent})
  if(cache.etag)headers.set('If-None-Match',cache.etag)
  if(cache.modified)headers.set('If-Modified-Since',cache.modified)
  const r=await fetch(source.url,{headers,cache:'no-store',signal:AbortSignal.timeout(13500)})
  if(r.status===304)return {rows:[],unchanged:true}
  if(!r.ok)throw new Error('HTTP '+r.status)
  const bytes=await readBody(r,2_000_000)
  const xml=bytes[0]===31&&bytes[1]===139
    ?await textBody(new Response(new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'))),2_000_000)
    :new TextDecoder().decode(bytes)
  const pack=parseFeed(xml,source,now)
  // A near-future article was withheld until its date. Do not send an ETag
  // next time or an unchanged document could keep that article invisible.
  return pack.queued?pack:{...pack,etag:r.headers.get('etag')??undefined,modified:r.headers.get('last-modified')??undefined}
}

