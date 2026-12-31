import {useEffect,useState} from 'react'
import {monitored,datasetDate} from '../../shared/catalog'
import {dateOf} from '../../shared/time'
import type {Conflict} from '../../shared/types'
import {External} from './Shared'

type Range=[low:number,best:number,high:number]
type Row={id:string;country:string;since:string;records:number;deaths:Range;recorded:Range;shown:boolean}
function useRows(){
  const [rows,setRows]=useState<Row[]>([])
  // During a rolling deployment the previous list can still arrive, without these rows.
  useEffect(()=>{const cancel=new AbortController();fetch('/history/coverage.json',{signal:cancel.signal}).then(r=>r.json() as Promise<{civilians?:Row[]}>).then(r=>setRows(r.civilians??[])).catch(()=>{});return ()=>cancel.abort()},[])
  return rows
}
const number=(n:number)=>n.toLocaleString('en-US')
const deaths=(r:Row)=>number(r.deaths[1])+(r.deaths[1]===1?' death':' deaths')+(r.deaths[0]===r.deaths[2]?'':' ('+number(r.deaths[0])+' to '+number(r.deaths[2])+')')
// UCDP gives low, best and high estimates. One share alone would look exact.
function share({deaths,recorded}:Row){
  const parts=deaths.map((n,i)=>Math.round(n/recorded[i]*100)),low=Math.min(...parts),high=Math.max(...parts)
  return high<1?'<1%':low===high?high+'%':low+'–'+high+'%'
}
export function CivilianNotes({c}:{c:Conflict}){
  const row=useRows().find(r=>r.id===c.id)
  if(!row)return null
  const part=share(row),varies=part.includes('–')?', depending on the estimate':''
  return <>
    {row.shown?<p>{number(row.records)} of the {number(c.history?.ucdpCount??c.count)} records are attacks on civilians, with {deaths(row)}. That is {part} of all deaths UCDP records in {row.country} over these dates{varies}. The type comes from each UCDP record. News and milestones have none, so they appear only under All. Records that span weeks or months sit on their first day.</p>:
      <p>This replay leaves out attacks on civilians. UCDP has {number(row.records)} {row.records===1?'record':'records'} of attacks on civilians in {row.country} from {dateOf(row.since)} through {dateOf(datasetDate)}, with {deaths(row)}. That is {part} of all deaths it records there{varies}.</p>}
    <p>UCDP calls these attacks <External url="https://www.uu.se/en/department/peace-and-conflict-research/research/ucdp/ucdp-definitions">one-sided violence</External>: a government or an organized group deliberately uses armed force against civilians. The final data include a group once it causes at least 25 such deaths in a year. The {datasetDate.slice(0,4)} records are provisional, and some groups may not reach that threshold. Civilians killed in fighting stay in the fighting records. A <External url="https://doi.org/10.1093/jogss/ogaf013">2025 study</External> finds that UCDP tends to count civilians killed by governments as battle deaths.</p>
  </>
}
export function CivilianCoverage(){
  const rows=useRows()
  if(!rows.length)return null
  const name=(r:Row)=>monitored.find(c=>c.id===r.id)?.name??r.country
  const shown=rows.filter(r=>r.shown),hidden=rows.filter(r=>!r.shown).sort((a,b)=>b.deaths[1]-a.deaths[1])
  return <section><h3>Attacks on civilians</h3>
    <p>UCDP records of attacks on civilians are in {shown.length===1?'one replay':shown.length+' replays'}: {shown.map(name).join(', ')}. The other {hidden.length} replays built on UCDP leave them out.</p>
    <details className="method"><summary>What each replay leaves out</summary>
      <p>Each percentage is a share of all deaths UCDP records in that country over the replay dates. It is a range where the low, best and high estimates differ. Counts cover the whole country, so they include attacks outside the conflict named here, and replays of one country share them.</p>
      {hidden.map(r=><div className="source-row" key={r.id}>
        <div>{name(r)}<small>{r.country} · {number(r.records)} {r.records===1?'record':'records'} since {dateOf(r.since)}</small></div>
        <span>{share(r)}<small>{deaths(r)}</small></span>
      </div>)}
    </details>
  </section>
}
