import {it,expect,vi,afterEach} from 'vitest'
import {fixture} from './fixture'
import {alerts,deliveryMode} from '../worker/alerts/subscriptions'
import {consentVersion} from '../shared/alerts'
import {majorCity,eligible,planAlerts,deliver,purgeSignups} from '../worker/alerts/dispatch'
import type {WarEvent} from '../shared/types'
import {open,reserve} from '../worker/alerts/security'
import {DAY} from '../shared/types'
import {eventStatement} from '../worker/storage'

type Sandbox=Awaited<ReturnType<typeof fixture>>
const prefs={conflicts:['ukraine'],global:true,cityAlerts:true,cities:['UA:Kyiv']}
const details={email:'reader@example.invalid',consent:consentVersion,prefs}
const post=(f:Sandbox,path:string,data:unknown,origin=f.env.PUBLIC_ORIGIN)=>alerts.request('/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)},f.env)
async function challenge(f:Sandbox) {
  const request=await post(f,'request',details)
  expect(request.status).toBe(200)
  const {id}=await request.json() as {id:string}
  const code=f.mails.at(-1)?.text.match(/\b\d{6}\b/)?.[0]!
  expect(code).toMatch(/^\d{6}$/)
  expect(id).toHaveLength(48)
  return {id,code}
}
const time=Date.parse('2026-12-28T07:56:00Z')
const sample:WarEvent={id:'fixture-1',conflictId:'ukraine',actor:'Attribution pending',title:'A report <b>from Kyiv</b>',event_type:'airstrike',unit_type:'strike',coordinates:[30.5,50.5],place:'Kyiv',precisionKm:25,confidence:.82,precision:'minute',source:'Fixture',source_urls:['https://one.example/article','https://two.example/article'],timestamp:time,status:'corroborated'}
afterEach(()=>vi.useRealTimers())
it('requires explicit consent, eligible conflicts, trusted origin and mail configuration',async()=>{
  const f=await fixture()
  expect((await post(f,'request',{...details,consent:''})).status).toBe(400)
  expect((await post(f,'request',{...details,prefs:{...prefs,conflicts:['strait']}})).status).toBe(400)
  expect((await post(f,'request',details,'https://other.invalid')).status).toBe(403)
  f.env.ALERT_SECRET=''
  expect(deliveryMode(f.env)).toBe('disabled')
  expect((await post(f,'request',details)).status).toBe(503)
  expect(f.mails).toHaveLength(0)
})
it('stores neither plaintext mailbox nor code and permits one successful use under contention',async()=>{
  const f=await fixture(),check=await challenge(f)
  expect(f.count('subscriptions')).toBe(0)
  const db=f.row('SELECT * FROM email_challenges')
  expect(db.mailbox).not.toContain(details.email)
  expect(db.proof).not.toBe(check.code)
  expect((await post(f,'request',details)).status).toBe(429)
  const wrong=check.code==='000000'?'111111':'000000'
  expect((await post(f,'confirm',{...check,code:wrong})).status).toBe(400)
  const statuses=await Promise.all([post(f,'confirm',check),post(f,'confirm',check)])
  expect(statuses.map(r=>r.status).sort()).toEqual([200,400])
  expect(f.count('email_challenges')).toBe(0)
  expect(f.count('subscriptions')).toBe(1)
  expect(f.row('SELECT * FROM signup_attempts')).toMatchObject({state:'confirmed',tries:2,identity_key:null,mailbox:null,provider_id:null})
})
it('invalidates an expired or exhausted challenge',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(time)
  const f=await fixture(),check=await challenge(f)
  vi.setSystemTime(time+600000)
  expect((await post(f,'confirm',check)).status).toBe(400)
  const second=await challenge(f)
  for(let i=0;i<5;i++)await post(f,'confirm',{id:second.id,code:second.code==='012345'?'543210':'012345'})
  expect((await post(f,'confirm',second)).status).toBe(400)
  expect(f.count('subscriptions')).toBe(0)
})
it('checks uncertainty, sources, name and current status before including city reports',()=>{
  expect(majorCity(sample)).toBe('UA:Kyiv')
  for(const changes of [{status:'disputed'},{status:'reported'},{conflictId:'strait'},{confidence:.3},{place:'Lviv'},{coordinates:null},{source_urls:['https://one.example']}])expect(majorCity({...sample,...changes} as WarEvent)).toBeUndefined()
  expect(eligible(prefs,[{e:sample,verified:time}],time,time,time+1,time+1).size).toBe(0)
})
it('queues the three categories once, rechecks status, and honors one-click unsubscribe',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(time-1000)
  const f=await fixture()
  expect((await post(f,'confirm',await challenge(f))).status).toBe(200)
  const changed:WarEvent={...sample,id:'fixture-2',event_type:'territorial_capture',unit_type:null}
  for(const e of [sample,changed]){
    await eventStatement(f.env,e,time).run()
    f.db.prepare('UPDATE events SET corroborated_at=? WHERE id=?').run(time,e.id)
  }
  vi.setSystemTime(time+5*60000)
  await planAlerts(f.env,Date.now())
  await planAlerts(f.env,Date.now()+1)
  expect(f.count('deliveries')).toBe(3)
  for(const j of f.jobs)if(j.kind==='deliver')await deliver(f.env,j.id)
  expect(f.mails).toHaveLength(4)
  expect(f.mails.slice(1).map(m=>m.subject)).toEqual(expect.arrayContaining(['LiveWar | Reports near a major city','LiveWar | Global conflict summary','LiveWar | Conflict developments']))
  const mail=f.mails.at(-1)!
  expect(mail.to).toBe(details.email)
  expect(mail.html).toContain('/russia-ukraine-102')
  expect(mail.html).toContain('&lt;b&gt;')
  const url=mail.headers!['List-Unsubscribe'].slice(1,-1).replace(f.env.PUBLIC_ORIGIN+'/api/alerts','')
  const unsub=await alerts.request(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'List-Unsubscribe=One-Click'},f.env)
  expect(unsub.status).toBe(200)
  expect(f.count('subscriptions')).toBe(0)
  expect(f.count('deliveries')).toBe(0)
})
it('limits all concurrent mail categories together to 200 per UTC day and resets at midnight',async()=>{
  const f=await fixture()
  f.env.DAILY_EMAIL_LIMIT='400'
  const results=await Promise.all(Array.from({length:230},(_,i)=>reserve(f.env,i%2===0,time)))
  expect(results.filter(Boolean)).toHaveLength(200)
  expect(f.row('SELECT * FROM mail_budget')).toMatchObject({reserved:200,confirmations:100})
  expect(await reserve(f.env,false,Date.parse('2026-12-28T23:59:59Z'))).toBe(false)
  expect(await reserve(f.env,true,Date.parse('2026-12-29T00:00:00Z'))).toBe(true)
})
it('keeps only encrypted contact data after code expiration and erases diagnostics on day seven',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(time)
  const f=await fixture(),check=await challenge(f)
  const data=f.row('SELECT * FROM signup_attempts')
  expect(data.state).toBe('pending')
  expect(data.mailbox).not.toContain('@')
  expect(data).not.toHaveProperty('proof')
  expect(await open(f.env,String(data.mailbox),String(data.identity_key))).toBe(details.email)
  vi.setSystemTime(time+600000)
  await purgeSignups(f.env,Date.now())
  expect(f.count('email_challenges')).toBe(0)
  expect(f.row('SELECT * FROM signup_attempts')).toMatchObject({state:'expired',mailbox:data.mailbox})
  expect((await post(f,'confirm',check)).status).toBe(400)
  await planAlerts(f.env,time+DAY)
  expect(f.count('subscriptions')).toBe(0)
  expect(f.mails).toHaveLength(1)
  await purgeSignups(f.env,time+7*DAY)
  expect(f.count('signup_attempts')).toBe(0)
})
it('anonymizes replaced requests and never restores old codes after five failures',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(time)
  const f=await fixture(),a=await challenge(f)
  vi.setSystemTime(time+61000)
  const b=await challenge(f)
  expect((await post(f,'confirm',a)).status).toBe(400)
  expect(f.row("SELECT * FROM signup_attempts WHERE state='replaced'")).toMatchObject({mailbox:null,identity_key:null})
  for(let i=0;i<5;i++)await post(f,'confirm',{id:b.id,code:b.code==='000000'?'111111':'000000'})
  expect(f.count('email_challenges')).toBe(0)
  expect(f.row("SELECT * FROM signup_attempts WHERE state='locked'")).toMatchObject({tries:5})
})
it('preserves a safe provider code on failure and never stores the provider error message',async()=>{
  const f=await fixture()
  f.env.EMAIL!.send=async()=>{throw Object.assign(new Error(details.email),{code:'E_DAILY_LIMIT_EXCEEDED'})}
  expect((await post(f,'request',details)).status).toBe(503)
  expect(f.count('email_challenges')).toBe(0)
  expect(f.count('subscriptions')).toBe(0)
  const attempt=f.row('SELECT * FROM signup_attempts')
  expect(attempt).toMatchObject({state:'failed',error_code:'E_DAILY_LIMIT_EXCEEDED'})
  expect(JSON.stringify(attempt)).not.toContain(details.email)
})
it('enables the production sender only at the configured origin',async()=>{
  const {env}=await fixture()
  env.EMAIL_DELIVERY='cloudflare'
  expect(deliveryMode(env)).toBe('disabled')
  env.PUBLIC_ORIGIN='https://livewar.org'
  expect(deliveryMode(env)).toBe('cloudflare')
  env.EMAIL_FROM='test@example.invalid'
  expect(deliveryMode(env)).toBe('disabled')
})
