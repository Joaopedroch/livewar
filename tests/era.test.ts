import {describe,expect,it} from 'vitest'
import {archive} from '../shared/catalog'
import {eraLayout,eraStart,eraTicks} from '../shared/era'

const year=(y:number,m=1)=>Date.UTC(y,m-1,1)
const item=(id:string,from:number,to:number,label=id)=>({id,label,start:new Date(from).toISOString(),end:new Date(to).toISOString()})

describe('Era bar',()=>{
  it('places every archive war inside the axis in date order',()=>{
    const end=Date.parse('2027-01-01')
    const rows=eraLayout(archive,{start:eraStart,end,width:1000})
    expect(rows.map(r=>r.id).sort()).toEqual(archive.map(c=>c.id).sort())
    for(const r of rows){
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.x+r.w).toBeLessThanOrEqual(1000)
    }
    const ww1=rows.find(r=>r.id==='ww1')!,ww2=rows.find(r=>r.id==='ww2')!
    expect(ww1.x).toBeLessThan(ww2.x)
    expect(ww1.x).toBeCloseTo((Date.parse('1914-07-28')-eraStart)/(end-eraStart)*1000,0)
  })
  it('keeps a one-day operation visible',()=>{
    const r=eraLayout([item('raid',year(2000),year(2000)+3600e3)],{start:year(1900),end:year(2000,2),width:800})[0]
    expect(r.w).toBeGreaterThanOrEqual(4)
    expect(r.x+r.w).toBeLessThanOrEqual(800)
  })
  it('moves a war to another lane when its bar or label would collide',()=>{
    const rows=eraLayout([
      item('a',year(1950),year(1960),'A long conflict name'),
      item('b',year(1961),year(1962)),
      item('c',year(1990),year(1991))
    ],{start:year(1900),end:year(2000),width:1000,charWidth:7})
    const lane=Object.fromEntries(rows.map(r=>[r.id,r.lane]))
    expect(lane.a).toBe(0)
    expect(lane.b).toBe(1)
    expect(lane.c).toBe(0)
  })
  it('turns a label near today back toward the past',()=>{
    const [early,late]=eraLayout([item('a',year(1910),year(1911),'Early war'),item('b',year(1998),year(1999),'A late operation')],{start:year(1900),end:year(2000),width:1000,charWidth:7})
    expect(early.flip).toBe(false)
    expect(late.flip).toBe(true)
  })
  it('marks decades and never repeats the end',()=>{
    const ticks=eraTicks(eraStart,Date.parse('2026-12-29'),20)
    expect(ticks.map(t=>t.label)).toEqual(['1920','1940','1960','1980','2000','2020'])
  })
})
