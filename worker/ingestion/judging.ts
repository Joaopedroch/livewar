import {editionAt} from '../../shared/time'
import {identifySpeaker} from './speakers'
import {conditional,assessesStrike,deniesContact} from './qualifiers'
import {mentionsTies} from './relations'
import type {Source} from './sources'
import {otherEpisode,type Candidate} from './extract'
import type {Assessment,SourceRole,WarEvent} from '../../shared/types'
import {eventNames} from '../../shared/types'
import {fold} from './actors'
import {fingerprint} from '../env'
import cuba from '../../public/history/cuba.json'

export const publisherGroup=(s:Source)=>s.group??s.id
export const reviewed=new Map((cuba as WarEvent[]).map(e=>[e.id,e]))
export const judgeVersion=8
// Keep the SQL queue selector and the in-memory check aligned. Review only
// stories affected by a rule change, preserving older bylines and revisions.
const updatedTerms=['diplom','relaciones','relações','relacoes','ties with']
const openingTerms=[...updatedTerms,'contact','contato','comunicaci','communication','complete success','completo sucesso','absoluto éxito','kompletten erfolg','no descarta','rule out','ruling out']
const likeTerms=(terms:string[])=>terms.map(t=>"title LIKE '%"+t+"%'").join(' OR ')
export const pendingReview=`(assessed<2 OR (assessed<5 AND origin LIKE 'statement:%')
  OR (assessed<6 AND observed_update IS NOT NULL)
  OR (assessed<4 AND (${likeTerms(updatedTerms)}))
  OR (assessed<7 AND (source_id IN ('tlm-51','nbc-m') OR (conflict_id='cuba' AND (${likeTerms(openingTerms)}))))
  OR (assessed<? AND conflict_id='cuba' AND id IN (
    SELECT v.article_id FROM event_evidence v JOIN events e ON e.id=v.event_id
    WHERE e.conflict_id='cuba' AND e.id LIKE 'report-%'
  )))`
export function needsReview(version:number,title:string,origin?:string|null,observedUpdate?:number|null,source?:string,conflict?:string,links?:string|null){
  if(version>=judgeVersion)return false
  if(conflict==='cuba'&&links?.split(',').some(id=>id.startsWith('report-')))return true
  if(version>=7)return false
  const text=title.toLowerCase()
  return version<2||version<6&&!!observedUpdate||version<5&&!!origin?.startsWith('statement:')||
    version<4&&updatedTerms.some(t=>text.includes(t))||source==='tlm-51'||source==='nbc-m'||
    conflict==='cuba'&&openingTerms.some(t=>text.includes(t))
}
// A newsroom can put a new headline on a story it opened hours earlier.
// A known announcement cannot be dated by the old story's creation time.
// Keep the original in D1 and use the observation as the latest edition.
export function observedAnnouncement(row:Candidate,seen:number){
  const entry=row.entry,e=row.event
  const when=reviewed.get('cuba-relations')!.timestamp
  if(row.c.id==='cuba'&&e?.actor==='Cuba'&&row.stance==='report'&&e.relations?.action==='sever'&&
    e.relations.partner==='United States'&&!entry.observedUpdate&&e.timestamp<when-300000&&
    seen>=when&&seen<Date.parse(row.c.start)+86400000)return seen
}
function firstAnnouncement({c,event,stance}:Candidate){
  if(c.id!=='cuba'||event?.actor!=='Cuba'||event.relations?.partner!=='United States')return
  const reviewedBreak=reviewed.get('cuba-relations')!
  if(event.timestamp<reviewedBreak.timestamp-300000||event.timestamp>=Date.parse(c.start)+86400000)return
  if(event.relations.action==='sever')return {event:reviewedBreak,stance}
  // A different description of the same day's announcement is useful context.
  // Never treat a suspension as confirmation or denial of a complete break.
  if(event.relations.action==='suspend'&&stance==='report')return {event:reviewedBreak,stance:'context' as const}
}
const wireNames:[string,RegExp][]=[
  ['Associated Press',/\b(associated press|ap news|agencia ap)\b/],
  ['Reuters',/\breuters\b/],['AFP',/\b(afp|agence france presse)\b/],
  ['EFE',/\b(efe|agencia efe)\b/],['dpa',/\bdpa\b/],['TASS',/\btass\b/],
  ['APTN',/\baptn\b/],['Xinhua',/\bxinhua\b/],['Anadolu',/\banadolu\b/],
  ['Prensa Latina',/\bprensa latina\b/]
]
export function originOf(row:Candidate){
  const {source,entry}=row
  if(source.kind!=='rss'||source.role==='context')return 'context'
  const title=fold(entry.title),intro=fold(entry.description.slice(0,320))
  const attribution=title+' '+intro
  if(row.event?.relations&&row.stance==='report'){
    const announcement=firstAnnouncement(row)
    if(announcement)return announcement.stance==='context'?'context':'statement:Cuban foreign ministry'
    if(/\b(announc\w*|anunci\w*|minister|foreign ministry|chanceler|canciller|says?|officials?|government|gobierno|government)\b/.test(attribution))
      return 'statement:'+row.event.actor+' government'
  }
  // Several newspapers quoting the same official are still one account.
  const at=editionAt(entry)
  if(row.c.id==='cuba'&&at>=Date.parse(row.c.start)&&at<Date.parse(row.c.start)+86400000){
    if(deniesContact(title))return 'statement:Cuban foreign ministry'
    if(assessesStrike(title))return 'statement:US administration'
    // Link repeated reports of the initial statement only on the opening day.
    // Later injury reports cannot be assigned to this speaker by the number.
    if(/\b(un herido|one (?:person )?(?:injured|wounded)|injure one|no offensive weapons|false pretext|slanderous and false)\b/.test(title)&&!row.event)return 'statement:Cuban presidency'
    if(/\b(cuba|havana|diaz canel|cuban president)\b.{0,65}\b(respond forcefully|respondera con firmeza|respond decisively|ready to respond)\b/.test(title))return 'statement:Cuban presidency'
  }
  const speaker=identifySpeaker(entry.title,entry.description)
  if(speaker)return 'statement:'+speaker
  if(source.role==='official'){
    const group=publisherGroup(source)
    if(['wh','wh2','dod'].includes(source.id))return 'statement:US administration'
    return 'official:'+group
  }
  const credit=fold((entry.byline??'')+' '+entry.description.slice(0,160)+' '+entry.title)
  if(/(?:^|[\s(])AP(?:[)\s.,]|$)/.test((entry.byline??'')+' '+entry.description.slice(0,150)))return 'wire:Associated Press'
  const agency=wireNames.find(([,rx])=>rx.test(credit))
  return agency?'wire:'+agency[0]:'publisher:'+publisherGroup(source)
}
export type Stance=Candidate['stance']
export type Claim={event:WarEvent;stance:Stance}
// These are separately sourced, reviewed milestones. Link new accounts only
// to the particular claim they address, never to the whole story at once.
export function openingClaims(row:Candidate):Claim[]{
  if(row.c.id!=='cuba'||row.source.kind!=='rss'||otherEpisode(row.c.id,row.entry.title))return []
  const t=fold(row.entry.title),at=editionAt(row.entry)
  if(at<Date.parse(row.c.start)||at>=Date.parse(row.c.start)+86400000)return []
  if(row.entry.title.includes('?'))return []
  const claims:Claim[]=[]
  const add=(id:string,stance:Stance='report')=>{const event=reviewed.get(id)!;if(event.timestamp<=at+300000)claims.push({event,stance})}
  if(assessesStrike(t)){
    add('cuba-us-assessment')
    return claims
  }
  if(conditional(t))return []
  if(mentionsTies(t)){
    const announcement=firstAnnouncement(row)
    if(announcement)claims.push(announcement)
  }
  if(deniesContact(t)){
    add('cuba-contact','dispute')
    add('cuba-contact-denial')
    return claims
  }
  if(mentionsTies(t))return claims
  if(row.event&&['airstrike','clash','naval_patrol','diplomatic_shift','humanitarian','ceasefire','troop_movement'].includes(row.event.event_type))return []
  if(/\b(cuba|diaz canel|havana)\b.{0,58}\b(respond forcefully|respond decisively|respondera con firmeza)\b/.test(t)){
    add('cuba-warning')
    return claims
  }
  if(/\brubio\b.{0,52}\b(in (?:direct )?contact|holding talks|speaks?|habla|hablo|conversa|talking)\b/.test(t)){
    add('cuba-contact')
    return claims
  }
  const denial=/\b(false pretext|slanderous and false|no offensive weapons|hasn t (?:acquired|developed)|rejects (?:the )?(?:us |u s )?(?:rationale|justification)|desmiente|pretexto falso|falso pretexto|no (?:ha )?(?:adquirido|desarrollado)|rechaza (?:la )?justificacion)\b/.test(t)
  if(denial){
    add('cuba-us-statement','dispute')
    add('cuba-denial')
  }else if(/\b(?:drone|drones|missile|missiles|misiles|armas ofensivas)\b/.test(t)&&/\b(trump|white house|pentagon|us says|washington)\b/.test(t))add('cuba-us-statement')
  if(/\b(un herido|un lesionado|una persona herida|one (?:person )?(?:injured|wounded|hurt)|injure[sd]? one|one injury)\b/.test(t))add('cuba-impact')
  if(/\b(cuba|diaz canel|gobierno cubano)\b.{0,30}\b(condena|denuncia|condemns|denounces|vigilante)\b/.test(t))add('cuba-reaction')
  const attack=/\b(air ?strikes?|strikes?|attack(?:ed|s)?|raid|bombs?|ataques?|atac[ao]|bombarde[ao]\w*|agresion militar|frappes?|bombardements?|angriff\w*|luftangriff\w*)\b/
  const parties=/\b(u s|us|united states|ee uu|eeuu|estados unidos|estadounidense\w*|american\w*|trump|washington|eua)\b/
  const subject=/\b(cuba|havana|habana|cuban|cubano|cubana|kuba|havanna)\b/
  const reactions=/\b(opinion|expert|history|calls? for|could|may|might|would|possible|warns?|why|what we know|think|risk|reaction|reacts|news live|concerns?|conden\w*|condemn\w*|discuss\w*|reaction\w*|pretext|respond\w*|reject\w*|unjustified|respuesta|rechaza\w*|reacciones|solidaridad|advierte|tras|ante|contra la agresion|rumou?r|alleged|fears?)\b/
  if(!denial&&subject.test(t)&&attack.test(t)&&parties.test(t)&&!reactions.test(t)&&!row.entry.title.includes('?')){
    add('cuba-onset',/\b(denies|not attacked|did not strike|nego el ataque)\b/.test(t)?'dispute':'report')
  }
  return claims
}

function lexicon(s:string){
  return new Set(fold(s).split(' ').filter(t=>t.length>=4&&!['from','have','that','this','over','says','with','what','news'].includes(t)))
}
function similarity(a:string,b:string){
  const first=lexicon(a),second=lexicon(b)
  const common=[...first].filter(t=>second.has(t)).length
  return common/Math.max(1,Math.min(first.size,second.size))
}
export type Evidence={article_id:string;title:string;url:string;independent_key:string;stance:string;fingerprint:string;publisher:string;published:number;observed?:number;publisher_group:string;source_role:SourceRole;claim_json?:string;seen:number}
const groupOf=(s:Evidence)=>s.publisher_group||s.publisher
const originOfEvidence=(s:Evidence)=>s.independent_key
const official=(s:Evidence)=>s.source_role==='official'||/^(statement|official):/.test(s.independent_key)
function getHost(s:string){try{return new URL(s).hostname.replace(/^www\./,'')}catch{return ''}}
export function consolidate(e:WarEvent,evidence:Evidence[],now:number):WarEvent{
  const fixed=reviewed.get(e.id)
  const independent:Evidence[]=[],contrary:Evidence[]=[],others:Evidence[]=[]
  const copy=new Set<string>()
  const rows=evidence.slice().sort((a,b)=>Number(official(a))-Number(official(b))||a.published-b.published||a.article_id.localeCompare(b.article_id))
  for(const s of rows){
    if(s.stance==='dispute'&&s.source_role!=='context'){contrary.push(s);continue}
    if(s.stance!=='report'||!getHost(s.url)||s.independent_key==='context'||s.source_role==='context'){others.push(s);continue}
    if(independent.some(i=>i.fingerprint===s.fingerprint||originOfEvidence(i)===originOfEvidence(s)||groupOf(i)===groupOf(s)||getHost(i.url)===getHost(s.url)||similarity(i.title,s.title)>=.8)){
      others.push(s);copy.add(s.article_id);continue
    }
    independent.push(s)
  }
  const roleOk=independent.some(s=>!official(s))
  const preferred=[...independent,...contrary,...others]
  const lead=preferred[0]?.claim_json
  const base=fixed??(lead?JSON.parse(lead) as WarEvent:e)
  const eligible=!!base.relations||!!base.place&&!!base.coordinates&&(base.confidence??0)>=.65&&(base.precisionKm??Infinity)<=30
  const denial=fixed?.id==='cuba-us-statement'?reviewed.get('cuba-denial'):fixed?.id==='cuba-contact'?reviewed.get('cuba-contact-denial'):undefined
  const disputed=contrary.length>0||!!denial&&now>=denial.timestamp
  const enough=eligible&&roleOk&&independent.length>=2
  const status=disputed?'disputed':fixed?fixed.status:enough?'corroborated':'reported'
  const reason=disputed&&fixed?.id==='cuba-us-statement'?'Havana disputes the stated purpose. Both governments acknowledge the strike.':
    disputed?'The accounts conflict on this specific claim.':
    fixed?.id==='cuba-onset'?'Both governments acknowledge the strike. Reports of its purpose and effects are assessed separately.':
    fixed?'Reports trace back to a public statement.':
    base.relations?'Diplomatic action matched by both countries and direction.':
    !eligible?'Location is unresolved or too broad to match the reports reliably.':
    independent.length<2?'Awaiting a second independent account.':
    !roleOk?'The reports trace to official statements. Awaiting independent reporting.':
    'Distinct accounts match the incident type, area and time window. Additional details may differ.'
  const sourceSample=contrary.length?[...independent.slice(0,2),...contrary.slice(0,2),...independent.slice(2),...others,...contrary.slice(2)]:preferred
  // A curated reference may be absent from RSS. Include its publisher once
  // in the display total without treating it as another independent witness.
  const feedDomains=new Set(rows.map(s=>getHost(s.url)))
  const references=new Set(fixed?.source_urls.map(getHost).filter(host=>host&&!feedDomains.has(host)))
  const publishers=new Set(rows.map(groupOf)).size+references.size
  const assessment:Assessment={total:rows.length,publishers,independent:independent.length,disputed:contrary.length,opposing:new Set(contrary.map(originOfEvidence)).size,reason,checked:now,
    sources:sourceSample.slice(0,7).map(s=>({url:s.url,publisher:s.publisher,published:s.published,observed:s.observed?true:undefined,
      weight:independent.includes(s)?'counted':contrary.includes(s)?'dispute':copy.has(s.article_id)?'same origin':'context',
      origin:s.independent_key.startsWith('statement:')||s.independent_key.startsWith('wire:')?s.independent_key.split(':')[1]:undefined}))}
  const generalize=!fixed&&!base.relations&&status==='corroborated'
  const headline=base.event_type==='troop_movement'&&/\b(advances?|advanced|advancing|avance)\b/i.test(base.title)?'Troops advance':
    base.event_type==='troop_movement'&&/\b(withdraw\w*|retreat\w*|withdrew|retrait|retirada)\b/i.test(base.title)?'Troops withdraw':eventNames[base.event_type]
  return {...base,id:e.id,status,assessment,
    ...(generalize?{title:headline+' · '+base.place,summary:undefined}:{}),
    source:fixed?.source??[...new Set(preferred.map(s=>s.publisher))].slice(0,4).join(' · '),
    source_urls:[...new Set([...(fixed?.source_urls??[]),...(disputed&&denial?denial.source_urls.slice(0,1):[]),...sourceSample.map(s=>s.url)])].slice(0,8),
    articleIds:[...new Set(preferred.map(s=>s.article_id))].slice(0,8)}
}

export async function clusterId(e:WarEvent,hash:string){
  if(e.relations)return 'report-'+await fingerprint([e.conflictId,Math.floor(e.timestamp/86400000),e.event_type,e.relations.action,e.actor,e.relations.partner].join('|'))
  const h=fold(e.title)
  const direction=/\b(withdraw\w*|retreat\w*|withdrew|retrait|retirada|se retiran)\b/.test(h)?'withdrawal':
    /\b(advanc\w*|avance)\b/.test(h)?'advance':
    /\b(canceled|cancelled|breached|ends|ended|breakdown|violated)\b/.test(h)?'end':
    /\b(intercept\w*|shot down|shoots? down|derriba\w*|repel\w*)\b/.test(h)?'interception':
    /\b(launch\w*|fires?)\b/.test(h)&&e.event_type==='drone'?'launch':''
  const located=e.place&&e.coordinates&&(e.confidence??0)>=.65&&(e.precisionKm??Infinity)<=30
  const location=located?fold(e.place!)+'|'+e.coordinates!.join(','):hash
  const keyActor=e.actor==='Attribution pending'?'unknown':fold(e.actor)
  // Repeated strikes on the same city must not merge across a whole day.
  // Never infer an independent match across an explicit second wave.
  const wave=/\b(another|second|fresh|additional|renewed|otros?|segund[oa]s?|nuev[oa]s?)\b/.test(h)?'subsequent':''
  const slot=Math.floor(e.timestamp/21600000)
  return 'report-'+await fingerprint([e.conflictId,slot,e.event_type,direction,wave,keyActor,location].join('|'))
}
