// Die Spielfigur von außen. Man sieht sie nur im Replay: grünes Hemd und braune Handschuhe wie in der Ich-Ansicht, dazu Hut und Halstuch.
// Gelenke aus starren Teilen. Die Arme greifen per Rechnung (zwei Knochen) nach der Waffe, der Rest wird aus dem Zustand des Spielers gestellt.
import * as THREE from 'three'; import { Builder } from '../core/assets.js'; import { layerMat } from '../core/textures.js'; import { viewModel } from './arsenal.js'; import { PROPS } from './reloads.js';
const SKIN = '#d99a62', SHIRT = '#3f7a3a', DARK = '#2f5e2c', WRAP = '#8a5a34', PANTS = '#4a5578', BOOT = '#5a3524', HAT = '#a5662f', RED = '#d8362c', GOLD = '#ffd23c', INK = '#2a1a20';
const HIP = .95, SHOULDER = [.27, .47, 0], ARM = [.31, .3], LEG = .46, DOWN = new THREE.Vector3(0, -1, 0);
const S = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
const B = (s, l, d) => new Builder('held-' + s, l, d), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// Blickrichtung der Modelle ist +z
const PARTS = {
  hips: () => B('hips', 'haut', 30).cyl(.2, .19, .2, 9, PANTS, 0, -.02, 0).cyl(.215, .215, .07, 9, BOOT, 0, .08, 0).box(.1, .08, .04, GOLD, 0, .08, .21, 0, 0, 0, 1.3).box(.1, .14, .09, WRAP, -.21, .02, .06).box(.1, .12, .08, WRAP, .2, .02, -.08),
  chest: () => B('chest', 'haut', 30).cyl(.25, .2, .44, 9, SHIRT, 0, .32, 0).ico(.13, SHIRT, .24, .49, 0, 0, .95, 1, 1).ico(.13, SHIRT, -.24, .49, 0, 0, .95, 1, 1).cyl(.12, .24, .1, 9, SHIRT, 0, .58, 0)
    .l('binden', 90).box(.09, .56, .05, WRAP, .06, .33, .21, -.06, 0, -.5).l('haut', 30).box(.3, .34, .16, '#6b4528', 0, .33, -.24).box(.32, .1, .18, WRAP, 0, .47, -.24).cyl(.07, .07, .38, 7, '#b98a5c', 0, .56, -.25, 0, 0, 1.5708)
    .cyl(.15, .2, .13, 9, RED, 0, .6, .01).cyl(.02, .15, .24, 4, RED, 0, .5, .17, .35, .785, 0).box(.07, .3, .03, '#b32a22', .1, .5, -.2, .5, 0, .2),
  head: () => B('head', 'haut', 26).ico(.215, SKIN, 0, .2, 0, 0, 1.08, 1, 1).cyl(.15, .17, .12, 8, '#cf8e58', 0, .06, .02).ico(.055, '#e3a870', 0, .19, .215, 0).box(.05, .075, .03, INK, -.085, .235, .19).box(.05, .075, .03, INK, .085, .235, .19).box(.09, .025, .03, '#6b3a1c', -.09, .3, .19, 0, 0, -.18).box(.09, .025, .03, '#6b3a1c', .09, .3, .19, 0, 0, .18).box(.13, .03, .03, '#8a3a2a', .02, .1, .2, 0, 0, .12)
    .cyl(.2, .22, .1, 9, '#6b3a1c', 0, .2, -.05).l('bretter', 40).cyl(.43, .4, .045, 11, HAT, 0, .345, 0, -.05).cyl(.17, .23, .2, 9, HAT, 0, .455, -.01, -.05).box(.05, .05, .3, '#8a5226', 0, .56, -.01, -.05).l('haut', 30).cyl(.236, .24, .06, 9, RED, 0, .39, 0, -.05).box(.22, .03, .1, HAT, .4, .375, 0, 0, 0, .35).box(.22, .03, .1, HAT, -.4, .375, 0, 0, 0, -.35),
  upper: () => B('upper', 'haut', 30).cyl(.1, .085, .3, 8, SHIRT, 0, -.14, 0).cyl(.1, .1, .05, 8, DARK, 0, -.27, 0),
  lower: () => B('lower', 'haut', 30).cyl(.078, .066, .16, 8, SKIN, 0, -.07, 0).l('binden', 110).cyl(.076, .07, .13, 8, WRAP, 0, -.19, 0).l('haut', 40).box(.1, .12, .1, SKIN, 0, -.3, 0).box(.04, .07, .05, '#e3a870', .05, -.29, .04),
  thigh: () => B('thigh', 'haut', 30).cyl(.13, .1, .46, 8, PANTS, 0, -.2, 0), shin: () => B('shin', 'haut', 30).cyl(.1, .085, .24, 8, PANTS, 0, -.1, 0).cyl(.105, .1, .24, 8, BOOT, 0, -.28, 0).cyl(.115, .115, .05, 8, WRAP, 0, -.17, 0).box(.16, .12, .31, BOOT, 0, -.42, .06).box(.17, .04, .32, INK, 0, -.485, .06),
};
export class Hero {
  constructor() {
    const mat = this.mat = layerMat({ ink: 1 }), part = (name, parent, x, y, z) => { const g = new THREE.Group(), m = new THREE.Mesh((this.geo ||= {})[name] ||= PARTS[name]().geo(), mat); m.castShadow = true; g.add(m); g.position.set(x, y, z); parent.add(g); return g; };
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.body.rotation.order = 'YXZ'; this.g.add(this.body); const b = this.body; this.hips = part('hips', b, 0, HIP, 0); this.chest = part('chest', this.hips, 0, .08, 0); this.chest.rotation.order = 'YXZ'; this.head = part('head', this.chest, 0, .62, 0);
    this.arm = [1, -1].map(k => { const u = part('upper', this.chest, SHOULDER[0] * k, SHOULDER[1], 0), l = part('lower', u, 0, -ARM[0], 0); return { u, l, k }; }); this.leg = [1, -1].map(k => { const u = part('thigh', this.hips, .11 * k, -.06, 0), l = part('shin', u, 0, -LEG + .04, 0); return { u, l, k }; });
    // hold: hier liegt der Griff der Waffe. Lauf zeigt nach vorne (+z)
    this.hold = new THREE.Group(); this.chest.add(this.hold); this.rope = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e8dfc9' })); this.rope.frustumCulled = false; this.guns = new Map(); this.p = {};
  }
  equip(spec, melee = false) {
    this.melee = melee; if (!this.blade) { this.blade = new THREE.Mesh(B('blade', 'metall', 40).box(.03, .05, .3, '#3a3f4d', 0, 0, -.02).box(.012, .06, .34, '#e6eef8', 0, .01, .3).box(.04, .06, .03, GOLD, 0, 0, .13).geo(), this.mat); this.blade.castShadow = true; this.hold.add(this.blade); } this.blade.visible = melee;
    if (this.spec === spec) { this.gun.visible = !melee; if (!melee) this.long = spec.grip > 10; return; } this.spec = spec; if (this.gun) this.hold.remove(this.gun);
    if (!this.guns.has(spec)) { const { root, parts } = viewModel(spec, this.mat), s = spec.grip < 10 ? 1.7 : 1.12, g = new THREE.Group(); for (const [n, m] of Object.entries(parts)) { m.castShadow = true; if (PROPS.includes(n) || n === 'Old' || (spec.id === 'Python' && n === 'Rounds')) m.visible = false; } root.scale.setScalar(s); root.position.set(0, 0, spec.grip * s / 100); g.add(root); g.rotation.y = Math.PI; g.userData.muzzle = (spec.muzzle - spec.grip) * s / 100; this.guns.set(spec, g); }
    this.gun = this.guns.get(spec); this.hold.add(this.gun); this.gun.visible = !melee; this.long = spec.grip > 10;
  }
  // Hand im Raum der Brust an (x, y, z), Ellbogen zeigt nach pole
  reach({ u, l, k }, x, y, z, px, py, pz) {
    S.set(SHOULDER[0] * k, SHOULDER[1], 0); T.set(x, y, z); D.subVectors(T, S); const d = Math.min(D.length(), ARM[0] + ARM[1] - .01), a = (ARM[0] ** 2 - ARM[1] ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ARM[0] ** 2 - a * a)); D.normalize(); P.set(px, py, pz); P.addScaledVector(D, -P.dot(D)).normalize();
    E.copy(D).multiplyScalar(a).addScaledVector(P, h); u.quaternion.setFromUnitVectors(DOWN, T.copy(E).normalize()); T.copy(D).multiplyScalar(d).sub(E).normalize().applyQuaternion(Q.copy(u.quaternion).invert()); l.quaternion.setFromUnitVectors(DOWN, T);
  }
  // h: Zustand des Spielers (replay.js), dt: Spielzeit für weiche Übergänge
  pose(h, dt) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), fwd = -(h.vx * s + h.vz * c), side = h.vx * c - h.vz * s, sp = Math.hypot(h.vx, h.vz), air = !h.ground && !h.wall && !h.rail, k = 1 - Math.exp(-14 * dt), q = this.p;
    // Zielwerte: tief (Rutschen), Neigung nach vorn und zur Seite, Beine
    let low = 0, lean = clamp(fwd / 16, -.25, .4) * .5, roll = 0, twist = 0, L = [0, 0], K = [0, 0], out = .04; const w = Math.sin(h.bob), v = Math.cos(h.bob), amt = clamp(sp / 7);
    if (h.wall) { const n = h.nx * c - h.nz * s; roll = -n * .5; lean = .12; L = [-w * 1.05, w * 1.05]; K = [.35 + Math.max(0, v) * 1.2, .35 + Math.max(0, -v) * 1.2]; }
    else if (h.rail) { low = .22; twist = 1.1; L = [-.75, .25]; K = [.9, .7]; out = .2; roll = Math.sin(h.bob * .3) * .08; }
    else if (h.slide && h.ground) { low = .56; lean = -.55; L = [-1.15, -1.75]; K = [.15, 1.5]; }
    else if (air) { const up = clamp(h.vy / 9, -1, 1); if (h.kicked || h.launched) { L = [-1.45, .35]; K = [1.75, 1.15]; low = .04; roll = clamp(side / 14, -1, 1) * -.3; } else { L = up > 0 ? [-1.1, .45] : [-.55, .2]; K = up > 0 ? [1.4, .8] : [.7, .5]; out = .12; } lean += up * .12; }
    else { const dir = fwd < -.5 ? -1 : 1; L = [-w * .85 * amt * dir, w * .85 * amt * dir]; K = [.1 + Math.max(0, v) * 1.15 * amt, .1 + Math.max(0, -v) * 1.15 * amt]; low = .03 + Math.abs(v) * .05 * amt; twist = clamp(Math.atan2(side, Math.max(.5, Math.abs(fwd))), -.8, .8) * dir * amt; }
    const soft = (n, x, r = k) => (q[n] = q[n] === undefined || dt <= 0 && q[n] === undefined ? x : lerp(q[n], x, r)), run = h.wall || (h.ground && !h.slide) ? 1 : k; low = soft('low', low); lean = soft('lean', lean); roll = soft('roll', roll); twist = soft('twist', twist); out = soft('out', out); for (const i of [0, 1]) { L[i] = soft('L' + i, L[i], Math.max(k, run * .6)); K[i] = soft('K' + i, K[i], Math.max(k, run * .6)); }
    this.g.position.set(h.x, h.y, h.z); this.g.rotation.y = h.yaw + Math.PI; this.body.rotation.z = roll; this.hips.position.y = HIP - low; this.hips.rotation.y = -twist; this.chest.rotation.set(lean, twist, 0); this.leg.forEach(({ u, l, k }, i) => { u.rotation.set(L[i] - lean * .2, 0, out * k); l.rotation.x = K[i]; });
    // Kopf und Waffe folgen dem Blick, Neigung des Körpers wird herausgerechnet
    const pitch = -h.pitch, ads = h.ads, look = pitch - lean; this.head.rotation.set(look * .75, 0, -roll * .6); const md = this.melee, sw = h.swing || 0, lg = this.long && !md, x = md ? lerp(-.3, .12, sw) : lerp(lg ? -.13 : -.1, -.04, ads), y = md ? .34 + sw * .1 : lerp(lg ? .36 : .4, .56, ads), z = lg ? .24 : md ? .3 + sw * .2 : .43, cp = Math.cos(look), sn = Math.sin(look), oy = SHOULDER[1]; if (h.reload) { q.rl = (q.rl || 0) + dt * 7; } else q.rl = 0;
    const kick = h.flash ? .06 : 0, tip = look + (h.reload ? -.45 + Math.sin(q.rl) * .06 : 0) - kick * 3; this.hold.position.set(x, oy + (y - oy) * cp - (z - kick) * sn, (z - kick) * cp + (y - oy) * sn); this.hold.rotation.set(tip, 0, 0); const at = (dy, dz) => [this.hold.position.y + dy * Math.cos(tip) - dz * Math.sin(tip), this.hold.position.z + dz * Math.cos(tip) + dy * Math.sin(tip)];
    // Rechte Hand (-x) am Griff, linke am Vorderschaft, am Magazin oder am Seil
    const [ry, rz] = at(-.04, -.01), [ly, lz] = md ? [.12, .3] : h.reload ? at(-.16 + Math.sin(q.rl) * .06, .1) : lg ? at(-.02, .32) : at(-.06, .02); this.reach(this.arm[1], x - .01, ry, rz, -.7, -1, -.2); if (h.hook) { T.set(h.hx, h.hy, h.hz); this.g.updateMatrixWorld(true); this.chest.worldToLocal(T); const l = T.sub(S.set(...SHOULDER)).length(); T.multiplyScalar(.55 / l).add(S); this.reach(this.arm[0], T.x, T.y, T.z, .6, -1, 0); } else this.reach(this.arm[0], md ? .3 : x + (lg ? .03 : .07), ly, lz, .8, -1, 0);
  }
  // Seil von der linken Hand zum Haken
  line(h) { this.rope.visible = !!h.hook; if (!h.hook) return; this.g.updateMatrixWorld(true); T.set(0, -ARM[1], 0).applyMatrix4(this.arm[0].l.matrixWorld); this.rope.position.copy(T); this.rope.lookAt(h.hx, h.hy, h.hz); this.rope.scale.z = T.distanceTo(P.set(h.hx, h.hy, h.hz)); }
  // Mündung in der Welt
  muzzle(v = new THREE.Vector3()) { this.g.updateMatrixWorld(true); return v.set(0, .05, this.gun?.userData.muzzle || .4).applyMatrix4(this.hold.matrixWorld); }
}
// Übergroßes goldenes Geschoss für den Kugelflug, Spitze nach +z
export function bulletMesh() { const m = new THREE.Mesh(B('kugel', 'metall', 30).cyl(.05, .05, .2, 10, '#ffc53d', 0, 0, -.04, 1.5708, 0, 0, 1.5).cyl(.012, .05, .16, 10, '#ffe07a', 0, 0, .14, 1.5708, 0, 0, 1.7).cyl(.054, .054, .03, 10, '#a86a1c', 0, 0, -.1, 1.5708).geo(), layerMat({ ink: 1 })); return m; }
