import { OUT } from '../maps/mapdata.js';
// First-Person-Steuerung auf dem Höhenraster. Shift/C = Rutschen (Strg wird vermieden, weil Strg+W den Tab schließt).
export class Input {
  constructor(el) { this.k = new Set(); this.pressed = new Set(); this.dx = this.dy = 0; this.m = [false, false, false]; this.el = el; this.sens = .0022;
    addEventListener('keydown', e => { if (e.target.matches?.('input:not([type=range]),select,textarea')) return; if (this.locked && (['Space', 'Tab', 'KeyF', 'Slash', 'Quote'].includes(e.code) || (this.map?.[e.code] && !e.ctrlKey))) e.preventDefault(); this.down(e.code, e.repeat); });
    addEventListener('keyup', e => this.k.delete(this.as(e.code))); addEventListener('blur', () => this.clear());
    addEventListener('mousemove', e => { if (this.locked && Math.abs(e.movementX) < 400) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('mousedown', e => { if (this.locked) { if (e.button > 2) { e.preventDefault(); return this.down('Mouse' + (e.button + 1)); } this.m[e.button] = this.toggleAim && e.button === 2 ? !this.m[2] : true; if (e.button === 0) this.pressed.add('Fire'); } }); addEventListener('mouseup', e => { if (e.button > 2) this.k.delete(this.as('Mouse' + (e.button + 1))); else if (!this.toggleAim || e.button !== 2) this.m[e.button] = false; }); el.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.clear(); this.onLock?.(this.locked); }); }
  // Belegung: map übersetzt die gedrückte Taste in den festen Code der Aktion (game/settings.js)
  as(code) { return this.map?.[code] ?? code; } down(code, again) { const c = this.as(code); if (!c) return; if (!again) this.pressed.add(c); this.k.add(c); }
  get locked() { return document.pointerLockElement === this.el || !!this.fake; }
  clear() { this.k.clear(); this.pressed.clear(); this.m = [false, false, false]; this.dx = this.dy = 0; }
  lock() { const p = this.el.requestPointerLock?.(); p?.catch?.(() => {}); } hit(c) { return this.pressed.has(c); } end() { this.pressed.clear(); this.dx = this.dy = 0; }
}
// Lauftempo in Metern pro Sekunde
export const RUN = 7.5;
// Wandsprung. near: so weit reicht der Fuß zur Wand (m), coy: so lange nach der Wand zählt er noch (s), rise: so hoch kommt man an EINER Wand (m),
// out: Schub weg von der Wand beim Entlangspringen, far: Schub hinüber zur anderen Seite, max: höchstes Tempo der Kette,
// chain: so viele Wandsprünge gehen hintereinander, bis man wieder den Boden berührt. fresh: so viele davon mit voller Kraft, danach verliert jeder um fade.
export const WALL = { near: .8, coy: .24, cd: .42, rise: 3.6, out: 4.4, far: 8.4, up: 9.2, max: 17, chain: 6, fresh: 3, fade: .16 };
const approach = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export class Player {
  constructor(world) { this.world = world; this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = this.pitch = 0; this.r = .42; this.ground = true; this.coy = 0; this.buf = 0; this.slide = 0; this.slideCd = 0; this.eye = 1.65; this.stepY = 0; this.bob = 0; this.bobAmt = 0; this.dip = 0; this.dipV = 0; this.tilt = 0; this.safe = null; this.safeT = 0; this.speed = RUN; this.ev = []; this.wall = this.lastWall = null; this.kicked = this.launched = false; this.kickT = 0; this.slideLong = this.grip = 1; this.jumps = this.left = 0; this.high = this.hop = this.soap = this.airy = this.glide = this.moon = this.dashes = this.dash = 0; this.hook = this.mantle = null; this.rail = this.stunt = null; this.iced = false; this.fell = this.railCd = 0; this.touch = this.hug = this.perch = null; this.kicks = this.kickCd = this.chain = 0; }
  spawn(x, y, z, yaw = 0) { Object.assign(this.pos, { x, y, z }); this.vel = { x: 0, y: 0, z: 0 }; this.yaw = yaw; this.pitch = 0; this.safe = { x, y, z }; this.stepY = 0; this.wall = this.lastWall = this.hook = this.mantle = this.rail = this.stunt = this.touch = this.hug = this.perch = null; this.kicks = this.chain = 0; }
  // Ability Sky Leap: senkrecht nach oben, der Schwung zur Seite bleibt
  leap() { this.rail = null; this.chain = 0; this.vel.y = 18; this.ground = false; this.coy = this.buf = this.slide = 0; this.wall = this.hook = this.mantle = null; this.launched = true; }
  // Ability Grappling Hook: zieht zum Ankerpunkt, Leertaste lässt früher los
  grapple(a) { this.rail = null; this.chain = 0; this.hook = { x: a.x, y: a.y, z: a.z, t: 0, best: 1e9, stuck: 0 }; this.mantle = null; this.vel.y = Math.max(this.vel.y, 6); this.ground = false; this.coy = this.slide = 0; this.wall = this.lastWall = null; this.launched = true; }
  pull(dt) { const h = this.hook, p = this.pos, v = this.vel, dx = h.x - p.x, dy = h.y + .6 - p.y, dz = h.z - p.z, d = Math.hypot(dx, dy, dz) || 1; h.t += dt; if (d < h.best - .3) { h.best = d; h.stuck = 0; } else h.stuck += dt;
    // Am Ziel oder hängen geblieben: Schubs nach oben und kurz weiter Richtung Anker, damit man über die Kante kommt
    if (d < 1.6 || h.stuck > .25 || h.t > 1.8) { const l = Math.hypot(dx, dz) || 1; this.hook = null; v.x *= .4; v.z *= .4; v.y = Math.max(v.y, 11); this.mantle = { x: dx / l * 6, z: dz / l * 6, t: .4 }; return; }
    v.x = approach(v.x, dx / d * 26, 12, dt); v.y = approach(v.y, dy / d * 26, 12, dt); v.z = approach(v.z, dz / d * 26, 12, dt); }
  // Gibt eine Wand hier Halt? Nur echter Fels, der hoch genug ist. An der unsichtbaren Wand darüber und am Ende der Karte rutscht man ab.
  holds(x, z) { const h = this.world.heightAt(x, z); return h > this.pos.y + 1.5 && h < OUT; }
  // Unsichtbare Wand über dem Rand der Karte
  barred(x, z) { return !!this.world.barred?.(x, z); }
  // Hohe Wand in Reichweite? Liefert die Richtung weg von ihr.
  wallAt(reach = .42) { const p = this.pos, r = this.r + reach; let nx = 0, nz = 0; for (let i = 0; i < 16; i++) { const c = Math.cos(i * .3927), q = Math.sin(i * .3927); if (this.holds(p.x + c * r, p.z + q * r)) { nx -= c; nz -= q; } } const l = Math.hypot(nx, nz); return l > .3 ? { x: nx / l, z: nz / l } : null; }
  // Wall-Run: startet in der Luft neben einer hohen Wand, wenn man vorwärts läuft. Wird mit der Zeit langsamer und sackt ab.
  wallRun(dt, f) { const v = this.vel, w = this.wall; if (this.ground) { this.wall = this.lastWall = this.touch = this.hug = this.perch = null; this.kicks = this.chain = 0; return; } const near = this.wallAt(WALL.near), n = near && (f > 0 || w) ? this.wallAt() : null;
    // Wand in Reichweite merken: Von ihr kann man sich abstoßen, auch kurz danach und ohne Wall-Run
    if (near) this.touch = { n: near, t: WALL.coy }; else if (this.touch && (this.touch.t -= dt) <= 0) this.touch = null;
    // m: gemittelte Wandrichtung. Biegt die Wand scharf ab, fliegt man geradeaus weiter statt um das Ende herum.
    if (w && n) { const k = Math.min(1, dt * 3); w.m.x += (n.x - w.m.x) * k; w.m.z += (n.z - w.m.z) * k; }
    if (w) { w.t += dt; w.s -= (1.2 + w.t * 3) * dt / this.grip; w.vy -= (2.2 + w.t * 5) * dt / this.grip; if (!n || f <= 0 || w.s < 3.4 || n.x * w.n.x + n.z * w.n.z < .5 || n.x * w.m.x + n.z * w.m.z < .86 * Math.hypot(w.m.x, w.m.z) || (w.t > .1 && Math.hypot(v.x, v.z) < w.s * .4)) { this.lastWall = w.n; this.wall = null; this.touch ||= { n: w.n, t: WALL.coy }; if (n) { v.x += n.x * 2; v.z += n.z * 2; } return; } w.n = n; v.x = -n.z * w.dir * w.s - n.x; v.z = n.x * w.dir * w.s - n.z; v.y = w.vy; return; }
    if (!n || (this.kickCd > 0 && n.x * this.kickN.x + n.z * this.kickN.z > .5) || v.y < -16 || v.y > 10 || Math.hypot(v.x, v.z) < 3.6 || (this.lastWall && n.x * this.lastWall.x + n.z * this.lastWall.z > .75) || this.pos.y - this.world.heightAt(this.pos.x, this.pos.z) < .45) return; const a = -n.z * v.x + n.x * v.z; if (Math.abs(a) < 2.8) return;
    this.mount(n); this.wall = { n, m: { ...n }, dir: Math.sign(a), s: Math.max(10, Math.min(WALL.max, Math.abs(a) + 1.5)), vy: Math.min(Math.max(3, Math.min(5.5, v.y * .55 + 1.5)), Math.max(-1.5, this.room() * 3)), t: 0 }; this.slide = 0; this.hug = null; this.ev.push('wallrun'); }
  // Nach einem Absprung zählt dieselbe Wand erst nach einer kurzen Pause wieder, eine andere sofort
  canKick() { if (this.chain >= WALL.chain) return false; const n = (this.wall || this.touch)?.n, k = this.kickN; return this.kickCd <= 0 || (!!n && this.kickCd < WALL.cd - .1 && n.x * k.x + n.z * k.z < .5); }
  // An einer Wand geht es beliebig weit entlang, aber nur WALL.rise Meter hoch. perch merkt sich, wo man an sie kam. Hoch hinaus geht es von Wand zu Wand.
  mount(n) { const q = this.perch; if (!q || n.x * q.n.x + n.z * q.n.z < .7) this.perch = { n, y: this.pos.y }; }
  room() { return this.perch.y + WALL.rise - this.pos.y; }
  // Steht gegenüber noch eine hohe Wand, zu der man hinüberspringen kann?
  across(n, dx, dz) { const p = this.pos; for (let d = 1.6; d < 7.5; d += .5) if (this.holds(p.x + (n.x + dx * .8) * d, p.z + (n.z + dz * .8) * d)) return true; return false; }
  // Abstoßen. (wx, wz): Richtung der Tasten. Ohne Gegenlenken geht es an der Wand weiter, mit Lenken nach außen in den Raum.
  wallKick(wx, wz) {
    const w = this.wall, n = w ? w.n : this.touch.n, v = this.vel, tx = -n.z, tz = n.x, go = Math.hypot(wx, wz) > .1, look = wx * tx + wz * tz, out = wx * n.x + wz * n.z, tired = Math.max(0, ++this.chain - WALL.fresh), power = 1 - tired * WALL.fade; let a = w ? w.dir * w.s : v.x * tx + v.z * tz; if (!w && go && Math.abs(look) > .3 && a * look < 9) a = Math.sign(look) * Math.max(Math.abs(a), 9 * Math.abs(look));
    const dir = Math.sign(a) || 1, s = Math.abs(a) < 2 ? Math.abs(a) : tired ? Math.max(5.5, Math.abs(a) * .92) : Math.max(Math.abs(a), Math.min(WALL.max, Math.abs(a) + 1.4)), over = this.across(n, tx * dir, tz * dir), push = Math.max(over ? 7.5 : WALL.out, WALL.out + (WALL.far - WALL.out) * Math.min(1, Math.max(0, out) * 1.6), s < 5 ? 6.5 : 0);
    v.x = tx * dir * s + n.x * push; v.z = tz * dir * s + n.z * push; this.mount(n); v.y = Math.min(WALL.up, Math.sqrt(52 * Math.max(.8, this.room()))) * power; this.hug = !over && s > 5 && out < .3 ? { n, t: 1 } : null; this.wall = this.lastWall = this.touch = null; this.kickCd = WALL.cd; this.kickN = n; this.kicked = true; this.kicks++; this.slide = 0; this.buf = this.coy = 0; this.ev.push('walljump'); }
  // Nach dem Abstoßen zieht es einen sanft an dieselbe Wand zurück, solange man nicht wegsteuert
  cling(dt, wx, wz) { const h = this.hug, v = this.vel; if ((h.t -= dt) <= 0 || !(wx || wz) || wx * h.n.x + wz * h.n.z > .35) { this.hug = null; return; } if (h.t > .9) return; const q = v.x * h.n.x + v.z * h.n.z, add = Math.min(24 * dt, Math.max(0, q + 4.5)); v.x -= h.n.x * add; v.z -= h.n.z * add; }
  // Von einer Schiene oder einem Stoß doch über den Rand geraten: zurück auf die nächste freie Stelle
  eject() { const p = this.pos, v = this.vel; for (let r = .5; r < 14; r += .5) for (let i = 0; i < 16; i++) { const x = p.x + Math.cos(i * .3927) * r, z = p.z + Math.sin(i * .3927) * r; if (this.barred(x, z) || this.world.isVoid?.(x, z) || this.blocked(x, z)) continue; p.x = x; p.z = z; v.x = v.z = 0; return; } if (this.safe) Object.assign(p, this.safe); v.x = v.y = v.z = 0; }
  // Prüft 8 Punkte um den Spieler. Merkt sich dabei die Richtung weg von der Wand.
  blocked(x, z) { const r = this.r, s = this.pos.y + (this.ground ? .75 : .35); let nx = 0, nz = 0, hit = false; for (let i = 0; i < 8; i++) { const c = Math.cos(i * .7854), q = Math.sin(i * .7854); if (this.world.heightAt(x + c * r, z + q * r) > s || this.barred(x + c * r, z + q * r)) { hit = true; nx -= c; nz -= q; } } if (hit) { const l = Math.hypot(nx, nz) || 1; this.nx = nx / l; this.nz = nz / l; } return hit; }
  move(h) { const p = this.pos, v = this.vel; for (let k = 0; k < 3; k++) { if (!this.blocked(p.x + v.x * h, p.z + v.z * h)) { p.x += v.x * h; p.z += v.z * h; return; } const d = v.x * this.nx + v.z * this.nz; if (d < 0) { v.x -= this.nx * d * 1.01; v.z -= this.nz * d * 1.01; } const qx = p.x + v.x * h + this.nx * .03, qz = p.z + v.z * h + this.nz * .03; if (!this.blocked(qx, qz)) { p.x = qx; p.z = qz; return; } } v.x *= .5; v.z *= .5; if (this.blocked(p.x, p.z)) { p.x += this.nx * .05; p.z += this.nz * .05; } }
  floor(x, z) { const r = this.r * .8; let h = this.world.heightAt(x, z); for (const [a, b] of [[r, r], [-r, r], [r, -r], [-r, -r]]) { const v = this.world.heightAt(x + a, z + b); if (v > h && v <= this.pos.y + .75 && !this.barred(x + a, z + b)) h = v; } return h; }
  update(dt, inp) {
    this.ev.length = 0; const p = this.pos, v = this.vel, L = inp.locked;
    this.yaw -= inp.dx * inp.sens * (this.lookScale ?? 1); this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - inp.dy * (inp.flip || 1) * inp.sens * (this.lookScale ?? 1)));
    const k = c => L && inp.k.has(c), f = +k('KeyW') - +k('KeyS'), s = +k('KeyD') - +k('KeyA'), l = Math.hypot(f, s) || 1, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), wx = (-sn * f + cs * s) / l, wz = (-cs * f - sn * s) / l;
    if (this.rail) return this.ride(dt, L && inp.hit('Space'), s);
    const crouch = k('ShiftLeft') || k('KeyC'); this.slideCd -= dt; let sp = Math.hypot(v.x, v.z);
    if (this.ground && crouch && !this.slide && this.slideCd <= 0 && sp > 5) { this.slide = 1; const b = Math.max(sp, 12.5 * (1 + this.soap)) / sp; v.x *= b; v.z *= b; this.slideCd = .7; this.ev.push('slide'); }
    if (this.slide && (!crouch || (sp < 4 && this.ground))) this.slide = 0;
    if (L && inp.hit('Space')) this.buf = .18; this.buf -= dt; this.kickCd -= dt; this.coy = this.ground ? .1 : this.coy - dt;
    if (this.hook && this.buf > 0) { this.hook = null; v.y = Math.max(v.y, 9.6); this.buf = this.coy = 0; this.ev.push('jump'); }
    if (!this.hook) this.wallRun(dt, f); if (!this.hook && this.buf > 0 && this.coy <= 0 && this.canKick() && (this.wall || (this.touch && !this.mantle && p.y - this.world.heightAt(p.x, p.z) > .35))) this.wallKick(f || s ? wx : 0, f || s ? wz : 0); else if (L && inp.hit('Space') && this.chain >= WALL.chain && (this.wall || this.touch) && !this.left) this.ev.push('slip'); if (this.hug) this.cling(dt, f || s ? wx : 0, f || s ? wz : 0);
    const accel = this.ground ? (this.slide ? 6 : this.iced ? 26 : 72) : 22 * (1 + this.airy), max = this.speed * (this.iced ? 1.8 : 1);
    if (this.ground && !(this.buf > 0)) { const fr = this.iced ? .3 : this.slide ? .9 / this.slideLong : (f || s ? 8 : 11), d = Math.max(0, 1 - fr * dt); v.x *= d; v.z *= d; }
    if ((f || s) && !this.wall) { const cur = v.x * wx + v.z * wz, add = Math.min(accel * dt, Math.max(0, max - cur)); v.x += wx * add; v.z += wz * add; }
    if (this.ground || (this.wall && this.chain < WALL.chain)) { this.left = this.jumps; this.dash = this.dashes; }
    const up = 9.6 * Math.sqrt(1 + this.high); if (this.buf > 0 && this.coy > 0) { v.y = up; if (this.hop && this.slide && sp < 17) { v.x *= 1 + this.hop; v.z *= 1 + this.hop; } this.ground = false; this.buf = this.coy = 0; this.ev.push('jump'); }
    // Zusatzsprung in der Luft (Spring Boots), nicht kurz über dem Boden, damit der Sprung beim Landen erhalten bleibt
    else if (this.buf > 0 && this.coy <= 0 && !this.ground && !this.wall && this.left > 0 && p.y - this.world.heightAt(p.x, p.z) > .7) { v.y = up; this.left--; this.buf = 0; this.ev.push('jump'); }
    // Rocket Socks: Rutschtaste in der Luft, kurzer Schub in Laufrichtung. Kurz über dem Boden bleibt sie fürs Rutschen frei.
    if (this.dash > 0 && !this.ground && !this.wall && !this.hook && L && (inp.hit('ShiftLeft') || inp.hit('KeyC')) && p.y - this.world.heightAt(p.x, p.z) > 1.1) { const q = Math.max(15, Math.min(20, sp + 4)), go = f || s; v.x = (go ? wx : -sn) * q; v.z = (go ? wz : -cs) * q; v.y = Math.max(v.y, 2.5); this.dash--; this.hug = null; this.ev.push('dash'); }
    if (this.hook) this.pull(dt); else if (this.mantle) { v.x = this.mantle.x; v.z = this.mantle.z; if ((this.mantle.t -= dt) <= 0 || this.ground) this.mantle = null; } const float = !this.ground && k('Space'); if (!this.wall && !this.hook) v.y -= 26 * (float && this.moon ? .65 : 1) * dt; if (float && this.glide && !this.wall && !this.hook && v.y < -3) v.y = approach(v.y, -3, 14, dt); const steps = Math.max(1, Math.ceil(Math.hypot(v.x, v.z) * dt / .18)), h = dt / steps, y0 = p.y;
    for (let i = 0; i < steps; i++) { this.move(h); this.push(); }
    p.y += v.y * dt; const g = this.floor(p.x, p.z), was = this.ground;
    if (p.y <= g || (was && v.y <= 0 && p.y - g < .5)) { if (!was) { const imp = Math.min(1, -v.y / 20); this.dipV -= imp * 5; this.ev.push('land'); this.landImp = imp; } if (was && Math.abs(g - y0) > .2) this.stepY += y0 - g; p.y = g; v.y = 0; this.ground = true; this.kicked = this.launched = false; this.stunt = null; } else { if (was && this.kickT > 0 && v.y <= 0) { v.y = 4.5 + Math.min(14.2, Math.hypot(v.x, v.z)) * .57; this.launched = true; this.ev.push('pad'); if (this.kick.pipe) this.vert(); } this.ground = false; }
    // Schanze: wer schnell darüber läuft oder rutscht, fliegt am Ende ab. Sprung- und Schubfelder schleudern sofort los.
    const kick = this.ground && this.world.kickAt?.(p.x, p.z); if (kick && v.x * kick.c + v.z * kick.s > (kick.pipe ? 3.5 : 5)) { this.kickT = .1; this.kick = kick; } else this.kickT -= dt;
    const pad = this.ground && this.world.padAt?.(p.x, p.z); if (pad) { v.x = pad.dx * pad.f; v.z = pad.dz * pad.f; v.y = pad.up; this.ground = false; this.launched = true; this.slide = 0; this.dipV -= 3; this.ev.push('pad'); }
    this.world.stunts?.player(this, dt); if (this.barred(p.x, p.z)) this.eject();
    this.stepY = approach(this.stepY, 0, 14, dt); sp = Math.hypot(v.x, v.z);
    if (this.ground && (this.safeT += dt) > .4 && !this.world.isVoid?.(p.x, p.z)) { this.safeT = 0; this.safe = { ...p }; }
    if (p.y < (this.world.killY ?? -20) && this.safe) { Object.assign(p, this.safe); v.x = v.y = v.z = 0; this.ev.push('fall'); }
    this.eye = approach(this.eye, this.slide ? .95 : 1.65, 16, dt); this.dipV += (-this.dip * 220 - this.dipV * 20) * dt; this.dip += this.dipV * dt;
    const run = (this.ground && !this.slide) || this.wall ? Math.min(1, sp / max) : 0, ob = this.bob; this.bobAmt = approach(this.bobAmt, run, 10, dt); this.bob += sp * dt * .95; if (run > .3 && Math.floor(ob / Math.PI) !== Math.floor(this.bob / Math.PI)) this.ev.push('step');
    this.tilt = approach(this.tilt, -s * .016 + (this.slide ? .045 : 0) - (this.wall ? Math.sign(this.wall.n.x * cs - this.wall.n.z * sn) * .2 : 0), 9, dt); this.sp = sp;
  }
  // Kante der Halfpipe: gerade nach oben und wieder in die Bahn zurück
  vert() { const { c, s } = this.kick, v = this.vel, p = this.pos, out = v.x * c + v.z * s; v.y = 7 + Math.min(15, Math.hypot(v.x, v.z)) * .72; v.x = (v.x - c * out) * .7 - c * 1.1; v.z = (v.z - s * out) * .7 - s * 1.1; p.x -= c * .75; p.z -= s * .75; this.stunt = 'pipe'; this.slide = 0; this.left = this.jumps; }
  // Auf der Schiene: Bewegung übernimmt stunts.js, hier nur Kamera und Federn
  ride(dt, jump, s) { this.world.stunts.grind(this, dt, jump); this.stepY = approach(this.stepY, 0, 14, dt); this.eye = approach(this.eye, 1.4, 16, dt); this.dipV += (-this.dip * 220 - this.dipV * 20) * dt; this.dip += this.dipV * dt; this.bobAmt = approach(this.bobAmt, 0, 10, dt); this.tilt = approach(this.tilt, .07 - s * .03, 9, dt); this.buf = this.coy = 0; }
  // Rutschend ist man nur einen Meter hoch und kommt unter hängenden Balken durch
  push() { const p = this.pos, tall = this.slide ? 1 : 1.6; for (const o of this.world.solidsNear?.(p.x, p.z) || []) { if (p.y > o.y + o.h || p.y + tall < o.y) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + this.r; if (d < m && d > 1e-4) { const nx = p.x + dx / d * (m - d), nz = p.z + dz / d * (m - d); if (!this.blocked(nx, nz)) { p.x = nx; p.z = nz; } } } }
  camera(cam) { const b = this.bobAmt * (this.bobK ?? 1); cam.position.set(this.pos.x + Math.cos(this.bob) * .03 * b * Math.cos(this.yaw), this.pos.y + this.eye + this.stepY + this.dip + Math.abs(Math.sin(this.bob)) * .06 * b, this.pos.z - Math.cos(this.bob) * .03 * b * Math.sin(this.yaw)); cam.rotation.set(this.pitch, this.yaw, this.tilt, 'YXZ'); }
}
