import { TUNE, clamp, lerp, rand } from './util.js';
// Alle Geraeusche sind echte Aufnahmen aus assets/sound (Quellen in CREDITS.md). Mehrere Lagen und leicht wechselnde Tonhoehe machen jeden Griff anders.
const SETS = { rustle: 4, snap: 4, root: 1, dirt: 6, pop: 3, catch: 7, whoosh: 6, thud: 3, step: 8, coin: 6 }, ONE = ['whooshbig', 'throw', 'creak', 'grit', 'rocket', 'chime', 'gleam', 'suction'];
const buf = {}, last = {}; let ac, out, st, tap, ready = false, lastT = -1, stuck = 0, born = 0;
// Ausgang aufbauen. Geht auch mitten im Spiel, die geladenen Aufnahmen bleiben gueltig
function open() { const old = ac; ac = new AudioContext({ latencyHint: 'interactive' }); st = null; sfx.su = null; voices = []; lastT = -1; stuck = 0; born = performance.now(); if (old) { old.onstatechange = old.onerror = null; old.close().catch(() => {}); }
  ac.onstatechange = wake; ac.onerror = () => { stuck = 9; }; out = ac.createGain(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .16; const soft = ac.createBiquadFilter(), top = ac.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 3200; soft.gain.value = -9; top.type = 'lowpass'; top.frequency.value = 9000; top.Q.value = .5; out.connect(soft).connect(top).connect(cp).connect(ac.destination); tap = ac.createAnalyser(); tap.fftSize = 256; cp.connect(tap); setVolume(); // Hoehen zaehmen, damit nichts schrill wird
}
const wake = () => { if (ac && ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); }, probe = new Float32Array(256);
// Der Browser kann den Ton jederzeit anhalten (Geraetewechsel, Standby). Jede Sekunde pruefen, wecken und notfalls den Ausgang neu aufbauen
function watch() { if (!ready || document.hidden) { stuck = 0; return; } wake(); tap.getFloatTimeDomainData(probe); if (!probe.every(Number.isFinite)) stuck = 9; else if (ac.state !== 'running' || ac.currentTime === lastT) stuck++; else if (stuck < 9) stuck = 0; lastT = ac.currentTime; if (stuck > 2 && performance.now() - born > 5000) open(); }
export function initAudio() { if (ac) { wake(); return; } open(); setInterval(watch, 1000); for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true); document.addEventListener('visibilitychange', wake);
  let dev; navigator.mediaDevices?.addEventListener('devicechange', () => { clearTimeout(dev); dev = setTimeout(() => { if (ready) open(); }, 600); });
  const names = [...Object.entries(SETS).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => k + (i + 1))), ...ONE];
  return Promise.all(names.map(async n => { try { const r = await fetch(`assets/sound/${n}.ogg`); if (!r.ok) throw r.status; buf[n] = await ac.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('Sound fehlt:', n, e); } })).then(() => { ready = true; }); }
export function setVolume() { if (out) out.gain.value = TUNE.volume; }
export const loaded = () => Object.keys(buf).length;
// Stimmen begrenzen: beim Massenernten stapelten sich sonst ueber 1000 (Glocken klingen 5,8 s nach) und der Ton setzte aus.
// Hoechstens SAME gleiche Klaenge im selben Moment, EACH je Klang und MAX insgesamt. Neue Klaenge gewinnen, der aelteste wird kurz ausgeblendet
const MAX = 40, EACH = 8, SAME = 3; let voices = [];
function room(kind, at) { const same = voices.filter(v => v.kind === kind); if (same.filter(v => Math.abs(v.at - at) < .03).length >= SAME) return false;
  const old = same.length >= EACH ? same : voices.length >= MAX ? voices : null; if (old) { const v = old.reduce((a, b) => b.at < a.at ? b : a), t = ac.currentTime; voices.splice(voices.indexOf(v), 1); v.g.gain.setTargetAtTime(0, t, .012); v.s.stop(t + .06); } return true; }
function play(name, vol = 1, { rate = 1, vary = .07, lp = 0, hp = 0, delay = 0, pan = 0 } = {}) {
  if (ac?.state !== 'running') return; const kind = name, at = ac.currentTime + delay; if (SETS[name]) { let i; do i = 1 + Math.floor(Math.random() * SETS[name]); while (SETS[name] > 1 && i === last[name]); last[name] = i; name += i; } if (!buf[name] || !room(kind, at)) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate * rand(1 - vary, 1 + vary); g.gain.value = vol * rand(.88, 1.06); let n = s; for (const [f, t] of [[lp, 'lowpass'], [hp, 'highpass']]) if (f) { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; n = n.connect(b); } if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(g).connect(out); s.start(at); const v = { kind, at, s, g }; voices.push(v); s.onended = () => { g.disconnect(); const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); }; }
function loop(name, vol, lp) { if (!buf[name]) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.value = vol; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * s.buffer.duration); return { s, g }; }
export const sfx = {
  rustle() { play('rustle', .5, { rate: 1.12, vary: .14, pan: .15 }); },
  // Spannung beim Ziehen: knarzende Fasern und knirschende Erde, die mit dem Fortschritt lauter und hoeher werden
  pull(p, special) { if (!ac) return; const t = ac.currentTime; if (p < 0) { if (st) { for (const n of [st.a, st.b]) if (n) { n.g.gain.setTargetAtTime(0, t, .018); n.s.stop(t + .12); } st = null; } return; }
    if (!st) st = { a: loop('creak', 0, 1500), b: loop('grit', 0, 1800), n: .3 }; st.a?.g.gain.setTargetAtTime(.05 + p * .15, t, .05); st.a?.s.playbackRate.setTargetAtTime(.62 + p * .26, t, .05); st.b?.g.gain.setTargetAtTime(.10 + p * .20, t, .05); st.b?.s.playbackRate.setTargetAtTime(.75 + p * .2, t, .05);
    if (p > st.n) { play('snap', .10 + .16 * p, { rate: rand(.6, .9), lp: 3200 }); st.n = p + rand(.12, special ? .2 : .34); } },
  pop(size = 1, big = 1) { const r = 1 / clamp(size, .8, 1.3); play('pop', .62, { rate: r * rand(.85, 1.1) }); play('root', .5, { rate: r }); play('snap', .26, { rate: .72 * r, lp: 4500 }); play('dirt', .5 * Math.min(1.5, big), { rate: 1.12, delay: .012 }); play('rustle', .3, { rate: 1.3, delay: .03 }); if (big > 1.4) { play('thud', .7, { rate: .8 }); play('dirt', .6, { rate: .8, delay: .07 }); play('dirt', .4, { rate: 1.1, delay: .2 }); } play('whoosh', .22, { rate: 1.15, delay: .05 }); },
  land(hard = 1, right = false) { const pan = right ? .2 : -.2; play('catch', .55 * Math.min(1.5, hard), { rate: hard > 2 ? .8 : 1, pan }); play('rustle', .26, { rate: 1.4, delay: .015, pan }); if (hard > 2) play('thud', .6, { rate: 1.1 }); },
  toss(e = .3) { play('whoosh', lerp(.28, .55, e), { rate: lerp(1.15, .85, e) }); if (e > .45) { play('throw', .5 * e, { rate: 1 }); play('whooshbig', .35 * e, { rate: 1.25 }); } play('rustle', .18, { rate: 1.35 }); },
  spin(v = 1) { play('whoosh', .05 + .11 * v, { rate: 1.1, vary: .1, pan: .15, lp: 4000 }); },
  handle(v = 1) { play('catch', .20 * v, { rate: .92, vary: .1, pan: .15, lp: 5000 }); play('rustle', .09 * v, { rate: 1.2, pan: .15 }); },
  stab() { play('snap', .16, { rate: .62, lp: 2200, pan: .1 }); play('pop', .22, { rate: .62, lp: 2500, pan: .1 }); play('dirt', .14, { rate: 1.3, lp: 2500, delay: .02 }); },
  unplug() { play('pop', .26, { rate: .8, lp: 3500, pan: .15 }); },
  wipe() { play('rustle', .16, { rate: .7, lp: 2600 }); play('dirt', .14, { rate: .8, lp: 2200, delay: .12 }); },
  // Beide Haende schieben Gras und Erde zur Seite
  brush() { for (const [d, pan] of [[0, .25], [.05, -.25]]) { play('rustle', .42, { rate: .72, pan, delay: d }); play('dirt', .5, { rate: .8, pan, delay: d + .04 }); play('whoosh', .20, { rate: .62, lp: 2200, pan, delay: d + .12 }); play('dirt', .34, { rate: 1.05, pan, delay: d + .30 }); } },
  // Loch: weicher Luftzug, der beim Werfen anschwillt, dann ein dumpfer Schluck aus der Tiefe
  suction(k, dist) { if (!ac || !buf.suction) return; const t = ac.currentTime, far = clamp(1 - dist / 13); if (!far) { if (this.su) { this.su.g.gain.setTargetAtTime(0, t, .1); this.su.s.stop(t + .6); this.su = null; } return; } if (!this.su) this.su = loop('suction', 0, 620); this.su.g.gain.setTargetAtTime((.008 + .11 * k * k) * far * far, t, .09); this.su.s.playbackRate.setTargetAtTime(.62 + .34 * k, t, .12); },
  gulp(v = 1) { if (v <= 0) return; play('whooshbig', .34 * v, { rate: .62, vary: .08, lp: 1100 }); play('thud', .30 * v, { rate: .55, lp: 380, delay: .95 }); },
  tube(v = 1) { if (v > 0) play('coin', .10 * v, { rate: .8, vary: .15, lp: 1500, pan: -.15 }); },
  coin(v = 1) { play('coin', .30 * v, { rate: .92, vary: .12, lp: 7000, pan: .15 }); },
  collect() { const t = ac?.currentTime || 0; if (t - (this.ct || 0) < .035) return; this.ct = t; play('coin', .13, { rate: 1.18, vary: .08, lp: 6500 }); },
  // Abrechnung: jeder Aufschlag klingt etwas hoeher, am Ende je nach Stufe immer voller
  tally(i, f = 1) { const rate = Math.min(1.5, .8 + .06 * i); play('coin', .15, { rate, vary: .02, lp: 6000, pan: .3 }); play('pop', .12 + Math.min(.16, .03 * f), { rate, vary: .02, lp: 3600, pan: .3 }); if (f >= 3) play('gleam', .07, { rate: 1.1, vary: .03, lp: 3000, pan: .3 }); },
  sale(l) { play('coin', .26, { rate: .9 }); play('pop', .3, { rate: 1 - .06 * l }); for (let i = 0; i < l; i++) play('coin', .16, { rate: .95 + .05 * i, delay: .05 + i * .055 }); if (l > 1) play('gleam', .05 + .02 * l, { rate: 1.1 - .05 * l, vary: .02, lp: 3000 }); if (l > 2) play('chime', .04 + .02 * l, { rate: 1.1 - .05 * l, vary: .02, lp: 3300, delay: .06 });
    if (l > 3) { play('whooshbig', .07 * l, { rate: .7, lp: 1500 }); play('thud', .1 * l, { rate: .55, lp: 700 }); } if (l > 4) for (let i = 0; i < 4; i++) play('chime', .09, { rate: [.75, .84, .94, 1.12][i], vary: .01, lp: 3200, delay: .12 + i * .11 }); },
  puff(v = 1) { play('whoosh', .16 * v, { rate: .7, lp: 1800 }); },
  thud(v, far = 0) { const k = clamp(v / 9, .08, 1) / (1 + far * .06), lp = clamp(9000 / (1 + far * .12), 700, 9000); play('thud', .75 * k, { rate: 1.12, lp }); play('dirt', .5 * k, { rate: 1.25, lp }); },
  pat() { play('step', .5, { rate: 1.6 }); play('catch', .14, { rate: 1.5 }); },
  full() { play('rustle', .35, { rate: 1.2, pan: -.2 }); play('catch', .22, { rate: .8, pan: -.2 }); },
  step() { play('step', .30, { rate: .95, vary: .12, pan: (this.f = -(this.f || .12)) }); play('dirt', .045, { rate: 1.5, vary: .2 }); },
  jump() { play('rustle', .12, { rate: 1.5 }); play('step', .3, { rate: 1.1 }); },
  rocket() { play('rocket', .13, { rate: .72, lp: 1600 }); play('whooshbig', .34, { rate: .85 }); },
  // Klang je Seltenheit, von einem leisen Schimmer bis zum vollen Glockenspiel
  tier(n) { if (n) play('gleam', [0, .07, .11, .15][n], { rate: [1, 1.1, .95, .8][n], vary: .02, lp: 3000 }); if (n > 1) play('chime', n > 2 ? .11 : .06, { rate: n > 2 ? .8 : .95, vary: .02, lp: 3200, delay: .05 }); if (n > 2) play('whooshbig', .22, { rate: .6, lp: 1200 }); },
  // Eigenschaften der Karotte, alle weich und tief gehalten
  mod(L) { const h = k => L.includes(k); if (h('gold')) play('gleam', .08, { rate: .78, vary: .03, lp: 2600 }); if (h('diamond')) { play('gleam', .11, { rate: 1.12, vary: .03, lp: 3400 }); play('chime', .07, { rate: 1.05, vary: .02, lp: 3200, delay: .06 }); } if (h('shiny')) play('gleam', .05, { rate: 1.3, vary: .04, lp: 3200, delay: .04 });
    if (h('rainbow')) for (let i = 0; i < 4; i++) play('chime', .09, { rate: [.75, .84, .94, 1.12][i], vary: .01, lp: 3200, delay: i * .13 }); if (h('frozen')) for (let i = 0; i < 3; i++) play(i ? 'coin' : 'snap', i ? .10 : .24, { rate: i ? .55 + .15 * i : .8, lp: 3400, delay: i * .05 }); if (h('honey')) { play('root', .35, { rate: .55, lp: 1200 }); play('pop', .22, { rate: .5, lp: 1400, delay: .08 }); }
    if (h('magma')) { play('rocket', .06, { rate: .55, lp: 900 }); play('thud', .25, { rate: .5, lp: 600 }); } if (h('ghost')) { play('whooshbig', .2, { rate: .5, lp: 900 }); play('gleam', .05, { rate: .6, lp: 1800, delay: .1 }); } },
  boost(v) { play('gleam', .06 + .05 * Math.min(1, v), { rate: .9, vary: .03, lp: 2600 }); play('chime', .05 + .04 * Math.min(1, v), { rate: v > .4 ? .75 : 1, vary: .02, lp: 2800, delay: .10 }); },
  // Level und Skill Tree: groessere Knoten klingen tiefer und voller
  level() { play('chime', .16, { rate: .95, vary: .01, lp: 3400 }); play('gleam', .14, { rate: 1, vary: .02, lp: 3000, delay: .08 }); play('whooshbig', .16, { rate: .9, lp: 1600 }); },
  skill(size) { play('pop', .4, { rate: 1.05 - size * .14 }); play('gleam', .09 + size * .03, { rate: 1.15 - size * .1, vary: .02, lp: 3000, delay: .04 }); if (size > 1) { play('chime', .08 + size * .02, { rate: 1.15 - size * .12, vary: .01, lp: 3200, delay: .1 }); play('thud', .3, { rate: .6, lp: 700 }); } },
  beep(v) { play('gleam', .05 + .05 * v, { rate: .6 + .8 * v, vary: .01, lp: 3400 }); },
  deny() { play('catch', .2, { rate: .7, lp: 2200 }); },
  hot() { play('grit', .16, { rate: 1.5, lp: 4200 }); play('rustle', .2, { rate: .8, lp: 2600 }); },
  thunder(v = 1) { play('thud', .55 * v, { rate: .42, lp: 700 }); play('whooshbig', .35 * v, { rate: .45, lp: 600, delay: .04 }); play('snap', .16 * v, { rate: .5, lp: 2600 }); play('thud', .3 * v, { rate: .33, lp: 400, delay: .28 }); },
  gold() { play('chime', .13, { rate: .84, vary: .02, lp: 3500 }); play('gleam', .16, { rate: .85, vary: .02, lp: 3000 }); },
};
