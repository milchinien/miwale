// Bewegungen des Butterflymessers, reine Daten und Rechnung ohne Grafik (tests/messer.mjs).
//
// Drehen, Öffnen und Schließen stammen aus einer echten Aufnahme (knifeTakes.js): Hand, Finger und alle drei Teile des Messers bewegen sich so,
// wie es ein Mensch gemacht hat. Von Hand gebaut sind nur Ruhehaltung, Hiebe und Stich,
// Griff und Winkel dafür nach einer zweiten Aufnahme.
// Eine Haltung: p, r = Ort und Drehung der Hand (Quaternion) vor der Kamera, kp, kr = Messer in der Hand (cm), s, b = Safe und Bite Handle
// (0 = über die Klinge geklappt, PI = ganz offen), f = 25 Werte für die Finger (hand.js), e = Ellbogen.
import { TAKE } from './knifeTakes.js';
export const PI = Math.PI, GAP = .62, SCALE = .0165;   // halber Abstand der Bolzen, Maßstab cm -> Szene
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = u => u * u * (3 - 2 * u), ramp = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1)), mixN = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// ---------- Vektoren und Quaternionen [x, y, z, w] ----------
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = q => [-q[0], -q[1], -q[2], q[3]], qrot = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
export const slerp = (a, b, u, s = 0) => { let d = dot(a, b); s ||= d < 0 ? -1 : 1; d = Math.min(1, d * s); const w = Math.acos(d), n = Math.sin(w); if (n < 1e-4) return norm(a.map((v, i) => v + (b[i] * s - v) * u)); const p = Math.sin((1 - u) * w) / n, q = Math.sin(u * w) / n * s; return a.map((v, i) => v * p + b[i] * q); };
export const angle = (a, b) => 2 * Math.acos(clamp(Math.abs(dot(a, b)), 0, 1));
// Drehung, deren Achsen X, Y, Z die gegebenen Richtungen sind
export const basis = (X, Y, Z) => { const [a, b, c] = X, [d, e, f] = Y, [g, h, i] = Z, t = a + e + i; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(f - h) / s, (g - c) / s, (b - d) / s, s / 4]; } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (d + b) / s, (g + c) / s, (f - h) / s]; } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(d + b) / s, s / 4, (h + f) / s, (g - c) / s]; } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / s, (h + f) / s, s / 4, (b - d) / s]; } return norm(q); };

// ---------- Aufnahme ----------
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Int16Array(a.buffer); };
const MOVE = bytes(TAKE.move), HAND = bytes(TAKE.hand), NM = TAKE.n, NH = HAND.length / 25;
// Kurve durch die Bilder (Catmull-Rom), dadurch läuft sie bei jeder Bildrate glatt
function read(A, n, w, i, from, to, k) { const j = clamp(Math.floor(i), 0, n - 2), u = clamp(i - j, 0, 1), u2 = u * u, u3 = u2 * u, a = Math.max(0, j - 1) * w, b = j * w, c = b + w, d = Math.min(n - 1, j + 2) * w, o = []; for (let q = from; q < to; q++) { const p0 = A[a + q], p1 = A[b + q], p2 = A[c + q], p3 = A[d + q]; o.push((p1 + .5 * ((p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3)) / k); } return o; }
// Vom Bild des Videos ins Bild des Spiels: Die Hand sitzt weiter rechts unten und dreht sich mit, damit man sie aus demselben Winkel sieht wie im Video
const REST = 6.86, PLACE = [.262, -.158, -.5];
const MID = read(MOVE, NM, 16, (REST - TAKE.from) * TAKE.hz, 0, 3, 400), TURN = (() => { const a = norm(MID), b = norm(PLACE), n = cross(a, b); return norm([...n, 1 + dot(a, b)]); })();
// lite: ohne Finger, für die Wischspur
export function take(t, lite) {
  const i = (t - TAKE.from) * TAKE.hz, m = (a, b, k) => read(MOVE, NM, 16, i, a, b, k), h = i / 2, p = m(0, 3, 400);
  return { p: qrot(TURN, p.map((v, k) => (v - MID[k]) * SCALE)).map((v, k) => v + PLACE[k]), r: norm(qmul(TURN, m(3, 7, 32000))), kp: m(7, 10, 1000), kr: norm(m(10, 14, 32000)), s: clamp(m(14, 15, 10000)[0], 0, PI), b: clamp(m(15, 16, 10000)[0], 0, PI), f: lite ? [] : [...read(HAND, NH, 25, h, 0, 16, 10000), ...read(HAND, NH, 25, h, 16, 25, 32000)] };
}

// ---------- Haltungen ----------
export const mix = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { p: mixN(a.p, b.p, u), r: slerp(a.r, b.r, u), kp: mixN(a.kp, b.kp, u), kr: slerp(a.kr, b.kr, u), s: a.s + (b.s - a.s) * u, b: a.b + (b.b - a.b) * u, f: mixN(a.f, b.f, u), e: mixN(a.e, b.e, u) };
// Vom Handgelenk 27 cm geradeaus: Dort sitzt der Ellbogen in Ruhe. In der Bewegung geht er nur ein Stück mit
const wrist = q => { const w = qrot(q.r, [0, 0, 5.2 * SCALE]); return q.p.map((v, i) => v + w[i]); };
// Ellbogen, wenn der Unterarm in der Hand in Richtung d zeigt
const reach = (q, d) => { const w = wrist(q), v = qrot(q.r, norm(d)); return w.map((x, i) => x + v[i] * 27 * SCALE); };
// Ruhe: die Haltung aus der Aufnahme, Finger und Daumen liegen an den Griffen an
export const IDLE = { ...take(REST), s: PI, b: PI, kp: [-6.147, 5.704, -6.418], f: [.794, .63, .332, 1.252, .982, .451, 1.432, .924, .452, 1.615, .704, .307, .168, -.008, -.198, -.177, -.623, .15, -.768, -.589, .23, -.775, -.537, .272, -.798] }; IDLE.e = reach(IDLE, [0, 0, 1]);
const elbow = q => IDLE.e.map((v, i) => v + (q.p[i] - IDLE.p[i]) * .5);
// Kampfgriff für Angriffe: Der Griff liegt schräg in der Handfläche, der Daumen auf dem Rücken. Die Klinge zeigt dadurch fast in
// Verlängerung des Unterarms nach vorn, wie in echten Aufnahmen vom Messerkampf (46 Grad zur Hand, den Rest gibt das Handgelenk nach).
export const GRIP = { kp: [-2.921, 4.98, -6.189], kr: norm([0, .9205, -.3907, 0]), f: [0.426, 1.538, 0.808, 1.152, 1.644, 0.834, 1.458, 1.443, 0.715, 1.536, 1.262, 0.636, 0.018, 0.004, -0.04, -0.079, -0.604, 0.537, -0.589, -0.302, 0.169, -0.938, 0.186, 0.252, -0.95] };

// ---------- Abläufe ----------
// Ein Ablauf aus der Aufnahme. way: [Zeit im Spiel, Zeit in der Aufnahme], rise: kommt von unten, out: Dauer zurück in die Ruhe, free: ab dann frei
const films = {}; function film(name, way, { out = .3, rise = 0, then = '' } = {}) { if (films[name]) return films[name]; const T = way.at(-1)[0]; return films[name] = sounds({ name, way, out, rise, then, len: T, body: T - out, ev: [] }); }
const at = (way, t) => { let i = 0; while (i < way.length - 2 && t > way[i + 1][0]) i++; const [a, x] = way[i], [b, y] = way[i + 1], h = b - a, u = clamp((t - a) / h, 0, 1), s = (y - x) / h, m = j => way[j] && way[j + 1] ? (way[j + 1][1] - way[j][1]) / (way[j + 1][0] - way[j][0]) : s, l = i ? 2 * m(i - 1) * s / (m(i - 1) + s) : s, r = i < way.length - 2 ? 2 * m(i + 1) * s / (m(i + 1) + s) : s, u2 = u * u, u3 = u2 * u; return x * (2 * u3 - 3 * u2 + 1) + l * h * (u3 - 2 * u2 + u) + y * (3 * u2 - 2 * u3) + r * h * (u3 - u2); };
// Töne aus der Bewegung selbst: Klacken, wenn ein Griff schnell in den Anschlag läuft, Luft bei jeder halben Drehung der Klinge
function sounds(c) {
  const h = 1 / 240; let p = pose(c, 0, true), turn = 0, last = -1, hush = { s: -1, b: -1 };
  for (let t = h; t < c.len; t += h) { const q = pose(c, t, true); for (const k of ['s', 'b']) { const v = (q[k] - p[k]) / h, near = q[k] > PI - .12 && p[k] <= PI - .12 || q[k] < .12 && p[k] >= .12; if (near && Math.abs(v) > 7 && t - hush[k] > .07) { hush[k] = t; c.ev.push([t, 'clack', clamp(Math.abs(v) / 26, .3, 1)]); } }
    const a = qrot(qmul(p.r, p.kr), [0, 1, 0]), b = qrot(qmul(q.r, q.kr), [0, 1, 0]), w = Math.acos(clamp(dot(a, b), -1, 1)); turn += w; if (turn > PI && t - last > .07) { if (w / h > 9) c.ev.push([t, 'air', clamp(w / h / 28, .35, .8)]); turn = 0; last = t; } p = q; }
  if (c.out) c.ev.push([c.len - c.out * .35, 'grab', .7]); c.ev.sort((a, b) => a[0] - b[0]); return c;
}
// Öffnen aus der Aufnahme: ganz, oder nur der letzte Schwung, wenn man schnell hin und her wechselt
export const drawKnife = kind => kind === 'quick' ? film('quick', [[0, 6.3], [.1, 6.4], [.34, 6.66], [.5, 6.8]], { out: .16, rise: .16 }) : film('draw', [[0, 5.44], [.2, 5.72], [.86, 6.6], [1.06, 6.8]], { out: .2, rise: .2 });
// Nach einem Angriff: Ein Griff löst sich, das Messer rollt einmal über die Hand und liegt wieder im Ruhegriff
export const regrip = () => film('regrip', [[0, 5.93], [.56, 6.6], [.74, 6.8]], { out: .16 });
// Die beiden Vorführungen: Behind the 8 Ball, Index Rollover, Whip Rollover und Shortstop am Stück; Backhand Close und wieder auf
export const SHOWS = {
  combo: () => film('combo', [[0, 7.02], [.95, 8.16], [1.03, 8.28], [3.6, 11.2], [3.87, 11.62], [4.79, 12.6]], { out: .32 }),
  close: () => film('close', [[0, 13.27], [1.18, 14.6]], { out: 0, then: 'open' }),
  open: () => film('open', [[0, 5.5], [.2, 5.74], [.94, 6.6], [1.14, 6.8]], { out: .22 }),
};

// ---------- Angriffe ----------
// [t, [Hand], links/rechts, hoch, Schneide, Neigung] in Grad: Wohin die Klinge zeigt (0, 0 = geradeaus zum Fadenkreuz), wohin die Schneide auf dem
// Bildschirm zeigt (0 = rechts, 90 = oben, 180 = links, 270 = unten) und wie weit das Handgelenk nachgibt:
// erst seitlich zum kleinen Finger, dann zur Handfläche. Drehung von Hand und Unterarm folgt daraus. So sticht die Spitze immer dorthin, wohin sich
// die Hand bewegt, und beim Hieb läuft die Schneide voraus.
const DEG = PI / 180;
export function key([t, p, yaw, pitch, edge, lean = 18, flex = 0]) {
  const a = yaw * DEG, b = pitch * DEG, c = edge * DEG, l = lean * DEG, x = flex * DEG, Y = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)], R = [Math.cos(a), 0, Math.sin(a)], U = cross(R, Y), Z = R.map((v, i) => v * Math.cos(c) + U[i] * Math.sin(c));
  return [t, ...p, ...norm(qmul(basis(cross(Y, Z), Y, Z), qinv(GRIP.kr))), ...norm([Math.tan(x), -Math.tan(l), 1])];
}
const strike = (name, len, hit, next, trail, keys, flip) => { const rest = [...IDLE.p, ...IDLE.r, 0, 0, 1], K = [[0, ...rest], ...keys.map(key), [len, ...rest]]; for (let i = 1; i < K.length; i++) if (dot(K[i].slice(4, 8), K[i - 1].slice(4, 8)) < 0) for (let q = 4; q < 8; q++) K[i][q] *= -1; return { name, len, hit, next, trail, flip, body: len, keys: K, ev: [] }; };
let strikes; export const ATTACKS = Object.fromEntries(['slash', 'rise', 'stab'].map(n => [n, () => (strikes ||= build())[n]]));
function build() { return {
  // Hieb von rechts oben nach links unten, quer durch das Fadenkreuz
  slash: strike('slash', .46, .088, .27, [.046, .18], [[.046, [.34, -.1, -.44], 36, 58, 225, 4], [.088, [.17, -.19, -.56], -6, 36, 208, 18, 6], [.135, [-.03, -.25, -.54], -54, 14, 200, 18, 18], [.175, [-.05, -.265, -.52], -62, 8, 202, 18, 16], [.27, [.2, -.25, -.48], -16, 34, 200, 10, 4]], .37),
  // Zweiter Hieb, gleicher Arm: von rechts unten nach links oben. Eine Rückhand von links sähe aus wie der linke Arm
  rise: strike('rise', .46, .092, .27, [.05, .18], [[.05, [.34, -.27, -.5], 32, 8, 165, 16], [.092, [.17, -.2, -.57], -8, 24, 154, 18], [.14, [.02, -.12, -.56], -42, 38, 152, 18], [.18, [-.01, -.1, -.54], -50, 44, 158, 16], [.27, [.2, -.12, -.48], -8, 62, 190, 8]], .37),
  // Stich: Die Spitze senkt sich zum Ziel, die Hand geht kurz zurück und stößt dann genau in Richtung der Klinge
  stab: strike('stab', .65, .152, .456, [.1, .21], [[.088, [.262, -.283, -.36], -21, 20, 222, 14], [.152, [.16, -.185, -.625], -21, 20, 188, 20], [.205, [.157, -.182, -.633], -21, 20, 172, 20], [.34, [.25, -.24, -.43], -18, 30, 212, 12]], .456),
}; }

// ---------- Auswerten ----------
export function flow(keys, t, from = 1) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(from); if (t >= keys[n - 1][0]) return keys[n - 1].slice(from); let i = 0; while (keys[i + 1][0] <= t) i++;
  const A = keys[i], B = keys[i + 1], h = B[0] - A[0], u = (t - A[0]) / h, u2 = u * u, u3 = u2 * u, P = i ? keys[i - 1] : null, N = i + 2 < n ? keys[i + 2] : null, o = [];
  for (let k = from; k < A.length; k++) { const d = (B[k] - A[k]) / h, hp = P ? A[0] - P[0] : 1, hn = N ? N[0] - B[0] : 1, m0 = P ? (h * (A[k] - P[k]) / hp + hp * d) / (h + hp) : 0, m1 = N ? (hn * d + h * (N[k] - B[k]) / hn) / (h + hn) : 0; o.push(A[k] * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + B[k] * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2)); } return o;
}
export function pose(c, t, lite) {
  if (c.keys) { const v = flow(c.keys, t), w = ramp(0, c.keys[1][0], t) * (1 - ramp(c.next, c.len, t)); const q = { ...IDLE, p: v.slice(0, 3), r: norm(v.slice(3, 7)), kp: mixN(IDLE.kp, GRIP.kp, w), kr: slerp(IDLE.kr, GRIP.kr, w), f: mixN(IDLE.f, GRIP.f, w) }; q.e = reach(q, v.slice(7, 10)); return q; }
  if (!c.way) return { ...IDLE, p: IDLE.p.slice(), f: IDLE.f.slice() };
  const q = take(at(c.way, t), lite); q.e = elbow(q);
  if (c.rise) { const d = (1 - clamp(t / c.rise, 0, 1)) ** 2.2 * .42; q.p[1] -= d; q.e[1] -= d; }
  if (!c.out || t <= c.len - c.out) return q;
  // Zurück in die Ruhe: Die Drehrichtung steht fest, auch wenn die Aufnahme beim Überblenden noch weiterdreht
  c.dir ||= (e => ['r', 'kr'].map(k => dot(e[k], IDLE[k]) < 0 ? -1 : 1))(take(c.way.at(-1)[1], true));
  const u = ramp(c.len - c.out, c.len, t), m = mix(q, IDLE, u); if (u < 1) ['r', 'kr'].forEach((k, i) => m[k] = slerp(q[k], IDLE[k], u, c.dir[i])); return m;
}
export const idleClip = () => ({ name: 'idle', len: 1e9, body: 0, ev: [] });
// Richtung des Unterarms in der Hand. bend: So weit darf das Handgelenk höchstens knicken (Bogenmaß), sanft begrenzt
export function forearm(q, bend = .45) { const w = wrist(q), d = norm(q.e.map((v, i) => v - w[i])), l = qrot(qinv(q.r), d), g = Math.acos(clamp(l[2], -1, 1)), s = Math.hypot(l[0], l[1]) || 1, k = bend * Math.tanh(g / bend); return [l[0] / s * Math.sin(k), l[1] / s * Math.sin(k), Math.cos(k)]; }
