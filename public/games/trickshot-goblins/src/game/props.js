// Dinge zum Beschießen (Kristall, Übungspuppe), der Steintisch des Shops und die Modelle der Gegenstände.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js'; import { Enemy } from '../fps/enemy.js'; import { viewModel } from '../fps/arsenal.js'; import { PROPS } from '../fps/reloads.js'; import { MORE } from './itemmodels.js';
const mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, B = (s, l = 'stein', d = 16) => new Builder(s, l, d);

// ---------- Ziele ----------
// hits: [x, y, z, Radius, Kopf] vom Fußpunkt aus
const KINDS = {
  crystal: { hits: [[0, 1.2, 0, .75], [0, 2.1, 0, .55], [0, 3, 0, .42, 1]], mid: 1.9, bar: 3.8, gibs: ['#c37bff', '#8f7bff', '#ff7be0', '#e8ddff', '#c37bff'], make: () => B('ziel', 'stein', 12).cyl(1, 1.3, .6, 8, '#6a6478', 0, .2, 0).l('metall', 14).cyl(.12, .62, 2.6, 5, '#c37bff', 0, 1.7, 0, .05, 0, .06, 1.7).cyl(0, .3, 1, 5, '#e2b8ff', .02, 3.4, 0, 0, 0, 0, 2).cyl(0, .32, 1.5, 5, '#8f7bff', .62, 1, .2, 0, 0, -.5, 1.7).cyl(0, .28, 1.2, 5, '#ff7be0', -.55, .85, -.2, .3, 0, .55, 1.7) },
  dummy: { hits: [[0, .75, 0, .36], [0, 1.4, 0, .5], [0, 2.18, 0, .34, 1]], mid: 1.3, bar: 2.8, gibs: ['#d9b362', '#b8863c', '#8a5a34', '#e8d9a0', '#d9b362'], make: () => B('puppe', 'rinde', 22).cyl(.7, .85, .18, 8, '#5a3c22', 0, .09, 0).cyl(.11, .14, 1.2, 6, '#7a5230', 0, .7, 0).l('bretter', 40).box(1.7, .13, .13, '#7a5230', 0, 1.62, 0).l('haut', 30).cyl(.42, .34, .95, 9, '#d9b362', 0, 1.38, 0).cyl(.36, .42, .16, 9, '#b8863c', 0, 1.92, 0).ico(.33, '#e3c585', 0, 2.2, 0, .04, 1.05, 1, 1).cyl(.05, .42, .3, 9, '#b0362c', 0, 2.52, 0).box(.1, .1, .03, '#2a1a20', -.11, 2.24, .3).box(.1, .1, .03, '#2a1a20', .11, 2.24, .3).box(.2, .05, .03, '#2a1a20', 0, 2.08, .31).cyl(.2, .2, .04, 10, '#ffffff', 0, 1.42, .41, 1.5708, 0, 0).cyl(.12, .12, .05, 10, '#d8362c', 0, 1.42, .43, 1.5708, 0, 0).l('laub', 14).cyl(.02, .16, .3, 6, '#e8c86a', -.93, 1.62, 0, 0, 0, 1.5708).cyl(.02, .16, .3, 6, '#e8c86a', .93, 1.62, 0, 0, 0, -1.5708) },
};
export class Target {
  constructor(scene, p, hp, kind, yaw = 0) {
    this.kind = kind; const K = KINDS[kind]; this.K = K; this.scene = scene; this.p = { x: p.x, y: p.y, z: p.z }; this.hp = this.max = this.ghost = hp; this.prop = true; this.dummy = kind === 'dummy';
    this.skin = { prop: 1, gibs: K.gibs, mid: K.mid, bar: K.bar, dmg: 0 }; this.g = new THREE.Group(); this.g.add(mesh(K.make())); this.g.position.set(p.x, p.y - .05, p.z); this.g.rotation.y = this.yaw = yaw; scene.add(this.g);
    Object.assign(this, { st: 'chase', fresh: true, air: false, trip: 0, fall: 0, rad: kind === 'dummy' ? .7 : 1.2, age: 1, far: 0, wob: 0, wv: 0, idle: 0, t: 0 });
  }
  spheres() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return this.K.hits.map(([x, y, z, r, head]) => ({ x: this.p.x + x * c + z * s, y: this.p.y + y, z: this.p.z - x * s + z * c, r, head: !!head })); }
  aim(head) { const s = this.spheres().find(q => q.head === !!head); return [s, s.r]; }
  react(d, power) { this.wv += 2 + power * 7; this.idle = 0; }
  // Die Puppe zählt nach einer Pause wieder als unberührt, damit OPENER erneut klappt
  update(dt) { this.t += dt; this.idle += dt; if (this.dummy && this.idle > 2) { this.hp = this.ghost = this.max; this.fresh = true; } }
  pose(rdt) { this.wv += (-this.wob * 140 - this.wv * 7) * rdt; this.wob += this.wv * rdt; this.g.rotation.x = Math.max(-.35, Math.min(.35, this.wob * .06)); this.ghost += (this.hp - this.ghost) * Math.min(1, rdt * 5); }
  remove() { this.scene.remove(this.g); this.g.children[0].geometry.dispose(); }
}
Target.prototype.ray = Enemy.prototype.ray;

// ---------- Steintisch ----------
export function shopStone(slots, gap) {
  const b = B('tisch', 'stein', 12), L = slots * gap + 1.6; b.box(L, .7, 1.9, '#7a7788', 0, .35, 0).box(L + .5, .3, 2.3, '#9a97a8', 0, .85, 0).box(L + .3, .18, 2.1, '#5d586a', 0, .09, 0);
  for (let i = 0; i < slots; i++) { const x = (i - (slots - 1) / 2) * gap; b.cyl(.62, .72, .2, 9, '#5d586a', x, 1.08, 0).cyl(.5, .5, .05, 9, '#ffd23c', x, 1.19, 0, 0, 0, 0, 1.4); }
  b.l('laub', 14).box(1.4, .12, 2.34, '#557a30', -L / 2 + .9, 1.02, 0).box(.9, .1, 2.34, '#6f8f3a', L / 2 - .7, 1.01, 0);
  return mesh(b);
}

// ---------- Lager ----------
// Eine Waffe als Ausstellungsstück: Lauf entlang -z, Mitte im Ursprung, ohne lose Nachladeteile
export function gunDisplay(spec) {
  const { root, parts } = viewModel(spec, propMat()), box = new THREE.Box3(), c = new THREE.Vector3(), g = new THREE.Group();
  for (const [name, m] of Object.entries(parts)) { if (PROPS.includes(name) || name === 'Old' || (spec.id === 'Python' && name === 'Rounds')) { m.visible = false; continue; } m.castShadow = true; m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  root.scale.multiplyScalar(spec.grip < 10 ? 1.9 : 1.35); root.position.copy(box.getCenter(c)).multiplyScalar(-root.scale.x); g.add(root); g.userData.low = box.getSize(c).y * root.scale.x / 2; return g;
}
export function abilityDisplay(id) {
  const b = B('ability-' + id, 'metall', 30);
  if (id === 'hook') { b.cyl(.07, .07, .7, 8, IRON, 0, 0, 0).cyl(.02, .12, .24, 8, '#4dd8ff', 0, .46, 0, 0, 0, 0, 1.6).cyl(.16, .16, .14, 9, DARK, 0, -.4, 0).cyl(.2, .2, .04, 9, '#c99a62', 0, -.3, 0).cyl(.2, .2, .04, 9, '#c99a62', 0, -.5, 0);
    for (const s of [-1, 1]) b.limb([0, .2, 0], [s * .34, .38, 0], .055, .045, 6, IRON).limb([s * .34, .38, 0], [s * .42, .08, 0], .045, .005, 6, '#4dd8ff').limb([0, .2, 0], [0, .38, s * .34], .055, .045, 6, IRON).limb([0, .38, s * .34], [0, .08, s * .42], .045, .005, 6, '#4dd8ff'); }
  // Faust, die nach oben schlägt
  else if (id === 'uppercut') { b.l('haut', 24).box(.46, .42, .4, '#ff8a5a', 0, .12, 0).box(.5, .16, .44, '#ff7a4a', 0, .36, .02).box(.16, .2, .44, '#e86a3c', -.3, .12, .04, 0, 0, .15).l('metall', 30).cyl(.25, .28, .34, 9, '#d8362c', 0, -.26, 0).cyl(.3, .3, .08, 9, W, 0, -.12, 0); for (const x of [-.18, -.06, .06, .18]) b.box(.02, .14, .03, '#a8401c', x, .36, .24); for (const s of [-1, 0, 1]) b.cyl(.005, .07, .2, 4, '#ffd23c', s * .24, .66 - Math.abs(s) * .08, 0, 0, 0, -s * .4, 1.7); }
  // Sanduhr
  else if (id === 'focus') { b.l('bretter', 40).cyl(.32, .32, .08, 8, '#8a5429', 0, .5, 0).cyl(.32, .32, .08, 8, '#8a5429', 0, -.5, 0); for (let i = 0; i < 3; i++) b.cyl(.03, .03, 1, 5, GOLD, Math.cos(i * 2.09) * .27, 0, Math.sin(i * 2.09) * .27); b.l('metall', 30).cyl(.24, .04, .42, 9, '#d8c8ff', 0, .23, 0, 0, 0, 0, 1.2).cyl(.04, .24, .42, 9, '#d8c8ff', 0, -.23, 0, 0, 0, 0, 1.2).cyl(.17, .03, .2, 8, '#b98cff', 0, .14, 0, 0, 0, 0, 1.8).cyl(.02, .2, .16, 8, '#b98cff', 0, -.36, 0, 0, 0, 0, 1.8); }
  else { for (let i = 0; i < 4; i++) b.cyl(.3, .3, .06, 10, IRON, 0, -.45 + i * .15, 0, 0, 0, i % 2 ? .12 : -.12); b.cyl(.34, .34, .08, 10, DARK, 0, -.55, 0).box(.18, .34, .12, '#ffd23c', 0, .28, 0).cyl(.005, .3, .34, 4, '#ffd23c', 0, .6, 0, 0, .785, 0, 1.6); }
  return mesh(b);
}

// ---------- Gegenstände ----------
// Kleine Modelle, etwa 0,7 m groß, Mitte im Ursprung
const W = '#ffffff', INK = '#2a1a20', GOLD = '#ffd352', IRON = '#c1c3c6', DARK = '#4c4f58', RED = '#d8362c';
const MODELS = { ...MORE,
  feather: b => b.l('haut', 30).cyl(.015, .035, .8, 5, '#e8dfc9', 0, -.02, 0, 0, 0, -.5).cyl(.02, .2, .6, 6, '#8fd8ff', .05, .06, 0, 0, 0, -.5).cyl(.02, .13, .3, 6, W, .17, .28, 0, 0, 0, -.5),
  banana: b => b.l('haut', 30).cyl(.09, .14, .3, 6, '#ffe04a', -.2, .02, 0, 0, 0, 1.2).cyl(.14, .14, .26, 6, '#ffe04a', .02, -.04, 0, 0, 0, 1.57).cyl(.14, .08, .3, 6, '#ffd23c', .25, .03, 0, 0, 0, 1.95).box(.08, .1, .08, '#6b4528', -.37, .09, 0),
  binoculars: b => b.l('metall', 30).cyl(.15, .2, .5, 8, DARK, -.2, 0, 0, 1.57).cyl(.15, .2, .5, 8, DARK, .2, 0, 0, 1.57).box(.2, .1, .14, IRON, 0, .04, 0).cyl(.14, .14, .03, 8, '#5ae0ff', -.2, 0, .26, 1.57, 0, 0, 1.6).cyl(.14, .14, .03, 8, '#5ae0ff', .2, 0, .26, 1.57, 0, 0, 1.6),
  knuckles: b => { b.l('metall', 30).box(.72, .18, .16, GOLD, 0, -.14, 0); for (const x of [-.27, -.09, .09, .27]) b.cyl(.1, .1, .16, 8, GOLD, x, .08, 0, 1.57).cyl(.05, .05, .17, 8, INK, x, .08, 0, 1.57); },
  straw: b => b.l('metall', 30).cyl(.16, .16, .42, 8, GOLD, 0, -.08, 0).cyl(.02, .15, .28, 8, '#c96a2a', 0, .27, 0).box(.34, .06, .34, '#8a5a20', 0, -.3, 0).cyl(.025, .025, .6, 5, '#e8c86a', .22, .05, .05, 0, 0, -.35),
  rag: b => b.l('haut', 26).box(.62, .08, .56, '#c9b08a', 0, 0, 0, .25, .4, .1).box(.36, .1, .3, '#a88f6a', .08, .08, .05, .2, -.3, -.1).box(.14, .03, .12, INK, -.14, .08, .1, .25, .4, .1).box(.09, .03, .09, INK, .18, .15, -.04, .2, 0, 0),
  gecko: b => { b.l('haut', 30).box(.34, .4, .16, '#4fce3a', 0, -.08, 0); for (const [x, h] of [[-.14, .2], [-.047, .26], [.047, .26], [.14, .2]]) b.box(.075, h, .12, '#4fce3a', x, .12 + h / 2 - .02, 0).ico(.065, '#c9ff8a', x, .12 + h, 0, 0); b.box(.1, .24, .12, '#3aa82c', .24, -.02, 0, 0, 0, -.8).box(.36, .1, .18, DARK, 0, -.32, 0); },
  halfpipe: b => { b.l('bretter', 40).box(.78, .07, .28, '#8a5429', 0, .04, 0).box(.2, .07, .28, '#8a5429', -.45, .1, 0, 0, 0, -.6).box(.2, .07, .28, '#8a5429', .45, .1, 0, 0, 0, .6).box(.72, .02, .2, RED, 0, .09, 0); for (const x of [-.25, .25]) for (const z of [-.14, .14]) b.cyl(.085, .085, .08, 8, GOLD, x, -.09, z, 1.57); },
  shades: b => { b.l('metall', 30).box(.74, .07, .07, GOLD, 0, .11, 0); for (const x of [-.19, .19]) b.box(.3, .2, .06, INK, x, 0, 0).box(.08, .05, .02, W, x - .07, .05, .04, 0, 0, .6); for (const x of [-.37, .37]) b.box(.05, .06, .4, GOLD, x, .11, -.18); },
  top: b => b.l('bretter', 40).cyl(.34, .03, .34, 9, RED, 0, -.12, 0).cyl(.12, .34, .2, 9, GOLD, 0, .15, 0).cyl(.05, .05, .24, 6, '#8a5429', 0, .36, 0).cyl(.355, .355, .06, 9, W, 0, .05, 0),
  monocle: b => { b.l('metall', 30); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.box(.19, .08, .1, GOLD, Math.cos(a) * .28, Math.sin(a) * .28, 0, 0, 0, a + 1.57); } b.cyl(.24, .24, .02, 10, '#9ee8ff', 0, 0, 0, 1.57, 0, 0, 1.3).box(.03, .34, .03, INK, .03, .03, .02, 0, 0, .7).box(.03, .2, .03, INK, -.07, -.07, .02, 0, 0, -.5).limb([.25, -.14, 0], [.4, -.42, 0], .02, .02, 4, GOLD); },
  piggy: b => { b.l('haut', 30).ico(.32, '#ff8fb4', 0, 0, 0, .02, .9, 1, 1).cyl(.13, .14, .14, 8, '#ff6a9a', .32, -.02, 0, 0, 0, 1.57).box(.02, .05, .03, INK, .4, -.02, -.04).box(.02, .05, .03, INK, .4, -.02, .04).box(.18, .03, .05, INK, -.02, .29, 0).cyl(.09, .09, .03, 8, GOLD, -.02, .36, 0, 1.57, 0, 0, 1.4); for (const x of [-.18, .16]) for (const z of [-.15, .15]) b.box(.09, .16, .09, '#ff6a9a', x, -.28, z); for (const z of [-.13, .13]) b.cyl(.01, .09, .15, 4, '#ff6a9a', .18, .3, z); },
  boots: b => { b.l('haut', 30); for (const [x, z] of [[-.19, -.06], [.19, .08]]) b.box(.2, .4, .22, '#3f7ad8', x, .06, z).box(.22, .14, .36, '#3f7ad8', x, -.18, z + .07).box(.23, .06, .38, W, x, -.27, z + .07).box(.21, .07, .23, GOLD, x, .25, z).cyl(.11, .11, .05, 8, IRON, x, -.34, z + .05).cyl(.09, .09, .05, 8, IRON, x, -.42, z + .05); },
  dentures: b => { b.l('haut', 30); for (const [y, up] of [[.14, -1], [-.14, 1]]) { b.box(.62, .14, .36, '#d8506a', 0, y, 0); for (let i = 0; i < 5; i++) b.box(.09, .11, .06, W, (i - 2) * .12, y + up * .1, .15); for (const x of [-.18, .18]) b.cyl(up > 0 ? .005 : .05, up > 0 ? .05 : .005, .2, 5, W, x, y + up * .15, .16); } },
  rubber: b => { b.l('haut', 30); for (const [x, y] of [[-.2, -.05], [.06, .08], [.27, -.1]]) b.cyl(.1, .1, .28, 8, '#ff7ab0', x, y, 0, 0, 0, -.4).ico(.105, '#ffa8cc', x + .055, y + .14, 0, 0).cyl(.11, .11, .05, 8, GOLD, x - .05, y - .13, 0, 0, 0, -.4); },
  bowling: b => b.l('metall', 30).ico(.36, '#3a2f7c', 0, 0, 0, 0, 1, 1, 1).cyl(.05, .05, .08, 7, INK, -.08, .14, .32, 1.2).cyl(.05, .05, .08, 7, INK, .09, .12, .33, 1.2).cyl(.055, .055, .08, 7, INK, .02, -.02, .35, 1.5),
  golden: b => b.l('metall', 30).cyl(.17, .17, .42, 9, GOLD, 0, -.1, 0, 0, 0, 0, 1.5).cyl(.02, .17, .32, 9, '#ffe98a', 0, .27, 0, 0, 0, 0, 1.7).cyl(.2, .2, .08, 9, '#c8861c', 0, -.33, 0),
  disc: b => b.l('metall', 30).cyl(.36, .3, .1, 12, '#ff7a2a', 0, 0, 0, .5, 0, .2, 1.4).cyl(.22, .27, .08, 12, '#ffe07a', .015, .07, .035, .5, 0, .2, 1.6).l('laub', 14).box(.1, .1, .03, '#4fce3a', -.05, .13, .1, -1, 0, .8).box(.1, .1, .03, '#4fce3a', .07, .13, .1, -1, 0, .8).box(.1, .1, .03, '#6fe85a', .01, .19, .06, -1, 0, .8),
  soles: b => { b.l('haut', 30); for (const [x, z, r] of [[-.18, -.05, .1], [.19, .06, -.1]]) b.box(.2, .06, .5, '#6b4528', x, .14, z, 0, r, 0).cyl(.17, .2, .14, 9, '#d8452e', x, .02, z + .05).cyl(.03, .04, .02, 6, W, x + .06, .08, z + .2).cyl(.07, .09, .2, 7, '#e8dcc0', x, -.14, z + .05); },
  wax: b => b.l('metall', 30).cyl(.3, .3, .2, 12, '#3f7ad8', 0, -.08, 0).cyl(.27, .27, .06, 12, '#fff0b0', 0, .04, 0, 0, 0, 0, 1.2).cyl(.31, .31, .07, 12, '#5a9aff', .26, .1, -.12, .3, 0, -1).box(.2, .09, .02, '#ffd23c', 0, -.08, .3),
  cloak: b => b.l('haut', 30).cyl(.08, .38, .62, 7, '#5a2f8a', 0, -.12, 0).cyl(.02, .2, .3, 7, '#6d3aa6', 0, .22, .02, .25, 0, 0).cyl(.12, .13, .05, 7, INK, 0, .13, .1, 1.2).cyl(.05, .05, .04, 7, GOLD, 0, .02, .2, 1.4),
  mirror: b => b.l('metall', 30).cyl(.3, .3, .06, 14, GOLD, 0, .12, 0, 1.57).cyl(.25, .25, .07, 14, '#bff2ff', 0, .12, .005, 1.57, 0, 0, 1.4).box(.05, .3, .02, W, -.06, .14, .045, 0, 0, -.6).cyl(.045, .06, .34, 7, GOLD, 0, -.32, 0),
  racket: b => { b.l('bretter', 40); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.box(.15, .05, .06, RED, Math.cos(a) * .25, .15 + Math.sin(a) * .3, 0, 0, 0, a + 1.57); } for (const x of [-.14, -.05, .05, .14]) b.box(.012, .5, .012, W, x, .15, 0); for (const y of [0, .1, .2, .3]) b.box(.44, .012, .012, W, 0, y, 0); b.cyl(.035, .04, .4, 6, '#6b4528', 0, -.34, 0); },
  bell: b => b.l('metall', 30).cyl(.1, .3, .42, 10, '#e8a72e', 0, 0, 0).cyl(.32, .3, .07, 10, '#ffd97a', 0, -.22, 0, 0, 0, 0, 1.2).ico(.07, INK, 0, -.29, 0, 0).cyl(.09, .1, .06, 8, '#f7c95a', 0, .23, 0).cyl(.04, .04, .2, 6, '#8a5429', 0, .36, 0),
  crown: b => { b.l('metall', 30).cyl(.3, .27, .2, 10, GOLD, 0, -.12, 0, 0, 0, 0, 1.3); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.cyl(.005, .1, .3, 4, GOLD, Math.sin(a) * .26, .1, Math.cos(a) * .26, 0, a, 0, 1.3).ico(.05, i % 2 ? '#4dd8ff' : '#ff4a6a', Math.sin(a) * .26, .27, Math.cos(a) * .26, 0, 1, 1.6, 1).ico(.045, '#4dffb0', Math.sin(a + .6) * .3, -.12, Math.cos(a + .6) * .3, 0, 1, 1.6, 1); } },
  diploma: b => b.l('haut', 30).box(.68, .5, .05, '#f4ead0', 0, .02, 0).box(.74, .07, .11, '#c99a62', 0, .29, 0).box(.74, .07, .11, '#c99a62', 0, -.25, 0).box(.42, .04, .02, INK, 0, .15, .04).box(.5, .025, .02, DARK, 0, .05, .04).box(.34, .025, .02, DARK, 0, -.02, .04).cyl(.1, .1, .04, 10, RED, .18, -.13, .05, 1.57, 0, 0, 1.3).box(.06, .18, .02, RED, .14, -.27, .05, 0, 0, -.3).box(.06, .18, .02, RED, .22, -.27, .05, 0, 0, .3),
};
export const ITEM_MODELS = Object.keys(MODELS);
const geos = {};
export function itemMesh(id, material = propMat()) { geos[id] ||= (() => { const b = B('item-' + id, 'korn', 20); MODELS[id](b); return b.geo(); })(); return new THREE.Mesh(geos[id], material); }
