// Low-Poly-Modelle aus einfachen Formen. Farbe kommt aus den Ecken, das Pixelmuster aus einer Textur-Ebene (Laub, Rinde, Stein ...).
import * as THREE from 'three'; import { layerMat, LID } from './textures.js'; import { Rng } from './rng.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), FIX = new Set(['mauer', 'efeu', 'bretter', 'binden']);
export class Builder {
  constructor(seed = 'x', layer = 'korn', d = 10) { this.p = []; this.n = []; this.u = []; this.c = []; this.r = new Rng(seed); this.l(layer, d); }
  // Textur-Ebene und Pixel pro Meter für alles, was danach kommt
  l(layer, d = this.d) { this.layer = layer; this.id = LID[layer]; this.d = d; return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, jitter = 0, glow = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (jitter) { const a = g.attributes.position, m = new Map(); for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map(v => (Math.round(v * 100) / 100 + 0).toFixed(2)).join(); if (!m.has(k)) m.set(k, 1 + this.r.range(-jitter, jitter)); const s = m.get(k); a.setXYZ(i, a.getX(i) * s, a.getY(i) * s, a.getZ(i) * s); } }
    g.scale(sx, sy, sz); g.computeVertexNormals(); const L = g.attributes.position, K = g.attributes.normal, k = this.d / 64, fix = FIX.has(this.layer), ou = fix ? 0 : this.r.next(), ov = fix ? 0 : this.r.next(), uv = [];
    for (let i = 0; i < L.count; i++) { const f = i - i % 3, nx = Math.abs(K.getX(f)), ny = Math.abs(K.getY(f)), nz = Math.abs(K.getZ(f)), X = L.getX(i), Y = L.getY(i), Z = L.getZ(i); ny > nx && ny > nz ? uv.push(X * k + ou, Z * k + ov) : nx > nz ? uv.push(Z * k + ou, Y * k + ov) : uv.push(X * k + ou, Y * k + ov); }
    M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(M); g.computeVertexNormals();
    const col = new THREE.Color(color), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i += 3) { const v = glow > 1 ? glow : this.r.range(.92, 1.06) * (this.thin ? 1.05 : .84 + .16 * N.getY(i)); for (let k = i; k < i + 3; k++) { this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k)); this.u.push(uv[k * 2], uv[k * 2 + 1], this.id); this.c.push(col.r * v, col.g * v, col.b * v); } }
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz, glow) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz, 1, 1, 1, 0, glow); }
  cyl(a, b, h, s, color, x, y, z, rx, ry, rz, glow) { return this.add(new THREE.CylinderGeometry(a, b, h, s), color, x, y, z, rx, ry, rz, 1, 1, 1, 0, glow); }
  ico(r, color, x, y, z, j = .12, sy = 1, glow, det = 0) { return this.add(new THREE.IcosahedronGeometry(r, det), color, x, y, z, 0, this.r.range(0, 6), 0, 1, sy, 1, j, glow); }
  // Ast oder Glied zwischen zwei Punkten
  limb(a, b, r0, r1, s, color) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return this.cyl(r1, r0, h, s, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z); }
  tri(v, color, x = 0, z = 0, ry = 0) { this.thin = true; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); this.add(g, color, x, 0, z, 0, ry); this.thin = false; return this; }
  blade(w, h, color, x, z, ry, lean) { return this.tri([-w, 0, 0, w, 0, 0, w * .6, h * .6, lean * .3, -w, 0, 0, w * .6, h * .6, lean * .3, -w * .6, h * .6, lean * .3, -w * .6, h * .6, lean * .3, w * .6, h * .6, lean * .3, 0, h, lean], color, x, z, ry); }
  leaf(w, h, out, color, ry) { return this.tri([-.04, 0, 0, .04, 0, 0, w, h, out * .45, -.04, 0, 0, w, h, out * .45, -w, h, out * .45, -w, h, out * .45, w, h, out * .45, 0, h * .72, out], color, 0, 0, ry); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uvl', this.u, 3], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; }
}
let mat, soft; export const propMat = () => mat ||= layerMat({ ink: .6 }); export const softMat = () => soft ||= layerMat({ ink: 0 }); export const isShared = m => m === mat || m === soft;
const B = (s, l, d) => new Builder(s, l, d);
// Laubbaum: krummer Stamm, Äste, kantige Laubballen
const tree = (seed, bark, leaf) => { const b = B(seed, 'rinde', 12), T = [.3, 2, .1], U = [-.05, 3.7, 0]; b.limb([0, -.5, 0], T, .62, .42, 7, bark).limb(T, U, .43, .33, 7, bark).limb(U, [1.7, 5.2, .6], .27, .14, 5, bark).limb(U, [-1.7, 5, -.5], .27, .13, 5, bark).limb(U, [.1, 6, -.6], .28, .16, 5, bark).limb([.2, 1.6, .1], [-1, 2.7, .7], .15, .05, 5, bark).limb([0, .1, 0], [.95, -.35, .3], .34, .12, 5, bark).limb([0, .1, 0], [-.75, -.35, .6], .32, .1, 5, bark); b.l('laub', 9); [[1.85, 0, 6.1, 0], [1.4, 1.95, 5.5, .7], [1.35, -1.95, 5.3, -.5], [1.15, .3, 5.7, -1.8], [1.1, .8, 7.4, -.2], [.75, -1.05, 2.85, .75]].forEach(([r, x, y, z], i) => b.ico(r, leaf[i % leaf.length], x, y, z, .13, .82, 1, 1)); return b; };
const pine = (seed, bark, leaf, snow) => { const b = B(seed, 'rinde', 12).cyl(.22, .42, 2.6, 6, bark, 0, .9, 0).l('nadel', 11); [[2.25, 2.3, 2.7], [1.95, 2.1, 3.9], [1.6, 1.9, 5.1], [1.2, 1.7, 6.2], [.8, 1.6, 7.2]].forEach(([r, h, y], i) => { b.add(new THREE.CylinderGeometry(.12, r, h, 9, 1), leaf[i % leaf.length], 0, y, 0, .03, i * .5, 0, 1, 1, 1, .09); if (snow) b.l('korn', 9).add(new THREE.CylinderGeometry(.1, r * .7, h * .66, 9, 1), snow, 0, y + h * .2, 0, .03, i * .5, 0, 1, 1, 1, .09).l('nadel', 11); }); return b; };
// Mauerrest mit Zinnen: Ziegel, optional Efeu
const ruin = (seed, l, c, moss) => { const b = B(seed, l, 15).box(4.4, 2.2, .8, c, 0, .7, 0).box(1.7, 1.1, .8, c, -1.35, 2.3, 0).box(.7, .7, .8, c, -1.85, 3.1, 0).box(.6, .55, .8, c, .9, 2.05, 0).box(1.1, .5, 1, c, 2.6, -.05, .7, .1, .5, .1).box(.7, .45, .55, c, 1.2, .05, 1.1, 0, -.6, .2); if (moss) b.l('laub', 14).box(1.8, .12, .92, moss, -1.3, 2.88, 0).box(1.5, .12, .92, moss, 1.45, 1.83, 0).box(.76, .1, .9, moss, -1.85, 3.47, 0); return b; };
const RUIN = [[-1.7, .55], [-.6, .55], [.5, .55], [1.6, .55]];
const fern = (seed, c) => { const b = B(seed, 'laub', 16); for (let i = 0; i < 9; i++) b.leaf(.26 + i % 3 * .06, .55 + i % 2 * .3, 1 + i % 3 * .25, c[i % c.length], i * .698 + i % 2 * .2); return b; };
// r = Kollisionsradius (0 = durchlaufbar), h = Höhe, sol = mehrere Kollisionskreise [Versatz, Radius], light = gebackenes Licht, sink = tiefer im Boden, tiny = Bodendeko ohne Kontur
function grassFan(seed,base,tip) {
  const b=B(seed,'laub',12);
  for (const a of [0,Math.PI/2]) {
    const outline=[[-.36,-.045],[-.56,.24],[-.27,.14],[-.39,.45],[-.13,.24],[-.09,.57],[.04,.28],[.29,.52],[.19,.21],[.53,.32],[.34,-.045]];
    for (let i=1;i<outline.length;i++) {
      const [x,y]=outline[i-1], [u,v]=outline[i];
      b.tri([0,-.045,0,u,v,0,x,y,0],base,0,0,a);
    }
  }
  const lo=new THREE.Color(base), hi=new THREE.Color(tip), c=new THREE.Color();
  for(let i=0;i<b.p.length;i+=3) c.lerpColors(lo,hi,Math.max(0,b.p[i+1]*1.7)).toArray(b.c,i);
  return b;
}
export const PROPS = {
  tree: { r: .5, h: 8, make: () => tree('t', '#8a4a2c', ['#6f8a3c', '#5c7a36', '#7a9440']) },
  tree2: { r: .5, h: 8, make: () => tree('t2', '#6b3a28', ['#c4702a', '#b05a26', '#d08a30']) },
  tree3: { r: .5, h: 8, make: () => tree('t3', '#a8452e', ['#6f7058', '#5d6354', '#7c7860']) },
  pine: { r: .45, h: 9, make: () => pine('p', '#6d3f28', ['#2f6248', '#35694a', '#2a5a45']) },
  pine2: { r: .45, h: 9, make: () => pine('p2', '#7a3a2c', ['#3f5a66', '#456272', '#3a5262']) },
  snowpine: { r: .45, h: 9, make: () => pine('sp', '#5a4034', ['#3b6a76', '#437482'], '#e6f2fb') },
  dead: { r: .4, h: 6, make: () => { const c = '#6b4d42', b = B('d', 'rinde', 12), U = [.3, 2.2, 0]; return b.limb([0, -.5, 0], U, .5, .32, 6, c).limb(U, [-.1, 4, .2], .32, .17, 5, c).limb(U, [1.6, 3.9, -.3], .2, .09, 5, c).limb([1.6, 3.9, -.3], [2.5, 4.4, .1], .09, .03, 4, c).limb([1.6, 3.9, -.3], [1.7, 5.1, -.6], .08, .02, 4, c).limb([-.1, 4, .2], [-1.3, 5.3, .5], .15, .04, 4, c).limb([-.1, 4, .2], [.5, 5.6, 0], .14, .03, 4, c).limb([.1, 1.4, 0], [-1.1, 2.7, .4], .14, .04, 4, c).limb([-1.1, 2.7, .4], [-1.8, 2.9, .2], .05, .02, 4, c); } },
  palm: { r: .4, h: 7, make: () => { const b = B('pa', 'rinde', 12).limb([0, -.4, 0], [.15, 2, 0], .36, .27, 7, '#a5713f').limb([.15, 1.9, 0], [.5, 3.9, 0], .28, .22, 7, '#b67f49').limb([.5, 3.8, 0], [1.1, 5.4, 0], .22, .17, 7, '#a5713f').l('laub', 12); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = Math.cos(a), s = Math.sin(a); b.box(1.5, .07, .62, i % 2 ? '#7f9a38' : '#93ab44', 1.1 + c * .75, 5.55, s * .75, 0, -a, .12).box(1.4, .07, .5, i % 2 ? '#738c34' : '#839c3c', 1.1 + c * 2, 5.25, s * 2, 0, -a, -.55); } return b; } },
  cactus: { r: .5, h: 4, make: () => B('ca', 'nadel', 14).cyl(.42, .48, 3.4, 8, '#4f8a3c', 0, 1.6, 0).ico(.42, '#5a9644', 0, 3.3, 0, 0).cyl(.24, .24, .9, 7, '#4f8a3c', .65, 1.6, 0, 0, 0, 1.57).cyl(.26, .26, 1.3, 7, '#5a9644', 1.05, 2.1, 0).ico(.26, '#5a9644', 1.05, 2.75, 0, 0).cyl(.22, .22, .8, 7, '#4f8a3c', -.6, 2.1, 0, 0, 0, 1.57).cyl(.23, .23, 1, 7, '#5a9644', -.95, 2.5, 0).ico(.23, '#5a9644', -.95, 3, 0, 0) },
  rock: { r: .9, h: 1.3, sink: .25, make: () => B('r', 'stein', 10).ico(1.1, '#8f949c', 0, .45, 0, .16, .85, 1, 1).ico(.5, '#83878f', 1, .15, .4, .2) },
  boulder: { r: 2.1, h: 3.6, sink: .5, make: () => B('bou', 'stein', 9).ico(2.4, '#8b9098', 0, 1.3, 0, .13, .9, 1, 1).ico(1.2, '#7d828b', 1.9, .5, .9, .18, .8, 1, 1) },
  sandrock: { r: .95, h: 1.8, sink: .25, make: () => B('sr', 'sand', 10).ico(1.2, '#c79a62', 0, .55, 0, .16, .9, 1, 1).ico(.8, '#d4a86c', .1, 1.5, 0, .2) },
  arch: { r: 5, h: 9, sink: .9, sol: [[-4, 1.5], [4, 1.5]], make: () => B('ar', 'sand', 8).add(new THREE.TorusGeometry(4, 1.25, 6, 10, Math.PI), '#b98a5c', 0, 0, 0, 0, 0, 0, 1, 1.5, 1.15, .1).ico(1.7, '#a87c52', -4.1, .6, .2, .18, .9, 1, 1).ico(1.8, '#b08458', 4.1, .7, -.2, .18, 1.1, 1, 1).ico(1.4, '#b98a5c', -1.4, 6.4, 0, .16, .8, 1, 1) },
  lavarock: { r: .8, h: 1.3, sink: .2, make: () => B('lr', 'stein', 10).ico(1, '#4a3c44', 0, .5, 0, .2, 1, 1, 1).ico(.4, '#ff6a1f', .55, .4, .55, .2, 1, 3) },
  log: { r: 1.2, h: .9, sink: .05, sol: [[-.9, .45], [0, .45], [.9, .45]], make: () => B('lo', 'rinde', 14).cyl(.4, .44, 2.8, 8, '#8a4f30', 0, .34, 0, 1.5708, 0, 1.5708).limb([.5, .5, 0], [.8, 1.1, .3], .13, .08, 5, '#8a4f30').l('haut', 26).cyl(.33, .33, .04, 8, '#c99a62', 1.41, .34, 0, 0, 0, 1.5708).cyl(.35, .35, .04, 8, '#c99a62', -1.41, .34, 0, 0, 0, 1.5708) },
  ruin: { r: 2.3, h: 2, sink: .2, sol: RUIN, make: () => ruin('ru', 'efeu', '#b5a294', '#6f8f3a') },
  ruin2: { r: 2.3, h: 2, sink: .2, sol: RUIN, make: () => ruin('ru2', 'mauer', '#c9a06a') },
  bush: { r: 0, h: 1, make: () => B('b', 'laub', 12).ico(.95, '#66843a', 0, .45, 0, .16, .75, 1, 1).ico(.65, '#587634', .9, .3, .2, .18, .8, 1, 1) },
  bush2: { r: 0, h: 1, make: () => B('b2', 'laub', 12).ico(.95, '#66694f', 0, .45, 0, .16, .75, 1, 1).ico(.65, '#585f52', .9, .3, .2, .18, .8, 1, 1) },
  fern: { r: 0, h: 1, make: () => fern('fe', ['#7d9a48', '#6a8840', '#8fa850']) },
  fern2: { r: 0, h: 1, make: () => fern('fe2', ['#5f8088', '#527078', '#6f9094']) },
  mushroom: { r: .3, h: 1.7, light: ['#5fe0ff', 9, 1.1], make: () => B('m', 'haut', 20).cyl(.16, .24, 1.2, 6, '#e6dcc6', 0, .5, 0).cyl(.12, .9, .6, 8, '#4bc3ff', 0, 1.3, 0, 0, 0, 0, 1.6).cyl(.1, .14, .6, 5, '#e6dcc6', .7, .2, .3).cyl(.06, .42, .3, 7, '#7be8ff', .7, .6, .3, 0, 0, 0, 1.6) },
  crystal: { r: .6, h: 2.4, light: ['#c06bff', 12, 1.7], make: () => B('cr', 'metall', 14).cyl(0, .4, 2.5, 5, '#c37bff', 0, 1.1, 0, .1, 0, .12, 1.7).cyl(0, .28, 1.6, 5, '#8f7bff', .5, .7, .2, 0, 0, -.5, 1.7).cyl(0, .25, 1.3, 5, '#ff7be0', -.4, .55, -.2, .3, 0, .5, 1.7) },
  icespike: { r: .6, h: 2.6, make: () => B('is', 'metall', 14).cyl(0, .5, 2.8, 5, '#a8dcf0', 0, 1.2, 0, .08, 0, .1, 1.05).cyl(0, .32, 1.7, 5, '#cdeefa', .55, .7, .2, 0, 0, -.4, 1.05) },
  pillar: { r: .75, h: 5, make: () => B('pi', 'stein', 16).box(1.6, .5, 1.6, '#8f889c', 0, .25, 0).cyl(.52, .6, 4, 8, '#a59eb2', 0, 2.4, 0).box(1.5, .5, 1.5, '#8f889c', 0, 4.6, 0) },
  broken: { r: .75, h: 2.4, make: () => B('br', 'stein', 16).box(1.6, .5, 1.6, '#a09788', 0, .25, 0).cyl(.52, .6, 1.8, 8, '#b8ae9c', 0, 1.3, 0).cyl(.35, .52, .5, 7, '#a09788', .1, 2.3, 0, .2).cyl(.5, .5, 1.3, 8, '#aca290', 1.5, .45, .5, 1.57, .5) },
  grave: { r: .5, h: 1.4, make: () => B('g', 'stein', 22).box(.95, 1.2, .28, '#8a8696', 0, .55, 0, -.07).cyl(.475, .475, .28, 10, '#8a8696', 0, 1.15, -.045, 1.5, 0, 0).box(.5, .07, .04, '#3a3644', 0, .95, .13, -.07).box(.36, .07, .04, '#3a3644', 0, .78, .14, -.07).l('rinde', 12).box(1.2, .2, 1.9, '#5a4b45', 0, .05, .95) },
  crate: { r: .7, h: 1.2, make: () => B('ct', 'bretter', 44).box(1.1, 1.1, 1.1, '#b8793f', 0, .57, 0).box(1.22, .2, 1.22, '#8a5429', 0, .1, 0).box(1.22, .2, 1.22, '#8a5429', 0, 1.05, 0).box(.2, 1, 1.22, '#8a5429', -.51, .57, 0).box(.2, 1, 1.22, '#8a5429', .51, .57, 0) },
  barrel: { r: .5, h: 1.3, make: () => B('ba', 'rinde', 26).cyl(.4, .48, .6, 9, '#a5642f', 0, .92, 0).cyl(.48, .4, .62, 9, '#a5642f', 0, .31, 0).l('metall', 20).cyl(.47, .47, .11, 9, '#6d727c', 0, .3, 0).cyl(.47, .47, .11, 9, '#6d727c', 0, .94, 0) },
  torch: { r: 0, h: 2, light: ['#ff9a3d', 15, 2.2], make: () => B('to', 'rinde', 24).cyl(.1, .16, 2, 5, '#6b4528', 0, 1, 0).cyl(.26, .14, .35, 6, '#4c4f58', 0, 2, 0).cyl(0, .22, .7, 5, '#ff8a1f', 0, 2.5, 0, 0, 0, 0, 3).cyl(0, .12, .45, 5, '#ffe36b', 0, 2.42, .06, 0, 0, 0, 3.4) },
  lamp: { r: .25, h: 3.6, light: ['#ffd27a', 11, .8], make: () => B('la', 'metall', 20).cyl(.09, .16, 3.2, 6, '#3b4250', 0, 1.6, 0).box(.5, .6, .5, '#ffe08a', 0, 3.5, 0, 0, 0, 0, 2.2).cyl(.05, .5, .35, 4, '#3b4250', 0, 3.95, 0, 0, .78) },
  statue: { r: .9, h: 4.4, make: () => B('st', 'stein', 18).box(1.8, .8, 1.8, '#8f897c', 0, .4, 0).cyl(.5, .4, 1.5, 7, '#b0a898', 0, 1.6, 0).ico(.42, '#bdb5a5', 0, 2.8, 0, .05, 1.1, 1, 1).cyl(0, .5, .6, 7, '#a59f93', 0, 3.25, 0).limb([.5, 2.2, 0], [.85, 1.5, .4], .17, .13, 6, '#a59f93').limb([-.5, 2.2, 0], [-.6, 1.2, .2], .17, .13, 6, '#a59f93').l('metall').box(.12, 2.6, .12, '#8a8d94', .85, 2, .45).cyl(0, .2, .6, 4, '#a4a8b0', .85, 3.6, .45) },
  bones: { r: 0, h: .5, make: () => B('bo', 'haut', 30).ico(.3, '#e8dfc9', 0, .22, 0, .05, .9, 1, 1).box(.3, .16, .2, '#d9cfb6', 0, .06, .2).box(.09, .1, .05, '#241c20', -.1, .24, .27).box(.09, .1, .05, '#241c20', .1, .24, .27).limb([.2, .06, -.5], [.9, .1, -.1], .06, .06, 5, '#e8dfc9').limb([.1, .1, -.1], [.8, .06, -.6], .06, .06, 5, '#d9cfb6') },
  tuft: { r:0, h:.6, tiny:1, make:()=>grassFan('tuft','#38592e','#8bac52') },
  tuft2: { r:0, h:.6, tiny:1, make:()=>grassFan('tuft2','#334761','#679699') },
  drytuft: { r:0, h:.6, tiny:1, make:()=>grassFan('drytuft','#885931','#e6b959') },
  flower: { r: 0, h: .6, tiny: 1, make: () => { const b = B('fl');[['#e8c84a', 0, 0], ['#d8709c', .5, .3], ['#e8e4dc', -.3, .5]].forEach(([c, x, z]) => b.blade(.04, .5, '#5a7a34', x, z, .4, 0).box(.2, .08, .2, c, x, .5, z, .3, .6, 0)); return b; } },
  pebble: { r: 0, h: .2, tiny: 1, make: () => B('pe', 'stein', 20).ico(.18, '#8b8d94', 0, .08, 0, .2).ico(.12, '#a5a7ad', .4, .05, .2, .2) },
  cloud: { r: 0, h: 3, make: () => B('cl', 'korn', 2).ico(4, '#ffffff', 0, 0, 0, .1, .45, 1.2, 1).ico(3, '#f3f8ff', 4, -.3, 1, .1, .45, 1.2, 1).ico(2.6, '#ffffff', -4, -.2, -.6, .1, .45, 1.2, 1) },
};
const geos = new Map(); export const propGeo = k => { if (!geos.has(k)) geos.set(k, PROPS[k].make().geo()); return geos.get(k); };
const mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; };
export const TOTEMS = [{ id: 'kraft', name: 'Totem of Power', color: '#ff5a3c' }, { id: 'gier', name: 'Totem of Greed', color: '#ffd23c' }, { id: 'leben', name: 'Totem of Life', color: '#5dff7a' }, { id: 'chaos', name: 'Totem of Chaos', color: '#d05cff' }];
import shapes from './relicMeshes.js';
const palette = { iron:'#c1c3c6', edge:'#80838d', dark:'#30222a', oak:'#a75827', pine:'#c87532', coin:'#ffd352', stone:'#858893', shade:'#505464', light:'#aaaab0' };
function model(name, gold=false) {
  const b = B(name);
  for (const [key,[vertices,index]] of Object.entries(shapes[name])) {
    if (key === 'gem') continue;
    const wood = key === 'oak' || key === 'pine';
    const metal = ['iron','edge','coin'].includes(key);
    const color = (gold && {iron:'#ffe083',edge:'#bb7a22',oak:'#78372a',pine:'#974627'}[key]) || palette[key];
    const geo = new THREE.BufferGeometry().setIndex(index).setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    b.l(wood ? 'bretter' : metal ? 'metall' : 'stein', wood ? 48 : 20).add(geo,color);
  }
  return mesh(b);
}

// A single transparent mesh for the whole fan of light.
function burst(group,color,y) {
  const v = [];
  for (let i=0;i<11;i++) {
    const a=i*2.4, r=.35+(i%4)*.24, h=1.35+(i%3)*.65;
    v.push(0,0,0,r*Math.cos(a-.24),h,r*Math.sin(a-.24),r*Math.cos(a+.24),h,r*Math.sin(a+.24));
  }
  const rays = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),
    new THREE.MeshBasicMaterial({color,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
  rays.position.y=y;
  rays.visible=false;
  group.add(rays);
  let start;
  return (t,active) => {
    if (!active) return 0;
    start ??= t;
    const age=t-start, u=Math.min(1,age/1.1);
    rays.visible=u<1;
    rays.rotation.y=age*1.7;
    rays.scale.setScalar(Math.min(1,age*4));
    rays.material.opacity=.62*Math.sin(Math.PI*Math.sqrt(u));
    return age;
  };
}
export function makeChest(gold) {
  const g=new THREE.Group(), lid=model('lid',gold);
  lid.position.set(0,.87,-.59);
  g.add(model('chest',gold),lid);
  const flash=burst(g,gold ? '#fff29c' : '#ffe3a1',.91);
  g.userData.lid=lid;
  g.userData.animate=(t,p)=>{
    const u=Math.min(1,flash(t,p.open)/.62), v=u-1;
    lid.rotation.x=-1.87*(1+2.35*v*v*v+1.35*v*v);
  };
  return g;
}
// moons: kleine Splitter, die um die Kugel kreisen. Boost-Totems zeigen damit ihre Seltenheit.
export function makeTotem(color, shape, moons = 0) {
  const id=TOTEMS.find(type=>type.color===color)?.id;
  const name=shape || ({kraft:'moai',leben:'keeper',gier:'lantern',chaos:'altar'})[id] || 'moai';
  const g=new THREE.Group(), [v,index]=shapes[name].gem;
  const mat=new THREE.MeshBasicMaterial({color});
  const runes=new THREE.Mesh(new THREE.BufferGeometry().setIndex(index).setAttribute('position',new THREE.Float32BufferAttribute(v,3)),mat);
  const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.32),mat);
  orb.position.y=3.92;
  for (let i=0;i<moons;i++) {
    const a=i/moons*Math.PI*2, m=new THREE.Mesh(new THREE.OctahedronGeometry(.13),mat);
    m.position.set(Math.cos(a)*.85,0,Math.sin(a)*.85);
    orb.add(m);
  }
  g.add(model(name),runes,orb);
  const flash=burst(g,color,1.35);
  g.userData.orb=orb;
  g.userData.animate=(t,p)=>{
    const age=flash(t,p.used), wave=Math.sin(t*2.6+p.x);
    orb.visible=!p.used;
    orb.rotation.y=t*1.8;
    orb.position.y=3.92+wave*.13;
    orb.scale.set(.84,1.22+.1*wave,.84);
    mat.color.set(color).multiplyScalar(p.used ? .07+2*Math.max(0,1-age*1.6) : 1.15+.32*wave);
  };
  return g;
}
export function makePortal(color = '#ff1f29') { const g = new THREE.Group(), b = B('po', 'stein', 14).box(5, .4, 3, '#5d586a', 0, .2, 0); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.box(.9, 1.15, .9, i % 2 ? '#716b80' : '#878094', Math.cos(a) * 2.3, 2.9 + Math.sin(a) * 2.3, 0, 0, 0, a); } b.l('haut', 16).cyl(0, .3, 1.2, 5, '#e8dfc9', 1.5, 5.7, 0, 0, 0, -.5).cyl(0, .3, 1.2, 5, '#e8dfc9', -1.5, 5.7, 0, 0, 0, .5); g.add(mesh(b));
  const s = new THREE.Mesh(new THREE.CircleGeometry(2, 16), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float t;uniform vec3 c;void main(){vec2 p=floor(v*7.)/7.;float r=length(p),a=atan(p.y,p.x);float s=step(.1,sin(a*3.+r*5.-t*4.));gl_FragColor=vec4(mix(c*.28,c*1.35,s)*(1.3-r*.3),.3);}' })); s.position.y = 2.9; g.add(s); g.userData.swirl = s; return g; }
