import { reduced } from './effects.js'
const find = selector => document.querySelector(selector)
const playing = new Set()

// Only the intersecting previews may run. A clip keeps its cover on decode errors.
const view = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (target.matches('video')) {
      if (isIntersecting) playing.add(target)
      else playing.delete(target)
    } else if (isIntersecting) target.classList.add('present')
  }
  playVisible()
},{threshold:.18})
let preferred, cycle=0
function playVisible() {
  const clips = [...playing].filter(v=>v.isConnected)
  const active = clips.includes(preferred) ? preferred : clips[cycle%clips.length]
  for(const video of document.querySelectorAll('video.footage')) {
    if (video!==active || reduced.matches || document.hidden || find('dialog[open],.mw-spiel')) {
      video.pause()
      video.classList.remove('show')
      continue
    }
    if (video.getAttribute('src')!==video.dataset.source) {
      video.classList.remove('show')
      video.src=video.dataset.source
    }
    video.muted=true
    video.play().then(()=>{if(!video.paused) video.classList.add('show')}).catch(()=>{})
  }
}
setInterval(()=>{if(playing.size>1 && !preferred && !document.hidden) { cycle++; playVisible() }},4600)
document.addEventListener('visibilitychange',playVisible)
reduced.addEventListener('change',playVisible)

// A small physics sketch of Dropfall. Positions live in board coordinates.
// Fixed substeps prevent an accelerating ball from passing through a peg.
function board(canvas) {
  const c=canvas.getContext('2d')
  const panel=canvas.closest('.experiment')
  const slider=panel.querySelector('input')
  const output=panel.querySelector('output')
  const balls=[], pins=[], points=[]
  const hits=panel.querySelector('.trial b')
  let raf, last, elapsed=0, origin=360, fx=2, count=0
  for(let row=0;row<7;row++) {
    for(let i=0;i<8+(row%2);i++) pins.push({x:360+(i-3.5-(row%2)*.5)*75,y:90+row*62,light:0})
  }
  function sphere(x,y,r,base,glint) {
    const grad=c.createRadialGradient(x-r*.35,y-r*.42,.2,x,y,r)
    grad.addColorStop(0,glint)
    grad.addColorStop(.58,base)
    grad.addColorStop(1,'#162847')
    c.fillStyle=grad
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function paint() {
    c.clearRect(0,0,720,530)
    for (const p of pins) {
      if(fx && p.light>0) {
        c.strokeStyle='rgba(127,224,238,'+p.light+')'
        c.lineWidth=2
        c.beginPath()
        c.arc(p.x,p.y,10+(1-p.light)*28,0,Math.PI*2)
        c.stroke()
      }
      sphere(p.x,p.y,8,fx && p.light>0?'#cae3f1':'#357dc8','#deeef6')
    }
    for(const b of balls) sphere(b.x,b.y,15,'#edba7c','#fffde8')
    if(fx===2){
      c.font='bold 30px Quicksand, sans-serif'
      c.textAlign='center'
      c.lineWidth=5
      for(const point of points){
        const y=point.y-18-54*(1-point.life)
        c.globalAlpha=Math.min(1,point.life*3)
        c.strokeStyle='#07132b'
        c.fillStyle='#9af7ff'
        c.strokeText('+1',point.x,y)
        c.fillText('+1',point.x,y)
      }
      c.globalAlpha=1
    }
    if(!balls.length) sphere(origin,31,15,'#edba7c','#fffde8')
  }
  function advance(dt) {
    for(const point of points)point.life-=dt*1.65
    while(points.length && points[0].life<=0)points.shift()
    for(const p of pins) p.light=Math.max(0,p.light-dt*2.6)
    for (const b of balls) {
      b.vy+=970*dt
      b.y+=b.vy*dt
      b.x+=b.vx*dt
      if(b.x<16 || b.x>704) { b.vx*=-.8; b.x=Math.min(704,Math.max(16,b.x)) }
      for(const pin of pins) {
        const dx=b.x-pin.x, dy=b.y-pin.y, d=Math.hypot(dx,dy)
        if(d>=23 || !d) continue
        const nx=dx/d, ny=dy/d, normal=b.vx*nx+b.vy*ny
        b.x=pin.x+nx*23
        b.y=pin.y+ny*23
        if(normal<0) {
          if(normal < -30){
            pin.light=1
            points.push({x:pin.x,y:pin.y,life:1})
            hits.textContent=String(++count)
          }
          const impulse=normal*(1+Number(slider.value)/100)
          b.vx-=impulse*nx
          b.vy-=impulse*ny
        }
      }
    }
    for(let i=balls.length-1;i>=0;i--) if(balls[i].y>555) balls.splice(i,1)
  }
  function tick(now) {
    const seconds=Math.min(.05,(now-last)/1000)
    last=now
    elapsed+=seconds
    while(elapsed>=1/144){advance(1/144);elapsed-=1/144}
    paint()
    raf=balls.length || points.length ? requestAnimationFrame(tick) : null
  }
  function drop(x) {
    cancelAnimationFrame(raf)
    balls.length=points.length=count=elapsed=0
    hits.textContent='0'
    for(const pin of pins)pin.light=0
    origin=Math.max(16,Math.min(704,x))
    balls.push({x:origin,y:31,vx:52,vy:0})
    last=performance.now()
    raf=requestAnimationFrame(tick)
  }
  panel.parentElement.querySelector('.drop').onclick=()=>drop(360)
  panel.querySelector('.retry').onclick=()=>drop(origin)
  for(const button of panel.querySelectorAll('[data-fx]')){
    button.onclick=()=>{
      fx=Number(button.dataset.fx)
      for(const item of panel.querySelectorAll('[data-fx]'))item.setAttribute('aria-pressed',String(item===button))
      if(!balls.length)drop(origin)
      paint()
    }
  }
  canvas.onclick=e=>drop(e.offsetX*720/canvas.clientWidth)
  slider.oninput=()=>{ output.textContent=slider.value+'%' }
  slider.onchange=()=>drop(origin)
  paint()
  return ()=>cancelAnimationFrame(raf)
}

let page, cancelBoard, monitor, cover, modal
function sync() {
  const current=find('.folio > [data-mw-anim]')
  const scene=find('.mw-spiel,dialog[open]')
  const preview=find('.monitor video')
  if (page!==current || monitor!==preview) {
    view.disconnect()
    playing.clear()
    preferred=null
    cycle=0
    cancelBoard?.()
    page=current
    monitor=preview
    const canvas=find('.pegboard')
    cancelBoard=canvas ? board(canvas) : null
    for (const node of document.querySelectorAll('.stage,.portals,.notebook,video.footage')) {
      view.observe(node)
      if(node.matches('video')) {
        node.onpointerenter=()=>{preferred=node;playVisible()}
        node.onpointerleave=()=>{preferred=null;playVisible()}
      }
    }
  }
  if(modal!==scene) { modal=scene; playVisible() }
  const image=find('.journal-image img,.monitor img')
  if(image && cover!==image.src) {
    cover=image.src
    if(!reduced.matches) image.parentElement.animate([
      {transform:'perspective(950px) rotateY(-16deg) translateX(26px)',opacity:.25},
      {transform:'perspective(950px) rotateY(0deg) translateX(0)',opacity:1}
    ],{duration:540,easing:'cubic-bezier(.18,.8,.26,1)'})
    playVisible()
  }
}
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-source','src','open']})
sync()
document.addEventListener('click',async e=>{
  const button=e.target.closest('button')
  if(!button) return
  const behavior=reduced.matches?'instant':'smooth'
  if(button.matches('.down')) find('.picks')?.scrollIntoView({behavior})
  if(button.matches('.exhibit .jump')) button.closest('.exhibit').nextElementSibling?.scrollIntoView({behavior})
  if(button.matches('.rotate-hint')) find('.leviathan')?.dispatchEvent(new Event('dblclick'))
  if(button.matches('.post')) {
    button.classList.remove('sent')
    void button.offsetWidth
    button.classList.add('sent')
  }
  if(button.matches('.copy')) {
    const address=button.previousElementSibling.textContent.split(' ')[0]
    try {
      await navigator.clipboard.writeText(address)
      button.classList.add('copied')
      setTimeout(()=>button.classList.remove('copied'),1800)
    } catch {
      const range=document.createRange()
      range.selectNodeContents(button.previousElementSibling)
      range.setEnd(range.startContainer.firstChild,address.length)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
    }
  }
})

// Keep a single indicator in the header when moving between chapters.
function moveWake() {
  const active=find('.links .active'), wake=find('.wake')
  if(!active || !wake || !active.offsetWidth) return
  wake.style.width=active.offsetWidth+'px'
  wake.style.transform='translateX('+active.offsetLeft+'px)'
  wake.classList.add('ready')
}
new MutationObserver(moveWake).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-page','aria-current']})
window.addEventListener('resize',moveWake)
document.fonts.ready.then(moveWake)
document.addEventListener('pointermove',event=>{
  if (reduced.matches || event.pointerType!=='mouse') return
  const prints=event.target.closest('.prints')
  if (!prints) return
  const r=prints.getBoundingClientRect()
  prints.style.setProperty('--turn',((event.clientX-r.left)/r.width-.5)*18+'deg')
  prints.style.setProperty('--pitch',(.5-(event.clientY-r.top)/r.height)*16+'deg')
})
