import { reduced } from './effects.js'
// A single board follows the current portfolio tab. No scores leave the page.
const levels = {
  start: ['Echolot','Echo sounder','Fang fünf leuchtende Echos im Wasser.','Catch five glowing echoes in the water.'],
  about: ['Mein Name in sechs Buchstaben','Six letters, one name','Baue miwale aus den Anfängen von Michel, Waggoner und Leipzig.','Build miwale from the beginnings of Michel, Waggoner and Leipzig.'],
  games: ['Doppelgänger','Double take','Finde die drei Paare aus meinen Spielen.','Find the three matching pairs from my games.'],
  lab: ['Lichtlabor','Light lab','Schalte alle neun Lichter ein. Jeder Klick kippt auch die direkten Nachbarn.','Light all nine cells. Each click also toggles its direct neighbours.'],
  ai: ['Muster erkennen','Pattern finder','Welche Form setzt die Reihe fort? Löse drei Muster.','Which shape comes next? Complete three patterns.'],
  devlog: ['Fehlersuche','Bug hunt','Finde in jedem Build die Zeile mit dem falschen Wert.','Find the line with the wrong value in each build.'],
  contact: ['Luftpost','Air mail','Klicke benachbarte Felder an und flieg zum Briefumschlag. Umfliege die Wolken.','Click adjacent squares to fly to the envelope. Avoid the clouds.']
}
const keys=Object.keys(levels)
const storageKey='miwale.arcade.v1'
let saved
try { saved=JSON.parse(localStorage.getItem(storageKey)) } catch { /* private browsing */ }
const solved=new Set(keys.filter(key=>Array.isArray(saved?.games) && saved.games.includes(key)))
let launched=saved?.plane===true
export const starWhale=()=>launched && solved.size===keys.length

function record(key){
  const before=starWhale()
  if(key==='plane') launched=true
  else solved.add(key)
  try {
    localStorage.setItem(storageKey,JSON.stringify({games:[...solved],plane:launched}))
  } catch { /* Keep playing in memory when storage is disabled. */ }
  if(before || !starWhale())return
  window.dispatchEvent(new Event('miwale:stars'))
  const button=document.createElement('button')
  button.className='star-invite'
  button.textContent=document.documentElement.lang==='de'
    ? '✦ Geheimnis entdeckt · Zum Wal →' : '✦ Secret unlocked · Visit the whale →'
  button.onclick=()=>{
    button.remove()
    document.querySelector('.mast .brand').click()
  }
  document.body.append(button)
}
document.addEventListener('click',event=>{
  if(event.target.closest('.harbor .post') && !launched){
    record('plane')
    if(starWhale()) document.querySelector('.arc-progress').textContent='✦ 7 / 7'
  }
  if(event.target.closest('.links [data-tab],.mast .brand'))document.querySelector('.star-invite')?.remove()
})

function shuffled(values) {
  const list=[...values]
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
function adjacent(a,b,columns) {
  return Math.abs(a%columns-b%columns)+Math.abs(Math.floor(a/columns)-Math.floor(b/columns))===1
}
function drawGame(host,key) {
  const de=host.lang==='de'
  const t=(a,b)=>de?a:b
  const index=keys.indexOf(key)
  const next=keys[(index+1)%keys.length]
  const nav=()=>document.querySelector('.links [data-tab="'+next+'"]')
  const info=levels[key]
  host.innerHTML=`
    <button class="arc-shortcut" aria-label="${t('Zum Minispiel','Go to mini-game')}" title="${info[de?0:1]}">
      <svg viewBox="0 0 32 24" width="25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 4h12c5 0 6 6 7 13 1 5-4 6-9 0h-8c-5 6-10 5-9 0C4 10 5 4 10 4Z"/><path d="M8 11h6m-3-3v6m9-2h.4m3-3h.4"/></svg>
    </button>
    <section class="arcade" aria-labelledby="arc-title">
      <div class="arc-copy">
        <span class="chapter">${t('Minispiel','Mini-game')} · 0${index+1} / 07</span>
        <h2 id="arc-title" tabindex="-1">${info[de?0:1]}</h2>
        <p>${info[de?2:3]}</p>
        <div class="arc-progress" aria-live="polite"></div>
        <div class="arc-actions"><button class="arc-reset">${t('Neustart','Restart')} ↻</button>
        <button class="arc-next">${t('Weiter zu','Next up')} ${nav()?.textContent || next} →</button></div>
      </div>
      <div class="arc-board arc-${key}"></div>
    </section>`
  const el=sel=>host.querySelector(sel)
  const section=el('.arcade'),board=el('.arc-board'),status=el('.arc-progress')
  visibility.disconnect()
  visibility.observe(board)
  function open(){
    el('h2').focus({preventScroll:true})
    section.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})
  }
  el('.arc-shortcut').onclick=open
  el('.arc-next').onclick=()=>nav().click()
  const progress=()=>solved.size+t(' von 7 gelöst',' of 7 solved')
  if(solved.size) status.textContent=(solved.has(key)?'✓ ':'')+progress()
  const clue=()=>{
    if(solved.size===keys.length && !launched)
      status.textContent+=t(' · Schick den Papierflieger bei Kontakt los.',' · Launch the paper plane in Contact.')
  }
  clue()
  el('.arc-reset').onclick=()=>{drawGame(host,key);el('.arc-reset').focus({preventScroll:true})}
  let won=false
  function win(){
    record(key)
    won=true
    board.classList.add('won')
    status.textContent=t('Geschafft! ','Solved! ')+progress()
    clue()
    el('.arc-next').focus({preventScroll:true})
  }
  function tile(label,action){
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{if(!won)action(button)}
    board.append(button)
    return button
  }
  const grid=(n,action)=>Array.from({length:n},(_,i)=>tile('',b=>action(i,b)))
  const note=text=>{const line=document.createElement('strong');line.textContent=text;board.append(line);return line}
  const retry=t('Versuch es noch einmal.','Try again.')
  let count=0
  if(key==='start'){
    const cells=grid(12,(i,b)=>{
      if(!b.classList.contains('lit'))return
      b.classList.remove('lit')
      b.ariaPressed='false'
      status.textContent=++count+' / 5'
      if(count===5)return win()
      light(cells[(i+3+Math.floor(Math.random()*8))%12])
    })
    cells.forEach((b,i)=>{b.setAttribute('aria-label','Echo '+(i+1));b.textContent='◎'})
    function light(b){b.classList.add('lit');b.ariaPressed='true'}
    light(cells[5])
  }
  if(key==='about'){
    const name=note('·· ·· ··')
    for(const part of shuffled(['mi','wa','le','ch','zi','on']))tile(part,b=>{
      if(part!==['mi','wa','le'][count]){status.textContent=retry;return}
      b.disabled=true
      status.textContent=['Michel','Waggoner','Leipzig'][count++]
      name.textContent='miwale'.slice(0,2*count)+'·'.repeat(6-2*count)
      if(count===3)win()
    })
  }
  if(key==='games'){
    const cards=shuffled(['Dropfall','Wavebreaker','Chromatic','Dropfall','Wavebreaker','Chromatic'])
    let first=null,missed=[]
    const show=(b,on)=>{
      b.classList.toggle('face',on)
      b.textContent=on?cards[b.value]:'?'
    }
    grid(6,(i,b)=>{
      if(b===first || b.disabled)return
      missed.forEach(card=>show(card,false))
      missed=[]
      show(b,true)
      if(!first){first=b;return}
      if(cards[first.value]===cards[i]){
        first.disabled=b.disabled=true
        status.textContent=++count+' / 3'
        if(count===3)win()
      }else missed=[first,b]
      first=null
    }).forEach((b,i)=>{b.value=i;show(b,false)})
  }
  if(key==='lab'){
    const cells=grid(9,i=>{
      flip(i)
      status.textContent=t('Züge ','Moves ')+ ++count
      if(cells.every(b=>b.ariaPressed==='true'))win()
    })
    function flip(i){
      cells.forEach((b,j)=>{
        if(j===i || adjacent(i,j,3))b.ariaPressed=String(b.ariaPressed!=='true')
      })
    }
    cells.forEach((b,i)=>{b.ariaPressed='true';b.setAttribute('aria-label',t('Licht ','Light ')+(i+1))})
    ;[0,4,7].forEach(flip)
  }
  if(key==='ai'){
    const rounds=['○◇○◇○◇','△△○△△○','◇○△◇○△']
    const prompt=note('')
    const update=()=>{prompt.textContent=rounds[count].slice(0,-1).split('').join(' ')+' ?'}
    update()
    for(const symbol of ['○','△','◇'])tile(symbol,()=>{
      if(symbol!==rounds[count].at(-1)){status.textContent=retry;return}
      status.textContent=++count+' / 3'
      if(count===3){prompt.textContent=rounds[2].split('').join(' ');win()}else update()
    })
  }
  if(key==='devlog'){
    const builds=[
      ['0 ≤ volume ≤ 1','volume = 0.8','volume = 8','volume = 0'],
      ['lives > 0','lives = 0','lives = 2','lives = 1'],
      ['fps % 30 == 0','fps = 60','fps = 120','fps = 75']
    ]
    const rule=note('')
    const rows=grid(3,i=>{
      if(i!==[1,0,2][count]){status.textContent=retry;return}
      status.textContent=++count+' / 3'
      if(count===3)win()
      else update()
    })
    function update(){
      rule.textContent=builds[count][0]
      rows.forEach((b,i)=>b.textContent=builds[count][i+1])
    }
    update()
  }
  if(key==='contact'){
    let pos=12
    const clouds=[1,7,10,13,14]
    const cells=grid(16,i=>{
      if(!adjacent(pos,i,4) || clouds.includes(i))return
      pos=i
      status.textContent=t('Flugstrecke ','Flight distance ')+ ++count
      update()
      if(pos===3)win()
    })
    function update(){
      cells.forEach((b,i)=>{
        b.textContent=pos===i?'➤':clouds.includes(i)?'☁':i===3?'✉':'·'
        b.classList.toggle('pilot',pos===i)
        b.disabled=clouds.includes(i)
        b.setAttribute('aria-label',(i+1)+' '+b.textContent)
      })
    }
    update()
  }
}
const visibility=new IntersectionObserver(entries=>{
  for(const entry of entries) entry.target.closest('.arcade-host')?.classList.toggle('in-view',entry.intersectionRatio>=.25)
},{threshold:.25})
function mount(){
  const host=document.querySelector('.arcade-host[data-dc-tpl]')
  if(!host || !Object.hasOwn(levels,host.dataset.level))return
  const id=host.dataset.level+host.lang
  if(host.dataset.mounted===id)return
  host.dataset.mounted=id
  drawGame(host,host.dataset.level)
}
new MutationObserver(mount).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-level','lang']})
mount()
