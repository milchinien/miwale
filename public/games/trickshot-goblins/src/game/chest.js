// Kiste öffnen: Das Spiel friert ein, die Kiste fällt ins Bild, rüttelt sich von Stufe zu Stufe hoch und springt auf.
// Jede Seltenheit hat eigene Farbe, Länge, Funken und einen eigenen Jingle. Der erste Klick kürzt ab, der zweite nimmt den Fund.
import * as THREE from 'three'; import { makeChest } from '../core/assets.js'; import { layerMat } from '../core/textures.js'; import { itemMesh } from './props.js'; import { text, textW, wrap } from '../core/font.js'; import { sfx, say } from '../core/audio.js'; import { RARITY } from './run.js'; import { CATS } from './items.js'; import { label } from './settings.js';
const R = (a, b) => a + Math.random() * (b - a), clamp = x => Math.max(0, Math.min(1, x)), back = u => { const v = u - 1; return 1 + 2.7 * v * v * v + 1.7 * v * v; };
const DROP = .3, STEP = .42, HUSH = .45, BITS = 90;
// Zeitpunkt des Aufspringens. Episch und legendär halten kurz den Atem an.
export const openAt = rar => DROP + .16 + STEP * (rar + 1) + (rar > 2 ? HUSH : 0);
// Bis hierhin lässt sich der Fund nicht wegklicken, damit niemand ihn aus Versehen überspringt
export const readyAt = rar => openAt(rar) + .5;
export class ChestStage {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .1, 40); this.scene.add(new THREE.HemisphereLight('#dfeaff', '#6a5a4a', 1.9)); const s = new THREE.DirectionalLight('#fff1cc', 2.4); s.position.set(-2, 4, 5); this.scene.add(s);
    this.glow = new THREE.PointLight('#fff', 0, 9, 1.2); this.glow.position.set(0, 1.2, .5); this.scene.add(this.glow);
    this.boxes = [makeChest(false), makeChest(true)]; for (const b of this.boxes) { b.visible = false; this.scene.add(b); }
    this.light = new THREE.Mesh(new THREE.BoxGeometry(1.5, .1, .95), new THREE.MeshBasicMaterial({ color: '#fff' })); this.scene.add(this.light);
    // Der Fund: das Modell des Gegenstands, groß und unbeleuchtet gut lesbar
    this.item = new THREE.Group(); this.mat = layerMat({ ink: 1, side: THREE.FrontSide });
    this.scene.add(this.item); this.moons = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#fff' })); this.scene.add(m); return m; });
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), BITS); this.bits.frustumCulled = false; this.bits.setColorAt(0, new THREE.Color('#fff')); this.scene.add(this.bits); this.p = []; this.O = new THREE.Object3D(); this.C = new THREE.Color(); this.on = false;
  }
  start(rar, gold, item) { Object.assign(this, { on: true, t: 0, rar, gold, found: item, shown: -1, shakes: -1, opened: false, hushed: false, landed: false, shake: 0, flash: 0, bye: 0, col: RARITY[0].col }); this.p.length = 0; this.box = this.boxes[+gold]; this.boxes.forEach(b => { b.visible = b === this.box; b.userData.lid.rotation.x = 0; }); this.item.clear(); const m = itemMesh(item.id, this.mat); m.scale.setScalar(1.15); this.item.add(m); this.tint(0); }
  tint(k) { this.col = RARITY[k].col; this.glow.color.set(this.col); this.light.material.color.set(this.col); for (const m of this.moons) m.material.color.set(this.col).lerp(this.C.set('#ffffff'), .35); }
  spray(n, y, sp, cols, up = 1) { for (let i = 0; i < n; i++) { const a = R(0, 6.283); if (this.p.length >= BITS) this.p.shift(); this.p.push({ x: R(-.4, .4), y, z: R(-.2, .3), vx: Math.cos(a) * sp * R(.3, 1), vy: R(2.2, 5.2) * up, vz: Math.sin(a) * sp * R(.2, .7), s: R(.035, .1), c: cols[i % cols.length], t: 0, l: R(.7, 1.5), r: R(0, 6), w: R(-9, 9) }); } }
  // Klick oder Taste: erst abkürzen, dann nehmen
  press() { if (this.bye || !this.on) return; const o = openAt(this.rar); if (this.t < o) { if (this.t > .12) { this.t = o; this.landed = this.hushed = true; } } else if (this.t >= readyAt(this.rar)) { this.bye = .0001; sfx.take(); } }
  // Liefert true, sobald alles vorbei ist
  update(dt) {
    this.t += dt; const { t, rar, box } = this, o = openAt(rar), lid = box.userData.lid; this.shake *= Math.exp(-8 * dt); this.flash = Math.max(0, this.flash - dt * 2.6);
    const fall = clamp(t / DROP), y = (1 - fall * fall) * 4.2; if (fall >= 1 && !this.landed) { this.landed = true; this.shake = .5; sfx.boxdrop(); this.spray(10, .1, 2.4, ['#cbbfb0', '#8f8478'], .5); }
    let sx = 0, rz = 0, hop = 0, sq = fall < 1 ? .12 : -.2 * Math.exp(-(t - DROP) * 14) * Math.cos((t - DROP) * 26);
    // Rütteln: jede Stufe wechselt die Farbe. Die Farbe verrät nie mehr als die bisher erreichte Stufe.
    if (t > DROP + .16 && t < o) { const q = t - DROP - .16, k = Math.min(rar, Math.floor(q / STEP)), u = q / STEP - k, hush = q >= STEP * (rar + 1);
      if (k !== this.shown) { this.shown = k; this.shakes = -1; this.tint(k); if (k) { sfx.boxstep(k); this.flash = .22; this.shake = .25 + k * .08; this.spray(8 + k * 4, .95, 2 + k * .3, [this.col, '#ffffff']); } }
      if (hush) { if (!this.hushed) { this.hushed = true; sfx.boxhush(); } sq = -.16 * clamp((q - STEP * (rar + 1)) / HUSH); sx = R(-.012, .012); }
      else { const n = Math.floor(u * 3); if (n !== this.shakes) { this.shakes = n; sfx.boxshake(k, n); } const w = Math.sin(u * 3 * Math.PI) ; hop = Math.abs(w) * (.07 + k * .035); rz = (n % 2 ? -1 : 1) * w * (.045 + k * .02); lid.rotation.x = -Math.abs(w) * (.07 + k * .03); } }
    if (t >= o && !this.opened) { this.opened = true; this.tint(rar); this.shown = rar; sfx.boxopen(rar); sfx.jingle(rar); if (rar > 2) say('loot', { at: .6, sure: rar > 3 }); this.flash = .3 + rar * .12; this.shake = .35 + rar * .22; const c = RARITY[rar].col; this.spray(16 + rar * 15, 1, 2 + rar * .55, rar > 3 ? [c, '#ffffff', '#ff5ad0', '#5ae0ff', '#fff27a'] : [c, '#ffffff', c], 1 + rar * .08); }
    const age = t - o; if (rar > 2 && age > .3 && age < (rar > 3 ? 3.4 : 1.6) && Math.random() < dt * 26) this.spray(1, 1.1, 1.8, [RARITY[rar].col, '#ffffff'], 1.1);
    if (age >= 0) { lid.rotation.x = -1.87 * back(clamp(age / .34)); sq = .2 * Math.exp(-age * 9) * Math.cos(age * 24); }
    box.position.set(sx, y + hop, 0); box.rotation.set(0, -.3, rz); box.scale.set(1 - sq * .5, 1 + sq, 1 - sq * .5);
    const g = age < 0 ? this.shown < 0 ? 0 : .5 + this.shown * .25 : 1; this.light.visible = g > 0 && (age >= 0 || lid.rotation.x < -.02); this.light.position.set(0, .84 + y + hop, 0); this.light.rotation.y = -.3; this.glow.intensity = g * (4 + this.shown * 3);
    // Fund steigt auf, dreht sich und schwebt
    const up = clamp(age / .55), e = back(up); this.item.visible = age > 0; this.item.position.set(0, .8 + e * 1.5 + Math.sin(t * 2.6) * .05 * up, .25 * e); this.item.scale.setScalar(Math.max(.01, 1.25 * e * (1 + .22 * Math.exp(-age * 5) * Math.sin(age * 20)))); this.item.rotation.set(.16, 6.283 * 2 * (1 - Math.exp(-age * 3)) + Math.sin(age * 1.6) * .55, 0);
    const moons = rar > 3 ? 8 : rar > 2 ? 4 : 0; this.moons.forEach((m, i) => { m.visible = i < moons && age > .2; const a = t * 2.4 + i / moons * 6.283, r = .85 * clamp((age - .2) * 3); m.position.set(Math.cos(a) * r, this.item.position.y + Math.sin(a * 2) * .12, .25 + Math.sin(a) * r); m.rotation.set(t * 3, t * 4, 0); });
    let n = 0; this.p = this.p.filter(q => (q.t += dt) < q.l); for (const q of this.p) { q.vy -= 8.5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; this.O.position.set(q.x, q.y, q.z); this.O.rotation.set(q.r + q.t * q.w, q.r, q.t * q.w); this.O.scale.setScalar(q.s * Math.min(1, (q.l - q.t) * 5)); this.O.updateMatrix(); this.bits.setMatrixAt(n, this.O.matrix); this.bits.setColorAt(n++, this.C.set(q.c)); } this.bits.count = n; this.bits.instanceMatrix.needsUpdate = this.bits.instanceColor.needsUpdate = true;
    if (this.bye) { this.bye += dt; const q = clamp(this.bye / .22); this.item.position.y -= q * q * 2.2; this.item.position.z += q * 3; this.item.scale.multiplyScalar(1 - q * .7); box.position.y -= q * q * 5; this.light.visible = false; if (q >= 1) { this.on = false; return true; } }
    return false;
  }
  camera(aspect, shake) { const k = this.shake * this.shake * shake * .35; this.cam.aspect = aspect; this.cam.position.set(R(-k, k), 2.35 + R(-k, k), 7.8 * Math.max(1, 1.1 / aspect)); this.cam.lookAt(0, 1.35, 0); this.cam.updateProjectionMatrix(); }
  // Strahlen und Abdunklung hinter der Kiste (Pixel-Pipeline)
  backdrop(u, flash) { const a = clamp(this.t * 6) * (this.bye ? clamp(1 - this.bye / .22) : 1), age = this.t - openAt(this.rar), c = this.C.set(this.col), f = .16 + .03 * Math.max(0, this.shown); u.stage.value.set(c.r, c.g, c.b, a); u.stageT.value.set(this.t, age < 0 ? (this.shown < 0 ? 0 : f) : f + (.45 + this.rar * .12) * (1 - Math.exp(-age * 7))); const s = c.convertLinearToSRGB(); u.flash.value.set(s.r, s.g, s.b, this.flash * flash); u.focus.value.set(.5, .5); }
  draw(x, w, h) {
    const age = this.t - openAt(this.rar); if (age < .12 || this.bye) return; const cx = w / 2 | 0, r = RARITY[this.rar], a = clamp((age - .12) * 6), big = Math.min(w / (textW(r.name, { b: 1 }) + 6), 4), s = (age < .3 ? 1 + (.3 - age) * 4 : 1) * Math.min(3 + (this.rar > 3), big), y = h * .1;
    const wob = this.rar > 3 ? Math.sin(this.t * 6) * 1.5 : 0; text(x, r.name, cx, y + 14 - s * 4.5 + wob, { s, b: 1, align: .5, col: '#ffffff', col2: r.col, a });
    const cat = CATS[this.found.cat], b = clamp((age - .3) * 6), lines = wrap(this.found.desc, Math.min(w - 24, 330)); text(x, `${cat.name} item`, cx, h * .8 - 13, { align: .5, col: cat.col, col2: cat.col, a: b });
    text(x, this.found.name, cx, h * .8, { b: 1, align: .5, a: b }); lines.forEach((s, i) => text(x, s, cx, h * .8 + 13 + i * 10, { align: .5, col: '#b9c2d2', col2: '#b9c2d2', a: b }));
    if (this.t >= readyAt(this.rar) && this.t % 1 < .72) text(x, `${label('use')} or click: take it`, cx, h * .8 + 22 + lines.length * 10, { align: .5, col: '#fff27a', col2: '#ffd23c' });
  }
}
