import type {LiveState} from '../../shared/types'
import {editionAt} from '../../shared/time'
import {validChanges,feedSize,type ChangeKeys,type ChangeSet} from '../../shared/updates'
import type {Notice} from '../../worker/realtime/hub'

export type Refresh={state:boolean;feed?:{id:string;keys?:ChangeKeys}}

// Fold related notifications into a single read. A full synchronization is
// always stronger than an incremental one. Poll completion also updates scores.
export function queueNotice(pending:Refresh,notice:Extract<Notice,{kind:'data'}>,selected?:string):Refresh{
  const state=pending.state||notice.eventIds===undefined
  if(!selected||!notice.ids.includes(selected))return {...pending,state}
  const previous=pending.feed?.id===selected?pending.feed:undefined
  if(previous&&!previous.keys)return {...pending,state}
  if(notice.articleIds&&notice.eventIds){
    const keys={
      articleIds:[...new Set([...(previous?.keys?.articleIds??[]),...notice.articleIds])],
      eventIds:[...new Set([...(previous?.keys?.eventIds??[]),...notice.eventIds])]
    }
    if(validChanges(keys))return {state,feed:{id:selected,keys}}
  }
  return {state,feed:{id:selected}}
}

export function mergeChanges(id:string,base:LiveState,keys:ChangeKeys,changes:ChangeSet):LiveState{
  const replaced=new Set(keys.articleIds),affected=new Set(keys.eventIds)
  if(!Number.isSafeInteger(changes.seq)||
    changes.articles.some(a=>a.conflictId!==id||!replaced.has(a.id))||
    changes.events.some(e=>e.conflictId!==id||!affected.has(e.id)))throw Error('Mismatched feed response')
  if(changes.seq<base.seq)return base
  // Corrections can remove either a report or the event it used to support.
  const cited=new Set(base.outlook?.scenarios.flatMap(s=>s.citations))
  const articles=[...base.articles.filter(a=>!replaced.has(a.id)),...changes.articles]
    .sort((a,b)=>editionAt(b)-editionAt(a)||b.id.localeCompare(a.id))
    .filter((a,i)=>i<feedSize||cited.has(a.id))
  const events=[...base.events.filter(e=>!affected.has(e.id)),...changes.events]
    .sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id))
  const updated=Math.max(events.at(-1)?.timestamp??0,...articles.map(editionAt))||undefined
  const lastCheck=Math.max(base.lastCheck??0,...changes.articles.map(a=>a.fetched))||undefined
  return {...base,seq:changes.seq,articles,events,updated,lastCheck}
}
