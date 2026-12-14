import './stories.js'
import { reduced } from './effects.js'
import './sky.js'
import './passage.js'
import './lab.js'
import './explore.js'
import './tour.js'
import { tide } from './tide.js'
import { starfield } from './pixelfx.js'

const find = selector => document.querySelector(selector)

// The portfolio swaps tabs in place. Only paint while the sky is on screen.
let sky, timer, draw, audio, stopTide
const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target !== sky) continue
    clearInterval(timer)
    if (entry.isIntersecting && !reduced.matches) {
      draw ??= starfield(sky.getContext('2d'))
      timer = setInterval(() => {
        if (!reduced.matches && !document.hidden && !find('.cinema[open]')) draw(1 / 36)
      }, 1000 / 24)
    }
  }
})
function syncSky() {
  const next = find('.meteor')
  if (next === sky) return
  visibility.disconnect()
  clearInterval(timer)
  draw = null
  stopTide?.()
  sky = next
  stopTide = sky ? tide(find(".landscape"), reduced) : null
  if (sky) visibility.observe(sky)
  else stopMusic()
}
new MutationObserver(syncSky).observe(document.body, { childList: true, subtree: true })
syncSky()
reduced.addEventListener('change', () => {
  if (!sky) return
  clearInterval(timer)
  sky.getContext('2d').clearRect(0, 0, 320, 180)
  visibility.unobserve(sky)
  visibility.observe(sky)
})

// Original four-bar chiptune. Schedule on the audio clock to avoid timer jitter.
function stopMusic() {
  if (!audio) return
  clearInterval(audio.timer)
  audio.ctx.close()
  audio = null
}
function music(button) {
  if (audio) stopMusic()
  else {
    const ctx = new AudioContext()
    const chords = [[50,57,62,66,69],[45,52,61,64,69],[47,54,62,66,71],[43,50,59,62,69]]
    let step = 0, time = ctx.currentTime
    function schedule() {
      while (time < ctx.currentTime + 0.6) {
        const notes = chords[Math.floor(step / 8) % 4]
        const i = [0,2,3,1,4,3,2,1][step % 8]
        const tone = ctx.createOscillator(), gain = ctx.createGain()
        tone.type = i ? 'triangle' : 'sine'
        tone.frequency.value = 440 * 2 ** ((notes[i] - 69) / 12)
        gain.gain.setValueAtTime(0, time)
        gain.gain.linearRampToValueAtTime(i ? .055 : .09, time + .035)
        gain.gain.exponentialRampToValueAtTime(.0001, time + (i ? 1.25 : 2.4))
        tone.connect(gain).connect(ctx.destination)
        tone.start(time)
        tone.stop(time + 2.5)
        step++
        time += .31
      }
    }
    schedule()
    audio = {ctx, timer: setInterval(schedule, 250)}
  }
  button.setAttribute('aria-pressed', String(!!audio))
  button.querySelector('b').textContent = audio ? 'On' : 'Off'
}

function closeMenu() {
  find('.menu')?.setAttribute('aria-expanded','false')
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && find('.menu[aria-expanded=true]')) {
    closeMenu()
    find('.menu').focus()
  }
})
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (button?.matches('.menu')) {
    button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'))
    if (button.getAttribute('aria-expanded') === 'true') find('.links button').focus()
    return
  }
  closeMenu()
  if (button?.matches('.audio')) music(button)
  if (button?.matches('.reel')) showreel()

})

// Video Shotcraft shot cards, translated to a seekable 30 fps Canvas timeline.
// Each 5s chapter runs title-demote-to-label, crash-zoom-punch and a circular cut.
const chapters = [
  ['Dropfall', 'dropfall-main', 'dropfall-1', '#7fe0ee'],
  ['Wavebreaker', 'wavebreaker-main', 'wavebreaker-1', '#8cc6ff'],
  ['Chromatic', 'chromatic-kampf-1', 'chromatic-akt-1', '#ffb193']
]
const ease = n => {
  const v = Math.max(0, Math.min(1, n))
  return v * v * (3 - 2 * v)
}
function render(ctx, shots, frame) {
  const chapter = Math.min(2, Math.floor(frame / 150))
  const f = frame - chapter * 150
  const [name,,,accent] = chapters[chapter]
  const [first, second] = shots[chapter]
  const still = reduced.matches
  const settle = still ? 1 : ease((f - 19) / 21)
  const punch = still ? 0 : .28 * ease((f - 64) / 6) - .055 * ease((f - 70) / 5)
  function picture(image, scale) {
    const ratio = Math.min(1280 / image.width, 620 / image.height) * scale
    const w = image.width * ratio, h = image.height * ratio
    ctx.fillStyle = '#050e24'
    ctx.fillRect(0,0,1280,720)
    ctx.drawImage(image, (1280-w)/2, 410-h/2, w, h)
  }
  picture(first, 1 + punch)
  if (!still && f >= 41 && f < 78) {
    // The four corners frame the focal point just before the six-frame push.
    ctx.save()
    ctx.globalAlpha = ease((f-41)/10) * (1-ease((f-66)/12))
    ctx.translate(640, 410)
    ctx.strokeStyle = accent
    ctx.lineWidth = 5
    const radius = 254 - 93 * ease((f-41)/21) + punch * 250
    for (let i=0; i<4; i++) {
      ctx.rotate(Math.PI/2)
      ctx.beginPath()
      ctx.moveTo(radius-38, radius)
      ctx.lineTo(radius, radius)
      ctx.lineTo(radius, radius-38)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (f >= 88) {
    ctx.save()
    if (!still) {
      ctx.beginPath()
      ctx.arc(640, 410, 790 * ease((f - 88) / 21), 0, Math.PI * 2)
      ctx.clip()
    }
    picture(second, still ? 1 : 1 + .05 * ease((f - 88) / 62))
    ctx.restore()
  }
  ctx.fillStyle = 'rgba(5,14,36,' + (.88 * (1-settle)) + ')'
  ctx.fillRect(0,0,1280,720)
  ctx.fillStyle = '#050e24'
  ctx.fillRect(0,0,1280,98)
  ctx.fillStyle = accent
  ctx.font = '700 ' + (148 - 94 * settle) + 'px Quicksand'
  const start = (1280-ctx.measureText(name).width)/2
  ctx.fillText(name, start*(1-settle)+40*settle, 405-334*settle)
  ctx.font = '24px "JetBrains Mono"'
  ctx.fillText('0' + (chapter+1) + ' / 03', 1120, 60)
  if (chapter === 2 && f >= 120) {
    ctx.save()
    ctx.globalAlpha = still ? 1 : ease((f - 120) / 12)
    ctx.fillStyle = '#050e24'
    ctx.fillRect(0,0,1280,720)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff9e9'
    ctx.font = '700 118px Quicksand'
    ctx.fillText('Michel Waggoner', 640, 358)
    ctx.fillStyle = '#7fe0ee'
    ctx.font = '36px "JetBrains Mono"'
    ctx.fillText('miwale.com', 640, 440)
    ctx.restore()
  } else if (!still) {
    ctx.fillStyle = 'rgba(5,14,36,' + ease((f - 142)/8) + ')'
    ctx.fillRect(0,0,1280,720)
  }
}

async function showreel() {
  const de = document.documentElement.lang === 'de'
  const dialog = document.createElement('dialog')
  dialog.className = 'cinema'
  dialog.setAttribute('aria-label','Showreel')
  dialog.innerHTML = `<canvas width="1280" height="720" aria-label="Dropfall, Wavebreaker, Chromatic"></canvas>
    <div><button disabled>â€¦</button><input type="range" min="0" max="449" value="0" aria-label="${de?'Position':'Seek'}">
    <button aria-label="${de?'SchlieÃŸen':'Close'}">âœ•</button></div>`
  document.body.append(dialog)
  const [toggle, close] = dialog.querySelectorAll('button')
  const seek = dialog.querySelector('input')
  const ctx = dialog.querySelector('canvas').getContext('2d')
  let raf, start, frame = 0, running = false
  close.onclick = () => dialog.close()
  dialog.onclose = () => { cancelAnimationFrame(raf); dialog.remove() }
  dialog.showModal()
  let shots
  try {
    shots = await Promise.all(chapters.map(([,a,b]) => Promise.all([a,b].map(async src => {
      const img = new Image()
      img.src = '/assets/games/' + src + '.webp'
      await img.decode()
      return img
    }))))
  } catch {
    toggle.textContent = de ? 'Bilder nicht verfÃ¼gbar' : 'Images unavailable'
    return
  }
  if (!dialog.open) return
  function paint(value) {
    frame = value
    seek.value = frame
    render(ctx, shots, frame)
  }
  function tick(now) {
    const next = Math.min(449, Math.max(0,Math.floor((now-start)*.03)))
    if (next !== frame) paint(next)
    if (frame === 449) play(false)
    else raf = requestAnimationFrame(tick)
  }
  function play(on) {
    cancelAnimationFrame(raf)
    running = on
    toggle.textContent = on ? 'Pause' : frame === 449 ? 'Replay' : 'Play'
    if (!on) return
    if (frame === 449) paint(0)
    start = performance.now() - frame / .03
    raf = requestAnimationFrame(tick)
  }
  toggle.disabled = false
  toggle.onclick = () => play(!running)
  seek.oninput = () => { paint(+seek.value); play(running && frame < 449) }
  paint(0)
  play(true)
}
