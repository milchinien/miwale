// Butterflymesser als Zweitwaffe: Ziehen, Drehen mit F, Hiebe und Stich. Lebt in der Szene der Schusswaffe (weapon.js).
// Die Bewegungen stehen in knifeMoves.js (echte Aufnahme), das Modell in knifeModel.js. Hier kommt dazu, was sie mit dem Spiel verbindet:
// weiche Übergänge aus jeder Lage, Atmen in Ruhe, nachgebende Finger, träger Unterarm, Wischspuren, Glanzpunkt und Töne.
import * as THREE from 'three'; import { sfx } from '../core/audio.js'; import { buildKnife } from './knifeModel.js';
import { ATTACKS, GAP, SCALE, SHOWS, drawKnife, forearm, idleClip, mix, norm, dot, pose, qinv, qmul, qrot, regrip } from './knifeMoves.js';
const L = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = u => u * u * (3 - 2 * u), step = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
const FWD = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion();
// Schaden bei Grundwerten, Reichweite in Metern, halber Fangwinkel als Breite in Metern, Faktor von hinten
export const BLADE = { slash: { dmg: 55, reach: 2.7, wide: .55 }, stab: { dmg: 130, reach: 2.9, wide: .3 }, back: 2 };
const N = 11, SPAN = .06;
// Feder, die einem Ziel folgt. f: Schwingungen je Sekunde, z: Dämpfung (unter 1 schwingt sie nach), r: 2 = hält auch bei Tempo Schritt, 0 = zieht träge nach
class Follow {
  constructor(n) { this.y = new Float64Array(n); this.v = new Float64Array(n); this.x = null; }
  set(x) { this.x = x.slice(); this.y.set(x); this.v.fill(0); }
  step(x, dt, f, z, r) {
    if (!this.x) this.set(x); if (dt <= 0) return this.y; const w = Math.PI * 2 * f, k1 = 2 * z / w, k2 = 1 / (w * w), k3 = r * z / w, n = Math.max(1, Math.ceil(dt * w / .35)), h = dt / n;
    for (let i = 0; i < x.length; i++) { const xd = (x[i] - this.x[i]) / dt, x0 = this.x[i]; for (let k = 1; k <= n; k++) { this.v[i] += (x0 + xd * h * k + k3 * xd - this.y[i] - k1 * this.v[i]) / k2 * h; this.y[i] += this.v[i] * h; } this.x[i] = x[i]; } return this.y;
  }
}
// Nachschwung je nach Lage. Die Aufnahme ist schon lebendig, dort folgt die Hand fast ohne Verzug
const LOOSE = { idle: [3.4, .6, 1.2], inspect: [13, .8, 2], draw: [12, .75, 2], regrip: [13, .8, 2], attack: [11, .62, 2] };

export class Knife {
  constructor(wep) {
    this.wep = wep; this.m = buildKnife(wep.material); this.root = this.m.root; this.root.visible = false; wep.scene.add(this.root); this.m.hand.scale.setScalar(SCALE);
    this.idle = idleClip(); this.clip = this.idle; this.t = 0; this.ei = 0; this.kind = 'idle'; this.time = 0; this.left = -1e9; this.turn = 0; this.again = false; this.sp = [0, 0, 0, 0, 0, 0]; this.sv = [0, 0, 0, 0, 0, 0]; this.stop = 0; this.combo = 0; this.now = pose(this.idle, 0); this.mix = null; this.queue = null; this.soft = new Follow(7); this.arm = new Follow(3); this.look = new Follow(2); this.fp = [0, 0, 0, 0, 0]; this.fv = [0, 0, 0, 0, 0]; this.f = LOOSE.idle.slice(); this.rest = 2;
    // Wischspur: drei Sicheln (Klinge und beide Griffe), rein leuchtend und ohne Kontur (siehe retro.js)
    const g = this.tg = new THREE.BufferGeometry(), idx = []; for (let s = 0; s < 3; s++) for (let i = 0; i < N - 1; i++) { const a = (s * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * N * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(3 * N * 2), 1));
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute float k;varying float v;void main(){v=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(vec3(.8,.92,1.)*v,.02);}' })); this.trail.frustumCulled = false; this.root.add(this.trail);
    const star = []; for (let i = 0; i < 8; i++) { const p = i / 4 * Math.PI, q = (i + 1) / 4 * Math.PI, r = i % 2 ? .1 : 1, s = i % 2 ? 1 : .1; star.push(0, 0, 0, Math.cos(p) * r, Math.sin(p) * r, 0, Math.cos(q) * s, Math.sin(q) * s, 0); }
    this.star = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(star, 3)), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })); this.star.visible = false; this.st = 0; this.root.add(this.star);
  }
  // Neuer Ablauf. Der Übergang startet immer aus der Haltung, die gerade zu sehen ist.
  play(clip, kind, blend = .1) { this.mix = blend > 0 ? { from: this.now, t: 0, d: blend } : null; this.clip = clip; this.kind = kind; this.t = 0; this.ei = 0; }
  // Ziehen: das ganze Öffnen aus der Aufnahme. Wer schnell hin und her wechselt, bekommt nur den letzten Schwung
  draw() { this.root.visible = true; this.queue = null; this.combo = 0; this.again = false; const c = drawKnife(performance.now() - this.left < 4000 ? 'quick' : 'open'); this.now = pose(c, 0); this.soft.set([...this.now.p, ...this.now.r]); this.arm.x = null; this.sp.fill(0); this.sv.fill(0); this.play(c, 'draw', 0); sfx.knifeDraw(); }
  hide() { this.root.visible = false; this.left = performance.now(); this.play(this.idle, 'idle', 0); this.queue = null; }
  get busy() { return this.kind === 'attack' && this.t < this.clip.next; }
  // F: eine Vorführung aus der Aufnahme. Noch einmal F hängt die nächste ohne Pause an.
  inspect() {
    if (this.busy || this.kind === 'draw' && this.t < this.clip.body) { this.queue = { kind: 'inspect', t: .9 }; return; }
    if (this.kind === 'inspect' && this.t < this.clip.body) { this.again = true; return; }
    this.again = false; this.play(SHOWS[this.turn++ % 2 ? 'close' : 'combo'](), 'inspect', .16);
  }
  // Angriffe brechen alles andere sofort ab. Wer etwas zu früh klickt, bekommt den Hieb direkt danach.
  attack(kind) {
    if (this.busy) { if (this.t > this.clip.next - .22) this.queue = { kind, t: .25 }; return false; }
    const rise = kind === 'slash' && this.combo++ % 2 === 1; if (kind === 'stab') this.combo = 0; this.from = this.now; this.play(ATTACKS[rise ? 'rise' : kind](), 'attack', 0); this.what = kind; this.hitDone = false; this.queue = null; this.again = false; sfx[kind === 'stab' ? 'knifeStab' : 'knifeSlash'](); return true;
  }
  // Treffer: Die Klinge bleibt einen Augenblick stecken
  bite(hard) { this.stop = hard ? .05 : .03; this.sv[2] += hard ? 1.7 : .8; this.sv[3] += hard ? 3.4 : 1.8; this.sv[5] += hard ? 1 : 2; this.flex(.6); }
  // Die Finger geben nacheinander nach und greifen wieder zu
  flex(v) { for (let i = 0; i < 5; i++) this.fv[i] -= v * (2 + i * .5 + Math.random()); }
  event([, name, v]) { if (name === 'clack') { sfx.knifeClack(v); this.sv[1] -= .22 * v; this.sv[3] -= .9 * v; this.sv[5] += (this.flip = -(this.flip || 1)) * .8 * v; } else if (name === 'air') sfx.knifeAir(v); else if (name === 'grab') { sfx.knifeGrab(v); this.flex(v * .6); if (this.kind !== 'regrip') this.shine(); } }
  shine() { this.st = .28; sfx.glint(); }
  update(dt, pl, inp) {
    this.time += dt; if (this.stop > 0) { const s = Math.min(this.stop, dt); this.stop -= s; dt -= s * .92; } this.t += dt; const c = this.clip;
    while (this.ei < c.ev.length && c.ev[this.ei][0] <= this.t) this.event(c.ev[this.ei++]);
    if (this.kind === 'attack' && !this.hitDone && this.t >= c.hit) { this.hitDone = true; this.land?.(this.what); }
    if (this.queue) { const q = this.queue; q.t -= dt; if (q.t <= 0) this.queue = null; else if (q.kind === 'inspect' ? this.kind === 'draw' ? this.t >= c.body : !this.busy : !this.busy) { this.queue = null; q.kind === 'inspect' ? this.inspect() : this.attack(q.kind); } }
    // Nach dem Schließen folgt immer das Öffnen. Wurde F noch einmal gedrückt, geht es vor dem Zurücksinken gleich weiter
    if (this.clip.then && this.t >= this.clip.len) this.play(SHOWS[this.clip.then](), 'inspect', .14); else if (this.again && this.kind === 'inspect' && !this.clip.then && this.t >= this.clip.body) this.inspect();
    // Nach dem Angriff nimmt die Hand das Messer mit einem Schwung zurück in den Ruhegriff. Der nächste Angriff bricht das jederzeit ab
    if (this.kind === 'attack' && this.t >= this.clip.flip) this.play(regrip(), 'regrip', .13);
    if (this.t >= this.clip.len) this.play(this.idle, 'idle', .12);
    // Angriffe gehen aus der Lage, die gerade zu sehen ist, ohne Umweg ins Ausholen. Dadurch hängen mehrere Hiebe flüssig aneinander
    const reach = this.kind === 'attack' ? this.clip.keys[1][0] : 0; let q = pose(this.clip, Math.max(this.t, reach)); if (this.t < reach) q = mix(this.from, q, smooth(this.t / reach)); else if (this.mix) { const m = this.mix; m.t += dt; if (m.t >= m.d) this.mix = null; else q = mix(m.from, q, smooth(m.t / m.d)); } this.now = q; q = { ...q, p: q.p.slice(), f: q.f.slice() };
    // In Ruhe greift die Hand alle paar Sekunden locker nach
    const calm = this.kind === 'idle' ? 1 : 0; if (calm) { this.rest -= dt; if (this.rest <= 0) { this.rest = 2.4 + Math.random() * 2.8; this.flex(.7); this.sv[5] += (Math.random() - .5) * 1.6; this.sv[3] += .5; } } else this.rest = 1.6;
    const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) { for (let k = 0; k < 6; k++) { this.sv[k] += (-this.sp[k] * 430 - this.sv[k] * 21) * h; this.sp[k] += this.sv[k] * h; } for (let k = 0; k < 5; k++) { this.fv[k] += (-this.fp[k] * (380 - k * 40) - this.fv[k] * 21) * h; this.fp[k] += this.fv[k] * h; } }
    for (let i = 0; i < 4; i++) { q.f[i * 3] += this.fp[i] * .5; q.f[i * 3 + 1] += this.fp[i]; q.f[i * 3 + 2] += this.fp[i] * .5; }
    const want = LOOSE[this.kind], F = this.f; for (let i = 0; i < 3; i++) F[i] = L(F[i], want[i], calm ? 8 : 60, dt); const T = this.time, sp = this.sp;
    // Atmen in mehreren ungleichen Takten, dadurch wiederholt sich nichts sichtbar
    const add = (k, x, y, z) => qmul(k, Q.setFromEuler(E.set(x, y, z)).toArray()); q.p[0] += Math.sin(T * .9) * .0022 * calm; q.p[1] += (Math.sin(T * 1.7) * .0034 + Math.sin(T * .63) * .0016) * calm; if (calm) q.r = add(q.r, Math.sin(T * 1.7 - .7) * .016, Math.sin(T * .71) * .02, Math.sin(T * 1.13) * .022);
    if (this.soft.x && dot(q.r, this.soft.x.slice(3)) < 0) q.r = q.r.map(v => -v); const y = this.soft.step([...q.p, ...q.r], dt, F[0], F[1], F[2]);
    const p = [y[0] + sp[0] * .5, y[1] + sp[1] * .5, y[2] + sp[2] * .5], r = add(norm([y[3], y[4], y[5], y[6]]), sp[3], sp[4], sp[5]), { hand, arm } = this.m; this.m.set(q); hand.position.fromArray(p); hand.quaternion.fromArray(r);
    // Der Ellbogen zieht etwas träge nach. Das Handgelenk knickt nur so weit, wie es ein echtes tut
    const el = this.arm.step(q.e, dt, 3.2, .75, 1.2); arm.quaternion.setFromUnitVectors(FWD, D.fromArray(forearm({ p, r, e: [el[0], el[1], el[2]] })));
    // Gang, Umschauen, Landen und Rutschen wie bei den Schusswaffen, nur lockerer: Das Messer bleibt zurück und schwingt nach
    const sw = this.wep.sway, l = this.look.step([sw.x, sw.y], dt, 2.4, .42, .6), b = pl.bobAmt, c1 = Math.cos(pl.bob), s1 = Math.sin(pl.bob); this.root.position.set(c1 * .015 * b + l[0] * 1.3, Math.abs(s1) * -.017 * b + l[1] * 1.3 + pl.dip * .16 - (pl.ground ? 0 : .012), Math.sin(pl.bob * 2) * .005 * b); this.root.rotation.set(l[1] * .9 + Math.cos(pl.bob * 2) * .012 * b, l[0] * 1.2 + c1 * .014 * b, (pl.slide ? -.1 : 0) + pl.tilt * .8 - l[0] * 1.1 + c1 * .022 * b);
    this.smear(p, r); this.st = Math.max(0, this.st - dt); this.star.visible = this.st > 0; if (this.star.visible) { const u = 1 - this.st / .28, o = qrot(r, qrot(q.kr, [0, 8.5, .5]).map((v, i) => v + q.kp[i])); this.star.position.set(p[0] + o[0] * SCALE, p[1] + o[1] * SCALE, p[2] + o[2] * SCALE + .02); this.star.scale.setScalar(.06 * Math.sin(Math.PI * u)); this.star.rotation.z = u * 1.5; }
  }
  // Spur: dieselbe Bewegung für die letzten Millisekunden noch einmal ausgerechnet. Sie hängt dadurch bei jeder Bildrate glatt an der Klinge.
  smear(p, r) {
    const c = this.clip, P = this.tg.attributes.position, K = this.tg.attributes.k; this.trail.visible = false; if (this.mix && this.kind !== 'attack' || this.kind === 'idle') return;
    const o = pose(c, this.t, true), fix = qmul(r, qinv(o.r)), last = [null, null, null], att = this.kind === 'attack', from = att ? c.trail[0] : 0, to = att ? c.trail[1] : c.body, h = SPAN / (N - 1); let any = 0;
    for (let i = 0; i < N; i++) { const t = this.t - i * h, q = pose(c, Math.max(0, t), true), f = i / (N - 1), at = (a, y, z, e) => { const s = Math.sin(a), k = Math.cos(a), v = qrot(q.r, qrot(q.kr, [0, y * k, z + y * s * e]).map((w, j) => w + q.kp[j])), w = qrot(fix, v.map((x, j) => x * SCALE + q.p[j] - o.p[j])); return [w[0] + p[0], w[1] + p[1], w[2] + p[2]]; };
      [[0, .1, 1, 4.5, 11.1, 1], [q.s, -GAP, -1, 7, 12.8, .7], [q.b, GAP, 1, 7, 12.8, .7]].forEach(([a, z, e, r0, r1, gain], s) => { const j = (s * N + i) * 2, tip = at(a, r1, z, e), inn = at(a, r0 + (r1 - r0) * f * .9, z, e), v = last[s] ? Math.hypot(tip[0] - last[s][0], tip[1] - last[s][1], tip[2] - last[s][2]) / h / SCALE : -1; last[s] = tip; P.setXYZ(j + 1, ...tip); P.setXYZ(j, ...inn);
        const lim = t < from || t > to + .02 ? 0 : 1, k = v < 0 ? 0 : step(att ? 200 : 130, att ? 900 : 460, v) * (1 - f) ** 1.3 * (att ? .85 : .3) * gain * lim * (att && s ? 0 : 1); K.setX(j, k * .35); K.setX(j + 1, k); if (i === 1) { K.setX(j - 2, k * .35); K.setX(j - 1, k); } any = Math.max(any, k); }); }
    P.needsUpdate = K.needsUpdate = true; this.trail.visible = any > .01;
  }
}
