import {readFileSync} from 'node:fs'
import {describe,expect,it} from 'vitest'
import {byId,archive,monitored,simulation} from '../shared/catalog'
import {route} from '../shared/routes'
import {renderPage,sitemap} from '../shared/pages'
import {validatePrefs} from '../shared/alerts'
import {eligible} from '../worker/alerts/dispatch'
import {imports} from '../data/historical/imports'
import {campaign} from '../data/historical/campaigns'
import {decodeMaps,mapsAt,nextMap,hasTerritory} from '../shared/territory'
import {eventCursor,mapEvents} from '../src/simulation/engine'
import {servePack,storeBundle,edition} from '../worker/storage'
import {elapsed} from '../shared/time'
import {fixture} from './fixture'

function pack(id:string){
  return decodeMaps(byId.get(id)!,JSON.parse(readFileSync('public/territory/'+id+'.json','utf8')))
}

describe('Archive',()=>{
  it('only links completed wars in the archive and each replay directory without JavaScript',()=>{
    const body=(path:string)=>renderPage('<div id="root"></div>',path)
    const directory=body('/archive')
    for(const c of archive){
      expect(directory).toContain('href="'+route(c)+'"')
      expect(sitemap).toContain(route(c)+'</loc>')
      const replay=body(route(c))
      expect(replay).toContain('Campaign timeline')
      for(const other of [...monitored,simulation]){
        const href='href="'+route(other)+'"'
        expect(directory).not.toContain(href)
        expect(replay).not.toContain(href)
      }
    }
  })
  it('joins reviewed campaigns to distinct closed source periods and excludes them from alerts',()=>{
    const inventory=readFileSync('docs/archive-episodes.csv','utf8').split(/\r?\n/)
    const closed=new Set(inventory.filter(line=>line.includes(',ended,')).map(line=>'ucdp/'+line.split(',')[0]))
    const used=new Set<string>()
    const now=Date.now()
    for(const c of imports){
      expect(c.mode).toBe('archive')
      expect(c.sourceKeys?.length).toBeGreaterThan(0)
      for(const k of c.sourceKeys!){
        expect(closed.has(k),k).toBe(true)
        expect(used.has(k),k).toBe(false)
        used.add(k)
      }
      const prefs={conflicts:[c.id],cityAlerts:true,cities:[]}
      expect(validatePrefs(prefs)).toBe(false)
      // Even if a replay was re-ingested just now as a corroborated ceasefire.
      const event=campaign(c).at(-1)!
      const e={...event,event_type:'ceasefire' as const,status:'corroborated' as const,timestamp:now,source_urls:[event.source_urls[0],c.source]}
      expect(eligible(prefs,[{e,verified:now}],now-5000,now).size).toBe(0)
    }
  })
  it.each(archive)('has a bounded chronology and sources for $name',c=>{
    const rows=campaign(c),start=Date.parse(c.start),end=Date.parse(c.end!)
    expect(rows[0].timestamp).toBe(start)
    expect(rows.at(-1)?.timestamp).toBe(end)
    expect(rows.map(e=>e.timestamp)).toEqual(rows.map(e=>e.timestamp).sort((a,b)=>a-b))
    expect(eventCursor(rows,start-1)).toBe(0)
    expect(eventCursor(rows,end)).toBe(rows.length)
    expect(new Set(rows.map(e=>e.id)).size).toBe(rows.length)
    const views=['all',...c.views?.map(v=>v.id)??[]]
    for(const entry of rows){
      expect(entry.conflictId).toBe(c.id)
      expect(entry.status).toBe('reconstruction')
      expect(entry.source_urls.length).toBeGreaterThan(0)
      for(const url of entry.source_urls)expect(new URL(url).protocol).toBe('https:')
      if(entry.theater)expect(views).toContain(entry.theater)
      if(entry.coordinates){
        expect(Math.abs(entry.coordinates[0])).toBeLessThanOrEqual(180)
        expect(Math.abs(entry.coordinates[1])).toBeLessThanOrEqual(90)
      }
    }
    for(const j of c.jumps??[]){
      const t=Date.parse(j.date)
      expect(t).toBeGreaterThanOrEqual(start)
      expect(t).toBeLessThanOrEqual(end)
      expect(views).toContain(j.view??'all')
      expect(rows.some(e=>e.timestamp===t&&(!j.view||e.theater===j.view)),j.name).toBe(true)
    }
    if(hasTerritory(c.id)){
      const frames=pack(c.id)
      expect(mapsAt(frames,start-1)).toHaveLength(0)
      const keys=new Set()
      frames.forEach((f,i)=>{
        expect(views).toContain(f.theater??'all')
        expect(f.timestamp).toBeGreaterThanOrEqual(frames[i-1]?.timestamp??start)
        expect(f.timestamp).toBeLessThanOrEqual(end)
        if(f.until)expect(f.until).toBeGreaterThan(f.timestamp)
        keys.add([f.theater,f.timestamp].join(':'))
        expect(f.data.features.length).toBeGreaterThan(0)
        expect(mapsAt(frames,f.timestamp,f.theater)).toContain(f)
        expect(new URL(f.url).protocol).toBe('https:')
        for(const g of f.data.features){
          expect(['Polygon','MultiPolygon','LineString','MultiLineString']).toContain(g.geometry.type)
          expect([-1,0,1,2]).toContain(g.properties.side)
        }
      })
      expect(keys.size).toBe(frames.length)
    }
  })
  it('retires old markers during a long gap while retaining the dated chronology',()=>{
    const c=byId.get('angola')!,events=campaign(c)
    const raid=Date.parse('1981-08-23'),gap=Date.parse('1985-01-01')
    expect(mapEvents(c,events,raid)[0].place).toBe('Cahama')
    expect(mapEvents(c,events,gap)).toEqual([])
    expect(events[eventCursor(events,gap)].place).toBe('Lomba River')
  })
  it('does not imply a full 24 hours of fighting for the single-day Venezuela operation',()=>{
    const c=byId.get('venezuela')!
    expect(elapsed(Date.parse(c.start),Date.parse(c.end!))).toEqual(['0','04','43','00'])
    expect(c.start.slice(0,10)).toBe(c.end!.slice(0,10))
    expect(hasTerritory(c.id)).toBe(false)
  })
  it('keeps separate dated fronts, respects gaps and never revives older observations',()=>{
    const frames=pack('ww2')
    const t=Date.parse('1944-12-31')
    expect(mapsAt(frames,t).filter(f=>f.timestamp===t).map(f=>f.theater).sort()).toEqual(['asia','east','med'])
    expect(mapsAt(frames,t,'west').map(f=>f.timestamp)).toEqual([Date.parse('1944-12-25')])
    const gap=Date.parse('1944-06-07')
    expect(mapsAt(frames,gap,'west')).toHaveLength(0)
    expect(nextMap(frames,gap,'west')?.timestamp).toBe(Date.parse('1944-06-12'))
    expect(mapsAt(frames,gap-1,'west')[0].label).toBe('Normandy landings')
    const vn=pack('vietnam')
    expect(mapsAt(vn,Date.parse('1972-10-12'),'south')).toHaveLength(0)
    expect(mapsAt(vn,Date.parse('1973-01-27'),'south')[0].label).toContain('Paris agreement')
  })
  it('saves and reloads all simultaneous observations from D1 and R2, including dates before 1970',async()=>{
    const {db,env,objects}=await fixture()
    expect((await servePack(env,'research','archive/ucdp/235-1949')).status).toBe(404)
    expect((await servePack(env,'research','korea')).status).toBe(404)
    for(const id of ['ww1','ww2','vietnam',...imports.map(c=>c.id)]){
      const c=byId.get(id)!
      await storeBundle(env,id)
      await storeBundle(env,id)
      const frames=pack(id)
      const rows=db.prepare('SELECT at_utc,theater,frame_index,valid_until,source FROM territory_snapshots WHERE conflict_id=? ORDER BY frame_index').all(id)
      expect(rows).toEqual(frames.map((f,i)=>({at_utc:f.timestamp,theater:f.theater,frame_index:i,valid_until:f.until??null,source:f.url})))
      expect(objects.has('datasets/'+edition+'/territory/'+id+'.json')).toBe(true)
      const served=await servePack(env,'territory',id)
      expect(served.headers.get('X-LiveWar-Store')).toEqual('R2')
      expect(decodeMaps(c,await served.json() as any).map(f=>f.id)).toEqual(frames.map(f=>f.id))
      expect((await servePack(env,'territory',id,served.headers.get('etag')!)).status).toBe(304)
      expect(db.prepare('SELECT count(*) n FROM events WHERE conflict_id=?').get(id)?.n).toBe(campaign(c).length)
    }
    db.close()
  })
})
