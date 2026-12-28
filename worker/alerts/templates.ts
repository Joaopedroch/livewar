import {presentEnglish} from '../translation/display'
import {route} from '../../shared/routes'
import type {Env} from '../env'
import {byId} from '../../shared/catalog'
import {cityLabel,notificationTitles,type AlertPrefs,type AlertCategory} from '../../shared/alerts'
import type {WarEvent} from '../../shared/types'
import {dateOf} from '../../shared/time'

const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
const wrap=(body:string)=>`<!doctype html><html lang="en"><body style="margin:0;background:#f3f5f8;color:#142036;font-family:Arial,sans-serif"><div style="max-width:530px;margin:auto;padding:36px 20px"><div style="background:white;border:1px solid #dfe5ec;padding:24px;border-radius:16px;line-height:1.55"><b style="font-size:23px;letter-spacing:-1px"><span style="color:#e33c45">◉</span> LiveWar</b>${body}</div><p style="font-size:12px;color:#667489;text-align:center">Created by <a style="color:#374d66" href="https://tokens4humanity.com/">Tokens4Humanity</a></p></div></body></html>`
export async function sendVerification(env:Env,email:string,code:string,prefs:AlertPrefs){
  const settings=[
    prefs.conflicts.length?notificationTitles.conflict+' — '+prefs.conflicts.map(id=>byId.get(id)?.name).join(', '):'',
    prefs.cityAlerts?notificationTitles.city+' — '+(prefs.cities.length?prefs.cities.map(cityLabel).join(', '):'all covered cities'):''
  ].filter(Boolean)
  const note='The code expires in 10 minutes. Enter it only in the LiveWar window where you requested it. If this wasn’t you, ignore this email. Your preferences will stay unchanged.'
  return env.EMAIL!.send({from:{email:env.EMAIL_FROM,name:'LiveWar'},to:email,subject:'Your LiveWar verification code',
    text:'Verify your LiveWar alerts\n\n'+code+'\n\n'+note+'\n\n'+settings.join('\n')+'\n\nCreated by Tokens4Humanity',
    html:wrap('<h2>Verify your email</h2><p>Use this code to confirm your alert preferences.</p><div style="background:#edf3fb;padding:17px;border-radius:10px;font-size:30px;font-weight:bold;text-align:center;letter-spacing:7px">'+code+'</div><p>'+escape(note)+'</p><ul>'+settings.map(v=>'<li>'+escape(v)+'</li>').join('')+'</ul>')
  })
}
export async function sendAlert(env:Env,email:string,token:string,category:AlertCategory,events:WarEvent[]){
  const conflict=category==='conflict'&&events.every(e=>e.conflictId===events[0].conflictId)?byId.get(events[0].conflictId):null
  const heading=conflict?conflict.name+' · Major developments':notificationTitles[category]
  const un=env.PUBLIC_ORIGIN+'/unsubscribe#token='+token
  const preferences=env.PUBLIC_ORIGIN+'/alerts'
  const note='These reports may be incomplete or delayed. Rely on official local authorities for emergency instructions.'
  const entries=events.map(event=>({...event}))
  await presentEnglish(env,{events:entries})
  const blocks=entries.map(e=>{
    const title=(byId.get(e.conflictId)?.name??e.conflictId)+' · '+dateOf(e.timestamp)
    const link=env.PUBLIC_ORIGIN+route(e.conflictId)
    const sources=e.source_urls.filter(v=>/^https?:\/\//i.test(v)).slice(0,3)
    const sourceLinks=sources.map(s=>'<a href="'+escape(s)+'">'+escape(new URL(s).hostname.replace(/^www\./,''))+'</a>').join(' · ')
    return {text:[title,e.title,link,...sources].join('\n'),html:'<div style="padding:14px 0;border-top:1px solid #e1e6ed"><a href="'+escape(link)+'"><b>'+escape(title)+'</b></a><p>'+escape(e.title)+'</p><small>'+sourceLinks+'</small></div>'}
  })
  const subject='LiveWar | '+heading
  const text=heading+'\n\n'+blocks.map(b=>b.text).join('\n\n')+'\n\n'+note+'\n\nChange preferences at '+preferences+'\nUnsubscribe at '+un+'\n\nCreated by Tokens4Humanity'
  const html=wrap('<h2>'+heading+'</h2>'+blocks.map(b=>b.html).join('')+'<p>'+note+'</p><small><a href="'+preferences+'">Change preferences</a> · <a href="'+un+'">Unsubscribe</a></small>')
  await env.EMAIL!.send({from:{email:env.EMAIL_FROM,name:'LiveWar'},to:email,subject,html,text,headers:{
    'List-Unsubscribe':'<'+env.PUBLIC_ORIGIN+'/api/alerts/unsubscribe?token='+token+'>',
    'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'
  }})
}
