import {readFileSync,writeFileSync} from 'node:fs'
import {build} from '../data/days/build'

// npx tsx scripts/days.ts writes data/days/wars.json. Add --check to compare it without writing.
const root=new URL('../',import.meta.url),out=new URL('data/days/wars.json',root)
const wars=build(readFileSync(new URL('docs/archive-episodes.csv',root),'utf8'))
const json='[\n'+wars.map(w=>JSON.stringify(w)).join(',\n')+'\n]\n'
if(process.argv.includes('--check')){
  if(readFileSync(out,'utf8')!==json)throw Error('data/days/wars.json is out of date. Run npx tsx scripts/days.ts')
}else writeFileSync(out,json)
console.log(wars.length+' wars, '+json.length+' bytes')
