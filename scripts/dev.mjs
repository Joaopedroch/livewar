import {randomBytes} from 'node:crypto'
import {existsSync,writeFileSync} from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
process.env.WRANGLER_SEND_METRICS='false'
// node_modules/.bin holds shell scripts that Windows cannot spawn, so run each CLI with Node.
const clis={vite:'vite/bin/vite.js',wrangler:'wrangler/bin/wrangler.js'}
const bin=cmd=>path.resolve('node_modules',clis[cmd])
const windows=process.platform==='win32'
// Windows has no process groups: taskkill takes workerd and other grandchildren down too.
function stop(p){
  try{
    if(windows)execFileSync('taskkill',['/pid',String(p.pid),'/t','/f'],{stdio:'ignore'})
    else process.kill(-p.pid,'SIGTERM')
  }catch{p.kill('SIGTERM')}
}
if(!existsSync('.dev.vars'))writeFileSync('.dev.vars','ALERT_SECRET='+randomBytes(32).toString('hex')+'\n',{mode:0o600,flag:'wx'})
const feeds=process.env.LIVE_FEEDS!=='false'&&!process.argv.includes('--seed')
const translate=feeds&&process.argv.includes('--translate')
const children=[]
let exiting=false,clock
function close(code=0){
  if(exiting)return
  exiting=true
  clearTimeout(clock)
  for(const p of children)if(p.exitCode===null)stop(p)
  process.exitCode=code
}
process.on('SIGINT',()=>close())
process.on('SIGTERM',()=>close())
function serve(cmd,args){
  const child=spawn(process.execPath,[bin(cmd),...args],{stdio:'inherit',detached:!windows})
  children.push(child)
  child.once('exit',code=>{if(!exiting)close(code??1)})
}
execFileSync(process.execPath,[bin('vite'),'build'],{stdio:['ignore','ignore','inherit']})
execFileSync(process.execPath,[bin('wrangler'),'d1','migrations','apply','livewar','--local'],{stdio:'inherit'})
const local='http://127.0.0.1:8787'
serve('wrangler',['dev',...(translate?[]:['--local','--var','TRANSLATION_DAILY_LIMIT:0']),'--port','8787','--ip','127.0.0.1','--var','LOCAL_DEV:true','--var','EMAIL_DELIVERY:local','--var','PUBLIC_ORIGIN:http://127.0.0.1:5173','--var','LIVE_FEEDS:'+String(feeds)])
async function schedule(){
  if(exiting)return
  try{
    const r=await fetch(local+'/cdn-cgi/local/scheduled?cron=*+*+*+*+*&format=json',{signal:AbortSignal.timeout(60000)})
    if(!r.ok||(await r.json()).outcome!=='ok')throw Error('Local trigger failed')
    console.log('[LiveWar] Feed cycle '+new Date().toISOString()+(feeds?'':' (simulation only)'))
  }catch{console.warn('[LiveWar] Could not trigger refresh. Retrying shortly.');if(!exiting)clock=setTimeout(schedule,20000);return}
  if(!exiting)clock=setTimeout(schedule,60000-(Date.now()%60000)+1200)
}
let ready=false
for(let n=0;n<100&&!exiting;n++){
  try{const r=await fetch(local+'/api/health');if(r.ok&&(await r.json()).ok){ready=true;break}}catch{}
  await delay(350)
}
if(ready&&!exiting){
  serve('vite',['--host','127.0.0.1','--port','5173','--strictPort'])
  void schedule()
}else if(!exiting){console.error('Local Worker did not start.');close(1)}

