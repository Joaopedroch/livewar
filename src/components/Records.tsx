import {ofType,violenceOf,type Violence} from '../../shared/violence'
import type {Conflict} from '../../shared/types'
import {store,useStore} from '../app/store'
import '../styles/records.css'

export const recordNames:Record<Violence,string>={fighting:'Fighting',attacks:'Attacks on civilians'}
export const Mark={
  fighting:()=><i className="mark fighting"/>,
  attacks:()=><i className="mark attacks"/>
}
// The map key and the filter are one control, so each mark sits next to its name.
export function RecordChoice({c}:{c:Conflict}){
  const only=useStore(s=>s.only),packed=useStore(s=>s.events)
  if(!c.attacks||!packed.length)return null
  const choose=(only:Violence|null)=>store().set({only,focus:null})
  return <div className="territory-key record-choice glass" role="group" aria-label="Records shown">
    <button aria-pressed={!only} onClick={()=>choose(null)}>All</button>
    {(['fighting','attacks'] as const).map(type=>{
      const Shape=Mark[type]
      return <button key={type} aria-pressed={only===type} onClick={()=>choose(type)}><Shape/>{recordNames[type]}<small>{ofType(packed,type).length}</small></button>
    })}
  </div>
}
// The two rows of bars in numbers, for screen readers. It holds both types whatever
// the filter shows, so a hidden type never reads as zero.
export function RecordTable(){
  const events=useStore(s=>s.events)
  const years=new Map<number,Record<Violence,number>>()
  for(const e of events){
    const type=violenceOf(e),year=new Date(e.timestamp).getUTCFullYear()
    if(!type)continue
    if(!years.has(year))years.set(year,{fighting:0,attacks:0})
    years.get(year)![type]++
  }
  return <table className="sr-only"><caption>UCDP records by year</caption>
    <thead><tr><th scope="col">Year</th><th scope="col">{recordNames.fighting}</th><th scope="col">{recordNames.attacks}</th></tr></thead>
    <tbody>{[...years].map(([year,n])=><tr key={year}><th scope="row">{year}</th><td>{n.fighting}</td><td>{n.attacks}</td></tr>)}</tbody>
  </table>
}
