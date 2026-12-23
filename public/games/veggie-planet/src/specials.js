import { THREE, V, clamp, lerp, sstep } from './util.js';
import { ground } from './planet.js';
import { sfx } from './audio.js';
// Besondere Ernten, zweiter Satz. MORE: Eigenschaften, MORETUGS: wie weit die Karotte beim Ziehen herausschaut, FLY: Weg in die Hand
export const TAU = Math.PI * 2, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), QA = (a, x) => new THREE.Quaternion().setFromAxisAngle(a, x), H = .285;
export const stand = f => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.r, f.up, f.f.clone().negate())); // aufrecht, Blick zum Spieler
export const on = (v, h) => { const u = v.clone().normalize(); return u.multiplyScalar(ground(u) + h); };
export const at = (f, d, s, h) => f.feet.clone().addScaledVector(f.f, d).addScaledVector(f.r, s).addScaledVector(f.up, h); // Punkt vor dem Spieler
export const once = (e, k, fn) => { e.ev ??= {}; if (!e.ev[k]) { e.ev[k] = 1; fn(); } };
export const home = (f, p, q, k, arc = .2) => { const w = sstep(0, 1, k); f.m.position.lerpVectors(p, f.pos, w).addScaledVector(f.up, 4 * k * (1 - k) * arc); f.m.quaternion.slerpQuaternions(q, f.q, w); f.m.scale.setScalar(lerp(f.e.s0, f.e.hs, w)); };
export const puff = (f, p, n, pow = .3) => f.har.burst(p, f.up, n, pow, .014);

export const MORE = [
  { n: 'helicopter', w: 2, time: 1.2, dur: 5.6, spin: [0, 0, 0], big: 1.1, pull: (p, T, c) => { c.mesh.un.uPh.value += p; c.lx.v += Math.sin(T * 30) * p * 3; c.lz.v += Math.cos(T * 30) * p * 3; return 0; } },
  { n: 'bouncer', w: 2, time: 1, dur: 4.4, spin: [0, 0, 0], big: 1.1, kind: 2 },
  { n: 'boomerang', w: 2, time: 1, dur: 4.4, spin: [0, 0, 0], big: 1.3, kind: 3 },
  { n: 'balloon', w: 2, time: 1.7, dur: 5.4, spin: [0, 0, 0], big: 1.2, kind: 2 },
  { n: 'charmer', w: 2, time: 2, dur: 4.6, spin: [0, 0, 0], big: .6, pull: (p, T) => Math.sin(T * 5) * .13 * p },
  { n: 'slingshot', w: 2, time: 1.9, dur: 3.3, spin: [0, 0, 0], big: 1.9 },
  { n: 'feather', w: 2, time: 1, dur: 6, spin: [0, 0, 0], big: .8 },
  { n: 'ballerina', w: 2, time: 1.1, dur: 6.2, spin: [0, 0, 0], big: .7, kind: 0 }];

export const MORETUGS = { helicopter: p => .1 + .9 * p ** 1.6, bouncer: p => .15 + .85 * p + .12 * Math.abs(Math.sin(p * 12)) * p, boomerang: p => .12 + .88 * p ** 1.5,
  balloon: p => .1 + .8 * p ** 1.2 + .25 * sstep(.7, 1, p), charmer: p => .15 + 1.0 * sstep(0, 1, p), slingshot: p => p < .82 ? .1 + 2.0 * sstep(0, .82, p) : 2.1 - .25 * Math.sin((p - .82) * 90) ** 2, feather: p => .14 + .8 * p, ballerina: p => .14 + .86 * p ** 1.5 };

export const FLY = {
  // Laub wird zum Rotor: hebt ab, schwebt vor dir, senkt sich in die Hand
  helicopter(f) { const { e, m, t, c } = f, k = sstep(0, .42, t), hov = at(f, 1.4, .1, 1.42), p = e.p0.clone().lerp(hov, k).addScaledVector(f.up, .25 * Math.sin(Math.PI * k)); p.addScaledVector(f.r, Math.sin(t * 17) * .05 * k).addScaledVector(f.up, Math.sin(t * 23) * .025 * k); e.rot = (e.rot || 0) + f.dt * lerp(8, 27, sstep(0, .2, t)) * (1 - .8 * sstep(.8, 1, t)); const tilt = Math.sin(t * 17 + 1) * .13 + (1 - k) * k * .9, qh = stand(f).multiply(QA(X, -tilt)).multiply(QA(Y, e.rot));
    c.lx.x = lerp(c.lx.x, .75, .3); if (t < .3 && Math.random() < f.dt * 40) puff(f, on(e.p0, 0), 1, .45); if (Math.floor(t * 9) !== e.w2 && t < .85) { e.w2 = Math.floor(t * 9); sfx.puff(.55); } if (t < .72) { m.position.copy(p); m.quaternion.copy(qh); m.scale.setScalar(e.s0); } else home(f, p, qh, (t - .72) / .28, .12); },
  // springt wie ein Gummiball auf dich zu
  bouncer(f) { const { e, m, t, c } = f, N = 3, end = .74, a = e.p0, b = at(f, 1.35, .25, 0), qh = stand(f), hs = [1.05, .75, .6]; if (t < end) { const u = t / end * N, i = Math.min(N - 1, Math.floor(u)), k = u - i, w = u / N, g = on(a.clone().lerp(b, w), H * e.s0); if (i !== e.i) { if (i) { c.st.v -= 15; c.jelly(.03); c.lx.v += 9; sfx.pat(); puff(f, g.clone().addScaledVector(f.up, -H * e.s0), 6); } e.i = i; } m.position.copy(g).addScaledVector(f.up, 4 * k * (1 - k) * hs[i]); m.quaternion.copy(qh).multiply(QA(X, TAU * (i === 1 ? -k : 0))).multiply(QA(Z, Math.sin(k * TAU) * .16)); m.scale.setScalar(e.s0); }
    else { once(e, 'j', () => { c.st.v += 15; sfx.pat(); }); home(f, on(b, H * e.s0), qh, (t - end) / (1 - end), .55); } },
  // grosse Schleife ueber das Feld und zurueck
  boomerang(f) { const { e, m, t } = f, s = sstep(0, .95, t), a = s * TAU, R = 4.2, c0 = e.p0.clone().lerp(f.pos, s), p = c0.addScaledVector(f.f, R * (1 - Math.cos(a)) * .5).addScaledVector(f.r, -R * .36 * Math.sin(a)).addScaledVector(f.up, Math.sin(Math.PI * s) * .95), w = sstep(.86, 1, t); e.sp2 = (e.sp2 || 0) + f.dt * 21 * (1 - w); const flat = stand(f).multiply(QA(Z, .35 + .4 * Math.sin(a))).multiply(QA(Y, e.sp2)).multiply(QA(X, 1.45));
    if (Math.floor(e.sp2 / TAU) !== e.w2) { e.w2 = Math.floor(e.sp2 / TAU); sfx.spin(.5 * (1 - Math.sin(Math.PI * s) * .75)); } m.position.copy(p); m.quaternion.slerpQuaternions(e.q0, flat, sstep(0, .08, t)).slerp(f.q, w); m.scale.setScalar(lerp(e.s0, e.hs, w)); },
  // aufgeblasen, dann zischt die Luft heraus und sie saust im Zickzack
  balloon(f) { const { e, m, t, c, har } = f, up1 = e.p0.clone().addScaledVector(f.up, .55 + .1 * Math.sin(t * 30)), k = clamp((t - .24) / .5), fat = t < .24 ? 1 + 1.0 * sstep(0, .2, t) : 1 + 1.0 * (1 - k) ** 1.3, amp = Math.sin(Math.PI * k), z = at(f, 1.5, 0, 1.5).addScaledVector(f.r, Math.sin(k * 15) * .75 * amp).addScaledVector(f.up, Math.cos(k * 19) * .42 * amp), p = t < .24 ? up1 : up1.lerp(z, sstep(0, .25, k)), old = m.position.clone(); m.position.copy(p); const v = m.position.clone().sub(old);
    if (t < .24) { e.qb = m.quaternion.slerpQuaternions(e.q0, stand(f), sstep(0, .2, t)).multiply(QA(Z, Math.sin(t * 60) * .05)).clone(); once(e, 'a', () => c.jelly(.03)); } else if (t < .74) { once(e, 'z', () => { sfx.puff(1.6); c.st.v += 12; }); if (Math.floor(k * 6) !== e.w2) { e.w2 = Math.floor(k * 6); sfx.puff(.7); } if (v.lengthSq() > 1e-8) { const tq = new THREE.Quaternion().setFromUnitVectors(Y, v.normalize().negate()).multiply(QA(Y, k * 14)); e.qb.slerp(tq, 1 - Math.exp(-f.dt * 16)); } m.quaternion.copy(e.qb); if (Math.random() < f.dt * 45 * (1 - k)) har.burst(p, f.up, 1, .12, .02, [[1.1, 1.05, 1]]); }
    if (t >= .74) { e.pe ??= m.position.clone(); home(f, e.pe, e.qb, (t - .74) / .26, .25); } else m.scale.setScalar(e.s0 * fat); },
  // wiegt sich wie eine Schlange vor dem Beschwoerer hoch
  charmer(f) { const { e, m, t, c } = f, k = sstep(0, .7, t), top = at(f, 1.05, .15, 1.45), sw = Math.sin(t * 15) * (1 - .4 * k), p = e.p0.clone().lerp(top, k).addScaledVector(f.r, sw * .17 * Math.sin(Math.PI * clamp(t * 1.25))); c.bz.x = lerp(c.bz.x, Math.cos(t * 15) * .22, .3); c.lz.x = lerp(c.lz.x, Math.cos(t * 15 - 1) * .8, .3); const qh = stand(f).multiply(QA(Z, -Math.cos(t * 15) * .3)).multiply(QA(Y, Math.sin(t * 7.5) * .8)); if (t < .72) { m.position.copy(p); m.quaternion.slerpQuaternions(e.q0, qh, sstep(0, .12, t)); m.scale.setScalar(e.s0); } else home(f, p, qh, (t - .72) / .28, .15); },
  // schnalzt wie ein Gummiband hoch aus dem Bild und faellt dir in die Hand
  slingshot(f) { const { e, m, t, c } = f, T = .93, k = clamp(t / T), h = 4 * k * (1 - k) * 2.6; once(e, 'a', () => { c.st.v += 26; sfx.toss(.35); f.pl.fov.v += 25; }); if (t > .6) once(e, 'b', () => sfx.puff(1)); const w = sstep(.1, .8, t); m.position.lerpVectors(e.p0, f.pos, w).addScaledVector(f.up, h); m.quaternion.slerpQuaternions(e.q0, f.q, sstep(.5, 1, t)).premultiply(QA(f.az, TAU * 2 * sstep(.05, .97, t))); m.scale.setScalar(lerp(e.s0, e.hs, w)); c.st.x = lerp(c.st.x, 1 + .5 * Math.abs(1 - 2 * k) * sstep(1, .9, t), .3); },
  // segelt pendelnd herunter wie eine Feder
  feather(f) { const { e, m, t, c } = f, a = clamp(t / .24), k = clamp((t - .24) / .52), top = at(f, 1.7, 0, 2.0), low = at(f, 1.0, .1, 1.42), amp = Math.sin(Math.PI * clamp(k * 1.05)), ph = k * 3 * Math.PI; if (t > .24) once(e, 's', () => sfx.puff(.6)); const p = t < .24 ? e.p0.clone().lerp(top, 1 - (1 - a) ** 2.4) : top.lerp(low, k).addScaledVector(f.r, Math.sin(ph) * .5 * amp).addScaledVector(f.up, -.13 * Math.cos(ph * 2) * amp); const qh = stand(f).multiply(QA(Z, (t < .24 ? 0 : Math.cos(ph) * .75 * amp) + 1.25 * sstep(.12, .3, t))).multiply(QA(Y, t * 5)); c.lz.x = lerp(c.lz.x, .5 * Math.cos(ph) * amp, .2);
    if (t < .76) { m.position.copy(p); m.quaternion.slerpQuaternions(e.q0, qh, sstep(0, .2, t)); m.scale.setScalar(e.s0); } else { e.qe ??= qh; home(f, low, e.qe, (t - .76) / .24, .06); } },
  // landet auf der Spitze, dreht Pirouetten, verbeugt sich und springt in die Hand
  ballerina(f) { const { e, m, t, c } = f, g = at(f, 1.45, .15, 0), s = on(g, H * e.s0), a = clamp(t / .17), qh = stand(f), spin = TAU * 5 * sstep(.15, .6, t), lean = .13 * Math.sin(Math.PI * clamp((t - .15) / .45)), bow = Math.sin(Math.PI * clamp((t - .62) / .17)) * .85; if (t > .17) once(e, 'l', () => { c.st.v -= 8; sfx.pat(); puff(f, s.clone().addScaledVector(f.up, -H * e.s0), 5); }); if (Math.floor(spin / TAU) !== e.w2) { e.w2 = Math.floor(spin / TAU); if (e.w2 && e.w2 < 5) sfx.spin(.25); }
    const foot = s.clone().addScaledVector(f.up, -H * e.s0), qs = qh.clone().multiply(QA(Y, spin)).multiply(QA(X, lean)).premultiply(QA(f.r, bow)); c.lz.x = lerp(c.lz.x, .55 * lean / .13, .2); if (t < .8) { m.quaternion.slerpQuaternions(e.q0, qs, sstep(0, .15, t)); m.scale.setScalar(e.s0); const feetP = foot.clone().add(V(0, H * e.s0, 0).applyQuaternion(qs)); m.position.copy(a < 1 ? e.p0.clone().lerp(feetP, a).addScaledVector(f.up, 4 * a * (1 - a) * .7) : feetP); } else { once(e, 'j', () => { c.st.v += 14; sfx.toss(.1); }); home(f, s, qs, (t - .8) / .2, .4); } },
};
