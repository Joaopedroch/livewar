import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {Search,X} from 'lucide-react'
import {measures,measureIds,ranking,usualYear,band,type ForceFact,type Measure,type Ranked} from '../../shared/forces'
import {blocById,membersOf} from '../../shared/blocs'
import {dateOf} from '../../shared/time'
import {store,useStore} from '../app/store'
import {blocColors} from '../globe/layers/blocs'
import {countryName} from './Blocs'
import {External} from './Shared'

export const compareColors=['#c9a03a','#7f9db8']
// Shades of the globe, from the highest band to the lowest.
export const bandOpacity=[.78,.5,.28,.12]
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})
const whole=new Intl.NumberFormat('en-US')
export function format(measure:Measure,value:number){
  if(measure==='spending')return 'US$ '+compact.format(value)
  if(measure==='warheads')return whole.format(value)
  return compact.format(value)
}
const ordinal=(n:number)=>n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]??'th')
const limitLabel=(measure:Measure,limit:number)=>measure==='spending'?'US$ '+compact.format(limit):compact.format(limit)
export function bandLabels(measure:Measure){
  const b=measures[measure].bands
  return [...b.map((limit,i)=>i?limitLabel(measure,limit)+'–'+limitLabel(measure,b[i-1]).replace('US$ ',''):'≥ '+limitLabel(measure,limit)),'< '+limitLabel(measure,b.at(-1)!)]
}
const factsOf=(s:{forces:ForceFact[]|'failed'|null})=>Array.isArray(s.forces)?s.forces:null
export function useRanking(measure:Measure){
  const facts=useStore(factsOf)
  return useMemo(()=>facts?ranking(facts,measure):null,[facts,measure])
}
function Flag({code}:{code:string}){
  return <img className="force-flag" alt="" src={'/flags/'+code+'.svg'} onError={e=>{e.currentTarget.style.visibility='hidden'}}/>
}
const TOP=20
export function ForcesPanel(){
  const measure=useStore(s=>s.measure),compare=useStore(s=>s.compare),blocs=useStore(s=>s.blocs),forces=useStore(s=>s.forces)
  const rows=useRanking(measure),facts=useStore(factsOf)
  const [query,setQuery]=useState(''),[all,setAll]=useState(false)
  const list=useRef<HTMLDivElement>(null)
  useEffect(()=>{list.current?.scrollTo(0,0)},[measure,blocs,query])
  const info=measures[measure]
  const chosen=blocs.map(id=>blocById.get(id)!)
  const members=new Set(chosen.flatMap(b=>membersOf(b)))
  const q=query.trim().toLowerCase()
  const inBlocs=(rows??[]).filter(r=>!chosen.length||members.has(r.code))
  const matches=inBlocs.filter(r=>!q||countryName(r.code).toLowerCase().includes(q)||r.code===q)
  const shown=q||all?matches:matches.slice(0,TOP)
  // A compared country outside the visible rows stays pinned at the bottom.
  const pinned=(rows??[]).filter(r=>compare.includes(r.code)&&!shown.includes(r))
  const top=rows?.[0]?.value??1,year=rows?usualYear(rows):undefined
  const checked=rows?.length?Math.max(...rows.map(r=>r.checked)):0
  const share=new Map((facts??[]).filter(f=>f.field==='military_gdp').map(f=>[f.code,f]))
  const row=(r:Ranked)=>{
    const on=compare.indexOf(r.code),gdp=measure==='spending'?share.get(r.code):undefined
    return <button key={r.code} className="force-row" aria-pressed={on>=0} style={on>=0?{'--pick':compareColors[on]} as CSSProperties:undefined}
      onClick={()=>store().toggleCompare(r.code)} title={on>=0?'Remove from comparison':'Compare'}>
      <span className="force-rank">{r.rank}</span><Flag code={r.code}/>
      <span className="force-name"><b>{countryName(r.code)}</b>
        {chosen.length>1&&<span className="force-blocs">{chosen.map((b,i)=>membersOf(b).includes(r.code)&&<i key={b.id} style={{background:blocColors[i]}}/>)}</span>}
        {r.year!==year&&<small>{r.year}</small>}</span>
      <span className="force-bar"><i style={{width:Math.max(1.5,r.value/top*100)+'%'}}/></span>
      <span className="force-value"><b>{format(measure,r.value)}</b>{gdp&&<small>{gdp.value.toFixed(1)}% GDP{gdp.year!==r.year?' · '+gdp.year:''}</small>}</span>
    </button>
  }
  return <section className="forces" aria-label="Military forces ranking">
    <div className="measure-tabs" role="tablist" aria-label="Measure">
      {measureIds.map(id=><button key={id} role="tab" aria-selected={measure===id} onClick={()=>store().set({measure:id})}>{measures[id].label}</button>)}
    </div>
    <div className="search-bar"><label className="field"><Search size={16}/><input type="search" autoComplete="off" value={query} placeholder="Search country" aria-label="Search country" onChange={e=>setQuery(e.target.value)}/>
      {query&&<button aria-label="Clear search" onClick={()=>setQuery('')}><X size={15}/></button>}</label></div>
    <div className="catalog-title"><h1 aria-live="polite">{info.title}</h1>{chosen.length>0&&<span className="sort-caption">{chosen.map(b=>b.name).join(' + ')}</span>}</div>
    <div className="catalog-list force-list" ref={list} aria-busy={!rows&&forces!=='failed'}>
      {forces==='failed'?<p className="inner-note">The rankings could not be loaded. <button className="link" onClick={()=>store().loadForces()}>Retry</button></p>
        :!rows?<p className="inner-note">Loading rankings…</p>
        :!rows.length?<p className="inner-note">The rankings have not been collected yet.</p>
        :<>
          {shown.map(row)}
          {!shown.length&&<p className="inner-note">No matching country{chosen.length?' in '+chosen.map(b=>b.name).join(' or '):''}.</p>}
          {pinned.length>0&&<><div className="force-gap" aria-hidden>· · ·</div>{pinned.map(row)}</>}
          {!q&&matches.length>TOP&&<button className="link force-more" onClick={()=>setAll(!all)}>{all?'Show top '+TOP:'Show all '+matches.length}</button>}
        </>}
    </div>
    <p className="force-note">
      Source: <External url={info.source.url}>{info.source.name}</External>{year?', '+year:''}{info.estimate?'. '+info.estimate:''}. {info.note}
      {measure==='spending'&&' Share of GDP from the same source.'}
      {checked>0&&' Checked '+dateOf(checked)+'.'} One ranking per measure, no overall score. Pick up to 2 countries.
    </p>
  </section>
}
// The comparison card also carries the globe's legend for the open measure.
export function ForcesCompare(){
  const measure=useStore(s=>s.measure),compare=useStore(s=>s.compare)
  const facts=useStore(factsOf)
  const loading=useStore(s=>s.forces===null)
  const ranked=useMemo(()=>Object.fromEntries(measureIds.map(id=>[id,facts?ranking(facts,id):[]])) as Record<Measure,Ranked[]>,[facts])
  return <section className="force-compare glass" aria-label="Country comparison">
    {compare.length>0&&<>
      <div className="force-compare-head">
        {compare.map((code,i)=><button key={code} className="force-chip" aria-label={'Remove '+countryName(code)} onClick={()=>store().toggleCompare(code)}>
          <i style={{background:compareColors[i]}}/><b>{countryName(code)}</b><X size={13}/></button>)}
        <button className="link" onClick={()=>store().set({compare:[]})}>Clear</button>
      </div>
      {measureIds.map(id=>{
        const info=measures[id],rows=ranked[id],year=usualYear(rows)
        return <div key={id} className={'force-measure'+(id===measure?' open':'')}>
          <p><span>{info.title}</span><small><External url={info.source.url}>{info.source.name}</External>{year?' · '+year:''}</small></p>
          <div>{compare.map((code,i)=>{
            const r=rows.find(x=>x.code===code)
            return <span key={code} style={{'--pick':compareColors[i]} as CSSProperties}>
              {r?<><b>{format(id,r.value)}</b><small>{ordinal(r.rank)}{r.year!==year?' · '+r.year:''}{info.estimate?' · est.':''}</small></>
                :<em>{loading?'Loading…':'Unavailable'}</em>}
            </span>
          })}</div>
        </div>
      })}
    </>}
    <div className="force-legend">
      <span>{measures[measure].label} on the globe</span>
      {bandLabels(measure).map((label,i)=><span key={label}><i style={{opacity:bandOpacity[i]}}/>{label}</span>)}
    </div>
    {!compare.length&&<p className="force-hint">Pick up to 2 countries in the ranking or on the globe to compare them.</p>}
  </section>
}
export const shadeOf=(measure:Measure,value:number)=>bandOpacity[band(measure,value)]
