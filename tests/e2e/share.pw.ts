import {expect,test,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const report={id:'fixture-ordinary',conflictId:'cuba',event_type:'statement',unit_type:null,actor:'Officials',
  title:'New public statement from Havana',place:'Havana',coordinates:null,precisionKm:null,precision:'minute',
  timeBasis:'publication',source:'Fixture',source_urls:[],status:'reported',timestamp:Date.now()-40000}
test.beforeEach(async({page})=>{
  await page.routeWebSocket('**/api/stream',socket=>socket.onMessage(msg=>{if(msg==='ping')socket.send('pong')}))
  await page.route('**/api/conflicts/cuba',r=>r.fulfill({json:{seq:1,events:[report],articles:[]}}))
  page.on('pageerror',err=>{throw err})
})

test('ordinary Cuba links open the report and Share stays separate from Replay on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/usa-cuba-101?event='+report.id,{waitUntil:'domcontentloaded'})
  await expect(page.locator('.event-focus h2')).toHaveText(report.title)
  const share=button(page,'Share this event'),replay=button(page,'Replay from this event')
  const a=await replay.boundingBox(),b=await share.boundingBox()
  expect(a!.x+a!.width).toBeLessThanOrEqual(b!.x)
  await share.click()
  await expect(page.getByRole('dialog',{name:'Share event'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(share).toBeFocused()
  await replay.click()
  await expect(page.getByRole('slider',{name:'Replay date'})).toBeVisible()
})

test('PNG actions wait for a complete image and recover if the map fails',async({page})=>{
  await page.goto('/usa-cuba-101?event='+report.id,{waitUntil:'domcontentloaded'})
  const share=button(page,'Share this event'),save=button(page,'Download PNG'),copy=button(page,'Copy image')
  await expect(share).toBeVisible()
  let release!:()=>void
  const gate=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/maps/countries.geojson',async r=>{await gate;await r.fulfill({status:503})},{times:1})
  await share.click()
  await expect(page.getByText('Preparing image…')).toBeVisible()
  await expect(copy).toBeDisabled()
  await expect(save).toBeDisabled()
  await expect(button(page,'Copy event link')).toBeEnabled()
  release()
  await button(page,'Try again').click()
  await expect(copy).toBeEnabled()
  const downloading=page.waitForEvent('download')
  await save.click()
  const file=await readFile(await (await downloading).path())
  expect(file.readUInt32BE(16)).toBe(1200)
  expect(file.readUInt32BE(20)).toBe(630)
  // The text column must contain rendered glyphs, not just the background.
  expect(await page.locator('.share-preview canvas').evaluate(node=>{
    const pixels=(node as HTMLCanvasElement).getContext('2d')!.getImageData(600,60,580,420).data
    return pixels.some((channel,i)=>i%4===0&&channel>180)
  })).toBe(true)
})

test('a drone warning opens as a news report without a weapon or an approach clip',async({page})=>{
  const e={...report,conflictId:'ukraine',event_type:'drone',unit_type:'drone',title:'City braces for a possible drone attack',coordinates:[30.5,50.5]}
  await page.route('**/api/conflicts/ukraine',r=>r.fulfill({json:{seq:1,events:[e],articles:[]}}))
  await page.goto('/russia-ukraine-102?event='+e.id,{waitUntil:'domcontentloaded'})
  await expect(page.locator('.event-focus h2')).toHaveText(e.title)
  await expect(page.locator('.event-focus .lucide-newspaper')).toBeVisible()
  await expect(page.locator('.event-focus .model-sprite,.drone-replay')).toHaveCount(0)
})

test('a shared historical event seeks the matching time and clears the landscape timeline',async({page})=>{
  await page.setViewportSize({width:844,height:390})
  await page.goto('/usa-venezuela-201?event=ve-strikes',{waitUntil:'domcontentloaded'})
  await expect(page.locator('.event-focus h2')).toContainText('Caracas')
  await expect(page.getByRole('slider',{name:'Replay date'})).toHaveValue(String(134*60000))
  const card=await page.locator('.event-focus').boundingBox()
  const timeline=await page.locator('.timeline').boundingBox()
  expect(card!.y+card!.height).toBeLessThanOrEqual(timeline!.y)
  await button(page,'Share this event').click()
  await expect(button(page,'Download PNG')).toBeInViewport()
})

test('a narrow embed keeps the map legend above the source link and can open its methods',async({page})=>{
  await page.setViewportSize({width:390,height:420})
  await page.goto('/embed/russia-ukraine-102',{waitUntil:'domcontentloaded'})
  const key=page.locator('.territory-key')
  await expect(key).toBeVisible()
  const box=await key.boundingBox()
  const footer=await page.locator('.embed-foot').boundingBox()
  expect(box!.y+box!.height).toBeLessThanOrEqual(footer!.y)
  await key.click()
  await expect(page.getByRole('dialog',{name:'Sources and methods'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.embed-head')).toBeVisible()
  await expect(page).toHaveURL(/\/embed\/russia-ukraine-102$/)
})

test('the archive locator stays clear of the footer in a phone embed',async({page})=>{
  await page.setViewportSize({width:320,height:420})
  await page.goto('/embed/world-war-i-204',{waitUntil:'domcontentloaded'})
  const inset=page.locator('.archive-inset')
  await expect(inset).toBeInViewport()
  const box=await inset.boundingBox()
  const footer=await page.locator('.embed-foot').boundingBox()
  expect(box!.y+box!.height).toBeLessThanOrEqual(footer!.y)
})
