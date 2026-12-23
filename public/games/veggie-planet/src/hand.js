import { THREE, V, clamp, lerp, sstep, noise, Spring } from './util.js';
import { ROOT, rootRadius } from './veg.js';
// Hand-Raum der rechten Hand: Handgelenk im Ursprung, Finger +Y, Daumenseite +X, Handflaeche +Z. Links ist an X gespiegelt.
// Hand und Unterarm sind EIN Netz: unterhalb von y = 0 ist der Arm gestaucht gespeichert und wird jedes Bild gebogen.
const FN = [ // Zeige-, Mittel-, Ringfinger, kleiner Finger: Ansatz, Laenge, Radius, Spreizung
  { b: V(.0335, .094, 0), L: .103, r: .0103, sp: .09 }, { b: V(.0112, .099, .001), L: .116, r: .0107, sp: .02 },
  { b: V(-.0115, .095, 0), L: .108, r: .0102, sp: -.055 }, { b: V(-.0325, .084, -.001), L: .084, r: .0089, sp: -.15 }];
const C = h => new THREE.Color(h), SKIN = C(0xf2ab7c), WARM = C(0xe27a58), DEEP = C(0xb85a3c), LIGHT = C(0xffc9a0), NAIL = C(0xf6b8a0), NAILTIP = C(0xfbdccb);
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const segT = (p, a, b) => { const x = b.x-a.x, y = b.y-a.y, z = b.z-a.z; return clamp(((p.x-a.x)*x+(p.y-a.y)*y+(p.z-a.z)*z)/(x*x+y*y+z*z)); };
const seg = (p, a, b) => { const t = segT(p, a, b); return Math.hypot(p.x-a.x-(b.x-a.x)*t, p.y-a.y-(b.y-a.y)*t, p.z-a.z-(b.z-a.z)*t); };
const TAIL = .10, BACK = V(0, 0, -1);  // gestauchte Armlaenge, Handruecken
const G = (d, w) => Math.exp(-(d * d) / (w * w));

let SHAPE; // Netz nur einmal berechnen, die linke Hand ist die Spiegelung
function shape() {
  if (SHAPE) return SHAPE;
  const chains = FN.map(f => { const d = V(Math.sin(f.sp), Math.cos(f.sp), 0), j = [f.b]; for (const q of [.44, .31, .25]) j.push(j.at(-1).clone().addScaledVector(d, f.L * q)); return { j, d, r: f.r, back: BACK.clone(), ax: V(Math.cos(f.sp), -Math.sin(f.sp), 0) }; });
  { const d = V(.74, .62, .26).normalize(), j = [V(.037, .038, .010)]; for (const q of [.051, .038]) j.push(j.at(-1).clone().addScaledVector(d, q)); chains.push({ j, d, r: .0124, back: V(.42, -.18, -.9).projectOnPlane(d).normalize(), ax: d.clone().cross(V(-.45, .45, .75)).normalize() }); }
  for (const c of chains) { const n = c.j.length, a = c.j[n-2], b = c.j[n-1]; c.side = c.d.clone().cross(c.back); c.a = a; c.len = a.distanceTo(b); }
  const palm = [...FN.map(f => [V(f.b.x * .55, .012, 0), f.b, .0142]), [V(.014, .012, .005), chains[4].j[0], .0178], [V(-.023, .028, .004), V(-.026, .066, .002), .0150], [V(.020, .030, .008), V(.029, .052, .008), .0165]];
  const armR = y => lerp(.0232, .034, sstep(-.004, -.06, y));
  const arm = p => { const sq = lerp(1.2, 1.04, sstep(0, -.05, p.y)); return Math.hypot(p.x / sq, p.z * sq) - armR(p.y); };
  const dPalm = p => { let d = 9; for (const [a, b, r] of palm) d = smin(d, seg(p, a, b) - r, .02); return smin(d, Math.max(arm(p) + .014 * sstep(0, .034, p.y), p.y - .034), .024); };
  const dBone = (p, c, i) => { const t = segT(p, c.j[i], c.j[i+1]), last = i === c.j.length - 2; return seg(p, c.j[i], c.j[i+1]) - c.r * (1.03 - (i + t) * .062 - (last ? .12 * t * t : 0) + .022 * (i ? (1 - t) ** 6 : 0) + .022 * (last ? 0 : t ** 6)); };
  // kleine Formen: Falten an den Gelenken, Knoechel
  const crease = (p, c) => { let g = 0; for (let i = 1; i < c.j.length - 1; i++) { const q = c.j[i], y = (p.x-q.x)*c.d.x + (p.y-q.y)*c.d.y + (p.z-q.z)*c.d.z, dor = (p.x-q.x)*c.back.x + (p.y-q.y)*c.back.y + (p.z-q.z)*c.back.z > 0; if (Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z) < c.r * 1.7) g += dor ? .55 * (G(y - .0036, .0019) + G(y + .0036, .0019)) : .8 * G(y, .0022); } return g; };
  const finger = (p, c) => { let e = 9; for (let i = 0; i < c.j.length - 1; i++) e = smin(e, dBone(p, c, i), .0016); if (e < .02) { e += crease(p, c) * .00022; } return e; };
  const sdf = p => { let f = 9; if (p.y > .012) for (const c of chains) { if (seg(p, c.j[0], c.j.at(-1)) < .035) f = smin(f, finger(p, c), .0022); } let q = dPalm(p);
    for (let i = 0; i < 4; i++) { const b = FN[i].b; q = smin(q, Math.hypot(p.x-b.x, p.y-b.y+.002, p.z+.0085) - .0078, .009); } return smin(f, q, .009); };
  const h = .0026, lo = V(-.074, -TAIL - h, -.047), nx = 77, ny = 129, nz = 39, val = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i, p = V();
  // grob vortasten: nur Bloecke nahe der Oberflaeche genau rechnen
  const B = 4, rad = h * B * 1.1; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = sdf(p.set(lo.x + (i + 1.5) * h, lo.y + (j + 1.5) * h, lo.z + (k + 1.5) * h)), far = Math.abs(c) > rad * 1.6;
    for (let a = i; a < Math.min(nx, i + B); a++) for (let b = j; b < Math.min(ny, j + B); b++) for (let d = k; d < Math.min(nz, k + B); d++) val[id(a, b, d)] = far ? c : sdf(p.set(lo.x + a*h, lo.y + b*h, lo.z + d*h)); }
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], colr = [], si = [], sw = [], idx = [], ED = [[0,0,0,1,0,0],[0,1,0,1,1,0],[0,0,1,1,0,1],[0,1,1,1,1,1],[0,0,0,0,1,0],[1,0,0,1,1,0],[0,0,1,0,1,1],[1,0,1,1,1,1],[0,0,0,0,0,1],[1,0,0,1,0,1],[0,1,0,0,1,1],[1,1,0,1,1,1]], q = V();
  for (let k = 0; k < nz-1; k++) for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
    let cx = 0, cy = 0, cz = 0, n = 0; for (const [a,b,d,A,Bb,D] of ED) { const x = val[id(i+a,j+b,k+d)], y = val[id(i+A,j+Bb,k+D)]; if (x < 0 === y < 0) continue; const t = x / (x - y); cx += lerp(a,A,t); cy += lerp(b,Bb,t); cz += lerp(d,D,t); n++; }
    if (!n) continue; vi[id(i,j,k)] = pos.length / 3; p.set(lo.x + (i + cx/n)*h, lo.y + (j + cy/n)*h, lo.z + (k + cz/n)*h);
    const E = .0009, g = V(sdf(q.copy(p).setX(p.x+E)) - sdf(q.copy(p).setX(p.x-E)), sdf(q.copy(p).setY(p.y+E)) - sdf(q.copy(p).setY(p.y-E)), sdf(q.copy(p).setZ(p.z+E)) - sdf(q.copy(p).setZ(p.z-E))).normalize();
    p.addScaledVector(g, -clamp(sdf(p), -h, h)); pos.push(p.x, p.y, p.z); nor.push(g.x, g.y, g.z);
    let bc = 0, bd = 9; chains.forEach((c, ci) => { for (let b = 0; b < c.j.length-1; b++) { const d = dBone(p, c, b); if (d < bd) { bd = d; bc = ci; } } });
    const ch = chains[bc], w = [[0, 1 / Math.pow(Math.max(dPalm(p), 0) + .004, 3)]]; for (let b = 0; b < ch.j.length-1; b++) w.push([1 + bc*3 + b, p.y < .005 ? 0 : 1 / Math.pow(Math.max(dBone(p, ch, b), 0) + .004, 3)]);
    const sum = w.reduce((a, b) => a + b[1], 0); for (let b = 0; b < 4; b++) { si.push(w[b]?.[0] ?? 0); sw.push((w[b]?.[1] ?? 0) / sum); }
    // Hautfarbe: rosige Kuppen und Knoechel, helle Innenseite, dunkle Falten, Handlinien
    const c = SKIN.clone(), on = bd < .004, tip = p.distanceTo(ch.j.at(-1)); let red = sstep(.030, .006, tip) * .34, dark = 0; if (on) dark += Math.min(1, crease(p, ch)) * .26;
    for (let b = 0; b < 4; b++) red += G(Math.hypot(p.x-FN[b].b.x, p.y-FN[b].b.y, p.z+.014), .010) * .34; if (on) for (let b = 1; b < ch.j.length-1; b++) red += G(p.distanceTo(q.copy(ch.j[b]).addScaledVector(ch.back, ch.r)), .008) * .28;
    if (g.z > .1 && p.y > 0 && p.y < .1) { c.lerp(LIGHT, .35 * g.z); const l1 = p.y - (.074 + .010 * Math.sin((p.x + .02) * 38)), l2 = p.y - (.058 + p.x * .28 + 6 * p.x * p.x), l3 = Math.hypot(p.x - .052, p.y - .026) - .036; dark += .42 * g.z * (G(l1, .0017) * sstep(.045, .03, p.x) + G(l2, .0017) * sstep(-.04, -.02, p.x) + G(l3, .0017) * sstep(.045, .035, p.x) * sstep(.012, .028, p.y)); red += .25 * g.z * G(Math.hypot(p.x + .03, p.y - .045), .025); }
    dark += (.6 * G(p.y - .004, .0016) + .6 * G(p.y + .004, .0016)) * .22 * sstep(-.2, .5, g.z); red += .07 * noise(p.x * 60, p.y * 60, p.z * 60);
    c.lerp(WARM, clamp(red, 0, .75)).lerp(DEEP, clamp(dark, 0, .7));
    colr.push(c.r, c.g, c.b);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; for (const t of [[a,b,c],[a,c,d]]) { const A = V().fromArray(pos, t[0]*3), Bb = V().fromArray(pos, t[1]*3).sub(A), Cc = V().fromArray(pos, t[2]*3).sub(A); Bb.cross(Cc); if (Bb.dot(V().fromArray(nor, t[0]*3)) < 0) idx.push(t[0], t[2], t[1]); else idx.push(...t); } };
  for (let k = 1; k < nz-1; k++) for (let j = 1; j < ny-1; j++) for (let i = 1; i < nx-1; i++) { const s = val[id(i,j,k)] < 0;
    if (s !== val[id(i+1,j,k)] < 0) quad(vi[id(i,j-1,k-1)], vi[id(i,j,k-1)], vi[id(i,j,k)], vi[id(i,j-1,k)]);
    if (s !== val[id(i,j+1,k)] < 0) quad(vi[id(i-1,j,k-1)], vi[id(i,j,k-1)], vi[id(i,j,k)], vi[id(i-1,j,k)]);
    if (s !== val[id(i,j,k+1)] < 0) quad(vi[id(i-1,j-1,k)], vi[id(i,j-1,k)], vi[id(i,j,k)], vi[id(i-1,j,k)]); }
  // Fingernaegel: eigene glatte, kurz geschnittene Plaettchen, die der Fingerkuppe folgen
  const NU = 12, NV = 14, nails = chains.map(c => { const P = [], K = [], I = [], dir = V(), reach = (ax, f) => { dir.copy(c.back).multiplyScalar(Math.cos(f)).addScaledVector(c.side, Math.sin(f)); let r = c.r * 1.6; for (let i = 0; i < 24; i++) r -= finger(q.copy(c.a).addScaledVector(c.d, ax).addScaledVector(dir, r), c) * .9; return r; };
    const s0 = c.len - c.r * 1.02, s1 = c.len + c.r * .60; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = j / NV, u = i / NU * 2 - 1, y = v * 2 - 1, pw = y < 0 ? 2.3 : 3.4, wd = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), pw)), 1 / pw), f = u * wd * .86, ax = lerp(s0, s1, v), over = Math.max(0, ax - c.len) / c.r;
      const edge = Math.max(Math.abs(u), y < 0 ? -y : 0), r = reach(Math.min(ax, c.len), f) - over * over * c.r * .34 + .00055 - .0009 * edge ** 6; dir.copy(c.back).multiplyScalar(Math.cos(f)).addScaledVector(c.side, Math.sin(f)); q.copy(c.d).multiplyScalar(ax).addScaledVector(dir, r); P.push(q.x, q.y, q.z);
      const k = NAIL.clone().lerp(NAILTIP, .35 * sstep(.24, .12, v + u * u * .1) + .75 * sstep(.86, .93, v - u * u * .04)); K.push(k.r, k.g, k.b); if (i < NU && j < NV) { const a = j * (NU + 1) + i, w = NU + 1; I.push(a, a+1, a+w, a+1, a+w+1, a+w); } }
    const m = (NU + 1) * (NV >> 1) + (NU >> 1), n = V().fromArray(P, (m+1)*3).sub(V().fromArray(P, m*3)).cross(V().fromArray(P, (m+NU+1)*3).sub(V().fromArray(P, m*3))); return { P, K, I, flip: n.dot(c.back) < 0 }; });
  return SHAPE = { chains, pos, nor, colr, si, sw, idx, nails };
}
const SLEEVE = C(0x2f7df0), CUFF = C(0x2466d8);

export class Hand {
  // Finger-Beugung je Pose: Zeige-, Mittel-, Ring-, kleiner Finger, Daumen
  static P = { idle: [[.35,.45,.3],[.45,.55,.35],[.55,.6,.4],[.65,.65,.4],[.25,.2]], open: [[.05,.2,.15],[.1,.2,.15],[.15,.25,.2],[.2,.3,.2],[-.35,-.1]], grip: [[1.35,1.5,.9],[1.4,1.5,.9],[1.45,1.5,.9],[1.5,1.4,.9],[.75,.7]], full: [[1.5,1.6,1],[1.55,1.6,1],[1.6,1.6,1],[1.65,1.5,1],[.95,.9]], flat: [[-.12,.05,.05],[-.1,.05,.05],[-.05,.08,.08],[0,.1,.1],[-.45,-.2]] };
  constructor(scene, side) { // side: 1 rechts, -1 links
    this.side = side; const S = shape(), m = side, n = S.pos.length / 3; this.GRIP = V(.002 * m, .080, .029);
    const pos = Float32Array.from(S.pos), nor = Float32Array.from(S.nor), idx = m < 0 ? S.idx.map((_, i) => S.idx[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]) : S.idx; for (let i = 0; i < n; i++) { pos[i*3] *= m; nor[i*3] *= m; }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.colr, 3)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(S.sw, 4)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S.si, 4)); g.setIndex(idx);
    this.tail = []; for (let i = 0; i < n; i++) if (pos[i*3+1] < 0) this.tail.push({ i, x: pos[i*3], z: pos[i*3+2], t: clamp(-pos[i*3+1] / TAIL), n: V(nor[i*3], nor[i*3+1], nor[i*3+2]) });
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .52, sheen: .6, sheenRoughness: .45, sheenColor: C(0xff8a60) }); mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.24,.17,.14);'); };
    this.chains = S.chains.map(c => ({ j: c.j.map(q => V(q.x * m, q.y, q.z)), r: c.r, ax: V(c.ax.x, c.ax.y * m, c.ax.z * m) }));
    const base = new THREE.Bone(), bones = [base]; this.f = this.chains.map(c => { const o = []; let par = base, prev = V(); for (let b = 0; b < 3; b++) { const bn = new THREE.Bone(); bones.push(bn); if (b < c.j.length-1) { bn.position.copy(c.j[b]).sub(prev); prev = c.j[b]; par.add(bn); par = bn; o.push(bn); } else base.add(bn); } return { bones: o, ax: c.ax, cur: o.map((_, k) => new Spring(.3, 300 - k * 40, 27 - k * 2)) }; });
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.add(base); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
    const nm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, side: THREE.DoubleSide }); nm.onBeforeCompile = mat.onBeforeCompile;
    S.nails.forEach((N, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(N.P.map((v, k) => k % 3 ? v : v * m), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(N.K, 3)); g.setIndex(N.flip === m > 0 ? N.I.map((_, k) => N.I[k % 3 === 0 ? k : k % 3 === 1 ? k + 1 : k - 1]) : N.I); g.computeVertexNormals(); const o = new THREE.Mesh(g, nm); o.frustumCulled = false; o.receiveShadow = true; this.f[i].bones.at(-1).add(o); });
    // Aermel: eigenes Kleidungsstueck ueber dem Arm, mit umgeschlagenem Bund
    this.AR = 28; const prof = [[1, .076], [.9, .073], [.8, .069], [.72, .068], [.66, .064], [.61, .0635], [.605, .068], [.59, .0715], [.56, .073], [.52, .0725], [.49, .070], [.478, .065], [.482, .058], [.52, .052]]; this.prof = prof; const vn = prof.length * (this.AR + 1), sc = new Float32Array(vn * 3), sidx = [];
    prof.forEach((_, j) => { for (let i = 0; i <= this.AR; i++) (j > 5 ? CUFF : SLEEVE).toArray(sc, (j * (this.AR + 1) + i) * 3); if (j) for (let i = 0; i < this.AR; i++) { const a = (j - 1) * (this.AR + 1) + i, w = this.AR + 1; sidx.push(a, a+1, a+w, a+1, a+w+1, a+w); } });
    const sg = this.sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vn * 3), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vn * 3).fill(.5), 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); sg.setIndex(sidx);
    this.sleeve = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, sheen: .8, sheenColor: C(0x9cc4ff), sheenRoughness: .6 })); this.sleeve.frustumCulled = false; this.sleeve.castShadow = this.sleeve.receiveShadow = true; this.mesh.add(this.sleeve);
    this.spread = [0, 0, 0, 0]; this.sp = [0, 1, 2, 3].map(() => new Spring(0, 260, 22)); this.pose = Hand.P.idle; this.sq = new Spring(1, 300, 9);
  }
  set visible(v) { this.mesh.visible = v; }
  update(dt) { this.f.forEach((f, i) => f.bones.forEach((b, k) => b.quaternion.setFromAxisAngle(f.ax, f.cur[k].step(this.pose[i][k], dt)))); this.sp.forEach((s, i) => { const a = s.step(this.spread[i], dt); if (Math.abs(a) > 1e-4) this.f[i].bones[0].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -a * this.side)); }); this.sq.step(1, dt); }
  // Gelenkpunkte eines Fingers im Hand-Raum, aus der aktuellen Beugung
  joints(i) { const c = this.chains[i], b = this.f[i].bones, q = new THREE.Quaternion(), o = [c.j[0].clone()]; for (let k = 0; k < b.length; k++) { q.multiply(b[k].quaternion); o.push(c.j[k+1].clone().sub(c.j[k]).applyQuaternion(q).add(o[k])); } return o; }
  jolt(a) { this.sq.v += a; this.f.forEach((f, i) => f.cur.forEach(s => s.v += a * (1.2 + i * .25))); }
  place(grip, yDir, thumb, scale) { // grip: Weltpunkt, den die Faust umschliesst
    const y = yDir.clone().normalize(), x = thumb.clone().addScaledVector(y, -thumb.dot(y)).normalize().multiplyScalar(this.side), z = x.clone().cross(y); this.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const q = clamp(this.sq.x, .75, 1.3), w = 1 / Math.sqrt(q); this.scale = scale; this.mesh.scale.set(scale * w, scale * q, scale * w);
    this.mesh.position.copy(grip).sub(this.GRIP.clone().multiply(this.mesh.scale).applyQuaternion(this.mesh.quaternion)); this.mesh.updateMatrixWorld(true); }
  // Unterarm als weicher Bogen vom Handgelenk zur Schulter, gerechnet im Hand-Raum
  bendArm(shoulder, dir) {
    const inv = this.mesh.matrixWorld.clone().invert(), s = shoulder.clone().applyMatrix4(inv), L = s.length(), d = dir.clone().transformDirection(inv), a = V(0, -L * .36, 0), b = s.clone().addScaledVector(d, L * .4), K = 32, P = [], X = [], Z = [], T = []; let x = V(1, 0, 0);
    for (let k = 0; k <= K; k++) { const t = k / K, u = 1 - t; P.push(a.clone().multiplyScalar(3*u*u*t).addScaledVector(b, 3*u*t*t).addScaledVector(s, t*t*t)); const g = a.clone().multiplyScalar(3*u*u - 6*u*t).addScaledVector(b, 6*u*t - 3*t*t).addScaledVector(s, 3*t*t).normalize(); T.push(g); x = x.clone().addScaledVector(g, -x.dot(g)).normalize(); X.push(x); Z.push(x.clone().cross(g.clone().negate())); }
    const at = (A, t, o) => { const f = clamp(t) * K, i = Math.min(K - 1, f | 0), e = f - i, p = A[i], q = A[i+1]; return o.set(lerp(p.x, q.x, e), lerp(p.y, q.y, e), lerp(p.z, q.z, e)); }, p = V(), ex = V(), ez = V(), g = V(), pa = this.geo.attributes.position, na = this.geo.attributes.normal, thin = 1 / lerp(1, this.scale, .75);
    for (const v of this.tail) { const r = lerp(1, thin * 1.12, sstep(0, .75, v.t)); at(P, v.t, p); at(X, v.t, ex); at(Z, v.t, ez); at(T, v.t, g); pa.setXYZ(v.i, p.x + (ex.x*v.x + ez.x*v.z)*r, p.y + (ex.y*v.x + ez.y*v.z)*r, p.z + (ex.z*v.x + ez.z*v.z)*r); const k = v.n.y * sstep(.12, 0, v.t); g.multiplyScalar(-k).addScaledVector(ex, v.n.x).addScaledVector(ez, v.n.z).normalize(); na.setXYZ(v.i, g.x, g.y, g.z); }
    pa.needsUpdate = na.needsUpdate = true;
    const sp = this.sg.attributes.position; this.prof.forEach(([t, r], j) => { at(P, t, p); at(X, t, ex); at(Z, t, ez); for (let i = 0; i <= this.AR; i++) { const q = i / this.AR * 6.28318, w = r * thin * 1.12 * (1 + .035 * Math.sin(q * 3 + t * 40) * (j < 6 ? 1 : .3)), c = Math.cos(q) * w, e = Math.sin(q) * w; sp.setXYZ(j * (this.AR + 1) + i, p.x + ex.x*c + ez.x*e, p.y + ex.y*c + ez.y*e, p.z + ex.z*c + ez.z*e); } }); sp.needsUpdate = true;
    this.sg.computeVertexNormals(); const sn = this.sg.attributes.normal, w = this.AR; for (let j = 0; j < this.prof.length; j++) { const u = j * (w + 1), e = u + w; g.set(sn.getX(u) + sn.getX(e), sn.getY(u) + sn.getY(e), sn.getZ(u) + sn.getZ(e)).normalize(); sn.setXYZ(u, g.x, g.y, g.z); sn.setXYZ(e, g.x, g.y, g.z); }
  }
  // Finger so weit schliessen, bis sie die Karotten beruehren. sticks: {o: Krone, d: Richtung zur Krone, s: Groesse, fat, short} im Hand-Raum
  fit(sticks) {
    const q = new THREE.Quaternion(), p = V(), hit = (a, b, r) => { for (let k = 0; k <= 4; k++) { p.lerpVectors(a, b, k / 4); for (const c of sticks) { const x = p.x-c.o.x, y = p.y-c.o.y, z = p.z-c.o.z, h = x*c.d.x + y*c.d.y + z*c.d.z, L = ROOT * c.short * c.s; if (h > .02 || h < -L - .01) continue; if (Math.hypot(x - h*c.d.x, y - h*c.d.y, z - h*c.d.z) < rootRadius(clamp(-h / L)) * c.fat * c.s + r * .86) return true; } } return false; };
    return this.chains.map((c, fi) => { const out = [], open = Hand.P.open[fi], full = Hand.P.full[fi], n = c.j.length - 1; let ang = 0, o = c.j[0].clone();
      const run = (A) => { let a = 0, u = c.j[0].clone(); const pts = [u.clone()]; for (let b = 0; b < n; b++) { a += A[b]; u.add(V().subVectors(c.j[b+1], c.j[b]).applyQuaternion(q.setFromAxisAngle(c.ax, a))); pts.push(u.clone()); } return pts; };
      const free = A => { const t = run(A); for (let b = 0; b < n; b++) if (hit(t[b], t[b+1], c.r * (1 - b * .05))) return false; return true; };
      // Glieder schliessen abwechselnd in kleinen Schritten, jedes bis es anliegt. So rollt sich der Finger rund ein statt abzuknicken
      const cur = open.slice(), stop = cur.map(() => false); for (let s = 0; s < 40 && stop.includes(false); s++) for (let b = 0; b < n; b++) { if (stop[b]) continue; const T = cur.slice(); T[b] = Math.min(full[b], T[b] + (full[b] - open[b]) / 32); if (T[b] >= full[b] - 1e-4 || !free(T)) stop[b] = true; else cur[b] = T[b]; }
      if (n > 2) cur[2] = Math.min(cur[2], cur[1] * .75 + .1);
      return cur; });
  }
}
