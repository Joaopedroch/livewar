import {presentEnglish} from './translation/display'
import {embedded,formPaths,lookup,paths,route} from '../shared/routes'
import {renderPage,sitemap,robots} from '../shared/pages'
import {releaseAsset} from '../shared/release'
import type {WarEvent} from '../shared/types'
import {Hono} from 'hono'
import {consume,schedule} from './scheduler'
import {api} from './api/state'
import {alerts} from './alerts/subscriptions'
import {type Context, type Env, type Job,isLocal,json} from './env'
import {hub} from './realtime/hub'
export {StreamHub} from './realtime/hub'
const app=new Hono<Context>()
app.route('/api/alerts',alerts)
app.route('/api',api)
app.get('/api/health',async c=>json({ok:!!await c.env.DB.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').first()}))
app.get('/api/stream',async c=>{
  const origin=c.req.header('origin')??''
  if(origin&&origin!==c.env.PUBLIC_ORIGIN&&!(isLocal(c.env)&&/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)))return json({error:'Origin rejected'},403)
  return hub(c.env).fetch('https://stream/connect',{headers:c.req.raw.headers})
})
app.get('/robots.txt',c=>c.text(robots))
app.get('/sitemap.xml',c=>c.body(sitemap,200,{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public,max-age=600'}))
// Static assets are served first. During rollout a page may still refer to
// a different version's immutable JS or CSS. Never expose the data prefixes.
app.get('/assets/:file',async c=>{
  const current=await c.env.ASSETS.fetch(c.req.raw)
  if(current.status!==404)return current
  const asset=releaseAsset(c.req.param('file'))
  if(!asset)return current
  const saved=await c.env.SNAPSHOTS.get(asset.key)
  if(!saved)return new Response('File unavailable',{status:404,headers:{'Cache-Control':'no-store'}})
  const headers={'Content-Type':asset.contentType,'Cache-Control':'public,max-age=31536000,immutable',
    'X-Content-Type-Options':'nosniff','X-LiveWar-Store':'R2',ETag:saved.httpEtag}
  if(c.req.header('if-none-match')===saved.httpEtag)return new Response(null,{status:304,headers})
  return new Response(saved.body,{headers})
})
app.get('*',async c=>{
  const url=new URL(c.req.url)
  if(url.pathname.startsWith('/api/'))return json({error:'Unknown route'},404)
  const path=url.pathname.replace(/\/+$/,'')||'/'
  const framed=embedded(path)
  if(framed){
    const shell=await c.env.ASSETS.fetch(new URL('/',url))
    if(!shell.ok)return shell
    // Any site may frame the embed. The canonical link points at the full page.
    return c.html(renderPage(await shell.text(),route(framed)),200,{'Cache-Control':'no-cache,must-revalidate',
      'X-Robots-Tag':'noindex','Content-Security-Policy':'frame-ancestors *','Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'})
  }
  const conflict=lookup(path)
  const canonical=conflict?route(conflict):path==='/index.html'?'/':path
  if(!paths.includes(canonical)&&!formPaths.includes(canonical)){
    // Workers with assets normally serve static files first. The fallback is
    // also used by local previews and when a deployment runs Worker first.
    const res=await c.env.ASSETS.fetch(c.req.raw)
    return res.status!==404?res:c.html('<!doctype html><title>Page unavailable | LiveWar</title><h1>Page unavailable</h1><a href="/">Explore the global conflict map</a>',404,{'X-Robots-Tag':'noindex'})
  }
  if(canonical!==url.pathname)return c.redirect(canonical+url.search,301)
  const shell=await c.env.ASSETS.fetch(new URL('/',url))
  if(!shell.ok)return shell
  const updates:WarEvent[]=[]
  if(conflict?.mode==='monitored'){
    try{
      const latest=await c.env.DB.prepare("SELECT details FROM (SELECT details,occurred,row_number() OVER (PARTITION BY occurred / 86400000 ORDER BY occurred DESC,published DESC,id DESC) AS position FROM events WHERE conflict_id=? AND occurred<=? AND status IN ('reported','corroborated','disputed') AND id NOT LIKE 'cuba-%') WHERE position=1 ORDER BY occurred DESC LIMIT 6").bind(conflict.id,Date.now()).all<{details:string}>()
      const events:WarEvent[]=latest.results.map(row=>JSON.parse(row.details))
      await presentEnglish(c.env,{events})
      updates.push(...events)
    }catch{console.warn('Recent headlines unavailable on page',conflict.id)}
  }
  const privatePage=formPaths.includes(path)
  return c.html(renderPage(await shell.text(),canonical,updates),200,{
    'Cache-Control':privatePage?'no-store':'no-cache,must-revalidate',
    'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff',
    ...(privatePage?{'X-Robots-Tag':'noindex,nofollow'}:{})
  })
})
app.notFound(()=>json({error:'Unknown route'},404))
app.onError((error,c)=>{
  console.error('Request error',c.req.path,error.name)
  return json({error:'Request failed'},500)
})
export default {
  fetch:app.fetch,
  async scheduled(event:ScheduledController,env:Env){await schedule(env,event.scheduledTime)},
  async queue(messages:MessageBatch<Job>,env:Env){await consume(env,messages)}
} satisfies ExportedHandler<Env,Job>
