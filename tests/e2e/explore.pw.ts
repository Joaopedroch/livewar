import {test,expect,type Page} from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).first()
const map=(page:Page)=>page.locator('.map')
const axis=async(page:Page,key:string)=>Number(await map(page).getAttribute('data-'+key))
// A fixed feed must not receive unrelated production edits mid-assertion.
const fixedStream=(page:Page)=>page.routeWebSocket('**/api/stream',socket=>{
  socket.onMessage(msg=>{if(msg==='ping')socket.send('pong')})
})
async function open(page:Page,path:string){
  await page.goto(path,{waitUntil:'domcontentloaded'})
  await expect(map(page)).toHaveAttribute('data-idle','yes',{timeout:22000})
  await expect(page.locator('.map-error,.gpu-error')).toHaveCount(0)
}

test.beforeEach(async({page})=>{
  // These checks exercise the public experience without sending real mail.
  await page.route('**/api/alerts/**',route=>route.request().method()==='GET'?route.continue():route.abort())
  page.on('pageerror',err=>{throw err})
})

test('global marker, conflict navigation, daily overview and persistent Ukraine overlays',async({page})=>{
  await open(page,'/')
  const marker=page.locator('[data-pin=ukraine] .pin-button')
  await marker.hover()
  const tip=page.getByRole('tooltip')
  await expect(tip).toContainText('Ukraine')
  await expect(tip.locator('.duration-small')).toBeVisible()
  await expect(tip.locator('.score')).toBeVisible()
  await marker.click()
  await expect(page).toHaveURL(/\/russia-ukraine-102$/)
  await expect.poll(()=>axis(page,'zoom')).toBeGreaterThan(4.5)
  await expect(map(page)).toHaveAttribute('data-snapshot',/.+/)
  const rows=page.locator('[data-group="utc-day"] .event-row small')
  await expect(rows.first()).toBeVisible()
  const days=(await rows.allTextContents()).map(s=>s.match(/\d+ [A-Z][a-z]+ \d{4}/)?.[0])
  expect(days.length).toBeGreaterThan(1)
  expect(new Set(days).size).toBe(days.length)
  const initial=await map(page).getAttribute('data-snapshot')
  await page.mouse.move(900,415)
  for(let n=0;n<4;n++){
    await page.mouse.wheel(0,1200)
    await page.waitForTimeout(510)
  }
  expect(await axis(page,'zoom')).toBeLessThan(3.2)
  await expect(map(page)).toHaveAttribute('data-snapshot',initial!)
  await expect(page.locator('.territory-key')).toBeVisible()
  await button(page,'Map layers').click()
  const territory=page.getByRole('switch',{name:'Territory'})
  await territory.click()
  await expect(page.locator('.territory-key')).toHaveCount(0)
  await territory.click()
  await expect(page.locator('.territory-key')).toBeVisible()
})

test('pan follows the hand and orbit and arrow keys agree in all four directions',async({page})=>{
  await open(page,'/usa-cuba-101')
  await expect.poll(()=>axis(page,'zoom')).toBeGreaterThan(5)
  const canvas=page.locator('.maplibregl-canvas')
  for(const orbit of [false,true]){
    if(orbit)await button(page,'Switch to orbit').click()
    for(const [key,dx,dy] of [['Right',54,0],['Left',-54,0],['Up',0,-44],['Down',0,44]] as const){
      const target=orbit?(dx?'bearing':'pitch'):(dx?'lon':'lat')
      // Rightward hand motion brings western terrain into view. Map pitch
      // is measured down from vertical, so it increases as elevation falls.
      const sign=orbit?Math.sign(dx||-dy):Math.sign(-dx||dy)
      await page.mouse.move(820,465)
      const before=await axis(page,target)
      await page.mouse.down()
      await page.mouse.move(820+dx,465+dy,{steps:10})
      await page.mouse.up()
      await expect.poll(async()=>((await axis(page,target))-before)*sign).toBeGreaterThan(.03)
      await page.waitForTimeout(230)
      await canvas.focus()
      const after=await axis(page,target)
      await page.keyboard.press('Arrow'+key)
      await expect.poll(async()=>((await axis(page,target))-after)*sign).toBeGreaterThan(.03)
    }
  }
})

test('claim first, disclosure second on phone, with a working deep link',async({page})=>{
  await page.setViewportSize({width:375,height:812})
  await open(page,'/#/cuba')
  await expect(page).toHaveURL(/\/usa-cuba-101$/)
  await button(page,'Compare sources').click()
  const card=page.getByRole('region',{name:'Event details'})
  for(const [tab,text] of [['Strike','US airstrike'],['Purpose','Disputed'],['Injuries','1 reported'],['Contact','Disputed'],['Diplomacy','Cuba announced a break']]){
    await button(page,tab).click()
    await expect(card.locator('.fact-table')).toContainText(text)
    await expect(card.locator('details[open]')).toHaveCount(0)
    if(tab==='Purpose'||tab==='Contact')await expect(card.locator('.claim-sides b')).toHaveCount(2)
    await card.locator('summary').click()
    await expect(card.locator('a').first()).toHaveAttribute('href',/^https:\/\//)
    const box=await card.boundingBox()
    expect(box!.y+box!.height).toBeLessThanOrEqual(812)
    expect(await card.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThan(2)
  }
  await button(page,'Replay from this event').click()
  await expect(page.getByRole('slider',{name:'Replay date'})).toHaveAttribute('aria-valuetext',/14:05 UTC/)
})

test('archived dates, contemporaneous fronts and sector changes',async({page})=>{
  await open(page,'/archive')
  for(const slug of ['world-war-i-204','world-war-ii-205','vietnam-war-206','usa-venezuela-201']){
    await expect(page.locator('a.conflict-row[href="/'+slug+'"]')).toHaveCount(1)
  }
  await page.locator('a.conflict-row[href="/world-war-ii-205"]').click()
  const jump=button(page,'Jump to campaign')
  const track=page.getByLabel('Replay date')
  await expect(page.locator('.event-row').first()).toBeAttached()
  await jump.click()
  await page.getByRole('combobox').fill('D-Day 1944')
  await page.getByRole('option',{name:'D-Day · 1944'}).click()
  await expect(track).toHaveAttribute('aria-valuetext',/6 Jun 1944/)
  await expect(map(page)).toHaveAttribute('data-view','west')
  await button(page,'Theater').click()
  await page.getByRole('option',{name:'Eastern Front'}).click()
  await expect(track).toHaveAttribute('aria-valuetext',/6 Jun 1944/)
  await expect(map(page)).toHaveAttribute('data-view','east')
  await open(page,'/world-war-ii-205?t='+Date.parse('1945-04-18'))
  await expect(map(page)).toHaveAttribute('data-snapshot',/,/)
  await open(page,'/usa-venezuela-201')
  await expect(page.locator('.anchor')).toContainText('1 day')
  await expect(page.locator('.event-row')).toHaveCount(6)
  await expect(track).toHaveAttribute('max',String((4*60+43)*60000))
})

test('Venezuela plays the approach, shows the strike and rewinds at 10×',async({page})=>{
  await open(page,'/usa-venezuela-201')
  await expect(page.locator('.timeline-date')).toContainText('12 sec overview')
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await expect(page.locator('canvas#unit-models')).toHaveCSS('filter','drop-shadow(rgba(0, 5, 14, 0.86) 0px 1.5px 1.6px)')
  await expect(page.locator('canvas#theater-map')).toHaveCSS('filter','none')
  const track=page.getByRole('slider',{name:'Replay date'})
  await button(page,'10x speed').click()
  await map(page).evaluate(el=>{
    const observer=new MutationObserver(()=>{
      if(el.getAttribute('data-strike')==='true'){
        observer.disconnect()
        el.setAttribute('data-observed-strike','yes')
      }
    })
    observer.observe(el,{attributes:true,attributeFilter:['data-strike']})
  })
  await button(page,'Play replay').click()
  await expect(button(page,'Restart replay')).toBeVisible()
  await expect(map(page)).toHaveAttribute('data-observed-strike','yes')
  await expect(track).toHaveAttribute('aria-valuetext',/08:29 UTC/)
  await track.press('Home')
  await expect(track).toHaveAttribute('aria-valuetext',/03:46 UTC/)
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await page.setViewportSize({width:390,height:844})
  await button(page,'Next event').click()
  await expect(page.locator('.opening-clock')).toBeVisible()
  await expect(page.locator('.opening-clock')).toHaveText('06:00 UTC')
  await expect(map(page)).toHaveAttribute('data-strike','true')
  await expect(page.locator('.map-warning,.gpu-error')).toHaveCount(0)
})

test('simulation, layers and the four playback speeds',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await open(page,'/orion-strait-simulation')
  await expect.poll(()=>axis(page,'models')).toBeGreaterThan(1)
  await button(page,'Map layers').click()
  await page.getByRole('switch',{name:'3D units'}).click()
  await expect(map(page)).toHaveAttribute('data-models','0')
  await page.getByRole('switch',{name:'3D units'}).click()
  await expect.poll(()=>axis(page,'models')).toBeGreaterThan(1)
  await button(page,'Map layers').click()
  await button(page,'Replay conflict').click()
  const track=page.getByLabel('Replay date')
  for(const speed of [1,5,10,50]){
    const choice=button(page,speed+'x speed')
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed','true')
  }
  await button(page,'Play replay').click()
  await expect.poll(async()=>Number(await track.inputValue())).toBeGreaterThan(0)
  await button(page,'Pause replay').click()
  await track.press('Home')
  await expect(track).toHaveValue('0')
})

test('credit and alert choices are accessible before email confirmation',async({page})=>{
  await open(page,'/')
  const brand=page.getByRole('link',{name:'Created by Tokens4Humanity'})
  await expect(brand).toHaveAttribute('href','https://tokens4humanity.com/')
  await expect.poll(()=>brand.locator('img').evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await button(page,'Alert me').click()
  await expect(page.locator('select')).toHaveCount(0)
  await expect(page.getByText('Global summary')).toHaveCount(0)
  for(const name of ['Major conflict developments','Major city threats']){
    const option=page.getByRole('checkbox',{name,exact:true})
    if(await option.getAttribute('aria-checked')==='false')await option.click()
    await expect(option).toHaveAttribute('aria-checked','true')
  }
  await expect(page.getByLabel('Email address')).toHaveValue('')
  await expect(page.locator('.consent input')).not.toBeChecked()
})

test('mobile RSS groups show English translations, attribution and outlook evidence',async({page})=>{
  await fixedStream(page)
  const events=JSON.parse((await import('node:fs')).readFileSync('public/history/cuba.json','utf8'))
  const time=Date.now()-60000
  const story={conflictId:'cuba',published:time,fetched:time,rhetoric:20,origin:'statement:Cuban foreign ministry',role:'press',claimIds:['cuba-relations']}
  const articles=[
    {...story,id:'g',title:'Cuba cuts diplomatic ties with the US',language:'en',translation:{from:'de',figures:[]},source:'Desk A',url:'https://a.example/one',perspective:'German reports'},
    {...story,id:'s',title:'Cuba breaks diplomatic relations with the United States',language:'en',translation:{from:'es',figures:[]},source:'Desk B',url:'https://b.example/two',perspective:'Spanish reports'},
    {...story,id:'n',title:'Live updates: President reports one person wounded',claimIds:['cuba-impact'],origin:'statement:Cuban presidency',language:'en',source:'Desk C',url:'https://c.example/three',perspective:'US reports'}
  ]
  const outlook={asOf:time,model:'Weighted indicators',horizon:72,scenarios:[
    {title:'Continued fighting',probability:41,citations:['g'],factors:[{name:'Escalation',value:'51/100'}]},
    {title:'Temporary lull',probability:39,citations:[],reason:'No additional reports'},
    {title:'Diplomatic engagement',probability:20,citations:[],reason:'Talks may resume'}
  ]}
  await page.route('**/api/conflicts/cuba',route=>route.fulfill({json:{events,articles,seq:time,lastCheck:time,outlook}}))
  await page.setViewportSize({width:375,height:812})
  await open(page,'/usa-cuba-101')
  await button(page,'Reports').click()
  const grouped=page.locator('.shared-report')
  await expect(page.locator('.article')).toHaveCount(2)
  await expect(grouped.locator('summary')).toContainText('Cuba announces diplomatic break with US')
  await expect(grouped.locator('summary')).toContainText('2 reports')
  await expect(grouped.locator('a').first()).not.toBeVisible()
  await expect(page.locator('.report-figures dt')).toHaveText('Injuries')
  await expect(page.locator('.report-figures dd')).toHaveText('1 reported')
  await expect(page.locator('.report-short')).toHaveText('President reports one person wounded')
  await grouped.locator('summary').click()
  await expect(grouped.locator('a')).toHaveCount(2)
  await expect(grouped.locator('.group-lead')).toContainText(articles[0].title)
  await expect(grouped.locator('.related-report a')).toHaveAttribute('href',articles[1].url)
  expect(await grouped.evaluate(async n=>{
    // A rotating chevron can exceed the row for just one frame.
    let width=n.scrollWidth-n.clientWidth
    while(n.getAnimations({subtree:true}).some(a=>a.playState==='running')){
      await new Promise(requestAnimationFrame)
      width=Math.max(width,n.scrollWidth-n.clientWidth)
    }
    return width
  })).toBe(0)
  await button(page,'Report perspective').click()
  await page.getByRole('option',{name:'Spanish reports'}).click()
  await expect(grouped).toHaveCount(0)
  await expect(page.locator('.article')).toHaveCount(1)
  await expect(page.locator('.report-short')).toContainText(articles[1].title)
  await button(page,'Outlook').click()
  const first=page.locator('.prediction').first()
  await expect(page.locator('.prediction[open]')).toHaveCount(0)
  await expect(first.locator('summary strong')).toHaveText('41%')
  await first.locator('summary').click()
  await expect(first.locator('.fact-table')).toContainText('51/100')
  await expect(first.locator('a')).toHaveAttribute('href',articles[0].url)
})


test('one headline for local and national editions retains both publishers and URLs',async({page})=>{
  await fixedStream(page)
  const time=Date.now()-60000
  const story={conflictId:'cuba',published:time,fetched:time,rhetoric:20,origin:'publisher:daily',group:'daily',role:'press',claimIds:['cuba-onset'],language:'en'}
  const articles=[
    {...story,id:'regional',title:'Airlines suspend Cuba flights after airspace restrictions amid US military strikes',url:'https://daily.example/miami/news/cuba-flights-suspended-due-to-airspace-restrictions/',source:'Daily Miami',perspective:'Florida press'},
    {...story,id:'national',title:'Airlines suspend Cuba flights after US military strikes',url:'https://daily.example/news/cuba-flights-suspended-due-to-airspace-restrictions/',source:'Daily',perspective:'US press'}
  ]
  await page.route('**/api/conflicts/cuba',route=>route.fulfill({json:{events:[],articles,seq:time,lastCheck:time}}))
  await page.setViewportSize({width:375,height:812})
  await open(page,'/usa-cuba-101')
  await button(page,'Reports').click()
  const item=page.locator('.article')
  await expect(item).toHaveCount(1)
  await expect(item.locator('summary')).toContainText('Daily · 2 editions')
  await expect(item.locator('summary')).toContainText(articles[1].title)
  await expect(item.locator('details[open]')).toHaveCount(0)
  await item.locator('summary').click()
  await expect(item.locator('a')).toHaveCount(2)
  await expect(item.locator('.group-lead')).toHaveAttribute('href',articles[1].url)
  await expect(item.locator('.group-lead')).toHaveText('Read on Daily')
  await expect(item.locator('.related-report a')).toHaveAttribute('href',articles[0].url)
  await expect(item.locator('.related-report small')).toContainText('Daily Miami')
  expect(await item.evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThan(2)
  await button(page,'Report perspective').click()
  await page.getByRole('option',{name:'Florida press'}).click()
  await expect(item).toHaveCount(1)
  await expect(item.locator('a')).toHaveAttribute('href',articles[0].url)
  await expect(item.locator('.report-short')).toHaveText(articles[0].title)
})


test('slow phone opens a comparison on the first tap and receives the live sources in place',async({page})=>{
  await fixedStream(page)
  const events=JSON.parse((await import('node:fs')).readFileSync('public/history/cuba.json','utf8'))
  function gate(){
    let resolve!:()=>void
    const promise=new Promise<void>(release=>{resolve=release})
    return {promise,resolve}
  }
  const history=gate(),live=gate()
  const time=Date.now()
  let packRequested=false,liveRequested=false
  await page.route('**/api/packs/history/cuba',async route=>{
    packRequested=true
    await history.promise
    await route.fulfill({json:events})
  })
  await page.route('**/api/conflicts/cuba',async route=>{
    liveRequested=true
    await live.promise
    const onset=events.findIndex((e:{id:string})=>e.id==='cuba-onset')
    const update={...events[onset],assessment:{independent:3,publishers:13,total:13,sources:[]}}
    await route.fulfill({json:{events:events.with(onset,update),articles:[],seq:time,lastCheck:time}})
  })
  try{
    await page.setViewportSize({width:375,height:812})
    await open(page,'/usa-cuba-101')
    await expect.poll(()=>packRequested&&liveRequested).toBe(true)
    const compare=button(page,'Compare sources')
    await expect(compare).toHaveCount(0)
    await expect(page.getByText('Loading timeline…')).toBeVisible()
    history.resolve()
    await compare.click()
    const card=page.getByRole('region',{name:'Event details'})
    await expect(card).toBeVisible()
    await expect(button(page,'Strike')).toHaveAttribute('aria-pressed','true')
    await card.locator('summary').click()
    await expect(card.locator('details[open]')).toHaveCount(1)
    await expect(card.locator('a').first()).toBeVisible()
    live.resolve()
    await expect(card.locator('summary')).toContainText('13 outlets')
    await expect(card.locator('details[open]')).toHaveCount(1)
    await button(page,'Injuries').click()
    await expect(card.locator('.fact-table')).toContainText('1 reported')
  }finally{history.resolve();live.resolve()}
})

test('live corrections close withdrawn events and recover from a failed incremental request',async({page})=>{
  const time=Date.now()-4000
  const story={id:'a'.repeat(40),conflictId:'cuba',language:'en',source:'Desk',perspective:'Regional',title:'Desk reports an aid shipment',
    published:time,fetched:time,rhetoric:20,url:'https://desk.example/aid'}
  const event={id:'report-shipment',conflictId:'cuba',timestamp:time,timeBasis:'publication',event_type:'statement',unit_type:null,actor:'Desk',
    title:story.title,coordinates:null,precisionKm:null,confidence:null,precision:'minute',source_urls:[story.url],source:'Desk',status:'reported'}
  const correction={...story,title:'Correction to the earlier shipment report',revised:time+1000,fetched:time+1000}
  const final={...correction,title:'Desk publishes revised aid figures',revised:time+2000,fetched:time+2000}
  const notice={kind:'data',checked:time+1000,ids:['cuba'],eventIds:[event.id],articleIds:[story.id]}
  let send!:(notice:unknown)=>void,complete=0,recovered=false
  const changes:string[]=[]
  await page.routeWebSocket('**/api/stream',socket=>{
    send=msg=>socket.send(JSON.stringify(msg))
    socket.onMessage(msg=>{if(msg==='ping')socket.send('pong')})
  })
  await page.route('**/api/conflicts/cuba',route=>{
    complete++
    return route.fulfill({json:recovered?{events:[],articles:[final],seq:time+2000}:{events:[event],articles:[story],seq:time}})
  })
  await page.route('**/api/conflicts/cuba/updates?*',route=>{
    changes.push(route.request().url())
    return recovered?route.fulfill({status:503}):route.fulfill({json:{events:[],articles:[correction],seq:time+1000}})
  })
  await open(page,'/usa-cuba-101')
  await page.locator('.event-row').filter({hasText:story.title}).click()
  const card=page.getByRole('region',{name:'Event details'})
  await expect(card).toContainText(story.title)
  await expect.poll(()=>typeof send).toBe('function')
  const baseline=complete
  send({...notice,ids:['ukraine'],articleIds:['b'.repeat(40)]})
  send(notice)
  send(notice)
  await expect(card).toHaveCount(0)
  await expect(page.locator('.event-row').filter({hasText:story.title})).toHaveCount(0)
  await button(page,'Reports').click()
  await expect(page.locator('.report-short')).toHaveText(correction.title)
  expect(complete).toBe(baseline)
  expect(changes).toHaveLength(1)
  expect(new URL(changes[0]).searchParams.get('articles')).toBe(story.id)
  recovered=true
  send(notice)
  await expect(page.locator('.report-short')).toHaveText(final.title)
  expect(complete).toBe(baseline+1)
  expect(changes).toHaveLength(2)
})

test('Orion plays once, supports stage jumps and removes old strikes when seeking',async({page})=>{
  const start=Date.parse('2026-12-11T06:00:00Z')
  const track=page.getByLabel('Replay date')
  const picker=button(page,'Jump to stage')
  const shot=async(day:number,stage:number,hit:boolean)=>{
    const stamp=start+Math.round(day*86400000)
    await page.goto('/orion-strait-simulation?t='+stamp,{waitUntil:'domcontentloaded'})
    await expect(map(page)).toHaveAttribute('data-snapshot','strait-control-'+stage)
    await expect(map(page)).toHaveAttribute('data-strike',String(hit))
    await expect(track).toHaveAttribute('max','60000')
    await button(page,'Change playback scale').click()
    await expect(track).toHaveValue(String(stamp-start))
    await button(page,'Change playback scale').click()
    await expect(button(page,'Play replay')).toBeVisible()
  }
  await open(page,'/orion-strait-simulation')
  await expect(button(page,'Pause replay')).toBeVisible()
  await expect.poll(async()=>Number(await track.inputValue())).toBeGreaterThan(0)
  await picker.click()
  await page.getByRole('combobox',{name:'Search stages or dates'}).fill('ridge contested')
  await page.getByRole('option',{name:/Ridge contested/}).click()
  await expect(picker).toHaveText('Ridge contested')
  await expect(button(page,'Play replay')).toBeVisible()
  await expect(track).toHaveValue('27000')
  await expect(map(page)).toHaveAttribute('data-snapshot','strait-control-6')
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await button(page,'Previous event').click()
  await expect(map(page)).toHaveAttribute('data-strike','true')
  await button(page,'Next event').click()
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await shot(5.94,3,true)
  await page.locator('.event-row').first().click()
  await button(page,'Play from here').click()
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await shot(16.95,12,false)
  await button(page,'5x speed').click()
  await button(page,'Play replay').click()
  await expect(button(page,'Replay conflict')).toBeVisible()
  await expect(picker).toHaveText('Ceasefire line')
  await expect(map(page)).toHaveAttribute('data-strike','false')
  await expect(page.locator('.map-warning,.gpu-error')).toHaveCount(0)
})
