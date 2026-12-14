import { reduced } from './effects.js'
import {landscape, initialPattern, sampleRate, synthesize, wav, Kitchen} from './instruments.js'

function download(filename,data,type) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

class StudioLab extends HTMLElement {
  static observedAttributes=['lang']
  connectedCallback() { this.build() }
  attributeChangedCallback() { if(this.isConnected) this.build() }
  disconnectedCallback() { this.controller?.abort() }
  build() {
    this.controller?.abort()
    this.controller=new AbortController()
    const {signal}=this.controller
    const de=this.lang==='de'
    const t=(a,b)=>de?a:b
    const slider=(id,name,min,max,value)=>`<label>${name}<input class="${id}" type="range" min="${min}" max="${max}" value="${value}"><output>${value}</output></label>`
    this.innerHTML=`
      <nav class="lab-nav" aria-label="${t('Experimente','Experiments')}">
        <button data-jump="ridge">01 &nbsp; ${t('Landschaft','Landscape')}</button>
        <button data-jump="sonar">02 &nbsp; Sonar</button>
        <button data-jump="kitchen">03 &nbsp; ${t('Bestellsystem','Orders')}</button>
      </nav>
      <section class="bench ridge">
        <div class="brief">
          <span class="chapter">01 / 03 &nbsp;·&nbsp; ${t('Generative Grafik','Generative art')}</span>
          <span class="tab-intro">${t('Gestalte Bilder, komponiere Musik und teste ein Bestellsystem.','Create art, compose music and test an ordering system.')}</span>
          <h1>${t('Zeichne mit Code','Draw with code')}</h1>
          <p>${t('Forme aus 68 Linien eine Bergkette. Verschiebe die Sonne direkt im Bild und speichere dein Werk als SVG.','68 lines make a landscape. Drag the sun across the sky, reshape the peaks and take home a scalable print.')}</p>
          <div class="lab-actions terrains">
            <button data-terrain="70,12">${t('Hügel','Hills')}</button>
            <button data-terrain="210,90">${t('Steile Gipfel','Sharp peaks')}</button>
          </div>
          ${slider('height-control',t('Höhe','Height'),40,235,148)}
          ${slider('detail-control',t('Struktur','Detail'),0,100,61)}
          ${slider('sun-control',t('Sonne','Sun'),12,88,68)}
          <div class="lab-actions">
            <button class="reseed">${t('Neue Landschaft','New landscape')} ↻</button>
            <button class="export-svg bright">SVG ↓</button>
          </div>
          <details><summary>${t('Wie die Landschaft entsteht','How the terrain works')}</summary>
          <p>${t('Ich überlagere fünf unterschiedlich feine Rauschfelder. Der hinterste Höhenzug wird zuerst gezeichnet. Jede weitere Fläche verdeckt einen Teil der vorigen. Bei gleichem Startwert und denselben Reglern entsteht exakt dieselbe SVG-Datei.','I layer five scales of value noise. Each ridge hides part of the one behind it. The same seed and control settings always produce the same SVG file.')}</p>
          <label>Seed <input class="seed-input" type="number" min="1" max="99999" value="2417"></label></details>
        </div>
        <div class="artboard">
          <div class="print-view" role="img" aria-label="${t('Grafik einer Gebirgskette','Mountain range illustration')}"></div>
          <div class="instrument-caption"><span>↔ ${t("Sonne ziehen","Drag the sun")}</span><span class="seed-value"></span></div>
        </div>
      </section>
      <section class="bench sonar">
        <div class="brief">
          <span class="chapter">02 / 03 &nbsp;·&nbsp; Web Audio</span>
          <h2>Sonar</h2>
          <p>${t('Jeder Ring spielt einen Ton. Setze Punkte im Kreis und höre, wie sich die fünf Stimmen überlagern. Eine Umdrehung entspricht einem Takt.','Each ring plays a note. Place dots around the circle to layer five voices. One revolution is one bar.')}</p>
          ${slider('tempo','BPM',56,156,92)}
          <div class="lab-actions">
            <button class="listen bright"></button><button class="clear">${t('Leeren','Clear')}</button>
            <button class="restore">Reset</button><button class="export-wav">WAV ↓</button>
          </div>
          <details><summary>${t('Wie der Loop schließt','How the loop closes')}</summary>
          <p>${t('Die Klänge entstehen aus Sinuswellen. Ausklingende Töne und Echos, die über das Taktende reichen, mische ich zurück an den Anfang. Wiedergabe und Export nutzen dieselben Audiodaten.','Sine waves generate every sound. I fold note tails and echoes past the last beat back into the start of the bar. Playback and export use the same samples.')}</p></details>
        </div>
        <div class="orbit"><div class="sweep"></div><span class="pulse"></span></div>
      </section>
      <section class="bench kitchen">
        <div class="brief">
          <span class="chapter">03 / 03 &nbsp;·&nbsp; ${t('Systemdesign','System design')}</span>
          <h2>${t('Zweimal bestellt?','Ordered twice?')}</h2>
          <p>${t('Die Küche hat die Bestellung, aber die Bestätigung geht verloren. Was passiert beim zweiten Versuch? Vergleich beide Abläufe mit derselben Bestellnummer.','The kitchen has the order but the confirmation gets lost. What happens on retry? Compare both paths using the same order ID.')}</p>
          <div class="lab-actions"><button class="run bright">${t('Antwort verlieren','Lose reply')}</button><button class="retry" disabled>${t('Erneut senden','Retry')}</button><button class="clear-orders">Reset</button></div>
          <p class="disclaimer">${t('Lokales Modell, angeregt durch mein XRAI-Projekt. Keine echte Bestellung und keine Abbildung des Kundensystems.','A local model inspired by my XRAI project. No real orders or client infrastructure are involved.')}</p>
          <details><summary>${t('Was Idempotenz hier leistet','What idempotency does here')}</summary>
          <p>${t('Der zweite Ablauf speichert die Bonnummer unter der Bestell-ID. Kommt dieselbe Anfrage wieder, gibt er den vorhandenen Bon zurück. Im realen Betrieb müssten Speichern und Anlegen atomar erfolgen, auch bei gleichzeitigen Anfragen.','The second path stores the ticket number under the order ID and returns it on retry. In production the record and ticket would need to be written atomically, even for concurrent requests.')}</p></details>
        </div>
        <div class="ticket-panel" aria-live="polite">
          <div class="instrument-caption">ORDER #042 <span>${t('Tisch 7','Table 7')}</span></div>
          ${[t('Ohne Abgleich','No lookup'),t('Mit Idempotenz','Idempotent')].map((label,i)=>`<div class="lane"><div class="lane-name">${label}<b></b></div><div class="wire"><i></i></div><div class="stubs"></div><small></small></div>`).join('')}
        </div>
      </section>`
    const find=selector=>this.querySelector(selector)
    for(const button of this.querySelectorAll('[data-jump]')) {
      button.onclick=()=>find('.'+button.dataset.jump).scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
    }
    for(const range of this.querySelectorAll('input[type=range]')) range.oninput=()=>{range.nextElementSibling.value=range.value}
    this.terrain(find,signal)
    this.sequencer(find,signal,t)
    this.orders(find,t)
  }

  terrain(find,signal) {
    const print=find('.print-view'), seed=find('.seed-input'), sun=find('.sun-control')
    let svg, frame, lastSeed
    const draw=()=>{
      frame=null
      lastSeed=+seed.value
      svg=landscape(lastSeed,+find('.height-control').value,+find('.detail-control').value,+sun.value)
      print.innerHTML=svg
      print.style.setProperty('--sun',sun.value+'%')
      find('.seed-value').textContent='SEED '+lastSeed
    }
    draw()
    const queue=()=>{ if(seed.value && seed.validity.valid) frame??=requestAnimationFrame(draw) }
    find('.ridge').oninput=queue
    for(const preset of find('.terrains').querySelectorAll('button')){
      preset.onclick=()=>{
        const values=preset.dataset.terrain.split(',')
        for(const [i,name] of ['height-control','detail-control'].entries()){
          const input=find('.'+name)
          input.value=values[i]
          input.dispatchEvent(new Event('input',{bubbles:true}))
        }
      }
    }
    seed.onchange=()=>{ if(!seed.value || !seed.validity.valid) seed.value=lastSeed }
    find('.reseed').onclick=()=>{
      seed.value=(lastSeed*73+19)%99999+1
      queue()
      if(!reduced.matches) print.animate([{opacity:.32},{opacity:1}],{duration:420})
    }
    const position=e=>{
      const r=print.getBoundingClientRect()
      sun.value=Math.round((e.clientX-r.left)*100/r.width)
      sun.dispatchEvent(new Event('input',{bubbles:true}))
    }
    print.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return
      print.setPointerCapture(e.pointerId)
      position(e)
    }
    print.onpointermove=e=>{if(print.hasPointerCapture(e.pointerId)) position(e)}
    find('.export-svg').onclick=()=>{
      if(frame) { cancelAnimationFrame(frame); draw() }
      download('miwale-'+lastSeed+'.svg',svg,'image/svg+xml')
    }
    signal.addEventListener('abort',()=>cancelAnimationFrame(frame))
  }

  sequencer(find,signal,t) {
    const orbit=find('.orbit'), tempo=find('.tempo'), play=find('.listen')
    const pattern=initialPattern.slice()
    const notes=['C3','G3','C4','E♭4','G4']
    const cells=[]
    let ctx, source, start, duration, raf, refresh, lastStep
    const stopped=t('Abspielen','Play')
    play.textContent='▷ '+stopped
    for(let i=0;i<16;i++) for(let j=0;j<5;j++) {
      const button=document.createElement('button')
      const a=i*Math.PI/8, r=13+j*8.15
      button.style.left=50+Math.sin(a)*r+'%'
      button.style.top=50-Math.cos(a)*r+'%'
      button.style.setProperty('--tone',['#fdb484','#ffce97','#f0e2b3','#7fe0ee','#83b7de'][j])
      button.setAttribute('aria-label',notes[j]+' · '+t('Schritt ','Step ')+(i+1))
      button.onclick=()=>{pattern[j]^=1<<i; change()}
      orbit.append(button)
      cells.push(button)
    }
    function indicator() {
      const phase=((ctx.currentTime-start)/duration)%1
      const step=Math.floor(phase*16)
      if(!reduced.matches) find('.sweep').style.transform='rotate('+phase*360+'deg)'
      if(step!==lastStep) {
        cells.forEach((b,index)=>b.classList.toggle('now',Math.floor(index/5)===step))
        lastStep=step
      }
      raf=requestAnimationFrame(indicator)
    }
    function render() {
      const samples=synthesize(pattern,+tempo.value)
      const buffer=ctx.createBuffer(1,samples.length,sampleRate)
      buffer.copyToChannel(samples,0)
      const offset=source ? ((ctx.currentTime-start)/duration)%1 : 0
      const at=ctx.currentTime
      if(source) source.stop(at)
      source=ctx.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.connect(ctx.destination)
      duration=buffer.duration
      start=at-offset*duration
      source.start(at,offset*duration)
    }
    function change() {
      cells.forEach((b,k)=>b.setAttribute('aria-pressed',String(!!(pattern[k%5] & (1<<Math.floor(k/5))))))
      find('.export-wav').disabled=!pattern.some(Boolean)
      if(source) {
        clearTimeout(refresh)
        refresh=setTimeout(render,45)
      }
    }
    function stop() {
      clearTimeout(refresh)
      cancelAnimationFrame(raf)
      source?.stop()
      source=null
      lastStep=null
      orbit.classList.remove('listening')
      cells.forEach(b=>b.classList.remove('now'))
      play.textContent='▷ '+stopped
    }
    play.onclick=()=>{
      if(source) return stop()
      ctx??=new AudioContext()
      ctx.resume()
      render()
      play.textContent='Ⅱ Pause'
      orbit.classList.add('listening')
      indicator()
    }
    tempo.addEventListener('input',change)
    find('.clear').onclick=()=>{pattern.fill(0); change()}
    find('.restore').onclick=()=>{pattern.splice(0,5,...initialPattern); change()}
    find('.export-wav').onclick=()=>download('miwale-'+tempo.value+'bpm.wav',wav(synthesize(pattern,+tempo.value)),'audio/wav')
    document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()},{signal})
    signal.addEventListener('abort',()=>{stop();ctx?.close()})
    change()
  }

  orders(find,t) {
    const lanes=[...this.querySelectorAll('.lane')]
    const retry=find('.retry'), run=find('.run')
    let servers
    function reset(){
      servers=[new Kitchen(),new Kitchen()]
      run.disabled=false
      retry.disabled=true
      for(const row of lanes){
        row.querySelector('b').textContent='0 '+t('Bons','tickets')
        row.querySelector('small').textContent=t('Wartet auf Bestellung','Waiting for order')
        row.querySelector('.stubs').replaceChildren()
        row.classList.remove('failed','received')
      }
    }
    function send(lost) {
      run.disabled=true
      retry.disabled=false
      lanes.forEach((lane,i)=>{
        const server=servers[i]
        const result=server.send('042',i===1,lost)
        const count=server.tickets
        lane.querySelector('b').textContent=count+' '+(count===1?t('Bon','ticket'):t('Bons','tickets'))
        lane.classList.toggle('failed',lost)
        lane.classList.toggle('received',!lost)
        const stub=lane.querySelector('.stubs')
        if(!result.duplicate) {
          const item=document.createElement('span')
          item.textContent='#'+String(result.ticket).padStart(2,'0')+' · 1× Espresso'
          if(stub.children.length===3) stub.firstElementChild.remove()
          stub.append(item)
        }
        lane.querySelector('small').textContent=lost?t('Bon erstellt · Bestätigung verloren','Printed · reply lost'):
          result.duplicate?t('Bon #01 bestätigt · kein zweiter Druck','Ticket #01 confirmed · no reprint'):t('Noch ein Bon für dieselbe Bestellung','Another ticket for the same order')
        if(!reduced.matches) {
          lane.querySelector('i').animate([{left:'0%'},{left:'100%',offset:.52},{left:lost?'48%':'0%',opacity:lost?0:1}],{duration:950,easing:'ease-in-out'})
        }
      })
    }
    run.onclick=()=>send(true)
    retry.onclick=()=>send(false)
    find('.clear-orders').onclick=reset
    reset()
  }
}
customElements.define('miwale-lab',StudioLab)

// DC parses its source template in the live document before React takes
// ownership. Only attach the instrument to a rendered, empty host.
function mountLab() {
  const host=document.querySelector('.studio-host[data-dc-tpl]')
  if (!host) return
  const lab=host.querySelector('miwale-lab') || document.createElement('miwale-lab')
  if(lab.lang!==host.lang) lab.lang=host.lang
  if(!lab.isConnected) host.append(lab)
}
new MutationObserver(mountLab).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['lang']})
mountLab()
