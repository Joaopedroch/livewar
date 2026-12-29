import {it,expect} from 'vitest'
import {latestByDay} from '../shared/daily'
import {DAY} from '../shared/types'
import {through} from '../shared/time'
import cuba from '../public/history/cuba.json'

it('keeps only the latest Cuba report on the UTC day without deleting earlier events',()=>{
  const results=latestByDay(cuba,cuba.length,24)
  expect(results.rows.map(e=>e.id)).toEqual(['cuba-us-assessment'])
  expect(results.more).toBe(false)
  expect(cuba.length).toBe(12)
  const cutoff=cuba.find(e=>e.id==='cuba-us-statement')!.timestamp
  expect(latestByDay(cuba,through(cuba,cutoff,e=>e.timestamp),24).rows[0].id).toBe('cuba-us-statement')
})
it('includes the preceding days even if hundreds of events occurred on the newest date',()=>{
  const events=[{timestamp:-1,id:'old'},...Array.from({length:650},(_,i)=>({timestamp:DAY+i,id:'e'+i}))]
  expect(latestByDay(events,events.length,1)).toEqual({rows:[events.at(-1)],more:true})
  expect(latestByDay(events,events.length,2)).toEqual({rows:[events.at(-1),events[0]],more:false})
  expect(latestByDay([],0,24)).toEqual({rows:[],more:false})
})
it('uses midnight UTC as the boundary and breaks timestamp ties by publication time',()=>{
  const events=[{timestamp:DAY-1,id:'before'},{timestamp:DAY,id:'new',published:DAY+5},{timestamp:DAY,id:'same',published:DAY+3}]
  expect(latestByDay(events,events.length,24).rows.map(e=>e.id)).toEqual(['new','before'])
  events.push({timestamp:DAY+1,id:'later'})
  expect(latestByDay(events,events.length,24).rows.map(e=>e.id)).toEqual(['later','before'])
})
