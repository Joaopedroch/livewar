import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
import {releaseAsset} from '../shared/release.ts'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const exec=promisify(execFile)
const config='production.local.json'
const wrangler=resolve('node_modules/.bin/wrangler')
const bindings=JSON.parse(readFileSync(config,'utf8'))
const bucket=bindings.r2_buckets.find(b=>b.binding==='SNAPSHOTS').bucket_name
const root=bindings.assets.directory+'/assets/'
const digest=b=>createHash('sha256').update(b).digest('hex')
const cache='work/staged-'+digest(bindings.d1_databases[0].database_id+bucket).slice(0,16)+'.json'
mkdirSync('work',{recursive:true})
const saved=existsSync(cache)?JSON.parse(readFileSync(cache,'utf8')):{}
const todo=[]
for(const file of readdirSync(root,{withFileTypes:true})){
  const asset=releaseAsset(file.name)
  if(!asset||!file.isFile())throw Error('Unexpected public build asset '+file.name)
  const path=root+file.name
  const hash=digest(readFileSync(path))
  if(saved[file.name]&&saved[file.name]!==hash)throw Error('Conflicting contents for '+file.name)
  if(!saved[file.name]||process.argv.includes('--refresh'))todo.push({file:file.name,asset,hash,path})
}
if(!readFileSync('dist/index.html','utf8').includes('/assets/index-'))throw Error('Run npm run build first')
const count=todo.length
console.log('Staging '+count+' static assets for older and newer pages.')
let completed=0
async function upload(){
  while(todo.length){
    const {file,asset,hash,path}=todo.shift()
    await exec(wrangler,['r2','object','put',bucket+'/'+asset.key,'--config',config,'--remote','--file',path,'--content-type',asset.contentType,'--cache-control','public,max-age=31536000,immutable'])
    saved[file]=hash
    writeFileSync(cache,JSON.stringify(saved))
    if(++completed%10===0||completed===count)console.log(completed+' of '+count+' staged')
  }
}
await Promise.all([upload(),upload(),upload()])
