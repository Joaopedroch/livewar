import {describe,expect,it} from 'vitest'
import {existsSync} from 'node:fs'
import {modelOf,reportModel} from '../shared/models'
import {reportModels,unitFor,type EventType,type WarEvent} from '../shared/types'

const report=(event_type:EventType,title:string,extra:Partial<WarEvent>={}):WarEvent=>({
  id:'t',conflictId:'c',timestamp:0,event_type,unit_type:unitFor[event_type],actor:'A',title,coordinates:[0,0],precisionKm:5,
  precision:'minute',source_urls:[],source:'s',confidence:null,status:'reported',...extra
})

describe('models chosen from the wording of a report',()=>{
  it.each([
    ['humanitarian','UN aid convoy reaches Rafah','convoy'],
    ['naval_patrol','Submarine spotted off the coast','submarine'],
    ['airstrike','Air defence intercepts missiles over Kyiv','sam'],
    ['troop_movement','Troops dig new trenches near Pokrovsk','fortification'],
    ['artillery','HIMARS strike on depot','mlrs'],
    ['artillery','Grad rocket fire hits village','mlrs'],
    ['airstrike','Ballistic missile strike on Odesa port','missile'],
    ['airstrike','Warehouse on fire after strike','smoke'],
  ] as const)('%s: %s → %s',(type,title,model)=>{
    expect(reportModel(report(type,title))).toBe(model)
  })
  it('names the weapon before the smoke it leaves',()=>{
    expect(reportModel(report('airstrike','Missile strike leaves building burning'))).toBe('missile')
  })
  it('reads the summary as well as the title',()=>{
    expect(reportModel(report('naval_patrol','Naval activity',{summary:'A submarine surfaced near the strait.'}))).toBe('submarine')
  })
  it('needs the matching event type',()=>{
    expect(reportModel(report('statement','Minister mentions a submarine deal'))).toBeNull()
    expect(reportModel(report('diplomatic_shift','Talks on aid convoys'))).toBeNull()
  })
  it('matches whole words only',()=>{
    expect(reportModel(report('airstrike','Strike near Gradiška'))).toBeNull()
  })
  it('leaves datasets, archive packs and simulations alone',()=>{
    for(const status of ['dataset','candidate','simulated','reconstruction'] as const)
      expect(reportModel(report('airstrike','Missile strike',{status}))).toBeNull()
    expect(modelOf(report('naval_patrol','Submarine',{model:'battleship'}))).toBe('battleship')
  })
  it('falls back to the unit, and to a pin without one',()=>{
    expect(modelOf(report('airstrike','Strike on depot'))).toBe('strike')
    expect(modelOf(report('humanitarian','Aid delivered'))).toBeNull()
  })
  it('ships a sprite and a model for each one',()=>{
    for(const m of reportModels){
      expect(existsSync('public/models/'+m+'.glb')).toBe(true)
      expect(existsSync('public/sprites/'+m+'.webp')).toBe(true)
    }
  })
})
