// Das Replay: erst die Sicht des Spielers, dann eine fliegende Zuschauerkamera, die der Kugel bis zum Treffer folgt. Die Daten kommen aus record.js.
// Solange es läuft, steht das Spiel still. Danach steht jedes Teil der Szene wieder genau so wie vorher.
import * as THREE from 'three'; import { sfx } from '../core/audio.js'; import { text } from '../core/font.js'; import { crosshair } from './crosshair.js';
import { Hero, bulletMesh } from './hero.js'; import { seek, heroAt, place, index, route, along, bulletAt } from './record.js'; import { title, word } from './crazy.js'; import { RAR } from './tricks.js'; import { F } from './fx.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mixv = (a, b, t) => a + (b - a) * t, ease = u => u * u * (3 - 2 * u);
// pov: Sekunden vor und nach dem Schuss in der Sicht des Spielers. run: Anlauf für die Zuschauerkamera. after: Dauer nach dem Treffer. wipe: Blende. skip: so lange lässt es sich noch nicht überspringen.
export const SHOW = { pov: [1.35, .42], run: 1.9, after: 1.9, wipe: .34, skip: .5 }, STREAKS = 60;
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
export class Replay {
  constructor(ctx, rec) { this.ctx = ctx; this.rec = rec; this.on = false; this.cam = new THREE.PerspectiveCamera(60, 1, .08, 900); this.n = 0; }
  // Je Raum einmal: Figur, Kugel und Leuchtspuren hängen unsichtbar in der Szene, damit beim ersten Replay nichts nachlädt
  room() {
    this.hero ||= new Hero(); this.ball ||= bulletMesh(); this.ball.scale.setScalar(1.7);
    this.streaks ||= Array.from({ length: STREAKS }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; return m; });
    const { scene, fx, world } = this.ctx, own = [this.hero.g, this.hero.rope, this.ball, ...this.streaks]; for (const o of own) { o.visible = false; scene.add(o); }
    this.rec.reset(new Set([world.root, fx.glow.o, fx.solid.o, fx.cm, fx.dec, fx.light, ...fx.rings, ...fx.tr, ...own, ...scene.children.filter(o => o.isLight || o.isDirectionalLight || o.type === 'Object3D')])); this.rec.tap(fx);
  }
  // ---------- Anfang und Ende ----------
  start(shot, auto) {
    const { ctx, rec } = this, { scene, fx } = ctx, c = shot.clip; this.on = true; this.auto = auto; this.shot = shot; this.c = c; this.s = c.s; this.k = c.k; this.route = route(shot); this.t = 0; this.out = 0; this.next = null; this.lp = false; this.n++; rec.mute = true;
    // Alles merken, was das Abspielen verändert
    const save = this.save = { nodes: [], mats: new Map(), vis: scene.children.map(o => [o, o.visible]), added: [], fx: [fx.glow.l, fx.solid.l, fx.chunks, fx.onCoin], near: ctx.cam.near }, seen = new Set(); this.roots = new Map();
    for (const q of this.s) for (const [l, world] of [[q.tr, 1], [q.wtr, 0]]) for (const k of l) { if (world) this.roots.set(k.root, 1); if (seen.has(k)) continue; seen.add(k); for (const o of k.nodes) if (!seen.has(o)) { seen.add(o); save.nodes.push([o, o.matrixAutoUpdate, o.matrix.clone(), o.visible]); o.matrixAutoUpdate = false; const m = o.material; if (m && !Array.isArray(m) && !save.mats.has(m)) save.mats.set(m, [m.opacity, m.emissiveIntensity]); } }
    const here = new Set(scene.children); for (const r of this.roots.keys()) if (!here.has(r)) { scene.add(r); save.added.push(r); }
    for (const o of here) if (!this.roots.has(o) && !rec.skip.has(o)) o.visible = false; fx.onCoin = () => {}; this.clean(); this.pov();
  }
  end() {
    const { ctx, rec, save } = this, { scene, fx } = ctx; if (!this.on) return; this.on = false; for (const [o, auto, m, v] of save.nodes) { o.matrixAutoUpdate = auto; o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; o.visible = v; } for (const [m, [a, e]] of save.mats) { m.opacity = a; if (e !== undefined) m.emissiveIntensity = e; }
    for (const [o, v] of save.vis) o.visible = v; for (const r of save.added) { scene.remove(r); r.traverse(o => { if (o.skeleton) { o.skeleton.dispose(); o.material.dispose(); } }); }
    this.clean(); [fx.glow.l, fx.solid.l, fx.chunks, fx.onCoin] = save.fx; this.hero.g.visible = this.hero.rope.visible = this.ball.visible = false; for (const m of this.streaks) m.visible = false; this.muffle(false); this.clear(0); if (ctx.combat?.X.aim) sfx.focus(true); rec.mute = false; this.left = SHOW.wipe / 2; const s = this.shot; this.shot = this.c = this.s = this.save = this.roots = null; rec.drop(s);
  }
  // Effekte leeren, damit jede Einstellung sauber beginnt
  clean() { const { fx } = this.ctx; fx.glow.l = []; fx.solid.l = []; fx.chunks = []; for (const m of [...fx.rings, ...fx.tr]) { m.visible = false; if (m.userData.l) m.userData.t = 9; } fx.lt = 0; fx.light.intensity = 0; }
  // Teilchen direkt vor der Linse ausblenden
  clear(n) { this.ctx.fx.glow.m.uniforms.n.value = this.ctx.fx.solid.m.uniforms.n.value = n; }
  muffle(on) { if (on !== this.lp) { this.lp = on; sfx.focus(on); } }
  // ---------- Bild stellen ----------
  // i, f: Stelle in der Aufnahme. jump: Teile, die schon im Bild nach dem Schuss stehen. wep: auch die Waffe der Ich-Ansicht
  show(i, f, wep, jump) {
    const { s } = this, a = s[i], b = f > 0 ? s[i + 1] : null, ia = index(a), ib = b && index(b);
    for (const r of this.roots.keys()) { if (jump?.has(r)) { const q = s[this.k], n = index(q).get(r); if (n === undefined) r.visible = false; else place(q.tr[n], q, q.off[n], null, 0, 0); continue; }
      const n = ia.get(r), m = ib?.get(r); if (n === undefined || (b && m === undefined)) { r.visible = false; continue; } place(a.tr[n], a, a.off[n], b && b.tr[m] === a.tr[n] ? b : null, b ? b.off[m] : 0, f); if (!wep && r.userData.pov) r.visible = false; }
    if (!wep) return; const wa = index(a, 1), wb = b && index(b, 1); for (const [r, n] of wa) { const m = wb?.get(r); place(a.wtr[n], a, a.woff[n], m !== undefined && b.wtr[m] === a.wtr[n] ? b : null, m !== undefined ? b.woff[m] : 0, f); }
  }
  post(q) { const u = this.ctx.retro.u, p = q?.post; u.hurt.value = u.impact.value = 0; u.aim.value = p ? p[0] : 0; u.chroma.value = p ? p[1] : 0; u.zoom.value = p ? p[2] : 0; p ? u.shock.value.set(p[3], p[4], p[5], p[6]) : u.shock.value.set(.5, .5, 0, 0); p ? u.flash.value.set(p[7], p[8], p[9], p[10]) : u.flash.value.set(1, 1, 1, 0); }
  play(e) { this.rec.raw[e.k]?.(...e.a); }
  hits(list) { for (const h of list) { sfx.hit(1, 1, h.kind); if (h.head) sfx.head(1, 1); if (h.crit === 2) sfx.mega(.6); if (h.kill) sfx.kill(0, h.kind); } }
  bang() { this.shot.melee ? sfx.knifeStab() : sfx.shot(this.shot.spec.id); }
  // ---------- 1. Sicht des Spielers ----------
  pov() { this.phase = 'pov'; this.pt = 0; const { s, shot } = this; this.cur = Math.max(s[0].t, shot.t - SHOW.pov[0]); this.to = Math.min(s[s.length - 1].t, shot.t + SHOW.pov[1]); this.w = null; this.ei = this.c.ev.findIndex(e => e.t > this.cur); if (this.ei < 0) this.ei = this.c.ev.length; this.shotDone = false; this.over = true; }
  stepPov(rd) {
    const { s, shot, c, cam, ctx } = this, x = this.cur - shot.t; this.cur += rd * (x < -.4 ? 1 : x < 0 ? mixv(.45, 1, -x / .4) : .4); if (!this.shotDone && this.cur >= shot.t) { this.shotDone = true; this.cur = shot.t; this.bang(); this.hits(shot.hits); }
    const [i, f] = seek(s, 't', Math.min(this.cur, this.to)), w = mixv(s[i].w, s[i + 1]?.w ?? s[i].w, f), dw = this.w === null ? 0 : w - this.w; this.w = w; while (this.ei < c.ev.length && c.ev[this.ei].t <= this.cur) this.play(c.ev[this.ei++]);
    this.show(i, f, true); const a = s[i].cam, b = (s[i + 1] || s[i]).cam; cam.position.set(mixv(a[0], b[0], f), mixv(a[1], b[1], f), mixv(a[2], b[2], f)); cam.quaternion.copy(Q0.set(a[3], a[4], a[5], a[6]).slerp(Q1.set(b[3], b[4], b[5], b[6]), f)); cam.fov = mixv(a[7], b[7], f); this.ads = mixv(s[i].pl.ads, (s[i + 1] || s[i]).pl.ads, f); this.post(s[f > .5 ? Math.min(s.length - 1, i + 1) : i]);
    ctx.fx.update(dw, cam, ctx.player.pos, this.size()); if (this.cur >= this.to - SHOW.wipe * .2 && !this.next) this.wipe(() => this.fly());
  }
  size() { return this.ctx.retro.h / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }
  wipe(f) { this.next = { t: 0, f, done: false }; sfx.whoosh(this.shot.spec.id); }
  // ---------- 2. Zuschauerkamera ----------
  fly() {
    this.phase = 'free'; this.pt = 0; this.part = 'run'; this.clear(1.2); this.over = false; this.clean(); this.post(null); const { s, k, shot, hero } = this, a = s[k - 1]; this.w0 = a.w; this.h0 = a.h; const x = Math.min(SHOW.run, a.w - s[0].w, a.h - s[0].h); this.x = -x; this.runT = 0; for (let y = x; y > 0; y -= this.pace(-y) * .02) this.runT += .02;
    this.ei = 0; const from = this.w0 - x; while (this.ei < this.c.ev.length && this.c.ev[this.ei].w < from) this.ei++; this.jump = new Set(); this.legs = 0; this.ft = 0; this.at = 0; hero.p = {}; hero.equip(shot.spec, shot.melee); hero.g.visible = true; this.muffle(false);
    const p = heroAt(s, k - 1, 0), l = shot.legs[0], hit = shot.hits[0].pt, dx = (l ? l.b.x : hit.x) - p.x, dz = (l ? l.b.z : hit.z) - p.z; this.h = p; this.back = Math.atan2(-dx, -dz); this.plan(x); this.dist = this.best.r; this.look = new THREE.Vector3(p.x, p.y + 1.2, p.z); this.first = true;
  }
  pace(x) { return clamp(.3 - x * 1.1, .3, 1); }
  // Sucht den Schwenk mit der freiesten Sicht: Die Kamera kommt von vorn und landet seitlich hinter der Figur
  plan(x) {
    const { s } = this; let top = -1; for (const side of [1, -1]) for (const off of [.6, .95, .35, 1.4]) for (const [r, el] of [[5.6, .24], [4.6, .5], [6.4, .12]]) { let n = 0; for (const u of [0, .35, .7, 1]) { const [i, f] = seek(s, 'h', this.h0 - x * (1 - u)), h = heroAt(s, i, f); this.orbit(C, h, side, off, r, el, u); A.set(h.x, h.y + 1.2, h.z); n += Math.min(1, this.sight(A, C)) ** 2; } n -= Math.abs(off - .6) * .25 + Math.abs(r - 5.6) * .06; if (n > top) { top = n; this.best = { side, off, r, el }; } }
  }
  orbit(v, h, side, off, r, el, u) { const a = this.back + side * (off + 1.5 * (1 - ease(u))), c = Math.cos(el); return v.set(h.x + Math.sin(a) * r * c, h.y + 1.2 + Math.sin(el) * r, h.z + Math.cos(a) * r * c); }
  // Freie Sicht von a nach b als Anteil der Strecke, 1 = ganz frei
  sight(a, b) {
    const w = this.ctx.world.world, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz), n = Math.ceil(L / .22); for (let i = 1; i <= n; i++) { const u = i / n; if (u * L < .45) continue; const x = a.x + dx * u, y = a.y + dy * u, z = a.z + dz * u; if (w.heightAt(x, z) > y - .22) return (i - 1) / n; for (const q of w.solidsNear(x, z)) if (Math.hypot(q.x - x, q.z - z) < q.r + .2 && y > (q.y ?? 0) - .2 && y < (q.y ?? 0) + q.h + .2) return (i - 1) / n; } return 1;
  }
  // Kamera an ein Ziel ziehen, Wände schieben sie nach vorn. focus: von hier muss sie freie Sicht haben
  aim(focus, want, look, rd, rate) {
    const { cam } = this, L = A.subVectors(want, focus).length() || 1, free = Math.max(.9, L * this.sight(focus, want) - .25), d = Math.min(L, free); this.pull = this.first ? d / L : d / L < this.pull ? mixv(this.pull, d / L, 1 - Math.exp(-20 * rd)) : mixv(this.pull, d / L, 1 - Math.exp(-3 * rd)); A.multiplyScalar(this.pull).add(focus);
    const k = this.first ? 1 : 1 - Math.exp(-rate * rd); cam.position.lerp(A, k); this.look.lerp(look, this.first ? 1 : 1 - Math.exp(-rate * 1.3 * rd)); const g = this.ctx.world.world.heightAt(cam.position.x, cam.position.z) + .25; if (cam.position.y < g && g - cam.position.y < 1.5) cam.position.y = g; cam.up.set(0, 1, 0); cam.lookAt(this.look); this.first = false;
  }
  // Treffer und Effekte auslösen, sobald die Kugel eine Strecke geschafft hat
  arrive(n) { const e = this.shot.hits.filter(h => h.n === n); for (const q of this.c.ev) if (q.shot === this.shot && q.n === n) this.play(q); for (const h of e) this.jump.add(h.root); this.hits(e); }
  stepFree(rd) {
    const { s, k, shot, c, hero, cam, ctx, route: r } = this, last = s.length - 1; this.pt += rd; let dw = 0, dh = 0;
    if (this.part === 'run') { const v = this.pace(this.x) * rd; this.x += v; dw = dh = v; const w = this.w0 + this.x; while (this.ei < c.ev.length && c.ev[this.ei].t < shot.t && c.ev[this.ei].w <= w) this.play(c.ev[this.ei++]); if (this.x >= 0) { this.x = 0; this.shoot(); } }
    else if (this.part === 'fly') { this.ft += rd; dw = rd * .35; const b = this.b = bulletAt(r, this.ft); this.at = b.end ? 1e9 : b.s; for (let i = 0; i < shot.legs.length; i++) if (!this.got.has(i) && shot.legs[i].at <= this.at + 1e-6) { this.got.add(i); this.arrive(i + 1); } if (b.end) this.land(); }
    else { const u = this.ft += rd, v = rd * mixv(.22, .7, clamp(u / SHOW.after)); this.x += v; dw = dh = v; const w = this.w0 + this.x; while (this.ei < c.ev.length && c.ev[this.ei].w <= w) { const e = c.ev[this.ei++]; if (e.t > shot.t) this.play(e); } if (u >= SHOW.after - SHOW.wipe && !this.next) this.wipe(() => { this.out = 1; }); }
    // Welt und Figur haben eigene Uhren: In Zeitlupe läuft der Spieler schneller als der Rest. Am Schuss treffen sich beide.
    const flying = this.part === 'fly', [i, f] = flying ? [k - 1, 0] : seek(s, 'w', this.w0 + this.x, this.part === 'after' ? k - 1 : 0, this.part === 'run' ? k - 1 : last), [j, g] = flying ? [k - 1, 0] : seek(s, 'h', this.h0 + this.x, this.part === 'after' ? k - 1 : 0, this.part === 'run' ? k - 1 : last), after = this.part === 'after' && i < k ? this.jump : null;
    this.show(i, f, false, flying ? this.jump : after); const h = heroAt(s, j, g); h.swing = shot.melee ? clamp(1 - Math.abs(this.h0 + this.x - shot.sample.h) / .24) : 0; if (flying && this.ft < .12) h.flash = true; hero.pose(h, dh); hero.line(h); this.h = h;
    // Regie
    if (this.part === 'run') { const u = clamp(this.pt / Math.max(.2, this.runT)), q = this.best; A.set(h.x, h.y + 1.2, h.z); this.orbit(C, h, q.side, q.off, q.r, q.el, u); B.set(h.x - Math.sin(this.back) * 1.6 * u, h.y + 1.25, h.z - Math.cos(this.back) * 1.6 * u); cam.fov = mixv(62, 54, ease(u)); this.aim(A.clone(), C.clone(), B.clone(), rd, 14); }
    else if (flying) { const { p, d } = this.b, near = clamp((r.time - this.ft) / .5), side = this.best.side; const o = this.tail3 ||= new THREE.Vector3(), at = new THREE.Vector3(p.x, p.y, p.z), want = new THREE.Vector3(); if (this.ft <= rd * 1.5) o.set(d.x, d.y, d.z); else o.lerp(B.set(d.x, d.y, d.z), 1 - Math.exp(-7 * rd)); const L = Math.max(.35, o.length()); B.set(o.z, 0, -o.x).normalize().multiplyScalar(-side); let top = -1;
      // Hinter der Kugel her. Nach einem Abpraller ist dort oft eine Wand, dann steigt die Kamera darüber.
      for (const lift of [0, 1.3, 2.6]) { C.set(p.x - o.x / L * mixv(4.2, 2.7, near), p.y - o.y / L * 2.7 + mixv(1.1, .55, near) + lift, p.z - o.z / L * mixv(4.2, 2.7, near)).addScaledVector(B, mixv(1.7, .55, near)); const n = Math.min(.85, this.sight(at, C)) - lift * .03; if (n > top) { top = n; want.copy(C); } }
      cam.fov = mixv(cam.fov, 66, 1 - Math.exp(-5 * rd)); this.aim(at, want, new THREE.Vector3(p.x + d.x * 2.4 * near, p.y + d.y * 2.4 * near, p.z + d.z * 2.4 * near), rd, 5 + clamp(this.ft / .4) * 6); this.ball.visible = this.ft < r.time; this.ball.position.set(p.x, p.y, p.z); this.ball.lookAt(p.x + d.x, p.y + d.y, p.z + d.z); this.ball.rotateZ(this.ft * 26); }
    else { const u = clamp(this.ft / SHOW.after), q = this.focus, e = this.prey; if (e?.visible && this.roots.has(e)) { const m = e.matrix.elements; q.lerp(B.set(m[12], m[13] + 1, m[14]), 1 - Math.exp(-5 * rd)); } this.circle(C, q, this.ring, u); cam.fov = mixv(cam.fov, 56, 1 - Math.exp(-3 * rd)); this.aim(q, C.clone(), A.copy(q).add({ x: 0, y: .5, z: 0 }).clone(), rd, 4.5); }
    this.trails(rd); ctx.fx.update(dw, cam, h, this.size());
  }
  // Der Moment des Schusses: Die Welt friert ein, die Kugel fliegt los
  shoot() {
    const { shot, c } = this; for (const e of c.ev) if (e.t === shot.t && !e.shot) this.play(e); this.bang(); this.got = new Set(); this.ft = 0; for (const e of c.ev) if (e.shot === shot && !e.n) this.play(e);
    if (!this.route) { this.arrive(0); return this.land(); } this.part = 'fly'; this.b = bulletAt(this.route, 0); const m = shot.mz; this.rec.raw.pop(m, F.star, '#fff3b0', .9, .12, { grow: .6 }); this.muffle(true);
  }
  land() { this.muffle(false); this.part = 'after'; this.ft = 0; this.ball.visible = false; const l = this.route?.parts.at(-1).l, p = l ? l.b : this.shot.hits.at(-1).pt, q = this.focus = new THREE.Vector3(p.x, p.y, p.z); if (!l) q.lerp(new THREE.Vector3(this.h.x, this.h.y + 1.2, this.h.z), .4); this.prey = l ? this.shot.hits.findLast(h => this.shot.legs[h.n - 1] === l)?.root : null; this.rec.raw.ring(p, '#ffffff', 2.2, .16);
    // Kreis um den Treffer: Startwinkel und Richtung mit der freiesten Sicht, möglichst nah an der Kugelkamera
    const az = Math.atan2(this.cam.position.x - q.x, this.cam.position.z - q.z); let top = -9; for (const off of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.2, -2.2]) for (const dir of [1, -1]) for (const R of [4.3, 3.2]) { const o = { a: az + off, dir, R }; let n = -Math.abs(off) * .22 - (R < 4 ? .12 : 0); for (const u of [0, .5, 1]) n += Math.min(1, this.sight(q, this.circle(C, q, o, u)) * R / 4) ** 2; if (n > top) { top = n; this.ring = o; } }
  }
  circle(v, q, { a, dir, R }, u) { const w = a + dir * u * .75; return v.set(q.x + Math.sin(w) * R, q.y + mixv(.9, 1.7, u), q.z + Math.cos(w) * R); }
  // Goldene Spur entlang aller Strecken, die schon geflogen sind
  trails(rd) {
    let n = 0; const { shot } = this, fade = this.part === 'after' ? clamp(1 - this.ft / 1.1) : 1; if (this.part !== 'run' && fade > 0) for (const l of shot.legs) { if (this.at <= l.from) continue; const u = clamp((this.at - l.from) / (l.len || 1)), m = l.c ? 8 : 1; for (let i = 0; i < m && n < STREAKS; i++) { const u0 = i / m * u, u1 = (i + 1) / m * u, a = along(l, u0), b = along(l, u1), o = this.streaks[n++], L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < .01) { n--; continue; } const w = shot.legs.length > 6 ? .02 : .03; o.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.lookAt(b.x, b.y, b.z); o.scale.set(w, w, L); o.material.opacity = .8 * fade; o.visible = true; } }
    for (; n < STREAKS; n++) this.streaks[n].visible = false;
  }
  // ---------- Ablauf ----------
  // Ein Bild weiter. true = zu Ende
  step(rd, inp) {
    this.t += rd; this.cam.aspect = this.ctx.retro.aspect; const skip = this.t > SHOW.skip && (inp.hit('Space') || inp.hit('Enter') || inp.hit('KeyT')); if (skip && !this.out) { this.out = 1; sfx.whoosh(this.shot.spec.id); } if (skip) return true;
    if (this.phase === 'pov') this.stepPov(rd); else this.stepFree(rd); const n = this.next; if (n) { n.t += rd; if (!n.done && n.t >= SHOW.wipe / 2) { n.done = true; n.f(); if (this.out) return true; if (this.phase === 'free' && this.pt === 0) this.stepFree(0); } if (n.t >= SHOW.wipe) this.next = null; }
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.ctx.world.sky.position.copy(this.cam.position); return false;
  }
  draw(x, w, h, key = 'SPACE') {
    x.imageSmoothingEnabled = false; const { ctx, shot, t } = this, cx = w / 2 | 0, cy = h / 2 | 0, r = shot.r, q = RAR[Math.min(RAR.length - 1, r.level)], bar = Math.round(h * .1 * ease(clamp(t / .25)));
    if (this.phase === 'pov') { if (shot.spec.id === 'AWM' && this.ads > .72 && !shot.melee) { const R = Math.min(cx, cy) * .94; x.fillStyle = '#090912'; x.beginPath(); x.rect(0, 0, w, h); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill('evenodd'); x.fillRect(0, cy, w, 1); x.fillRect(cx, 0, 1, h); } else crosshair(x, cx, cy, Math.round(5 * (1 - this.ads)) + 1, this.ads < .5, ctx.cross); }
    x.fillStyle = '#0b0812'; x.fillRect(0, 0, w, bar); x.fillRect(0, h - bar, w, bar); const y = Math.max(3, bar / 2 - 7);
    if (Math.sin(t * 7) > -.3) { x.fillStyle = '#ff3048'; x.beginPath(); x.arc(15, y + 7, 4, 0, 7); x.fill(); } text(x, 'REPLAY', 24, y, { s: 1.5, b: 1, col: '#fff', col2: '#ffd23c' }); text(x, this.phase === 'pov' ? 'YOUR VIEW' : 'SPECTATOR CAM', w - 10, y + 3, { align: 1, col: '#c9d6ea', col2: '#aeb6c4' }); text(x, `${key}: SKIP`, w - 10, h - bar / 2 - 5, { align: 1, col: '#c9d6ea', col2: '#aeb6c4', a: clamp((t - SHOW.skip) * 4) });
    const name = title(r.ids, 4) || (r.kills ? 'CLEAN KILL' : 'CLEAN HIT'); text(x, name, 10, h - bar / 2 - 5, { col: '#fff', col2: q.col[1] });
    if (this.phase === 'free' && this.part === 'after' && this.ft > .12) { const o = this.ft - .12, z = 2.4 + Math.max(0, .14 - o) * 9, s = r.word || (r.level ? word(r.level, this.n) : r.kills ? 'GOT IT' : 'HIT'), Y = h * .1 + 8; text(x, s, cx, Y - (z - 2.4) * 4, { s: z, b: 1, align: .5, col: q.col[0], col2: q.col[1], a: clamp(o * 10) }); text(x, [shot.melee ? '' : `${Math.round(r.dist)}M`, r.kills > 1 ? `${r.kills} KILLS` : ''].filter(Boolean).join('   '), cx, Y + 25, { s: 1.3, align: .5, col: '#fff', col2: q.col[1], a: clamp(o * 6) }); }
    // Schräge Blende zwischen den Einstellungen, auch ganz am Anfang
    const n = this.next; this.tint = q.col[1]; this.band(x, w, h, n ? n.t / SHOW.wipe : .5 + t / SHOW.wipe);
  }
  // u: 0 bis .5 deckt das Bild zu, .5 bis 1 gibt es wieder frei
  band(x, w, h, u) { if (u < 0 || u >= 1) return; const sl = h * .5, W = w + sl * 2, a = -sl + (u < .5 ? 0 : (u - .5) * 2 * W), b = -sl + (u < .5 ? u * 2 * W : W); for (const [c, o] of [[this.tint, 14], ['#0b0812', 0]]) { x.fillStyle = c; x.beginPath(); x.moveTo(a - o + sl, 0); x.lineTo(b + o + sl, 0); x.lineTo(b + o, h); x.lineTo(a - o, h); x.fill(); } }
  // Zurück im Spiel öffnet sich die Blende
  tail(x, w, h, rd) { if (this.on || !(this.left > 0)) return; this.band(x, w, h, 1 - this.left / SHOW.wipe); this.left -= rd; }
}
