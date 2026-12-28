import {it,expect,vi} from 'vitest'
import {releaseAsset} from '../shared/release'
import worker from '../worker/index'
import {fixture} from './fixture'

it('resolves public Vite assets only and prefers the current static release',async()=>{
  for(const name of ['index-12345678.js','webgl-device-1foPo1CB.js','worker-C_5l64ch.mjs','index-DLO-pKXA.css','lerc-wasm-CcWaYBBN.wasm']){
    expect(releaseAsset(name)?.key).toBe('web/assets/'+name)
  }
  for(const name of ['../reports/title-12345678.js','/photo-12345678.js','index.js','archive-12345678.json','index-12345678.css.map','index..test-12345678.js']){
    expect(releaseAsset(name)).toBeUndefined()
  }
  const {env,objects}=await fixture()
  const key='web/assets/index-abcdefgh.js'
  objects.set(key,'archived')
  objects.set('reports/private.json','never public')
  env.ASSETS={fetch:async(req:Request)=>req.url.endsWith('/current-abcdefgh.js')?new Response('current'):new Response(null,{status:404})} as unknown as Fetcher
  const get=vi.spyOn(env.SNAPSHOTS,'get')
  const ask=(path:string,headers?:Record<string,string>)=>worker.fetch(new Request('https://livewar.org/assets/'+path,{headers}),env,{} as ExecutionContext)
  expect(await (await ask('current-abcdefgh.js')).text()).toBe('current')
  expect((await ask('private.json')).status).toBe(404)
  expect((await ask('..%2Freports%2Fprivate.json')).status).toBe(404)
  expect(get).not.toHaveBeenCalled()
  const old=await ask('index-abcdefgh.js')
  expect(await old.text()).toBe('archived')
  expect(old.headers.get('content-type')).toBe('text/javascript')
  expect(old.headers.get('x-livewar-store')).toBe('R2')
  expect(old.headers.get('cache-control')).toContain('immutable')
  expect((await ask('index-abcdefgh.js',{'If-None-Match':old.headers.get('etag')!})).status).toBe(304)
  const missing=await ask('index-00000000.css')
  expect(missing.status).toBe(404)
  expect(missing.headers.get('cache-control')).toBe('no-store')
})

