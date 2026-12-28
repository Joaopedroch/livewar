import {bytes,hex,stmt,type Env} from '../env'
import {dayFloor} from '../../shared/time'
export const opaque=(size=24)=>hex(crypto.getRandomValues(new Uint8Array(size)))
const fromHex=(value:string)=>Uint8Array.from(value.match(/../g)??[],s=>parseInt(s,16))
export function otp(){
  const raw=new Uint32Array(1)
  do{crypto.getRandomValues(raw)}while(raw[0]>=4294000000)
  return String(raw[0]%1000000).padStart(6,'0')
}
export async function proof(env:Env,domain:string,value:string){
  if(!env.ALERT_SECRET||env.ALERT_SECRET.length<32)throw new Error('Missing mail secret')
  const hmac=await crypto.subtle.importKey('raw',bytes(env.ALERT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(await crypto.subtle.sign('HMAC',hmac,bytes('livewar:v1:'+domain+':'+value)))
}
async function addressKey(env:Env){
  const material=fromHex(await proof(env,'key','mailbox'))
  return crypto.subtle.importKey('raw',material,'AES-GCM',false,['encrypt','decrypt'])
}
export async function seal(env:Env,email:string,binding:string){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(binding)},await addressKey(env),bytes(email))
  return hex(iv)+hex(encrypted)
}
export async function open(env:Env,value:string,binding:string){
  const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(value.slice(0,24)),additionalData:bytes(binding)},await addressKey(env),fromHex(value.slice(24)))
  return new TextDecoder().decode(decrypted)
}
export function normalizeEmail(v:unknown){
  if(typeof v!=='string')return null
  const email=v.trim().toLowerCase()
  if(email.length>254||email.includes('..'))return null
  const [user,domain,...extra]=email.split('@')
  if(!domain||!user||extra.length||user.length>64||user.startsWith('.')||user.endsWith('.'))return null
  if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(user))return null
  const labels=domain.split('.')
  if(labels.length<2||labels.at(-1)!.length<2||!labels.every(l=>/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)))return null
  return email
}
export async function permit(env:Env,scope:string,key:string,limit:number,ttl:number,now:number){
  const bucket=await proof(env,scope,key)
  return !!await stmt(env,`INSERT INTO rate_limits(bucket,attempts,until_utc) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_utc<=? THEN 1 ELSE attempts+1 END,
    until_utc=CASE WHEN until_utc<=? THEN excluded.until_utc ELSE until_utc END
    WHERE attempts<? OR until_utc<=? RETURNING 1`,bucket,now+ttl,now,now,limit,now).first()
}
export async function reserve(env:Env,confirmation:boolean,now:number){
  const limit=Math.min(100000,Math.max(0,Math.floor(Number(env.DAILY_EMAIL_LIMIT))||0))
  if(!limit)return false
  const confirmationCap=Math.max(1,Math.floor(limit*.4))
  const cap=confirmation?limit:Math.max(1,Math.floor(limit*.9))
  return !!await stmt(env,`INSERT INTO mail_budget(day_utc,reserved,confirmations) VALUES (?,1,?)
    ON CONFLICT(day_utc) DO UPDATE SET reserved=reserved+1, confirmations=confirmations+excluded.confirmations
    WHERE reserved<? AND (excluded.confirmations=0 OR confirmations<?)
    RETURNING 1`,dayFloor(now),confirmation?1:0,cap,confirmationCap).first()
}

