import { clamp, sstep } from './util.js';
import { TIER } from './looks.js';
import { fx, rgb } from './screenfx.js';
// Welcher Bildschirm-Effekt zu welchem Augenblick eines Ereignisses gehoert. Zeit t laeuft von 0 (aus dem Boden) bis 1 (in der Hand), wie in events.js
// HIT: [Zeitpunkt, Aktion(Ort, Farbe)]. FLOW: [von, bis, Aktion(k 0..1, Staerke mit weichem Ein- und Ausklang)] in jedem Bild
const W = [1, 1, 1], ICE = [.7, .9, 1], FIRE = [1, .42, .05], GOLD = [1, .78, .2], UFO = [.55, 1, .3], bump = (v, rel = .25) => fx.add('punch', v, { hold: 0, rel }), quake = (v, rel = .35) => fx.add('shake', v, { hold: 0, rel }), flash = (v, col = W, rel = .3) => fx.add('flash', v, { col, hold: 0, rel }), edge = (v, col, rel = .5) => fx.add('edge', v, { col, rel });
const zap = v => p => { flash(.42 * v, [.9, .97, 1], .32); quake(1.8 * v, .6); fx.add('ca', 1.5 * v, { rel: .5 }); fx.wave(p, [.6, .9, 1], v, .8); edge(.8 * v, [.45, .8, 1], .7); }, soft = v => (p, c) => fx.wave(p, c, v, .6);
const HIT = {
  shake: [[.17, () => quake(.35, .9)]], peek: [[.3, soft(.35)], [.5, soft(.35)]], corkscrew: [[.4, soft(.3)]],
  walker: [[.14, p => quake(.4)], [.8, soft(.4)]], bouncer: [[.247, p => { bump(.35); soft(.5)(p, W); }], [.493, p => { bump(.3); soft(.45)(p, W); }], [.74, p => { bump(.25); soft(.4)(p, W); }]], stubborn: [[.02, () => { quake(1); bump(.5); }]], feather: [[.24, soft(.35)]],
  slingshot: [[.01, () => { bump(.9, .35); quake(.8); }], [.93, () => bump(.6)]], swimmer: [[.03, soft(.6)], [.26, soft(.7)], [.52, soft(.7)], [.78, soft(.8)]], sleepy: [[.6, p => { flash(.12); bump(.6); fx.wave(p, W, .6); }]], yoyo: [[.32, () => bump(.3)], [.5, () => bump(.3)]],
  drill: [[.02, () => quake(1.2, .9)]], rocket: [[.01, p => { flash(.2, FIRE); quake(1.6, 1); }], [.95, () => { quake(1); bump(.7); }]], balloon: [[.24, p => { fx.wave(p, W, .8); bump(.5); }]], ballerina: [[.17, soft(.5)], [.8, soft(.6)]],
  magician: [[.28, (p, c) => edge(.5, c)], [.55, p => { flash(.3, [1, .85, 1]); fx.wave(p, [1, .5, .9], 1); fx.add('spark', 1.4, { hold: .4, rel: .9 }); bump(.8); quake(.6); }]],
  ninja: [[.08, () => bump(.5)], ...[.48, .555, .63, .705].map(t => [t, p => { flash(.13, [.85, .8, 1], .12); fx.add('ca', 1.3, { hold: 0, rel: .2 }); quake(.7, .2); }]), [.77, p => { fx.wave(p, [.8, .6, 1], .9); bump(.7); }]],
  disco: [[.14, p => { fx.wave(p, [1, .3, .8], .8); }], [.5, () => bump(.5)], [.82, p => fx.wave(p, [.3, .9, 1], .8)]],
  royal: [[.55, p => { flash(.32, [1, .92, .6], .5); fx.wave(p, GOLD, 1.1, 1); fx.add('spark', 1.5, { hold: 1, rel: 1.2 }); bump(.9); quake(.6); }], [.6, p => edge(.8, [1, .35, .4])], [.655, () => edge(.8, [.35, .7, 1])], [.71, () => edge(.9, GOLD, .8)]],
  ufo: [[.38, p => { flash(.25, UFO); fx.add('glitch', 1.3, { hold: .5, rel: .4 }); }], [.66, p => fx.wave(p, UFO, .9)], [.85, () => { bump(.6); quake(.7); }]], angel: [[.2, p => { flash(.3, [1, .98, .88], .6); fx.wave(p, [1, .97, .8], 1, 1.1); fx.add('spark', 1.3, { hold: 1.2, rel: 1.2 }); }], [.82, p => fx.wave(p, [1, .97, .8], .8)]],
  thunder: [[.28, zap(.65)], [.46, zap(1)]], meteor: [[.01, () => { quake(1.2, .8); bump(.8); }], [.56, p => { flash(.48, [1, .8, .5], .55); quake(3, 1.3); fx.add('blur', 1.3, { hold: .05, rel: .6 }); fx.add('ca', 1.6, { hold: .1, rel: .8 }); fx.wave(p, FIRE, 1.5, 1.1); fx.wave(p, [1, .9, .7], 1, 1.6); edge(1, FIRE, 1.4); }]] };
const FLOW = {
  shake: [[.16, .6, (k, a) => fx.live('shake', .5 * a)]], sleepy: [[.05, .6, (k, a) => { fx.live('dark', .7 * a); fx.live('edge', .45 * a, [.12, .14, .42]); }]], charmer: [[.02, .8, (k, a) => { fx.live('heat', .8 * a); fx.live('edge', .5 * a, [.95, .6, .15]); }]], swimmer: [[.02, .78, (k, a) => fx.live('edge', .3 * a, [.2, .7, 1])]], boomerang: [[.05, .9, (k, a) => fx.live('speed', .35 * a)]], slingshot: [[0, .55, (k, a) => fx.live('speed', .9 * a)]],
  drill: [[0, .85, (k, a) => { fx.live('shake', .9 * a); fx.live('speed', .6 * a); }]], rocket: [[0, .5, (k, a) => { fx.live('speed', 1.2 * a); fx.live('blur', .6 * a); fx.live('heat', a); fx.live('edge', .7 * a, FIRE); }]], helicopter: [[.03, .8, (k, a) => { fx.live('speed', .3 * a); fx.live('shake', .28 * a); }]], balloon: [[.24, .74, (k, a) => fx.live('speed', .55 * a)]], ballerina: [[.12, .62, (k, a) => { fx.live('spark', .9 * a); fx.live('dark', .55 * a); fx.live('edge', .55 * a, [1, .6, .85]); }]],
  magician: [[.05, .55, (k, a) => { fx.live('dark', .75 * a); fx.live('spark', .6 * a); }]], ninja: [[.05, .78, (k, a) => { fx.live('dark', .8 * a); fx.live('grey', .55 * a); }], [.46, .76, (k, a) => fx.live('speed', .8 * a)]], disco: [[.08, .88, (k, a) => { fx.live('disco', 1.3 * a); fx.live('dark', .7 * a); fx.live('rain', a); fx.live('edge', a * (.35 + .4 * Math.abs(Math.sin(k * 40))), W); }]],
  royal: [[.05, .92, (k, a, p) => { fx.at ??= p.clone(); fx.live('rays', .9 * a, GOLD); fx.live('spark', .8 * a); fx.live('dark', .4 * a); }]], ufo: [[.02, .94, (k, a) => { fx.live('dark', .6 * a); fx.live('edge', .65 * a, UFO); }], [.14, .4, (k, a) => { fx.live('glitch', .35 * a); fx.live('heat', .8 * a); }]], angel: [[.03, .92, (k, a, p) => { fx.at ??= p.clone(); fx.live('rays', .8 * a, [1, .96, .8]); fx.live('spark', .7 * a); }]],
  thunder: [[.02, .82, (k, a) => { fx.live('dark', .8 * a); fx.live('grey', .5 * a); fx.live('edge', .6 * a, [.12, .2, .42]); }], [.46, .84, (k, a) => fx.live('ca', .7 * a)]], meteor: [[.14, .3, (k, a) => fx.live('dark', .6 * a)], [.3, .56, k => { fx.live('edge', k, FIRE); fx.live('heat', 1.6 * k); fx.live('shake', 1.4 * k * k); fx.live('dark', .7); }], [.56, .95, (k, a) => { fx.live('heat', 1.2 * (1 - k)); fx.live('edge', .7 * (1 - k), FIRE); }]] };
export class Moments {
  constructor(har, player) { this.har = har; this.pl = player; this.seen = new WeakMap(); }
  update() { const { har, pl } = this, c = har.cur;
    // schon beim Ziehen baut sich die Farbe der Stufe auf
    if (har.state === 'pull' && c?.tier) { const P = clamp(har.p), t = c.tier; fx.live('edge', [0, .10, .18, .32, .5, .7][t] * P * P, rgb(TIER[t].color)); if (t > 3) { fx.live('dark', .22 * (t - 2) * P); fx.live('shake', .25 * (t - 3) * P * P); } }
    for (const e of har.held) { const st = e.st; if (!st?.tier) continue; let s = this.seen.get(e); if (!s || s.st !== st) this.seen.set(e, s = { st, t: -1 }); if (s.t >= 1) continue; const t = e.t, p = e.c.mesh.position, col = rgb(TIER[st.tier].color);
      if (st.tier > 2) fx.live('edge', [0, 0, 0, .14, .26, .38][st.tier] * sstep(0, .06, t) * (1 - sstep(.85, 1, t)), col);
      for (const [at, fn] of HIT[st.n] || []) if (s.t < at && t >= at) fn(p, col); for (const [a, b, fn] of FLOW[st.n] || []) if (t >= a && t < b) fn((t - a) / (b - a), sstep(a, a + .06, t) * (1 - sstep(b - .06, b, t)), p);
      if (t >= 1 && st.tier > 2) { fx.wave(p, col, .18 * st.tier, .7); bump(.12 * st.tier); } s.t = t; }
    // Tempo spueren: voll aufgeladener Wurf, Delivery Rush, langer Fall
    if (har.charging) fx.live('speed', .5 * sstep(.6, 1, har.charge)); if (pl.rush > 0 && pl.speed > 2) fx.live('speed', .45 * clamp(pl.rush)); if (!pl.onGround && pl.vr < -7) fx.live('speed', .6 * sstep(-7, -14, pl.vr)); }
}
