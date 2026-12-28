import {Hono} from 'hono'
import {type Context,type Env,json,isLocal,fingerprint,stmt,textBody} from '../env'
import {consentVersion,validatePrefs,type DeliveryMode} from '../../shared/alerts'
import {DAY} from '../../shared/types'
import {normalizeEmail,opaque,otp,permit,proof,reserve,seal} from './security'
import {sendVerification} from './templates'
export const alerts=new Hono<Context>()
export function deliveryMode(env:Env):DeliveryMode{
  if(!env.EMAIL||!env.ALERT_SECRET||env.ALERT_SECRET.length<32)return 'disabled'
  if(isLocal(env)&&env.EMAIL_DELIVERY==='local')return 'local'
  return env.EMAIL_DELIVERY==='cloudflare'&&env.PUBLIC_ORIGIN==='https://livewar.org'&&env.EMAIL_FROM==='alerts@livewar.org'?'cloudflare':'disabled'
}
const failure=(error:string,status=400)=>json({error},status)
const slow=()=>failure('Too many requests. Wait before requesting another code.',429)
const invalid=()=>failure('The code is incorrect, expired or already used. Check your email or request a new code.')
const unavailable=()=>failure('Verification is temporarily unavailable. Try again later.',503)
const ip=(request:Request)=>request.headers.get('CF-Connecting-IP')??'local'
function trusted(request:Request,env:Env){
  const origin=request.headers.get('origin')
  return !origin||origin===env.PUBLIC_ORIGIN||isLocal(env)&&/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)
}
async function requestCode(request:Request,env:Env,data:Record<string,unknown>,now:number){
  const delivery=deliveryMode(env)
  if(delivery==='disabled')return unavailable()
  const email=normalizeEmail(data.email)
  if(!email)return failure('Enter a valid email address.')
  if(data.consent!==consentVersion)return failure('The alert options have changed. Reload the page and review your choices.')
  if(!validatePrefs(data.prefs))return failure('Choose at least one valid alert and agree to receive email.')
  const {conflicts,cityAlerts,cities}=data.prefs
  const prefs=JSON.stringify({conflicts,cityAlerts,cities})
  const identity=await proof(env,'address',email)
  if(!await permit(env,'network',ip(request),10,900000,now)||
    !await permit(env,'cooldown',identity,1,60000,now)||
    !await permit(env,'per-hour',identity,4,3600000,now)||
    !await permit(env,'per-day',identity,8,DAY,now))return slow()
  if(!await reserve(env,true,now))return unavailable()
  const id=opaque(),code=otp()
  const encoded=await seal(env,email,identity)
  // A resend replaces the previous code. Drop its contact data in the same transaction.
  await env.DB.batch([
    stmt(env,`UPDATE signup_attempts SET state=CASE WHEN state IN ('requesting','pending') THEN 'replaced' ELSE state END,
      identity_key=NULL,mailbox=NULL,provider_id=NULL WHERE identity_key=?`,identity),
    stmt(env,`INSERT INTO email_challenges(id,identity_key,mailbox,proof,prefs,consent,requested,expires)
    VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(identity_key) DO UPDATE SET id=excluded.id,mailbox=excluded.mailbox,proof=excluded.proof,
      prefs=excluded.prefs,consent=excluded.consent,requested=excluded.requested,expires=excluded.expires,
      tries=0,completion=NULL,sent=0`,id,identity,encoded,await proof(env,'challenge',id+':'+code),prefs,consentVersion,now,now+600000),
    stmt(env,`INSERT INTO signup_attempts(id,identity_key,mailbox,requested,expires,purge_at,state)
      VALUES(?,?,?,?,?,?,'requesting')`,id,identity,encoded,now,now+600000,now+7*DAY)
  ])
  let result:EmailSendResult
  try{
    result=await sendVerification(env,email,code,data.prefs)
  }catch(error){
    // Never log provider text. It may contain an email address or message content.
    const raw=String((error as {code?:unknown})?.code??'')
    const reason=/^E_[A-Z_]{1,60}$/.test(raw)?raw:'SEND_ERROR'
    await env.DB.batch([
      stmt(env,"UPDATE signup_attempts SET state='failed',error_code=? WHERE id=? AND state='requesting'",reason,id),
      stmt(env,'DELETE FROM email_challenges WHERE id=?',id)
    ])
    return unavailable()
  }
  const ref=result?.messageId
  await env.DB.batch([
    stmt(env,'UPDATE email_challenges SET sent=1 WHERE id=?',id),
    stmt(env,`UPDATE signup_attempts SET state='pending',accepted_at=?,provider_id=?
      WHERE id=? AND state='requesting'`,Date.now(),ref&&/^[a-zA-Z0-9._:-]{1,140}$/.test(ref)?ref:null,id)
  ])
  return json({id,delivery})
}
async function confirm(request:Request,env:Env,data:Record<string,unknown>,now:number){
  if(deliveryMode(env)==='disabled')return unavailable()
  if(typeof data.id!=='string'||!/^[a-f0-9]{48}$/.test(data.id)||typeof data.code!=='string'||!/^\d{6}$/.test(data.code))return invalid()
  if(!await permit(env,'verification-network',ip(request),40,600000,now))return slow()
  const expected=await proof(env,'challenge',data.id+':'+data.code)
  const nonce=opaque(),version=opaque()
  const removal=await fingerprint(await proof(env,'unsubscribe',version))
  // Only the request that set the nonce can commit a subscription. All statements
  // are one D1 transaction, including deletion of the consumed challenge.
  const result=await env.DB.batch([
    stmt(env,`UPDATE email_challenges SET tries=tries+1,completion=CASE WHEN proof=? THEN ? ELSE NULL END
      WHERE id=? AND expires>? AND tries<5 AND sent=1 AND completion IS NULL`,expected,nonce,data.id,now),
    stmt(env,`DELETE FROM subscriptions WHERE identity_key IN (SELECT identity_key FROM email_challenges WHERE id=? AND completion=?)`,data.id,nonce),
    // Migration 0002 requires a value in the retired watermark column. No reader uses it.
    stmt(env,`INSERT INTO subscriptions(identity_key,mailbox,prefs,verified,consent,version,removal,checked,digest_through)
      SELECT identity_key,mailbox,prefs,?,consent,?,?,?,0 FROM email_challenges WHERE id=? AND completion=?`,now,version,removal,now,data.id,nonce),
    stmt(env,'DELETE FROM email_challenges WHERE id=? AND (completion=? OR tries>=5 OR expires<=?)',data.id,nonce,now)
  ])
  return result[2].meta.changes===1?json({verified:true}):invalid()
}
async function unsubscribe(env:Env,token:unknown){
  if(typeof token!=='string'||!/^[\da-f]{64}$/.test(token))return failure('Invalid unsubscribe link.')
  const removal=await fingerprint(token)
  await env.DB.batch([
    stmt(env,'DELETE FROM signup_attempts WHERE identity_key IN (SELECT identity_key FROM subscriptions WHERE removal=?)',removal),
    stmt(env,'DELETE FROM email_challenges WHERE identity_key IN (SELECT identity_key FROM subscriptions WHERE removal=?)',removal),
    stmt(env,'DELETE FROM subscriptions WHERE removal=?',removal)
  ])
  return json({removed:true})
}
alerts.get('/status',c=>json({delivery:deliveryMode(c.env)}))
alerts.post('/:action',async c=>{
  const action=c.req.param('action'),request=c.req.raw,env=c.env
  if(!['request','confirm','unsubscribe'].includes(action))return failure('Unknown action.',404)
  const type=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if(action==='unsubscribe'&&type==='application/x-www-form-urlencoded'){
    const method=await textBody(request,128).catch(()=>'')
    if(method!=='List-Unsubscribe=One-Click')return failure('Invalid request.')
    return unsubscribe(env,new URL(request.url).searchParams.get('token'))
  }
  if(!trusted(request,env)||type!=='application/json')return failure('Invalid request origin or content type.',403)
  let data:Record<string,unknown>
  try{data=JSON.parse(await textBody(request,8192))}catch{return failure('Check the submitted data.')}
  if(!data||typeof data!=='object')return failure('Invalid request.')
  if(action==='unsubscribe')return unsubscribe(env,data.token)
  return action==='confirm'?confirm(request,env,data,Date.now()):requestCode(request,env,data,Date.now())
})

