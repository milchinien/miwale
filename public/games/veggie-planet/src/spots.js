import { THREE, V, clamp, lerp, sstep, hash, noise } from './util.js';
import { R, HOLE, MOUNDS, base, height } from './planet.js';
// Gemeinsames fuer alle Orte auf dem Planeten: Verteilung je Spielstand und das oertliche Achsenkreuz eines Ortes
export const HOLE_AT = V(HOLE.x, R, HOLE.z).normalize();
export const NEAR = [14, 24];                  // Kaninchenbau zu seiner Abgabestelle in Metern (Vorgabe: 10 bis 30)
export const APART = 180, APART_HOME = 85;     // Mindestabstand der Bauten draussen zueinander und zu denen an Abgabestellen
export const CLEAR = 45, APART_POI = 95;       // Mindestabstand der anderen Orte zu Bauten und zueinander
export const FAR = [[110, 135], [220, 280], [340, 410], [470, 540], [610, 690], [760, 840], [910, 990], [1070, 1150]]; // Bauten: Entfernung vom Loch
// Andere Orte: je Eintrag einer, Entfernung vom Loch. Nahe am Start stehen einfache, weiter weg die seltenen
export const KINDS = {
  old: [[260, 340], [620, 780]], giant: [[68, 88], [150, 260], [300, 450], [550, 750], [850, 1100]], meteor: [[190, 300], [420, 560], [700, 900], [1000, 1200]],
  scare: [[95, 170], [250, 380], [500, 650], [800, 1000]], ufo: [[330, 450], [800, 1000]], dish: [[460, 620]] };
const NAMES = ['Windy Hop', 'Clover Gate', 'Lazy Paw', 'Thumper Hill', 'Cotton End', 'Longear Rest', 'Far Whisker', "World's Bottom"];
export const arc = (a, b) => a.angleTo(b) * R; // Entfernung auf der Kugel
export const step = (from, a, dist) => { const s = Math.abs(from.y) < .9 ? V(0, 1, 0) : V(1, 0, 0), e = s.cross(from).normalize(), n = from.clone().cross(e); return from.clone().multiplyScalar(Math.cos(dist / R)).addScaledVector(e.multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)), Math.sin(dist / R)).normalize(); };
const slope = (d, r = 1.8) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 6; i++) { const h = height(step(d, i * 1.047, r)); lo = Math.min(lo, h); hi = Math.max(hi, h); } return (hi - lo) * 1.8 / r; };

// Plaetze aus der Zufallszahl des Spielstands: gleiche Zahl, gleiche Orte. Von mehreren Versuchen gewinnt der beste.
// Reihenfolge nicht aendern, sonst wandern die Orte in bestehenden Spielstaenden
export function layout(seed) {
  const burrows = [], pois = [], drops = [HOLE_AT], pick = (from, [lo, hi], ch, ok, score, n = 60) => { let best = null, top = -1e9; for (let t = 0; t < n; t++) { const d = step(from, hash(seed, ch, t) * 6.2832, lerp(lo, hi, hash(seed, ch, t + 500))); if (!ok(d)) continue; const s = score(d); if (s > top) { top = s; best = d; } } return best; };
  const high = d => height(d) - slope(d) * 12, flat = r => d => -slope(d, r), burrowOk = d => burrows.every(b => arc(b.up, d) >= (b.home ? APART_HOME : APART));
  burrows.push({ id: 'home0', name: 'Home Burrow', up: pick(HOLE_AT, NEAR, 100, d => arc(HOLE_AT, d) >= 10, flat()), home: true });
  FAR.forEach((r, i) => { const d = pick(HOLE_AT, r, i, burrowOk, high); if (d) burrows.push({ id: 'far' + i, name: NAMES[i], up: d, home: false }); });
  // Alte Loecher sind Abgabestellen und bekommen gleich ihren eigenen Bau
  KINDS.old.forEach((r, i) => { const d = pick(HOLE_AT, r, 200 + i, d => burrows.every(b => arc(b.up, d) >= APART_HOME + NEAR[1]) && pois.every(p => arc(p.up, d) >= APART), flat(), 200); if (!d) return; pois.push({ id: 'old' + i, kind: 'old', up: d }); drops.push(d);
    burrows.push({ id: 'home' + (i + 1), name: i ? 'Rusty Burrow' : 'Old Hole Burrow', up: pick(d, NEAR, 210 + i, e => burrows.every(b => arc(b.up, e) >= APART_HOME), flat()), home: true }); });
  let ch = 300; for (const kind in KINDS) if (kind !== 'old') KINDS[kind].forEach((r, i) => { const d = pick(HOLE_AT, r, ch++, d => burrows.every(b => arc(b.up, d) >= CLEAR) && pois.every(p => arc(p.up, d) >= APART_POI), kind === 'meteor' ? flat(6) : kind === 'ufo' ? flat(3) : high, 120); if (d) pois.push({ id: kind + i, kind, up: d }); });
  return { burrows, pois, drops };
}

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
const soil = new THREE.Color().setRGB(.20, .062, .022), light = new THREE.Color().setRGB(.47, .165, .056);
export const soilAt = (C, x, z, i) => C.copy(soil).lerp(light, clamp(.5 + .7 * noise(x * 2.4, i, z * 2.4) + .3 * noise(x * 9, 4, z * 9)));

// Ein Ort. Oertliche Achsen: y nach oben, +z zur naechsten Abgabestelle
export class Spot {
  constructor(o, i, scene, drops, rad) {
    Object.assign(this, o); this.i = i; this.rad = rad; this.near = Math.cos((rad + .6) / R); const u = this.up, drop = drops.filter(d => d !== u).reduce((a, b) => arc(b, u) < arc(a, u) ? b : a); this.r = base(u);
    const z = drop.clone().sub(u.clone().multiplyScalar(drop.dot(u))).normalize(), x = u.clone().cross(z); Object.assign(this, { x, z });
    const g = this.g = new THREE.Group(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, u, z)); g.position.copy(u).multiplyScalar(this.r); g.updateMatrixWorld(true); this.inv = g.matrixWorld.clone().invert(); scene.add(g);
  }
  // Zusaetzliche Bodenhoehe fuer alles, was darauf laeuft, liegt oder waechst. top(x, z): Hoehe an einer oertlichen Stelle
  lift(d) { if (d.dot(this.up) < this.near) return 0; const x = d.dot(this.x) * this.r, z = d.dot(this.z) * this.r; return Math.hypot(x, z) > this.rad ? 0 : this.top(x, z); }
  dir(x, z) { return this.up.clone().multiplyScalar(this.r).addScaledVector(this.x, x).addScaledVector(this.z, z).normalize(); }
  low(x, z) { const d = this.dir(x, z); return d.multiplyScalar(base(d)).applyMatrix4(this.inv).y; } // Gelaende an einer oertlichen Stelle
  at(x, y, z) { return V(x, y, z).applyMatrix4(this.g.matrixWorld); }
  local(p) { return p.clone().applyMatrix4(this.inv); }
  add(geo, mat, p, par = this.g) { const m = new THREE.Mesh(geo, mat); if (p) m.position.copy(p); m.castShadow = m.receiveShadow = true; par.add(m); return m; }
  // Erdreich als Scheibe um die Mitte. shape(x, z) gibt [Hoehe, Helligkeit] zurueck, radii: Ringe
  // open: in der Mitte offen, dort beginnt ein Schacht
  earth(radii, shape, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), W = 72, open = false) {
    const C = new THREE.Color(), pos = [], col = [], idx = [], put = (x, z, r) => { const [h, v] = shape(x, z); pos.push(x, this.low(x, z) + h - .12 * sstep(this.rad * .96, this.rad * 1.05, r), z); soilAt(C, x, z, this.i).multiplyScalar(v); col.push(C.r, C.g, C.b); }; put(0, 0, 0); const n = radii.length;
    for (const r of radii) for (let i = 0; i < W; i++) { const a = i / W * 6.28319; put(Math.cos(a) * r, Math.sin(a) * r, r); }
    for (let i = 0; i < W; i++) { const q = (i + 1) % W; if (!open) idx.push(0, q + 1, i + 1); for (let j = 0; j < n - 1; j++) { const p = j * W + 1; idx.push(p + i, p + q, p + W + i, p + q, p + W + q, p + W + i); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return this.add(g, mat); }
}
