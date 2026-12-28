import {it,expect} from 'vitest'
import {simulation} from '../shared/catalog'
import {weightedOutlook} from '../worker/intelligence/predictions'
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

it('separates diplomatic breaks from talks and links each factor to matching coverage',()=>{
  const now=Date.parse('2026-12-28T13:00:00Z')
  const {records,articles}=generateTraining(now)
  const rows=['Cuba breaks diplomatic ties with US','Ceasefire talks collapse','Mediator opens talks over ceasefire',
    'Humanitarian aid convoy delayed','US airstrikes in Havana','US airstrikes in Havana','Officials reject a bid for talks'].map((title,i)=>({...articles[i],title,id:String(i)}))
  const result=weightedOutlook(simulation,measure(simulation,records,rows,now),records,rows,now)!
  expect(result.scenarios.reduce((n,r)=>n+r.probability,0)).toEqual(100)
  const scenarios=new Map(result.scenarios.map(s=>[s.title,s]))
  expect(scenarios.get('Diplomatic engagement')?.citations).toEqual(['2'])
  expect(scenarios.get('Humanitarian access changes')?.citations).toEqual(['3'])
  expect(scenarios.get('Continued fighting')?.citations).toHaveLength(1)
  expect(scenarios.get('Continued fighting')?.factors?.[0].value).toBe('1 of 6')
  const sparse=weightedOutlook(simulation,measure(simulation,records,rows,now),records,rows.slice(0,2),now)!
  expect(sparse.scenarios.flatMap(s=>s.citations)).toEqual([])
})
