import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({server:{host:'127.0.0.1',open:false,watch:null}})
await server.listen()
const browser=await chromium.launch()
try{
  for(const planeFirst of [false,true]){
    const page=await browser.newPage({locale:'de-DE',viewport:{width:390,height:844},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(6000)
    page.setDefaultNavigationTimeout(30000)
    await page.goto(server.resolvedUrls.local[0]+'portfolio?lang=de')
    const board=page.locator('.arc-board')
    const buttons=board.locator('button')
    const press=async (...indices)=>{for(const i of indices)await buttons.nth(i).click()}
    const next=async level=>{
      await page.waitForSelector('.arc-board.won')
      await page.locator('.arc-next').click()
      await page.waitForSelector('.arc-'+level)
      assert.equal(await page.locator('.folio').getAttribute('data-page'),'lab')
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    const visit=async tab=>{
      await page.locator('.menu').click()
      await page.locator('.links [data-tab="'+tab+'"]').click()
      await page.waitForSelector('.folio[data-page="'+tab+'"]')
    }
    assert.equal(await page.locator('.arcade').count(),0)
    if(planeFirst){
      await visit('contact')
      await page.locator('.post').click()
      assert.equal(await page.locator('.star-invite').count(),0)
    }
    await visit('lab')
    await page.locator('.arc-shortcut').click()
    for(let i=0;i<5;i++)await page.locator('.arc-start .lit').click()
    await next('about')
    for(const name of ['mi','wa','le'])await board.getByText(name,{exact:true}).click()
    await next('games')
    const cards={}
    for(let i=0;i<6;i++){
      await press(i)
      const name=await buttons.nth(i).innerText()
      ;(cards[name]??=[]).push(i)
    }
    assert.equal(Object.keys(cards).length,3)
    for(const pair of Object.values(cards))if(await buttons.nth(pair[0]).isEnabled())await press(...pair)
    await next('lab')
    await press(0,4,7)
    await next('ai')
    await press(2,0,1)
    await next('devlog')
    await press(1,0,2)
    await next('contact')
    await press(8,9,5,6,2,3)
    assert.match(await page.locator('.arc-progress').innerText(),/7 von 7/)
    if(planeFirst)await page.waitForSelector('.star-invite')
    else assert.equal(await page.locator('.star-invite').count(),0)
    await page.locator('.arc-reset').click()
    assert.equal(await page.locator('.arc-board.won').count(),0)
    // With the plane launched first, the secret opens here in the lab.
    if(planeFirst){
      await page.locator('.star-invite').click()
      await page.waitForSelector('.leviathan[aria-description^="Sternenwal"]')
    }
    await visit('contact')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.locator('.post').click()
    await page.waitForFunction(()=>document.querySelector('.plane').getBoundingClientRect().width<1)
    assert.equal(await page.locator('.plane').evaluate(el=>getComputedStyle(el).opacity),'1')
    await page.locator('.post').click()
    await page.waitForFunction(()=>document.querySelector('.plane').getBoundingClientRect().width>80)
    assert.equal(await page.locator('.star-invite').count(),planeFirst?0:1)
    await page.locator(planeFirst?'.mast .brand':'.star-invite').click()
    await page.waitForSelector('.leviathan[aria-description^="Sternenwal"]')
    await page.waitForSelector('.toggle-mesh')
    await page.waitForFunction(()=>scrollY===0)
    await page.reload()
    await page.waitForSelector('.leviathan[aria-description^="Sternenwal"]')
    assert.equal(await page.locator('.star-invite').count(),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('Seven games in the lab, paper plane, both unlock orders and saved secret passed.')
}finally{await browser.close();await server.close()}
