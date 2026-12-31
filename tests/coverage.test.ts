import {readFileSync} from 'node:fs'
import {it,expect} from 'vitest'
import {byId,monitored} from '../shared/catalog'
import {DAY,type HistoryPack,type WarEvent} from '../shared/types'
import {decode,mapEvents} from '../src/simulation/engine'
import {fixture} from './fixture'
import {servePack,storeBundle} from '../worker/storage'

const pack=(id:string)=>JSON.parse(readFileSync('public/history/'+id+'.json','utf8'))
const c=byId.get('colombia')!
const rows=decode(c,pack(c.id))

it('has a sourced first frame for every tracked episode and preserves original UCDP dates',()=>{
  for(const item of monitored){
    const data=pack(item.id)
    const events:WarEvent[]=item.emerging?data:decode(item,data)
    expect(events[0].timestamp,item.id).toBe(Date.parse(item.start))
    expect(events[0].source_urls.length,item.id).toBeGreaterThan(0)
    if(item.emerging)continue
    expect(events.length,item.id).toBe(item.count)
    const epoch=Date.parse(item.history?.epoch??item.start)
    const originals=events.filter(e=>e.id.startsWith('ucdp-'))
    const packed=[...data.rows,...data.attacks??[]].sort((a,b)=>a[0]-b[0])
    expect(originals.length).toBe(packed.length)
    expect(originals.every((e,i)=>e.timestamp===Math.max(epoch,Math.floor(epoch/DAY)*DAY+packed[i][0]*DAY)),item.id).toBe(true)
  }
})
it('includes every Colombian year, with conservative attribution, precision and direct citations',()=>{
  const early=rows.filter(e=>e.source==='CNMH')
  expect(early).toHaveLength(3496)
  expect(new Set(early.map(e=>e.id)).size).toBe(early.length)
  expect(new Set(early.map(e=>new Date(e.timestamp).getUTCFullYear()))).toEqual(new Set(Array.from({length:25},(_,i)=>1964+i)))
  expect(early.filter(e=>e.calendarPrecision==='month')).toHaveLength(146)
  expect(early.filter(e=>e.calendarPrecision==='year')).toHaveLength(73)
  expect(early.filter(e=>!e.coordinates)).toHaveLength(235)
  expect(early.every(e=>!e.actor.includes('FARC')&&(!e.coordinates||e.coordinates.every(n=>Number.isInteger(n*4))))).toBe(true)
  const day=Date.parse('1988-01-21T22:04Z')
  const event=mapEvents(c,rows,day).find(e=>e.id==='cnmh-3184')
  expect(event?.title).toContain('San Luis, Antioquia')
  expect(event?.source_urls[0]).toContain('3184')
  expect(mapEvents(c,rows,Date.parse(c.start))[0].title).toContain('Marquetalia')
  expect(rows.find(e=>e.id==='milestone-colombia-2016-11-24')?.title).toContain('peace accord')
  expect(()=>decode(c,{names:[],rows:[]})).toThrow('Missing regional history')
})
it('serves the historical extension through R2 and records the number of replay items in D1',async()=>{
  const {env,db}=await fixture()
  await storeBundle(env,c.id)
  const pack=await (await servePack(env,'history',c.id)).json() as HistoryPack
  expect(decode(c,pack).length).toBe(c.count)
  expect(db.prepare('SELECT entry_count FROM history_packs WHERE conflict_id=?').get(c.id)?.entry_count).toBe(c.count)
  db.close()
})
