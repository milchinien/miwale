import { swim } from './tide.js'

// Each point is measured in percent of the uncropped screenshot.
const scenes={
  dropfall:[
    [1,55,33,'Der Treffer','The hit','Ein direkter Treffer am Stift gibt Splitter und heilt die Kugel. So belohne ich eine lange Bahn.','A direct peg hit earns shards and restores health. That rewards longer paths.'],
    [1,6,89,'Die Zeit','The clock','Die Lebensleiste zählt Sekunden. Je länger die Runde dauert, desto schneller läuft sie ab.','Health is measured in seconds. The longer the run, the faster it drains.'],
    [3,50,53,'Das Upgrade','The upgrade','Am Ende zahle ich Geld für den Fähigkeitenbaum aus. Die Funken der Runde verfallen.','The payout goes into the skill tree. Sparks disappear at the end of the run.']
  ],
  wavebreaker:[
    [3,49,39,'Die Basis','The base','Ich speichere den Aufbau getrennt von der Darstellung. So kann ich einen Kampf auch ohne Grafik berechnen.','The simulation is separate from the display. I can run a battle without drawing it.'],
    [2,69,29,'Der Kampf','The battle','Zeit und Zufall haben jeweils eine Quelle. Mit denselben Startwerten kann ich die Welle wiederholen.','Time and randomness each have a single source. The same starting conditions let me replay a wave.'],
    [2,18,6,'Die Kosten','The cost','Ich prüfe nach einem Kauf den Restbetrag. Eine falsche Kostenformel fällt so auch ohne Blick auf die Anzeige auf.','Checking the balance after a purchase catches pricing errors without reading the display.']
  ],
  chromatic:[
    [2,33,35,'Die Karte','The map','Jeder Ort ist ein Knoten. Die Verbindungen bestimmen, wohin du als Nächstes ziehen kannst.','Each destination is a node. Its connections determine where you can go next.'],
    [3,50,40,'Die Auswahl','The choice','Die Karten sind Teil der HTML-Oberfläche. Ein Klick gibt die Auswahl an die Kampflogik weiter.','The cards are part of the HTML interface. A click passes your choice to the battle logic.'],
    [4,49,36,'Die Schlacht','The battle','Die vielen kleinen Figuren zeichne ich gemeinsam auf einem Canvas. Die Bedienelemente bleiben im HTML.','I draw the units together on a canvas. The controls stay in HTML.']
  ]
}
function annotate(host){
  const id=host.dataset.case
  const de=host.lang==='de'
  const steps=scenes[id]
  if(!steps)return
  host.innerHTML='<div class="case-frame"><img><span class="case-pin" aria-hidden="true"></span></div><div class="case-steps"></div>'
  const frame=host.querySelector('.case-frame')
  const pic=frame.querySelector('img')
  const list=host.querySelector('.case-steps')
  const buttons=steps.map(([shot,x,y,title,en,body,english],i)=>{
    const button=document.createElement('button')
    button.innerHTML='<small>0'+(i+1)+'</small><strong>'+(de?title:en)+'</strong><span>'+(de?body:english)+'</span>'
    button.onclick=()=>{
      for(const item of buttons)item.setAttribute('aria-pressed',String(item===button))
      pic.src='/assets/games/shop/'+id+'-'+shot+'.webp'
      pic.alt=id+' · '+(de?title:en)
      frame.style.setProperty('--pin-x',x+'%')
      frame.style.setProperty('--pin-y',y+'%')
      frame.classList.toggle('from-right',x<45)
      frame.classList.toggle('from-below',y<30)
    }
    list.append(button)
    return button
  })
  buttons[0].click()
}
const mounted=new WeakMap()
function sync(){
  for(const host of document.querySelectorAll('.case-host')){
    const key=host.lang+host.dataset.case
    if(mounted.get(host)===key)continue
    mounted.set(host,key)
    annotate(host)
  }
}
new MutationObserver(sync).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['lang','data-case']})
sync()

document.addEventListener('click',event=>{
  const topic=event.target.closest('.topics button')
  if(topic){
    const active=topic.getAttribute('aria-pressed')!=='true'
    for(const button of topic.parentNode.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(active && button===topic))
    }
    const mail=topic.closest('.words').querySelector('a[href^="mailto:"]')
    mail.href=mail.href.split('?')[0]+(active?'?subject='+encodeURIComponent(topic.textContent):'')
  }
  const toggle=event.target.closest('.whale-toggle')
  if(!toggle)return
  const stage=toggle.closest('.whale-story')
  const revealed=stage.classList.toggle('revealed')
  const de=document.documentElement.lang==='de'
  toggle.setAttribute('aria-pressed',String(revealed))
  toggle.textContent=revealed?(de?'Logo zeigen':'Show logo'):(de?'„mi“ abdecken':'Hide “mi”')
  const canvas=stage.querySelector('canvas')
  canvas.hidden=!revealed
  stage.querySelector('img').hidden=revealed
  if(revealed){
    const ctx=canvas.getContext('2d')
    ctx.resetTransform()
    ctx.clearRect(0,0,744,496)
    ctx.translate(372,248)
    swim(ctx,3.8,0)
  }
})
