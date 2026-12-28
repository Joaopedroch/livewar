import {test,expect} from '@playwright/test'

// Hold the app and then the base map independently, even on a warm local cache.
const entry=/\/(?:src\/main\.tsx|assets\/index-[^/]+\.js)(?:\?.*)?$/
function gate(){
  let release!:()=>void
  const ready=new Promise<void>(resolve=>{release=resolve})
  return {ready,release}
}

for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  test('the globe and panel keep their footprint through startup at '+viewport.width+'px',async({page})=>{
    const app=gate(),tiles=gate()
    await page.setViewportSize(viewport)
    if(viewport.width===390)await page.emulateMedia({reducedMotion:'reduce'})
    await page.addInitScript(()=>{
      const sample=()=>{
        const reader=document.querySelector('.reader')
        if(reader?.getClientRects().length)document.documentElement.dataset.readerFlash='true'
        if(!document.querySelector('.map[data-idle=yes]'))requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await page.route(entry,async r=>{await app.ready;await r.continue()})
    await page.route('**/maps/coast.geojson',async r=>{await tiles.ready;await r.continue()})
    try{
      await page.goto('/',{waitUntil:'commit'})
      await expect(page.locator('#startup')).toBeVisible()
      await expect(page.locator('.reader')).toBeHidden()
      await expect(page.locator('.reader [href="/russia-ukraine-102"]')).toHaveCount(1)
      expect(await page.locator('#startup').boundingBox()).toEqual({x:0,y:0,...viewport})
      const panel=await page.locator('.boot-panel').boundingBox()
      const globe=await page.locator('.boot-globe').boundingBox()
      expect(globe!.width).toBeGreaterThan(300)
      if(viewport.width===390)await expect(page.locator('.boot-list')).toHaveCSS('animation-name','none')
      app.release()
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await expect(page.locator('.world .boot-globe')).toBeVisible()
      expect(await page.locator('.rail').boundingBox()).toEqual(panel)
      expect(await page.locator('.world .boot-globe').boundingBox()).toEqual(globe)
      tiles.release()
      await expect(page.locator('.map')).toHaveAttribute('data-idle','yes',{timeout:22000})
      await expect(page.locator('.boot-map')).toHaveCount(0)
      const live=await page.locator('.limb').boundingBox()
      for(const field of ['x','y','width','height'] as const){
        expect(Math.abs(globe![field]-live![field])).toBeLessThan(1)
      }
      expect(await page.locator('html').getAttribute('data-reader-flash')).toBeNull()
      await expect(page.locator('[data-pin=ukraine] .pin-button')).toBeVisible()
    }finally{
      app.release();tiles.release()
    }
  })
}

test('a failed entry script reveals the readable conflict page',async({page})=>{
  await page.route(entry,r=>r.abort('failed'))
  await page.goto('/russia-ukraine-102',{waitUntil:'domcontentloaded'})
  await expect(page.locator('#startup')).toBeHidden()
  await expect(page.locator('.reader h1')).toContainText('Ukraine')
  await expect(page.locator('.reader a[href="/archive"]')).toBeVisible()
})

test.describe('without JavaScript',()=>{
  test.use({javaScriptEnabled:false})
  test('the server directory and historical links remain usable',async({page})=>{
    await page.goto('/')
    await expect(page.locator('#startup')).toBeHidden()
    await expect(page.locator('.reader h1')).toHaveText('Global conflict map')
    await page.locator('.reader a[href="/world-war-ii-205"]').click()
    await expect(page.getByRole('heading',{name:'Campaign timeline'})).toBeVisible()
  })
})


test('on a stalled connection only the reader can switch to text',async({page})=>{
  const app=gate()
  await page.clock.install()
  await page.route(entry,async r=>{await app.ready;await r.continue()})
  try{
    await page.goto('/sudan-civil-war-103',{waitUntil:'commit'})
    await expect(page.locator('#startup')).toBeVisible()
    const text=page.getByRole('button',{name:'Open text view'})
    await expect(text).toBeHidden()
    await page.clock.fastForward(25000)
    await expect(page.locator('.reader')).toBeHidden()
    await text.click()
    await expect(page.locator('.reader h1')).toContainText('Sudan')
    app.release()
    await page.waitForLoadState('domcontentloaded')
    await expect(page.locator('.reader')).toBeVisible()
    await expect(page.locator('.app')).toHaveCount(0)
  }finally{app.release()}
})

test('slow scores keep the list steady and never block offline browsing',async({page})=>{
  const scores=gate()
  await page.route('**/api/state',async r=>{await scores.ready;await r.continue()})
  try{
    await page.goto('/',{waitUntil:'domcontentloaded'})
    const rows=page.locator('.catalog-list')
    await expect(rows).toHaveAttribute('aria-busy','true')
    await expect(rows.locator('.boot-rows')).toBeVisible()
    const first=rows.locator('.conflict-row').first()
    await expect(first).toBeHidden()
    await expect(rows).toHaveAttribute('aria-busy','false',{timeout:4500})
    await expect(first).toBeVisible()
    await first.click()
    await expect(page.locator('.identity h1')).toBeVisible()
  }finally{scores.release()}
})
