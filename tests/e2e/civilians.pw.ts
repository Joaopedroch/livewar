import {test,expect,type Page} from '@playwright/test'

const open=async(page:Page,path:string)=>{
  await page.goto(path,{waitUntil:'domcontentloaded'})
  await expect(page.locator('.map')).toHaveAttribute('data-idle','yes',{timeout:22000})
}
const choice=(page:Page,name:string|RegExp)=>page.getByRole('group',{name:'Records shown'}).getByRole('button',{name})
const marks=(page:Page,type:string)=>page.locator('.map').getAttribute('data-'+type).then(Number)

test('Haiti marks attacks on civilians apart from fighting and shows either one alone',async({page})=>{
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  await expect(choice(page,'All')).toHaveAttribute('aria-pressed','true')
  await expect(choice(page,/^Fighting/)).toContainText('179')
  await expect(choice(page,/^Attacks on civilians/)).toContainText('205')
  await expect.poll(()=>marks(page,'fighting')).toBeGreaterThan(0)
  await expect.poll(()=>marks(page,'attacks')).toBeGreaterThan(0)
  await expect(page.locator('.hist.fighting i[style*="height"]')).not.toHaveCount(0)

  // UCDP could not name this attacker. A bare source name would read as one.
  const unnamed=page.locator('.event-row').filter({hasText:'8 Jun 2026 – 9 Jun 2026'})
  await expect(unnamed).toContainText('Group not identified')
  await expect(unnamed).not.toContainText('Haiti Libre')

  const rows=page.locator('.event-row b')
  await choice(page,/^Attacks on civilians/).click()
  await expect.poll(()=>marks(page,'fighting')).toBe(0)
  await expect.poll(()=>marks(page,'attacks')).toBeGreaterThan(0)
  await expect(rows.first()).toContainText('Attack on civilians')
  expect((await rows.allTextContents()).filter(t=>!t.startsWith('Attack on civilians'))).toEqual([])

  // The same control works from the keyboard.
  await choice(page,/^Fighting/).focus()
  await page.keyboard.press('Enter')
  await expect.poll(()=>marks(page,'attacks')).toBe(0)
  expect((await rows.allTextContents()).filter(t=>t.startsWith('Attack on civilians'))).toEqual([])
  await choice(page,'All').click()
  await expect.poll(()=>marks(page,'attacks')).toBeGreaterThan(0)
})
test('an attack names who UCDP attributes it to, links its record and offers no weapon animation',async({page})=>{
  await open(page,'/haiti-121?t='+Date.parse('2025-09-12'))
  await choice(page,/^Attacks on civilians/).click()
  await page.locator('.event-row').filter({hasText:/11 Sept? 2025 – 12 Sept? 2025/}).click()
  const card=page.getByRole('region',{name:'Event details'})
  await expect(card).toContainText('Attack on civilians')
  await expect(card).toContainText('Attributed to')
  await expect(card).toContainText('Viv Ansanm')
  await expect(card).toContainText('One-sided violence')
  await card.locator('summary').click()
  await expect(card.getByRole('link',{name:/UCDP record 597955/})).toBeVisible()
  await expect(card.getByRole('button',{name:'Replay from this event'})).toHaveCount(0)
})
test('a marker with several attacks never hands them all to the latest attacker',async({page})=>{
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  await choice(page,/^Attacks on civilians/).click()
  await expect.poll(()=>marks(page,'fighting')).toBe(0)
  // One quarter-degree cell over Port-au-Prince. In the 30 days before, UCDP has the
  // government on 24 June, a gang on 14 June and an unnamed group on 8 June.
  await page.mouse.click(936,404)
  const card=page.getByRole('region',{name:'Event details'})
  await expect(card).toContainText('24 Jun 2026')
  await expect(card).toContainText('Attributed toGovernment of Haiti')
  await expect(card).toContainText('Other attacks here2 within 30 days')
  await expect(card).not.toContainText('Events3')
})
test('the timeline has a table of the same records for screen readers',async({page})=>{
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  // Counted in the UCDP files by start year.
  await expect(page.getByRole('table',{name:'UCDP records by year'}).getByRole('row')).toHaveText(
    ['YearFightingAttacks on civilians','20244757','202582106','20265042'])
  // A filter hides markers. It must not turn the other type into zeros.
  await choice(page,/^Attacks on civilians/).click()
  await expect.poll(()=>marks(page,'fighting')).toBe(0)
  await expect(page.getByRole('table',{name:'UCDP records by year'}).getByRole('row').nth(1)).toHaveText('20244757')
})
test('a replay without these records says what it leaves out',async({page})=>{
  await open(page,'/sudan-civil-war-103?t='+Date.parse('2025-11-01'))
  await expect(page.getByRole('group',{name:'Records shown'})).toHaveCount(0)
  await page.getByRole('button',{name:'Coverage'}).click()
  const dialog=page.getByRole('dialog')
  await expect(dialog).toContainText('602 records of attacks on civilians in Sudan')
  // Best, low and high estimates from the UCDP files, never the best alone.
  await expect(dialog).toContainText('68,153 deaths (13,717 to 84,972)')
  await expect(dialog).toContainText('29–67%')
  await page.getByRole('button',{name:'Coverage',exact:true}).last().click()
  await dialog.getByText('What each replay leaves out').click()
  const row=(name:string)=>dialog.locator('.source-row').filter({hasText:name})
  await expect(row('Sudan civil war')).toContainText('29–67%')
  await expect(row('Eastern DR Congo')).toContainText('32–48%')
  await expect(row('Russia–Ukraine war')).toContainText('<1%')
  await expect(row('Haiti gang conflict')).toHaveCount(0)
})
test('an older coverage file without these records does not take the notes down',async({page})=>{
  await page.route('**/history/coverage.json',r=>r.fulfill({json:{through:'2026-11-30',unresolved:[],archived:{}}}))
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  await page.getByRole('button',{name:'Coverage'}).click()
  await expect(page.getByRole('dialog')).toContainText('384 UCDP records')
})
test('the Haiti methods name the share, the UCDP threshold and what still sits elsewhere',async({page})=>{
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  await page.getByRole('button',{name:'Coverage'}).click()
  const dialog=page.getByRole('dialog')
  await expect(dialog).toContainText('205 of the 384 records are attacks on civilians')
  await expect(dialog).toContainText('54–57%')
  await expect(dialog).toContainText('at least 25 such deaths in a year')
  await expect(dialog).toContainText('Civilians killed in fighting stay in the fighting records')
})
for(const width of [320,390])test('the choice fits a '+width+' px phone and answers to touch size',async({page})=>{
  await page.setViewportSize({width,height:720})
  await open(page,'/haiti-121?t='+Date.parse('2026-06-30'))
  const boxes=await Promise.all(['All',/^Fighting/,/^Attacks on civilians/].map(n=>choice(page,n).boundingBox()))
  for(const box of boxes){
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x+box!.width).toBeLessThanOrEqual(width)
    expect(box!.height).toBeGreaterThanOrEqual(32)
  }
  expect(new Set(boxes.map(b=>Math.round(b!.y))).size).toBe(1)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
})
