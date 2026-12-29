import {countries,type CountryField,type CountryFact,type Indicator} from '../../shared/countries'
export type Fact=CountryFact&{code:string;field:CountryField}
const byIso3=new Map(Object.entries(countries).map(([code,c])=>[c.iso3,code]))
// A zero in these series stands for missing data, never for a real count.
const positive=(v:unknown):v is number=>typeof v==='number'&&v>0
export function parseWorldBank(field:Indicator,body:any):Fact[]{
  return (body?.[1]??[]).flatMap((r:any):Fact[]=>{
    const code=String(r.country?.id).toLowerCase()
    return countries[code]&&positive(r.value)?[{code,field,value:r.value,year:Number(r.date)}]:[]
  })
}
export function parseUnhcr(body:any):Fact[]{
  const latest=new Map<string,any>()
  for(const r of body?.items??[]){
    const code=byIso3.get(r.coo_iso)
    if(code&&!(latest.get(code)?.year>r.year))latest.set(code,r)
  }
  return [...latest].flatMap(([code,r])=>(['refugees','idps'] as const).flatMap((field):Fact[]=>{
    const value=Number(r[field])
    return value>0?[{code,field,value,year:r.year}]:[]
  }))
}
export function parseWikidata(body:any):Fact[]{
  type Row={url:string;capital:Set<string>;head:Map<string,number|undefined>;established:string[]}
  const rows=new Map<string,Row>()
  for(const b of body?.results?.bindings??[]){
    const code=String(b.code?.value).toLowerCase()
    if(!countries[code])continue
    let r=rows.get(code)
    if(!r)rows.set(code,r={url:String(b.c.value).replace('http://www.wikidata.org/entity/','https://www.wikidata.org/wiki/'),capital:new Set(),head:new Map(),established:[]})
    if(b.capitalLabel)r.capital.add(b.capitalLabel.value)
    if(b.headLabel)r.head.set(b.headLabel.value,b.since?Number(b.since.value.slice(0,4)):undefined)
    if(b.inception)r.established.push(b.inception.value.slice(0,10))
  }
  return [...rows].flatMap(([code,r])=>{
    const facts:Fact[]=[],url=r.url
    const date=r.established.sort().at(-1)
    if(date)facts.push({code,field:'established',value:date.endsWith('-01-01')?date.slice(0,-6):date,url})
    if(r.capital.size)facts.push({code,field:'capital',value:[...r.capital].join(', '),url})
    if(r.head.size)facts.push({code,field:'head',value:[...r.head.keys()].join(', '),year:r.head.size===1?[...r.head.values()][0]:undefined,url})
    return facts
  })
}
