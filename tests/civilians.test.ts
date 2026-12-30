import {readFileSync} from 'node:fs'
import {it,expect} from 'vitest'
import {byId,monitored} from '../shared/catalog'
import type {HistoryPack} from '../shared/types'
import {violenceOf} from '../shared/violence'
import {renderPage} from '../shared/pages'
import {route} from '../shared/routes'
import {decode} from '../src/simulation/engine'
import {droneEvent} from '../src/simulation/eventReplay'
import {baseline} from '../worker/intelligence/escalation'

// Expected values were read from the UCDP GED 26.1 and Candidate 2026 rows by
// record ID and worked out by hand, not copied from the generated pack.
const haiti=byId.get('haiti')!
const pack=(id:string)=>JSON.parse(readFileSync('public/history/'+id+'.json','utf8')) as HistoryPack
const events=decode(haiti,pack('haiti'))
const record=(id:number)=>events.find(e=>e.id==='ucdp-'+id)!

it('keeps the 179 fighting records and adds 205 attacks on civilians',()=>{
  expect(events.filter(e=>violenceOf(e)==='fighting')).toHaveLength(179)
  expect(events.filter(e=>violenceOf(e)==='attacks')).toHaveLength(205)
  expect(new Set(events.map(e=>e.id)).size).toBe(events.length)
  expect(events.every((e,i)=>!i||events[i-1].timestamp<=e.timestamp)).toBe(true)
  // A government operation that UCDP files as state-based conflict stays fighting.
  expect(record(653616)).toMatchObject({event_type:'clash',actor:'Haiti · Viv Ansanm',timestamp:Date.parse('2026-11-30')})
})
it('names the attacker that UCDP names, and never lists civilians as a party',()=>{
  // 11–12 September 2025, 18.7586 N 72.4552 W, exact location: a quarter-degree cell.
  expect(record(597955)).toMatchObject({title:'Attack on civilians · Ouest department',actor:'Viv Ansanm',
    timestamp:Date.parse('2025-09-11'),end:Date.parse('2025-09-12'),precision:'range',coordinates:[-72.5,18.75],precisionKm:25,status:'dataset'})
  // A state is not its people. Keep "Government of" when it is the attacker.
  expect(record(601050)).toMatchObject({actor:'Government of Haiti',timestamp:Date.parse('2025-05-03'),coordinates:[-72.25,18.5]})
  // UCDP codes the attacker as XXX41, meaning it could not name the group.
  expect(record(653614)).toMatchObject({actor:'Attribution pending',timestamp:Date.parse('2026-11-25'),status:'candidate'})
  expect(events.some(e=>/civilian/i.test(e.actor))).toBe(false)
})
it('takes the type from the record, not from a headline, and shows no weapon model or drone clip for it',()=>{
  const c={...haiti,attacks:1,history:undefined}
  // Headline category 3 is a drone. The last value is the UCDP type.
  const row=[2,-72.25,18.5,0,3,1,25,7,2,1,0] as const
  const [e]=decode(c,{names:['Ouest department','Group','Agency'],rows:[],attacks:[[...row,3]]})
  expect(e).toMatchObject({event_type:'civilian_attack',unit_type:null,title:'Attack on civilians · Ouest department'})
  expect(droneEvent(e)).toBe(false)
})
it('refuses a pack that lost its attacks instead of dropping them in silence',()=>{
  const {attacks,...older}=pack('haiti')
  expect(attacks).toHaveLength(205)
  expect(()=>decode(haiti,older)).toThrow('Missing attacks on civilians')
})

it('leaves the escalation index as it was before the attacks were added',()=>{
  // Fighting only: 22 records start in the last 60 days of the data.
  expect(haiti.trend.reduce((a,b)=>a+b)).toBe(22)
  expect(baseline(haiti)).toMatchObject({score:48,kinetic:46,velocity:51})
})
it('adds the attacks to Haiti alone',()=>{
  for(const c of monitored.filter(c=>c.id!=='haiti'&&!c.emerging)){
    expect(pack(c.id).attacks,c.id).toBeUndefined()
    expect(c.attacks,c.id).toBeUndefined()
  }
  expect(haiti.attacks).toBe(205)
  const html=renderPage('<div id="root"></div>',route(haiti))
  expect(html).toContain('384 records')
  expect(html).toContain('205 attacks on civilians')
})
