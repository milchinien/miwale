import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({server:{host:'127.0.0.1',open:false,watch:null}})
await server.listen()
const browser=await chromium.launch()
try{
  const page=await browser.newPage({locale:'de-DE'})
  page.setDefaultTimeout(7500)
  page.setDefaultNavigationTimeout(30000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(server.resolvedUrls.local[0]+'portfolio?lang=de')
  const visit=async tab=>{
    if(await page.locator('.menu').isVisible())await page.locator('.menu').click()
    await page.locator('.mast [data-tab="'+tab+'"]').click()
  }
  async function checkCourse(tab,direction){
    // Sample all phases in the same browser frame. Separate automation
    // calls can straddle the brief interval when only the whale is visible.
    await page.evaluate(()=>{
      const samples=window.crossing=[]
      const record=()=>{
        const root=document.documentElement
        if(!root.classList.contains('voyaging')){
          if(!samples.length)requestAnimationFrame(record)
          return
        }
        const home=document.querySelector('.folio').dataset.page==='start'
        const text=document.querySelector(home?'.scene .intro':'.folio > [data-mw-anim]')
        const chart=document.querySelector(home?'.scene .sky-chart':'.night .sky-chart')
        const x=el=>new DOMMatrix(getComputedStyle(el).transform).m41
        const actor=document.querySelector('.passage-model')
        const gl=actor.getContext('webgl2')
        const program=gl.getParameter(gl.CURRENT_PROGRAM)
        if(text && chart && program){
          samples.push({
            shift:x(text)/innerWidth, chart:x(chart)/innerWidth,
            opaque:getComputedStyle(text).opacity==='1',
            hidden:getComputedStyle(text).visibility==='hidden',
            header:getComputedStyle(document.querySelector('.mast')).visibility==='visible',
            yaw:gl.getUniform(program,gl.getUniformLocation(program,'yaw')),
            glowing:getComputedStyle(actor).filter.includes('drop-shadow') && actor.style.opacity>.9
          })
        }
        requestAnimationFrame(record)
      }
      requestAnimationFrame(record)
    })
    await visit(tab)
    await page.waitForSelector('.tracking .passage-water')
    const coversScreen=async()=>assert.deepEqual(await page.locator('.passage-water').boundingBox(),{x:0,y:0,...page.viewportSize()})
    await coversScreen()
    if(page.viewportSize().width===1900){
      await page.setViewportSize({width:1640,height:880})
      await coversScreen()
    }
    await arrived(tab)
    const samples=await page.evaluate(()=>window.crossing)
    const sign=direction==='left'?-1:1
    const moving=side=>samples.some(s=>!s.hidden && s.opaque && side*s.shift>.03 &&
      side*s.shift<.97 && Math.abs(s.shift-s.chart)<.001)
    assert.ok(moving(-sign),'Text and stars leave together')
    assert.ok(samples.some(s=>s.hidden && s.header && s.glowing &&
      (direction==='left'?s.yaw>-.4:s.yaw< -2)),'The whale faces the target tab')
    assert.ok(moving(sign),'Text and stars arrive together')
  }
  const arrived=async tab=>{
    await page.waitForSelector('html:not(.voyaging) .folio[data-page="'+tab+'"]')
    await page.waitForFunction(()=>document.querySelector('.folio h1')?.getBoundingClientRect().width>0)
    assert.equal(await page.evaluate(()=>scrollY),0)
    assert.equal(await page.locator('.night .sky-chart').getAttribute('data-drawn'),tab)
    const dust=await page.locator('.night').evaluate(el=>getComputedStyle(el,'::after').animationName)
    const reduced=await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
    assert.equal(dust,reduced?'none':'distant-dust')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(tab==='start'){
      assert.ok(await page.locator('.leviathan').isVisible())
      assert.ok(await page.locator('.passage').isHidden())
    }else{
      const guide=await page.locator('.passage-guide').boundingBox()
      assert.ok(guide && guide.x+guide.width/2<page.viewportSize().width*.12)
    }
  }
  for(const width of [1900,375]){
    await page.setViewportSize({width,height:width===1900?942:812})
    await checkCourse('about','right')
    await visit('lab')
    await visit('contact')
    await arrived('contact')
    await checkCourse('about','left')
    await visit('start')
    await arrived('start')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await visit('games')
  assert.equal(await page.locator('.tracking').count(),0)
  await arrived('games')
  assert.deepEqual(errors,[])
  console.log('Desktop and mobile whale passage, quick switches, return home and reduced motion passed.')
}finally{await browser.close();await server.close()}
