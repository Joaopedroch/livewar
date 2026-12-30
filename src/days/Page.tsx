import {useCallback,useMemo,useRef,useState} from 'react'
import {ChevronLeft,Info} from 'lucide-react'
import records from '../../data/days/wars.json'
import {archive} from '../../shared/catalog'
import {countDays,dayCount,dayOf,daysEnd,daysLink,readDays,timeOf,wall,type War} from '../../shared/days'
import {dateOf} from '../../shared/time'
import {DateChooser} from '../components/DateChooser'
import {Wall} from './Wall'
import {WarList} from './WarList'
import {Sources} from './Sources'
import {toneBands} from './paint'
import {many,number} from './text'
import '../styles/days.css'

const wars=records as War[],byId=new Map(wars.map(w=>[w.id,w]))
// A war keeps its color when another one is left out.
const home=toneBands(wall(wars))
const openings=archive.filter(c=>wars.some(w=>w.page?.[0]===c.id)).reverse()
const Brand=()=><a className="brand" href="/" aria-label="LiveWar home">LiveWar</a>
const Back=()=><a className="back" href="/archive"><ChevronLeft size={17}/>Archive</a>

export function DaysPage(){
  const [first]=useState(()=>readDays(location.search,wars))
  const [day,setDay]=useState(first.day),[out,setOut]=useState<ReadonlySet<string>>(first.out)
  const [lit,setLit]=useState<string|null>(null),[open,setOpen]=useState<string|null|undefined>(undefined),[sources,setSources]=useState(false)
  const latest=useRef({day,out})
  const bands=useMemo(()=>wall(wars,out),[out]),colors=useMemo(()=>toneBands(bands,home),[bands]),{empty,doubt}=useMemo(()=>countDays(bands),[bands])
  const save=()=>history.replaceState(null,'',daysLink(latest.current.day,latest.current.out))
  const choose=(next:number,write=true)=>{
    if(next!==latest.current.day){latest.current.day=next;setDay(next);setOpen(undefined)}
    if(write)save()
  }
  const count=(next:ReadonlySet<string>)=>{latest.current.out=next;setOut(next);setLit(null);save()}
  const toggle=(id:string)=>{
    const next=new Set(out)
    if(!next.delete(id))next.add(id)
    count(next)
  }
  const dim=useCallback(()=>setLit(null),[])
  const holder=bands.find(b=>b.from<=day&&day<=b.to)?.war??null
  const left=[...out].map(id=>byId.get(id)!.name),stage=useRef<HTMLElement>(null)
  return <main className="days">
    <div className="mobile days-top"><Brand/><Back/></div>
    <section className="days-stage" aria-labelledby="days-title" ref={stage}>
      <header className="days-head" aria-live="polite" aria-atomic="true">
        <h1 id="days-title"><b>{number(empty)}</b> <span>of {number(dayCount)} days <span>without a war on record</span></span></h1>
        <div className="days-scope">
          <p><span>1 January 1914 to 31 December 2025</span>
            {!!left.length&&<span>Not counted: {left.length>1?many(left.length,'war'):left[0]}{doubt>0&&'. '+many(doubt,'day')+' uncertain.'}</span>}</p>
          {!!left.length&&<button className="days-ask" onClick={()=>{count(new Set());stage.current!.querySelector<HTMLElement>('.days-wall')!.focus({preventScroll:true})}}>{left.length>1?'Put them back':'Put it back'}</button>}
        </div>
      </header>
      <div className="days-room"><Wall wars={wars} out={out} bands={bands} colors={colors} day={day} lit={lit?byId.get(lit)!:null} onChange={choose} onTouch={dim}/></div>
      <footer className="days-foot">
        <p><b>Each day shows only one war. Select a day for its full list.</b> A war here reached 1,000 battle deaths in a year and counts from first day to last.</p>
        <button onClick={()=>setSources(true)}><Info size={14}/>Sources</button>
      </footer>
      <div className="days-table"><table>
        <caption>One war for each day, in order</caption>
        <thead><tr><th>War</th><th>From</th><th>To</th><th>Days</th></tr></thead>
        <tbody>{bands.map(b=><tr key={b.from}><td>{b.war?.name??'No war on record'}{b.sure?'':', date uncertain'}</td><td>{dateOf(timeOf(b.from))}</td><td>{dateOf(timeOf(b.to))}</td><td>{number(b.to-b.from+1)}</td></tr>)}</tbody>
      </table></div>
    </section>
    <aside className="rail glass days-rail" aria-label="Wars on the chosen day">
      <div className="rail-head"><Brand/><Back/></div>
      <DateChooser day={timeOf(day)} end={daysEnd} setDay={(time,write)=>choose(dayOf(time!),write)} label="Choose a day" range="1914 and 2025" openings={openings} clearable={false}/>
      <WarList wars={wars} out={out} day={day} holder={holder} colors={colors} open={open} onOpen={setOpen} onLight={setLit} onToggle={toggle}/>
      <footer><a className="creator" href="https://tokens4humanity.com/" target="_blank" rel="noopener noreferrer" aria-label="Created by Tokens4Humanity">Created by <span><img src="/tokens.webp" alt="Tokens4Humanity"/></span></a></footer>
    </aside>
    {sources&&<Sources wars={wars} onClose={()=>setSources(false)}/>}
  </main>
}
