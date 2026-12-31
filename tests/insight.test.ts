import {it,expect} from 'vitest'
import {trendOf,percent,age,stale,shiftsSince,statusCounts,perDay,updatedAt} from '../shared/insight'
import {DAY,type WarEvent} from '../shared/types'

const days=(before:number,after:number)=>[...Array(30).fill(before),...Array(30).fill(after)]
it('compares the last 30 days of UCDP activity with the 30 before',()=>{
  expect(trendOf(days(1,2))).toMatchObject({kind:'rising',current:60,before:30,change:1})
  expect(trendOf(days(2,1)).kind).toBe('easing')
  expect(trendOf([...Array(30).fill(10),...Array(29).fill(10),13]).kind).toBe('steady')
  expect(trendOf(days(0,0.1)).kind).toBe('quiet')
  expect(trendOf([0,0,0,0,0,9]).kind).toBe('rising')
  expect(percent(-0.214)).toBe('−21%')
  expect(percent(0.38)).toBe('+38%')
})
it('describes the age of a source and marks month-old data',()=>{
  const now=100*DAY
  expect(age(now-20000,now)).toBe('just now')
  expect(age(now-40*60000,now)).toBe('40 min ago')
  expect(age(now-3*3600000,now)).toBe('3 h ago')
  expect(age(now-2*DAY,now)).toBe('2 days ago')
  expect(stale(now-31*DAY,now)).toBe(true)
  expect(stale(now-29*DAY,now)).toBe(false)
})
it('lists escalation changes since the saved visit, largest first',()=>{
  const visit={at:0,scores:{a:50,b:40,c:70}}
  expect(shiftsSince(visit,{a:52,b:30,c:78,d:90})).toEqual([{id:'b',before:40,after:30},{id:'c',before:70,after:78}])
})
it('counts claims by status and events per UTC day',()=>{
  const e=(status:WarEvent['status'],timestamp:number)=>({status,timestamp} as WarEvent)
  const list=[e('reported',DAY*9+5),e('corroborated',DAY*9+6),e('disputed',DAY*8),e('dataset',DAY*7),e('reported',DAY*2)]
  expect(statusCounts(list)).toEqual({corroborated:1,reported:2,disputed:1})
  expect(perDay(list,DAY*9+10,3)).toEqual([1,1,2])
})
it('flags reports changed after publication',()=>{
  expect(updatedAt({published:1000,revised:1000+3600000})).toBe(1000+3600000)
  expect(updatedAt({published:1000,observedUpdate:9e6,revised:5e6})).toBe(9e6)
  expect(updatedAt({published:1000,revised:1000+30000})).toBeNull()
  expect(updatedAt({published:1000})).toBeNull()
})
