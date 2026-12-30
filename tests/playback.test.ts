import {expect,it} from 'vitest'
import {campaign} from '../data/historical/campaigns'
import {tracks} from '../data/simulated/strait'
import {byId} from '../shared/catalog'
import {mapEvents,sampleJet} from '../src/simulation/engine'
import {archivePacing,jetRoute,overviewDuration,overviewNext} from '../src/simulation/playback'
import {styledUnit,unitFill} from '../src/globe/layers/unitStyle'

function replay(id:string){
  const c=byId.get(id)!,events=campaign(c)
  const start=Date.parse(c.start),end=Date.parse(c.end!),duration=overviewDuration(c)
  const intervals=archivePacing(c,events)
  const advance=(time:number,delta:number)=>overviewNext(c,start,end,time,delta,intervals)
  return {start,end,duration,events,intervals,advance}
}

it('keeps the approved tint on units and the original treatment on exempt models',()=>{
  const original:[number,number,number,number]=[255,95,84,55]
  for(const key of ['drone','base','strike','fighter','glide'] as const){
    expect(styledUnit(key)).toBe(false)
    expect(unitFill(key,1,original)).toBe(original)
  }
  expect(unitFill('armor',0,original)).toEqual([137,201,255,77])
  expect(unitFill('airforce',1,original)).toEqual([255,165,148,77])
  expect(unitFill('rifleman',2,original)).toEqual([255,221,158,77])
})

it('compresses the Venezuela overview while keeping the two distinct Caracas times visible',()=>{
  const {events,start,end,advance,duration}=replay('venezuela')
  const strike=events.find(e=>e.id==='ve-strikes')!.timestamp
  const ground=events.find(e=>e.id==='ve-ground')!.timestamp
  expect(ground-strike).toBe(60000)
  expect(duration).toBe(12000)
  expect(advance(start,4800)).toBeLessThan(strike)
  expect(advance(start,5000)).toBeGreaterThan(strike)
  expect(advance(start,6500)).toBeLessThan(ground)
  expect(advance(strike,1800)).toBe(ground)
  expect(advance(start,duration)).toBeCloseTo(end,2)
  // Even a single long frame at 10× can cross both transitions.
  expect(advance(advance(start,4700),2200)).toBeCloseTo(advance(start,6900),2)
})

it.each(['gulf','falklands'])('preserves the full %s overview while accelerating only its flight windows',id=>{
  const {intervals,start,end,advance,duration,events}=replay(id)
  expect(intervals).toHaveLength(2)
  expect(duration).toBe(180000)
  for(const f of intervals){
    expect(f.screen).toBeLessThanOrEqual(2400)
    expect(f.screen).toBeLessThan((f.end-f.start)*duration/(end-start))
    expect(advance(f.start,f.screen)).toBeCloseTo(f.end,2)
    expect(events.find(e=>e.timestamp===f.start&&jetRoute(e))?.end).toBe(f.end)
  }
  const halfway=advance(start,duration/2)
  expect(advance(halfway,duration/2)).toBeCloseTo(end,1)
  expect(advance(start,duration)).toBeCloseTo(end,1)
})

it.each(['venezuela','gulf','falklands'])('keeps %s aircraft on the map for the flight, including long deployments',id=>{
  const c=byId.get(id)!,events=campaign(c)
  for(const flight of events.filter(jetRoute)){
    const visible=(time:number)=>mapEvents(c,events,time).some(e=>e.id===flight.id)
    expect(visible(flight.timestamp-1)).toBe(false)
    expect(visible(flight.timestamp)).toBe(true)
    expect(visible(flight.end!-1)).toBe(true)
    expect(visible(flight.end!)).toBe(false)
    expect(visible(flight.timestamp)).toBe(true)
  }
})

it('keeps jets moving through turns and returns the same positions after a seek',()=>{
  const approach=replay('venezuela').events.find(jetRoute)!
  for(const path of [approach.path!,tracks.find(t=>t.id==='patrol')!.path]){
    const points=Array.from({length:101},(_,i)=>sampleJet(path,i/100).position)
    const steps=points.slice(1).map(([x,y],i)=>Math.hypot((x-points[i][0])*Math.cos(y*Math.PI/180),y-points[i][1]))
    expect(Math.max(...steps)/Math.min(...steps)).toBeLessThan(1.05)
    expect(points[0]).toEqual(path[0])
    expect(points[100][0]).toBeCloseTo(path.at(-1)![0],8)
    expect(points[100][1]).toBeCloseTo(path.at(-1)![1],8)
    expect(sampleJet(path,.36).position).toEqual(points[36])
  }
})
