import { speed, system, reduced, completedPassage, setPreview } from './effects.js'
import { swim, poses } from './tide.js'
import { whale } from './whale.js'
import { starWhale } from './arcade.js'

const root=document.documentElement
const clamp=n=>Math.min(1,Math.max(0,n))
const ease=n=>clamp(n)**2*(3-2*clamp(n))
const mix=(a,b,t)=>a+(b-a)*t
// The whale sets off before the camera follows. Swap the actual route
// only while both shores are completely outside the viewport.
const baseDuration=2820
const departure=.13, openWater=.397, approach=.70
const element=(tag,cls,parent)=>{
  const el=document.createElement(tag)
  el.className=cls
  el.setAttribute('aria-hidden','true')
  parent.append(el)
  return el
}

const layer=element('div','passage',document.body)
const water=element('canvas','passage-water',layer)
water.hidden=true
const sea=water.getContext('2d')
const actor=element('canvas','passage-model',layer)
const guide=element('canvas','passage-guide',layer)
const ink=guide.getContext('2d')
layer.hidden=true
let model,journey,folio,raf,last=0,phase=0,prevY=scrollY,lean=0
let w,h,compact,lane,size
function resize(){
  w=root.clientWidth
  h=innerHeight
  compact=w<=760 || w<=h
  lane=compact ? 30 : Math.min(93,Math.max(50,w*.052))
  size=lane*1.82
  water.width=Math.min(1500,w)
  water.height=Math.round(h*water.width/w)
  actor.width=Math.min(940,Math.round(w*devicePixelRatio))
  actor.height=Math.round(actor.width*.78)
  guide.width=720
  guide.height=480
  refresh()
}
function place(el,x,y,width,angle,alpha){
  const scale=width/(el===actor?640:180)
  el.style.opacity=alpha
  el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+angle+'rad) scale('+scale+')'
}
function drawFlat(x,y,width,angle,opacity,face=1){
  ink.resetTransform()
  ink.clearRect(0,0,720,480)
  ink.translate(360,240)
  ink.scale(-face,1)
  swim(ink,phase,starWhale()?7:0,reduced.matches)
  place(guide,x,y,width*720/620,angle,opacity)
}

function companion(){
  const depth=clamp(scrollY/Math.max(1,root.scrollHeight-h))
  const dock=ease((depth-.88)/.12)
  const angle=reduced.matches ? 0 : (compact?.8:.46)*lean*(1-dock)+.08*Math.sin(phase*.75)
  const x=lane*(1+(reduced.matches?0:.045*Math.sin(phase*.8))+.12*dock)
  const y=Math.min(h*(.5+.2*depth)+(reduced.matches?0:Math.cos(phase*.74)*7),folio.querySelector('footer').getBoundingClientRect().top-size*.31)
  return {x,y,width:size,angle}
}

// The same water renderer paints a static sample for the effects panel.
const particles=Array.from({length:185},()=>[Math.random(),Math.random(),Math.random()])
function stream(c,width,height,t,dir){
  c.clearRect(0,0,width,height)
  const speed=Math.sin(Math.PI*t)**2
  const travel=dir*1.65*(t-Math.sin(t*2*Math.PI)/(2*Math.PI))
  const glow=c.createRadialGradient(width*.56,height*.26,0,width*.56,height*.26,width*.82)
  glow.addColorStop(0,'#1c71acba')
  glow.addColorStop(.58,'#11336399')
  glow.addColorStop(1,'#070c1a55')
  c.fillStyle=glow
  c.fillRect(0,0,width,height)
  c.save()
  c.transform(1,0,-.32,1,0,0)
  for(let i=0;i<9;i++){
    const x=((i*.217+2-travel*.28)%1)*(width+height*.4)
    const r=width*(.022+.012*(i%3))
    const ray=c.createLinearGradient(x-r,0,x+r,0)
    ray.addColorStop(0,'#9bdeff00')
    ray.addColorStop(.58,'#9bdeff13')
    ray.addColorStop(1,'#9bdeff00')
    c.fillStyle=ray
    c.fillRect(x-r,0,r*2,height)
  }
  c.restore()
  c.lineCap='round'
  for(const [u,v,z] of particles){
    const x=((u-travel*(.2+z*z)+4)%1)*(width*1.18)-width*.09
    const y=v*height+height*.045*Math.sin(u*19+t*4)
    c.lineWidth=.6+z*z*1.75
    c.strokeStyle='rgba(179,235,255,'+(.13+.48*z*z)+')'
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+dir*(1+speed*z**3*width*.05),y-2*speed*z)
    c.stroke()
  }
  for(let i=0;i<9;i++){
    c.strokeStyle='rgba(119,224,255,'+(.18-.016*i)+')'
    c.lineWidth=1
    c.beginPath()
    for(let j=0;j<=60;j++){
      const u=j/60
      const y=.68+.12*Math.sin(u*5+travel*3+i*.06)+.05*Math.cos(u*8+travel*2)
      c.lineTo(u*width,(y+i*.011)*height)
    }
    c.stroke()
  }
}
setPreview((canvas,mode)=>{
  const c=canvas.getContext('2d')
  const {width,height}=canvas
  c.clearRect(0,0,width,height)
  if(mode==='full')stream(c,width,height,.5,1)
  else{
    c.fillStyle='#b8ebff85'
    for(const [x,y,z] of particles.slice(0,42))c.fillRect(x*width,y*height,z*3,z*3)
  }
  c.save()
  if(mode==='off'){
    c.fillStyle='#e2f5ff'
    c.fillRect(58,55,176,15)
    c.fillStyle='#9dc4df'
    c.fillRect(58,89,232,6)
    c.fillRect(58,104,181,6)
    c.fillStyle='#7fe0ee'
    c.beginPath()
    c.roundRect(58,127,83,19,10)
    c.fill()
  }
  c.translate(mode==='off'?413:280,95)
  c.rotate(-.16)
  const scale=mode==='off'?.35:.49
  c.scale(-scale,scale)
  c.shadowColor='#57caff'
  c.shadowBlur=14
  swim(c,1.8,starWhale()?7:0)
  c.restore()
})

// The direction comes from navigation order, including the mobile menu.
function direction(from,to){
  // Pages without a menu entry sit right behind the lab.
  const tabs=Array.from(folio.querySelectorAll('.links [data-tab]'),el=>el.dataset.tab)
  tabs.splice(tabs.indexOf('lab')+1,0,'ai','devlog','whale')
  return tabs.indexOf(to)<tabs.indexOf(from)?-1:1
}
function commit(){
  if(!journey?.navigate)return
  const visit=journey.navigate
  journey.navigate=null
  root.classList.remove('departing')
  visit()
}
function travel(now){
  const trip=journey
  const {start,from,home,dir,duration}=trip
  const t=clamp((now-start)/duration)
  const leaving=ease((t-departure)/(openWater-departure))
  const entering=ease((t-approach)/(1-approach))
  if(leaving===1)commit()
  trip.shift=trip.navigate ? mix(trip.offset,-dir,leaving) : dir*(1-entering)
  const full=root.dataset.effects==='full'
  root.style.setProperty('--passage-shift',full?trip.shift*100+'vw':'0px')
  if(!full)root.style.setProperty('--page-light',trip.navigate?1-leaving:entering)
  water.hidden=!full
  if(full){
    water.style.opacity=trip.navigate?leaving:1-entering
    stream(sea,water.width,water.height,t,dir)
  }
  const focus=ease(t/.39), exit=ease((t-.605)/.395)
  const destination=home && !trip.navigate ? folio.querySelector('.leviathan') : null
  const rect=destination?.getBoundingClientRect()
  const end=rect ? {x:rect.x+rect.width/2,y:rect.y+rect.height/2,width:rect.width*.85,angle:0} : companion()
  const span=Math.min(w*(compact?.69:.39),h*.75)
  // Pull the camera back for the turn, then track the forward stroke.
  const dive=Math.sin(Math.PI*ease(t/.83))**2
  const sweep=ease((t-.26)/.48)
  const mx=mix(from.x,w*(.5+dir*(sweep-.5)*.24),focus)
  const my=mix(from.y,h*.415,focus)+h*.135*dive
  const x=mix(mx,end.x,exit),y=mix(my,end.y,exit)
  const width=mix(mix(from.width,span,focus),end.width,exit)
  const power=Math.sin(Math.PI*t)**2
  const course=dir===1 ? -2.38 : 0
  const turn=ease((t-.055)/.32)
  const dock=ease((t-.69)/.24)
  const pose=destination && poses.get(destination)
  const yaw=mix(mix(from.yaw,course,turn)+dir*.18*dive,pose?.yaw??(home?0:-2.38),dock)
  const bank=mix(mix(from.bank,.28*dive,focus),pose?.bank??0,exit)
  const tilt=mix(mix(from.tilt,.09*dive,focus),pose?.tilt??0,exit)
  const pitch=.44*Math.sin(2*Math.PI*ease(t/.82))
  const angle=mix(mix(from.angle,-Math.cos(yaw-.38)*pitch,ease(t/.16)),end.angle,exit)
  const flatIn=from.flat*(1-ease(t/.14))
  const flatOut=home?0:ease((t-.855)/.145)
  const flat=model?Math.max(flatIn,flatOut):1
  const alpha=home?1-ease((t-.875)/.125):1
  if(home)root.style.setProperty('--arrival',1-alpha)
  if(model && flat<1){
    const delta=pose ? pose.phase-phase : 0
    const stroke=phase+Math.atan2(Math.sin(delta),Math.cos(delta))*ease((t-.71)/.27)
    model.render(stroke,yaw,tilt,bank,-1.3,power*.78,starWhale()?7:0)
    place(actor,x,y,width/.85,angle,alpha*(1-flat))
  }else actor.style.opacity=0
  if(flat>0)drawFlat(x,y,width,angle,alpha*flat,model?1:-Math.cos(yaw-.38))
  else guide.style.opacity=0
  trip.pose={x,y,width,angle,yaw,bank,tilt,flat}
  if(t>=approach && !root.classList.contains('surfacing'))root.classList.add('surfacing')
  if(t===1){finish();completedPassage()}
}
function finish(){
  journey=null
  water.hidden=true
  root.style.removeProperty('--page-light')
  root.style.removeProperty('--arrival')
  root.style.removeProperty('--passage-shift')
  root.classList.remove('voyaging','departing','surfacing')
  layer.classList.remove('tracking')
  actor.style.opacity=0
  layer.hidden=!folio || folio.dataset.page==='start'
}
function frame(now){
  raf=0
  const dt=Math.max(0,Math.min(.075,(now-last)/1000))
  last=now
  const dy=scrollY-prevY
  prevY=scrollY
  if(reduced.matches){
    lean=0
    if(!system.matches)phase+=dt*2.35
  }else{
    // Ease into a stronger tail stroke, and glide as the camera settles.
    const effort=journey ? Math.sin(Math.PI*clamp((now-journey.start)/journey.duration))**2 : 0
    phase+=dt*(1.55+2.35*effort)+(journey?0:Math.min(.2,Math.abs(dy)*.004))
    lean+=((journey?0:Math.sign(dy))-lean)*(1-Math.exp(-dt*(dy?12:2)))
  }
  if(journey)travel(now)
  else if(!layer.hidden){
    const {x,y,width,angle}=companion()
    drawFlat(x,y,width,angle,1)
  }
  if(!layer.hidden && (!reduced.matches || !system.matches))raf=requestAnimationFrame(frame)
}
let previousPage
function refresh(){
  folio=document.querySelector('.folio[data-dc-tpl]')
  const page=folio?.dataset.page
  if(page && previousPage && page!==previousPage && reduced.matches){
    for(const el of folio.querySelectorAll(':scope > :is([data-mw-anim],footer,.arcade-host)')){
      el.animate({opacity:[0,1]},{duration:320/speed,easing:'ease-out',id:'tab-fade'})
    }
  }
  if(page)previousPage=page
  if(!journey) finish()
  if(!raf && !layer.hidden)raf=requestAnimationFrame(frame)
}

function depart(event){
  const {to,navigate}=event.detail
  if(!folio || reduced.matches)return
  const active=journey?.to??folio.dataset.page
  if(active===to){
    if(journey)event.preventDefault()
    return
  }
  const dir=direction(journey?.navigate ? folio.dataset.page : active,to)
  const original=folio.querySelector('.leviathan')
  const large=original && Number(getComputedStyle(original).opacity)>.5
  const source=large ? original : document.querySelector('.whale-companion:not([hidden])') || guide
  const rect=source.getBoundingClientRect()
  const pose=large && poses.get(original)
  const transform=new DOMMatrix(getComputedStyle(source).transform)
  const from=journey?.pose??{
    x:rect.x+rect.width/2,y:rect.y+rect.height/2,
    width:source.offsetWidth*Math.hypot(transform.a,transform.b)*(large?.85:.86),
    flat:large?0:1,angle:Math.atan2(-transform.c,transform.d),
    yaw:pose?.yaw??(large?0:-2.38),tilt:pose?.tilt??0,bank:pose?.bank??0
  }
  if(!from.width)Object.assign(from,companion())
  if(!journey && pose)phase=pose.phase
  prepare()
  event.preventDefault()
  const start=performance.now()
  last=start
  const covered=!!journey && !journey.navigate && !root.classList.contains('surfacing')
  const offset=journey?.shift??0
  journey={start,duration:baseDuration/speed,from,home:to==='start',to,dir,navigate,offset}
  layer.hidden=false
  layer.classList.add('tracking')
  root.classList.remove('surfacing')
  root.classList.add('voyaging','departing')
  if(covered)commit()
  travel(start)
  if(!raf)raf=requestAnimationFrame(frame)
}
function prepare(){
  if(model!==undefined)return
  model=whale(actor)
  model?.render(0,0,0,0,-1.3,0,0)
}
if(!reduced.matches){
  if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1500})
  else setTimeout(prepare,500)
}
document.addEventListener('miwale:passage',depart)
layer.addEventListener('wheel',event=>event.preventDefault(),{passive:false})
document.addEventListener('keydown',event=>{
  if(!journey)return
  if(event.key==='Escape'){commit();finish()}
  else if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown'].includes(event.key))event.preventDefault()
})
window.addEventListener('resize',resize)
window.addEventListener('popstate',()=>{finish();refresh()})
reduced.addEventListener('change',()=>{commit();finish();refresh()})
system.addEventListener('change',refresh)
window.addEventListener('scroll',()=>{if(reduced.matches && system.matches)refresh()},{passive:true})
new MutationObserver(refresh).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-page']})
resize()
