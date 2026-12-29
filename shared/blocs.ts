// Membership of the blocs on the map. A year is given only where the source states
// one; a member without a year counts for every year. Official pages were used
// where they could be read, Wikipedia elsewhere (see docs/DATA.md).
export type Member={code:string;from?:number;to?:number}
export type BlocGroup='Military and defence'|'Political and economic'|'Regional'
export type Bloc={id:string;name:string;full:string;group:BlocGroup;members:Member[];source:{name:string;url:string};checked:string;note?:string}
// "nato" style lists: codes separated by spaces, optionally code:from or code:from-to.
function list(text:string):Member[]{
  return text.trim().split(/\s+/).map(item=>{
    const [code,years='']=item.split(':')
    const [from,to]=years.split('-').map(Number)
    return {code,...(from?{from}:{}),...(to?{to}:{})}
  })
}
const checked='2026-12-29'
const wiki=(page:string)=>({name:'Wikipedia',url:'https://en.wikipedia.org/wiki/'+page})
const bloc=(id:string,group:BlocGroup,name:string,full:string,source:Bloc['source'],members:string,note?:string):Bloc=>
  ({id,name,full,group,source,checked,members:list(members),note})
const military='Military and defence',political='Political and economic',regional='Regional'
export const blocs:Bloc[]=[
  bloc('nato',military,'NATO','North Atlantic',{name:'NATO',url:'https://www.nato.int/cps/en/natohq/nato_countries.htm'},
    'al:2009 be:1949 bg:2004 ca:1949 hr:2009 cz:1999 dk:1949 ee:2004 fi:2023 fr:1949 de:1955 gr:1952 hu:1999 is:1949 it:1949 lv:2004 lt:2004 lu:1949 me:2017 mk:2020 nl:1949 no:1949 pl:1999 pt:1949 ro:2004 sk:2004 si:2004 es:1982 se:2024 tr:1952 gb:1949 us:1949'),
  bloc('csto',military,'CSTO','Russia and allies',{name:'CSTO',url:'https://en.odkb-csto.org/structure/'},'am by:1993 kz:1992 kg:1992 ru:1992 tj:1992'),
  bloc('aukus',military,'AUKUS','Australia, UK, US',wiki('AUKUS'),'au:2021 gb:2021 us:2021'),
  bloc('quad',military,'Quad','Indo-Pacific',wiki('Quadrilateral_Security_Dialogue'),'au in:2007 jp:2007 us:2007','A security dialogue, not a treaty alliance.'),
  bloc('eu',political,'EU','European Union',{name:'European Union',url:'https://european-union.europa.eu/principles-countries-history/eu-countries_en'},
    'at:1995 be:1958 bg:2007 hr:2013 cy:2004 cz:2004 dk:1973 ee:2004 fi:1995 fr:1958 de:1958 gr:1981 hu:2004 ie:1973 it:1958 lv:2004 lt:2004 lu:1958 mt:2004 nl:1958 pl:2004 pt:1986 ro:2007 sk:2004 si:2004 es:1986 se:1995 gb:1973-2020'),
  bloc('brics',political,'BRICS','Emerging economies',wiki('BRICS'),'br:2009 ru:2009 in:2009 cn:2009 za:2010 eg:2024 et:2024 ir:2024 ae:2024 id:2025','Full members only. Saudi Arabia was invited and has not confirmed.'),
  bloc('sco',political,'SCO','Shanghai Cooperation',wiki('Shanghai_Cooperation_Organisation'),'cn:2001 kz:2001 kg:2001 ru:2001 tj:2001 uz:2001 in:2017 pk:2017 ir:2023 by:2024'),
  bloc('g7',political,'G7','Advanced economies',wiki('G7'),'us:1973 gb:1973 de:1973 fr:1973 jp:1973 it:1975 ca:1976'),
  bloc('g20',political,'G20','Largest economies',wiki('G20'),'ar au br ca cn fr de in id it jp mx ru sa za kr tr gb us','The European Union and the African Union are also members.'),
  bloc('opec',political,'OPEC','Oil exporters',wiki('OPEC'),'dz:1969 cg:2018 gq:2017 ga:1975 ir:1960 iq:1960 kw:1960 ly:1962 ng:1971 sa:1960 ve:1960 ae:1967-2026 ao:2007-2023 qa:1961-2019 ec:2007-2020'),
  bloc('au',regional,'African Union','Africa',wiki('African_Union'),'dz ao bj bw bf bi cm cv cf td km cd cg dj eg gq er sz et ga gm gh gn gw ci ke ls lr ly mg mw ml mr mu ma mz na ne ng rw eh st sn sc sl so za ss sd tz tg tn ug zm zw','Includes suspended members.'),
  bloc('arab-league',regional,'Arab League','Arab states',wiki('Arab_League'),'dz bh km dj eg iq jo kw lb ly mr ma om ps qa sa so sd sy tn ae ye'),
  bloc('asean',regional,'ASEAN','Southeast Asia',wiki('ASEAN'),'id:1967 my:1967 ph:1967 sg:1967 th:1967 bn:1984 vn:1995 la:1997 mm:1997 kh:1999 tl:2025'),
  bloc('oas',regional,'OAS','Americas',wiki('Organization_of_American_States'),'ag ar bs bb bz bo br ca cl co cr dm do ec sv gd gt gy ht hn jm mx pa py pe kn lc vc sr tt us uy ve ni:1948-2023'),
  bloc('ecowas',regional,'ECOWAS','West Africa',{name:'ECOWAS',url:'https://www.ecowas.int/member-states/'},'bj cv ci gh gn gw lr ng sn sl gm tg bf:1975-2025 ml:1975-2025 ne:1975-2025'),
  bloc('aes',regional,'Alliance of Sahel States','Mali, Burkina Faso, Niger',wiki('Alliance_of_Sahel_States'),'bf:2023 ml:2023 ne:2023')
]
export const blocById=new Map(blocs.map(b=>[b.id,b]))
// A member that left during a year is still counted in the years before it.
export const membersOf=(bloc:Bloc,year=new Date(bloc.checked).getUTCFullYear())=>
  bloc.members.filter(m=>(m.from??0)<=year&&(m.to===undefined||year<m.to)).map(m=>m.code)
export const blocsOf=(code:string)=>blocs.filter(b=>membersOf(b).includes(code))
export function partyTo(flags:string[],chosen:Bloc[]){
  return chosen.flatMap(b=>{
    const members=membersOf(b),codes=flags.filter(f=>members.includes(f))
    return codes.length?[{bloc:b.id,codes}]:[]
  })
}
export const parseBlocs=(search:string)=>[...new Set((new URLSearchParams(search).get('blocs')??'').split(','))].filter(id=>blocById.has(id)).slice(0,2)
export const withBlocs=(path:string,chosen:string[])=>chosen.length?path+(path.includes('?')?'&':'?')+'blocs='+chosen.join(','):path
// Choosing a third bloc drops the one chosen first.
export const pickBloc=(chosen:string[],id:string)=>chosen.includes(id)?chosen.filter(x=>x!==id):[...chosen,id].slice(-2)
