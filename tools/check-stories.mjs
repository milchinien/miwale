import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',open:false,watch:null}})
await server.listen()
const browser=await chromium.launch()
try{
  for(const [width,lang] of [[1366,'de'],[375,'en']]){
    const page=await browser.newPage({viewport:{width,height:812},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    await page.goto(server.resolvedUrls.local[0]+'portfolio?lang='+lang)
    const get=s=>page.locator(s).first()
    const click=s=>get(s).click()
    const checkIntro=async()=>{
      const intro=page.locator('.folio .tab-intro')
      await intro.first().waitFor({state:'visible'})
      assert.equal(await intro.count(),1)
      assert.match(await intro.innerText(),/^[^.!?]+[.]$/)
      assert.ok(await intro.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('.folio h1').getBoundingClientRect().top+1))
    }
    const visit=async id=>{
      if(await get('.menu').isVisible())await click('.menu')
      await click('.links [data-tab="'+id+'"]')
      await page.waitForSelector('.folio[data-page="'+id+'"]')
      await checkIntro()
    }
    const check=async name=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name)
      if(process.env.STORY_SHOTS)await page.screenshot({path:process.env.TEMP+'/check-'+width+'-'+name+'.jpg'})
    }
    await page.waitForSelector('.portal-grid button')
    assert.equal(await page.locator('.portal-grid button').count(),3)
    await checkIntro()
    await get('.picks').scrollIntoViewIfNeeded()
    await check('home')
    await visit('about')
    await check('about')
    await visit('whale')
    await click('.whale-toggle')
    await page.waitForSelector('.whale-sketch canvas')
    await check('whale')
    for(let i=1;i<=3;i++){
      await visit('games')
      await click('.switcher button:nth-child('+i+')')
      await click('.showcase .primary')
      await page.waitForSelector('.case-steps button')
      await checkIntro()
      for(let j=1;j<=3;j++){
        await click('.case-steps button:nth-child('+j+')')
        await get('.case-frame img').evaluate(img=>img.decode())
        assert.equal(await page.locator('.case-steps [aria-pressed=true]').count(),1)
      }
      await get('.case-host').evaluate(el=>el.scrollIntoView({block:'center'}))
      await check('project'+i)
    }
    await visit('lab')
    await page.waitForSelector('.print-view svg')
    const art=await get('.print-view').innerHTML()
    await click('.terrains button')
    await page.waitForFunction(old=>document.querySelector('.print-view').innerHTML!==old,art)
    assert.equal(await get('.height-control').inputValue(),'70')
    await check('lab')
    await visit('ai')
    for(const level of [0,1,2]){
      await click('[data-fx="'+level+'"]')
      await click('.retry')
      await page.waitForFunction(()=>Number(document.querySelector('.trial b').textContent)>0)
    }
    await check('process')
    await visit('devlog')
    await click('.journal-image')
    await check('journal')
    await visit('contact')
    await click('.topics button')
    assert.ok((await get('.harbor a').getAttribute('href')).includes('?subject='))
    await check('contact')
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('Story controls, annotations and responsive layouts passed.')
}finally{await browser.close();await server.close()}
