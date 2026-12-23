// Grundgerüst der Bosse (eigene Angriffe je Welt: bosses.js). Ein Riese, der langsam läuft und seine Angriffe in fester Reihenfolge ansagt, damit man sie lernen kann.
// Sprung (rote Marke, Druckwelle zum Drüberspringen), Steinhagel (Kreise am Boden), Sturmlauf (rote Bahn, zur Seite weg)
// und unter halbem Leben zusätzlich: Verstärkung rufen, zwei Druckwellen, mehr Steine.
import * as THREE from 'three'; import { Enemy, SKINS, dye } from '../fps/enemy.js'; import { arc, fits, girth, wall } from '../fps/walk.js'; import { sfx } from '../core/audio.js'; import { BOSSES, MOVES, dressBoss, bossFor } from './bosses.js';
export { bossFor };
// gap: Pause zwischen zwei Angriffen. LOCK: So lange vor dem Einschlag bleibt eine Marke stehen, bis dahin läuft sie dorthin mit, wo der Spieler gleich ist.
export const LEAP = { wind: .85, fly: .95, high: 5, hit: 3.2, wave: 10, range: 17, gap: 2.4 }, LOCK = .55;
export const ROCKS = { wind: 1.25, step: .18, hit: 2.5, n: 8 }, CHARGE = { wind: 1, speed: 22, len: 32, hit: 2.8, lock: .35 }, SUMMON = { wind: .9, n: 3 };
export const PLAN = ['leap', 'rocks', 'charge'], ANGRY = ['leap', 'rocks', 'summon', 'charge'];
// Tricks taumeln ihn: Voller Balken = er liegt DOWN Sekunden wehrlos am Boden. fill: Anteil am Leben mal Trick-Bonus
export const STAGGER = { fill: 3.2, down: 3.5, soak: 1.35 };
// Zwei Bosse zugleich: Angriffe über die ganze Arena nie gleichzeitig, und während des Sturms mit den sicheren Kreisen greift der andere gar nicht an
const WIDE = ['laser', 'arms', 'sectors', 'grid', 'spiral', 'hover'];
export const clash = (a, b) => !!b && (a === 'nova' || b === 'nova' || (WIDE.includes(a) && WIDE.includes(b)));

// Ring am Boden, der dem Gelände folgt
const N = 56;
class Ring {
  constructor(scene, color) {
    const ix = []; for (let i = 0; i < N; i++) { const a = i * 2, b = (i + 1) % N * 2; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    this.g = new THREE.BufferGeometry().setIndex(ix).setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    this.m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.scene = scene;
  }
  // flat: Breite am Boden, tall: Höhe der Wand
  set(world, c, r, flat, tall, a) {
    const P = this.g.attributes.position.array; for (let i = 0; i < N; i++) { const q = i / N * 6.283, s = Math.sin(q), k = Math.cos(q); for (const [o, R, y] of [[0, r, .08], [3, Math.max(0, r - flat), .08 + tall]]) { const x = c.x + s * R, z = c.z + k * R, h = world.heightAt(x, z); P[i * 6 + o] = x; P[i * 6 + o + 1] = (Math.abs(h - c.y) < 3 ? h : c.y) + y; P[i * 6 + o + 2] = z; } }
    this.g.attributes.position.needsUpdate = true; this.m.material.opacity = a; this.m.visible = a > .01;
  }
  remove() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
export class Boss extends Enemy {
  constructor(scene, p, hp, skin, hooks = {}) { super(scene, p.x, p.y, p.z, hp, skin); const D = this.def = BOSSES[this.skin.look] || {}; this.look = this.skin.look; this.hz = hooks.hz; this.col = D.col || '#ffb04a'; this.shot = D.shot; this.home = { ...p }; this.combo = []; this.daze = this.down = 0; dye(this.mat, this.skin); dressBoss(this, this.look); this.hooks = hooks; this.next = 2; this.hitY = 4.4; this.vx = this.vz = 0; this.tossed = false; this.leap = null; this.act = null; this.turnNo = 0; this.waves = []; this.rocks = []; this.mark = new Ring(scene, '#ff3020'); this.rings = [new Ring(scene, '#ffb04a'), new Ring(scene, '#ffb04a')];
    this.spots = Array.from({ length: ROCKS.n + 3 }, () => new Ring(scene, '#ff3020')); this.stone = new THREE.IcosahedronGeometry(1.1, 0); this.stoneMat = new THREE.MeshLambertMaterial({ color: '#8f8478', flatShading: true }); this.boulders = this.spots.map(() => { const m = new THREE.Mesh(this.stone, this.stoneMat); m.visible = false; scene.add(m); return m; });
    this.lane = new THREE.Mesh(new THREE.BoxGeometry(CHARGE.hit * 2, .06, 1), new THREE.MeshBasicMaterial({ color: '#ff3020', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.lane.visible = false; scene.add(this.lane); }
  get angry() { return this.hp < this.max * (this.def.rage ? .7 : .5); }
  // Merkt sich, wie schnell und wohin der Spieler läuft. Ein Sprung über 3 m in einem Bild ist ein Respawn oder die Strohpuppe.
  watch(dt, pl, world) { const o = this.at0; this.world = world; if (o && dt > 0) { let x = (pl.x - o.x) / dt, z = (pl.z - o.z) / dt; const l = Math.hypot(x, z), far = Math.hypot(pl.x - o.x, pl.z - o.z) > 3; if (far) this.vx = this.vz = 0; else { if (l > 12) { x *= 12 / l; z *= 12 / l; } const q = 1 - Math.exp(-9 * dt); this.vx += (x - this.vx) * q; this.vz += (z - this.vz) * q; } } this.at0 = { x: pl.x, y: pl.y, z: pl.z }; }
  // Wo der Spieler in t Sekunden ist, wenn er so weiterläuft. Nie im Fels, lieber etwas kürzer.
  lead(t) { const o = this.at0 || this.p, W = this.world, g = W.heightAt(this.p.x, this.p.z); for (const k of [1, .75, .5, .25, 0]) { const x = o.x + this.vx * t * k, z = o.z + this.vz * t * k, y = W.heightAt(x, z); if (!k || Math.abs(y - g) < 3.3) return { x, z, y: Math.abs(y - g) < 3.3 ? y : g }; } }
  leadA(t) { const q = this.lead(t); return Math.atan2(q.x - this.p.x, q.z - this.p.z); }
  // Der Endboss hat eine dritte Phase
  get plan() { const D = this.def, own = this.hz && D.plan; if (!own) return this.angry ? ANGRY : PLAN; return D.rage && this.hp < this.max * .35 ? D.rage : this.angry ? D.angry : D.plan; }
  ray(o, d, pad, far) { return this.under ? null : super.ray(o, d, pad, far); }
  // tricks: Treffer mit Trick-Bonus bringen ihn ins Taumeln, langsame und schnelle Waffen gleich stark
  stagger(dmg, tricks) { if (this.down > 0 || this.under) return false; const b = tricks.reduce((s, t) => s + (t.id === 'first' ? 0 : t.b), 0); this.daze += dmg / this.max * Math.min(4, b) * STAGGER.fill; if (this.daze < 1) return false; this.daze = 0; this.halt(); this.down = STAGGER.down; return true; }
  // Bricht jeden Angriff ab und räumt seine Marken weg
  halt() { const A = this.act; if (A && MOVES[A.kind]?.off) MOVES[A.kind].off(this, A); this.act = this.leap = null; this.combo = []; this.lane.visible = this.mark.m.visible = false; this.waves = []; for (const r of this.rocks) { this.spots[r.slot].m.visible = this.boulders[r.slot].visible = false; } this.rocks = []; const keep = this.sats || []; if (this.hz) { for (const o of keep) o.src = null; this.hz.clear(this); for (const o of keep) o.src = this; } this.next = 1.2; this.st = 'chase'; }
  onDeath() { this.gone = true; this.sats = null; this.hz?.clear(this); }
  // Gerade mitten in einem Angriff, dann darf ihn niemand versetzen
  get busy() { return !!(this.leap || this.act || this.down > 0); }
  // Jeder Spezialangriff hat seine eigene Haltung, sonst stünde der Boss die ganze Zeit in der Ausholpose der Gegner
  pose(rdt) { super.pose(rdt); if (!this.skin.pose) this.g.scale.multiplyScalar(this.skin.scale); this.mesh.visible = !this.under; for (const m of this.gear || []) m.visible = !this.under; if (this.mound) this.mound.visible = !!this.under; this.g.rotation.z = 0; if (!this.skin.pose) this.g.rotation.x = 0;
    if (this.down > 0) { const q = Math.min(1, (STAGGER.down - this.down) * 5, this.down * 3), w = Math.sin(this.t * 9) * .12; this.j.body.rotation.x = .5 * q; this.j.head.rotation.set(.35 * q, Math.sin(this.t * 3) * .5, w); this.j.al.rotation.set(.2, 0, -.3 + w); this.j.ar.rotation.set(.2, 0, .3 + w); if (this.j.ll) { this.j.ll.rotation.x = this.j.lr.rotation.x = -1.25 * q; this.j.kl.rotation.x = this.j.kr.rotation.x = 1.7 * q; } this.g.position.y -= .42 * this.skin.scale * q * (this.j.ll ? 1 : .2); return; }
    const A = this.act, L = this.leap; if (!A && !L) return; const j = this.j, t = this.t, k = Math.min(1, (A || L).t / .3);
    const to = (o, key, v) => { o[key] += (v - o[key]) * k; }, arms = (x, z) => { to(j.al.rotation, 'x', x); to(j.ar.rotation, 'x', x); to(j.al.rotation, 'z', -z); to(j.ar.rotation, 'z', z); }, legs = (hip, knee) => { if (!j.ll) return; to(j.ll.rotation, 'x', hip); to(j.lr.rotation, 'x', hip); to(j.kl.rotation, 'x', knee); to(j.kr.rotation, 'x', knee); };
    const body = (x, head) => { to(j.body.rotation, 'x', x); to(j.head.rotation, 'x', head); };
    if (L) { const u = (L.t - LEAP.wind) / LEAP.fly;
      if (u < 0) { arms(.9, .45); body(.4, -.3); legs(-.45, .9); }  // duckt sich und holt nach hinten aus
      else { const hit = Math.max(0, (u - .65) / .35); arms(-3 + hit * 2.3, .4); body(-.25 + hit * .75, -.2); legs(-.7 * (1 - hit), 1.3 * (1 - hit) + .2); } }  // Arme hoch, vor dem Aufprall nach unten
    else if (A.kind === 'rocks') { arms(-2.85 + Math.sin(t * 14) * .3, .45); body(-.2, -.12); }  // trommelt die Steine vom Himmel
    else if (A.kind === 'charge') { arms(1.05, .5); body(.45, -.3); if (A.t < CHARGE.wind && j.lr) j.lr.rotation.x = Math.sin(t * 16) * .55; }  // scharrt, dann Kopf voran
    else if (MOVES[A.kind]) { const m = MOVES[A.kind]; arms(m.arm[0] + Math.sin(t * 11) * .1, m.arm[1]); body(m.lean, -m.lean * .6 - .1); if (m.spin) { this.spin = (this.spin || 0) + rdt * 2.2 * k; this.g.rotation.y += Math.sin(this.spin * 2) * .35; } }
    else { arms(-2.1 + Math.sin(t * 20) * .12, 1); body(-.25, -.2); } }  // brüllt die Wachen herbei
  // Lässt sich nicht wegschieben oder unterbrechen, der Bauch wackelt trotzdem
  react(d, power, head) { this.flash = .05 + power * .03; this.bv += 5 + power * 6; this.sv -= 1 + power * 2; this.hv -= (head ? 9 : 3) * (1 + power); }
  update(dt, pl, world, mode, all, onAtk) {
    const p = this.p, fight = mode === 'angriff', dist = Math.hypot(pl.x - p.x, pl.z - p.z);
    this.watch(dt, pl, world); this.sky = Math.max(0, Math.min(3, (this.sky || 0) + (pl.y - world.heightAt(pl.x, pl.z) > 1 ? dt : -dt * .5))); this.blast(dt, pl, world, onAtk); this.fallRocks(dt, pl, world, onAtk);
    if (this.sats) { this.sats = this.sats.filter(o => this.hz.orbs.includes(o)); for (const o of this.sats) { const a = this.t * 1.1 + o.i * 1.571; o.x = p.x + Math.sin(a) * 3.3; o.z = p.z + Math.cos(a) * 3.3; o.y = p.y + 2.2 + Math.sin(this.t * 2 + o.i) * .4; } }
    this.gong = (this.gong || 0) - dt; this.soak = this.down > 0 ? STAGGER.soak : this.sats?.length ? .2 : 1; this.trip = this.down;
    if (this.down > 0) { this.down -= dt; this.hold(dt); if (p.y > world.heightAt(p.x, p.z)) p.y = Math.max(world.heightAt(p.x, p.z), p.y - 14 * dt); return; }
    if (this.leap) return this.jump(dt, pl, world, onAtk);
    if (this.act && MOVES[this.act.kind]) { const A = this.act; A.t += dt; this.hold(dt); if (!MOVES[A.kind].spin && A.kind !== 'roots') this.face(pl.x - p.x, pl.z - p.z, dt); this.st = 'wind'; this.tm = .2; if (MOVES[A.kind].step(this, A, dt, pl, world) && this.act === A) { if (A.kind === 'toss') { this.act = null; this.st = 'chase'; this.next = Math.max(.4, this.next); } else this.end(.2); } return; }
    if (this.act) return this.act.kind === 'rocks' ? this.hurl(dt, pl) : this[this.act.kind](dt, pl, world, onAtk);
    if (fight && this.age > 1) this.next -= dt * (this.pace || 1);
    if (fight && this.st === 'chase' && this.next <= 0) { if (this.hooks.wait?.(this, this.combo[0] || this.plan[this.turnNo % this.plan.length])) this.next = .3; else if (this.start(pl, world, dist)) return; else this.next = 1; }
    // Zwischen zwei Angriffen wirft er einmal gezielt, auch auf Spieler in der Luft und an der Wand
    if (fight && this.hz && !this.tossed && !this.combo.length && this.st === 'chase' && this.next > .3 && this.age > 1.5 && dist > 5 && !this.hooks.wait?.(this, 'toss')) { this.tossed = true; this.act = { kind: 'toss', t: 0 }; MOVES.toss.begin(this, this.act, pl, world); this.st = 'wind'; this.tm = .2; return; }
    super.update(dt, pl, world, mode, all, onAtk);
  }
  start(pl, world, dist) {
    this.tossed = false; const plan = this.plan, more = this.combo.length ? 0 : 1; let kind = this.combo.shift() || plan[this.turnNo % plan.length]; if (kind === 'rush') { this.combo = ['charge', 'charge']; kind = 'charge'; }
    if (MOVES[kind]) { const A = { kind, t: 0 }; this.turnNo += more; if (MOVES[kind].begin(this, A, pl, world) === false) return false; this.act = A; this.st = 'wind'; this.tm = .2; sfx.roar(.7); return true; }
    if (kind === 'leap') { const to = this.landing(this.lead(LEAP.wind + LEAP.fly), world) || this.landing(pl, world); if (!to) { this.turnNo++; return false; } this.leap = { t: 0, from: null, to }; sfx.roar(.55); }
    else if (kind === 'rocks') { this.act = { kind, t: 0 }; this.drop(pl, world); sfx.roar(.8); }
    else if (kind === 'charge') { const l = dist || 1; this.act = { kind, t: 0, locked: false, dx: (pl.x - this.p.x) / l, dz: (pl.z - this.p.z) / l, run: 0, hit: false }; sfx.roar(.55); }
    else { this.act = { kind, t: 0, done: false }; sfx.roar(1); }
    this.turnNo += more; this.st = 'wind'; this.tm = .2; return true;
  }
  end(pause = 0) { this.act = null; this.st = 'rec'; this.tm = .8; this.next = this.combo.length ? .15 : LEAP.gap - (this.angry ? .9 : 0) + pause; this.mx = this.mz = 0; }
  // Körper bewegt sich während eines Angriffs nicht von selbst
  hold(dt) { this.age += dt; this.t += dt; this.go *= Math.exp(-9 * dt); this.springs(dt); }
  face(x, z, dt) { const a = Math.atan2(x, z) - this.yaw; this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-7 * dt)); }
  // Steinhagel: jeder dritte Stein läuft mit dem Spieler mit und bleibt LOCK Sekunden vor dem Einschlag stehen, der Rest fällt rundherum
  drop(pl, world) {
    const n = ROCKS.n + (this.angry ? 3 : 0), c = this.lead(1.2), turn = Math.random() * 6.283;
    for (let i = 0; i < n; i++) { const a = turn + i * 2.4, aim = i % 3 === 0, d = aim ? 0 : 3.5 + (i % 4) * 1.8, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, y = world.heightAt(x, z); this.rocks.push({ x, y: Math.abs(y - pl.y) < 4 ? y : pl.y, z, t: 0, at: ROCKS.wind + i * ROCKS.step, slot: i, aim, locked: !aim, done: false }); }
  }
  // Der Boss reißt die Arme hoch, bis der letzte Stein gelandet ist
  hurl(dt, pl) { this.act.t += dt; this.hold(dt); this.face(pl.x - this.p.x, pl.z - this.p.z, dt); this.st = 'wind'; this.tm = .2; if (!this.rocks.length) this.end(); }
  fallRocks(dt, pl, world, onAtk) {
    for (const r of this.rocks) { r.t += dt; const ring = this.spots[r.slot], stone = this.boulders[r.slot], left = r.at - r.t; if (!r.locked) { if (left > LOCK) Object.assign(r, this.lead(left)); else r.locked = true; }
      if (left > 0) { ring.set(world, r, ROCKS.hit, .35, 0, .35 + .4 * (r.t / r.at) + .15 * Math.sin(r.t * 20)); stone.visible = left < .4; stone.position.set(r.x, r.y + .6 + left * 45, r.z); stone.rotation.set(r.t * 7, r.slot, r.t * 5); continue; }
      r.done = true; ring.m.visible = stone.visible = false; this.hooks.crash?.(r); if (Math.hypot(pl.x - r.x, pl.z - r.z) < ROCKS.hit && pl.y - r.y < 9) onAtk(this); }
    this.rocks = this.rocks.filter(r => !r.done);
  }
  charge(dt, pl, world, onAtk) {
    const A = this.act, p = this.p; A.t += dt; this.hold(dt); this.face(A.dx, A.dz, dt);
    // Er zielt beim Scharren mit und legt sich kurz vor dem Loslaufen fest
    if (A.t < CHARGE.wind - CHARGE.lock) { const q = this.lead(CHARGE.wind - A.t + Math.hypot(pl.x - p.x, pl.z - p.z) / CHARGE.speed), l = Math.hypot(q.x - p.x, q.z - p.z); if (l > .5) { A.dx = (q.x - p.x) / l; A.dz = (q.z - p.z) / l; } } else A.locked = true;
    if (A.t < CHARGE.wind) { this.st = 'wind'; this.tm = .2; const L = CHARGE.len; this.lane.visible = true; this.lane.scale.z = L; this.lane.position.set(p.x + A.dx * L / 2, p.y + .12, p.z + A.dz * L / 2); this.lane.rotation.y = Math.atan2(A.dx, A.dz); this.lane.material.opacity = .25 + .2 * Math.sin(A.t * 22); return; }
    this.lane.visible = false; this.st = 'chase'; this.go = 1; const step = CHARGE.speed * dt, x = p.x + A.dx * step, z = p.z + A.dz * step, h = world.heightAt(x, z);
    if (A.run >= CHARGE.len || Math.abs(h - p.y) > 1.2 || world.isVoid?.(x, z) || wall(world, x, z, p.y, girth(this), 1.2)) { this.sv = -7; this.bv += 12; this.hooks.slam?.(p); sfx.slam(); return this.end(.6); }
    p.x = x; p.z = z; p.y = h; A.run += step; if (!A.hit && Math.hypot(pl.x - x, pl.z - z) < CHARGE.hit && Math.abs(pl.y - p.y) < this.hitY) { A.hit = true; onAtk(this); }
  }
  summon(dt) { const A = this.act; A.t += dt; this.hold(dt); this.st = 'wind'; this.tm = .2; if (!A.done && A.t > SUMMON.wind) { A.done = true; this.hooks.summon?.(SUMMON.n); } if (A.t > SUMMON.wind + .5) this.end(); }
  // Ziel ist die Stelle, an der der Spieler bei der Landung sein wird, höchstens 24 m weit. Beim Absprung steht es fest.
  landing(pl, world) { const p = this.p, k = Math.min(1, 24 / (Math.hypot(pl.x - p.x, pl.z - p.z) || 1)), x = p.x + (pl.x - p.x) * k, z = p.z + (pl.z - p.z) * k, y = world.heightAt(x, z); if (Math.abs(y - p.y) >= 14 || !fits(world, x, z, y, girth(this))) return null; const to = { x, y, z }; to.high = arc(world, p, to, LEAP.high, girth(this), 16); return to.high ? to : null; }
  jump(dt, pl, world, onAtk) {
    const L = this.leap, p = this.p; this.age += dt; this.t += dt; L.t += dt; if (L.t < LEAP.wind) L.to = this.landing(this.lead(LEAP.wind - L.t + LEAP.fly), world) || L.to; L.locked = L.t >= LEAP.wind; this.go *= Math.exp(-9 * dt); this.springs(dt);
    const a = Math.atan2(L.to.x - p.x, L.to.z - p.z) - this.yaw; if (Math.hypot(L.to.x - p.x, L.to.z - p.z) > .5) this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-7 * dt));
    this.mark.set(world, L.to, LEAP.hit, .5, 0, .45 + .4 * Math.sin(L.t * 22));
    if (L.t < LEAP.wind) { this.st = 'wind'; this.tm = .2; this.sq += (-.22 - this.sq) * (1 - Math.exp(-10 * dt)); return; }
    if (!L.from) { L.from = { ...p }; this.sv = 5; sfx.leap(); }
    const u = Math.min(1, (L.t - LEAP.wind) / LEAP.fly); p.x = L.from.x + (L.to.x - L.from.x) * u; p.z = L.from.z + (L.to.z - L.from.z) * u; p.y = L.from.y + (L.to.y - L.from.y) * u + (L.to.high || LEAP.high) * 4 * u * (1 - u);
    if (u < 1) return; p.y = L.to.y; this.leap = null; this.mark.m.visible = false; this.vy = 0; this.sv = -9; this.bv += 16; this.st = 'rec'; this.tm = 1.1; this.next = LEAP.gap - (this.angry ? .9 : 0); this.mx = this.mz = 0;
    this.waves = [{ c: { ...L.to }, r: 1.5 }]; if (this.angry) this.waves.push({ c: { ...L.to }, r: 1.5 - LEAP.wave * .75 });
    sfx.slam(); this.hooks.slam?.(L.to); if (Math.hypot(pl.x - p.x, pl.z - p.z) < LEAP.hit && Math.abs(pl.y - p.y) < this.hitY) { onAtk(this); this.waves.forEach(w => { w.hit = w.r > 0; }); }
  }
  // Druckwelle trifft nur, wer am Boden steht, wenn sie vorbeikommt
  blast(dt, pl, world, onAtk) {
    this.rings.forEach((R, i) => { const w = this.waves[i]; if (!w || w.r >= LEAP.range) { R.m.visible = false; return; } const r0 = w.r; w.r += LEAP.wave * dt; if (w.r < .5) { R.m.visible = false; return; }
      R.set(world, w.c, w.r, .5, .7, Math.min(.85, (LEAP.range - w.r) * .3)); const d = Math.hypot(pl.x - w.c.x, pl.z - w.c.z);
      if (!w.hit && d > r0 - .35 && d <= w.r + .2) { const h = world.heightAt(pl.x, pl.z); if (pl.y - h < .35 && Math.abs(pl.y - w.c.y) < 2.5) { w.hit = true; onAtk(this); } } });
  }
  springs(dt) { this.bv += (-this.bl * 190 - this.bv * 6.5) * dt; this.bl = Math.max(-.7, Math.min(.8, this.bl + this.bv * dt)); this.sv += (-this.sq * 420 - this.sv * 17) * dt; this.sq = Math.max(-.45, Math.min(.35, this.sq + this.sv * dt)); this.hv += (-this.hx * 260 - this.hv * 13) * dt; this.hx = Math.max(-.9, Math.min(.6, this.hx + this.hv * dt)); this.stun = 0; }
  remove() { this.gone = true; for (const m of this.gear || []) m.geometry.dispose(); super.remove(); for (const r of [this.mark, ...this.rings, ...this.spots]) r.remove(); for (const m of this.boulders) this.scene.remove(m); this.scene.remove(this.lane); this.lane.geometry.dispose(); this.lane.material.dispose(); this.stone.dispose(); this.stoneMat.dispose(); }
}
