import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react'
import {BellRing,Check,ChevronLeft,MailCheck,X} from 'lucide-react'
import {monitored} from '../../shared/catalog'
import {cities,cityLabel,consentVersion,notificationTitles,validatePrefs,type AlertCategory,type DeliveryMode} from '../../shared/alerts'
import {store,useStore} from '../app/store'
import {Tick} from './Shared'
import {SearchSelect,type PickOption} from './SearchSelect'

const regions=new Intl.DisplayNames(['en'],{type:'region'})
const country=(code:string)=>/^[a-z]{2}$/i.test(code)?regions.of(code.toUpperCase()):undefined
const wars:PickOption[]=monitored.map(c=>({
  id:c.id,label:c.name,flags:c.flags,
  keywords:[c.region,...c.parties,...c.flags,...c.flags.map(country),...c.keywords].join(' ')
})).sort((a,b)=>a.label.localeCompare(b.label))
const towns:PickOption[]=cities.map(({id,name,country:code})=>{
  const detail=country(code)
  return {id,label:name,detail,flags:detail?[code.toLowerCase()]:[],keywords:code}
})
const post=async(path:string,body:unknown)=>{
  const response=await fetch('/api/alerts/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const payload=await response.json().catch(()=>({})) as {error?:string;id?:string;delivery?:DeliveryMode}
  if(!response.ok||payload.error)throw new Error(payload.error||'The alert service is unavailable. Try again later.')
  return payload
}
function Choices({city=false,value,change}:{city?:boolean;value:string[];change:(ids:string[])=>void}){
  const items=city?towns:wars
  const choices=items.filter(o=>!value.includes(o.id))
  const title=city?'Add a city (optional)':'Choose a conflict'
  const full=city&&value.length>=40
  return <div className="alert-select">
    {!full&&choices.length>0&&<SearchSelect label={title} options={choices}
      placeholder={value.length?(city?'Add another city':'Add another conflict'):title}
      search={city?'City or country':'Search conflicts'} onChange={id=>change([...value,id])}/>}
    {!!value.length&&<div className="chips">{value.map(id=>{
      const label=city?cityLabel(id):items.find(v=>v.id===id)?.label
      return <button key={id} type="button" aria-label={'Remove '+label} onClick={()=>change(value.filter(v=>v!==id))}>{label}<X size={12}/></button>
    })}</div>}
    {full&&<button type="button" className="link" onClick={()=>change([])}>Clear selected cities</button>}
  </div>
}
function Choice({on,toggle,category,children,body}:{on:boolean;toggle:()=>void;category:AlertCategory;children:ReactNode;body:string}){
  const title=notificationTitles[category]
  return <div className={'choice '+(on?'checked':'')}>
    <button type="button" role="checkbox" aria-label={title} aria-checked={on} onClick={toggle}>
      <Tick on={on}/><span><b>{title}</b><small>{body}</small></span></button>
    {on&&children}
  </div>
}
export function AlertForm({remove}:{remove:boolean}){
  const c=useStore(s=>s.selected)
  const pre=c?.mode==='monitored'?c.id:undefined
  const [delivery,setDelivery]=useState<DeliveryMode|null>(null)
  const [specific,setSpecific]=useState(true),[cityAlerts,setCityAlerts]=useState(false)
  const [conflicts,setConflicts]=useState<string[]>(pre?[pre]:[]),[locations,setLocations]=useState<string[]>([])
  const [email,setEmail]=useState(''),[agreed,agree]=useState(false),[code,setCode]=useState(''),[id,setId]=useState(''),[busy,setBusy]=useState(false),[remaining,setRemaining]=useState(0)
  const [error,setError]=useState(''),[done,setDone]=useState(false)
  const [token]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('token')??'')
  const otp=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    if(remove){history.replaceState(null,'','/unsubscribe');return}
    const abort=new AbortController()
    fetch('/api/alerts/status',{signal:abort.signal}).then(r=>r.json() as Promise<{delivery:DeliveryMode}>).then(res=>setDelivery(res.delivery)).catch(()=>setDelivery('disabled'))
    return ()=>abort.abort()
  },[remove])
  useEffect(()=>{
    if(remaining<=0)return
    const handle=setTimeout(()=>setRemaining(t=>Math.max(0,t-1)),1000)
    return ()=>clearTimeout(handle)
  },[remaining])
  useEffect(()=>{if(id){otp.current?.focus();otp.current?.closest('.dialog-content')?.scrollTo(0,0)}},[id])
  const prefs={conflicts:specific?conflicts:[],cityAlerts,cities:cityAlerts?locations:[]}
  const submit=async(e?:FormEvent)=>{
    e?.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{
      if(remove){await post('unsubscribe',{token});setDone(true)}
      else if(id&&e){await post('confirm',{id,code});setDone(true)}
      else{
        if(specific&&!conflicts.length)throw new Error('Choose a conflict to follow.')
        if(!validatePrefs(prefs))throw new Error('Choose at least one alert category.')
        if(!agreed)throw new Error('Confirm that you want these emails.')
        const result=await post('request',{email,prefs,consent:consentVersion})
        if(!result.id)throw new Error('The verification service is unavailable.')
        setId(result.id);setCode('');setRemaining(60)
      }
    }catch(error){setError(error instanceof Error?error.message:'Try again in a moment.')}
    finally{setBusy(false)}
  }
  const problem=error&&<p role="alert" className="form-error">{error}</p>
  if(done)return <div className="result" role="status"><span><Check size={25}/></span><h2>{remove?'Unsubscribed':'Email verified'}</h2><p>{remove?'No further alerts will be sent for this subscription.':delivery==='local'?'Your preferences are saved in this local test environment. No email will leave this machine.':'Your email alert preferences are saved. Each alert includes a link to unsubscribe.'}</p><button className="solid" onClick={()=>store().set({section:null})}>Done</button></div>
  if(remove)return <form onSubmit={submit} className="alert-form"><p>Unsubscribe this address from all LiveWar email alerts?</p>{problem}<button className="solid" disabled={busy}>Unsubscribe</button></form>
  if(id)return <form className="alert-form verify" onSubmit={submit}>
    <MailCheck size={32}/><h3>Verify your email</h3>
    <p>{delivery==='local'?'Local preview saved in the Wrangler test inbox for ':'Enter the code we sent to '}<b>{email}</b>. The code expires in 10 minutes.</p>
    <label htmlFor="otp">Six-digit code</label>
    <input id="otp" ref={otp} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} required placeholder="000000"/>
    {problem}
    <button className="solid" disabled={busy||code.length!==6}>{busy?'Checking…':'Verify and save'}</button>
    <div className="row-between"><button type="button" className="link" onClick={()=>{setId('');setCode('');setError('')}}><ChevronLeft size={14}/>Edit choices</button>
    <button className="link" type="button" onClick={()=>void submit()} disabled={remaining>0||busy}>{remaining?'Resend in '+remaining+'s':'Resend code'}</button></div>
  </form>
  return <form className="alert-form" onSubmit={submit}>
    <p>Verify your email to start alerts or update your choices.</p>
    <label htmlFor="email">Email address</label>
    <input id="email" placeholder="you@example.com" autoComplete="email" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/>
    <div className="choices">
      <Choice category="conflict" body="Corroborated advances, retreats and ceasefires." on={specific} toggle={()=>setSpecific(!specific)}>
        <Choices value={conflicts} change={setConflicts}/>
      </Choice>
      <Choice category="city" body="Corroborated attacks near cities. Leave blank for all." on={cityAlerts} toggle={()=>setCityAlerts(!cityAlerts)}>
        <Choices city value={locations} change={setLocations}/>
      </Choice>
    </div>
    <p className="privacy">Alerts can be delayed or incomplete. Follow official warnings.</p>
    <label className="consent"><input type="checkbox" checked={agreed} required onChange={e=>agree(e.target.checked)}/><span>I agree to receive these emails. I can unsubscribe anytime. LiveWar keeps unconfirmed addresses encrypted for up to 7 days to troubleshoot delivery.</span></label>
    {delivery==='local'&&<p className="local-hint">Local preview · Mail stays in the test inbox.</p>}
    {delivery==='disabled'&&<p className="form-error">Email delivery is currently unavailable.</p>}
    {problem}
    <button className="solid" disabled={busy||!delivery||delivery==='disabled'||!!remaining}><BellRing size={16}/>{busy?'Requesting…':remaining?'Try again in '+remaining+'s':'Send verification code'}</button>
  </form>
}
