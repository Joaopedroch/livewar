import {it,expect} from 'vitest'
import {simulation} from '../shared/catalog'
import {measure} from '../worker/intelligence/escalation'
import {generateTraining} from '../data/simulated/strait'

it('retains the newest instance of a repeating bulletin even in reverse chronological order',()=>{
  const now=Date.parse('2026-12-28T13:00:00Z')
  const {records,articles}=generateTraining(now)
  const result=measure(simulation,records,articles,now)
  expect(result).toEqual(measure(simulation,records,articles.slice().reverse(),now))
  expect(result.coverage).toBe(3)
  expect(result.velocity).toBeGreaterThan(0)
  expect(result.rhetoric).not.toBeNull()
})

it('uses the latest publication revision for the escalation window',()=>{
  const now=Date.parse('2026-12-28T13:00:00Z')
  const {records,articles}=generateTraining(now)
  const rolling=articles.slice(0,20).map(a=>({...a,published:now-864000000,revised:a.published}))
  expect(measure(simulation,records,rolling,now)).toEqual(measure(simulation,records,articles.slice(0,20),now))
})
