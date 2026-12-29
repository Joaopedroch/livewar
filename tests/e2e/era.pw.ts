import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('**/api/alerts/**',route=>route.request().method()==='GET'?route.continue():route.abort())
  page.on('pageerror',err=>{throw err})
})

test('era bar lists every archived war, follows the list and opens a replay',async({page})=>{
  await page.goto('/archive',{waitUntil:'domcontentloaded'})
  const era=page.getByRole('region',{name:'Wars since 1914'})
  await expect(era).toBeVisible()
  await expect(page.locator('.legend')).toHaveCount(0)
  const rows=await page.locator('a.conflict-row').evaluateAll(a=>a.map(e=>e.getAttribute('href')).sort())
  const bars=await era.locator('a.era-war').evaluateAll(a=>a.map(e=>e.getAttribute('href')).sort())
  expect(bars).toEqual(rows)
  // Bars, labels and the axis stay inside the panel.
  const box=(await era.boundingBox())!
  for(const label of await era.locator('.era-label').all()){
    const b=(await label.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(box.x)
    expect(b.x+b.width).toBeLessThanOrEqual(box.x+box.width)
  }
  await page.locator('a.conflict-row[href="/vietnam-war-206"]').hover()
  await expect(era.locator('a.era-war[href="/vietnam-war-206"]')).toHaveClass(/focused/)
  await era.locator('a.era-war[href="/world-war-i-204"]').click()
  await expect(page).toHaveURL(/\/world-war-i-204/)
  await expect(era).toHaveCount(0)
  await expect(page.locator('.quick-replay,.timeline')).toBeVisible()
  await page.goto('/',{waitUntil:'domcontentloaded'})
  await expect(page.locator('.legend')).toBeVisible()
  await expect(page.locator('.era')).toHaveCount(0)
})
