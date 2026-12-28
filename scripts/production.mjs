import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const {values:flags}=parseArgs({options:{
  mail:{type:'boolean'},'no-mail':{type:'boolean'},discover:{type:'boolean'},check:{type:'boolean'}
}})
if(flags.mail&&flags['no-mail'])throw Error('Choose a single delivery setting')
const file='production.local.json'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const config=read('wrangler.jsonc')
const previous=existsSync(file)?read(file):null
const db=config.d1_databases.find(d=>d.binding==='DB')
function discover(){
  // Looking up the database by name with "d1 info" uses the template's dummy ID.
  const list=JSON.parse(execFileSync(resolve('node_modules/.bin/wrangler'),['d1','list','--json'],{encoding:'utf8'}))
  const matches=list.filter(d=>d.name===db.database_name)
  if(matches.length!==1)throw Error('Choose the LiveWar Cloudflare account or provide LIVEWAR_D1_ID')
  return matches[0].uuid
}
const saved=previous?.d1_databases?.find(d=>d.binding===db.binding&&d.database_name===db.database_name)?.database_id
const id=flags.discover?discover():(process.env.LIVEWAR_D1_ID||saved||discover())
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||id===db.database_id)throw Error('Invalid LiveWar D1 ID')
if(saved&&saved!==id)throw Error('Database differs from the saved LiveWar configuration. Check your account and database.')
db.database_id=id
config.routes=[{pattern:new URL(config.vars.PUBLIC_ORIGIN).hostname,custom_domain:true}]
const mail=flags.mail||(!flags['no-mail']&&previous?.vars?.EMAIL_DELIVERY==='cloudflare')
if(mail)config.vars.EMAIL_DELIVERY='cloudflare'
else delete config.send_email
const contents=JSON.stringify(config,null,2)+'\n'
if(flags.check){
  if(!previous||readFileSync(file,'utf8')!==contents)throw Error('Run npm run cf:config to refresh the production configuration')
}else{
  const tmp='production.'+process.pid+'.local'
  writeFileSync(tmp,contents,{mode:0o600,flag:'wx'})
  renameSync(tmp,file)
}
console.log((flags.check?'Verified ':'Prepared ')+file+' for '+config.name+' on '+config.routes[0].pattern+'. Email delivery is '+config.vars.EMAIL_DELIVERY+'.')

