// Compare unambiguous number words as well as numerals. In particular, Spanish
// "once" means eleven. Exclude indefinite articles such as "un" and "a".
const sequences:Record<string,string>={
  en:'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  es:'dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte',
  pt:'dois|duas três quatro cinco seis sete oito nove dez onze doze treze catorze|quatorze quinze dezesseis|dezasseis dezessete|dezassete dezoito dezenove|dezanove vinte',
  de:'zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig',
  it:'due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti',
  fr:'deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize',
  ru:'два|две|двух|двое три|трое|трёх|трех четыре|четверо|четырех|четырёх пять|пятерых|пятеро|пяти шесть|шестеро|шестерых|шести семь|семеро|семерых|семи восемь|восьми девять|девяти десять|десяти одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать',
  uk:'два|дві|двоє|двох три|троє|трьох чотири|четверо п’ять шість сім вісім дев’ять десять одинадцять дванадцять тринадцять чотирнадцять п’ятнадцять шістнадцять сімнадцять вісімнадцять дев’ятнадцять двадцять',
  fa:'دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده بیست',
  ar:'اثنان|اثنين|اثنتان|اثنتين ثلاثة|ثلاث أربعة|أربع خمسة|خمس ستة|ست سبعة|سبع ثمانية|ثمان تسعة|تسع عشرة|عشر'
}
const numbers=new Map(Object.entries(sequences).map(([lang,sequence])=>{
  const words=new Map<string,number>()
  sequence.split(' ').forEach((group,i)=>group.split('|').forEach(w=>words.set(w,i+2)))
  return [lang,words]
}))
const latinDigits=(s:string)=>s.normalize('NFKC').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16))
export function quantities(s:string,lang:string){
  const words=numbers.get(lang)
  let text=latinDigits(s).toLowerCase().replaceAll("'",'’')
  // Persian uses the same word for "nine" and "neither ... nor".
  if(lang==='fa')text=text.replace(/نه (.+?) و نه /gu,' $1 ')
  const digits=Array.from(text.matchAll(/\d+(?:[.,٬٫'’ ]\d{3}(?!\d))*/g),match=>match[0].replace(/\D/g,''))
  if(words)for(const match of text.matchAll(/\p{L}+(?:’\p{L}+)?/gu)){
    const value=words.get(match[0])
    if(value)digits.push(String(value))
  }
  return digits.sort().join('|')
}

const minimum=/\b(al menos|como mínimo|au moins|pelo menos|ao menos|no mínimo|almeno|mindestens)\b|щонайменше|не менше|как минимум|ما لا يقل عن|على الأقل|دست کم|حداقل/iu
const denial=/\b(denies|denied|deny|niega[n]?|desmiente[n]?|nie|dément|nega|smentisce|bestreitet|dementiert)\b|تنفي|ينفي|опроверг|заперечу/iu
const englishDenial=/\b(den(?:y|ies|ied|ial)|refut\w+|dismiss\w*|disput\w+|reject\w*|no|not|false|untrue|debunk\w*)\b|n['’]t\b/i
export function meaningIssue(original:string,english:string,lang:string){
  if(original===english)return
  if(quantities(original,lang)!==quantities(english,'en'))return 'numbers'
  if(minimum.test(original)&&!/\b(at least|minimum of|no fewer than|no less than)\b/i.test(english))return 'lower bound'
  if(/[?؟？]/.test(original)!==english.includes('?'))return 'question'
  if(denial.test(original)&&!englishDenial.test(english))return 'denial'
}
