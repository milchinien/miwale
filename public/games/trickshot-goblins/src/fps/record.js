// Der Rekorder für die Replays. Schreibt laufend die letzten Sekunden mit: Kamera, Spielfigur, jedes bewegte Teil der Szene, Effekte und den genauen Weg jeder Kugel.
// Abgespielt wird das in replay.js. Hier steht nur Logik, die auch ohne Browser läuft (tests/replay.mjs).
import { AUTO, wants } from './crazy.js';
// Sekunden vor und nach dem Schuss, die ein Replay braucht. MIN: So viel muss danach mindestens im Kasten sein.
export const PRE = 3, POST = 1.3, MIN = .7; const KEEP = PRE + POST + .4, STEP = 1 / 64, NEAR = 2.5;
// Werte je Teil: 12 der Matrix, dazu sichtbar, Deckkraft, Leuchten
const N = 15, CELLS = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14], LOG = ['spray', 'pop', 'chunk', 'gib', 'coins', 'ring', 'tracer', 'lit'];
const copy = q => q && typeof q === 'object' && 'x' in q && 'z' in q ? { x: q.x, y: q.y, z: q.z } : q, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), single = m => m && !Array.isArray(m) ? m : null;
const walk = (o, l) => { l.push(o); for (const c of o.children) walk(c, l); return l; };
export class Recorder {
  // ctx: Kontext des Kampfsystems (cam, wep, retro, player, scene)
  constructor(ctx) { this.ctx = ctx; this.lists = new WeakMap(); this.tmp = []; this.reset(new Set()); }
  // Neuer Raum: alles vergessen. skip: Teile der Szene, die nicht aufgenommen werden
  reset(skip) { this.skip = skip; this.buf = []; this.ev = []; this.pend = []; this.free = []; this.t = this.w = this.h = this.acc = 0; this.cur = this.last = this.star = null; this.shots = 0; this.shotT = -9; this.since = 999; this.deep = 0; this.mute = false; this.lists = new WeakMap(); }
  // Effekte mitschreiben. Nur der äußere Aufruf zählt, weil gib und coins selbst wieder chunk aufrufen.
  tap(fx) { const raw = {}; for (const k of LOG) { const f = raw[k] = fx[k].bind(fx); fx[k] = (...a) => { if (!this.deep && !this.mute && !(k === 'tracer' && this.cur)) this.pend.push({ k, a: a.map(copy), shot: this.cur, n: this.cur ? this.cur.legs.length : 0 }); this.deep++; try { return f(...a); } finally { this.deep--; } }; } this.raw = raw; }
  // ---------- Meldungen aus combat.js ----------
  open(o) { return this.cur = { id: ++this.shots, legs: [], hits: [], r: null, spec: this.ctx.wep.spec, melee: false, clip: null, ...o }; }
  fire(id, mz) { this.shotT = this.t; this.open({ mz: copy(mz) }); }
  // Neue Schrotkugel: Sie startet wieder an der Mündung
  path() { this.fresh = true; }
  // Eine Strecke der Kugel. Beginnt sie, wo eine frühere aufhört, ist sie deren Fortsetzung.
  leg(a, b, ctrl) { const s = this.cur; if (!s) return; let up = -1, best = NEAR; if (!this.fresh) s.legs.forEach((l, i) => { const d = dist(l.b, a); if (d < best) { best = d; up = i; } }); this.fresh = false; const len = dist(a, b), from = up < 0 ? 0 : s.legs[up].at; s.legs.push({ a: up < 0 ? copy(a) : copy(s.legs[up].b), b: copy(b), c: ctrl ? copy(ctrl) : null, up, len, from, at: from + len }); }
  // Treffer ohne Schuss davor kommen vom Messer
  hit(h, r) { const s = this.cur || this.open({ melee: true }); s.r = r; s.hits.push({ root: h.foe.g || h.foe.m, kind: h.foe.kind || h.foe.skin?.model, kill: h.kill, head: h.head, crit: h.crit, pt: copy(h.pt), n: s.legs.length }); }
  fired() { const s = this.cur; if (s && !s.melee) { this.done = s; this.cur = null; } }
  // ---------- Aufnahme ----------
  // Nach dem Zeichnen aufrufen, dann stimmen alle Matrizen. rd: echte Zeit, dt: Spielzeit, pdt: Zeit des Spielers
  frame(rd, dt, pdt, cleared = false) {
    if (this.cur) { this.done = this.cur; this.cur = null; } this.t += rd; this.w += dt; this.h += pdt; this.since += rd; this.acc += rd; const { t, w } = this, s = this.done; this.done = null;
    for (const e of this.pend) { e.t = t; e.w = w; this.ev.push(e); } this.pend.length = 0;
    if (s?.hits.length || this.acc >= STEP) { this.acc = Math.max(0, Math.min(STEP, this.acc - STEP)); this.grab(); }
    if (s?.hits.length) { s.t = t; s.sample = this.buf[this.buf.length - 1]; s.cleared = cleared; const old = this.last; this.last = s; this.drop(old); if (s.r.kills && (!this.star || s.r.score >= this.star.r.score || t - this.star.t > 2.4)) { const o = this.star; this.star = s; this.drop(o); } }
    for (const q of [this.last, this.star]) if (q && !q.clip && t >= q.t + POST) this.cut(q);
    while (this.buf.length && this.buf[0].t < t - KEEP) { const q = this.buf.shift(); q.ring = false; this.give(q); } let n = 0; while (n < this.ev.length && this.ev[n].t < t - KEEP) n++; if (n) this.ev.splice(0, n);
  }
  give(q) { if (!q.ring && !q.refs) { q.idx = q.widx = null; q.tr.length = q.off.length = q.wtr.length = q.woff.length = 0; this.free.push(q); } }
  drop(s) { if (!s?.clip || s === this.last || s === this.star) return; for (const q of s.clip.s) { q.refs--; this.give(q); } s.clip = null; }
  grab() {
    const { cam, wep, retro, scene } = this.ctx, q = this.free.pop() || { data: new Float32Array(4096), cam: new Float32Array(8), post: new Float32Array(11), tr: [], off: [], wtr: [], woff: [] }; q.t = this.t; q.w = this.w; q.h = this.h; q.refs = 0; q.ring = true; q.n = 0;
    const p = cam.position, r = cam.quaternion, u = retro.u, k = u.shock.value, f = u.flash.value; q.cam.set([p.x, p.y, p.z, r.x, r.y, r.z, r.w, cam.fov]); q.post.set([u.aim.value, u.chroma.value, u.zoom.value, k.x, k.y, k.z, k.w, f.x, f.y, f.z, f.w]); q.pl = this.hero();
    for (const o of scene.children) if (!o.isLight && !this.skip.has(o)) this.put(q, o, q.tr, q.off); for (const o of wep.scene.children) if (!o.isLight) this.put(q, o, q.wtr, q.woff); this.buf.push(q);
  }
  put(q, root, tr, off) {
    this.tmp.length = 0; const l = walk(root, this.tmp); let k = this.lists.get(root); if (!k || k.nodes.length !== l.length || k.nodes.some((o, i) => o !== l[i])) this.lists.set(root, k = { root, nodes: l.slice() });
    const need = q.n + l.length * N; if (need > q.data.length) { const d = new Float32Array(Math.ceil(need * 1.5)); d.set(q.data); q.data = d; } tr.push(k); off.push(q.n); const D = q.data; let i = q.n;
    for (const o of l) { const e = o.matrix.elements, m = single(o.material); for (let c = 0; c < 12; c++) D[i + c] = e[CELLS[c]]; D[i + 12] = o.visible ? 1 : 0; D[i + 13] = m?.opacity ?? 1; D[i + 14] = m?.emissiveIntensity ?? 0; i += N; } q.n = i;
  }
  hero() { const { player: p, wep } = this.ctx, w = p.wall, k = p.hook; return { x: p.pos.x, y: p.pos.y + p.stepY, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, vx: p.vel.x, vy: p.vel.y, vz: p.vel.z, ground: p.ground, wall: !!w, nx: w?.n.x || 0, nz: w?.n.z || 0, slide: !!p.slide, rail: !!p.rail, hook: !!k, hx: k?.x || 0, hy: k?.y || 0, hz: k?.z || 0, bob: p.bob, ads: wep.ads, reload: wep.busy, flash: wep.ft > 0, kicked: !!p.kicked, launched: !!p.launched, melee: !!wep.melee }; }
  // Schneidet die Szene rund um einen Schuss heraus. Ihre Bilder bleiben danach erhalten.
  cut(s) { if (s.clip) return s.clip; const l = this.buf.filter(q => q.t >= s.t - PRE && q.t <= s.t + POST), k = l.indexOf(s.sample); if (k < 1) return null; for (const q of l) q.refs++; return s.clip = { s: l, k, ev: this.ev.filter(e => e.t >= l[0].t && e.t <= s.t + POST), shot: s }; }
  // ---------- Wann läuft eins? ----------
  // Automatisch: kurz nach dem Schuss, möglichst in einer Feuerpause. Liefert den Schuss oder null.
  due(mode, cleared) { const s = this.star; if (!s) return null; const age = this.t - s.t; if (age < 1.05 || (age < 2.2 && this.t - this.shotT < .4)) return null; this.star = null; const yes = AUTO[mode] && wants(mode, s.r, this.since, cleared && !s.cleared) && this.cut(s); if (!yes) { this.drop(s); return null; } this.since = 0; return s; }
  // Auf Tastendruck: der letzte Treffer, sobald genug davon aufgenommen ist
  ask() { const s = this.last; if (!s || !(s.clip || this.t - s.t >= MIN) || !this.cut(s)) return null; if (this.star === s) this.star = null; return s; }
}
// ---------- Abspielen ----------
// Stelle in der Aufnahme: Bild i und Anteil f bis zum nächsten. key: t = echte Zeit, w = Spielzeit, h = Zeit des Spielers
export function seek(s, key, v, lo = 0, hi = s.length - 1) { if (v <= s[lo][key]) return [lo, 0]; if (v >= s[hi][key]) return [hi, 0]; let a = lo, b = hi; while (b - a > 1) { const m = (a + b) >> 1; s[m][key] <= v ? a = m : b = m; } const d = s[b][key] - s[a][key]; return [a, d > 1e-9 ? (v - s[a][key]) / d : 0]; }
const SOFT = ['x', 'y', 'z', 'pitch', 'vx', 'vy', 'vz', 'hx', 'hy', 'hz', 'bob', 'ads'];
// Zustand der Spielfigur zwischen zwei Bildern
export function heroAt(s, i, f) { const a = s[i].pl, b = s[i + 1]?.pl; if (!b || !f) return { ...a }; const o = f < .5 ? { ...a } : { ...b }; for (const k of SOFT) o[k] = a[k] + (b[k] - a[k]) * f; if (a.hook !== b.hook) { const q = a.hook ? a : b; o.hx = q.hx; o.hy = q.hy; o.hz = q.hz; } const d = b.yaw - a.yaw; o.yaw = a.yaw + Math.atan2(Math.sin(d), Math.cos(d)) * f; return o; }
// Stellt ein aufgenommenes Teil samt Kindern. a, b: Bilder, f: Anteil von b
export function place(k, a, ao, b, bo, f) {
  const D = a.data, B = b?.data; let i = ao, j = bo;
  for (const o of k.nodes) { const e = o.matrix.elements; if (B && f) for (let c = 0; c < 12; c++) { const x = D[i + c]; e[CELLS[c]] = x + (B[j + c] - x) * f; } else for (let c = 0; c < 12; c++) e[CELLS[c]] = D[i + c]; o.matrixWorldNeedsUpdate = true; o.visible = D[i + 12] > 0; const m = single(o.material); if (m) { m.opacity = D[i + 13]; if (m.emissiveIntensity !== undefined) m.emissiveIntensity = D[i + 14]; } i += N; j += N; }
}
// Wo ein Teil in einem Bild steht: root -> Index
export const index = (q, wep) => wep ? q.widx ||= new Map(q.wtr.map((k, i) => [k.root, i])) : q.idx ||= new Map(q.tr.map((k, i) => [k.root, i]));
// Der Weg, den die Kamera verfolgt: die Kette von Strecken bis zum weitesten Treffer, mit Flugzeiten. null beim Messer.
export function route(shot) {
  if (!shot.legs.length || !shot.hits.length) return null; let end = null; for (const h of shot.hits) { const l = shot.legs[h.n - 1]; if (l && (!end || l.at + (h.kill ? .5 : 0) > end.score)) end = { score: l.at + (h.kill ? .5 : 0), i: h.n - 1 }; } if (!end) return null;
  const legs = []; for (let i = end.i; i >= 0; i = shot.legs[i].up) legs.unshift(shot.legs[i]); let time = 0; const parts = legs.map((l, i) => { const d = Math.max(.32, Math.min(1.05, .3 + l.len / 40)) + (i ? 0 : .15), q = { l, t: time, d }; time += d; return q; }), k = Math.min(1, 2.3 / time); for (const q of parts) { q.t *= k; q.d *= k; } return { parts, time: time * k, len: legs[legs.length - 1].at };
}
export const along = (l, u) => { if (!l.c) return { x: l.a.x + (l.b.x - l.a.x) * u, y: l.a.y + (l.b.y - l.a.y) * u, z: l.a.z + (l.b.z - l.a.z) * u }; const v = 1 - u, a = v * v, b = 2 * u * v, c = u * u; return { x: a * l.a.x + b * l.c.x + c * l.b.x, y: a * l.a.y + b * l.c.y + c * l.b.y, z: a * l.a.z + b * l.c.z + c * l.b.z }; };
// Kugel zur Zeit t: Ort, Richtung und zurückgelegte Strecke. Sie startet zäh und wird vor dem letzten Treffer wieder langsam.
export function bulletAt(r, t) { const n = r.parts.length; let i = 0; while (i < n - 1 && t >= r.parts[i + 1].t) i++; const { l, t: t0, d } = r.parts[i]; let u = Math.max(0, Math.min(1, (t - t0) / d)); if (!i) u = .5 * u + .5 * u * u * u; if (i === n - 1) u = 1 - (1 - u) ** 1.25; const p = along(l, u), a = along(l, Math.max(0, u - .02)), b = along(l, Math.min(1, u + .02)), L = dist(a, b) || 1; return { p, d: { x: (b.x - a.x) / L, y: (b.y - a.y) / L, z: (b.z - a.z) / L }, s: l.from + l.len * u, leg: i, end: t >= r.time }; }
