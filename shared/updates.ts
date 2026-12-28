import type {LiveState} from './types'

// Small bursts are read by public IDs. A large import uses a full snapshot.
export const maxChanges=24
export const feedSize=420
export type ChangeKeys={articleIds:string[];eventIds:string[]}
export type ChangeSet=Pick<LiveState,'events'|'articles'|'seq'>
export function validChanges(keys:ChangeKeys){
  return keys.articleIds.length>0&&keys.articleIds.length<=maxChanges&&keys.eventIds.length<=maxChanges&&
    keys.articleIds.every(id=>/^[a-f0-9]{40}$/.test(id))&&keys.eventIds.every(id=>/^[a-zA-Z0-9-]{1,100}$/.test(id))
}
export function changeURL(id:string,keys:ChangeKeys){
  return '/conflicts/'+encodeURIComponent(id)+'/updates?articles='+keys.articleIds.join(',')+'&events='+keys.eventIds.join(',')
}
