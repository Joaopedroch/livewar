import {byId} from '../../shared/catalog'
import {dateOf} from '../../shared/time'
import {dayCount,dayOf,type Span,type War} from '../../shared/days'
import {early as earlyWars,type EarlyWar} from './early'
import {names as ucdpNames,type Named} from './names'

// Builds data/days/wars.json from the two registers and docs/archive-episodes.csv.
// Run "npx tsx scripts/days.ts" after changing any of them.
export type Counted={sure:Span[];maybe:Span[]}
type Row=Record<string,string>
const ucdpStart=1946,number=(date:string)=>dayOf(Date.parse(date))
const newYear=(year:number)=>dayOf(Date.UTC(year,0,1))

export function readCsv(text:string):Row[]{
  const rows:string[][]=[[]]
  let cell='',quoted=false
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(quoted&&c==='"'&&text[i+1]==='"'){cell+=c;i++}
    else if(c==='"')quoted=!quoted
    else if(!quoted&&(c===','||c==='\n')){
      rows.at(-1)!.push(cell.replace(/\r$/,''));cell=''
      if(c==='\n')rows.push([])
    }else cell+=c
  }
  if(cell||rows.at(-1)!.length)rows.at(-1)!.push(cell)
  const [head,...body]=rows.filter(r=>r.length>1)
  return body.map(r=>Object.fromEntries(head.map((name,i)=>[name,r[i]??''])))
}

// The first and last day a date can mean: "1916-02" is any day from 1 to 29 February 1916.
function bounds(date:string):Span{
  const [y,m,d]=date.split('-').map(Number)
  return d?[number(date),number(date)]:m?[dayOf(Date.UTC(y,m-1,1)),dayOf(Date.UTC(y,m,0))]:[newYear(y),newYear(y+1)-1]
}
class Days{
  private marks=new Uint8Array(dayCount)
  // 1 marks a day in doubt, 2 a certain one. A certain day always wins.
  mark(value:1|2,from:number,to:number){
    for(let i=Math.max(0,from);i<=Math.min(dayCount-1,to);i++)if(this.marks[i]<value)this.marks[i]=value
  }
  has(day:number){return this.marks[day]>0}
  clear(from:number,to:number){this.marks.fill(0,Math.max(0,from),Math.max(0,to+1))}
  // A war runs for certain from the last possible opening day to the first possible closing day.
  add([a,b]:Span,[c,d]:Span,years?:number[]){
    const parts=years?years.map((y):Span=>[newYear(y),newYear(y+1)-1]):[[0,dayCount-1]]
    for(const [lo,hi] of parts){
      this.mark(1,Math.max(a,lo),Math.min(d,hi))
      this.mark(2,Math.max(b,lo),Math.min(c,hi))
    }
  }
  spans():Counted{
    const read=(value:number)=>{
      const spans:Span[]=[]
      this.marks.forEach((v,i)=>{
        if(v!==value)return
        const last=spans.at(-1)
        if(last&&last[1]===i-1)last[1]=i;else spans.push([i,i])
      })
      return spans
    }
    return {sure:read(2),maybe:read(1)}
  }
}
export function span(from:string,to:string){
  const days=new Days()
  days.add(bounds(from),bounds(to))
  return days.spans()
}

// UCDP precision codes: 1 is an exact day, 2 and 3 an assigned day in a known month, 4 and up a year.
const coded=(date:string,code:string)=>bounds(code==='1'?date:Number(code)<=3?date.slice(0,7):date.slice(0,4))
const yearsOf=(r:Row)=>r.war_years.split(' | ').map(Number)
function addPeriod(days:Days,r:Row,from?:string){
  const opening=from?bounds(from):coded(r.source_25th_death_date,r.start_prec2)
  const end=number(r.source_end_date||'2025-12-31')
  // The annual file has no precision for its last day. Trust it to the day only when UCDP's
  // termination file agrees or gives an earlier exact day. Otherwise the end year is all we know.
  const code=r.older_end_prec
  const first=r.source_status==='open at cutoff'||!r.source_end_date?end
    :r.end_comparison==='same end'?coded(r.source_end_date,code)[0]
    :r.end_comparison==='different end'&&code==='1'?Math.min(end,number(r.older_end_date))
    :bounds(r.source_end_date.slice(0,4))[0]
  days.add(opening,[first,end],yearsOf(r))
}
// LiveWar already reviewed these clocks. A replay fixes both ends. An active page fixes the opening.
function useClock(days:Days,id:string,years:number[]){
  const c=byId.get(id)!,start=number(c.start.slice(0,10)),first=Number(c.start.slice(0,4))
  if(c.end){
    const end=number(c.end.slice(0,10)),last=Number(c.end.slice(0,4))
    if(years.includes(first))days.mark(2,start,newYear(first+1)-1)
    if(years.includes(last))days.mark(2,newYear(last),end)
    for(const [a,b] of days.spans().maybe)days.mark(2,a,b)
    days.clear(0,start-1);days.clear(end+1,dayCount-1)
  }else if(years.includes(first)&&!years.includes(first-1)){
    days.clear(newYear(first),start-1)
    days.mark(2,start,newYear(first+1)-1)
  }
  return start
}
const say=(date:string)=>date.length===10?dateOf(Date.parse(date)):date.length===7?dateOf(Date.parse(date)).slice(2):date
const link=(key:string):[string,string]=>['UCDP '+key.split('-')[0],'https://ucdp.uu.se/conflict/'+key.split('-')[0]]
const unique=(links:[string,string][])=>links.filter(([,url],i)=>links.findIndex(l=>l[1]===url)===i)

export function build(csv:string,early:EarlyWar[]=earlyWars,names:Named[]=ucdpNames):War[]{
  const rows=new Map(readCsv(csv).map(r=>[r.episode_key,r]))
  const take=(key:string)=>{
    const r=rows.get(key)
    if(!r)throw Error('Missing or repeated UCDP period '+key)
    rows.delete(key)
    return r
  }
  const place=(list:Row[])=>[...new Set(list.map(r=>r.location+(r.territory?', '+r.territory:'')))].join('; ')
  const wars=early.map((w):War=>{
    const days=new Days(),periods=(w.keys??[]).map(take)
    days.add(bounds(w.from[0]),bounds(w.to[0]))
    // From 1946 a year has to reach UCDP's bar, here as in every other war.
    const years=periods.flatMap(yearsOf)
    for(let y=ucdpStart;y<=2025;y++)if(!years.includes(y))days.clear(newYear(y),newYear(y+1)-1)
    for(const r of periods)addPeriod(days,r)
    return {id:w.id,name:w.name,sides:w.sides,...days.spans(),
      sources:[['From '+say(w.from[0]),w.from[1]],['To '+say(w.to[0]),w.to[1]],...unique((w.keys??[]).map(link))],
      ...(w.page?{page:[w.page,number(byId.get(w.page)!.start.slice(0,10))] as [string,number]}:{}),
      ...(days.has(0)?{began:Number(w.from[0].slice(0,4))}:{}),...(periods.length?{coded:place(periods)}:{}),...(w.world?{world:true}:{})}
  })
  for(const n of names){
    const days=new Days(),periods=n.keys.map(take)
    for(const r of periods)addPeriod(days,r,n.from?.[0])
    const from=n.page?useClock(days,n.page,periods.flatMap(yearsOf)):0
    wars.push({id:n.id,name:n.name,sides:n.sides,...days.spans(),
      sources:[...unique(n.keys.map(link)),...(n.from?[['From '+say(n.from[0]),n.from[1]] as [string,string]]:[])],
      ...(n.page?{page:[n.page,from] as [string,number]}:{}),coded:place(periods)})
  }
  if(rows.size)throw Error('UCDP periods without a name: '+[...rows.keys()].join(', '))
  return wars
}
