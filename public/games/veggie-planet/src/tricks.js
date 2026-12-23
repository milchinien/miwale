import { THREE, V, clamp, lerp, sstep } from './util.js';
import { Hand } from './hand.js';
import { rootRadius, ROOT } from './veg.js';
// Karotte begutachten wie ein Messer in Counter-Strike: Laub ist der Griff, Wurzel die Klinge. Zeiten in Sekunden.
//   hand   [t, Haltung]       Weg der rechten Hand vor der Kamera, ohne Stillstand von einer Haltung zur naechsten
//   st     wer haelt die Karotte ab t: R rechte Hand (k 0 = unten an der Wurzel, 1 = am Laubansatz), L linke Hand, F steckt auf dem Zeigefinger
//          air: so lange vorher in der Luft, h: Wurfhoehe, turns: Umdrehungen dabei
//   left   Einsatz der linken Hand: w Naehe, h Stelle an der Karotte, off Abstand zum Zufassen, dir +1 Daumen zum Laub, -1 Daumen zur Spitze
const TAU = Math.PI * 2, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), P = Hand.P, Q = () => new THREE.Quaternion(), QA = (a, x) => Q().setFromAxisAngle(a, x), G = (t, w) => Math.exp(-(t * t) / (w * w));
const basis = (y, x) => { y = y.clone().normalize(); x = x.clone().addScaledVector(y, -x.dot(y)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
const F = (p, y, x) => ({ p: V(...p), q: basis(V(...y), V(...x)) });
const H = {
  low: F([.21, -.25, -.60], [-.60, .22, -.77], [-.08, 1, .2]),
  raise: F([.13, -.19, -.56], [-.60, .28, -.74], [-.16, .96, .2]),
  up: F([.02, -.10, -.50], [-.66, .30, -.68], [-.30, .92, .22]),       // Klinge steht, Handflaeche zu dir
  over: F([.17, -.03, -.60], [-.38, .34, -.86], [-.90, .42, .10]),     // Unterarm eingedreht: Handruecken und zweite Seite
  under: F([-.05, -.15, -.52], [-.52, .42, -.74], [.72, .66, .20]),    // Unterarm ausgedreht: Klinge nach rechts
  tip: F([.10, -.07, -.60], [-.72, .25, -.65], [-.50, .50, .70]),      // Spitze kommt schraeg auf dich zu
  offer: F([.10, -.19, -.53], [-.62, .30, -.72], [-.34, .92, .14]), offer2: F([.13, -.16, -.52], [-.58, .32, -.75], [-.05, .97, .2]),
  toss: F([.07, -.20, -.57], [-.55, .24, -.80], [-.12, .97, .22]), toss2: F([.12, -.23, -.55], [-.50, .22, -.84], [.10, .97, .2]),
  wait: F([.26, -.27, -.56], [-.55, .30, -.78], [-.05, .98, .2]), hold: F([.05, -.20, -.55], [-.62, .24, -.75], [-.10, .98, .18]),
  ring: F([.17, -.15, -.50], [-.26, .30, -.92], [-.10, .94, .32]) };
const POINT = [[.02, .06, .05], [1.35, 1.45, .8], [1.45, 1.45, .8], [1.5, 1.35, .8], [.55, .6]], LOOSE = [[.25, .45, .3], [.35, .5, .3], [.5, .6, .4], [.65, .65, .4], [-.3, -.1]];
const L = (p, d, f) => ({ p: V(...p), q: (() => { const y = V(...d).normalize(), z = V(...f); z.addScaledVector(y, -z.dot(y)).normalize(); return basis(y, y.clone().cross(z)); })() });

export const TRICKS = [
  { n: 'classic', dur: 6.4, // in den Messergriff werfen, Seite A, Seite B, Spitze, zurueck
    hand: [[0, 'low'], [.95, 'raise'], [2.0, 'up'], [3.0, 'over'], [3.9, 'tip'], [4.8, 'under'], [5.6, 'raise'], [6.4, 'low']],
    st: [{ t: 0, m: 'R', k: 0 }, { t: 1.45, m: 'R', k: 1, air: .5, h: .10, turns: .5 }, { t: 5.75, m: 'R', k: 0, air: .5, h: .10, turns: .5 }] },
  { n: 'finger', dur: 7.6, // links festhalten, Zeigefinger hineinstechen, kreisen lassen, abwerfen und fangen
    hand: [[0, 'low'], [1.0, 'hold'], [1.7, 'hold'], [3.2, 'raise'], [4.0, 'ring'], [5.9, 'ring'], [6.7, 'raise'], [7.6, 'low']], aim: [1.6, 2.95], dist: [[1.6, .10], [2.2, .17], [2.45, .19], [2.72, 0]],
    st: [{ t: 0, m: 'R', k: 0 }, { t: 1.5, m: 'L' }, { t: 2.78, m: 'F' }, { t: 6.75, m: 'R', k: 0, air: .6, h: .13, turns: 1 }], spin: [[3.75, 0], [5.95, -5]],
    left: { dir: 1, w: [[.45, 0], [1.35, 1], [3.45, 1], [4.1, 0]], h: [[0, -.125]], off: [[.45, 1], [1.05, .75], [1.4, 0], [3.25, 0], [3.65, 1]] } },
  { n: 'swap', dur: 7.0, // hinueber in die linke Hand, dort drehen und zeigen, zurueckwerfen
    hand: [[0, 'low'], [.95, 'raise'], [2.0, 'wait'], [3.6, 'wait'], [4.6, 'raise'], [5.5, 'up'], [6.2, 'raise'], [7.0, 'low']],
    st: [{ t: 0, m: 'R', k: 0 }, { t: 1.65, m: 'L', air: .6, h: .20, turns: -1 }, { t: 5.0, m: 'R', k: 0, air: .6, h: .20, turns: 1 }],
    path: [[0, L([-.15, -.19, -.56], [-.10, 1, .05], [.05, 0, 1])], [1.75, L([-.15, -.19, -.56], [-.10, 1, .05], [.05, 0, 1])], [2.6, L([-.02, -.13, -.50], [.48, .85, .1], [-.35, 0, 1])], [3.5, L([-.11, -.05, -.55], [-.80, .6, .1], [.5, .1, .85])], [4.35, L([-.15, -.20, -.56], [-.10, 1, .05], [.05, 0, 1])]],
    left: { dir: 1, anchor: 'path', w: [[.4, 0], [1.25, 1], [4.6, 1], [5.4, 0]], h: [[0, -.2]], off: [[1.5, .4], [1.68, 0], [4.36, 0], [4.46, .4]] } },
  { n: 'toss', dur: 6.8, // schwer in der Hand wiegen, dann immer hoeher werfen
    hand: [[0, 'low'], [.95, 'raise'], [2.0, 'under'], [2.8, 'toss'], [3.9, 'toss2'], [4.6, 'toss'], [5.4, 'over'], [6.1, 'raise'], [6.8, 'low']],
    st: [{ t: 0, m: 'R', k: 0 }, { t: 1.45, m: 'R', k: 1, air: .5, h: .10, turns: .5 }, { t: 3.4, m: 'R', k: 1, air: .55, h: .19, turns: 1 }, { t: 4.6, m: 'R', k: 1, air: .7, h: .30, turns: 2 }, { t: 6.25, m: 'R', k: 0, air: .5, h: .10, turns: .5 }] },
  { n: 'wipe', dur: 7.2, // die linke Hand streicht die Erde von der Klinge, dann ansehen
    hand: [[0, 'low'], [.95, 'raise'], [1.9, 'offer'], [3.0, 'offer2'], [4.1, 'offer'], [5.2, 'over'], [6.3, 'raise'], [7.2, 'low']],
    st: [{ t: 0, m: 'R', k: 0 }, { t: 1.45, m: 'R', k: 1, air: .5, h: .10, turns: .5 }, { t: 6.55, m: 'R', k: 0, air: .5, h: .10, turns: .5 }], wipe: [[2.25, 3.05], [3.55, 4.35]],
    left: { dir: -1, w: [[1.3, 0], [2.1, 1], [4.4, 1], [5.1, 0]], h: [[2.2, -.155], [3.1, -.31], [3.5, -.155], [4.4, -.31]], off: [[1.3, 1], [2.2, 0], [3.0, 0], [3.25, .7], [3.55, 0], [4.3, 0], [4.6, 1]] } }];

const track = (K, t) => { if (!K) return 0; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return lerp(K[i-1][1], K[i][1], sstep(K[i-1][0], K[i][0], t)); return K.at(-1)[1]; };
const LOWGRIP = -.232, TOP = -.055, STAB = -.03, ISC = 1.22, PACE = 1.42; // Griffpunkte entlang der Karotte, Groesse der Hand

// Laufende Begutachtung. s: Groesse der Karotte im Verhaeltnis zur Hand
export class Inspect {
  constructor(d, hand, left, carrot, s, hold, ax, al, from) { Object.assign(this, { d, hand, left, s, ax, al, t: 0, i: 0, ev: {}, kind: carrot.kind, bob: 0 }); this.p0 = from.p.clone(); this.v = V(); this.q0 = from.q.clone(); this.p = this.p0.clone(); this.q = this.q0.clone(); this.pq = Q();
    const g = this.gripAt(1), dir = ax.u.clone().negate(), fit = (H, o, d, h) => H.fit([{ o: o.clone().addScaledVector(d, -h * s), d, s, fat: carrot.kind.fat, short: carrot.kind.short }]);
    this.poses = { hold, point: POINT, loose: LOOSE, knife: fit(hand, g, dir, TOP) };
    // Offene Hand beim Werfen und Fangen: die Finger loesen sich nur so weit wie noetig, die aeusseren etwas mehr
    const ease = g => g.map((f, i) => f.map((v, k) => lerp(v, LOOSE[i][k], i === 4 ? .85 : .62 + i * .05))); this.poses.wide = ease(hold); this.poses.wideK = ease(this.poses.knife);
    if (d.left) { const h = track(d.left.h, d.left.dir < 0 ? 2.6 : 0), u = al.u.clone(), sd = d.left.dir; this.lz = Math.max(0, .0172 + rootRadius(clamp(-h / ROOT)) * carrot.kind.fat * s - left.GRIP.z); const o = left.GRIP.clone(); o.z += this.lz; this.lfit = left.fit([{ o: o.addScaledVector(u, -h * s * sd), d: u.clone().multiplyScalar(sd), s, fat: carrot.kind.fat, short: carrot.kind.short }]); } }
  get done() { return this.t >= this.d.dur; }
  gripAt(k) { const g = this.hand.GRIP.clone(), h = lerp(LOWGRIP, TOP, k); g.z += Math.max(0, .0172 + rootRadius(clamp(-h / ROOT)) * this.kind.fat * this.s - g.z); return g; }
  toCam(o) { return { c: o.c.clone().sub(this.hand.GRIP).multiplyScalar(ISC).applyQuaternion(this.q).add(this.p), q: this.q.clone().multiply(o.q), piv: o.piv }; }
  // Zeigefinger auf die Karotte richten, die links gehalten wird
  aim() { const o = this.fix, y = Y.clone().applyQuaternion(o.q), S = o.c.clone().addScaledVector(y, (STAB - o.piv) * this.s * ISC), dir = V(-.80, .02, -.60).projectOnPlane(y).normalize(), j = this.hand.chains[0].j, fd = j[3].clone().sub(j[0]).normalize(), q = basis(dir, y).multiply(basis(fd, X).invert()); return { q, p: S.addScaledVector(dir, -track(this.d.dist, this.t)).sub(j[3].clone().sub(this.hand.GRIP).multiplyScalar(ISC).applyQuaternion(q)) }; }
  // Die rechte Hand folgt den Schluesselbildern weich und mit Masse. Liefert, was in diesem Bild passiert ist
  step(dt) { dt *= PACE * lerp(.62, 1, sstep(0, .9, this.t)); this.t += dt; const { d } = this, t = Math.min(this.t, d.dur), K = d.hand, out = []; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; let { p, q } = this.flow(K, i, t), stiff = 0; p.x += Math.sin(t * 1.5) * .010; p.y += Math.sin(t * 2.1 + 1) * .007; q.multiply(QA(Y, Math.sin(t * 1.7) * .10)).multiply(QA(X, Math.sin(t * 1.3 + 2) * .05));
    if (d.spin) { const w = (track(d.spin, t + .02) - track(d.spin, t - .02)) / .04, an = track(d.spin, t) * TAU; p.x += Math.cos(an) * .0055 * Math.min(3.5, -w); p.y += Math.sin(an) * .0055 * Math.min(3.5, -w); } // die Hand treibt das Kreisen an
    if (d.aim && this.fix && t > d.aim[0] && t < d.aim[1]) { const A = this.aim(), w = sstep(d.aim[0], d.aim[0] + .45, t); p.lerp(A.p, w); q.slerp(A.q, w); stiff = w; }
    const soft = sstep(0, .7, t), k = lerp(lerp(45, 105, soft), 700, stiff), c = 2 * Math.sqrt(k) * .92; for (let n = Math.ceil(dt * 200), h = dt / n; n-- > 0;) { this.v.addScaledVector(p.clone().sub(this.p0), k * h).multiplyScalar(Math.exp(-c * h)); this.p0.addScaledVector(this.v, h); } this.q0.slerp(q, 1 - Math.exp(-dt * lerp(lerp(4, 9, soft), 26, stiff)));
    // Werfen und Fangen aus Arm und Handgelenk: ausholen, hochziehen, beim Fangen nachgeben
    this.bob = this.bobAt(t); let fl = 0; d.st.forEach((s, n) => { if (!s.air) return; const r = s.t - s.air, sg = Math.sign(s.turns); if (d.st[n-1].m !== 'L') fl += sg * (-.38 * G(t - r + .17, .15) + .42 * G(t - r - .07, .14)); if (s.m === 'R') fl += sg * .16 * G(t - s.t - .08, .12); }); this.p.copy(this.p0); this.p.y += this.bob; this.q.copy(this.q0).multiply(QA(this.ax.f, fl));
    const nx = d.st[this.i + 1]; if (nx) { const r = nx.t - (nx.air || 0); if (nx.air && t >= r && !this.rel) { this.rel = this.camNow(); if (d.st[this.i].m === 'F') out.push('unplug'); out.push('throw'); } if (t >= nx.t) { const now = this.camNow(); this.i++; this.rel = null; if (nx.m === 'L' && !d.path) this.fix = now; if (nx.m === 'F') { this.stab = this.q.clone().invert().multiply(now.q); this.piv0 = now.piv; out.push('stab'); } else if (nx.air) out.push(nx.m === 'L' ? 'catchL' : 'catch'); out.push('switch'); } }
    this.wiping = false; d.wipe?.forEach(([a, b], n) => { if (t > a && t < b) { this.wiping = true; if (!this.ev[n]) { this.ev[n] = 1; out.push('wipe'); } } }); return out; }
  // Durch alle Haltungen in einem Zug, ohne an jeder anzuhalten (Hermite-Kurve mit passender Geschwindigkeit)
  flow(K, i, t) { const key = n => { const k = K[clamp(n, 0, K.length - 1)], h = H[k[1]]; return [k[0], h.p.x, h.p.y, h.p.z, h.q.x, h.q.y, h.q.z, h.q.w]; }, a = key(i - 1), b = key(i), z = key(i - 2), y = key(i + 1), al = (m, r) => { let d = 0; for (let n = 4; n < 8; n++) d += m[n] * r[n]; if (d < 0) for (let n = 4; n < 8; n++) m[n] = -m[n]; }; al(b, a); al(z, a); al(y, b);
    const T = b[0] - a[0], u = clamp((t - a[0]) / T), u2 = u * u, u3 = u2 * u, o = [0]; for (let n = 1; n < 8; n++) { const ma = i === 1 ? 0 : (b[n] - z[n]) / (b[0] - z[0]) * T, mb = i === K.length - 1 ? 0 : (y[n] - a[n]) / (y[0] - a[0]) * T; o.push((2*u3 - 3*u2 + 1) * a[n] + (u3 - 2*u2 + u) * ma + (3*u2 - 2*u3) * b[n] + (u3 - u2) * mb); }
    return { p: V(o[1], o[2], o[3]), q: new THREE.Quaternion(o[4], o[5], o[6], o[7]).normalize() }; }
  bobAt(t) { let b = 0; this.d.st.forEach((s, n) => { if (!s.air) return; const r = s.t - s.air, big = .6 + s.h * 3; if (this.d.st[n-1].m !== 'L') b += big * (-.050 * G(t - r + .18, .16) + .035 * G(t - r - .06, .13)); if (s.m === 'R') b -= big * .048 * G(t - s.t - .09, .13); }); return b; }
  camNow() { const o = this.at(); return o.cam ? o : this.toCam(o); }
  pose() { const { d, t } = this, s = d.st[this.i], nx = d.st[this.i + 1], name = x => x.m === 'R' ? (x.k ? 'knife' : 'hold') : x.m === 'F' || d.aim ? 'point' : 'loose'; let r = name(s); if (s.m === 'L' && d.aim && t < d.aim[0] + .25) r = 'wide'; if (nx?.air && t > nx.t - nx.air - .03) r = nx.m === 'R' && t > nx.t - .17 ? name(nx) : (nx.m === 'R' ? nx.k : s.k) ? 'wideK' : 'wide'; return this.poses[r]; }
  held(s) { // Lage der gehaltenen Karotte. cam: im Kamera-Raum, sonst im Raum der rechten Hand
    if (s.m === 'L') { if (!this.d.path) return { ...this.fix, cam: true }; const K = this.d.path, t = this.t; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const u = sstep(K[i-1][0], K[i][0], t), a = K[i-1][1], b = K[i][1]; return { cam: true, c: a.p.clone().lerp(b.p, u).add(V(Math.sin(t * 1.6) * .007, Math.sin(t * 2.2) * .006, 0)), q: a.q.clone().slerp(b.q, u), piv: -.2 }; }
    if (s.m === 'F') { const j = this.hand.joints(0), fd = j[3].clone().sub(j[2]).normalize(); const an = track(this.d.spin, this.t) * TAU; return { c: j[3].clone().addScaledVector(fd, -.004), q: QA(fd, an).multiply(this.stab), piv: STAB, a: an }; }
    return this.grip(s.k, s.k ? Math.PI : 0); }
  grip(k, an) { const f = this.ax.f, d = this.ax.u.clone().applyAxisAngle(f, an); return { c: this.gripAt(k), q: Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().cross(f), d, f)), piv: lerp(LOWGRIP, TOP, k), a: an }; }
  at() { const { d, t } = this, s = d.st[this.i], nx = d.st[this.i + 1]; if (!nx?.air || t < nx.t - nx.air) return this.held(s); const r = nx.t - nx.air, u = clamp((t - r) / nx.air), hop = nx.h * 4 * u * (1 - u);
    if (s.m === 'R' && nx.m === 'R') { const an = (s.k ? Math.PI : 0) + nx.turns * TAU * lerp(u, u * u * (3 - 2 * u), .45), o = this.grip(lerp(s.k, nx.k, sstep(0, 1, u)), an), dy = hop - (this.bobAt(t) - lerp(this.bobAt(r), this.bobAt(nx.t), u)); o.c.add(V(0, dy, .18 * hop).multiplyScalar(1 / ISC).applyQuaternion(this.q.clone().invert())); return o; }
    const A0 = this.rel || this.held(s), A = A0.cam || this.rel ? A0 : this.toCam(A0), B0 = this.held(nx), B = B0.cam ? B0 : this.toCam(B0), w = sstep(0, 1, u), sgn = nx.turns * TAU * lerp(u, w, .45); return { cam: true, c: A.c.clone().lerp(B.c, u).add(V(0, hop, -hop * .5)), q: QA(Z, sgn).multiply(A.q.clone().slerp(B.q, w)), piv: lerp(A.piv, B.piv, w), a: sgn }; }
  // Linke Hand: Lage im Kamera-Raum, aus der Karotte abgeleitet, damit sie wirklich zufasst
  leftAt() { const l = this.d.left; if (!l) return null; const o0 = l.anchor === 'path' ? this.held({ m: 'L' }) : this.at(), o = o0.cam ? o0 : this.toCam(o0), h = track(l.h, this.t), off = track(l.off, this.t), y = Y.clone().applyQuaternion(o.q), st = y.clone().multiplyScalar(l.dir), face = l.anchor === 'path' ? Z.clone().applyQuaternion(o.q) : V(.10, .06, 1); face.projectOnPlane(st).normalize();
    const M = (u, f) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u.clone().cross(f), u, f)), q = M(st, face).multiply(M(this.al.u, this.al.f).invert()), p = o.c.clone().addScaledVector(y, (h - o.piv) * this.s * ISC).addScaledVector(Z.clone().applyQuaternion(q), -this.lz * 1.2); p.add(V(-.13, -.05, .03).multiplyScalar(off)); if (this.wiping) p.x += Math.sin(this.t * 26) * .0015;
    return { p, q, w: track(l.w, this.t), pose: off < .3 ? this.lfit : P.open }; }
}
