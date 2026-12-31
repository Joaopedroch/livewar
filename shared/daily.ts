import {dayFloor,through} from './time'

// Timelines are ascending. Page by calendar days, skipping an entire day at
// once so a busy day does not fill the page or leak into the next page.
// Events picked out by `apart` keep a line of their own on each day.
export function latestByDay<T extends {timestamp:number;published?:number;id:string}>(events:readonly T[],end:number,limit:number,apart?:(e:T)=>boolean):{rows:T[];more:boolean}{
  if(apart){
    const past=events.slice(0,end)
    const [one,other]=[past.filter(apart),past.filter(e=>!apart(e))].map(list=>latestByDay(list,list.length,limit))
    const rows=[...one.rows,...other.rows].sort((a,b)=>b.timestamp-a.timestamp)
    return {rows:rows.slice(0,limit),more:one.more||other.more||rows.length>limit}
  }
  const rows:T[]=[]
  let index=Math.min(events.length,end)
  while(index>0&&rows.length<limit){
    let last=events[index-1]
    const date=dayFloor(last.timestamp)
    for(let i=index-2;i>=0&&events[i].timestamp===last.timestamp;i--){
      const other=events[i],delta=(other.published??0)-(last.published??0)
      if(delta>0||(!delta&&other.id>last.id))last=other
    }
    rows.push(last)
    index=through(events,date-1,e=>e.timestamp)
  }
  return {rows,more:index>0}
}
