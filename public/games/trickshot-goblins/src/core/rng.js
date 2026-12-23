// Zufall mit Seed. Gleicher Seed ergibt immer dieselbe Folge.
export function hash(str) { let h = 2166136261 ^ str.length; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; }
export class Rng {
  constructor(seed) { this.key = String(seed); this.s = hash(this.key); }
  next() { let t = (this.s = (this.s + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  pick(a) { return a[Math.floor(this.next() * a.length)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  weighted(items, w) { let s = 0; for (const i of items) s += w(i); let r = this.next() * s; for (const i of items) { r -= w(i); if (r <= 0) return i; } return items[items.length - 1]; }
  fork(name) { return new Rng(this.key + '/' + name); }
}
export class Noise {
  constructor(rng) { this.p = new Uint8Array(512); const a = rng.shuffle([...Array(256).keys()]); for (let i = 0; i < 512; i++) this.p[i] = a[i & 255]; }
  g(ix, iy, x, y) { const a = this.p[(this.p[ix & 255] + iy) & 255] / 256 * Math.PI * 2; return Math.cos(a) * x + Math.sin(a) * y; }
  get(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = this.g(ix, iy, fx, fy), b = this.g(ix + 1, iy, fx - 1, fy), c = this.g(ix, iy + 1, fx, fy - 1), d = this.g(ix + 1, iy + 1, fx - 1, fy - 1);
    return (a + (b - a) * u + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 1.41; } // ca. -1..1
  fbm(x, y, o = 4) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += this.get(x, y) * a; t += a; a *= .5; x = x * 2 + 17.3; y = y * 2 - 9.1; } return s / t; }
}
const W1 = ['ROTER','WILDER','KALTER','GOLDENER','LETZTER','DUNKLER','SCHNELLER','ALTER','STILLER','BLAUER','LAUTER','HEISSER'], W2 = ['KNOCHEN','DRACHE','FUCHS','HAMMER','MOND','GOLEM','PILZ','KRIEGER','STURM','RABE','TITAN','KAKTUS'];
export const randomSeed = () => { const r = n => Math.floor(Math.random() * n); return `${W1[r(12)]}-${W2[r(12)]}-${100 + r(900)}`; };
