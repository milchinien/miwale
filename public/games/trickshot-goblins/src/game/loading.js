// Ladebild: das Portal aus dem Lager, Balken mit echtem Fortschritt und ein Tipp. Nur transform und opacity bewegen sich, deshalb läuft es auch flüssig, während die Welt gebaut wird.
import { loaded, ready } from '../core/audio.js'; import { label } from './settings.js';
const $ = id => document.getElementById(id), nap = ms => new Promise(r => setTimeout(r, ms));
const TIPS = [
  () => 'Spin 360 while reloading to finish the reload at once.', () => 'Look away right after a kill. Your next hit gets a bonus.', () => 'Six wall jumps in a row, then you have to touch the ground.',
  () => 'Jump out of a slide to get a slide jump.', () => 'Falling onto a goblin pays. A hit after a drop of 2.5 meters is a Dive Bomb.', () => 'A sniper hit without the scope counts as a No Scope.',
  () => `Missed how you did it? ${label('replay')} shows your last hit again.`, () => 'Four trick bonuses in one hit make it Stylish. Six make it Insanity.', () => 'Totems and chests only work while the fight is on.', () => 'Hit an enemy from behind for a Backstab, even past a shield.',
];
let tip = Math.floor(Math.random() * TIPS.length);
// Balken läuft in ms zum Ziel k
const bar = (k, ms) => { const b = $('loadBar'); b.style.transitionDuration = `${ms}ms`; b.style.transform = `scaleX(${k})`; };
// steps: [Funktion, …] blockieren kurz, dazwischen darf der Browser zeichnen. least: so lange bleibt das Bild mindestens stehen (ms)
export async function loading({ a, b, c, dots, least = 0, steps, done }) {
  const el = $('load'), t = performance.now(); $('loadA').textContent = a; $('loadB').textContent = b; $('loadC').textContent = c; $('loadTip').textContent = TIPS[tip++ % TIPS.length]();
  $('dots').replaceChildren(...dots.map(k => { const i = document.createElement('i'); i.className = k; return i; }));
  if (el.hidden || el.classList.contains('out')) bar(0, 0); el.hidden = false; el.classList.remove('out');
  // Beim ersten Mal auf die Töne warten, aber nie ewig. Später sind sie längst da
  let wait = loaded.n < loaded.all; const first = wait ? .6 : .15; if (wait) { Promise.race([ready, nap(15000)]).then(() => { wait = false; }); while (wait) { bar(first * loaded.n / loaded.all, 120); await nap(80); } }
  bar(first, 300); await nap(Math.max(60, 400 - (performance.now() - t)));
  for (const [i, f] of steps.entries()) { bar(first + (1 - first) * (i + 1) / steps.length * .96, 260); await nap(50); f(); }
  bar(1, 140); await nap(Math.max(160, least - (performance.now() - t))); el.classList.add('out'); done();
}
