import type {WarEvent} from '../../shared/types'
import {clamp} from '../../shared/time'
import {qualifiedReport} from '../../shared/models'

export const clipDuration=6500
export type DroneEvent=WarEvent & {coordinates:[number,number]}
export type EventClip={event:DroneEvent;elapsed:number;running:boolean;previous:{time:number;replay:boolean;collapsed:boolean}}
export function droneEvent(e:WarEvent):e is DroneEvent{
  return !!e.coordinates&&(e.unit_type==='drone'||e.event_type==='drone'||e.model==='drone')&&!qualifiedReport(e)
}
export function clipFrame(elapsed:number){
  // The replay clock measures presentation time, never an inferred incident duration.
  const t=clamp((elapsed-550)/4600)
  const travel=t+t*t-t*t*t
  return {travel,pulse:clamp((elapsed-5150)/(clipDuration-5150))}
}
