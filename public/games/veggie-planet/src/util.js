import * as THREE from '../lib/three.module.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
// deterministischer Zufall pro (Feld, Pflanze, Kanal)
export function hash(a, b = 0, c = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
// Gedaempfte Feder: k = Steifheit, c = Daempfung. Kleine Teilschritte, damit sie bei jeder Bildrate gleich wackelt.
export class Spring {
  constructor(x = 0, k = 180, c = 14) { this.x = x; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) { for (let n = Math.ceil(dt * 200), h = dt / n; n-- > 0;) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}
export class Spring3 {
  constructor(k, c) { this.a = [new Spring(0, k, c), new Spring(0, k, c), new Spring(0, k, c)]; this.x = V(); }
  step(x, y, z, dt) { return this.x.set(this.a[0].step(x, dt), this.a[1].step(y, dt), this.a[2].step(z, dt)); }
  kick(x, y, z) { this.a[0].v += x; this.a[1].v += y; this.a[2].v += z; }
}
// Simplex-Rauschen 3D
const P = new Uint8Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(hash(i, 77) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const G = new Float32Array([1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1]);
export function noise(x, y, z) {
  const s = (x + y + z) / 3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) / 6;
  const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
  let a, b, c, d, e, f;
  if (x0 >= y0) { if (y0 >= z0) { a=1;b=0;c=0;d=1;e=1;f=0; } else if (x0 >= z0) { a=1;b=0;c=0;d=1;e=0;f=1; } else { a=0;b=0;c=1;d=1;e=0;f=1; } }
  else if (y0 < z0) { a=0;b=0;c=1;d=0;e=1;f=1; } else if (x0 < z0) { a=0;b=1;c=0;d=0;e=1;f=1; } else { a=0;b=1;c=0;d=1;e=1;f=0; }
  const I = i & 255, J = j & 255, K = k & 255; let n = 0;
  const co = (X, Y, Z, g) => { let q = .6 - X*X - Y*Y - Z*Z; if (q < 0) return 0; q *= q; g = (g % 12) * 3; return q*q*(G[g]*X + G[g+1]*Y + G[g+2]*Z); };
  n += co(x0, y0, z0, P[I + P[J + P[K]]]);
  n += co(x0-a+1/6, y0-b+1/6, z0-c+1/6, P[I+a + P[J+b + P[K+c]]]);
  n += co(x0-d+1/3, y0-e+1/3, z0-f+1/3, P[I+d + P[J+e + P[K+f]]]);
  n += co(x0-.5, y0-.5, z0-.5, P[I+1 + P[J+1 + P[K+1]]]);
  return 32 * n;
}
// Werte, die im Regler-Menue (T) live veraenderbar sind
export const TUNE = { carry: 1, pullTime: .55, stretch: 1, wobble: 1, flyTime: .46, shake: 1, reach: 2.9, special: .14, chargeTime: 1.1, volume: .55, fx: 1 };
// Uniforms, die sich alle Wackel-Shader teilen
export const U = {
  uTime: { value: 0 }, uH: { value: 720 }, uPlayer: { value: V() }, uWob: { value: 1 },
  uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, -99)) },
  // freigewischte Flaeche fuer den Skill Tree (dig.js): Welt -> Flaeche, halbe Groesse, (Kante rechts, Kante links, Staerke, Hoehe der Haende)
  uDigM: { value: new THREE.Matrix4() }, uDigS: { value: new THREE.Vector2(1, 1) }, uDig: { value: new THREE.Vector4(-1, -1, 0, 0) },
  uAim: { value: V() }, uAimK: { value: 0 }, uGrab: { value: V() },
};
// Pflanzen auf der Flaeche: sie ducken sich beim Hinsehen weg. Ergebnis: Groesse 0..1
export const DIG = `uniform mat4 uDigM; uniform vec2 uDigS; uniform vec4 uDig;
  float digK(vec3 w){ if (uDig.z <= 0.) return 1.; vec3 p = (uDigM * vec4(w, 1.)).xyz; if (abs(p.z) > 3.) return 1.; vec2 q = abs(p.xy) - uDigS;
    float f = 1. - smoothstep(.1, .8, uDig.z); return max(f, smoothstep(.02, .4, max(q.x, q.y))); }`, digUn = s => { for (const k of ['uDigM', 'uDigS', 'uDig']) s.uniforms[k] = U[k]; };
let ripI = 0;
export function ripple(p) { U.uRip.value[ripI++ % 6].set(p.x, p.y, p.z, U.uTime.value); }
