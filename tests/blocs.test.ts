import {it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {monitored} from '../shared/catalog'
import {blocs,blocById,membersOf,blocsOf,partyTo,statesIn,parseBlocs,pickBloc} from '../shared/blocs'

const count=(id:string)=>membersOf(blocById.get(id)!).length
it('lists current members and keeps those who left',()=>{
  expect(count('nato')).toBe(32)
  expect(count('eu')).toBe(27)
  expect(count('au')).toBe(55)
  expect(count('arab-league')).toBe(22)
  expect(count('oas')).toBe(34)
  expect(count('opec')).toBe(11)
  expect(count('ecowas')).toBe(12)
  expect(membersOf(blocById.get('opec')!)).not.toContain('ae')
  expect(membersOf(blocById.get('opec')!,2025)).toContain('ae')
  expect(membersOf(blocById.get('eu')!,2015)).toContain('gb')
  expect(membersOf(blocById.get('eu')!)).not.toContain('gb')
  expect(membersOf(blocById.get('nato')!,2022)).not.toContain('fi')
  expect(membersOf(blocById.get('ecowas')!,2020)).toEqual(expect.arrayContaining(['ml','bf','ne']))
})
it('sources every bloc and repeats no member',()=>{
  for(const b of blocs){
    expect(b.source.url,b.id).toMatch(/^https:\/\//)
    expect(b.source.url,b.id).not.toContain('wikipedia.org')
    expect(b.checked,b.id).toBe('2026-12-29')
    const codes=b.members.map(m=>m.code)
    expect(new Set(codes).size,b.id).toBe(codes.length)
  }
})
it('finds the blocs of a country and the direct parties to a conflict',()=>{
  expect(blocsOf('in').map(b=>b.id)).toEqual(expect.arrayContaining(['brics','sco','g20','quad']))
  const chosen=['nato','brics'].map(id=>blocById.get(id)!)
  const conflict=(id:string)=>monitored.find(c=>c.id===id)!.parties
  expect(partyTo(conflict('ukraine'),chosen)).toEqual([{bloc:'brics',codes:['ru']}])
  expect(partyTo(conflict('yemen'),chosen)).toEqual([])
})
it('takes parties from the conflict panel, not from its flags',()=>{
  const chosen=['sco','arab-league'].map(id=>blocById.get(id)!)
  const conflict=(id:string)=>monitored.find(c=>c.id===id)!
  // Kashmir shows the Pakistani flag, but its parties are India and Kashmir insurgents.
  expect(conflict('kashmir').flags).toContain('pk')
  expect(partyTo(conflict('kashmir').parties,chosen)).toEqual([{bloc:'sco',codes:['in']}])
  // Israel–Hezbollah shows the Lebanese flag, but Lebanon is not a party.
  expect(conflict('lebanon').flags).toContain('lb')
  expect(partyTo(conflict('lebanon').parties,chosen)).toEqual([])
  // Every state party resolves to a country listed in the conflict's own flags.
  for(const c of monitored)for(const code of statesIn(c.parties))expect(c.flags,c.id).toContain(code)
})
it('holds at most two blocs and reads them from the address',()=>{
  expect(parseBlocs('?blocs=nato,brics,eu')).toEqual(['nato','brics'])
  expect(parseBlocs('?blocs=nope,eu,eu')).toEqual(['eu'])
  expect(parseBlocs('')).toEqual([])
  expect(pickBloc(['nato'],'brics')).toEqual(['nato','brics'])
  expect(pickBloc(['nato','brics'],'eu')).toEqual(['brics','eu'])
  expect(pickBloc(['nato','brics'],'nato')).toEqual(['brics'])
})
it('has a map shape for every current member',()=>{
  const map=JSON.parse(readFileSync('public/maps/countries.geojson','utf8'))
  const shapes=new Set(map.features.map((f:{properties:{code:string}})=>f.properties.code))
  for(const b of blocs)for(const code of membersOf(b))expect(shapes.has(code),code).toBe(true)
})
