// Run with node tools/check-portfolio.mjs (requires Playwright Chromium).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', open: false, watch: null } })
await server.listen()
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ locale: 'de-DE', hasTouch: true })
  page.setDefaultTimeout(7500)
  page.setDefaultNavigationTimeout(30000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  await page.addInitScript(()=>localStorage.setItem('miwale.effects.v1.speed','2'))
  await page.goto(server.resolvedUrls.local[0] + 'portfolio')
  const click = selector => page.locator(selector).first().click()
  const tabs = ['start','about','whale','games','lab','ai','devlog','contact']
  async function checkTab(i) {
    await page.waitForSelector('.folio[data-page="'+tabs[i]+'"]')
    await page.waitForFunction(n => document.querySelector('.counter')?.textContent === '0'+(n+1)+' / 08',i)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    assert.equal(await page.locator('.next').isVisible(), true)
    const style = await page.locator('h1').first().evaluate(h => [getComputedStyle(h).color,getComputedStyle(h).fontFamily])
    assert.match(style[1], /Quicksand/)
    assert.ok(Number(style[0].match(/\d+/)[0]) > 200, 'Heading must stay light on the dark background')
  }
  async function drag(touch) {
    const rect=await page.locator('.leviathan').boundingBox()
    const x=rect.x+rect.width*.48,y=rect.y+rect.height*.5
    const cdp=await page.context().newCDPSession(page)
    const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
    if(touch) await send('touchStart',[{x,y}])
    else { await page.mouse.move(x,y); await page.mouse.down() }
    await page.waitForSelector('html.orbiting')
    if(touch) await send('touchMove',[{x:60,y:y+30}])
    else await page.mouse.move(x-120,y+40,{steps:10})
    assert.equal(await page.evaluate(()=>getSelection().toString()),'')
    if(touch) await send('touchEnd',[])
    else await page.mouse.up()
    await page.waitForSelector('html:not(.orbiting)')
    assert.equal(await page.evaluate(()=>scrollY),0)
    await cdp.detach()
    // Left/down moves the near surface left/down in camera coordinates.
    const pose=reset=>page.waitForFunction(reset=>{
      const gl=document.querySelector('.leviathan').getContext('webgl2')
      const program=gl.getParameter(gl.CURRENT_PROGRAM)
      const angle=name=>gl.getUniform(program,gl.getUniformLocation(program,name))
      return reset ? angle('yaw')===0 && angle('tilt')===0 : angle('yaw')>.15 && angle('tilt')>.04
    },reset)
    await pose(false)
    if(touch) await page.keyboard.press('Home')
    else await page.mouse.dblclick(x,y)
    await pose(true)
  }
  for(const [width,height] of [[1366,800],[375,812]]) {
    await page.setViewportSize({width,height})
    await page.waitForSelector('html:not(.voyaging) .leviathan')
    await drag(width<500)
    await click('.toggle-mesh')
    assert.equal(await page.locator('.toggle-mesh').getAttribute('aria-pressed'),'true')
    const scrollToY=y=>page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),y)
    const edge=await page.locator('.scene').evaluate(el=>el.getBoundingClientRect().bottom)
    await scrollToY(Math.round((edge-height*.58)*.44))
    await page.waitForFunction(()=>{
      const whale=document.querySelector('.leviathan')
      const box=whale.getBoundingClientRect()
      const matrix=new DOMMatrix(getComputedStyle(whale).transform)
      return box.left+box.width/2<innerWidth*.5 && Math.abs(matrix.b)>.01
    })
    await scrollToY(Math.round(edge-height*.58))
    await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.leviathan').style.opacity)-.5)<.03)
    const delta=await page.evaluate(()=>{
      const whale=document.querySelector('.whale-companion').getBoundingClientRect()
      return whale.top+whale.height/2-document.querySelector('.picks').getBoundingClientRect().top
    })
    assert.ok(Math.abs(delta)<2)
    await scrollToY(edge+100)
    await page.waitForFunction(()=>document.querySelector('.leviathan').style.opacity==='0')
    assert.ok(await page.locator('.whale-companion').evaluate(el=>el.getBoundingClientRect().top>0 && el.getBoundingClientRect().bottom<innerHeight))
    const companion=page.locator('.whale-companion')
    assert.ok(await companion.evaluate(el=>el.offsetWidth)>= (width<500 ? 100 : 165))
    const facing=up=>page.waitForFunction(up=>{
      const el=document.querySelector('.whale-companion')
      const matrix=new DOMMatrix(getComputedStyle(el).transform)
      return matrix.a<0 && matrix.d>0 && document.querySelector('.leviathan').style.opacity==='0' && (up ? matrix.b>.45 : matrix.b<-.45)
    },up)
    await facing(false)
    await scrollToY(edge-100)
    await facing(true)
    await scrollToY(edge+60)
    await facing(false)
    await scrollToY(100000)
    await page.waitForFunction(()=>{
      const whale=document.querySelector('.whale-companion')
      const matrix=new DOMMatrix(getComputedStyle(whale).transform)
      return matrix.a<-.99 && matrix.d>.99 && !whale.hidden && document.querySelector('.leviathan').style.opacity==='0'
    })
    await scrollToY(0)
    await page.waitForFunction(()=>document.querySelector('.leviathan').style.opacity==='1')
    await click('.down')
    await page.waitForSelector('.picks.present')
    assert.equal(await page.locator('.route').count(),0)
    assert.equal(await page.locator('.picks h2').evaluate(h=>getComputedStyle(h).color),'rgb(246, 250, 253)')
    await click('.portal-grid button:nth-child(2)')
    await page.waitForSelector('html:not(.voyaging) .showcase')
    if(await page.locator('#effect-panel').isVisible())await click('.effect-ok')
    await click('.showcase .primary')
    await page.waitForSelector('[data-mw-anim=detail]')
    assert.equal(await page.locator('.route').count(),0)
    await page.waitForSelector('.whale-companion',{state:'detached'})
    await click('.brand')
    await click('.begin')
    await checkTab(0)
    assert.equal(await page.locator('.auto').getAttribute('aria-pressed'),'false')
    await click('.auto')
    assert.equal(await page.locator('.auto').getAttribute('aria-pressed'),'true')
    await click('.auto')
    for(let i=1;i<tabs.length;i++){
      await click('.next')
      await checkTab(i)
      if(tabs[i]==='about'){
        await click('.prints')
        assert.match(await page.locator('.flip').innerText(),/2 \/ 4|3 \/ 4/)
        await click('summary')
        await page.waitForSelector('details[open] p')
      }
      if(tabs[i]==='whale'){
        assert.equal(new URL(page.url()).pathname,'/der-wal')
        assert.equal(await page.locator('.games-link').getAttribute('href'),'https://miwale.com/')
        assert.equal(await page.locator('.whale-links a').count(),3)
      }
      if(tabs[i]==='games'){
        await click('.switcher button:nth-child(2)')
        await page.waitForSelector('.monitor video.show')
        assert.match(await page.locator('.monitor video').getAttribute('src'),/wavebreaker/)
      }
      if(tabs[i]==='lab'){
        await page.waitForSelector('.print-view svg')
        const before=await page.locator('.seed-value').textContent()
        await click('.reseed')
        await page.waitForFunction(old=>document.querySelector('.seed-value').textContent!==old,before)
        await click('.listen')
        await page.waitForSelector('.orbit.listening')
        await click('.listen')
        for (const ext of ['svg','wav']) {
          const [file]=await Promise.all([page.waitForEvent('download'),click('.export-'+ext)])
          assert.ok(file.suggestedFilename().endsWith('.'+ext))
          assert.equal(await file.failure(),null)
        }
        await click('.run')
        await click('.retry')
        assert.deepEqual(await page.locator('.lane-name b').allTextContents(),['2 Bons','1 Bon'])
      }
      if(tabs[i]==='ai'){
        await click('.drop')
        await page.locator('.experiment input').fill('74')
        assert.equal(await page.locator('.experiment output').innerText(),'74%')
      }
      if(tabs[i]==='devlog') await click('.journal-image')
      if(tabs[i]==='contact') { await click('.post'); await page.waitForSelector('.post.sent') }
    }
    await click('.exit')
    assert.equal(await page.locator('.route').count(),0)
    await click('.brand')
    await page.waitForSelector('html:not(.voyaging) .leviathan')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await click('.begin')
  await click('.mw-sprache button[lang=en]')
  await page.waitForFunction(() => document.querySelector('.next').textContent.includes('About me'))
  await page.keyboard.press('Escape')
  await click('.reel')
  await page.waitForSelector('.cinema button:enabled')
  await page.keyboard.press('Escape')
  assert.deepEqual(errors,[])
  console.log('Whale dive, 3D/2D transition, mouse and touch rotation, opt-in tour, eight tabs, clips, interactions and language switch passed.')
} finally {
  await browser?.close()
  await server.close()
}
