// Gemeinsames Kartenformat. Die Logik läuft auf groben Zellen, die Eckpunkte sind aber verschoben:
// dadurch entstehen schräge, unregelmäßige Flächen statt eines Würfelrasters.
export const CELL = 8, VOID = 0, FLOOR = 1, WALL = 2, BRIDGE = 3;
export const GROUND = 0, PATH = 1, ALT = 2, ROOF = 3;
export const DIR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], OPP = [0, 2, 1, 4, 3];
// Ecken: 0=(x,z) 1=(x+1,z) 2=(x+1,z+1) 3=(x,z+1). Kante je Richtung: eigene Ecken, Ecken des Nachbarn
export const EDGE = [null, [[1, 2], [0, 3]], [[0, 3], [1, 2]], [[3, 2], [0, 1]], [[0, 1], [3, 2]]];
// OUT: Höhe außerhalb der Karte, dort ist überall Wand
export const OUT = 90, VOID_Y = -30, CX = [0, 1, 1, 0], CZ = [0, 0, 1, 1];
export class MapData {
  constructor(n, L = 5.5) { this.n = n; this.L = L; const c = n * n; this.lvl = new Int8Array(c); this.kind = new Uint8Array(c).fill(FLOOR); this.mat = new Uint8Array(c); this.ramp = new Uint8Array(c); this.lock = new Uint8Array(c); this.h = new Float32Array(c * 4); this.size = n * CELL; this.extra = []; const v = (n + 1) ** 2; this.vx = new Float32Array(v); this.vz = new Float32Array(v); for (let i = 0; i < v; i++) { this.vx[i] = i % (n + 1) * CELL; this.vz[i] = (i / (n + 1) | 0) * CELL; } this.amp = 0; this.li = 0; this.lu = this.lv = .5; }
  i(x, z) { return z * this.n + x; }
  in(x, z) { return x >= 0 && z >= 0 && x < this.n && z < this.n; }
  set(x, z, kind, lvl, mat) { if (!this.in(x, z)) return; const i = this.i(x, z); if (kind !== undefined && kind !== null) this.kind[i] = kind; if (lvl !== undefined && lvl !== null) this.lvl[i] = lvl; if (mat !== undefined && mat !== null) this.mat[i] = mat; }
  walk(i) { return this.kind[i] === FLOOR || this.kind[i] === BRIDGE; }
  nb(i, d) { const x = i % this.n + DIR[d][0], z = (i / this.n | 0) + DIR[d][1]; return this.in(x, z) ? this.i(x, z) : -1; }
  // Kommt man zu Fuß von a nach b (Nachbar in Richtung d)?
  pass(a, d) { const b = this.nb(a, d); if (b < 0 || !this.walk(a) || !this.walk(b)) return false; const [m, o] = EDGE[d]; return Math.abs(this.h[a * 4 + m[0]] - this.h[b * 4 + o[0]]) < .7 && Math.abs(this.h[a * 4 + m[1]] - this.h[b * 4 + o[1]]) < .7; }
  heights(noise = null, amp = 0, peak = 0) { const n = this.n; this.noise = noise; this.amp = noise ? amp : 0;
    for (let i = 0; i < n * n; i++) { const x = i % n, z = i / n | 0, r = this.ramp[i]; for (let c = 0; c < 4; c++) { let y = this.lvl[i] * this.L; if ((r === 1 && CX[c]) || (r === 2 && !CX[c]) || (r === 3 && CZ[c]) || (r === 4 && !CZ[c])) y += this.L; if (peak && noise && this.kind[i] === WALL) y += (noise.get((x + CX[c]) * .43 + 31, (z + CZ[c]) * .43) + .55) * peak; this.h[i * 4 + c] = this.kind[i] === VOID ? VOID_Y : y; } } }
  // Eckpunkte verschieben: Stufenkanten werden geglättet, danach leichtes Zufallszittern
  warp(noise, jitter, relax) { const n = this.n, N = n + 1, V = (x, z) => z * N + x, edge = new Uint8Array(N * N), fix = new Uint8Array(N * N), key = (x, z) => { if (!this.in(x, z)) return 'x'; const i = this.i(x, z); return this.kind[i] === FLOOR || this.kind[i] === BRIDGE ? 'f' + this.lvl[i] : this.kind[i] === WALL ? 'w' : 'v'; };
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c = [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]]; if (x === 0 || z === 0 || x === n || z === n) fix[V(x, z)] = 1; if (new Set(c.map(q => key(...q))).size > 1) edge[V(x, z)] = 1; if (c.some(q => this.in(...q) && (this.ramp[this.i(...q)] || this.kind[this.i(...q)] === BRIDGE))) fix[V(x, z)] ||= 2; }
    const dx = new Float32Array(N * N), dz = new Float32Array(N * N); for (let t = 0; t < 2; t++) { const ox = dx.slice(), oz = dz.slice(); for (let z = 1; z < n; z++) for (let x = 1; x < n; x++) { const v = V(x, z); if (!edge[v] || fix[v]) continue; let sx = 0, sz = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = V(x + a, z + b); if (!edge[w]) continue; sx += a + ox[w]; sz += b + oz[w]; c++; } if (c === 2) { dx[v] = ox[v] + (sx / c - ox[v]) * .75 * relax; dz[v] = oz[v] + (sz / c - oz[v]) * .75 * relax; } } }
    for (let z = 1; z < n; z++) for (let x = 1; x < n; x++) { const v = V(x, z), j = jitter * (fix[v] === 2 ? .35 : 1); if (fix[v] === 1) continue; let a = dx[v] + noise.get(x * .71 + 3, z * .71) * j * 1.6, b = dz[v] + noise.get(x * .71, z * .71 + 77) * j * 1.6; const l = Math.hypot(a, b); if (l > .3) { a *= .3 / l; b *= .3 / l; } this.vx[v] = (x + a) * CELL; this.vz[v] = (z + b) * CELL; } }
  corner(i, c) { return ((i / this.n | 0) + CZ[c]) * (this.n + 1) + i % this.n + CX[c]; }
  point(i, u, v) { const a = this.corner(i, 0), b = a + 1, d = a + this.n + 1, c = d + 1, p = (1 - u) * (1 - v), q = u * (1 - v), r = u * v, s = (1 - u) * v; return { x: this.vx[a] * p + this.vx[b] * q + this.vx[c] * r + this.vx[d] * s, z: this.vz[a] * p + this.vz[b] * q + this.vz[c] * r + this.vz[d] * s }; }
  inside(i, x, z) { const X = this.vx, Z = this.vz, a = this.corner(i, 0), b = a + 1, d = a + this.n + 1, c = d + 1, e = -1e-3, k = (p, q) => (X[q] - X[p]) * (z - Z[p]) - (Z[q] - Z[p]) * (x - X[p]) >= e; if (!(k(a, b) && k(b, c) && k(c, d) && k(d, a))) return false;
    let u = .5, v = .5; const Bx = X[b] - X[a], Bz = Z[b] - Z[a], Cx = X[d] - X[a], Cz = Z[d] - Z[a], Dx = X[a] - X[b] + X[c] - X[d], Dz = Z[a] - Z[b] + Z[c] - Z[d]; for (let t = 0; t < 4; t++) { const fx = X[a] + u * Bx + v * Cx + u * v * Dx - x, fz = Z[a] + u * Bz + v * Cz + u * v * Dz - z, m = Bx + v * Dx, n = Cx + u * Dx, o = Bz + v * Dz, p = Cz + u * Dz, D = m * p - n * o; u -= (fx * p - n * fz) / D; v -= (m * fz - o * fx) / D; } this.li = i; this.lu = Math.max(0, Math.min(1, u)); this.lv = Math.max(0, Math.min(1, v)); return true; }
  // Zelle und Lage darin zu einem Weltpunkt
  locate(x, z) { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); if (!this.in(cx, cz)) return false; if (this.inside(this.i(cx, cz), x, z)) return true; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && this.in(cx + a, cz + b) && this.inside(this.i(cx + a, cz + b), x, z)) return true; this.li = this.i(cx, cz); this.lu = x / CELL - cx; this.lv = z / CELL - cz; return true; }
  und(x, z) { return this.amp ? (this.noise.get(x * .045 + 5, z * .045 + 9) + this.noise.get(x * .14, z * .14) * .35) * this.amp : 0; }
  cellH(i, u, v) { const h = this.h, k = i * 4; return h[k] * (1 - u) * (1 - v) + h[k + 1] * u * (1 - v) + h[k + 2] * u * v + h[k + 3] * (1 - u) * v; }
  heightAt(x, z) { if (!this.locate(x, z)) return OUT; const y = this.cellH(this.li, this.lu, this.lv); return this.kind[this.li] === VOID ? y : y + this.und(x, z); }
  isVoid(x, z) { return !this.locate(x, z) || this.kind[this.li] === VOID; }
  // Der Rand der Karte: aller Fels, der mit der Außenkante zusammenhängt, auch über Eck. Häuser zählen nicht dazu, auf ihre Dächer darf man.
  findRim() { const n = this.n, r = new Uint8Array(n * n), q = [], add = (x, z) => { if (!this.in(x, z)) return; const i = this.i(x, z); if (r[i] || this.kind[i] !== WALL || this.mat[i] === ROOF) return; r[i] = 1; q.push(i); }; for (let k = 0; k < n; k++) { add(k, 0); add(k, n - 1); add(0, k); add(n - 1, k); } for (let k = 0; k < q.length; k++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) add(q[k] % n + a, (q[k] / n | 0) + b); return this.rim = r; }
  // Über dem Rand steht eine unsichtbare Wand: Niemand kann dort stehen, egal wie hoch er springt
  barred(x, z) { if (!this.locate(x, z)) return true; return !!(this.rim || this.findRim())[this.li]; }
  center(i) { const p = this.point(i, .5, .5); p.y = this.cellH(i, .5, .5) + this.und(p.x, p.z); return p; }
  // 8 Nachbarn frei und eben
  open(i) { const x = i % this.n, z = i / this.n | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!this.in(x + a, z + b)) return false; const j = this.i(x + a, z + b); if (!this.walk(j) || this.ramp[j] || this.lvl[j] !== this.lvl[i]) return false; } return true; }
}
