import {fold} from './actors'

// An institution being mentioned is insufficient. Pair a named speaker with
// a nearby reporting verb. Read the headline and introduction independently.
// For example, "Senator condemns Trump" is not a statement by the president.
const speakers=[
  ['Cuban presidency',/\b(?:diaz canel|cuban president|cuba s president|presidente cubano|presidente (?:de|de la republica de) cuba|president cubain)\b/],
  ['Cuban foreign ministry',/\b(?:bruno rodriguez|cuban foreign minister|canciller cubano|cuba s foreign minister|chanceler de cuba|canciller de cuba)\b/],
  ['Cuban government',/\b(?:cuban government|cuban authorities|(?:el )?gobierno de cuba|gobierno revolucionario|fuerzas armadas revolucionarias|cuban military)\b/],
  ['US administration',/\b(?:trump|marco rubio|white house|pentagon|(?:u s|us) officials?|casa blanca|pentagono)\b/],
  ['Ukrainian government',/\b(?:zelensky\w*|ukrainian (?:military|army|president|officials?|defen[cs]e ministry)|general staff of ukraine)\b/],
  ['Russian government',/\b(?:putin|kremlin|russian (?:army|officials?|military|defen[cs]e ministry))\b/],
  ['Israeli government',/\b(?:israeli (?:military|army|president|officials?|defen[cs]e ministry)|netanyahu|idf)\b/],
  ['Gaza health ministry',/\b(?:gaza s? ?health ministry|ministry of health in gaza)\b/],
  ['United Nations',/\b(?:united nations|un (?:officials?|chief|agency))\b/]
] as const
const verb=/(?:says?|said|tells?|told|claims?|announces?|announced|states?|reports?|reported|insists?|confirms?|confirmed|warns?|warned|denies|denied|describes?|declares?|declared|accuses?|condemns?|rejects?|responds?|dijo|afirma|dice|declar[ao]|comunica|comunico|inform[ao]|denunci[ao]|confirma|anuncia|anuncio|anunciou|condena|asegur[ao]|advierte|revela|niega|reitera|diz|declarou|afirmou|assure|affirme|declare|annonce|dit|sagt|meldet)/
const said=new RegExp('^ (?:(?:has|also|on|this|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hoy|hoy lunes|este lunes|today|publicly|later) ){0,3}'+verb.source+'\\b')
const accordingTo=new RegExp('(?:^| )(?:according to|segun|'+verb.source+')(?: the| el| la| le)?(?: president| presidente| secretary of state| foreign minister)?(?: donald| miguel| volodymyr| vladimir| benjamin)? $')
const otherSpeaker=/\b(?:analysts?|experts?|residents?|witnesses|doctors?|senators?|foreign leaders?|critics?|some|locals?|especialistas?|expertos?|analistas?|senador) (?:say|says|said|claim|report|afirma|dice|acusa)\b/
export function attributedSpeaker(text:string){
  const words=fold(text)
  const found=new Set<string>()
  for(const [name,who] of speakers){
    for(const match of words.matchAll(new RegExp(who,'g'))){
      const before=words.slice(0,match.index),after=words.slice(match.index+match[0].length)
      if(said.test(after)||accordingTo.test(before))found.add(name)
    }
  }
  if(found.size===1&&!otherSpeaker.test(words))return [...found][0]
}
export function identifySpeaker(title:string,intro:string){
  const named=attributedSpeaker(title)
  if(named||otherSpeaker.test(fold(title)))return named
  // Only a clearly attributed lead sentence can supply a missing subject.
  return attributedSpeaker(intro.split(/[!?]\s+|\.\s+(?=[A-ZÁÉÍÓÚ])/)[0].slice(0,240))
}
