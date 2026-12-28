// Input is folded text. Keep a prediction or a refusal to rule something out
// in Reports without turning it into an observed event or a city alert.
const hypothetical=[
  /\b(?:(?:(?:does|did|will|would|can|could) (?:not|t)|doesn t|didn t|won t|wouldn t|cannot|can t|couldn t|refus\w* to|declin\w* to) rule out|not ruling out|rules? out|may launch|may attack|could|might|would|threatens? to|threat of|prepares? for|possible (?:new |further |more )?(?:attacks?|strikes?|airstrikes?))\b/,
  /\b(?:no descart\w*|no se descart\w*|no exclu\w*|no se exclu\w*|amenaz\w* (?:con|de)|posibles? (?:nuev\w+ )?(?:ataques?|bombardeos?)|podri\w+|en caso de|si (?:hay|ataca|ocurre))\b/,
  /\b(?:nao descart\w*|nao exclu\w*|nao descarta|pode haver|poderia\w*|ameaca de|em caso de)\b/,
  /\b(?:n exclut pas|ne peut exclure|pourrait|menace de|en cas d|n ecarte pas|si de nouv\w+)\b/,
  /\b(?:schliesst .{0,70}nicht aus|schließt .{0,70}nicht aus|nicht ausgeschlossen|konnte\w*|droht mit|drohenden)\b/,
  /\b(?:non esclude|non scarta|non si escludono|potrebbe\w*|minaccia di|in caso di)\b/,
  /(?:не исключа\p{L}*|не виключа\p{L}*|не исключен\p{L}*|не виключен\p{L}*|угроз[аеуы] (?:нов\p{L}+ )?удар|загроз[аиу] (?:нов\p{L}+ )?удар|можлив\p{L}+ нов\p{L}+ удар)/u,
  /(?:لا يستبعد|لا تستبعد|لم يستبعد|لم تستبعد|من المحتمل|احتمال (?:شن|حمله|حملة|هجوم)|يهدد ب|تهديد ب|منتفی ندانست|رد نکرد|بعید ندانست|در صورت حمله)/
]
export const conditional=(folded:string)=>hypothetical.some(re=>re.test(folded))

// The object of these statements matters. Reject questions or descriptions
// of potential future acts that do not address either reviewed assertion.
export const deniesContact=(t:string)=>/\b(cuba|havana|habana|rodriguez|cubana?|cubano)\b/.test(t)&&
  /\b(ee uu|eeuu|estados unidos|washington|casa blanca|us|u s|united states|white house|eua|rubio)\b/.test(t)&&
  /\b(?:niega|nego|desmiente|desmintio|rechaz[oa]|denies|denied|nega|negou|dement)\b.{0,42}\b(?:contactos?|contacts?|contatos?|communication|comunicacion|conversaciones)\b/.test(t)&&
  !/\b(?:posible|future|futuros?|possible|planned|next|only|solo|exclusivamente|negara)\b/.test(t)
export const assessesStrike=(t:string)=>/\btrump\b.{0,122}\b(?:complete success|completo sucesso|sucesso completo|absoluto exito|exito (?:total|absoluto|completo)|kompletten erfolg|succes total)\b/.test(t)&&
  /\b(?:cuba|havana|habana|kuba|strikes?|ataques?)\b/.test(t)&&
  !/\b(?:denies|not a|says no|niega|no fue|no es|pas un|kein\w*)\b/.test(t)

