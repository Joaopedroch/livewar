import {readFileSync} from 'node:fs'
import {it,expect} from 'vitest'
import {monitored,simulation} from '../shared/catalog'
import {embedPath,embedded,route} from '../shared/routes'
import worker from '../worker/index'
import {fixture} from './fixture'

it('serves a frameable, unindexed embed only for real conflicts',async()=>{
  const c=monitored[0]
  expect(embedded(embedPath(c))?.id).toBe(c.id)
  expect(embedded(embedPath(simulation))).toBeNull()
  expect(embedded('/embed/no-such-conflict')).toBeNull()

  const {env}=await fixture()
  const shell=readFileSync('index.html','utf8')
  env.ASSETS={fetch:async(req:Request|URL)=>new URL(req instanceof Request?req.url:req).pathname==='/'?new Response(shell,{headers:{'Content-Type':'text/html'}}):new Response(null,{status:404})} as unknown as Fetcher
  const ask=(path:string)=>worker.fetch(new Request('https://livewar.org'+path),env,{} as ExecutionContext)

  const res=await ask(embedPath(c))
  expect(res.status).toBe(200)
  expect(res.headers.get('content-security-policy')).toBe('frame-ancestors *')
  expect(res.headers.get('x-robots-tag')).toBe('noindex')
  expect(res.headers.get('cache-control')).toContain('no-cache')
  expect(await res.text()).toMatch(new RegExp('rel="canonical" href="https?://[^/"]+'+route(c)+'"'))

  for(const path of [embedPath(simulation),'/embed/no-such-conflict']){
    const other=await ask(path)
    expect(other.headers.get('content-security-policy')).not.toBe('frame-ancestors *')
  }
})
