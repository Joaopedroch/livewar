import {test,expect,type Page} from '@playwright/test'

test.beforeEach(({page})=>{page.on('pageerror',err=>{throw err})})
const title=(page:Page)=>page.getByRole('heading',{level:1})
const wall=(page:Page)=>page.getByRole('slider',{name:'Day'})
const wars=(page:Page)=>page.getByRole('list',{name:'Wars on this day'}).getByRole('listitem')
async function open(page:Page,query=''){
  await page.goto('/archive/days'+query,{waitUntil:'domcontentloaded'})
  await expect(wall(page)).toBeVisible()
}

test('asks what is left without the only war of July 1935, and puts it back',async({page})=>{
  await open(page)
  await expect(title(page)).toHaveText('0 of 40,908 days without a war on record')
  await expect(page.getByText('1 January 1914 to 31 December 2025')).toBeVisible()
  await expect(page.getByRole('heading',{name:'1 war on record'})).toBeVisible()
  await expect(wars(page)).toHaveCount(1)
  await expect(wars(page)).toContainText('Chinese Civil War')
  await expect(page.locator('.days-alone')).toContainText('110 days')
  await expect(page.locator('.days-alone')).toContainText('No other war on record from 15 Jun 1935 to 2 Oct 1935')
  // The early list is a selection, and the page says so beside the claim.
  await expect(page.locator('.days-note')).toContainText('28')
  await page.getByRole('button',{name:'Without this war?'}).click()
  await expect(title(page)).toHaveText('110 of 40,908 days without a war on record')
  await expect(page.locator('.days-head')).toContainText('Not counted: Chinese Civil War')
  await expect(page.locator('.days-alone')).toContainText('No war left on record from 15 Jun 1935 to 2 Oct 1935')
  await expect(page).toHaveURL(/\/archive\/days\?date=1935-07-01&without=chinese-civil-war$/)
  await page.reload({waitUntil:'domcontentloaded'})
  await expect(title(page)).toHaveText('110 of 40,908 days without a war on record')
  await expect(wars(page).getByRole('button',{name:/^Count again/})).toBeVisible()
  await page.locator('.days-head').getByRole('button',{name:'Count again'}).click()
  await expect(title(page)).toHaveText('0 of 40,908 days without a war on record')
  await expect(page).toHaveURL(/\/archive\/days\?date=1935-07-01$/)
})

test('lists every war of a day beside the one its color stands for',async({page})=>{
  await open(page,'?date=1988-01-01')
  await expect(page.getByRole('heading',{name:'16 wars on record'})).toBeVisible()
  await expect(wars(page)).toHaveCount(16)
  await expect(wars(page).first()).toContainText('War in Afghanistan')
  const war=wars(page).filter({hasText:'Iran-Iraq War'})
  await war.getByRole('button',{name:/Iran-Iraq War/}).click()
  await expect(war).toContainText('Iran · Iraq')
  await expect(war.getByRole('link',{name:/UCDP 324/})).toHaveAttribute('href','https://ucdp.uu.se/conflict/324')
  await war.getByRole('button',{name:/^Without this war\?/}).click()
  await expect(page.getByRole('heading',{name:'15 of 16 wars left'})).toBeVisible()
  await expect(title(page)).toHaveText('0 of 40,908 days without a war on record')
  await expect(war.getByRole('button',{name:/^Count again/})).toBeFocused()
  // The row stays where it was, so the way back is under the same pointer.
  await expect(wars(page).filter({hasText:'Iran-Iraq War'})).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading',{name:'16 wars on record'})).toBeVisible()
})

test('says that the years beside a war are the ones on record',async({page})=>{
  // UCDP keeps Indonesia below 1,000 battle deaths a year from 1946, while the war ended in 1949.
  await open(page,'?date=1945-12-31')
  const war=wars(page).filter({hasText:'Indonesian National Revolution'})
  await expect(war.locator('small')).toHaveText('On record 1945')
  await war.getByRole('button',{name:/Indonesian/}).click()
  await expect(war.getByRole('link',{name:/To 27 Dec 1949/})).toBeVisible()
})

test('says when only an uncertain date covers a day',async({page})=>{
  await open(page,'?date=1939-05-01&without=sino-japanese-war')
  await expect(title(page)).toHaveText('0 of 40,908 days without a war on record')
  await expect(page.locator('.days-head')).toContainText('Not counted: Second Sino-Japanese War. 60 days uncertain.')
  await expect(wars(page).filter({hasText:'Arab Revolt in Palestine'})).toContainText('date uncertain')
})

test('the pointer reads the day under it and writes one address on release',async({page})=>{
  await open(page)
  const box=(await wall(page).boundingBox())!
  // One row per year from 1914 and one column per day of a leap year, with 11 gaps of 2 px.
  const day=(box.width-36-22)/366,row=(box.height-19)/112
  const at=(column:number,month:number,year:number)=>[box.x+36+(column+.5)*day+month*2,box.y+18+(year-1914+.5)*row] as const
  const depth=await page.evaluate(()=>{
    const write=history.replaceState.bind(history),root=document.documentElement
    root.dataset.writes='0'
    history.replaceState=(...args)=>{root.dataset.writes=String(Number(root.dataset.writes)+1);write(...args)}
    return history.length
  })
  // 6 June is day 157 of a leap year, counting from 0. 1 January is day 0. 31 December is day 365.
  await page.mouse.move(...at(157,5,1944))
  await expect(page.locator('.days-tip')).toContainText('6 Jun 1944')
  await page.mouse.down()
  await expect(wall(page)).toHaveAttribute('aria-valuetext',/^6 Jun 1944/)
  await page.mouse.move(...at(0,0,1914),{steps:12})
  await expect(wall(page)).toHaveAttribute('aria-valuetext',/^1 Jan 1914/)
  await page.mouse.move(...at(365,11,2025),{steps:12})
  await expect(page).toHaveURL(/\/archive\/days$/)
  await page.mouse.up()
  await expect(wall(page)).toHaveAttribute('aria-valuetext',/^31 Dec 2025/)
  await expect(page).toHaveURL(/date=2025-12-31$/)
  // The marker keeps its dark outline at the right edge, so the edge does not cut it.
  const edge=await wall(page).locator('canvas').last().evaluate((el:HTMLCanvasElement)=>{
    const k=el.width/el.clientWidth
    return [...el.getContext('2d')!.getImageData(el.width-1,Math.round((el.clientHeight-4)*k),1,1).data]
  })
  expect(edge[3]).toBeGreaterThan(0)
  expect(edge[0]).toBeLessThan(60)
  expect(await page.locator('html').getAttribute('data-writes')).toBe('1')
  expect(await page.evaluate(()=>history.length)).toBe(depth)
})

test('the keyboard moves by day, year and decade, and reaches every control',async({page})=>{
  await open(page,'?date=1916-02-29')
  await wall(page).focus()
  const now=(text:string)=>expect(wall(page)).toHaveAttribute('aria-valuetext',new RegExp('^'+text))
  await page.keyboard.press('ArrowDown');await now('28 Feb 1917')
  await page.keyboard.press('ArrowRight');await now('1 Mar 1917')
  await page.keyboard.press('PageDown');await now('1 Mar 1927')
  await page.keyboard.press('ArrowUp');await now('1 Mar 1926')
  await page.keyboard.press('Home');await now('1 Jan 1914')
  await page.keyboard.press('ArrowLeft');await now('1 Jan 1914')
  await page.keyboard.press('End');await now('31 Dec 2025')
  await expect(page).toHaveURL(/date=2025-12-31$/)
  await expect(page.getByRole('button',{name:'Next day'})).toBeDisabled()
  await page.getByRole('button',{name:'Choose a day'}).click()
  // There is no room above the button here, so the chooser opens below it.
  const below=(await page.getByRole('button',{name:'Choose a day'}).boundingBox())!
  await expect.poll(async()=>(await page.getByRole('dialog',{name:'Choose a day'}).boundingBox())!.y).toBeGreaterThanOrEqual(below.y+below.height)
  await page.getByRole('textbox',{name:'Year or date in UTC'}).fill('2026-01-01')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('between 1914 and 2025')
  await page.getByRole('textbox',{name:'Year or date in UTC'}).fill('1935')
  await page.keyboard.press('Enter')
  await now('1 Jan 1935')
  await page.getByRole('button',{name:'Sources'}).press('Enter')
  const dialog=page.getByRole('dialog',{name:'What counts as a day of war'})
  await expect(dialog).toContainText('1,000 battle deaths')
  await expect(dialog.getByRole('link',{name:/CC BY 4.0/})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Sources'})).toBeFocused()
})

test('connects the archive, the wall and the replays',async({page})=>{
  await page.goto('/archive?date=1944-06-06',{waitUntil:'domcontentloaded'})
  await page.getByRole('region',{name:'Wars since 1914'}).getByRole('link',{name:'Every day since 1914'}).click()
  await expect(page).toHaveURL(/\/archive\/days\?date=1944-06-06$/)
  await expect(page.locator('.maplibregl-canvas')).toHaveCount(0)
  await wars(page).first().getByRole('link',{name:/World War II/}).click()
  await expect(page).toHaveURL(/\/world-war-ii-205$/)
  await page.goBack({waitUntil:'domcontentloaded'})
  await expect(wall(page)).toHaveAttribute('aria-valuetext',/^6 Jun 1944/)
  await page.getByRole('link',{name:'Archive',exact:true}).click()
  await expect(page).toHaveURL(/\/archive$/)
  await page.setViewportSize({width:390,height:844})
  await page.locator('.catalog-foot').getByRole('link',{name:'Every day since 1914'}).click()
  await expect(title(page)).toBeVisible()
  // A LiveWar page is offered only for the days it covers.
  await open(page,'?date=1990-01-01')
  await expect(wars(page).first()).toContainText('War in Afghanistan')
  await expect(wars(page).first().getByRole('link',{name:/on LiveWar/})).toHaveCount(0)
  await open(page,'?date=2021-10-01')
  await expect(wars(page).first().getByRole('link',{name:/on LiveWar/})).toHaveAttribute('href','/afghanistan-119')
})

for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,720]]){
  test('fits '+width+' px without sideways scroll or overlap',async({page})=>{
    await page.setViewportSize({width,height})
    for(const query of ['','?date=1988-01-01','?date=1935-07-01&without=chinese-civil-war,sino-japanese-war']){
      await open(page,query)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      const box=async(css:string)=>(await page.locator(css).boundingBox())!
      const [head,paint,foot,rail]=[await box('.days-head'),await box('.days-wall'),await box('.days-foot'),await box('.days-rail')]
      expect(paint.y).toBeGreaterThanOrEqual(head.y+head.height-.5)
      expect(foot.y).toBeGreaterThanOrEqual(paint.y+paint.height-.5)
      expect(paint.x+paint.width).toBeLessThanOrEqual(width)
      expect(paint.height).toBeGreaterThan(height*.3)
      if(width<=760)expect(rail.y).toBeGreaterThanOrEqual(foot.y+foot.height-.5)
      else expect(rail.x+rail.width).toBeLessThanOrEqual(paint.x)
      for(const part of [head,foot,rail])expect(part.x+part.width).toBeLessThanOrEqual(width+.5)
      await expect(page.getByRole('button',{name:'Sources'})).toBeInViewport()
      await expect(page.locator('.days-list')).toBeInViewport()
    }
  })
}

test('touch picks a day, and reduced motion changes the wall at once',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  const page=await context.newPage()
  await open(page)
  const box=(await wall(page).boundingBox())!
  await page.touchscreen.tap(box.x+box.width-2,box.y+box.height-2)
  await expect(wall(page)).toHaveAttribute('aria-valuetext',/Dec 2025/)
  await expect(page.locator('.days-tip')).toHaveCount(0)
  await open(page)
  await page.getByRole('button',{name:'Without this war?'}).tap()
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0)
  await expect(title(page)).toHaveText('110 of 40,908 days without a war on record')
  await context.close()
})

test('offers the same facts as text when the page script fails',async({page})=>{
  await page.route(/\/(?:src\/days\/Page\.tsx|assets\/Page-[^/]+\.js)(?:\?.*)?$/,r=>r.abort('failed'))
  await page.goto('/archive/days',{waitUntil:'domcontentloaded'})
  await expect(page.locator('.reader h1')).toHaveText('0 of 40,908 days without a war on record')
  await expect(page.locator('.reader table tr')).toHaveCount(19)
  await expect(page.locator('.reader table')).toContainText('Chinese Civil War')
})
