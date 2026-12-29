import {expect,it} from 'vitest'
import {simulation} from '../shared/catalog'
import {simUnits} from '../data/simulated/strait'

const start=Date.parse(simulation.start)
const patrol=(at:number,replay=false)=>simUnits(at,replay).find(e=>e.id==='patrol')!

it('loops the Orion fighter every 21 seconds without speeding up the other units',()=>{
  const units=simUnits(start)
  const period=(id:string)=>{
    const unit=units.find(e=>e.id===id)!
    return unit.end!-unit.timestamp
  }
  expect(period('patrol')).toBe(21000)
  expect(period('scout')).toBe(68000)
  expect(period('heli')).toBe(72000)
  expect(period('fleet')).toBe(176000)
})

it.each([false,true])('keeps the patrol continuous across laps and seeks (replay %s)',replay=>{
  const first=patrol(start,replay),turn=first.end!
  const duration=turn-first.timestamp
  expect(first.path!.at(-1)).toEqual(first.path![0])
  expect(patrol(turn-1,replay).timestamp).toBe(first.timestamp)
  expect(patrol(turn,replay).timestamp).toBe(turn)
  expect(patrol(turn+duration+100,replay).timestamp).toBe(turn+duration)
  expect(patrol(start,replay)).toEqual(first)
})
