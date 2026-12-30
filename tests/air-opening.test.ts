import {it,expect} from 'vitest'
import {byId} from '../shared/catalog'
import {DAY} from '../shared/types'
import {flightGlyphs} from '../src/globe/layers/flight'
import {havana,openingPhase,reconcileOpening} from '../src/simulation/airOpening'
import {overviewNext} from '../src/simulation/playback'
import {initCatalog} from '../worker/storage'
import {fixture} from './fixture'

const c=byId.get('cuba')!
const {order,release,impact,end}=havana
const at=(t:number)=>flightGlyphs(t,410,657)
it('starts the Cuba clock at the order and separates the release and impact',()=>{
  expect(Date.parse(c.start)).toBe(order.timestamp)
  expect([order,release,impact].map(e=>new Date(e.timestamp).toISOString().slice(11,16))).toEqual(['06:25','06:48','06:57'])
  expect([order,release].every(e=>e.coordinates===null&&!e.path&&e.status==='reconstruction')).toBe(true)
  expect(openingPhase(c,order.timestamp-1)).toBeNull()
  expect(openingPhase(c,order.timestamp)).toBe('approach')
  expect(openingPhase(c,release.timestamp)).toBe('release')
  expect(openingPhase(c,impact.timestamp)).toBe('impact')
  expect(openingPhase(c,end)).toBeNull()
  expect(openingPhase(byId.get('ukraine')!,order.timestamp)).toBeNull()
})
it('shows only aircraft on approach and releases the symbol from the lead jet',()=>{
  expect(at(order.timestamp-1)).toEqual([])
  const start=at(order.timestamp)
  expect(start).toHaveLength(4)
  expect(start.every(m=>m.visual==='fighter'&&!m.path.length&&m.e.id==='cuba-order')).toBe(true)
  expect(at(release.timestamp-1).every(g=>g.visual==='fighter')).toBe(true)
  const released=at(release.timestamp)
  expect(released[4].visual).toBe('glide')
  expect(released[4].pos).toEqual(released[0].pos)
  expect(released[0].pos[0]).toBeLessThan(start[0].pos[0])
  expect(released[0].pos[1]).toBeLessThan(start[0].pos[1])
  const incoming=at(impact.timestamp-1)
  expect(incoming[4].pos[0]).toBeCloseTo(havana.city[0],4)
  expect(incoming[4].pos[1]).toBeCloseTo(havana.city[1],4)
  expect(incoming[4].pos[2]).toBeLessThan(1)
  expect(incoming[0].angle).toBeGreaterThan(0)
  expect(incoming.flatMap(g=>g.timestamps).every(v=>v<=0)).toBe(true)
  expect(at(impact.timestamp).every(g=>g.visual==='fighter')).toBe(true)
  expect(at(end)).toEqual([])
  expect(at(order.timestamp)).toEqual(start)
})
it('keeps the approach legible as the conflict grows and the full overview at three minutes',()=>{
  const start=order.timestamp,now=start+250*DAY
  expect(overviewNext(c,start,now,start,5500)).toBe(end)
  expect(overviewNext(c,start,now,start,180000)).toBeCloseTo(now,1)
  const middle=overviewNext(c,start,now,start,5750)
  expect(overviewNext(c,start,now,middle,180000-5750)).toBeCloseTo(now,1)
  expect(overviewNext(c,start,start+DAY/3,start,90000)).toBe(start+DAY/6)
  expect(overviewNext(byId.get('ukraine')!,start,now,start,90000)).toBe(start+125*DAY)
})
it('preserves the reviewed strike and earlier evidence when an old pack arrives',()=>{
  const other='https://example.org/report'
  const updated=reconcileOpening([{...impact,source_urls:[other],timestamp:impact.timestamp+180000}])
  expect(updated.map(e=>e.id)).toEqual([order.id,release.id,impact.id])
  expect(updated[2].timestamp).toBe(impact.timestamp)
  expect(updated[2].source_urls).toContain(other)
  expect(reconcileOpening(updated)).toEqual(updated)
})
it('upgrades the existing D1 incident without losing independent sources or creating a second strike',async()=>{
  const {db,env,row,mails}=await fixture()
  db.exec(`UPDATE system_meta SET value='previous' WHERE key='edition';
    DELETE FROM events WHERE id IN ('cuba-order','cuba-release');
    UPDATE events SET occurred=occurred+180000, source_urls='["https://example.org/older"]',
      details=json_set(details,'$.timestamp',occurred+180000,'$.assessment.total',15)
      WHERE id='cuba-onset'`)
  await initCatalog(env,Date.now())
  const record=row("SELECT occurred,details,source_urls FROM events WHERE id='cuba-onset'")
  const data=JSON.parse(String(record.details))
  expect(record.occurred).toBe(impact.timestamp)
  expect(data.timestamp).toBe(impact.timestamp)
  expect(data.assessment.total).toBe(15)
  expect(data.source_urls).toEqual(JSON.parse(String(record.source_urls)))
  expect(data.source_urls).toEqual(expect.arrayContaining([...impact.source_urls,'https://example.org/older']))
  expect(row("SELECT COUNT(*) n FROM events WHERE conflict_id='cuba' AND kind='airstrike' AND status<>'reconstruction'").n).toBe(1)
  expect(row("SELECT COUNT(*) n FROM events WHERE id IN ('cuba-order','cuba-release') AND latitude IS NULL").n).toBe(2)
  expect(mails).toHaveLength(0)
})
