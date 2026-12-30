// Rankings of military spending, active personnel and nuclear warheads. Each
// measure is ranked on its own: there is no overall score.
export type Measure='spending'|'personnel'|'warheads'
export type ForceField='military_usd'|'military_gdp'|'personnel'|'warheads'
export type ForceFact={code:string;field:ForceField;value:number;year:number;checked:number}
export type Ranked={code:string;value:number;year:number;checked:number;rank:number}
type Info={field:ForceField;label:string;title:string;bands:number[];source:{name:string;url:string};estimate?:string;note?:string}
export const forceFields:ForceField[]=['military_usd','military_gdp','personnel','warheads']
export const measureIds:Measure[]=['spending','personnel','warheads']
// Bands shade the globe from the highest (index 0) to the lowest.
export const measures:Record<Measure,Info>={
  spending:{field:'military_usd',label:'Spending',title:'Military spending',bands:[200e9,50e9,20e9],
    source:{name:'SIPRI via World Bank',url:'https://data.worldbank.org/indicator/MS.MIL.XPND.CD'},
    note:'Current US dollars.'},
  personnel:{field:'personnel',label:'Personnel',title:'Active personnel',bands:[1e6,300e3,100e3],
    source:{name:'IISS via World Bank',url:'https://data.worldbank.org/indicator/MS.MIL.TOTL.P1'},
    estimate:'IISS estimates',note:'Includes paramilitary forces. The World Bank series stops in 2020.'},
  warheads:{field:'warheads',label:'Warheads',title:'Nuclear warheads in stockpile',bands:[1000,200,100],
    source:{name:'FAS via Our World in Data',url:'https://ourworldindata.org/grapher/nuclear-warhead-stockpiles'},
    estimate:'FAS estimates',note:'Warheads available to the military, not those awaiting dismantlement.'}
}
// Every country and territory on the map. World Bank answers also list regions
// and income groups, which this list leaves out.
export const world=new Set(('ad ae af ag ai al am ao ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo br bs bt bw by bz ca cd cf cg ch ci ck cl cm cn co cr cu cv cw cy cz '+
  'de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gg gh gl gm gn gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp '+
  'ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz '+
  'om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa ro rs ru rw sa sb sc sd se sg sh si sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tl tm tn to tr tt tv tw tz '+
  'ua ug us uy uz va vc ve vg vi vn vu wf ws xk ye za zm zw').split(' '))
// Equal values share a rank and the next rank skips ahead (1, 2, 2, 4).
export function ranking(facts:ForceFact[],measure:Measure):Ranked[]{
  const field=measures[measure].field
  const rows=facts.filter(f=>f.field===field&&f.value>0).sort((a,b)=>b.value-a.value||a.code.localeCompare(b.code))
  return rows.map(f=>({code:f.code,value:f.value,year:f.year,checked:f.checked,
    rank:rows.findIndex(r=>r.value===f.value)+1}))
}
export const band=(measure:Measure,value:number)=>{
  const i=measures[measure].bands.findIndex(limit=>value>=limit)
  return i<0?measures[measure].bands.length:i
}
// The year most values in a ranking come from; others show their own year.
export function usualYear(rows:Ranked[]){
  const count=new Map<number,number>()
  for(const r of rows)count.set(r.year,(count.get(r.year)??0)+1)
  return [...count].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]
}
export function parseForces(search:string){
  const params=new URLSearchParams(search)
  const asked=params.get('measure') as Measure
  const measure=measureIds.includes(asked)?asked:'spending'
  const compare=[...new Set((params.get('compare')??'').toLowerCase().split(','))].filter(code=>world.has(code)).slice(0,2)
  return {measure,compare}
}
// Choosing a third country drops the one chosen first.
export const pickCountry=(chosen:string[],code:string)=>chosen.includes(code)?chosen.filter(x=>x!==code):[...chosen,code].slice(-2)
export function forcesQuery(measure:Measure,compare:string[]){
  const parts=[]
  if(measure!=='spending')parts.push('measure='+measure)
  if(compare.length)parts.push('compare='+compare.join(','))
  return parts.join('&')
}
