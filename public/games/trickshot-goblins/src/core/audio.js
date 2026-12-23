// Spielt echte Aufnahmen aus assets/sounds. Schnitt und Mischung: tools/sounds.py, Quellen: assets/sounds/CREDITS.md
import { SOUNDS } from './sounds.js'; import { VOICES, Announcer } from './voice.js';
const DIR = new URL('../../assets/sounds/', import.meta.url), R = (a, b) => a + Math.random() * (b - a);
let ac, master, lp, vol = .6;
const bufs = {}, last = {}, live = {}, spoken = {}, announcer = new Announcer(); let talking = null;

// Lädt und entpackt alles sofort beim Öffnen der Seite, damit beim ersten Klick schon jeder Ton da ist
export const loaded = { n: 0, all: 0 };
export const ready = typeof OfflineAudioContext === 'undefined' ? Promise.resolve([]) : (() => {
  const dec = new OfflineAudioContext(2, 1, 48000), jobs = [];
  for (const [name, gains] of Object.entries(SOUNDS)) gains.forEach((gain, i) => jobs.push([name, i, gain])); const missing = []; loaded.all = jobs.length;
  const work = async () => { for (let j; j = jobs.shift();) { const [name, i, gain] = j; try { const r = await fetch(new URL(`${name}_${i}.ogg`, DIR)); if (!r.ok) throw r.status; (bufs[name] ||= []).push({ buf: await dec.decodeAudioData(await r.arrayBuffer()), gain }); } catch (e) { missing.push(`${name}_${i}: ${e}`); } loaded.n++; } };
  for (const [name, n] of Object.entries(VOICES)) for (let i = 0; i < n; i++) fetch(new URL(`../voice/${name}_${i}.ogg`, DIR)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => dec.decodeAudioData(b)).then(b => { spoken[`${name}_${i}`] = b; }).catch(e => console.warn('Spruch fehlt:', name, i, e));
  return Promise.all(Array.from({ length: 12 }, work)).then(() => { if (missing.length) console.warn('Töne fehlen:', missing.join(', ')); return missing; });
})();

export function initAudio() {
  if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.knee.value = 8; comp.attack.value = .002; comp.release.value = .14;
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; master = ac.createGain(); master.gain.value = vol; lp.connect(comp); comp.connect(master); master.connect(ac.destination);
}
export function setVolume(v) { vol = v; if (master) master.gain.value = v; }

// Mischpult: eigene Lautstärke je Gruppe. Was nirgends passt, gehört zu Treffern und Gegnern.
const mix = { gun: 1, foe: 1, move: 1, ui: 1, voice: 1 }, GROUPS = [['ui', /^(ui|jingle|note|totem|shimmer|take|coin|deny|box|boom|bosswin|noscope)/], ['move', /^(step|land|jump|skid|wallrun|walljump|pad|fling|hook)$/], ['gun', /^(shot|mag|slap|slide|bolt|click|whoosh|spin|cyl|eject|round|shell|break|cover|belt|ping|cases|hulls|empty|catch|glint|focus|knife)/]], groups = {};
export const groupOf = name => groups[name] ||= (GROUPS.find(g => g[1].test(name)) || ['foe'])[0];
export function setMix(m) { Object.assign(mix, m); }
// v = Lautstärke, rate = Tonhöhe, at = Verzögerung in Sekunden, jit = zufällige Abweichung der Tonhöhe, max = so viele davon gleichzeitig
function play(name, { v = 1, rate = 1, at = 0, jit = .03, max = 4, group } = {}) {
  v *= mix[group || groupOf(name)]; const set = bufs[name]; if (!ac || !set?.length || v <= 0) return;
  let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === last[name]) i = (i + 1) % set.length; last[name] = i;
  const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(), on = live[name] ||= []; s.buffer = set[i].buf; s.playbackRate.value = rate * R(1 - jit, 1 + jit); g.gain.value = set[i].gain * v;
  s.connect(g); g.connect(lp); s.start(t); on.push({ s, g }); s.onended = () => { const k = on.findIndex(o => o.s === s); if (k >= 0) on.splice(k, 1); };
  if (on.length > max) { const o = on.shift(), n = ac.currentTime; o.g.gain.setValueAtTime(o.g.gain.value, n); o.g.gain.linearRampToValueAtTime(0, n + .05); o.s.stop(n + .06); }
}
// Ein Ton auf Harfe oder Glockenspiel, m = MIDI-Tonhöhe
const note = (m, at = 0, v = 1) => { const [n, base] = m < 80 ? ['note_harp', 76] : m < 91 ? ['note_glock', 84] : ['note_glock_hi', 96]; play(n, { v, at, rate: 2 ** ((m - base) / 12), jit: 0, max: 10 }); };
const PENTA = [0, 2, 4, 7, 9], scale = n => 12 * Math.floor(n / 5) + PENTA[n % 5];
const open = () => { if (!ac) return; lp.frequency.cancelScheduledValues(ac.currentTime); lp.frequency.setValueAtTime(20000, ac.currentTime); };

// Jede Waffe hat ihren eigenen Schuss. Handgriffe klingen je nach Bauart anders, sonst gilt der allgemeine Ton.
const BUILD = { MP5: ['long'], AK47: ['long'], M249: ['long'], Garand: ['long'], 'Model 70': ['bolt', 'long'], AWM: ['bolt', 'long'] }, key = id => String(id).replace(/\W/g, '');
const pick = (name, kinds) => { for (const k of kinds) if (SOUNDS[`${name}_${k}`]) return `${name}_${k}`; return name; };
const part = name => id => play(pick(name, [key(id), ...(BUILD[id] || [])]), { max: 3 });
const PARTS = Object.fromEntries('magout magin click slap slideback slide boltup boltback boltfwd boltdown whoosh spin cylopen cylclose eject round shell breakopen breakclose cover coverclose belt'.split(' ').map(n => [n, part(n)]));
// Gegner haben Stimmen nach ihrer Art
const voice = (name, kind) => { const n = `${name}_${kind}`; return SOUNDS[n] ? n : `${name}_kobold`; };

// Ansager: eigener Weg am Dumpf-Filter vorbei, damit er auch bei Zeitlupe und Mega-Treffer verständlich bleibt. Nie zwei Sprüche übereinander.
export function say(name, { at = .15, sure = false } = {}) {
  if (!ac || mix.voice <= 0) return; const p = announcer.pick(name, ac.currentTime, sure), buf = p && spoken[`${p.name}_${p.i}`]; if (!buf) return;
  if (talking) talking.stop(); const s = talking = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = mix.voice; s.connect(g); g.connect(master); s.onended = () => { if (talking === s) talking = null; }; s.start(ac.currentTime + at);
}

export const sfx = {
  ...PARTS,
  ui() { play('click', { v: .7, group: 'ui', jit: .05 }); },
  cases(id) { play(id === 'Double' ? 'hulls' : 'cases'); }, catch() { play('catch'); }, glint() { play('glint'); }, ping() { play('ping', { jit: .01 }); }, empty() { play('empty'); },
  // Kiste: Aufprall, Rütteln je Stufe (Tonhöhe steigt), Aufspringen, Jingle
  boxdrop() { play('boxdrop'); }, boxshake(k = 0, i = 0) { play('boxshake', { rate: 1 + k * .05 }); if (k) note(67 + k * 3 + i * 2, 0, .35 + k * .1); }, boxstep(k = 1) { note(72 + k * 4); note(79 + k * 4, .06); play('shimmer', { v: .4 + k * .15 }); }, boxhush() { play('boxhush'); },
  boxopen(k = 0) { play('boxopen'); if (k > 2) play('boom'); }, jingle(k = 0) { open(); play(`jingle${Math.min(k, 4)}`, { jit: 0 }); }, take() { play('take', { jit: 0 }); },
  chest(r = 0) { play('boxopen'); [72, 76, 79, 84, 88].slice(0, 3 + r).forEach((m, i) => note(m, .1 + i * .07)); },
  // Boss: 1 = voller Schrei, darunter ein Knurren
  roar(v = 1) { v < 1 ? play('growl', { v: .5 + v * .6 }) : play('roar', { jit: .02 }); }, leap() { play('leap'); }, slam() { play('slam'); }, bosswin() { open(); play('bosswin', { jit: 0 }); },
  // Treffer
  shot(id) { play(SOUNDS[`shot_${key(id)}`] ? `shot_${key(id)}` : 'shot_G17', { jit: .02, max: 5 }); }, wall() { play('wall'); },
  hit(v = 1, streak = 0, kind) { play(pick('hit', [kind]), { v, rate: 1 + Math.min(streak, 12) * .012 }); }, head(v = 1, streak = 0) { play('head', { v, rate: 1 + Math.min(streak, 10) * .03, jit: .01 }); }, crit(v = 1) { play('crit', { v }); },
  mega(v = 1) { play('mega', { v, jit: 0 }); if (!ac) return; const t = ac.currentTime; lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(20000, t + .1); lp.frequency.exponentialRampToValueAtTime(900, t + .16); lp.frequency.exponentialRampToValueAtTime(20000, t + .65); },
  kill(n = 0, kind) { play(voice('kill', kind), { jit: .07 }); if (n > 1) note(72 + scale(Math.min(n - 2, 9)), .05, .7); }, die() { play('die'); }, spawn(kind) { play(voice('spawn', kind), { jit: .08 }); }, hurt() { play('hurt', { max: 2 }); },
  splat() { play('splat'); }, bonk() { play('bonk'); }, fart() { play('fart', { jit: .1 }); },
  // Spezialtreffer: je seltener, desto mehr Töne
  trick(r = 0, n = 1) { [79, 83, 86, 91, 95].slice(0, r + 1).forEach((m, i) => note(m + Math.min(n, 8), .04 + i * .045, .5 + r * .12)); if (r > 3) play('shimmer', { at: .1 }); }, noscope() { play('noscope', { jit: 0 }); },
  coin(n = 0) { play('coin', { jit: .05 }); note(84 + scale(Math.min(n, 9)), .02, .4); }, deny() { play('deny'); }, totem() { play('totem', { jit: 0, max: 2 }); },
  focus(on) { if (!ac) return; const t = ac.currentTime; lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(on ? 2600 : 20000, t, .05); play(on ? 'focus_on' : 'focus_off'); },
  // Butterflymesser: v = Wucht des Anschlags. Je härter, desto lauter und heller.
  knifeClack(v = 1) { play('knife_clack', { v: .45 + .6 * v, rate: .94 + .12 * v, jit: .04, max: 6 }); }, knifeAir(v = 1) { play('knife_air', { v, jit: .08, max: 3 }); }, knifeGrab(v = 1) { play(v > .5 ? 'knife_lock' : 'knife_grab'); }, knifeDraw() { play('knife_draw'); },
  knifeSlash() { play('knife_slash', { jit: .05, max: 2 }); }, knifeStab() { play('knife_stab', { max: 2 }); }, knifeHit(deep) { play(deep === true ? 'knife_deep' : 'knife_hit', { max: 3 }); }, knifeWall() { play('knife_wall', { max: 2 }); },
  // Bewegung: move bekommt die Ereignisse des Spielers
  move(e, imp = 0) { if (e === 'land') sfx.land(imp); else if (e === 'slide') play('skid', { max: 1 }); else if (e === 'dash') play('fling', { v: .6 }); else if (e === 'slip') play('skid', { v: .4, max: 1 }); else if (e !== 'fall') play(e); }, land(v = 1) { play('land', { v: .25 + v }); },
  pad() { play('pad'); }, fling() { play('fling'); }, hook() { play('hook'); },
};
