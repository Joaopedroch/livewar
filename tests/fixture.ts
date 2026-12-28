import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import type {Env,Job} from '../worker/env'
import {initCatalog} from '../worker/storage'

export interface TestMessage {to:string;subject:string;text:string;html:string;headers?:Record<string,string>}
export async function fixture(){
  const db=new DatabaseSync(':memory:')
  for(const sql of readdirSync('worker/migrations').filter(p=>p.endsWith('.sql')).sort())db.exec(readFileSync('worker/migrations/'+sql,'utf8'))
  function prepare(sql:string,params:any[]=[]){
    const execute=()=>{
      const rows=db.prepare(sql).all(...params)
      const changes=db.prepare('SELECT changes() n').get()!.n
      return {success:true,results:rows,meta:{changes}}
    }
    return {
      execute,bind:(...p:any[])=>prepare(sql,p),all:async()=>execute(),run:async()=>execute(),
      first:async(key?:string)=>{const row=execute().results[0];return key?row?.[key]??null:row??null}
    }
  }
  const DB={prepare,batch:async (queries:ReturnType<typeof prepare>[])=>{
    db.exec('BEGIN IMMEDIATE')
    try{const results=queries.map(s=>s.execute());db.exec('COMMIT');return results}
    catch(e){db.exec('ROLLBACK');throw e}
  }}
  const objects=new Map<string,string|ArrayBuffer>()
  const jobs:Job[]=[],mails:TestMessage[]=[],signals:unknown[]=[]
  const env={DB,PUBLIC_ORIGIN:'http://127.0.0.1:5173',LOCAL_DEV:'true',EMAIL_DELIVERY:'local',EMAIL_FROM:'alerts@livewar.org',DAILY_EMAIL_LIMIT:'200',ALERT_SECRET:randomBytes(32).toString('hex'),OPENAI_MODEL:'test-model',
    LIVE_FEEDS:'false',EMAIL:{send:async(m:TestMessage)=>{mails.push(m);return {messageId:"fixture-mail-"+mails.length}}},
    POLL:{send:async(body:Job)=>jobs.push(body),sendBatch:async(rows:{body:Job}[])=>jobs.push(...rows.map(j=>j.body))},
    STREAM:{idFromName:(n:string)=>n,get:()=>({fetch:async(_:string,init:RequestInit)=>{signals.push(JSON.parse(String(init.body)));return new Response(null,{status:204})}})},
    ASSETS:{fetch:async(url:string)=>new Response(readFileSync('public'+new URL(url).pathname),{headers:{'Content-Type':'application/json'}})},
    SNAPSHOTS:{put:async(k:string,v:string|ArrayBuffer)=>objects.set(k,v),get:async(k:string)=>objects.has(k)?{body:objects.get(k),httpEtag:'"fixture"'}:null}
  } as unknown as Env
  await initCatalog(env,Date.now())
  const row=(sql:string)=>db.prepare(sql).get()!
  const count=(table:string)=>Number(row('SELECT count(*) n FROM '+table).n)
  jobs.length=0
  return {env,db,row,count,jobs,mails,objects,signals}
}
