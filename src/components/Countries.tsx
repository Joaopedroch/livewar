import {useEffect,useState} from 'react'
import {countries,taxdaqUrl,factSource,type CountryCard,type CountryField} from '../../shared/countries'
import type {Conflict} from '../../shared/types'
import {dateOf} from '../../shared/time'
import {External} from './Shared'

const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})
const rows:[string,CountryField,CountryField?][]=[
  ['Established','established'],['Head of state','head'],['Population','population'],
  ['Military spending','military_gdp','military_usd'],['Active personnel','personnel'],
  ['Refugees abroad','refugees'],['Internally displaced','idps']
]
function show(field:CountryField,value:number|string){
  if(field==='established')return String(value).length>4?dateOf(value+'T00:00:00Z'):value
  if(typeof value==='string')return value
  if(field==='military_gdp')return value.toFixed(1)+'% of GDP'
  return (field==='military_usd'?'US$ ':'')+compact.format(value)
}
function note(field:CountryField,year?:number){
  return !year?'':field==='head'?'Since '+year:'Data for '+year
}
export function Countries({c}:{c:Conflict}){
  const codes=c.flags.filter(code=>countries[code])
  const [code,setCode]=useState(codes[0])
  const [data,setData]=useState<CountryCard[]>(),[failed,setFailed]=useState(false)
  useEffect(()=>{
    const abort=new AbortController()
    setData(undefined);setFailed(false);setCode(codes[0])
    fetch('/api/countries?codes='+codes.join(','),{signal:abort.signal})
      .then(r=>r.ok?r.json():Promise.reject(Error('Unavailable')))
      .then(body=>setData((body as {countries:CountryCard[]}).countries))
      .catch(()=>{if(!abort.signal.aborted)setFailed(true)})
    return ()=>abort.abort()
  },[c.id])
  const card=data?.find(d=>d.code===code),taxdaq=code?taxdaqUrl(code):undefined
  const checked=Math.max(0,...Object.values(card?.facts??{}).map(f=>f.checked))
  if(!codes.length)return <p className="inner-note">No country data for this conflict.</p>
  return <section className="countries">
    {codes.length>1&&<div className="country-switch">{codes.map(k=><button key={k} aria-pressed={k===code} onClick={()=>setCode(k)}><img alt="" src={'/flags/'+k+'.svg'}/>{countries[k].name}</button>)}</div>}
    <h2>{countries[code].name}{card?.facts.capital&&<small>Capital: {card.facts.capital.value}</small>}</h2>
    {failed?<p>Country data could not be loaded.</p>:!data?<p>Loading country data…</p>:!checked?<p>Country data has not been collected yet.</p>:<dl className="country-facts">
      {rows.map(([label,field,second])=>{
        const fact=card!.facts[field],extra=second&&card!.facts[second]
        const main=fact??extra,key=fact?field:second!
        if(!main)return <div key={field}><dt>{label}</dt><dd className="missing">Not available</dd></div>
        const source=factSource(key,code,main.url)
        return <div key={field}><dt>{label}</dt><dd>
          <b>{show(key,main.value)}</b>
          {fact&&extra&&<span>{show(second!,extra.value)}</span>}
          <small>{note(key,main.year)}{note(key,main.year)&&' · '}<External url={source.url}>{source.name}</External></small>
        </dd></div>
      })}
    </dl>}
    {code==='ps'&&<p className="model-note">UNHCR figures exclude refugees registered with UNRWA.</p>}
    {taxdaq&&<p><External className="link" url={taxdaq}>Public finances on TaxDAQ</External></p>}
    {checked>0&&<p className="model-note">Checked {dateOf(checked)}</p>}
  </section>
}
