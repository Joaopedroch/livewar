import {DAY,type Conflict,type NewsArticle,type Reading,type WarEvent,type Outlook} from '../../shared/types'
import {clamp,editionAt} from '../../shared/time'
export function normalize(weights:number[]){
  const pos=weights.map(v=>Number.isFinite(v)?Math.max(0,v):0)
  const total=pos.reduce((a,b)=>a+b,0)
  if(!total||!pos.length)return []
  const exact=pos.map(v=>100*v/total),result=exact.map(Math.floor)
  const ranks=exact.map((v,i)=>({i,f:v-result[i]})).sort((a,b)=>b.f-a.f)
  for(let n=100-result.reduce((a,b)=>a+b,0);n>0;n--)result[ranks[n-1].i]++
  return result
}
// An explicit, inspectable baseline while no inference provider is configured.
// Scores are conditional scenarios, not calibrated forecasts.
export function weightedOutlook(c:Conflict,reading:Reading,events:WarEvent[],articles:NewsArticle[],now:number):Outlook|null{
  const fresh=articles.filter(a=>editionAt(a)<=now&&editionAt(a)>now-7*DAY).sort((a,b)=>editionAt(b)-editionAt(a))
  const sim=c.mode==='simulation'
  const latest=fresh.slice(0,100)
  const data=events.filter(e=>e.status!=='disputed'&&e.timestamp<=now&&e.timestamp>=now-7*DAY)
  if(!sim&&(!latest.length||c.mode==='archive'))return null
  const talk=/\b(negociaciones?|negociations?|negociados?|conversaciones|dialogo|diplomacia|tregua|alto el fuego|cessez le feu|mediat\w*|diploma\w*|negotiat\w*|ceasefire|pause|talks|truce|agreement|peace)\b/i
  const aid=/\b(ayuda|humanitari\w*|refugiad\w*|desplazad\w*|evacuacion|evacuat\w*|aid|medic\w*|humanitarian|displaced|suppl\w*)\b/i
  const conflict=/\b(ataqu\w*|agresion|bombarde\w*|frappes?|combats?|enfrentamientos?|angriff\w*|strik\w*|raid\w*|clash\w*|fight\w*|battl\w*|shell\w*|offensiv\w*|drone\w*|attack\w*|gunfire|explosion\w*)\b/i
  const count=(r:RegExp)=>latest.filter(n=>r.test(n.title)).length
  const matches=(r:RegExp)=>{
    const best=latest.filter(n=>r.test(n.title))
    return (best.length?best:latest).slice(0,2).map(n=>n.id)
  }
  const motion=data.filter(e=>['troop_movement','naval_patrol','drone','airstrike'].includes(e.event_type)).length
  const pace=reading.score/100,communication=count(talk)/latest.length,assistance=count(aid)/latest.length
  const share=motion/Math.max(1,data.length)
  const rows=[
    {title:'Continued fighting',weight:20+pace*43+share*13,reason:count(conflict)+' of '+latest.length+(latest.length===1?' recent headline mentions':' recent headlines mention')+' fighting or attacks. The escalation score is '+reading.score+'/100.',citations:matches(conflict)},
    {title:'Diplomatic engagement',weight:9+communication*81+(1-pace)*14,reason:count(talk)?count(talk)+(count(talk)===1?' recent report refers':' recent reports refer')+' to talks, mediation or a possible pause.':'Few negotiation signals appear in the sampled reporting. A diplomatic shift remains uncertain.',citations:matches(talk)},
    {title:'Humanitarian access changes',weight:11+assistance*84+pace*6,reason:count(aid)?count(aid)+(count(aid)===1?' recent report concerns':' recent reports concern')+' aid, evacuation or access to supplies.':'Reporting on civilian access is limited. This scenario has weaker support.',citations:matches(aid)},
    {title:'A temporary reduction in activity',weight:7+(1-pace)*32+communication*14,reason:'The current activity component is '+reading.kinetic+'/100. '+(pace>.6?'A sustained lull would depart from the recent pattern.':'The reporting volume leaves room for a quieter interval.'),citations:matches(conflict)}
  ].sort((a,b)=>b.weight-a.weight)
  const probabilities=normalize(rows.map(r=>r.weight))
  return {asOf:now,model:sim?'Simulation model':'Weighted indicators',horizon:72,simulated:sim,scenarios:rows.map(({title,reason,citations},i)=>({title,reason,citations,probability:probabilities[i]}))}
}
