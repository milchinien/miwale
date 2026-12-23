// Rechte Hand mit Unterarm aus einem Stück: Knochen mit runden Muskeln werden zu einer glatten Haut verschmolzen und dann von Gelenken verformt.
// Maße in cm, Mitte der Handfläche im Nullpunkt: x- = aus der Handfläche heraus, y+ = Daumenseite, z- = zu den Fingerspitzen, z+ = Handgelenk.
import * as THREE from 'three'; import { LID } from '../core/textures.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
// Grundgelenk, Länge der Glieder, Dicke an Grundgelenk, Mittelgelenk, Endgelenk, Kuppe
const FINGERS = [{ p: [-.2, 2.85, -3.7], L: [4.1, 2.6, 2.0], r: [.97, .83, .73, .61], a: .4 }, { p: [-.05, .95, -4.1], L: [4.5, 2.9, 2.1], r: [1.0, .86, .75, .63], a: .13 }, { p: [-.15, -.95, -3.85], L: [4.2, 2.75, 2.05], r: [.95, .81, .71, .59], a: -.13 }, { p: [-.4, -2.7, -3.25], L: [3.4, 2.05, 1.8], r: [.84, .7, .61, .51], a: -.42 }];
// Daumen: Wurzel und drei Gelenke in Ruhe
const THUMB = [[-.7, 2.1, 2.7], [-2.2, 4.0, .9], [-3.3, 4.9, -1.2], [-3.9, 5.0, -3.1]].map(p => V3(...p)), TR = [1.3, 1.02, .86, .68];
// Drehpunkt des Handgelenks. Ab hier folgt die Haut dem Unterarm
export const WRIST = 5.2;

// ---------- Form ----------
const cone = (p, a, b, r0, r1) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z), 0, 1); return Math.hypot(p.x - a.x - x * u, p.y - a.y - y * u, p.z - a.z - z * u) - r0 - (r1 - r0) * u; };
const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const chains = FINGERS.map(f => { const d = V3(0, Math.sin(f.a), -Math.cos(f.a)), J = [V3(...f.p)]; for (const l of f.L) J.push(J.at(-1).clone().addScaledVector(d, l)); return { J, r: f.r, tip: .5 }; });
const S = V3(), W0 = V3(0, 0, 5.4), W1 = V3(-.05, .1, 2.2), W2 = V3(0, 0, 17), meta = FINGERS.map((f, i) => [V3(-.05, f.p[1] * .55, 2.6), V3(f.p[0] + .1, f.p[1], f.p[2] + .1), 1.12, i === 3 ? .92 : 1.04]);
function palm(p) {
  // Handgelenk und Unterarm oval, Mittelhand, Daumenballen, Handkante
  S.set(p.x * 1.14, p.y * .82, p.z); let d = smin(cone(S, W0, W1, 1.86, 1.95), cone(S, W0, W2, 1.86, 2.75), 1.2);
  for (const [a, b, r, q] of meta) d = smin(d, cone(p, a, b, r, q), 1.0);
  d = smin(d, cone(p, V3a, V3b, 1.35, 1.0), 1.1); return smin(d, cone(p, V3c, V3d, 1.15, .85), 1.1);
}
const V3a = V3(-.8, 1.9, 2.4), V3b = V3(-1.0, 2.7, -.6), V3c = V3(-.75, -2.0, 2.2), V3d = V3(-.75, -2.4, -1.4);
function digit(p, c) { let d = 1e9; for (let k = 0; k < 3; k++) d = smin(d, cone(p, c.J[k], c.J[k + 1], c.r[k], c.r[k + 1]), .3); return d; }
const thumbC = { J: THUMB, r: TR };
function field(p, out) { const b = palm(p); let d = b; for (let i = 0; i < 4; i++) { const f = digit(p, chains[i]); if (out) out[i] = f; d = Math.min(d, smin(b, f, .7)); } const t = digit(p, thumbC); if (out) out[4] = t; return Math.min(d, smin(b, t, 1.5)); }

// ---------- Haut ----------
// Surface Nets: ein Punkt je Zelle auf der Oberfläche, danach exakt auf die Form gezogen. Ergibt gleichmäßige, runde Netze.
function net(h = .42) {
  const lo = [-6, -6.6, -14.6], n = [8.6, 14.4, 27.2].map(v => Math.ceil(v / h) + 2), N = n[0] * n[1] * n[2], F = new Float32Array(N), at = (i, j, k) => i + n[0] * (j + n[1] * k), p = V3();
  const cell = (i, j, k) => field(p.set(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h));
  // Erst grob: Blöcke weit weg von der Oberfläche brauchen nur ihr Vorzeichen
  for (let k = 0; k < n[2]; k += 4) for (let j = 0; j < n[1]; j += 4) for (let i = 0; i < n[0]; i += 4) { const d = cell(i + 1.5, j + 1.5, k + 1.5), far = Math.abs(d) > h * 3.6; for (let c = k; c < Math.min(k + 4, n[2]); c++) for (let b = j; b < Math.min(j + 4, n[1]); b++) for (let a = i; a < Math.min(i + 4, n[0]); a++) F[at(a, b, c)] = far ? d : cell(a, b, c); }
  const id = new Int32Array(N).fill(-1), P = [], G = [], Q = []; const e = .05, grad = (q, g) => { const x = q.x, y = q.y, z = q.z; g.x = field(q.set(x + e, y, z)) - field(q.set(x - e, y, z)); g.y = field(q.set(x, y + e, z)) - field(q.set(x, y - e, z)); g.z = field(q.set(x, y, z + e)) - field(q.set(x, y, z - e)); q.set(x, y, z); return g.normalize(); };
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { let sx = 0, sy = 0, sz = 0, c = 0; const f = (a, b, d) => F[at(i + a, j + b, k + d)];
    for (let q = 0; q < 12; q++) { const ax = q >> 2, u = q & 1, v = q >> 1 & 1, A = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], B = A.slice(); B[ax] = 1; const s = f(...A), t = f(...B); if (s < 0 === t < 0) continue; const w = s / (s - t); sx += A[0] + (B[0] - A[0]) * w; sy += A[1] + (B[1] - A[1]) * w; sz += A[2] + (B[2] - A[2]) * w; c++; }
    if (!c) continue; const q = V3(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h), g = V3(); for (let r = 0; r < 2; r++) { grad(q, g); q.addScaledVector(g, -field(q)); } grad(q, g); id[at(i, j, k)] = P.length; P.push(q); G.push(g); }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const s = F[at(i, j, k)] < 0; for (const [t, a, b, c, d] of [[at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)], [at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)], [at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)]]) { if (s === F[t] < 0) continue; const q = [a, b, c, d].map(x => id[x]); if (q.includes(-1)) continue; Q.push(...(s ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
  return { P, G, Q };
}
// Anteile der Knochen: 0 = Hand, 1..12 = Finger, 13..15 = Daumen, 16 = Unterarm. An jedem Gelenk gehen zwei Knochen weich ineinander über.
function weights(p) {
  const d = []; field(p, d); const W = new Float32Array(17), near = Math.min(...d), a = d.map(x => Math.exp(-(x - near) / .22)), sum = a.reduce((x, y) => x + y, 0);
  a.forEach((share, c) => { share /= sum; if (share < .01) return; let s, L; if (c < 4) { const { J } = chains[c]; L = FINGERS[c].L; s = V3().subVectors(p, J[0]).dot(V3().subVectors(J[1], J[0]).normalize()); } else { L = [0, 1, 2].map(k => THUMB[k].distanceTo(THUMB[k + 1])); let best = 1e9, acc = 0; for (let k = 0; k < 3; k++) { const e = V3().subVectors(THUMB[k + 1], THUMB[k]), u = V3().subVectors(p, THUMB[k]).dot(e) / e.lengthSq(), q = clamp(u, k ? 0 : -1, 1), g = V3().copy(THUMB[k]).addScaledVector(e, q).distanceTo(p); if (g < best) { best = g; s = acc + q * L[k]; } acc += L[k]; } }
    const b = c < 4 ? 1 + c * 3 : 13, u0 = c < 4 ? step(-1.0, .9, s) : step(-.8, 2.2, s), u1 = step(L[0] - .75, L[0] + .75, s), u2 = step(L[0] + L[1] - .6, L[0] + L[1] + .6, s); W[0] += share * (1 - u0); W[b] += share * u0 * (1 - u1); W[b + 1] += share * u1 * (1 - u2); W[b + 2] += share * u2; });
  const fore = step(WRIST - 2.2, WRIST + 2.2, p.z) * W[0]; W[0] -= fore; W[16] = fore;
  const top = [...W].map((w, i) => [w, i]).sort((x, y) => y[0] - x[0]).slice(0, 4), t = top.reduce((x, y) => x + y[0], 0); return { i: top.map(q => q[1]), w: top.map(q => q[0] / t) };
}
const C0 = new THREE.Color('#d9965f'), C1 = new THREE.Color('#efbd90'), C2 = new THREE.Color('#b9683f');
// Attribute für layerMat: Textur je Dreieck von der passenden Seite, Farbe je Ecke
function finish(pos, nor, col, layer, dens, extra) {
  const g = new THREE.BufferGeometry(), u = [], k = dens / 64, id = LID[layer]; for (let i = 0; i < pos.length; i += 9) { let x = 0, y = 0, z = 0; for (let q = 0; q < 9; q += 3) { x += nor[i + q]; y += nor[i + q + 1]; z += nor[i + q + 2]; } x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); for (let q = 0; q < 9; q += 3) { const X = pos[i + q], Y = pos[i + q + 1], Z = pos[i + q + 2]; y > x && y > z ? u.push(X * k, Z * k, id) : x > z ? u.push(Z * k, Y * k, id) : u.push(X * k, Y * k, id); } }
  for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uvl', u, 3], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); if (extra) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(extra.i, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(extra.w, 4)); } return g;
}
let cache; function skin() {
  if (cache) return cache; const { P, G, Q } = net(), pos = [], nor = [], col = [], i = [], w = [], c = new THREE.Color(), q = V3(), W = P.map(weights);
  // Innenseite heller, Knöchel und Falten dunkler und rötlicher
  const tint = P.map((p, k) => { const g = G[k], open = clamp(field(q.copy(p).addScaledVector(g, .9)) / .9, 0, 1); c.copy(C0).lerp(C1, step(.1, .9, -g.x) * .7); let joint = 0; for (const { J } of chains) for (let n = 0; n < 3; n++) joint = Math.max(joint, 1 - p.distanceTo(J[n]) / 1.35); for (let n = 1; n < 3; n++) joint = Math.max(joint, 1 - p.distanceTo(THUMB[n]) / 1.4); return c.clone().lerp(C2, clamp(joint * 1.1 * step(-.1, .7, g.x), 0, .45)).lerp(C2, (1 - open) * .55); });
  for (const k of Q) { pos.push(P[k].x, P[k].y, P[k].z); nor.push(G[k].x, G[k].y, G[k].z); col.push(tint[k].r, tint[k].g, tint[k].b); i.push(...W[k].i); w.push(...W[k].w); } return cache = finish(pos, nor, col, 'korn', 7, { i, w });
}
// Fingernagel: flache, gewölbte Schale
function nail(w, l) { const s = new THREE.SphereGeometry(1, 10, 7).toNonIndexed(), a = s.attributes.position, n = s.attributes.normal, c = new THREE.Color('#f3cdaa'), pos = [], nor = [], col = []; for (let i = 0; i < a.count; i++) { pos.push(a.getX(i) * .2, a.getY(i) * w, a.getZ(i) * l); const v = V3(n.getX(i) / .2, n.getY(i) / w, n.getZ(i) / l).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } return finish(pos, nor, col, 'korn', 5); }

// Runder Ärmel oder Bandagen entlang +z: Ringe [z, Breite x, Höhe y], jede Bahn mit eigener Kante. twist: Versatz der Bahnen
export function sleeve(bands, layer, dens, seg = 16) {
  const pos = [], nor = [], col = [], c = new THREE.Color(); for (const [a, b, color] of bands) { c.set(color); const pt = ([z, x, y], t) => V3(Math.cos(t) * x, Math.sin(t) * y, z), nm = t => { const s = (b[1] - a[1]) / ((b[0] - a[0]) || 1e-3); return b[0] === a[0] ? V3(0, 0, b[1] > a[1] ? -1 : 1) : V3(Math.cos(t) / a[1], Math.sin(t) / a[2], 0).normalize().setZ(-clamp(s, -3, 3)).normalize(); };
    for (let i = 0; i < seg; i++) { const s = i / seg * Math.PI * 2, t = (i + 1) / seg * Math.PI * 2; for (const [r, q] of [[a, s], [a, t], [b, t], [a, s], [b, t], [b, s]]) { const v = pt(r, q), n = nm(q); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); } } } return finish(pos, nor, col, layer, dens);
}

export function buildHand(material) {
  const bones = Array.from({ length: 17 }, () => new THREE.Bone()), dir = [], len = []; for (let i = 0; i < 4; i++) { const { p, L, a } = FINGERS[i]; for (let k = 0; k < 3; k++) { const b = bones[1 + i * 3 + k]; if (k) { b.position.z = -L[k - 1]; bones[i * 3 + k].add(b); } else { b.position.set(...p); b.rotation.x = a; bones[0].add(b); } } }
  for (let k = 0; k < 3; k++) { bones[13 + k].position.copy(THUMB[k]); bones[0].add(bones[13 + k]); const e = V3().subVectors(THUMB[k + 1], THUMB[k]); len.push(e.length()); dir.push(e.normalize()); }
  const arm = bones[16]; arm.position.z = WRIST; bones[0].add(arm);
  const mesh = new THREE.SkinnedMesh(skin(), material); mesh.add(bones[0]); bones[0].updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); mesh.bindMode = 'attached'; mesh.frustumCulled = false;
  for (let i = 0; i < 4; i++) { const f = FINGERS[i], n = new THREE.Mesh(nail(f.r[3] * .72, .62), material); n.position.set(f.r[3] * .86, 0, -f.L[2] + .15); n.rotation.y = -.1; bones[3 + i * 3].add(n); }
  const tn = new THREE.Mesh(nail(.58, .72), material), side = V3(-.35, .93, -.1); tn.position.copy(dir[2]).multiplyScalar(len[2] - .15).addScaledVector(side, .66); tn.quaternion.setFromUnitVectors(V3(1, 0, 0), side.normalize()); bones[15].add(tn);
  const A = V3(), D = V3();
  return { mesh, bones, arm,
    // f: 12 Beugewinkel und 4 Spreizwinkel der Finger, dann drei Richtungen für den Daumen
    set(f) {
      for (let i = 0; i < 4; i++) { for (let k = 0; k < 3; k++) bones[1 + i * 3 + k].rotation.y = f[i * 3 + k]; bones[1 + i * 3].rotation.x = f[12 + i]; }
      A.copy(THUMB[0]); for (let k = 0; k < 3; k++) { D.set(f[16 + k * 3], f[17 + k * 3], f[18 + k * 3]).normalize(); bones[13 + k].position.copy(A); bones[13 + k].quaternion.setFromUnitVectors(dir[k], D); A.addScaledVector(D, len[k]); }
    } };
}
