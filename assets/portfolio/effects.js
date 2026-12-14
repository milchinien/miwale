const root=document.documentElement
export const system=matchMedia('(prefers-reduced-motion: reduce)')
const levels=['off','low','full']
const key='miwale.effects.v1'
function read(name){
  try{return localStorage.getItem(name)}catch{return null}
}
function save(name,value){
  try{localStorage.setItem(name,value)}catch{ /* Keep the choice in this tab. */ }
}
const speedKey=key+'.speed'
const savedSpeed=Number(read(speedKey))
export let speed=savedSpeed>=.5 && savedSpeed<=2 ? savedSpeed : 1
let choice=read(key)
let seen=read(key+'.hint')==='1'
export const reduced=new EventTarget()
function apply(){
  const mode=levels.includes(choice)?choice:system.matches?'off':'full'
  root.dataset.effects=mode
  const changed=reduced.matches!==(mode==='off')
  reduced.matches=mode==='off'
  if(changed)reduced.dispatchEvent(new Event('change'))
}
apply()
system.addEventListener('change',()=>{apply();update()})

const dock=document.createElement('div')
dock.className='effect-dock'
dock.innerHTML=`
  <button class="effect-toggle" type="button" aria-expanded="false" aria-controls="effect-panel">
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
      <path d="M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8"/>
      <circle cx="8.5" cy="6" r="2.3"/><circle cx="15.5" cy="12" r="2.3"/><circle cx="10.5" cy="18" r="2.3"/>
    </svg>
    <span></span>
  </button>
  <div id="effect-panel" role="dialog" aria-labelledby="effect-title" hidden>
    <div class="effect-head"><strong id="effect-title"></strong><button type="button" class="effect-close">×</button></div>
    <canvas width="560" height="180" role="img"></canvas>
    <p class="effect-intro"></p>
    <div class="effect-options" role="radiogroup" aria-labelledby="effect-title">
      ${levels.map(value=>`<label><input type="radio" name="effect-level" value="${value}"><span></span></label>`).join('')}
    </div>
    <div class="effect-speed">
      <label for="transition-speed"></label><output for="transition-speed"></output>
      <input id="transition-speed" type="range" min="0.5" max="2" step="0.25" value="1">
    </div>
    <div class="effect-foot"><span aria-live="polite"></span><button type="button" class="effect-ok">OK</button></div>
  </div>`
document.body.append(dock)
const find=s=>dock.querySelector(s)
const trigger=find('.effect-toggle')
const panel=find('#effect-panel')
const inputs=[...dock.querySelectorAll('input[type=radio]')]
const slider=find('#transition-speed')
slider.value=String(speed)
function showSpeed(){
  const de=root.lang==='de'
  find('.effect-speed label').textContent=de?'?bergangstempo':'Transition speed'
  const value=speed.toLocaleString(de?'de':'en')+'?'
  find('.effect-speed output').value=value
  slider.setAttribute('aria-valuetext',value)
}
slider.oninput=()=>{
  speed=slider.valueAsNumber
  save(speedKey,String(speed))
  showSpeed()
}
let preview
function update(){
  showSpeed()
  const de=root.lang==='de'
  const names=de?['Aus','Low','Voll']:['Off','Low','Full']
  const notes=de?[
    'Sanftes Einblenden. Der Wal schwimmt links.',
    'Nur der Wal schwimmt. Die Inhalte blenden sanft über.',
    'Kamerafahrt mit Strömung und Lichtspuren.'
  ]:[
    'Gentle fade-in. The whale swims on the left.',
    'Only the whale swims. Content fades gently.',
    'Camera movement with currents and light trails.'
  ]
  const i=levels.indexOf(root.dataset.effects)
  const title=de?'Bewegung & Effekte':'Motion & effects'
  const label=title+' · '+names[i]
  trigger.title=label
  trigger.setAttribute('aria-label',label)
  find('.effect-toggle span').textContent=names[i]
  find('#effect-title').textContent=title
  find('.effect-close').setAttribute('aria-label',de?'Schließen':'Close')
  find('.effect-intro').textContent=de?'Wie viel Bewegung möchtest du beim Tabwechsel?':'How much motion would you like between tabs?'
  find('.effect-foot span').textContent=notes[i]
  find('canvas').setAttribute('aria-label',(de?'Vorschau der Effekte · ':'Effect preview · ')+names[i])
  inputs.forEach((input,j)=>{
    input.checked=i===j
    input.nextElementSibling.textContent=names[j]
  })
  if(!panel.hidden)preview?.(find('canvas'),root.dataset.effects)
}
function show(manual){
  panel.hidden=false
  trigger.setAttribute('aria-expanded','true')
  update()
  if(manual)find('input:checked').focus({preventScroll:true})
}
function close(focus=false){
  panel.hidden=true
  trigger.setAttribute('aria-expanded','false')
  if(focus)trigger.focus({preventScroll:true})
}
trigger.onclick=()=>panel.hidden?show(true):close()
find('.effect-ok').onclick=find('.effect-close').onclick=()=>close(true)
find('.effect-options').onchange=event=>{
  choice=event.target.value
  save(key,choice)
  apply()
  update()
}
document.addEventListener('pointerdown',event=>{
  if(!panel.hidden && !dock.contains(event.target))close()
})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !panel.hidden){
    event.stopPropagation()
    close(true)
  }
},true)
new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']})
update()
export function setPreview(draw){preview=draw}
export function completedPassage(){
  if(seen)return
  seen=true
  save(key+'.hint','1')
  show(false)
}
