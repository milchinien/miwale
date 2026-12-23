import { THREE, V, clamp, sstep, hash, noise } from './util.js';
import { nearTuft, farTuft, tuftMaterial, tuftDepth, holeGeo, holeMaterial } from './veg.js';
import { plantMod, fieldStars, ghostSeed, baseOf, isGhost, rollSprout, SPROUTS, sproutKey } from './mods.js';
import { fieldCoats } from './coats.js';

export const R = 400, N = 37;            // Radius in Metern, Felder pro Wuerfelseite
const ROWS = 13, PER = 24, PLANTS = ROWS * PER, SIZE = R * Math.PI / 2 / N, RIDGE = .085, FLAT = 2; // FLAT: so weit um das Loch bleibt der Boden eben (Meter)
const FACES = [[0,1,0, 1,0,0], [0,-1,0, 1,0,0], [1,0,0, 0,1,0], [-1,0,0, 0,1,0], [0,0,1, 1,0,0], [0,0,-1, 1,0,0]].map(f => {
  const n = V(f[0], f[1], f[2]), a = V(f[3], f[4], f[5]); return { n, a, b: n.clone().cross(a) };
});
const HOME = 18 * N + 18;                // mittlere Kachel oben, dort liegt das Loch
export const START = V(0, 1, 0);
export const HOLE = { x: 2.9, z: 1.3, r: 1.0 }, pit = { value: new THREE.Vector4(0, 0, 0, 0) }; // Tiefes Loch mitten im Feld und sein Ausschnitt im Boden (Mitte x z, Radius)

// Anordnung der Karotten: zufaellig gewachsen. Die geordneten Reihen mit Furchen sind eingelagert und nur ueber ?feld=reihen zu sehen
const WILD = new URLSearchParams(location.search).get('feld') !== 'reihen';

// Hoehe des Gelaendes ueber dem Radius, ohne Furchen
export function height(d) {
  const x = d.x, y = d.y, z = d.z;
  const dist = R * Math.acos(clamp(y, -1, 1)), m = sstep(14, 80, dist);
  // Weite Ebenen, daraus einzelne sanfte Huegel: hill ist auf den Ebenen 0 und auf den Kuppen 1, beides bleibt fast flach
  const hill = sstep(.08, .72, noise(x*2.2+5, y*2.2, z*2.2)), big = sstep(.15, .8, noise(x*1.5+20, y*1.5, z*1.5));
  const h = 5 + noise(x*1.2, y*1.2+9, z*1.2) * 2.5 + hill * (5 + noise(x*6, y*6+9, z*6) * 1.2) + big * 8 + noise(x*15, y*15, z*15+3) * .15;
  const ring = Math.exp(-(((dist - 85) / 34) ** 2)) * (3 + 2 * noise(x*9+2, y*9, z*9));
  return h * m + ring;
}
const faceDir = (f, u, v, out) => { const F = FACES[f], a = Math.tan((u / N * 2 - 1) * Math.PI / 4), b = Math.tan((v / N * 2 - 1) * Math.PI / 4);
  return out.set(F.n.x + F.a.x*a + F.b.x*b, F.n.y + F.a.y*a + F.b.y*b, F.n.z + F.a.z*a + F.b.z*b).normalize(); };
function faceUV(d) { let f = 0, best = -9; for (let i = 0; i < 6; i++) { const q = FACES[i].n.dot(d); if (q > best) { best = q; f = i; } }
  const F = FACES[f], c = x => clamp((Math.atan(x / best) * 4 / Math.PI + 1) / 2 * N, 0, N - 1e-6); return { f, u: c(F.a.dot(d)), v: c(F.b.dot(d)) }; }
function ridge(s, d) { // Bodenprofil 0..RIDGE: Furchen oder sanfte Buckel, am Loch eben. d: Richtung vom Mittelpunkt
  const L = R / Math.hypot(d.x, d.y, d.z), x = d.x * L, y = d.y * L, z = d.z * L, calm = y > 0 ? sstep(FLAT, FLAT + .8, Math.hypot(x - HOLE.x, z - HOLE.z)) : 1; if (!calm) return 0;
  return RIDGE * calm * (WILD ? clamp(.5 + .4 * noise(x * .55, y * .55, z * .55) + .2 * noise(x * 1.5 + 7, y * 1.5, z * 1.5)) : .5 - .5 * Math.cos(s * ROWS * Math.PI * 2));
}
// Zufaellige Plaetze in einem Feld (0..1): von einigen Versuchen gewinnt der mit dem meisten Abstand, so entstehen keine Reihen und keine Klumpen
function scatter(id) { const X = new Float32Array(PLANTS), Y = new Float32Array(PLANTS), wrap = a => Math.min(a = Math.abs(a), 1 - a);
  for (let k = 0; k < PLANTS; k++) { let best = -1; for (let t = 0; t < 6; t++) { const x = hash(id, k, 60 + t), y = hash(id, k, 70 + t); let m = 9; for (let i = 0; i < k && m > best; i++) m = Math.min(m, wrap(x - X[i]) ** 2 + wrap(y - Y[i]) ** 2); if (m > best) { best = m; X[k] = x; Y[k] = y; } } }
  return { X, Y }; }
export const PITS = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }; // weitere tiefe Loecher (pois.js): Mitte und Radius, 0 = keins
export const MOUNDS = []; // Erdhuegel auf dem Gelaende (burrows.js). lift(d): zusaetzliche Hoehe
export function base(d) { const q = faceUV(d), i = Math.floor(q.u); return R + height(d) + ridge(q.u - i, d); }
export function ground(d) { let h = base(d); for (const m of MOUNDS) h += m.lift(d); return h; }

// ---- Feld-Daten als Textur fuer den Boden-Shader: Reihenrichtung, Farbton, Rest-Bewuchs, ist Feld
const FD = new Uint8Array(N * N * 6 * 4);
for (let i = 0; i < N * N * 6; i++) { FD[i*4+2] = 255; }
const fdTex = new THREE.DataTexture(FD, N, N * 6); fdTex.needsUpdate = true;
const eye = { value: V(0, 1e6, 0) };

function groundMaterial(global) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = s => {
    s.uniforms.uFD = { value: fdTex }; s.uniforms.uEye = eye; s.uniforms.uPit = pit; s.uniforms.uPits = PITS;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 fuv; varying vec3 vF; varying vec3 vW; uniform vec3 uEye;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vF = fuv; vW = (modelMatrix * vec4(position, 1.)).xyz;
      ${global ? 'transformed -= normalize(position) * 9. * smoothstep(172., 140., distance(vW, uEye));' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vF; varying vec3 vW; uniform sampler2D uFD; uniform vec3 uEye; uniform vec4 uPit; uniform vec4 uPits[4];
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `
      if (vW.y > 0. && distance(vW.xz, uPit.xy) < uPit.z) discard;
      for (int i = 0; i < 4; i++) if (distance(vW, uPits[i].xyz) < uPits[i].w) discard;
      vec2 id = floor(clamp(vF.xy, 0., ${N}. - .0001)), f = vF.xy - id;
      vec4 fd = texelFetch(uFD, ivec2(int(id.x), int(id.y) + int(vF.z + .5) * ${N}), 0);
      float dist = distance(vW, uEye);
      float n1 = vn(vW * 1.7), n2 = vn(vW * .11), n3 = vn(vW * 6.), big = smoothstep(.25, .75, vn(vW * .017) * .65 + vn(vW * .05) * .35);
      float ridge = ${WILD ? 'mix(smoothstep(.15, .85, vn(vW * .8) * .7 + n1 * .3), .5, smoothstep(30., 90., dist))'
        : `mix(.5 - .5 * cos(6.28318 * f.x * ${ROWS}.), .5, smoothstep(.12, .42, max(fwidth(vF.x), fwidth(vF.y)) * ${ROWS}.))`};
      if (vW.y > 0.) ridge = mix(.45, ridge, smoothstep(${FLAT}., ${FLAT}.8, distance(vW.xz, vec2(${HOLE.x}, ${HOLE.z}))));
      vec3 soil = mix(mix(vec3(.15,.045,.018), vec3(.40,.145,.05), ridge * .85 + n3 * .22), mix(vec3(.19,.05,.02), vec3(.50,.17,.055), ridge * .85 + n3 * .22), big);
      vec3 leaf = mix(vec3(.10,.36,.035), vec3(.27,.56,.04), big) * (.75 + .5 * n2);
      soil = mix(soil, leaf, smoothstep(.2, .55, ridge) * fd.b * smoothstep(50., 105., dist) * .95);
      diffuseColor.rgb = soil;`);
  };
  m.customProgramCacheKey = () => 'ground' + global;
  return m;
}
const matNear = groundMaterial(false), matFar = groundMaterial(true);

const idxCache = {};
function gridIndex(w, h) { const k = w + 'x' + h; if (idxCache[k]) return idxCache[k];
  const a = []; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const p = j * w + i; a.push(p, p+1, p+w, p+1, p+w+1, p+w); }
  return idxCache[k] = new THREE.BufferAttribute(new Uint32Array(a), 1); }

const G = 16; // grobes Hoehenraster pro Feld, wird interpoliert
class Field {
  constructor(id) {
    this.id = id; this.f = Math.floor(id / (N * N)); const r = id - this.f * N * N; this.j = Math.floor(r / N); this.i = r - this.j * N;
    this.c = faceDir(this.f, this.i + .5, this.j + .5, V()); this.center = this.c.clone().multiplyScalar(R + height(this.c)); this.level = 0;
  }
  sample() { if (this.hg) return; const g = this.hg = new Float32Array((G + 3) ** 2), d = V();
    for (let j = -1; j <= G + 1; j++) for (let i = -1; i <= G + 1; i++) g[(j + 1) * (G + 3) + i + 1] = height(faceDir(this.f, this.i + i / G, this.j + j / G, d)); }
  h(s, t) { const x = clamp(s * G + 1, 0, G + 1.999), y = clamp(t * G + 1, 0, G + 1.999), i = x | 0, j = y | 0, a = x - i, b = y - j, w = G + 3, g = this.hg, p = j * w + i;
    return (g[p] * (1 - a) + g[p+1] * a) * (1 - b) + (g[p+w] * (1 - a) + g[p+w+1] * a) * b; }
  at(s, t, out) { return faceDir(this.f, this.i + s, this.j + t, out).multiplyScalar(R + this.h(s, t) + ridge(s, out)); }
  normal(s, t, out) { // Senkrechte auf dem Boden samt Buckeln und MOUNDS, gemessen ueber die Breite eines Erdhuegels. Pflanzen wachsen danach, sonst schweben ihre Erdhuegel am Hang
    const e = .2 / SIZE, top = (s, t) => { const p = this.at(s, t, V()), d = p.clone().normalize(); for (const m of MOUNDS) { const l = m.lift(d); if (l) p.addScaledVector(d, l); } return p; }, a = top(s + e, t).sub(top(s - e, t)), b = top(s, t + e).sub(top(s, t - e)); faceDir(this.f, this.i + s, this.j + t, out); a.cross(b).normalize(); return out.copy(a.dot(out) < 0 ? a.negate() : a); }
  mesh(nu, nv, ridged) { // Raster mit einem Rand, der als Schuerze nach unten zeigt
    this.sample(); const w = nu + 3, h = nv + 3, tmp = new Float32Array(w * h * 3), d = V(), pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), fuv = new Float32Array(w * h * 3), c = this.center;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (i - 1) / nu, t = (j - 1) / nv; faceDir(this.f, this.i + s, this.j + t, d).multiplyScalar(R + this.h(s, t) + (ridged ? ridge(s, d) : RIDGE * .4)).sub(c).toArray(tmp, (j * w + i) * 3); }
    const a = V(), b = V();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const I = clamp(i, 1, w - 2), J = clamp(j, 1, h - 2), p = (j * w + i) * 3, q = J * w + I, edge = I !== i || J !== j;
      d.fromArray(tmp, q * 3); if (edge) d.addScaledVector(this.c, -.8); d.toArray(pos, p);
      a.fromArray(tmp, (q + 1) * 3).sub(b.fromArray(tmp, (q - 1) * 3)); d.fromArray(tmp, (q + w) * 3).sub(b.fromArray(tmp, (q - w) * 3)); a.cross(d).normalize().toArray(nor, p);
      fuv[p] = this.i + clamp((I - 1) / nu, .0001, .9999); fuv[p+1] = this.j + clamp((J - 1) / nv, .0001, .9999); fuv[p+2] = this.f;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('fuv', new THREE.BufferAttribute(fuv, 3)); g.setIndex(gridIndex(w, h));
    const m = new THREE.Mesh(g, matNear); m.position.copy(c); m.receiveShadow = true; return m;
  }
  makePlants() { if (this.plants) return; const n = PLANTS, P = this.plants = [], W = WILD && scatter(this.id);
    for (let k = 0; k < n; k++) { const r = Math.floor(k / PER), q = k % PER, jx = (hash(this.id, k, 3) - .5) * .12, jy = (hash(this.id, k, 4) - .5) * .4;
      const a = W ? W.X[k] : (r + .5 + jx) / ROWS, b = W ? W.Y[k] : (q + .5 + jy) / PER, s = 1.3 + hash(this.id, k, 5) ** 2 * .6;
      const p = this.at(a, b, V()), up = this.normal(a, b, V()); { const d = p.clone().normalize(); for (const m of MOUNDS) { const l = m.lift(d); if (l) p.addScaledVector(d, l); } } p.addScaledVector(up, .098 * s);
      const quat = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.clone().add(V(hash(this.id, k, 6) - .5, hash(this.id, k, 7) - .5, hash(this.id, k, 8) - .5).multiplyScalar(.2)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hash(this.id, k, 9) * 6.28));
      P.push({ field: this, k, p, up, q: quat, s, tone: hash(this.id, k, 10), seed: Math.floor(hash(this.id, k, 11) * 1e6), mod: plantMod(this.id, k, p), gs: ghostSeed(p, this.center) }); }
  }
}
const M = new THREE.Matrix4(), S = V(), C = new THREE.Color();
function instances(geo, mat, count, center, fill, shadow) { const m = new THREE.InstancedMesh(geo, mat, count); fill(m); m.position.copy(center); m.castShadow = shadow; m.receiveShadow = shadow; m.instanceMatrix.needsUpdate = true;
  m.boundingSphere = new THREE.Sphere(V(), SIZE * .85); return m; }

export class Planet {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.fields = new Map(); this.pulled = new Map(); this.blocks = new Map(); 
    this.tuft = tuftMaterial(); this.odd = tuftMaterial(true); this.tuftD = tuftDepth(); this.hole = holeMaterial(); this.near = [];
    this.globe = this.makeGlobe(); this.root.add(this.globe);
    this.total = N * N * 6 * PLANTS; this.home = new Field(HOME); this.home.sample(); this.home.makePlants(); this.eaten = new Uint8Array(PLANTS / 8); this.setPit(1);
    this.centers = Array.from({ length: N * N * 6 }, (_, id) => { const f = Math.floor(id / (N * N)), r = id % (N * N); return faceDir(f, r % N + .5, Math.floor(r / N) + .5, V()); });
  }
  makeGlobe() { const n = N * 3, w = n + 1, pos = [], fuv = [], idx = [], d = V();
    for (let f = 0; f < 6; f++) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { faceDir(f, i / 3, j / 3, d); d.multiplyScalar(R + height(d)); pos.push(d.x, d.y, d.z); fuv.push(i / 3, j / 3, f); }
    for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = f * w * w + j * w + i; idx.push(p, p+1, p+w, p+1, p+w+1, p+w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fuv', new THREE.Float32BufferAttribute(fuv, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, matFar); m.frustumCulled = false; return m; }
  // Platz fuer Loch, Rohr, Muendung und Fahne: nur was wirklich darunter liegt, waechst nicht. k: Breite des Lochs
  setPit(k) { const E = new Uint8Array(PLANTS / 8), hit = (x, z, r) => Math.hypot(x, z) < r;
    for (const { p, k: i } of this.home.plants) { const x = p.x - HOLE.x, z = p.z - HOLE.z; if (hit(x, z, 1.52 * k + .34) || hit(x - 1.65 * k, z + .95 * k, .3) || hit(x + 1.45 * k, z - 1.2 * k, .5)) E[i >> 3] |= 1 << (i & 7); }
    const same = E.every((b, i) => b === this.eaten[i]); this.eaten = E; this.recount(); if (same) return; const F = this.fields.get(HOME); if (F) { F.wantTufts = true; this.q = null; } }
  recount() { let c = 0; const add = x => { for (; x; x &= x - 1) c++; }; this.eaten.forEach(add); for (const [id, b] of this.blocks) b.forEach((x, i) => add(id === HOME ? x & ~this.eaten[i] : x)); for (const [id, b] of this.pulled) { const w = this.blocks.get(id); b.forEach((x, i) => add(x & ~(w ? w[i] : 0) & ~(id === HOME ? this.eaten[i] : 0))); } this.left = this.total - c; }
  free(F, k) { const b = this.blocks.get(F.id); return !(b && b[k >> 3] >> (k & 7) & 1) && (F.id !== HOME || !(this.eaten[k >> 3] >> (k & 7) & 1)); }
  // Orte auf dem Feld (POIs): unter ihnen waechst nichts. list: { p: Mitte, r: Radius }
  setBlocks(list) { this.blocks.clear(); for (const { p, r } of list) { const n = p.clone().normalize(); for (let id = 0; id < this.centers.length; id++) { if (this.centers[id].angleTo(n) * R > SIZE * .8 + r) continue; const F = id === HOME ? this.home : new Field(id); F.sample(); F.makePlants(); for (const q of F.plants) if (q.p.distanceToSquared(p) < r * r) { let b = this.blocks.get(id); if (!b) this.blocks.set(id, b = new Uint8Array(PLANTS / 8)); b[q.k >> 3] |= 1 << (q.k & 7); } } } this.recount(); }
  // Spielstand: geerntete Pflanzen je Feld. Vor dem ersten update aufrufen
  load(map) { for (const [id, b] of map) { if (!(id >= 0 && id < this.centers.length) || b.length !== PLANTS / 8) continue; let c = 0; for (const x of b) for (let y = x; y; y &= y - 1) c++; this.pulled.set(id, b); FD[id * 4 + 2] = Math.round(255 * (1 - c / PLANTS)); } this.recount(); fdTex.needsUpdate = true; }
  isPulled(id, k) { const b = this.pulled.get(id); return !!b && (b[k >> 3] >> (k & 7) & 1) === 1; }
  // Seltene Karotte waechst in der Naehe einer Ernte: verwandelt eine schlichte Nachbarin im selben Feld. Gibt { p, code } zurueck
  sprout(pl) { const code = rollSprout(), F = pl.field; if (!code || !F.plants) return null;
    for (const r of [6, 14]) { const l = F.plants.filter(q => q !== pl && !baseOf(q.mod) && !isGhost(q.mod) && q.p.distanceToSquared(pl.p) < r * r && this.free(F, q.k) && !this.isPulled(F.id, q.k)); if (!l.length) continue;
      const p = l[Math.floor(Math.random() * l.length)]; SPROUTS.set(sproutKey(F.id, p.k), code); p.mod = plantMod(F.id, p.k, p.p); return { p, code }; } return null; }
  pull(pl) { const id = pl.field.id; SPROUTS.delete(sproutKey(id, pl.k)); let b = this.pulled.get(id); if (!b) this.pulled.set(id, b = new Uint8Array(PLANTS / 8)); b[pl.k >> 3] |= 1 << (pl.k & 7); this.left--;
    let c = 0; for (const x of b) for (let y = x; y; y &= y - 1) c++; FD[id * 4 + 2] = Math.round(255 * (1 - c / PLANTS)); fdTex.needsUpdate = true; const born = this.sprout(pl); if (pl.field.level) this.fillPlants(pl.field); return born; }
  fillPlants(F) { const near = F.level === 2;
    this.clearPlants(F);
    F.makePlants(); const all = F.plants.filter(p => this.free(F, p.k)), live = all.filter(p => !this.isPulled(F.id, p.k)), gone = near ? all.filter(p => this.isPulled(F.id, p.k)) : [];
    const plain = live.filter(p => !p.mod), odd = live.filter(p => p.mod), sow = (list, mat) => { const T = instances(near ? nearTuft : farTuft, mat, list.length, F.center, m => list.forEach((p, i) => { m.setMatrixAt(i, M.compose(S.copy(p.p).sub(F.center), p.q, V(p.s, p.s, p.s))); m.setColorAt(i, C.setRGB(.86 + p.tone * .28, .9 + p.tone * .2, .9 + 2 * p.mod)); }), near); T.customDepthMaterial = this.tuftD; this.root.add(T); return T; };
    if (plain.length) F.tufts = sow(plain, this.tuft); if (odd.length) F.odd = sow(odd, this.odd);
    if (F.stars = fieldStars(live, F.center)) this.root.add(F.stars); F.coats = fieldCoats(live, F.center); F.coats.forEach(m => this.root.add(m));
    if (gone.length) this.root.add(F.holes = instances(holeGeo, this.hole, gone.length, F.center, m => gone.forEach((p, i) => m.setMatrixAt(i, M.compose(S.copy(p.p).sub(F.center).addScaledVector(p.up, -.082 * p.s), p.q, V(p.s, p.s, p.s)))), false));
  }
  clearPlants(F) { for (const k of ['tufts', 'odd', 'holes']) if (F[k]) { this.root.remove(F[k]); F[k].dispose(); F[k] = null; } if (F.stars) { this.root.remove(F.stars); F.stars.geometry.dispose(); F.stars = null; } F.coats?.forEach(m => { this.root.remove(m); m.dispose(); }); F.coats = null; }
  // Eigenschaften neu verteilen (Regler-Menue), Felder der Reihe nach neu bepflanzen
  remod() { for (const F of this.fields.values()) { F.plants?.forEach(p => { p.mod = plantMod(F.id, p.k, p.p); }); F.wantTufts = true; } this.q = null; }
  setLevel(F, l) { if (F.level === l) return; F.level = l;
    if (F.ground) { this.root.remove(F.ground); F.ground.geometry.dispose(); F.ground = null; }
    if (l === 0) { this.clearPlants(F); this.fields.delete(F.id); return; }
    F.ground = l === 2 ? (WILD ? F.mesh(56, 56, true) : F.mesh(104, G, true)) : F.mesh(8, 8, false); this.root.add(F.ground);
    F.wantTufts = true; }
  // Detailstufen rund um den Spieler nachladen, mit festem Zeitbudget pro Bild
  update(dir, pos, budget = 3) {
    eye.value.copy(pos); const t0 = performance.now();
    if (!this.q || this.last.angleTo(dir) * R > 2) { this.last = dir.clone(); this.q = []; const c = Math.cos(182 / R), old = new Set(this.fields.keys());
      for (let id = 0; id < this.centers.length; id++) { const q = this.centers[id].dot(dir); if (q < c) continue; const d = Math.acos(Math.min(1, q)) * R, F = this.fields.get(id), cur = F ? F.level : 0;
        const want = d < (cur === 2 ? 25 : 20) ? 2 : d < (cur ? 180 : 168) ? 1 : 0; if (!want) continue; old.delete(id); const tufts = d < 100; if (cur !== want || (tufts && F.wantTufts) || (!tufts && (F.tufts || F.odd))) this.q.push({ id, want, d, tufts }); }
      for (const id of old) this.setLevel(this.fields.get(id), 0); this.q.sort((a, b) => a.d - b.d);
      this.near = null; }
    while (this.q.length && performance.now() - t0 < budget) { const e = this.q.shift(); let F = this.fields.get(e.id); if (!F) this.fields.set(e.id, F = new Field(e.id)); this.setLevel(F, e.want);
      if (e.tufts) { if (F.wantTufts) { this.fillPlants(F); F.wantTufts = false; } } else { this.clearPlants(F); F.wantTufts = true; } this.near = null; }
    if (!this.near) this.near = [...this.fields.values()].filter(F => F.level === 2 && F.plants);
  }
  // alle ziehbaren Karotten in Reichweite
  *around(pos, r) { for (const F of this.near) { if (F.center.distanceTo(pos) > SIZE + r) continue; for (const p of F.plants) if (p.p.distanceToSquared(pos) < r * r && this.free(F, p.k) && !this.isPulled(F.id, p.k)) yield p; } }
}
