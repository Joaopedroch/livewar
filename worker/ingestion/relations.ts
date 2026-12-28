import type {Conflict,Relations} from '../../shared/types'
import {fold} from './actors'

// A change to a bilateral relationship has an actor and a counterparty. It
// doesn't need a city or a kinetic location match. Keep the two directions
// separate and require both countries by name, even on dedicated local feeds.
const states:Record<string,[string,RegExp]>={
  cu:['Cuba',/\b(cuba|kuba|havana|la habana|havanna|cubana?|cubano|kubas)\b/g],
  us:['United States',/\b(u s|us|usa|u s a|united states|estados unidos|ee uu|eeuu|eua|etats unis|stati uniti|vereinigten staaten|washington|americanos)\b/g],
  ua:['Ukraine',/\b(ukraine|ucrania|ucraina|kyiv|kiev)\b/g],
  ru:['Russia',/\b(russia|rusia|russie|russland|moscow|moscou|moscu|moskau|mosca)\b/g],
  ir:['Iran',/\b(iran|tehran|teheran)\b/g],
  il:['Israel',/\b(israel|israele)\b/g],ps:['Palestine',/\b(palestine|palestina|palastina)\b/g],
  lb:['Lebanon',/\b(lebanon|liban|libano|libanon|beirut)\b/g],
  af:['Afghanistan',/\b(afghanistan|afganistan|afeganistao|kabul)\b/g],
  pk:['Pakistan',/\b(pakistan|paquistan|paquistao|islamabad)\b/g],
  in:['India',/\b(india|inde|indien|new delhi)\b/g]
}
const explicitObject=/\b(diplomatic (?:ties|relations)|(?:relaciones|relacoes|relations|relazioni) (?:diplomaticas|diplomatiques|diplomatiche)|diplomatische[nr]? beziehungen)\b/
// An unqualified "relaciones" is only useful with a direct counterpart.
// Do not classify commercial, consular or military ties as diplomatic.
const shortObject=/\b(relaciones|relacoes)(?= (?:con|com) )|\bties(?= with )/
const findObject=(t:string)=>explicitObject.exec(t)??shortObject.exec(t)
const changes:[Relations['action'],RegExp][]=[
  ['sever',/\b(cuts?(?: off)?|severs?|severed|severing|breaks?(?: off)?|broke(?: off)?|rupture|romp(?:e|eu|io|re|en|ido)|rompimento|ruptura|corta|corto|rompt|bricht|abbruch|interrompe|rottura|ends?)\b/g],
  ['suspend',/\b(suspends?|suspended|suspending|suspension|suspensao|suspend(?:e|io|u|en)|suspendue|sospende|unterbricht)\b/g],
  ['restore',/\b(restores?|restored|resumes?|resumed|restoration|resumption|reestablishes?|re establishes?|restablec(?:e|io|en)|retoma|restabelece|retablissement|retablit|ripristina|wiederaufnahme)\b/g]
]
const uncertain=/\b(threat\w*|plans?|considers?|might|could|would|may|should|calls? for|asks? for|urges?|suggests?|proposal|proposes?|talks?|if|threatens?|warn\w*|rumou?r\w*|reportedly|despite|histor\w*|anniversary|years? ago|previously|in 19\d\d|in 20[01]\d|amenaz\w*|podria\w*|pide|propon\w*|evalua|considera|si|caso|pretende|planeja|ameaca\w*|menace\w*|droht|erwagt|pourrait|apres la rupture|tras la ruptura)\b/
const denial=/\b(denies|denied|deny|rejects reports|did not|has not|never|false|fake|niega|desmiente|no ha|no rompe|nega|nao|dement|dementi)\b/
// Admit only a direct subject or a short official attribution. A country
// mentioned earlier in the headline is not necessarily the actor.
const bridge=/^(?:s|que|qui|the|its|it|la|el|a|o|ha|has|is|se|minister|foreign|ministry|president|government|announc(?:es|ed)|declares?|reports?|reported|says?|said|confirms?|anuncia|anuncio|anuncian|anunciou|confirma|annonce|annuncia|denies|denied|deny|did|not|never|niega|desmiente|no|nega|nao|dement|dementi|reciprocal|formal|officially|formally)$/
export const mentionsTies=(s:string)=>!!findObject(s)
export function relationship(c:Conflict,title:string){
  const t=fold(title)
  const ties=findObject(t)
  if(!ties||!c.flags||c.flags.length<2||/[?¿]/.test(title))return
  const prefix=t.slice(0,ties.index)
  const ops=changes.flatMap(([action,rx])=>[...prefix.matchAll(rx)].map(m=>({action,offset:m.index!})))
    .filter(x=>ties.index-x.offset<47)
  if(ops.length!==1||uncertain.test(t))return
  const op=ops[0]
  // "Cuba ends negotiations over diplomatic relations" and "Cuba cuts
  // military ties" are different claims. Require a direct verb/object pair.
  const before=prefix.slice(op.offset).replace(changes.find(([name])=>name===op.action)![1],'').trim()
  if(before&&!/^(?:(?:all|its|formal|the|of|in|de|das|las|les|le|as|de las|delle|die|der|alle|seine) ?){1,4}$/.test(before))return
  const affected=[...new Set(c.flags)].flatMap(key=>{
    const named=states[key]
    return named?[...t.matchAll(named[1])].map(m=>({name:named[0],at:m.index!,end:m.index!+m[0].length})):[]
  }).sort((a,b)=>a.at-b.at)
  const subject=affected.filter(a=>a.end<=op.offset).at(-1)
  if(!subject||op.offset-subject.end>55)return
  const words=t.slice(subject.end,op.offset)
  const disputed=denial.test(t)
  if(words.trim().split(' ').some(word=>word&&!bridge.test(word)))return
  const tail=t.slice(ties.index+ties[0].length)
  const possible=affected.filter(a=>a.name!==subject.name&&a.at>ties.index)
  let other=possible[0]?.name
  if(other){
    const connector=t.slice(ties.index+ties[0].length,possible[0].at).trim()
    if(!/^(?:with|to|con|com|avec|zu|mit|entre)(?: the| los| os| den| les| gli)?$/.test(connector))return
    const rest=t.slice(possible[0].end)
    // Reject a list of countries, allow a second predicate from the same
    // actor ("...con EEUU y suspendió los vuelos").
    if(/^ (?:and|y|e|et|und|or|ou|oder)\b/.test(rest)&&!/^ (?:and|y|e|et|und) (?:rechazo|niega|nego|denies|denied|expels|expulsa|expulso|orders|ordena|suspends|suspende|suspendio|cancels|cancela|pide|calls for)\b/.test(rest))return
  }else{
    // E.g. “After the US attack, Cuba's foreign minister announces a
    // break in diplomatic relations.” A named third country takes precedence.
    if(!explicitObject.test(t)||/^\s*(with|to|con|com|avec|zu|mit)\b/.test(tail)||!/\b(attack|ataque|angriff|frappe)\b/.test(prefix))return
    const others=new Set(affected.filter(a=>a.name!==subject.name&&a.at<subject.at).map(a=>a.name))
    if(others.size!==1)return
    other=[...others][0]
  }
  const short=other==='United States'?'the US':other
  const verb=op.action==='sever'?'a break in':op.action==='suspend'?'a suspension of':'the restoration of'
  return {actor:subject.name,relations:{action:op.action,partner:other},disputed,
    title:subject.name+(disputed?' denies ':' announces ')+verb+' diplomatic ties with '+short}
}
