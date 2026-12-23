import { guns, viewModel } from './arsenal.js'; import { Knife } from './knife.js';
import * as THREE from 'three'; import { Builder } from '../core/assets.js'; import { layerMat } from '../core/textures.js'; import { sfx } from '../core/audio.js'; import { PIVOT, PARENT, PROPS, reloadClip, cycleBolt, drawClip, curve, shown } from './reloads.js';
const MANUAL = ['AWM', 'Model 70', '870'], NOCASE = ['Python', 'Double'], ZERO = [0, 0, 0], RIGHT = [.012, -.15, .11];
const E = new THREE.Euler(), Q = new THREE.Quaternion(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), V = new THREE.Vector3(), smooth = x => x * x * (3 - 2 * x);
// Wucht der Handgriffe: Stoß nach oben, Quetschen, Kameraschlag, Funken, Ort ('L' = linke Hand)
const HIT = { magin: [1.5, 1, 1, 8, 'L'], slap: [-1.2, .8, .8, 5, 'L'], slide: [-.5, .7, .7, 7], boltfwd: [-.6, .7, .7, 7], cylclose: [.6, .9, .9, 8], breakclose: [1, 1, 1.1, 10], coverclose: [-1.1, 1, 1, 8, 'L'], boltdown: [-.4, .4, .4, 3], shell: [.5, .5, .25, 2, 'L'], round: [-.5, .5, .25, 2], catch: [-1.1, 1, .9, 6] };
const L = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export class Weapon {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 1, .01, 10); this.scene.add(new THREE.HemisphereLight('#dfeaff', '#7a6a5a', 2)); const s = new THREE.DirectionalLight('#fff1cc', 2.6); s.position.set(-1, 2, 1.2); this.scene.add(s); this.fl = new THREE.PointLight('#ffb347', 0, 3, 1.5); this.fl.position.set(0, .1, -1); this.scene.add(this.fl);
    const mat = layerMat({ ink: 1, side: THREE.FrontSide }), mk = (b, p) => { const m = new THREE.Mesh(b.geo(), mat); p.add(m); return m; }; this.g = new THREE.Group(); this.g.scale.setScalar(.74); this.scene.add(this.g);
    this.material = mat;
    this.models = new Map();
    // Beide Hände sind frei beweglich, ihr Nullpunkt liegt in der Handfläche
    this.hand = mk(new Builder('ha', 'haut', 130).box(.12, .11, .12, '#d99a62', .012, -.15, .11, .2).box(.115, .03, .07, '#e3a870', .0, -.108, .04, .2).box(.118, .03, .07, '#d99a62', .0, -.143, .035, .2).box(.115, .03, .07, '#cf8e58', .0, -.178, .03, .2).l('binden', 150).limb([.02, -.165, .15], [.045, -.235, .27], .066, .078, 8, '#8a5a34').l('haut', 90).limb([.043, -.23, .26], [.19, -.665, 1.02], .084, .13, 8, '#3f7a3a'), this.g); this.hand.geometry.translate(-RIGHT[0], -RIGHT[1], -RIGHT[2]);
    this.off = mk(new Builder('hb', 'haut', 130).box(.11, .1, .12, '#d99a62', 0, 0, 0).box(.13, .03, .06, '#e3a870', .01, .035, -.05).box(.13, .03, .06, '#cf8e58', .01, -.005, -.055).l('binden', 150).limb([-.012, -.012, .045], [-.058, -.072, .165], .062, .074, 8, '#8a5a34').l('haut', 90).limb([-.055, -.068, .155], [-.35, -.44, .89], .08, .125, 8, '#3f7a3a'), this.g); this.off.position.set(-.06, -.15, .03);
    this.flash = new THREE.Group(); const fm = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); const star = (n, a, b) => { const v = []; for (let i = 0; i < n * 2; i++) { const p = i / n * Math.PI, q = (i + 1) / n * Math.PI, r = i % 2 ? b : a, s = i % 2 ? a : b; v.push(0, 0, 0, Math.cos(p) * r, Math.sin(p) * r, 0, Math.cos(q) * s, Math.sin(q) * s, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; }; this.flash.add(new THREE.Mesh(star(6, .2, .07), fm('#ff9a1f'))); const in2 = new THREE.Mesh(star(6, .12, .05), fm('#fffbd0')); in2.position.z = .01; this.flash.add(in2); const side = new THREE.Mesh(star(4, .24, .04), fm('#ffc53d')); side.rotation.y = 1.57; this.flash.add(side); this.flash.position.set(0, .068, -.47); this.flash.visible = false; this.g.add(this.flash);
    // Funken und Glanzpunkt sitzen nur an der Waffe
    this.sparks = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(star(4, 1, .28), fm(['#fff6c8', '#ffd23c', '#ff9a1f'][i % 3])); m.visible = false; m.v = new THREE.Vector3(); m.t = 0; this.scene.add(m); return m; }); this.si = 0;
    this.glint = new THREE.Mesh(star(4, 1, .1), fm('#ffffff')); this.glint.visible = false; this.gt = 0; this.scene.add(this.glint);
    this.ps = [0, 0, 0, 0, 0, 0]; this.pw = [0, 0, 0, 0, 0, 0]; this.spin = [0, 0]; this.lift = [0, 0]; this.sq = this.sqv = this.bump = 0; this.pose = this.ps;
    this.ft = 0; this.z = this.zv = this.rx = this.rv = this.rz = this.rzv = this.sl = 0; this.ads = 0; this.sway = { x: 0, y: 0 }; this.rel = -1; this.cd = 0; this.ammo = 16; this.pitch = this.pv = 0; this.spread = 0; this.melee = false; this.knife = new Knife(this); this.equip(guns[0]); }
  equip(spec) {
    if (this.model) this.g.remove(this.model.root);
    if (!this.models.has(spec)) this.models.set(spec, viewModel(spec, this.material));
    this.spec = spec;
    this.model = this.models.get(spec);
    const {root, scale} = this.model;
    this.g.add(root); root.updateMatrix(); root.matrixAutoUpdate = false; this.base = root.matrix.clone(); this.inv = root.matrix.clone().invert(); this.clip = this.jump = null; this.want = this.spent = this.eject = false;
    this.flash.position.z = root.position.z - spec.muzzle * scale / 100 - .02;
    this.rel = -1;
    this.sl = this.cd = this.ft = this.ads = this.spread = 0;
    this.ammo = spec.mag; this.raise();
  }
  // Wechsel zwischen Schusswaffe und Messer. Ein halbes Nachladen verfällt, die Kugeln im Magazin bleiben.
  swap(melee = !this.melee) { if (melee === this.melee) return false; if (!melee) { this.raise(); return true; } this.rel = -1; this.clip = this.jump = this.act = null; this.want = this.spent = this.eject = false; this.ads = this.spread = this.ft = this.fl.intensity = this.gt = 0; this.flash.visible = this.g.visible = false; this.melee = true; this.knife.draw(); return true; }
  raise() {
    this.melee = false; this.knife.hide();
    // Ziehen: Die Waffe schwingt von unten ins Bild und dreht sich einmal
    this.act = { c: drawClip(this.spec.id), t: 0, i: 0, speed: 1 }; this.ps = [.04, -.42, .08, -.8, .3, .5]; this.pw.fill(0); this.spin = [0, 0];
    this.g.visible = true;
  }
  // Wirft die Waffe die Hülse sofort aus? Repetierwaffen erst beim Öffnen, Revolver und Doppelflinte gar nicht.
  get ejects() { return !MANUAL.includes(this.spec.id) && !NOCASE.includes(this.spec.id); }
  // Laden ist noch nicht fertig. Die Angabe danach zählt nicht mehr dazu und lässt sich jederzeit abbrechen.
  get busy() { return this.rel >= 0 && this.rel < this.clip.ready; }
  settle() { if (this.rel < 0 && !this.act?.flair) return; this.jump = { t: 0, l: this.off.position.clone(), r: this.hand.position.clone(), lq: this.off.quaternion.clone(), rq: this.hand.quaternion.clone() }; if (this.act?.flair) this.act = null; if (this.rel >= 0) { this.rel = -1; this.clip = null; } }
  kick(k) { this.settle(); const hip = this.ads > .5 ? 1 : 1.35; this.sqv += this.ads > .5 ? 0 : 1.6 * Math.min(1.4, k); this.zv += 2.3 * k * hip; this.rv += (this.ads > .5 ? 5 : 9) * k * hip; this.rzv += (Math.random() - .5) * 7 * k; this.sl = 1; this.ft = .045; this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(.8 + Math.random() * .6); this.pv += .55 * k * (this.ads > .5 ? .6 : 1); this.spread = Math.min(1, this.spread + .22);
    if (MANUAL.includes(this.spec.id)) { this.spent = true; if (this.ammo > 0) { const c = cycleBolt(this.spec.id); this.act = { c, t: 0, i: 0, speed: Math.max(1, c.len / Math.max(.2, this.cd - .06)) }; } } }
  reload(mag) { if (this.rel >= 0 || this.ammo >= mag) return; if (this.act?.flair) this.settle(); if (this.act) { this.want = true; return; } this.want = false; this.clip = reloadClip(this.spec.id, mag - this.ammo, this.ammo <= 0); this.clip.ev.sort((a, b) => a[0] - b[0]); this.rel = 0; this.ei = this.li = 0; this.cut = false; this.ready = false; this.pw[3] -= 5; this.pw[1] -= .7; }
  // Trick-Reload: springt direkt ans Ende des Ladens, danach folgt gleich die Angabe
  finish(mag) { if (!this.busy) return false; const c = this.clip; this.jump = { t: 0, l: this.off.position.clone(), r: this.hand.position.clone(), lq: this.off.quaternion.clone(), rq: this.hand.quaternion.clone() }; if (c.loops) this.li = c.loops.length; if (this.spent) { this.spent = false; this.eject = true; } this.ammo = mag; this.ready = true; this.rel = c.ready; while (this.ei < c.ev.length && c.ev[this.ei][0] < c.ready) this.ei++; this.impact('catch'); return true; }
  // Einzeln geladene Waffen lassen sich unterbrechen: Die laufende Patrone geht noch hinein, dann wird geschlossen.
  interrupt() { if (this.rel >= 0 && this.clip.loops) this.cut = true; }
  events(c, i, t) { while (i < c.ev.length && c.ev[i][0] <= t) { const [, name, k] = c.ev[i++]; sfx[name](this.spec.id); if (k) { this.zv += k[0] * 1.8; this.rv += k[1] * 1.8; this.rzv += k[2] * 1.8; } this.impact(name); if (name === 'boltback' && this.spent) { this.spent = false; this.eject = true; } } return i; }
  impact(name) { const h = HIT[name]; if (!h) return; this.pw[1] += h[0]; this.sqv += h[1] * 2.6; this.bump = Math.max(this.bump, h[2]); this.g.updateMatrixWorld(); const left = h[4] === 'L', long = this.spec.grip > 10;
    if (left) V.copy(this.off.position).add({ x: .05, y: .07, z: 0 }); else V.set(.02, .1, long ? -.2 : .02); V.applyMatrix4(this.g.matrixWorld);
    for (let i = 0; i < h[3]; i++) { const m = this.sparks[this.si++ % this.sparks.length], a = Math.random() * 6.283, s = .35 + Math.random() * .75; m.position.copy(V); m.v.set(Math.cos(a) * s, Math.sin(a) * s * .8 + .35, .1); m.life = m.t = .16 + Math.random() * .18; m.s = .008 + Math.random() * .013; m.rotation.z = a; m.visible = true; }
    if (name === 'catch') { this.gt = .3; sfx.glint(); } }
  advance(dt, mag) {
    if (this.jump && (this.jump.t += dt) >= .16) this.jump = null;
    if (this.act) { const a = this.act; a.t += dt * a.speed; a.i = this.events(a.c, a.i, a.t); if (a.t >= a.c.len) { this.act = null; if (this.want) this.reload(mag); } }
    if (this.rel < 0) return; const c = this.clip; this.rel += dt;
    while (c.loops && this.li < c.loops.length && c.loops[this.li] <= this.rel) { this.ammo = Math.min(mag, this.ammo + 1); this.li++;
      if (this.cut && this.li < c.loops.length) { this.li = c.loops.length; this.jump = { t: 0, l: this.off.position.clone(), r: this.hand.position.clone(), lq: this.off.quaternion.clone(), rq: this.hand.quaternion.clone() }; this.rel = c.close; while (this.ei < c.ev.length && c.ev[this.ei][0] <= c.close) this.ei++; } }
    this.ei = this.events(c, this.ei, this.rel); if (!this.ready && this.rel >= c.ready) { this.ready = true; if (!c.loops) this.ammo = mag; } if (this.rel >= c.len) { this.rel = -1; this.clip = this.jump = null; }
  }
  // Teile der Waffe stellen: Zeitleiste oder Ruhelage, danach hängen Kinder an ihren Eltern
  setParts(c, t) {
    const { parts } = this.model, id = this.spec.id, empty = this.ammo <= 0, idle = { Slide: empty ? 3.5 : this.sl * 3.5, Bolt: id === 'Garand' ? (empty ? 9 : this.sl * 9) : 0, Handle: id === 'AK47' ? this.sl * 9.5 : 0 }, order = this.model.order;
    for (const name of order) {
      const m = parts[name], k = c?.parts[name], p = PIVOT[id]?.[name] || ZERO; let o = ZERO, r = ZERO; if (k?.length) { o = curve(k, t, i => k[i][1]); r = curve(k, t, i => Array.isArray(k[i][2]) ? k[i][2] : ZERO); } else if (idle[name] && !(this.rel >= 0)) o = [0, 0, -idle[name]];
      m.matrix.makeRotationFromEuler(E.set(r[0], r[1], r[2])); V.set(-p[0], -p[1], p[2]).multiplyScalar(.01).applyMatrix4(m.matrix); m.matrix.setPosition(V.x + (p[0] + o[0]) / 100, V.y + (p[1] + o[1]) / 100, V.z - (p[2] + o[2]) / 100);
      const s = c?.show[name]; m.visible = s ? shown(s, t) : PROPS.includes(name) ? false : name === 'Rounds' ? id !== 'Python' && (!empty || this.rel >= 0) : name === 'Belt' ? !empty || this.rel >= 0 : true;
      const up = parts[id === 'Python' && name === 'Rounds' ? 'Cylinder' : PARENT[name]]; if (up) { m.matrix.premultiply(up.matrix); if (name === 'Rounds' && !up.visible) m.visible = false; } m.matrixWorldNeedsUpdate = true;
    }
  }
  // Greift eine Hand vom Ruhepunkt weg, kommt der Unterarm immer aus der Bildecke, egal wie die Waffe kippt
  setHand(mesh, keys, t, rest) { const { parts, root } = this.model, at = i => { const [, p, , part] = keys[i]; if (p === 'rest') { V.set(...rest); if (part) V.applyMatrix4(this.inv).applyMatrix4(parts[part].matrix).applyMatrix4(root.matrix); } else { V.set(p[0], p[1], -p[2]).multiplyScalar(.01); if (part) V.applyMatrix4(parts[part].matrix); V.applyMatrix4(part ? root.matrix : this.base); } return [V.x, V.y, V.z]; };
    if (!keys?.length) { mesh.position.set(...rest); mesh.rotation.set(0, 0, 0); return; } mesh.position.set(...curve(keys, t, at)); E.set(...curve(keys, t, i => Array.isArray(keys[i][2]) ? keys[i][2] : ZERO)); Q.setFromEuler(E); const w = curve(keys, t, i => [keys[i][1] === 'rest' ? 0 : 1])[0]; E.set(this.pose[3], this.pose[4], this.pose[5]); mesh.quaternion.slerpQuaternions(Q0, Q1.setFromEuler(E).invert(), w).multiply(Q); }
  update(dt, pl, inp, mag, ts = 1) { this.cd -= dt * ts; if (this.melee) { this.look(inp, dt); this.knife.update(dt, pl, inp); this.fly(dt); return; } if (inp.m[2] && !this.busy) this.settle(); this.ads = L(this.ads, inp.m[2] && this.rel < 0 ? 1 : 0, 16, dt); const a = this.ads; this.spread = L(this.spread, 0, 6, dt); this.advance(dt * ts * (this.rel >= 0 ? this.quick || 1 : 1), mag);
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.zv += (-this.z * 420 - this.zv * 26) * h; this.z += this.zv * h; this.rv += (-this.rx * 330 - this.rv * 21) * h; this.rx += this.rv * h; this.rzv += (-this.rz * 260 - this.rzv * 16) * h; this.rz += this.rzv * h; this.pv += (-this.pitch * 190 - this.pv * 22) * h; this.pitch += this.pv * h; } this.sl = Math.max(0, this.sl - dt * 11);
    const c = this.rel >= 0 ? this.clip : this.act?.c, t = this.rel >= 0 ? this.rel : this.act?.t || 0; let g = c ? curve(c.gun, t, i => c.gun[i].slice(1)) : [0, 0, 0, 0, 0, 0]; if (this.rel < 0) g = g.map(x => x * (1 - a));
    if (this.busy) { g = g.slice(); g[1] += Math.sin(t * 8) * .006; g[5] += Math.sin(t * 6.3) * .035; }
    // Die Haltung läuft über eine weiche Feder: Jede Bewegung schwingt über und pendelt sich ein
    for (let s = 0; s < n; s++) { for (let i = 0; i < 6; i++) { this.pw[i] += ((g[i] - this.ps[i]) * 600 - this.pw[i] * 29) * h; this.ps[i] += this.pw[i] * h; } this.sqv += (-this.sq * 700 - this.sqv * 24) * h; this.sq += this.sqv * h; }
    const old = this.jump, sp = c?.spin, u = sp ? (t - sp.t) / sp.d : -1; g = this.pose = this.ps;
    if (sp && u >= 0) { // Dreht gleichmäßig lesbar, schießt etwas über das Ziel hinaus und rastet ein
      const over = .07 / Math.max(1, Math.abs(sp.x + sp.z)), e = u >= 1 ? 1 : u < .78 ? (1 + over) * smooth((u / .78) ** .85) : 1 + over * (1 - smooth((u - .78) / .22)), k = u < 1 ? Math.sin(Math.PI * u) : 0; this.spin = [sp.x * e * Math.PI * 2, sp.z * e * Math.PI * 2]; this.lift = [sp.h * k, sp.f * k]; }
    else { const k = Math.exp(-26 * dt); this.spin = this.spin.map(x => Math.atan2(Math.sin(x), Math.cos(x)) * k); this.lift = this.lift.map(x => x * k); }
    const { root, scale } = this.model, long = this.spec.grip > 10, py = .068 - (long ? 1.5 : 2.4) * scale / 100, pz = long ? -.03 : -.06; root.matrix.makeRotationFromEuler(E.set(this.spin[0], 0, this.spin[1])); V.set(0, -py, -pz).applyMatrix4(root.matrix); root.matrix.setPosition(V.x, V.y + py + this.lift[0], V.z + pz - this.lift[1]).multiply(this.base); root.matrixWorldNeedsUpdate = true;
    this.setParts(c, t); this.setHand(this.off, c?.L, t, this.spec.grip < 10 ? [-.06, -.15, .03] : [-.06, -.064, -.38]); this.setHand(this.hand, c?.R, t, RIGHT);
    if (old) { const u = smooth(old.t / .16); this.off.position.lerpVectors(old.l, this.off.position, u); this.hand.position.lerpVectors(old.r, this.hand.position, u); this.off.quaternion.slerpQuaternions(old.lq, Q.copy(this.off.quaternion), u); this.hand.quaternion.slerpQuaternions(old.rq, Q.copy(this.hand.quaternion), u); }
    this.g.scale.set(.74 * (1 - this.sq * .5), .74 * (1 + this.sq), .74 * (1 - this.sq * .5));
    this.g.visible = !(this.spec.id === 'AWM' && this.ads > .72);
    this.look(inp, dt);
    const b = pl.bobAmt * (1 - a * .8), q = this.sway, k = 1 - a * .7; this.g.position.set(.235 * (1 - a) + Math.cos(pl.bob) * .012 * b + q.x * k + g[0], -.2 + a * (.2 - .74 * (.078 + this.spec.sight * this.model.scale / 100)) + Math.abs(Math.sin(pl.bob)) * -.014 * b + q.y * k + g[1] + pl.dip * .16 - (pl.ground ? 0 : .012) * k, -.6 - a * .12 + this.z * .55 + g[2]); this.g.rotation.set(this.rx * (a > .5 ? .45 : 1) + g[3] + q.y * 1.4 * k, .045 * (1 - a) + g[4] + q.x * 2 * k, this.rz * k * .5 + (pl.slide ? -.28 : 0) * k + pl.tilt * 2 + g[5]); this.ft -= dt; this.flash.visible = this.ft > 0; this.fl.intensity = this.ft > 0 ? 7 : 0;
    this.fly(dt);
    this.gt = Math.max(0, this.gt - dt); this.glint.visible = this.gt > 0 && this.g.visible && a < .4; if (this.glint.visible) { const q = 1 - this.gt / .3; this.g.updateMatrixWorld(); this.glint.position.set(0, .115, this.spec.grip > 10 ? -.42 : -.2).applyMatrix4(this.g.matrixWorld); this.glint.scale.setScalar(.075 * Math.sin(Math.PI * q)); this.glint.rotation.z = q * 1.6; } }
  // Die Waffe hängt dem Blick etwas nach
  look(inp, dt) { this.sway.x = L(this.sway.x, Math.max(-.06, Math.min(.06, -inp.dx * .0011)), 12, dt); this.sway.y = L(this.sway.y, Math.max(-.05, Math.min(.05, inp.dy * .0011)), 12, dt); }
  fly(dt) { for (const m of this.sparks) if (m.visible) { m.t -= dt; if (m.t <= 0) { m.visible = false; continue; } m.v.y -= 3.2 * dt; m.position.addScaledVector(m.v, dt); m.rotation.z += 9 * dt; m.scale.setScalar(m.s * (m.t / m.life)); } }
}
