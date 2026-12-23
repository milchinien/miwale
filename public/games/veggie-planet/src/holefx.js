import { THREE, V, noise, hash } from './util.js';
import { HOLE } from './planet.js';
// Ausbau des Lochs wie bei Tuermen in Bloons: die vorhandenen Teile werden Stufe fuer Stufe besser.
// rim 0..5: Groesse und Umrandung. lining 0..4: Material des Rohrs. pump 0..4: Glas, Muffen und Stuetzen.
const TAU = Math.PI * 2, RAD = HOLE.r;
export const SIZE = [.8, .9, .98, 1.07, 1.17, 1.28];

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
const EARTH = std(0x6e3a1c, { roughness: .95 }), PACKED = std(0x9a5c30, { roughness: 1 }), ROT = std(0x5b4a37, { roughness: 1 }), MORTAR = std(0x6f685f, { roughness: .95 });
const STONES = [0x9a938a, 0x85807a, 0xaca294].map(c => std(c, { roughness: .9 })), GRANITE = [0xc3c7ce, 0xb2b7c0].map(c => std(c, { roughness: .5, metalness: .15 }));
const GOLD = [0xffc21a, 0xf2ad0c].map(c => std(c, { roughness: .28, metalness: .45, emissive: 0x7a4600, emissiveIntensity: .55 })), IRON = std(0x41454f, { roughness: .45, metalness: .5 });

// Rohrhaut: Grundfarbe mit Rostflecken, Schlieren und Kratzern
function skin(base, rust, grime) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < rust; i++) { const px = hash(i, 1) * 512, py = hash(i, 2) * 128, r = 3 + hash(i, 3) ** 2 * 26; x.fillStyle = ['#6b3513cc', '#8d4a17aa', '#4a2410bb', '#a86a2a88'][i % 4]; for (let k = 0; k < 7; k++) { x.beginPath(); x.ellipse(px + (hash(i, k) - .5) * r * 1.8, py + (hash(k, i, 4) - .5) * r, r * (.2 + .5 * hash(i, k, 5)), r * (.15 + .3 * hash(i, k, 6)), 0, 0, TAU); x.fill(); } }
  x.fillStyle = `rgba(30,18,8,${grime})`; for (let i = 0; i < 90; i++) x.fillRect(hash(i, 7) * 512, hash(i, 8) * 128, 1 + hash(i, 9) * 3, 8 + hash(i, 10) * 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
}
// Farbe, Rost, Schmutz, Rauheit, Metall, Klarlack, Leuchten
const LINING = [['#6f7350', 130, .34, .95, .1, 0, 0], ['#4f8a3a', 30, .18, .65, .1, .2, 0], ['#b9c4d0', 0, .06, .3, .55, .6, 0], ['#d99a3d', 0, .03, .24, .55, .8, 0x3a1e00], ['#ffc41f', 0, 0, .18, .5, 1, 0x7a4600]];
const PUMP = { // Glas: Farbe, Leuchtfarbe, Staerke, Rauheit
  glass: [[0x8a7350, 0x2a1c08, .5, .75], [0x9fb4a8, 0x20443a, .4, .35], [0x7fd6ff, 0x2fc4f5, .55, .06], [0x8fe4ff, 0x35d0ff, .85, .04], [0xbff4ff, 0x5ae6ff, 1.25, .03]],
  // Muffen: Farbe, Rauheit, Metall
  ring: [[0x7a4a24, .95, .15], [0x55585e, .6, .35], [0xb9c4d0, .3, .55], [0xf4f7fb, .14, .65], [0xffc41f, .2, .5]],
  post: [[0x4a3524, .95, .1], [0x3a3f4a, .6, .3], [0x3a3f4a, .4, .45], [0x6d7480, .25, .6], [0x2b2f38, .2, .65]] };

const block = (a0, a1, r0, r1, h) => { // Ringstueck als fester Quader mit gebrochenen Kanten
  const b = Math.min(.022, h * .25), s = new THREE.Shape(); s.absarc(0, 0, r1 - b, -a1 + b, -a0 - b, false); s.absarc(0, 0, r0 + b, -a0 - b, -a1 + b, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g;
};
const rock = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); v.multiplyScalar(1 + .28 * noise(v.x * 1.4 + 9, v.y * 1.4, v.z * 1.4)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();

export class HoleFx {
  constructor(hole) { this.h = hole; this.g = new THREE.Group(); hole.g.add(this.g); this.skins = LINING.map(([c, r, d]) => skin(c, r, d)); }
  add(geo, m, p) { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; }
  at(a, r, y = 0) { const x = Math.cos(a) * r * RAD, z = Math.sin(a) * r * RAD; return V(x, this.h.gy(x, z) + y, z); }
  // Ringschicht aus n Quadern, fugen: Luecke zwischen ihnen, off: Versatz der Fugen
  ring(n, r0, r1, y, h, mats, gap, off = 0) { for (let i = 0; i < n; i++) { const a0 = (i + off) / n * TAU, a1 = a0 + TAU / n - gap, m = this.at((a0 + a1) / 2, (r0 + r1) / 2); this.add(block(a0, a1, r0 * RAD, r1 * RAD, h), mats[i % mats.length], V(0, m.y + y, 0)); } }
  build(lv) {
    this.g.traverse(o => { if (o.isMesh && o.geometry !== rock) o.geometry.dispose(); }); this.g.clear();
    this.h.setSize(SIZE[lv.rim]); this.ground(lv.rim); this.rim(lv.rim); this.pipe(lv.lining, lv.pump); this.h.scaleTo(this.h.size.x); // gebaut in Zielgroesse, dann waechst es federnd
  }
  ground(n) { const h = this.h; h.wallMat.color.set([0x8c8074, 0xc4b2a2, 0xe6ddd2, 0xffffff, 0xffffff, 0xffffff][n]); h.topStones(n === 0 ? 7 : 0); h.flag.material.color.set(n < 2 ? 0x9a8f80 : 0xffffff); }
  rim(n) { // alles buendig im Boden, nur wenige Zentimeter Kante
    if (n === 0) { // bruechige Erde: Brocken und zwei morsche Bretter
      for (let i = 0; i < 34; i++) { const a = hash(i, 11) * TAU, s = .03 + hash(i, 12) ** 2 * .08, o = this.add(rock, EARTH, this.at(a, 1.04 + hash(i, 13) * .36, .008)); o.scale.set(s * 1.3, s * .4, s); o.rotation.set(0, hash(i, 15) * 6, 0); }
      for (const a of [.9, 2.3]) { const o = this.add(new THREE.BoxGeometry(.62, .035, .13), ROT, this.at(a, 1.17, .016)); o.rotation.y = -a + 1.4; }
    } else if (n === 1) { // festgestampfte Erde
      this.ring(40, 1.0, 1.36, -.02, .048, [PACKED], 0);
    } else if (n === 2) { // erste Steinumrandung: flach eingelassene Feldsteine
      for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, o = this.add(rock, STONES[i % 3], this.at(a, 1.15 + (hash(i, 21) - .5) * .05, .008)); o.scale.set(.1 + hash(i, 22) * .035, .035 + hash(i, 23) * .012, .105 + hash(i, 24) * .03); o.rotation.y = -a; }
    } else if (n === 3) { // gepflastert, zwei versetzte Reihen in Moertel
      this.ring(36, 1.0, 1.36, -.02, .038, [MORTAR], 0); this.ring(22, 1.01, 1.17, -.01, .05, STONES, .025); this.ring(26, 1.185, 1.35, -.01, .05, STONES, .022, .5);
    } else if (n === 4) { // Granitplatten mit Eisenring
      this.ring(36, .99, 1.42, -.02, .038, [MORTAR], 0); this.ring(16, 1.0, 1.32, -.01, .055, GRANITE, .01); this.ring(48, 1.33, 1.41, -.01, .06, [IRON], 0);
    } else { // Gold
      this.ring(36, .98, 1.46, -.02, .038, [GOLD[1]], 0); this.ring(18, 1.08, 1.37, -.01, .058, GOLD, .012); this.ring(48, .99, 1.065, -.01, .068, [GOLD[1]], 0); this.ring(48, 1.385, 1.45, -.01, .068, [GOLD[1]], 0);
      for (let i = 0; i < 18; i++) { const o = this.add(rock, GOLD[0], this.at((i + .5) / 18 * TAU, 1.225, .05)); o.scale.set(.035, .015, .035); }
    }
  }
  pipe(lining, pump) {
    const h = this.h, M = h.mats, [, , , rough, metal, coat, glow] = LINING[lining];
    M.body.color.set(0xffffff); M.body.map = this.skins[lining]; M.body.roughness = rough; M.body.metalness = metal; M.body.clearcoat = coat; M.body.emissive.set(glow); M.body.emissiveIntensity = .6;
    const [gc, ge, gi, gr] = PUMP.glass[pump]; M.glass.color.set(gc); M.glass.emissive.set(ge); M.glass.emissiveIntensity = gi; M.glass.roughness = gr;
    const [rc, rr, rm] = PUMP.ring[pump]; for (const m of [M.collar, M.lip]) { m.color.set(rc); m.roughness = rr; m.metalness = rm; m.clearcoat = pump < 2 ? 0 : .8; m.emissive.set(pump === 4 ? 0x7a4600 : 0); }
    const [pc, pr, pm] = PUMP.post[pump]; M.post.color.set(pc); M.post.roughness = pr; M.post.metalness = pm; M.post.clearcoat = pump < 2 ? 0 : .6;
    if (lining === 0) for (const f of [.04, .12, .9, .95]) { const s = h.len * f, o = this.add(new THREE.CylinderGeometry(.147, .143, .09 + hash(f * 100 | 0) * .06, 16, 1, true), ROT, h.on_(s)); o.quaternion.setFromUnitVectors(V(0, 1, 0), h.on_(s, h.tan).normalize()); } // notduerftig umwickelte Lecks
  }
}
