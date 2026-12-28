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
app.notFound(c=>c.req.path.startsWith('/api/')?json({error:'Unknown route'},404):c.env.ASSETS.fetch(c.req.raw))
app.onError((error,c)=>{
  console.error('Request error',c.req.path,error.name)
  return json({error:'Request failed'},500)
})
export default {
  fetch:app.fetch,
  async scheduled(event:ScheduledController,env:Env){await schedule(env,event.scheduledTime)},
  async queue(messages:MessageBatch<Job>,env:Env){await consume(env,messages)}
} satisfies ExportedHandler<Env,Job>
