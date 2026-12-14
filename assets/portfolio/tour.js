import { reduced } from './effects.js'
// The navigation is the single source of truth for both order and language.
// No controls, timers or arrow-key listeners exist before an explicit opt-in.
let finish
document.addEventListener('click', event => {
  if (!event.target.closest('.begin')) return
  if (finish) finish()
  else startTour()
})

function startTour() {
  const links = () => [...document.querySelectorAll('.links [data-tab]')]
  const active = () => links().findIndex(button => button.getAttribute('aria-current') === 'page')
  const bar = document.createElement('nav')
  bar.className = 'route'
  bar.innerHTML = '<button class="previous">←</button><span class="counter" aria-live="polite"></span><div class="track"></div><button class="auto"></button><button class="next"></button><button class="exit">×</button>'
  document.body.append(bar)
  document.documentElement.classList.add('touring')
  const el = name => bar.querySelector('.'+name)
  const abort = new AbortController()
  const listen = (target,type,handler) => target.addEventListener(type,handler,{signal:abort.signal})
  let playing = false, timer, navigating = false
  const dots = links().map((_,i) => {
    const button = document.createElement('button')
    button.onclick = () => go(i)
    el('track').append(button)
    return button
  })
  function update() {
    const de = document.documentElement.lang === 'de'
    const list = links(), i = active()
    if (i < 0) return
    const end = i === list.length-1
    bar.setAttribute('aria-label',de ? 'Rundführung' : 'Tour')
    el('previous').setAttribute('aria-label',de ? 'Zurück' : 'Previous')
    el('previous').disabled = i === 0
    el('counter').textContent = '0'+(i+1)+' / 0'+list.length
    el('auto').textContent = playing ? 'Ⅱ Pause' : '▷ Auto'
    el('auto').setAttribute('aria-pressed',String(playing))
    el('auto').setAttribute('aria-label',playing ? 'Pause' : de ? 'Automatisch weiter' : 'Auto-play')
    el('next').textContent = end ? (de ? 'Fertig ✓' : 'Done ✓') : list[i+1].textContent+' →'
    el('exit').setAttribute('aria-label',de ? 'Rundführung beenden' : 'End tour')
    dots.forEach((dot,j) => {
      dot.title = list[j].textContent
      dot.setAttribute('aria-label', dot.title)
      dot.setAttribute('aria-current', i === j ? 'step' : 'false')
    })
  }
  function pause() {
    clearTimeout(timer)
    playing = false
    bar.classList.remove('counting')
    update()
  }
  function go(i, auto=false) {
    if (i < 0) return
    if (i >= links().length) return finish()
    pause()
    navigating = true
    links()[i].click()
    navigating = false
    playing = auto
    update()
    if (playing) timer = setTimeout(schedule,850)
  }
  function schedule() {
    if (!playing || document.hidden) return pause()
    const content = document.querySelector('.folio > [data-mw-anim]')
    if (!content) return pause()
    const bottom = (document.querySelector('.arcade') || content).getBoundingClientRect().bottom
    const more = bottom > innerHeight + 20
    if (!more && active()===links().length-1) return pause()
    const delay = more ? 8500 : 11000
    bar.style.setProperty('--wait',delay+'ms')
    bar.classList.remove('counting')
    void bar.offsetWidth
    bar.classList.add('counting')
    timer = setTimeout(() => {
      if (!more) return go(active()+1,true)
      window.scrollBy({top:Math.min(bottom-innerHeight+90,innerHeight*.68),behavior:reduced.matches?'instant':'smooth'})
      timer=setTimeout(schedule,950)
    }, delay)
  }
  const observation = new MutationObserver(update)
  observation.observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-page']})
  finish = () => {
    clearTimeout(timer)
    observation.disconnect()
    abort.abort()
    bar.remove()
    document.documentElement.classList.remove('touring')
    finish = null
    document.querySelector('.begin')?.focus({preventScroll:true})
  }
  el('exit').onclick = finish
  el('previous').onclick = () => go(active()-1)
  el('next').onclick = () => go(active()+1)
  el('auto').onclick = () => {
    if (playing) return pause()
    if (active()===links().length-1) return go(0,true)
    playing = true
    update()
    schedule()
  }
  listen(window,'keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,textarea,select') ||
      document.querySelector('dialog[open],.mw-spiel')) return
    if (e.key==='Escape') finish()
    else if (e.key==='ArrowRight') go(active()+1)
    else if (e.key==='ArrowLeft') go(active()-1)
    else if (playing) pause()
  })
  for (const event of ['wheel','touchmove','popstate','visibilitychange']) {
    listen(event==='visibilitychange'?document:window,event,()=>{ if (playing) pause() })
  }
  listen(document,'pointerdown', e => { if (!bar.contains(e.target) && playing) pause() })
  listen(document,'click', e => {
    if (!navigating && !bar.contains(e.target) && !e.target.closest('.begin') && playing) pause()
  })
  update()
  el('next').focus({preventScroll:true})
}
