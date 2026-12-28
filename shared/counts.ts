// Feed-specific number phrases. These intentionally cover only explicit,
// adjacent counts. Ambiguous phrases stay in the original headline.
type Terms={injuries:string;deaths:string;minimum:string;uncertain:string;one?:string}
const terms:Record<string,Terms>={
  es:{injuries:'herid[oa]s?|lesionad[oa]s?',deaths:'muert[oa]s?|fallecid[oa]s?',one:'un|una',minimum:'al menos|como minimo',
    uncertain:'sin|ningun[oa]?|no|nieg\\w*|desmient\\w*|fals\\w*|descart\\w*|entre|unos|unas|alrededor|aproximad\\w*|unos|menos de|mas de|casi|hasta|podria\\w*|temen|estim\\w*|posibles?|un[oa] de|serian|supuest\\w*|correccion|o'},
  fr:{injuries:'blesse[es]?s?',deaths:'morte?s?|deces',one:'un|une',minimum:'au moins',
    uncertain:'sans|aucun\\w*|pas|ni|ne|non|dement\\w*|nie|faux|fausse|entre|environ|pres de|plus de|moins de|presque|potentiel\\w*|seraient?|craint\\w*|estime\\w*|jusqu|pourrait|ou'},
  pt:{injuries:'ferid[oa]s?',deaths:'mort[oa]s?|obitos?',one:'um|uma',minimum:'pelo menos|ao menos|no minimo',
    uncertain:'sem|nenhum\\w*|nao|nenhuma|nega\\w*|fals\\w*|entre|cerca de|aproximad\\w*|menos de|mais de|quase|ate|podem|teme\\w*|estim\\w*|possive\\w*|teriam|ou'},
  it:{injuries:'ferit[ioae]',deaths:'mort[ioae]',one:'un|una',minimum:'almeno',
    uncertain:'non|nessun\\w*|senza|sment\\w*|neg\\w*|fals\\w*|tra|fra|circa|meno di|piu di|quasi|fino|si teme|stimat\\w*|sarebbero|o'},
  de:{injuries:'verletzte[rn]?|verwundete[rn]?',deaths:'tote[rn]?|todesopfer',one:'ein|eine',minimum:'mindestens',
    uncertain:'nicht|keine?\\w*|ohne|dement\\w*|falsch\\w*|zwischen|rund|etwa|ungefahr|knapp|uber|mehr als|weniger als|bis zu|mutmasslich|vermutlich|befurcht\\w*|sollen|oder'},
  uk:{injuries:'поранен(?:о|их|і|ий|а)|поранення отримали',deaths:'загиблих|загиблі|загинул[ои]|загиблий',minimum:'щонайменше|не менше',
    uncertain:'не|ні|без|спрост[^ ]*|запереч[^ ]*|близько|понад|майже|до|приблизно|від|більше|менше|орієнтовно|можливо|ймовірно|або'},
  ru:{injuries:'ранен(?:ы|о|ых|ый|а)|ранения получили',deaths:'погибших|погибшие|погибл[ои]|погибший',minimum:'как минимум',
    uncertain:'не|ни|без|опроверг[^ ]*|отриц[^ ]*|около|свыше|почти|до|примерно|от|больше|более|менее|возможно|могут|предположительно|или'},
  ar:{injuries:'جرحى|جرحا|مصابين|مصابا',deaths:'قتلى|قتيلا|وفاة|وفيات',minimum:'ما لا يقل عن',
    uncertain:'ليس|لم|لن|لا|ينفي|تنفي|نفي|بين|نحو|قرابة|حوالي|أكثر من|أقل من|اكثر من|اقل من|حتى|قد|يتوقع|أو|او'},
  fa:{injuries:'مجروح|زخمی|نفر زخمی',deaths:'کشته|جانباخته|نفر کشته',minimum:'دست کم|حداقل',
    uncertain:'نیست|ندارد|نه|تکذیب|بین|حدود|تقریبا|بیش از|کمتر از|تا|احتمال|یا'}
}
const wrap=(phrase:string)=>'(?<![\\p{L}\\p{N}])(?:'+phrase+')(?![\\p{L}\\p{N}])'
const compiled=new Map(Object.entries(terms).map(([lang,t])=>{
  const count='(?:([0-9]{1,6}'+(t.one?'|'+t.one:'')+'))'
  const make=(phrase:string)=>new RegExp(wrap('(?:('+t.minimum+') )?'+count+' (?:'+phrase+')'),'gu')
  return [lang,{uncertain:new RegExp(wrap(t.uncertain),'u'),minimum:new RegExp(wrap(t.minimum),'gu'),
    rx:[make(t.injuries),make(t.deaths)]}]
}))
export function localCounts(title:string,lang:string){
  const words=compiled.get(lang)
  if(!words)return []
  const lower=title.toLowerCase().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16))
    .replace(/\s+/g,' ')
  const text=/^(es|pt|it|fr|de)$/.test(lang)?lower.normalize('NFD').replace(/\p{Mark}/gu,''):lower
  if(/[؟?¿~≈<>≥≤%]|\d\s*(?:[.,:\/–—-]|a|الى|و|bis|تا)\s*\d|\d\s+\d/u.test(text)||
    words.uncertain.test(text.replace(words.minimum,' ')))return []
  const results=[]
  for(const [i,rx] of words.rx.entries()){
    const matches=[...text.matchAll(rx)]
    if(matches.length!==1)continue
    const [,minimum,count]=matches[0]
    results.push({name:i===0?'Injuries':'Deaths',value:(minimum?'at least ':'')+(Number.isNaN(Number(count))?'1':count)+' reported',kind:'reported' as const})
  }
  return results
}
