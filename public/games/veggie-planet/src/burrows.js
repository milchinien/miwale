import { THREE, V, U, Spring, clamp, lerp, sstep, hash, noise } from './util.js';
import { MOUNDS, ground } from './planet.js';
import { Spot, arc, soilAt, std } from './spots.js';
import { clodGeo } from './veg.js';
import { sfx } from './audio.js';
// Kaninchenbauten: Schnellreise zwischen allen entdeckten Bauten. Neben jeder Abgabestelle liegt einer, der Rest ist ueber den Planeten verstreut.
// Plaetze und Achsen: spots.js. Die Oeffnung zeigt immer zur naechsten Abgabestelle
const RAD = 1.95, TOP = 1.12, WZ = .55, WR = .5, Y = V(0, 1, 0), IN = .55, OUT = .8;

const dome = (x, z) => TOP * (1 - sstep(.12, 1, Math.hypot(x, z) / RAD)) * (1 + .16 * noise(x * 1.3 + 3, 1, z * 1.3)), well = (x, z) => 1 - sstep(.72, 1.08, Math.hypot(x, z - WZ) / WR);
const lip = (x, z) => .07 * Math.exp(-(((Math.hypot(x, z - WZ) / WR - 1.25) / .25) ** 2)); // aufgeworfener Rand
let flagMap; function flagTex() { if (flagMap) return flagMap; const c = document.createElement('canvas'); c.width = 256; c.height = 152; const x = c.getContext('2d'); x.fillStyle = '#fff3dc'; x.fillRect(0, 0, 256, 152); x.fillStyle = '#7a4a2c'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 17, 52, 12, 36, s * .2, 0, 7); x.fill(); } x.beginPath(); x.arc(128, 98, 32, 0, 7); x.fill(); flagMap = new THREE.CanvasTexture(c); flagMap.colorSpace = THREE.SRGBColorSpace; return flagMap; }

class Burrow extends Spot {
  constructor(o, i, scene, drops) { super(o, i, scene, drops, RAD); this.found = false; this.solid = 2.1; MOUNDS.push(this); this.mesh(); this.rabbit(); this.pole(); }
  top(x, z) { return dome(x, z) + lip(x, z) - .3 * well(x, z); } // der Schacht ist nur eine flache Mulde, damit man nicht darin feststeckt
  mesh() {
    const W = 72, pos = [0, .1, WZ], col = [0, 0, 0], idx = [], C = new THREE.Color(), radii = [.14, .26, .34, .39, .43, .46, .5, .54, .59, .66], n = radii.length + 14;
    for (let j = 0; j < n; j++) for (let i = 0; i < W; i++) { const a = i / W * 6.28319, c = Math.cos(a), s = Math.sin(a), wob = 1 + .07 * noise(c * 1.5 + this.i, 2, s * 1.5), b = WZ * s, edge = -b + Math.sqrt(b * b + (RAD + .12) ** 2 - WZ * WZ), r = j < radii.length ? radii[j] * wob : lerp(radii.at(-1) * wob, edge, (j - radii.length + 1) / 14), x = c * r, z = WZ + s * r, k = well(x / wob, WZ + (z - WZ) / wob), rho = Math.hypot(x, z) / RAD;
      const low = this.low(x, z), h = low + dome(x, z) + lip(x, z) - .10 * sstep(.96, 1.06, rho), y = lerp(h, low + .1, k); pos.push(x, y, z); soilAt(C, x, z, this.i).multiplyScalar(1 - .98 * sstep(.02, .8, k)); col.push(C.r, C.g, C.b); }
    for (let i = 0; i < W; i++) { const q = (i + 1) % W; idx.push(0, q + 1, i + 1); for (let j = 0; j < n - 1; j++) { const p = j * W + 1; idx.push(p + i, p + q, p + W + i, p + q, p + W + q, p + W + i); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); this.add(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
    // Erdklumpen und Steinchen auf dem Hang und davor
    const N = 46, im = new THREE.InstancedMesh(clodGeo, std(0xffffff), N), M = new THREE.Matrix4(), cols = [0x8a4520, 0xa85a2a, 0x6b3216, 0xc9a27a]; for (let i = 0; i < N; i++) { const h = c => hash(this.i + 40, i, c), a = h(1) * 6.2832, r = RAD * (.5 + .62 * h(2)), x = Math.cos(a) * r, z = Math.sin(a) * r, s = .025 + .06 * h(3) ** 2; if (Math.hypot(x, z - WZ) < .68) { M.makeScale(0, 0, 0); } else M.compose(V(x, this.low(x, z) + (r < RAD ? dome(x, z) + lip(x, z) : 0) + s * .3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(h(4) * 6, h(5) * 6, 0)), V(s * 1.2, s, s)); im.setMatrixAt(i, M); im.setColorAt(i, C.set(cols[i % 4])); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.g.add(im);
  }
  // Ein Bewohner schaut heraus und duckt sich, wenn man naeher kommt
  rabbit() {
    const g = this.bun = new THREE.Group(), fur = std([0x9a7352, 0xb59a7c, 0x7d6a5c][this.i % 3]), pink = std(0xd99a8c), white = std(0xf3e9dc), black = std(0x120c0a, { roughness: .15 }), ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, par = g) => { const m = this.add(new THREE.SphereGeometry(r, 22, 16), mat, V(x, y, z), par); m.scale.set(sx, sy, sz); return m; };
    ball(.19, fur, 0, -.2, -.03, 1, 1.2, 1); ball(.15, fur, 0, 0, 0, .95, .95, 1.1); ball(.075, white, 0, -.045, .125, 1.15, .8, .8); ball(.02, pink, 0, -.012, .188, 1.2, .8, .7); for (const s of [-1, 1]) { ball(.026, black, s * .105, .035, .095); ball(.007, white, s * .118, .047, .113); }
    this.ears = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * .062, .11, -.03); g.add(e); ball(.05, fur, 0, .17, 0, .95, 3.6, .5, e); ball(.034, pink, 0, .17, .015, .9, 3.9, .45, e); return e; });
    g.position.set(0, 0, WZ - .06); this.g.add(g); this.peek = new Spring(0, 170, 13); this.turn = new Spring(0, 60, 11); this.rim = this.low(0, WZ) + dome(0, WZ);
  }
  pole() { // Fahne: am Loch klein, draussen hoch, weil der Horizont nah ist
    const h = this.home ? 2.4 : 7, w = this.home ? .62 : 1.7, x = -1.25, z = -1.05, y = this.low(x, z), wood = std(0x9a6a40); this.add(new THREE.CylinderGeometry(h * .006 + .01, h * .006 + .022, h + .4, 10), wood, V(x, y + h / 2 - .2, z)); this.add(new THREE.SphereGeometry(h * .009 + .025, 14, 10), wood, V(x, y + h, z));
    const geo = new THREE.PlaneGeometry(w, w * .6, 14, 3); geo.translate(w / 2, 0, 0); this.flag = this.add(geo, std(0xffffff, { map: flagTex(), side: THREE.DoubleSide }), V(x, y + h - w * .36, z)); this.f0 = geo.attributes.position.array.slice(); this.fw = w;
  }
  update(dt, pl) {
    const dist = this.dist = this.g.position.distanceTo(pl.pos); this.g.visible = dist < 260; if (!this.g.visible) return; const T = U.uTime.value;
    { const a = this.flag.geometry.attributes.position, f = this.f0, w = this.fw; for (let i = 0; i < a.count; i++) { const q = f[i * 3] / w; a.array[i * 3 + 2] = Math.sin(q * 6.2 - T * 4.6 + this.i) * .075 * q * w; a.array[i * 3 + 1] = f[i * 3 + 1] - q * q * .06 * w; } a.needsUpdate = true; if (dist < 60) this.flag.geometry.computeVertexNormals(); }
    if (dist > 70) return; const l = pl.pos.clone().sub(this.g.position), far = clamp((T * .13 + this.i * .37) % 1) < .86, up = dist > 6.5 && far ? 1 : 0; if (up && !this.was) this.peek.v += 1; this.was = up; const k = this.peek.step(up, dt); this.bun.visible = k > .05; this.bun.position.y = lerp(this.rim - .75, this.rim + .06, k);
    this.bun.rotation.y = this.turn.step(clamp(Math.atan2(l.dot(this.x), l.dot(this.z)), -2.4, 2.4), dt); this.ears.forEach((e, i) => { const tw = Math.max(0, Math.sin(T * 1.7 + i * 2.1 + this.i)) ** 14; e.rotation.z = (i ? -1 : 1) * (.13 + tw * .35) + this.peek.v * .03; e.rotation.x = -.1 - this.peek.v * .09; });
  }
}

export class Burrows {
  constructor(scene, planet, player, har) { Object.assign(this, { scene, planet, pl: player, har, list: [], on: {}, pick: null, t: -1, phase: '' }); this.fade = document.querySelector('#fade'); this.el = document.querySelector('#hop'); this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.text = null; }
  // plan: Verteilung aus spots.js
  place(plan, found, all) { this.list = plan.burrows.map((o, i) => new Burrow(o, i, this.scene, plan.drops)); for (const b of this.list) b.found = !!all || found.has(b.id); }
  get blocks() { return this.list.map(b => ({ p: b.g.position, r: RAD + .12 })); }
  save() { return this.list.filter(b => b.found).map(b => b.id); }
  get active() { return this.t >= 0; }
  goals() { const h = this.here; return h ? this.list.filter(b => b !== h && b.found).sort((a, b) => b.home - a.home || arc(a.up, h.up) - arc(b.up, h.up)) : []; }
  get goal() { const g = this.goals(); return g.includes(this.pick) ? this.pick : g[0]; }
  wheel(d) { const g = this.goals(); if (g.length < 2) return; this.pick = g[(g.indexOf(this.goal) + (d > 0 ? 1 : -1) + g.length) % g.length]; sfx.pat(); }
  use() { if (!this.here || this.active) return false; if (!this.goal) { sfx.deny(); return true; } this.start(this.goal); return true; }
  update(dt, play, quiet) {
    const { pl } = this; let here = null; for (const b of this.list) { b.update(dt, pl); if (b.dist < 9 && !b.found) { b.found = true; sfx.level(); this.on.found?.(b); } if (b.dist < 3.6) here = b; }
    this.here = here; const show = play && here && !quiet, goal = show && this.goal, s = !show ? '' : goal ? `<kbd>E</kbd><span>Hop to <b>${goal.name}</b>, ${Math.round(arc(here.up, goal.up))} m away</span>` + (this.goals().length > 1 ? '<kbd>Mouse wheel</kbd><span>change</span>' : '') : '<span>Find another burrow to hop there. Look for flags with ears</span>';
    if (s !== this.text) { this.text = s; this.el.classList.toggle('on', !!s); if (s) this.el.innerHTML = s; }
    // Hineinspringen geht auch ohne E
    if (play && goal && !pl.onGround && pl.vr < 0) { const d = pl.up, x = d.dot(here.x) * here.r, z = d.dot(here.z) * here.r; if (Math.hypot(x, z - WZ) < .55 && pl.r - ground(d) < .5) this.start(goal); }
  }
  start(goal) { const { pl, har } = this; this.t = 0; this.phase = 'in'; this.from = this.here; this.to = goal; this.e0 = pl.eye.clone(); this.q0 = pl.look.clone(); har.press(false); har.charging = har.spinKey = false; this.el.classList.remove('on'); this.text = null; sfx.jump(); sfx.puff(1.5); }
  // Blick von einem Punkt in Richtung einer oertlichen Achse
  gaze(b, pitch, yaw = Math.PI) { return b.g.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))); }
  travel(dt) {
    const { pl } = this, calm = this.calm.matches; this.t += dt;
    if (this.phase === 'in') { const k = clamp(this.t / IN), e = sstep(0, 1, k), b = this.from; if (!calm) { pl.eye.lerpVectors(this.e0, b.at(0, b.rim - .25, WZ), e).addScaledVector(b.up, .55 * Math.sin(Math.PI * Math.min(1, k * 1.1))); const down = this.q0.clone().premultiply(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1).applyQuaternion(this.q0), b.up.clone().negate())); pl.look.slerpQuaternions(this.q0, down, .8 * e); } this.fade.style.opacity = sstep(.55, .95, k); if (k >= 1) { this.arrive(); this.phase = 'dark'; this.t = 0; } }
    else if (this.phase === 'dark') { this.fade.style.opacity = 1; if (this.t > .3 && (!this.planet.q?.length || this.t > 4)) { this.phase = 'out'; this.t = 0; sfx.toss(1); sfx.rustle(); } }
    else { const k = clamp(this.t / OUT), b = this.to; if (!calm) { pl.eye.lerpVectors(b.at(0, b.rim - .5, WZ), this.e1, sstep(0, 1, k)).addScaledVector(b.up, 1.15 * Math.sin(Math.PI * k ** .8)); pl.look.slerpQuaternions(this.gaze(b, .7), this.q1, sstep(.1, .9, k)); } this.fade.style.opacity = 1 - sstep(0, .4, k); if (k >= 1) { this.t = -1; this.phase = ''; this.fade.style.opacity = 0; pl.eye.copy(this.e1); pl.look.copy(this.q1); pl.dip.v -= calm ? 0 : 2.4; if (!calm) sfx.thud(4); this.on.arrive?.(b); } }
  }
  // Vor den anderen Bau stellen, mit Blick aus der Oeffnung heraus, also in Richtung Abgabestelle
  arrive() { const { pl, to: b } = this, d = b.dir(0, RAD + .75); pl.frame.premultiply(new THREE.Quaternion().setFromUnitVectors(Y.clone().applyQuaternion(pl.frame), d)).normalize(); pl.up.copy(d); const f = b.z.clone().applyQuaternion(pl.frame.clone().invert()); pl.yaw = Math.atan2(-f.x, -f.z); pl.pitch = -.12; pl.dip.x = pl.dip.v = 0; pl.jumpQ = 0; pl.land(); this.e1 = pl.eye.clone(); this.q1 = pl.look.clone(); if (!this.calm.matches) { pl.eye.copy(b.at(0, b.rim - .5, WZ)); pl.look.copy(this.gaze(b, .7)); } }
}
