import { starWhale } from './arcade.js'
import { whale } from './whale.js'
// Keep the last rendered pose available for a seamless camera hand-off.
export const poses=new WeakMap()
// Coordinates for the whale are relative to its centre, nose pointing left.
// The tail, flukes and pectoral fins have separate, phase-shifted strokes.
export function swim(c, time, stars, sideStroke=false) {
  const pulse = Math.sin(time)
  // Let the wave travel down the spine while the head stays nearly level.
  const bend = sideStroke ? 21*Math.sin(time-1.25) : 0
  const tail = sideStroke ? 76*Math.sin(time-2) : -Math.sin(time - 2.9) * 64
  const wrist = sideStroke ? 39*Math.sin(time-2.85) : -Math.cos(time - 3.1) * 34
  function shape(fill, path) {
    c.fillStyle = fill
    c.fill(new Path2D(path))
  }
  c.save()
  c.rotate(.045 - pulse * (sideStroke ? .023 : .085))
  c.translate(0, -pulse * (sideStroke ? 4 : 14))
  const dark = '#204883'
  c.save()
  c.translate(-133,45)
  c.rotate(-.27 + (sideStroke ? .42 : .24)*Math.sin(time+.4))
  shape('#183564','M0 0 Q30 72 140 94 Q146 88 117 67 Q74 44 61 0Z')
  c.restore()

  // Transform the tail control points before filling the entire silhouette.
  const angle = -.44 + wrist * .013
  function joint(x,y) {
    return [221 + x*Math.cos(angle) - y*Math.sin(angle),
            tail - 46 + x*Math.sin(angle) + y*Math.cos(angle)]
  }
  const back = new Path2D('M-302 -12 C-304 -53 -189 -104 -70 -94 C15 -88 32 -60 88 -57 Q111 -57 121 -71 Q127 -55 115 -47')
  back.bezierCurveTo(152,-32+bend,195,tail*.7-41,...joint(-6,0))
  back.bezierCurveTo(...joint(-8,-9),...joint(-50,-25),...joint(-48,-98))
  back.quadraticCurveTo(...joint(-40,-76),...joint(-1,-48))
  back.quadraticCurveTo(...joint(13,-38),...joint(16,-18))
  back.bezierCurveTo(...joint(40,-36),...joint(84,-22),...joint(121,-39))
  back.bezierCurveTo(...joint(96,-4),...joint(73,7),...joint(28,7))
  back.quadraticCurveTo(...joint(10,8),...joint(3,14))
  back.bezierCurveTo(203,tail+4,118,26+bend,61,40)
  back.bezierCurveTo(-49,90,-170,92,-252,40)
  back.quadraticCurveTo(-301,13,-302,-12)
  back.closePath()
  const shade=c.createLinearGradient(0,-95,0,85)
  shade.addColorStop(0,'#85cfff')
  shade.addColorStop(.26,'#458ad2')
  shade.addColorStop(.75,dark)
  shade.addColorStop(1,'#305791')
  c.fillStyle=shade
  c.fill(back)
  c.save()
  c.clip(back)
  c.translate(0,2)
  c.lineWidth=2.3
  c.strokeStyle='#bff1f7'
  c.stroke(back)
  c.translate(0,-2)
  shape('#d3edff','M-302 -11 Q-238 42 -178 22 C-93 53 -66 67 45 45 L-54 123 L-265 81Z')
  for (let i=0;i<8;i++){
    c.strokeStyle='#6595bd'
    c.lineWidth=2
    c.beginPath()
    c.moveTo(-291+i*15,2+i*3)
    c.quadraticCurveTo(-218+i*18,64,-142+i*26,83)
    c.stroke()
  }
  shape('#071333','M-302 -15 Q-250 30 -177 20 Q-248 39 -302 -10Z')
  shape('#bff1f7','M-290 -37 Q-235 -83 -136 -83 Q-230 -72 -290 -37')
  if(stars>0){
    c.strokeStyle='#93eeff'
    c.fillStyle='#f6ffff'
    c.shadowColor='#61eaff'
    c.shadowBlur=6
    c.beginPath()
    for(let i=0;i<stars;i++){
      const x=-219+i*49,y=-33-19*Math.sin(i*1.72-.65)
      c.lineTo(x,y)
      c.fillRect(x-4,y-4,8,8)
    }
    c.stroke()
  }
  c.restore()
  c.fillStyle='#ffffff'
  c.beginPath()
  c.arc(-163,9,8,0,7)
  c.fill()

  c.translate(-100,35)
  c.rotate((sideStroke ? .39 : .18)*Math.sin(time-.5))
  shape('#26599b','M0 1 Q15 -10 59 0 C93 15 110 65 212 105 Q214 112 184 112 Q43 106 0 1')
  shape('#7fe0ee','M0 1 Q46 95 184 112 Q54 110 0 1')
  c.restore()
}

export function tide(canvas, reduced) {
  const system=matchMedia('(prefers-reduced-motion: reduce)')
  const actor=canvas.parentElement.querySelector('.leviathan')
  const model=whale(actor)
  let yaw=0, tilt=0, drag=null, drift=0, resetting=false
  const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
  const handles=new AbortController()
  const mesh=canvas.parentElement.querySelector('.toggle-mesh')
  mesh.hidden=!model
  let reveal=-1.3, target=-1.3
  mesh.addEventListener('click',()=>{
    target=-target
    mesh.setAttribute('aria-pressed',String(target>0))
    if (reduced.matches) { reveal=target; paint() }
  },{signal:handles.signal})
  const on=(event,listener)=>actor.addEventListener(event,listener,{signal:handles.signal})
  function rotate(dx,dy) {
    resetting=false
    yaw=wrap(yaw-dx)
    tilt=Math.max(-.62,Math.min(.62,tilt+dy))
    if (reduced.matches) paint()
  }
  on('pointerdown',e=>{
    if (drag || !e.isPrimary || e.button!==0) return
    e.preventDefault()
    actor.setPointerCapture(e.pointerId)
    actor.focus({preventScroll:true})
    resetting=false
    aimX=x
    aimY=y
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.timeStamp}
    drift=0
    document.documentElement.classList.add('orbiting')
  })
  on('pointermove',e=>{
    if (drag?.id!==e.pointerId) return
    // Use the visible size, including any scroll scaling. A sweep across
    // the whole canvas turns slightly more than half a revolution.
    const bounds=actor.getBoundingClientRect()
    const dx=(e.clientX-drag.x)*3.8/bounds.width
    const dy=(e.clientY-drag.y)*1.8/bounds.height
    rotate(dx,dy)
    const elapsed=Math.max(1,e.timeStamp-drag.last)
    const speed=Math.max(-2,Math.min(2,-dx*1000/elapsed))
    drift+=(speed-drift)*(1-Math.exp(-elapsed/32))
    Object.assign(drag,{x:e.clientX,y:e.clientY,last:e.timeStamp})
  })
  function release(e) {
    if (!drag || (e && e.pointerId!==drag.id)) return
    if (!e || e.type!=='pointerup' || e.timeStamp-drag.last>55 || reduced.matches) drift=0
    drag=null
    document.documentElement.classList.remove('orbiting')
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) on(name,release)
  window.addEventListener('blur',()=>release(),{signal:handles.signal})
  function reset() {
    drift=0
    resetting=true
    if(reduced.matches) rotate(yaw,-tilt)
  }
  on('dblclick',reset)
  on('keydown',e=>{
    const step={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,-.17],ArrowDown:[0,.17]}[e.key]
    if (!step && !['Home','Enter',' '].includes(e.key)) return
    e.stopPropagation()
    e.preventDefault()
    drift=0
    if (step) rotate(...step)
    else reset()
  })
  const ctx=canvas.getContext('2d')
  let seed=92
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const specks=Array.from({length:210},()=>[random(),random(),random()])

  const scene=canvas.parentElement
  const controls=scene.querySelector('.whale-controls')
  const footer=scene.closest('.folio').querySelector('footer')
  const companion=document.createElement('canvas')
  companion.className='whale-companion'
  companion.setAttribute('aria-hidden','true')
  document.body.append(companion)
  const flat=companion.getContext('2d')
  let awakened=starWhale(),starTime=0
  function describeWhale(){
    if(!awakened)return
    const description=document.documentElement.lang==='de'
      ? 'Sternenwal mit sieben leuchtenden Sternen auf der Flanke.'
      : 'Star whale with seven glowing stars along its side.'
    if(actor.getAttribute('aria-description')!==description) actor.setAttribute('aria-description',description)
  }
  const language=new MutationObserver(describeWhale)
  language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  language.observe(actor,{attributes:true,attributeFilter:['aria-description']})
  function awaken(){
    awakened=true
    describeWhale()
    if(reduced.matches) paint()
  }
  window.addEventListener('miwale:stars',awaken,{signal:handles.signal})
  let w,h,compact,x=0,y=0,aimX=0,aimY=0,time=0,raf,last
  let cx,cy,span,blend=0,progress=0,depth=0
  let velocity=0,previousY=scrollY,stroke=0,bank=0,heading=0
  let turn=0,returning=false,extreme=scrollY,projection=0,ascent=0
  const clamp=n=>Math.min(1,Math.max(0,n))
  const smooth=n=>n*n*(3-2*n)

  // Both projections share a centre. Halfway through the dissolve the
  // centre coincides with the bottom of the intro, even after text reflows.
  function position() {
    const {top,bottom}=scene.getBoundingClientRect()
    const anchor=Math.min(innerHeight*.58,scene.offsetHeight*.76)
    const gap=anchor-bottom
    progress=clamp(-top/Math.max(1,bottom-top-anchor))
    blend=reduced.matches ? Number(gap>=0) : smooth(clamp(.5+gap/96))
    depth=clamp(gap/Math.max(1,document.documentElement.scrollHeight-innerHeight+gap-scrollY))
    const still=reduced.matches
    const p=still ? blend : progress
    const path=still ? blend : smooth(clamp(compact ? Math.max(p*1.2,-top/Math.max(1,cy*.66)) : p*1.08))
    const dive=still ? 0 : Math.sin(p*Math.PI)
    const openWater=smooth(clamp((gap+48)/150))
    const lane=compact ? 22+13*openWater : Math.min(93,Math.max(58,w*.057))
    const width=compact ? 60+28*openWater : lane*1.98
    // Finish the yaw in the hero. Below it only the right-facing drawing
    // remains, even if the scroll direction changes at the footer.
    turn=still ? blend : Math.max(smooth(clamp((p-.4)/.44)),ascent*smooth(clamp(p/.5)))
    const arc=Math.sin(turn*Math.PI)
    projection=model ? blend : 1
    const tailwind=still ? 0 : velocity
    const sway=still ? 0 : Math.sin(stroke*.77+depth*18)
    const dock=smooth(clamp((depth-.92)/.08))
    const turnSpace=Math.max(0,width*.62-lane)
    const tx=(lane-cx)*path+x*17*(1-path)+path*(lane*.055*sway+turnSpace*Math.max(arc,dock,1-Math.abs(1-2*ascent)))
    const ty=(still && !blend ? top : 0)+(anchor-cy)*smooth(p)+y*14*(1-path)
      +dive*(compact ? -cy*.29 : innerHeight*.124)
      +(still ? 0 : depth*innerHeight*.19+Math.sin(depth*Math.PI)*sway*14)
    const shrink=compact ? path : smooth(clamp(p*1.06))
    const scale=1+(width/span-1)*shrink
    // Pitch into the dive, bank through the turn and coast after input stops.
    bank=dive*(.58+.25*tailwind)+arc*.12
    const pitch=(compact ? .94 : .66)+.14*Math.abs(tailwind)+.085*sway
    heading=still ? 0 : -.42*Math.sin(2*Math.PI*p)*dive
      +path*pitch*(2*turn-1)*(1-2*ascent)
    // Keep the entire silhouette in the open water above the footer.
    const screenY=Math.min(cy+ty,footer.getBoundingClientRect().top-width*.32)
    heading*= (1-arc)*(1-dock)
    actor.style.transform='translate3d('+tx+'px,'+(screenY-cy)+'px,0) rotate('+heading+'rad) scale('+scale+')'
    actor.style.opacity=String(1-projection)
    actor.inert=progress>.28
    actor.style.pointerEvents=actor.inert ? "none" : "auto"
    controls.style.opacity=String(1-clamp(progress*6))
    controls.inert=progress>=1/6
    companion.hidden=projection===0
    if (companion.hidden) return
    const size=span*scale
    companion.style.opacity=String(projection)
    const facing=model || turn>.5 ? -1 : 1
    companion.style.transform='translate3d('+(cx+tx-size*.6)+'px,'+(screenY-size*.4)+'px,0) rotate('+heading+'rad) scaleX('+facing+')'
    companion.style.width=size*1.2+'px'
    companion.style.height=size*.8+'px'
  }

  function paint() {
    if(!w) return
    position()
    const t=time*.98
    const stars=awakened ? (reduced.matches ? 7 : Math.min(7,starTime*2.35)) : 0
    if (!companion.hidden) {
      const unit=companion.width/744
      flat.resetTransform()
      flat.clearRect(0,0,companion.width,companion.height)
      flat.translate(companion.width/2,companion.height/2)
      const manual=model ? 0 : 1-smooth(clamp(progress*2))
      flat.rotate(tilt*manual)
      flat.scale(unit*Math.cos(yaw*manual)*(model ? 1 : 1-.78*Math.sin(turn*Math.PI)),unit)
      swim(flat,stroke,stars,reduced.matches && !!blend)
      if(reduced.matches && blend && !system.matches && !raf)raf=requestAnimationFrame(frame)
    }
    if(projection===1 && model) return
    const manual=1-smooth(clamp((progress-.28)/.32))
    const pose={phase:stroke,yaw:yaw*manual-.36*bank-(Math.PI-.76)*turn,tilt:tilt*manual,bank,stars}
    poses.set(actor,pose)
    model?.render(stroke,pose.yaw,pose.tilt,bank,-1.3+(reveal+1.3)*manual,Math.abs(velocity),stars)

    if(blend===1) return
    // Filtered light and suspended particles below the surface.
    const c=ctx
    const source=w*(compact?.64:.81)+x*14
    const glow=c.createRadialGradient(source,h*.09,0,source,h*.09,Math.max(h*.96,w*.57))
    glow.addColorStop(0,'#386da3')
    glow.addColorStop(.33,'#1b4379')
    glow.addColorStop(.75,'#0c1b3c')
    glow.addColorStop(1,'#070c1a')
    c.fillStyle=glow
    c.fillRect(0,0,w,h)
    c.save()
    c.transform(1,0,-.32,1,source,0)
    for(let i=0;i<13;i++){
      const centre=w*(.045*(i-6)+.012*Math.sin(t*.24+i))
      const half=w*(.018+.04*Math.cos(i*5)**2)
      const ray=c.createLinearGradient(centre-half,0,centre+half,0)
      ray.addColorStop(0,'#92daff00')
      ray.addColorStop(.52,'#92daff12')
      ray.addColorStop(1,'#92daff00')
      c.fillStyle=ray
      c.fillRect(centre-half,0,half*2,h)
    }
    c.restore()
    const shade=c.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#070c1ad9')
    shade.addColorStop(.21,'#070c1a00')
    shade.addColorStop(1,'#070c1af5')
    c.fillStyle=shade
    c.fillRect(0,0,w,h)
    for(const [u,v,s] of specks){
      const px=(u*w+time*2*s+x*s*14+w)%w
      const py=((v*h-time*s*6+progress*40*s+y*s*14)%h+h)%h
      c.globalAlpha=(.44+.25*Math.sin(t+u*50))*s
      c.beginPath()
      c.arc(px,py,.3+s**5*1.65,0,Math.PI*2)
      c.fillStyle='#c1eeff'
      c.fill()
    }
    c.globalAlpha=1
    if(stars>0 && progress<.5){
      // Seven points of light lift out of the water as the constellation appears.
      c.save()
      c.translate(cx,cy-canvas.offsetTop)
      c.shadowColor='#72deff'
      c.shadowBlur=14
      c.fillStyle='#c9f8ff'
      for(let i=0;i<7;i++){
        const angle=i*Math.PI*2/7+.12*starTime
        const rise=smooth(clamp(stars-i))
        c.globalAlpha=rise*(1-progress*2)*(.72+.28*Math.sin(i+starTime*2))
        const px=Math.cos(angle)*span*.46*rise
        const py=Math.sin(angle)*span*.27*rise
        const radius=span*.013
        c.beginPath()
        for(let j=0;j<8;j++){
          const r=j%2 ? radius*.28 : radius
          c.lineTo(px+Math.cos(j*Math.PI/4)*r,py+Math.sin(j*Math.PI/4)*r)
        }
        c.closePath()
        c.fill()
      }
      c.restore()
    }
  }
  function frame(now) {
    if (reduced.matches) {
      raf=0
      if(!blend || system.matches)return
      stroke+=Math.min(.075,Math.max(0,(now-last)/1000))*2.35
      last=now
      paint()
      return
    }
    raf=requestAnimationFrame(frame)
    const active=drag || resetting || Math.abs(drift)>.01 || scrollY!==previousY
    if (now<=last || (!active && now-last<32)) return
    if (document.querySelector(".cinema[open]")) return
    reveal+=Math.sign(target-reveal)*Math.min(.135,Math.abs(target-reveal))
    const dt=Math.min(.07,(now-last)/1000)
    if(resetting){
      yaw*=Math.exp(-12*dt)
      tilt*=Math.exp(-12*dt)
      if(Math.abs(yaw)+Math.abs(tilt)<.002){
        yaw=tilt=0
        resetting=false
      }
    }else if(!drag && drift){
      // Integrate exponential drag in seconds, independent of frame rate.
      const decay=Math.exp(-13*dt)
      yaw=wrap(yaw+drift*(1-decay)/13)
      drift=Math.abs(drift)<.01 ? 0 : drift*decay
    }
    const delta=scrollY-previousY
    previousY=scrollY
    // Require a deliberate reversal so wheel jitter cannot flip the whale.
    extreme=returning ? Math.min(extreme,scrollY) : Math.max(extreme,scrollY)
    if (Math.abs(scrollY-extreme)>7) {
      returning=!returning
      extreme=scrollY
    }
    ascent+=(Number(returning)-ascent)*(1-Math.exp(-dt*9))
    velocity+=(Math.max(-1,Math.min(1,delta/(dt*850)))-velocity)*(1-Math.exp(-dt*8))
    stroke+=dt*(1.55+4.8*Math.abs(velocity))+Math.min(.28,Math.abs(delta)*.005)
    if(awakened && progress<.5) starTime+=dt
    time+=dt
    last=now
    const followRate=1-Math.exp(-2*dt)
    x+=(aimX-x)*followRate
    y+=(aimY-y)*followRate
    paint()
  }
  function start() {
    cancelAnimationFrame(raf)
    raf=0
    if(reduced.matches) { drift=0; ascent=0; returning=false; previousY=extreme=scrollY }
    last=performance.now()
    paint()
    if(!reduced.matches) raf=requestAnimationFrame(frame)
  }
  const resize=new ResizeObserver(()=>{
    w=canvas.offsetWidth
    h=canvas.offsetHeight
    compact=matchMedia('(max-width:760px),(max-aspect-ratio:1/1)').matches
    const dpr=Math.min(devicePixelRatio,1.5)
    cx=actor.offsetLeft+actor.offsetWidth/2
    cy=actor.offsetTop+actor.offsetHeight/2
    span=Math.min(actor.offsetWidth*.83,actor.offsetHeight*1.1)
    companion.width=model ? 300 : Math.ceil(span*1.2*dpr)
    companion.height=companion.width*2/3
    actor.width=actor.offsetWidth*dpr
    actor.height=actor.offsetHeight*dpr
    canvas.width=w*dpr
    canvas.height=h*dpr
    ctx.setTransform(dpr,0,0,dpr,0,0)
    start()
  })
  window.addEventListener('scroll',()=>{
    if(!w) return
    if(reduced.matches) paint()
  },{passive:true,signal:handles.signal})
  function follow(e) {
    if(drag || reduced.matches || e.pointerType==='touch') return
    aimX=e.clientX/innerWidth*2-1
    aimY=e.clientY/innerHeight*2-1
  }
  if(awakened) awaken()
  resize.observe(scene)
  resize.observe(actor)
  resize.observe(canvas)
  system.addEventListener('change',start,{signal:handles.signal})
  reduced.addEventListener('change',start)
  window.addEventListener('pointermove',follow)
  return ()=>{
    cancelAnimationFrame(raf)
    release()
    handles.abort()
    model?.dispose()
    resize.disconnect()
    language.disconnect()
    companion.remove()
    reduced.removeEventListener('change',start)
    window.removeEventListener('pointermove',follow)
  }
}
