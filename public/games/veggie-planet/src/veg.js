import { THREE, V, U, DIG, digUn, clamp, lerp, sstep, hash, noise } from './util.js';
import { MODGLSL, upView, carrotStars, isGhost } from './mods.js';
import { heldCoat } from './coats.js';

// kleiner Geometrie-Sammler: Position, Normale, Farbe, Blattanteil (0 an der Krone, 1 an der Spitze)
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.i = []; }
  v(p, n, c, l = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.l.push(l); return this.l.length - 1; }
  grid(w, h, off) { for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = off + j * w + i; this.i.push(a, a+w, a+1, a+1, a+w, a+w+1); } }
  add(geo, color, mat) { const g = mat ? geo.clone().applyMatrix4(mat) : geo, P = g.attributes.position, Q = g.attributes.normal, o = this.l.length; for (let i = 0; i < P.count; i++) this.v(V().fromBufferAttribute(P, i), V().fromBufferAttribute(Q, i), typeof color === 'function' ? color(V().fromBufferAttribute(P, i)) : color); const I = g.index; for (let i = 0; i < (I ? I.count : P.count); i++) this.i.push(o + (I ? I.getX(i) : i)); return this; }
  build(smooth) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.l, 1)); g.setIndex(this.i); if (smooth) g.computeVertexNormals(); return g; }
}
const col = h => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, clamp(t));
const LD = col(0x1f7a1c), LM = col(0x45b51f), LT = col(0xa4e63a), OR = col(0xff7212), OD = col(0xd94a06), OL = col(0xff9c2e);

// Karottengruen: gebogene Stiele mit runden, gewoelbten Blaettchen. ring = Ecken pro Blatt, dome = Woelbungsringe
function leaflet(G, c, d, side, up, len, wid, ring, dome, t, heart) {
  const off = G.l.length, soft = c.clone().sub(heart).normalize();
  for (let q = 0; q <= dome; q++) { const k = q / dome; for (let i = 0; i < (q ? ring : 1); i++) { const a = i / ring * 6.28318, x = Math.cos(a) * k, z = Math.sin(a) * k;
    const p = c.clone().addScaledVector(d, x * len).addScaledVector(side, z * wid * (1 - x * .18)).addScaledVector(up, (1 - k * k) * wid * .34 - x * x * len * .16);
    const n = soft.clone().multiplyScalar(.55).addScaledVector(d, x * .45).addScaledVector(side, z * .75).addScaledVector(up, .55).normalize();
    G.v(p, n, mix(mix(LD, LM, .35 + t * .75), LT, (t - .35) * .75 + x * .28 - (1 - k) * .1), t); } }
  for (let i = 0; i < ring; i++) G.i.push(off, off + 1 + i, off + 1 + (i + 1) % ring);
  for (let q = 1; q < dome; q++) for (let i = 0; i < ring; i++) { const a = off + 1 + (q - 1) * ring + i, b = off + 1 + (q - 1) * ring + (i + 1) % ring; G.i.push(a, a + ring, b, b, a + ring, b + ring); }
}
function fronds(G, count, { ring = 8, dome = 1, stem = 3, tube = 2, whole = false, seed = 1, tall = .30 } = {}) {
  const heart = V(0, tall * .3, 0);
  for (let f = 0; f < count; f++) {
    const inner = f < count * .38, a = f * 2.4 + hash(seed, f, 1) * .5, len = tall * (inner ? 1.08 : .92) * (.88 + hash(seed, f, 2) * .24), lean = inner ? .2 + hash(seed, f, 4) * .12 : .62 + hash(seed, f, 3) * .26;
    const out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), at = t => out.clone().multiplyScalar(.011 + len * lean * t * t).add(V(0, len * (t - .3 * lean * t * t * t), 0)), tan = t => at(t + .01).sub(at(t - .01)).normalize();
    const off = G.l.length; for (let j = 0; j <= stem; j++) { const t = j / stem * .96, p = at(t), T = tan(Math.max(t, .02)), b = side.clone().cross(T), r = lerp(.0085, .0035, t); for (let i = 0; i < tube; i++) { const q = tube === 2 ? i * Math.PI : i / (tube - 1) * 6.28318, n = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); G.v(p.clone().addScaledVector(n, r), n, mix(LD, LM, t * 1.2), t); } } G.grid(tube, stem + 1, off);
    if (whole) { const T = tan(.62), N = side.clone().cross(T).negate(); leaflet(G, at(.62), T, side, N, len * .42, .05, ring, dome, .72, heart); continue; }
    for (const [t, l, w, open] of [[.33, .030, .016, 1.05], [.49, .039, .020, .98], [.65, .041, .021, .88], [.81, .036, .020, .75]]) { const T = tan(t), N = side.clone().cross(T).negate(); for (const e of [-1, 1]) { const d = T.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, e * Math.sin(open)), s = side.clone().multiplyScalar(Math.cos(open)).addScaledVector(T, -e * Math.sin(open)); leaflet(G, at(t).addScaledVector(d, l * .86), d, s, N, l, w, ring, dome, t, heart); } }
    { const T = tan(.98), N = side.clone().cross(T).negate(); leaflet(G, at(.98), T, side, N, .040, .024, ring, dome, 1, heart); }
  }
}
// Wurzel: runde Schultern, weiche Ringe, stumpfe Spitze. bend und fork machen krumme Sorten
export const ROOT = .30; const RAD = .047;
export const rootRadius = t => RAD * lerp(1, .36, Math.pow(t, .85)) * Math.sqrt(clamp(1 - Math.pow(clamp((t - .88) / .12), 2)));
function root(G, rad, rings, { bend = 0, fat = 1, short = 1, y0 = 1, fork = 0 } = {}) {
  const off = G.l.length, L = ROOT * short;
  for (let j = 0; j <= rings; j++) { const t = j / rings * y0, y = -L * t; // t: 0 Krone, 1 Spitze
    const sh = Math.sqrt(clamp(1 - Math.pow(1 - clamp(t / .1), 2))), tip = Math.sqrt(clamp(1 - Math.pow(clamp((t - .88) / .12), 2)));
    const crease = Math.pow(.5 + .5 * Math.cos((t * 6.5 + .4) * Math.PI * 2), 10) * (t > .05 && t < .93 ? 1 : 0);
    const r = RAD * fat * (.3 + .7 * sh) * tip * lerp(1, .36, Math.pow(t, .85)) * (1 - crease * .055);
    for (let i = 0; i <= rad; i++) { const a = i / rad * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      G.v(V(x * r + bend * Math.sin(t * 2.6) * t + fork * t * t, y + (t < .1 ? .012 * (1 - sh) : 0), z * r), V(x, 0, z), mix(mix(OL, OR, t * 3 + .25), OD, crease * .75 + (t < .04 ? .7 : 0) + sstep(.8, 1, t) * .25 + (rad > 12 ? .5 * clamp(noise(x * 2.2, t * 34, z * 2.2) - .15) : 0))); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < rad; i++) { const a = off + j * (rad + 1) + i, w = rad + 1; G.i.push(a, a+1, a+w, a+1, a+w+1, a+w); }
  return off;
}
function smoothRoot(G, from) { // Normalen nur fuer die Wurzel neu berechnen, Naht schliessen
  const g = G.build(); const n = []; for (let k = 0; k < G.p.length; k++) n.push(0); const a = V(), b = V(), c = V();
  for (let k = 0; k < G.i.length; k += 3) { const [i, j, l] = [G.i[k], G.i[k+1], G.i[k+2]]; if (i >= from) continue; a.fromArray(G.p, i*3); b.fromArray(G.p, j*3).sub(a); c.fromArray(G.p, l*3).sub(a); b.cross(c); for (const q of [i, j, l]) { n[q*3] += b.x; n[q*3+1] += b.y; n[q*3+2] += b.z; } }
  const key = q => `${G.p[q*3].toFixed(5)},${G.p[q*3+1].toFixed(5)},${G.p[q*3+2].toFixed(5)}`, m = {}; for (let q = 0; q < from; q++) { const e = m[key(q)] ||= V(); e.add(a.fromArray(n, q*3)); }
  for (let q = 0; q < from; q++) m[key(q)].clone().normalize().toArray(G.n, q*3); g.dispose(); }

function carrot(seed, opt) { const G = new Geo(); root(G, 22, 40, opt); if (opt.fork) root(G, 18, 40, { ...opt, fork: -opt.fork, fat: .85, short: .86 }); smoothRoot(G, G.l.length); fronds(G, 9, { ring: 16, dome: 3, stem: 10, tube: 7, seed }); return G.build(); }
export const KIND = [{}, { bend: .035, fat: .95 }, { fat: 1.24, short: .84 }, { bend: -.03, short: 1.12, fat: .9 }, { fork: .045, fat: 1.05 }];
export const CARROTS = KIND.map(k => carrot(1, k));
// Diamant: gleiche Form, aber geschliffen. Versetzte Ringe ergeben dreieckige Facetten
const LV = [0, .025, .1, .25, .42, .59, .76, .9, 1];
function gemRoot(G, { bend = 0, fat = 1, short = 1, fork = 0 } = {}) { const off = G.l.length, n = 8, w = n + 1, L = ROOT * short; LV.forEach((t, j) => { const r = j ? Math.max(rootRadius(t), .003) * fat * 1.05 * (t < .05 ? .72 : 1) : .012 * fat; for (let i = 0; i <= n; i++) { const a = (i + (j % 2) * .5) / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); G.v(V(x * r + bend * Math.sin(t * 2.6) * t + fork * t * t, -L * t + (j ? 0 : .010), z * r), V(x, 0, z), OL); } });
  for (let j = 0; j < LV.length - 1; j++) for (let i = 0; i < n; i++) { const a = off + j * w + i; if (j % 2) G.i.push(a, a+1, a+w+1, a, a+w+1, a+w); else G.i.push(a, a+1, a+w, a+1, a+w+1, a+w); } }
const gems = [], gem = k => gems[k] ??= (() => { const G = new Geo(), o = KIND[k]; gemRoot(G, o); if (o.fork) gemRoot(G, { ...o, fork: -o.fork, fat: .85, short: .86 }); fronds(G, 9, { ring: 6, dome: 1, stem: 6, tube: 4, seed: 1 }); return G.build(); })();
export const variant = seed => { const h = hash(seed, 5); return h < .4 ? 0 : h < .62 ? 1 : h < .8 ? 2 : h < .95 ? 3 : 4; };
const EARTH = new THREE.Color().setRGB(.47, .165, .055), EARTHD = new THREE.Color().setRGB(.20, .062, .022);
function mound(G, rad, prof) { // Erdhuegel, aus dem nur die Schulter der Karotte schaut
  const off = G.l.length; for (const [r, y, c] of prof) for (let i = 0; i <= rad; i++) { const a = i / rad * 6.28318, k = r > .06 ? 1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5 + r * 30) : 1, tl = r < .06 ? .35 : r < .15 ? .95 : .5, n = V(Math.cos(a) * tl, 1, Math.sin(a) * tl).normalize(); G.v(V(Math.cos(a) * r * k, y + (r > .06 && r < .15 ? .008 * Math.sin(a * 4 + r * 50) : 0), Math.sin(a) * r * k), n, mix(EARTHD, EARTH, c), -1); }
  const w = rad + 1; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < rad; i++) { const a = off + j * w + i; G.i.push(a, a+1, a+w, a+1, a+w+1, a+w); } }
const MOUND = [[.040, -.020, .1], [.056, -.006, .75], [.078, -.012, 1], [.108, -.042, 1], [.146, -.084, 1], [.235, -.165, .92]];
export const moundGeo = (() => { const G = new Geo(); mound(G, 26, MOUND); return G.build(); })();
export const nearTuft = (() => { const G = new Geo(); mound(G, 15, [MOUND[0], MOUND[1], MOUND[3], MOUND[4], MOUND[5]]); { const from = G.l.length; root(G, 10, 3, { y0: .14 }); for (let i = from; i < G.l.length; i++) V(G.p[i*3], .035, G.p[i*3+2]).normalize().toArray(G.n, i*3); } fronds(G, 8, {}); return G.build(); })();
export const farTuft = (() => { const G = new Geo(); mound(G, 6, [[.035, -.008, 1], [.22, -.19, .92]]); fronds(G, 7, { ring: 6, stem: 1, whole: true, tall: .31 }); return G.build(); })();
// Loch, das nach dem Ziehen bleibt: weicher Erdwall mit dunkler Mitte
export const holeGeo = (() => { const G = new Geo(), rad = 18, prof = [[0,.012,0],[.028,.012,.05],[.043,.02,.25],[.06,.047,.8],[.085,.052,1],[.115,.03,1],[.17,-.06,.75]];
  for (const [r, y, c] of prof) for (let i = 0; i <= rad; i++) { const a = i / rad * 6.28318, w = 1 + .1 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5); G.v(V(Math.cos(a) * r * w, y * (1 + .22 * Math.sin(a * 4)), Math.sin(a) * r * w), V(0, 1, 0), mix(new THREE.Color().setRGB(.03, .009, .004), EARTH, c)); }
  const w = rad + 1; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < rad; i++) { const a = j * w + i; G.i.push(a, a+1, a+w, a+1, a+w+1, a+w); } return G.build(true); })();
export const holeMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
export const clodGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); v.multiplyScalar(1 + .14 * Math.sin(v.x * 4 + 1) * Math.cos(v.y * 3.5 + v.z * 3)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();

// ---- Feldpflanzen: Wind, Ausweichen vor dem Spieler, Druckwellen, Markierung. Alles auf der Grafikkarte
// odd: Pflanzen mit Eigenschaften, eigener Shader, damit das normale Feld schnell bleibt
export function tuftMaterial(odd = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide, ...(odd && { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) }); // Geister werden ueber die Kantenglaettung durchsichtig, ohne Sortieren
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float leaf; uniform float uTime, uAimK, uWob; uniform vec3 uPlayer, uAim, uGrab; uniform vec4 uRip[6]; varying float vAim, vCode, vSeed; varying vec3 vOp; ${DIG}`)
    .replace('#include <color_vertex>', `#include <color_vertex>
      vCode = 0.; vOp = position; vSeed = fract(dot(instanceMatrix[3].xyz, vec3(.37,.71,.53)));
      #ifdef USE_INSTANCING_COLOR
        float cd = floor(instanceColor.b * .5 + .001); vCode = cd; vColor.rgb = color * vec3(instanceColor.rg, instanceColor.b - cd * 2.); // Kennzahl steckt im Blauwert, siehe planet.js
      #endif
      if (leaf < -.5) { vColor.rgb = color; vCode = 0.; }`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 iw = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz, iu = normalize(iw), D = vec3(0.);
      float h = max(position.y, 0.), hh = h * h * 7.;
      vec3 wd = normalize(cross(iu, vec3(.31,.12,.94)));
      D += wd * (sin(uTime * 1.6 + dot(iw, vec3(.33,.27,.4))) * .10 + sin(uTime * 3.7 + dot(iw, vec3(1.7,2.1,1.3))) * .025);
      vec3 to = iw - uPlayer; float dy = dot(to, iu); to -= iu * dy; float d = length(to);
      float bob = 0.; float push = smoothstep(.95, .15, d) * smoothstep(1.2, .3, abs(dy));
      D += (to / max(d, .01) * .5 - iu * .22) * push;
      for (int i = 0; i < 6; i++) { float age = uTime - uRip[i].w; if (age > 2.5) continue;
        vec3 q = iw - uRip[i].xyz; float r = length(q); q -= iu * dot(q, iu);
        float amp = exp(-age * 1.9) * exp(-r * .42) * smoothstep(0., .12, age - r * .09);
        D += normalize(q + .001) * sin((age - r * .09) * 19.) * amp * .66 * uWob; bob += sin((age - r * .09) * 16.) * amp * .22 * uWob; }
      float dk = digK(iw); D *= dk;
      vAim = uAimK * step(distance(iw, uAim), .04);
      D += wd * sin(uTime * 15.) * .09 * vAim * uWob; transformed.y *= 1. + bob; transformed.xz *= 1. - bob * .5;
      transformed *= (1. + .07 * vAim * step(-.5, leaf)) * step(.04, distance(iw, uGrab)) * dk; vAim *= step(-.5, leaf);
      transformed += transpose(mat3(instanceMatrix)) * D * hh / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAim, vCode, vSeed; varying vec3 vOp; uniform vec3 uPlayer; uniform float uTime;${odd ? MODGLSL : ''}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);') // Rueckseiten genauso hell
      .replace('#include <emissivemap_fragment>', `vec3 me = diffuseColor.rgb * .13; ${odd ? `modSurf(diffuseColor.rgb, me, roughnessFactor, normal, diffuseColor.a, vViewPosition, vOp, ${upView}, floor(vCode + .5), vSeed, uTime, 0., 1.);` : ''} totalEmissiveRadiance += me + diffuseColor.rgb * .42 * vAim;`); };
  m.customProgramCacheKey = () => 'tuft' + odd; return m;
}
// Schatten der Pflanzen: ohne Erdhuegel, sonst streifen sich die Huegel selbst
export function tuftDepth() { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uGrab = U.uGrab; digUn(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float leaf; uniform vec3 uGrab; ${DIG}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n \n #ifdef USE_INSTANCING_COLOR\n if (instanceColor.b > 60.) transformed *= 0.;\n #endif\n transformed *= step(-.5, leaf) * step(.04, distance((modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz, uGrab)) * digK((modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz);'); }; m.customProgramCacheKey = () => 'tuftD'; return m; }
// ---- einzelne Karotte (gezogen, gehalten, liegend): dehnt und biegt sich ueber Uniforms
const deform = `
  float y0 = transformed.y; transformed.y *= uSt; transformed.xz *= 1. / sqrt(uSt);
  float k = y0 - uPiv; transformed.xz += uBend * k * abs(k) * 6. + uLeaf * leaf * leaf * .3;
  transformed.y -= dot(uLeaf, uLeaf) * leaf * leaf * .16;
  float jw = smoothstep(0., .1, abs(k)); transformed.xz += uWav * sin(k * 11. - uPh) * jw; transformed.xz *= 1. + length(uWav) * 3.2 * sin(k * 24. + uPh * 1.3) * jw;`;
export function carrotMesh(seed, tone = .5, kind = variant(seed), mod = 0) {
  const un = { uMod: { value: mod }, uHeat: { value: 0 }, uSeed: { value: seed % 97 / 97 }, uSt: { value: 1 }, uPiv: { value: 0 }, uBend: { value: new THREE.Vector2() }, uLeaf: { value: new THREE.Vector2() }, uWav: { value: new THREE.Vector2() }, uPh: { value: 0 } };
  const patch = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float leaf; varying float vLeaf; varying vec3 vOp; uniform float uSt, uPiv, uPh; uniform vec2 uBend, uLeaf, uWav;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLeaf = leaf; vOp = position;' + deform); };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide, clearcoat: .25, clearcoatRoughness: .45 });
  m.color.setRGB(.86 + tone * .28, .9 + tone * .2, .9);
  m.onBeforeCompile = s => { patch(s); s.uniforms.uPlayer = U.uPlayer; s.uniforms.uTime = U.uTime; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLeaf; varying vec3 vOp; uniform vec3 uPlayer; uniform float uTime, uMod, uSeed, uHeat;${MODGLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\n').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <emissivemap_fragment>', `vec3 me = diffuseColor.rgb * .24; if (uMod > .5) { modSurf(diffuseColor.rgb, me, roughnessFactor, normal, diffuseColor.a, vViewPosition, vOp, ${upView}, uMod, uSeed, uTime, uHeat, 0.); diffuseColor.rgb *= diffuse; me *= diffuse; } totalEmissiveRadiance += me;`); };
  m.customProgramCacheKey = () => 'carrot';
  const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.onBeforeCompile = patch; dm.customProgramCacheKey = () => 'carrotD';
  const mesh = new THREE.Mesh(mod % 5 === 2 ? gem(kind) : CARROTS[kind], m); if (mod) mesh.add(mesh.stars = carrotStars(un, deform, mod)); const coat = heldCoat(mod, patch, KIND[kind].fat || 1); if (coat) mesh.add(coat); if (isGhost(mod)) { m.transparent = true; } mesh.customDepthMaterial = dm; mesh.castShadow = !isGhost(mod); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.un = un; mesh.kind = { fat: 1, short: 1, ...KIND[kind] };
  // Loch vom Hineinstechen: flache dunkle Mulde, die sich mit der Karotte mitverformt
  let hm; const holes = []; mesh.hole = (p, n) => { if (!hm) { hm = new THREE.MeshStandardMaterial({ color: 0x5a1c04, roughness: 1 }); hm.onBeforeCompile = patch; hm.customProgramCacheKey = () => 'carrotHole'; } const g = new THREE.SphereGeometry(.0145, 18, 12); g.scale(1, 1, .16); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)); g.translate(p.x, p.y, p.z); g.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const h = new THREE.Mesh(g, hm); h.frustumCulled = false; mesh.add(h); holes.push(h); if (holes.length > 4) { const o = holes.shift(); mesh.remove(o); o.geometry.dispose(); } };
  mesh.free = () => { mesh.stars?.material.dispose(); coat?.material.dispose(); m.dispose(); dm.dispose(); hm?.dispose(); holes.forEach(h => h.geometry.dispose()); }; return mesh;
}
