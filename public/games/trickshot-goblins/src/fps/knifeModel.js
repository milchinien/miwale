// Butterflymesser, Hand und Unterarm. Vorbild ist das Messer aus der Aufnahme, die auch die Bewegungen liefert (knifeTakes.js):
// schlanke, dunkle Kanalgriffe mit hellen Fasen, versenkte Schrauben, Rillen am Griffende, große Lager, satinierte Clip-Point-Klinge.
// Maße in cm. Messer: Mitte zwischen den Bolzen im Nullpunkt, Klinge nach +Y, Dicke X, Schneide nach +Z. Hand: siehe hand.js.
import * as THREE from 'three'; import { Builder } from '../core/assets.js'; import { layerMat } from '../core/textures.js'; import { GAP } from './knifeMoves.js'; import { buildHand, sleeve } from './hand.js';
const PI = Math.PI, tris = v => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; };
// ---------- Material ----------
// Metall: Himmel und Boden spiegeln sich mit harter Grenze, dazu zwei Glanzlichter. Beim Drehen blitzt dadurch Fläche für Fläche auf.
export function steelMat() {
  const m = layerMat({ ink: 1, side: THREE.FrontSide }), base = m.onBeforeCompile; m.customProgramCacheKey = () => 'ebenen-stahl-2';
  m.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('gl_FragColor.a=ink;', `vec3 hv=normalize(normal),hr=vec3(2.*hv.z*hv.x,2.*hv.z*hv.y,2.*hv.z*hv.z-1.);
    float hy=hr.y+hr.x*-.25,sky=smoothstep(-.06,.1,hy)*(1.-.45*smoothstep(.35,1.,hy)),lum=dot(vColor.rgb,vec3(.33));
    float g1=pow(max(dot(hr,normalize(vec3(-.45,.7,.55))),0.),14.),g2=pow(max(dot(hr,normalize(vec3(.8,.15,.5))),0.),26.);
    gl_FragColor.rgb*=mix(.72,1.12,sky);gl_FragColor.rgb+=(.05+lum*.6)*(sky*vec3(.10,.15,.22)+g1*vec3(.75,.72,.62)+g2*vec3(.5,.55,.65));gl_FragColor.a=ink;`); }; return m;
}
// ---------- Form ----------
const curve = keys => { const n = keys.length; return y => { let i = 0; while (i < n - 2 && y > keys[i + 1][0]) i++; const [a, p] = keys[i], [b, q] = keys[i + 1], h = b - a, u = Math.max(0, Math.min(1, (y - a) / h)), s = (q - p) / h, m = (j, d) => j < 0 || j > n - 2 ? d : (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]), l = m(i - 1, s), r = m(i + 1, s), t0 = l * s <= 0 ? 0 : (l + s) / 2, t1 = r * s <= 0 ? 0 : (s + r) / 2, u2 = u * u, u3 = u2 * u; return p * (2 * u3 - 3 * u2 + 1) + t0 * h * (u3 - 2 * u2 + u) + q * (3 * u2 - 2 * u3) + t1 * h * (u3 - u2); }; };
// Körper aus Querschnitten: rings[i] = Punkte rundum, colors je Seite. Die Farbe null lässt eine Seite weg.
function loft(b, rings, colors, caps) {
  const by = new Map(), put = (c, ...p) => { if (!c) return; by.has(c) || by.set(c, []); by.get(c).push(...p.flat()); }, m = rings[0].length;
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < m; k++) { const A = rings[i - 1][k], B = rings[i - 1][(k + 1) % m], C = rings[i][(k + 1) % m], D = rings[i][k]; put(colors[k], A, C, B, A, D, C); }
  if (caps) for (const [r, flip] of [[rings[0], 0], [rings.at(-1), 1]]) for (let k = 1; k < m - 1; k++) flip ? put(caps, r[0], r[k + 1], r[k]) : put(caps, r[0], r[k], r[k + 1]);
  for (const [c, v] of by) b.add(tris(v), c);
}
const C = { flat: '#8e9bb0', grind: '#c4cedb', edge: '#ffffff', clip: '#dde4ee', tang: '#a3aebf', mark: '#55627a', face: '#2b3140', side: '#232836', bevel: '#8b9ab4', inner: '#141823', slot: '#0c0f16', rim: '#626f88', rib: '#6d7a93', brass: '#e9ab47', brass2: '#b57a2b', pin: '#dfe6f0' };
// ---------- Klinge ----------
const T = .17, TIP = 11.3, spine = curve([[1.2, -.8], [3.6, -.86], [6.5, -.98], [7.3, -.9], [8.6, -.62], [9.8, -.4], [10.7, -.22], [TIP, -.05]]), edge = curve([[1.2, .66], [1.95, .68], [2.15, .84], [4.2, .8], [6.6, .88], [8.2, .86], [9.4, .66], [10.4, .36], [11, .12], [TIP, -.05]]);
function blade() {
  const b = new Builder('klinge', 'metall', 6), ys = [1.2, 1.95, 2.15, 2.6, 3.4, 4.2, 5, 5.8, 6.5, 6.9, 7.3, 7.9, 8.6, 9.2, 9.8, 10.3, 10.7, 11, TIP];
  // Querschnitt rundum: Rücken, Rückenfase, Fläche, Schliff, Schneide und zurück
  const ring = y => { const s = spine(y), e = edge(y), w = e - s, t = T * Math.min(1, (TIP + .25 - y) / 2.6), cut = Math.max(0, Math.min(1, (y - 5.6) / 1.6)), back = .05 + (t - .05) * (1 - cut), sw = s + w * (.05 + .2 * cut), g = y < 2 ? e - .06 : e - w * .5, k = e - Math.min(.1, w * .16); return [[-back, s], [back, s], [t, sw], [t, g], [y < 2 ? t : .045, k], [0, e], [y < 2 ? -t : -.045, k], [-t, g], [-t, sw]].map(([x, z]) => [x, y, z]); };
  loft(b, ys.map(ring), [C.clip, C.clip, C.flat, C.grind, C.edge, C.edge, C.grind, C.flat, C.clip], C.tang);
  // Klingenfuß mit Anschlagstiften, drei Kerben am Rücken und einer feinen Gravur
  const s = new THREE.Shape(); [[-.5, -.92], [-.2, -1.02], [.85, -1.02], [1.3, -.8], [1.3, .66], [.95, 1.02], [-.2, 1.02], [-.5, .92], [-.36, .25], [-.36, -.25]].forEach(([y, z], i) => i ? s.lineTo(y, z) : s.moveTo(y, z));
  const g = new THREE.ExtrudeGeometry(s, { depth: T * 2 - .06, bevelEnabled: true, bevelSegments: 1, bevelSize: .03, bevelThickness: .03 }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); b.add(g, C.tang, -T + .03, 0, 0);
  for (const z of [-.74, .74]) b.cyl(.1, .1, .56, 8, C.pin, 0, 1.02, z, 0, 0, PI / 2);
  for (let i = 0; i < 4; i++) for (const x of [-1, 1]) b.box(.012, .26 - i % 2 * .1, .07, C.mark, x * (T + .004), 1.62, -.34 + i * .2);
  return b;
}
// ---------- Griff ----------
// Zeigt wie zugeklappt nach +Y, Bolzen im Nullpunkt. o = Außenseite (Rücken des Kanals), zur Klinge hin offen
export const LEN = 12.6;
const half = curve([[0, .56], [.9, .51], [3.4, .6], [7.6, .5], [11.2, .61], [12.1, .61], [LEN, .46]]), X0 = .3, X1 = .56;
function handle(seed, o) {
  const b = new Builder(seed, 'metall', 6), ys = [-.545, -.46, -.27, 0, .9, 2.1, 3.4, 5, 6.4, 7.6, 9, 10.2, 11.2, 12.1, LEN];
  for (const x of [1, -1]) {
    const ring = y => { const w = y < 0 ? Math.sqrt(Math.max(.02, .3136 - y * y)) : half(y), c = Math.min(.13, w * .4), q = [[X0, -w], [X1 - c * .8, -w], [X1, -w + c], [X1, w - c], [X1 - c * .8, w], [X0, w]].map(([a, z]) => [a * x, y, z]); return x > 0 ? q : q.reverse(); }, col = [C.side, C.bevel, C.face, C.bevel, C.side, C.inner];
    loft(b, ys.map(ring), x > 0 ? col : [col[4], col[3], col[2], col[1], col[0], col[5]], C.bevel);
    // Gefräste Nut mit heller Kante
    const pill = (r, y0, y1, k) => { const p = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * PI; p.push([y1 + Math.sin(a) * r, Math.cos(a) * r]); } for (let i = 0; i <= 6; i++) { const a = PI + i / 6 * PI; p.push([y0 + Math.sin(a) * r, Math.cos(a) * r]); } const v = []; for (let i = 1; i < p.length - 1; i++) { const t = [p[0], p[i], p[i + 1]].map(([y, z]) => [x * k, y, z]); v.push(...(x < 0 ? t : [t[0], t[2], t[1]]).flat()); } return tris(v); };
    b.add(pill(.19, 3.3, 8.7, X1 + .004), C.rim).add(pill(.125, 3.3, 8.7, X1 + .009), C.slot);
    // Versenkte Schrauben: heller Rand, Messingkopf, dunkler Sechskant
    for (const y of [2.1, 9.9]) b.cyl(.2, .2, .03, 10, C.rim, x * X1, y, 0, 0, 0, PI / 2).cyl(.15, .15, .05, 10, C.brass, x * X1, y, 0, 0, 0, PI / 2).cyl(.07, .07, .062, 6, C.brass2, x * X1, y, 0, 0, 0, PI / 2);
  }
  // Rücken des Kanals und Endstück
  b.box(X0 * 2, 9.4, .2, C.inner, 0, 7, o * .3); b.box(X0 * 2 + .04, 1, .74, C.side, 0, LEN - .72, 0);
  // Rillen am Griffende, außen über den Rücken
  for (let i = 0; i < 6; i++) b.box(1.02, .1, .12, C.rib, 0, 10.55 + i * .27, o * (half(10.55 + i * .27) - .015));
  // Lager: dunkle Schale, Messingring, Sechskant
  b.cyl(.43, .43, 1.2, 14, C.rim, 0, 0, 0, 0, 0, PI / 2).cyl(.34, .34, 1.26, 14, C.brass, 0, 0, 0, 0, 0, PI / 2).cyl(.22, .22, 1.29, 12, C.side, 0, 0, 0, 0, 0, PI / 2).cyl(.11, .11, 1.32, 6, C.pin, 0, 0, 0, 0, 0, PI / 2);
  return b;
}
// ---------- Unterarm ----------
// Ein geflochtenes Band: drei Stränge laufen um das Gelenk und wechseln sich oben ab. rx, ry: Halbachsen, z: Lage am Arm
function braid(b, z, rx, ry, w, colors, turns = 15) {
  const n = turns * 2; for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const a = (i + s * .5) / n * PI * 2, side = s ? 1 : -1, x = Math.cos(a), y = Math.sin(a), nx = x / rx, ny = y / ry, l = Math.hypot(nx, ny), R = new THREE.Matrix4(), out = new THREE.Vector3(nx / l, ny / l, 0), along = new THREE.Vector3(-ny / l, nx / l, 0), dir = along.clone().multiplyScalar(.78).add(new THREE.Vector3(0, 0, .62 * side)).normalize(); R.makeBasis(dir, new THREE.Vector3().crossVectors(out, dir).normalize(), out); R.setPosition(x * (rx + .1), y * (ry + .1), z + side * w * .24); b.add(new THREE.IcosahedronGeometry(1, 1).scale(.42, .2, .19).applyMatrix4(R), colors[(i + s) % colors.length]); } return b;
}
export function buildKnife(material, steel = steelMat()) {
  const mesh = (b, m, p) => { const o = new THREE.Mesh(b.geo(), m); p.add(o); return o; }, root = new THREE.Group(), hand = new THREE.Group(), knife = new THREE.Group(); root.add(hand); hand.add(knife);
  mesh(blade(), steel, knife); const safe = new THREE.Group(), bite = new THREE.Group(); knife.add(safe, bite); safe.position.z = -GAP; bite.position.z = GAP; mesh(handle('safe', -1), steel, safe); mesh(handle('bite', 1), steel, bite);
  const skin = buildHand(material); hand.add(skin.mesh);
  // Am Unterarm: geflochtenes Band, Lederriemen mit Niete, weiter hinten der umgeschlagene grüne Ärmel. z zählt ab dem Handgelenk
  const arm = skin.arm, put = g => arm.add(new THREE.Mesh(g, material)), R = z => { const r = 1.86 + (z - .2) / 11.6 * .89; return [r / 1.14, r / .82]; };
  { const b = new Builder('band', 'korn', 8), [x, y] = R(1.5); braid(b, 1.5, x, y, .9, ['#efe2c2', '#3f5f8f', '#efe2c2', '#d8c495']); mesh(b, material, arm); }
  { const [x, y] = R(3.4), [u, v] = R(4.5), e = .17, d = .05; put(sleeve([[[2.95, x + d, y + d], [3.0, x + e, y + e], '#3d2314'], [[3.0, x + e, y + e], [3.12, x + e + .03, y + e + .03], '#a8703f'], [[3.12, x + e + .03, y + e + .03], [4.18, u + e + .02, v + e + .02], '#6b4023'], [[4.18, u + e + .02, v + e + .02], [4.3, u + e, v + e], '#a8703f'], [[4.3, u + e, v + e], [4.36, u + d, v + d], '#3d2314']], 'korn', 7, 22));
    const b = new Builder('niete', 'metall', 7); for (const a of [2.5, 3.1, 3.7]) b.add(new THREE.SphereGeometry(.2, 8, 6).scale(1, 1, 1), C.brass, Math.cos(a) * (x + e + .05), Math.sin(a) * (y + e + .05), 3.65); mesh(b, steel, arm); }
  { const [x, y] = R(9), k = (z, q) => [z, x + q, y + q]; put(sleeve([[k(8.2, .1), k(8.2, .72), '#1c4420'], [k(8.2, .72), k(8.5, .9), '#4f8f46'], [k(8.5, .9), k(10.2, .98), '#3f7d3a'], [k(10.2, .98), k(10.4, .7), '#27552a'], [k(10.4, .7), k(24, 1.5), '#44833f'], [k(24, 1.5), k(60, 2.6), '#44833f']], 'haut', 6, 22)); }
  return { root, hand, knife, safe, bite, arm, steel, skin,
    // q: Ergebnis von pose() aus knifeMoves.js
    set(q) { knife.position.fromArray(q.kp); knife.quaternion.fromArray(q.kr); safe.rotation.x = -q.s; bite.rotation.x = q.b; skin.set(q.f); } };
}
