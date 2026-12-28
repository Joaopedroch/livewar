import {unzipSync} from 'fflate'
import {DAY,eventNames,type EventType,type LonLat,type Conflict} from '../../shared/types'
import {byId} from '../../shared/catalog'
import {clamp,dayFloor} from '../../shared/time'
import {type Env,readBody,textBody} from '../env'
import {quantize,makeCandidate,type Candidate} from './extract'
import {normalizeURL,userAgent,clean} from './feed'
import type {Source} from './sources'
const regionCodes:Record<string,string>={
  UP:'ukraine',SU:'sudan',GZ:'gaza',BM:'myanmar',IR:'iran-war',LE:'lebanon',YM:'yemen',SO:'somalia',CG:'dr-congo',ET:'ethiopia',PK:'pakistan',ML:'mali',UV:'burkina-faso',NI:'nigeria',NG:'niger',AF:'afghanistan',SY:'syria',HA:'haiti',CO:'colombia',MZ:'mozambique',CM:'cameroon',OD:'south-sudan',ID:'west-papua',RP:'philippines',TH:'thailand',IZ:'iraq',IN:'india',KE:'kenya',CT:'car',BN:'benin',MX:'mexico',EC:'ecuador'
}
const locates:Record<string,string>={
  Ukraine:'UP',Sudan:'SU',Palestine:'GZ',Myanmar:'BM',Iran:'IR',Lebanon:'LE',Yemen:'YM',Somalia:'SO','Democratic Republic of Congo':'CG',Ethiopia:'ET',Pakistan:'PK',Mali:'ML','Burkina Faso':'UV',Nigeria:'NI',Niger:'NG',Afghanistan:'AF',Syria:'SY',Haiti:'HA',Colombia:'CO',Mozambique:'MZ',Cameroon:'CM','South Sudan':'OD',Indonesia:'ID',Philippines:'RP',Thailand:'TH',Iraq:'IZ',India:'IN',Kenya:'KE','Central African Republic':'CT',Benin:'BN',Mexico:'MX',Ecuador:'EC'
}
export function identify(country:string,x:number,y:number,context:string):Conflict|undefined{
  let id=regionCodes[country]
  if(!id||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(y)>90||Math.abs(x)>180)return
  if(country==='IN'&&y>31&&y<37&&x<81)id='kashmir'
  if(country==='PK'&&y<31&&x<68.5)id='balochistan'
  if(['AF','PK'].includes(country)&&/afghan/i.test(context)&&/pakistan/i.test(context))id='afghanistan-pakistan'
  if(country==='IR'&&x>=58&&y<=31)id='iran'
  if(country==='GZ'&&(y>31.8||y<31||x>34.8))return
  if(country==='ID'&&x<129||country==='TH'&&y>8||country==='MZ'&&y< -15||country==='CG'&&x<25||country==='KE'&&x<38||country==='BN'&&y<9)return
  if(id==='india'&&!/maoist|naxal|chhattisgarh|bastar/i.test(context))return
  if(id==='iran-war'&&!/israel|united states|us air|us militar/i.test(context))return
  if(['MX','EC','CO','HA','RP'].includes(country)&&!/cartel|gang|guerilla|guerrill|eln|farc|armed|militan|rebel|npa|gunmen|drug|insurgent|sicario|banda|polic|narcotr/i.test(context))return
  return byId.get(id)
}
type StructuredRow={c:Conflict;coord:LonLat;type:EventType;actor:string;time:number;place:string;url:string;precision:number;tone:number}
async function convert(source:Source,row:StructuredRow,now:number){
  const title=eventNames[row.type]+' · '+row.place
  const candidate=await makeCandidate(row.c,source,{title,description:'',url:row.url,published:row.time},now)
  candidate.article.rhetoric=row.tone
  candidate.stance='structured'
  const {article}=candidate
  candidate.event={id:source.id+'-'+article.id,conflictId:row.c.id,title,actor:row.actor||'Attribution pending',event_type:row.type,unit_type:null,published:row.time,timestamp:row.time,precision:'day',
    coordinates:quantize(row.coord),place:row.place,precisionKm:row.precision,confidence:source.id==='gdelt'?.45:.6,source_urls:[row.url],source:source.name,status:'reported',articleIds:[article.id],
    summary:'Generalized location from '+source.name+'. The source date has day precision. This record cannot trigger alerts on its own.'}
  return candidate
}
const headers={'User-Agent':userAgent}
function parseDay(raw:string){
  const d=raw.replace(/-/g,'')
  if(!/^\d{8}$/.test(d))return NaN
  return Date.parse(d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8)+'T00:00:00Z')
}
export async function decodeGdelt(source:Source,body:string,now:number){
  const picked=new Map<string,StructuredRow>()
  for(const line of body.split('\n')){
    const cols=line.split('\t')
    if(cols.length!==61||cols[29]!=='4'||!['19','20'].includes(cols[28])||Number(cols[51])<3)continue
    const time=parseDay(cols[1])
    if(!Number.isFinite(time)||time>now||time<dayFloor(now)-2*DAY)continue
    const x=Number(cols[57]),y=Number(cols[56]),url=normalizeURL(cols[60])
    if(!url||!cols[56]||!cols[57])continue
    const actor=[...new Set([cols[6],cols[16]].filter(Boolean).map(s=>clean(s,70)))].join(' · ')
    const c=identify(cols[53],x,y,actor+' '+cols[52]+' '+url)
    if(!c||time<Date.parse(c.start))continue
    const place=clean(cols[52].split(',')[0],75)
    if(!place)continue
    const type:EventType=cols[26]==='195'?'airstrike':cols[26]==='194'?'artillery':'clash'
    const precision=cols[51]==='5'?110:55
    const id=c.id+'|'+url
    if(!picked.has(id)||picked.get(id)!.precision>precision)
      picked.set(id,{c,coord:[x,y],type,actor,place,url,time,precision,tone:Math.round(clamp(45-Number(cols[34]||0)*2,0,100))})
  }
  return Promise.all([...picked.values()].slice(0,100).map(row=>convert(source,row,now)))
}
export async function gdelt(source:Source,now:number,last?:string){
  const r=await fetch(source.url,{headers,signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw new Error('HTTP '+r.status)
  const manifest=await textBody(r,5000)
  const name=manifest.match(/https?:\/\/data\.gdeltproject\.org\/gdeltv2\/(\d{14}\.export\.CSV\.zip)/i)?.[1]
  if(!name)throw new Error('Invalid GDELT manifest')
  if(last===name)return {unchanged:true,rows:[] as Candidate[]}
  const download=await fetch('https://data.gdeltproject.org/gdeltv2/'+name,{headers,signal:AbortSignal.timeout(12000)})
  if(!download.ok)throw new Error('HTTP '+download.status)
  const bytes=await readBody(download,5_000_000)
  const csv=unzipSync(bytes,{filter:f=>f.name===name.slice(0,-4)&&f.originalSize>0&&f.originalSize<18_000_000})
  const file=Object.values(csv)[0]
  if(!file)throw new Error('Unexpected GDELT export')
  const rows=await decodeGdelt(source,new TextDecoder().decode(file),now)
  return {rows,etag:name}
}
let session:{token:string;expires:number}|null=null
export async function acled(env:Env,source:Source,now:number){
  if(!env.ACLED_EMAIL||!env.ACLED_PASSWORD)throw new Error('Credentials missing')
  if(!session||session.expires<=now){
    const r=await fetch('https://acleddata.com/oauth/token',{method:'POST',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(8000),body:new URLSearchParams({username:env.ACLED_EMAIL,password:env.ACLED_PASSWORD,grant_type:'password',client_id:'acled',scope:'authenticated'})})
    if(!r.ok)throw new Error('Authorization HTTP '+r.status)
    const data=await r.json() as {access_token:string;expires_in:number}
    if(!data.access_token)throw new Error('Authorization rejected')
    session={token:data.access_token,expires:now+Math.min(82800,Number(data.expires_in)||3600)*1000-60000}
  }
  const query=new URLSearchParams({event_date:new Date(now-7*DAY).toISOString().slice(0,10),event_date_where:'>=',limit:'1000',fields:'event_id_cnty|event_date|event_type|sub_event_type|actor1|actor2|country|location|latitude|longitude|geo_precision'})
  const result:Candidate[]=[]
  for(let page=1;page<=10;page++){
    query.set('page',String(page))
    const r=await fetch('https://acleddata.com/api/acled/read?'+query,{headers:{Authorization:'Bearer '+session.token},redirect:'error',signal:AbortSignal.timeout(15000)})
    if(!r.ok){if(r.status===401)session=null;throw new Error('ACLED HTTP '+r.status)}
    const raw=JSON.parse(await textBody(r,3_000_000)) as {data:Record<string,string>[]}
    if(!Array.isArray(raw.data))throw new Error('Unexpected ACLED format')
    for(const entry of raw.data){
      if(!['Battles','Explosions/Remote violence','Violence against civilians'].includes(entry.event_type))continue
      const x=Number(entry.longitude),y=Number(entry.latitude),time=parseDay(entry.event_date)
      const actor=[entry.actor1,entry.actor2].filter(Boolean).map(s=>clean(s,80)).join(' · ')
      const c=identify(locates[entry.country],x,y,actor+' '+entry.location)
      if(!c||!Number.isFinite(time)||time>now||time<now-8*DAY||time<Date.parse(c.start))continue
      const type:EventType=/Air\/drone/.test(entry.sub_event_type)?'airstrike':/Shelling/.test(entry.sub_event_type)?'artillery':/overtakes territory|regains territory/.test(entry.sub_event_type)?'territorial_capture':'clash'
      const url='https://acleddata.com/data-export-tool?event_id_cnty='+encodeURIComponent(entry.event_id_cnty)
      result.push(await convert(source,{c,coord:[x,y],actor,type,time,url,place:clean(entry.location,110),precision:Number(entry.geo_precision)===1?25:110,tone:50},now))
    }
    if(raw.data.length<1000)break
  }
  return {rows:result}
}
