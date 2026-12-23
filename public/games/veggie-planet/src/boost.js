import { THREE, V, U, TUNE, clamp, rand, sstep } from './util.js';
import { MODS, modList } from './mods.js';
import { TIER } from './looks.js';
import { S } from './upgrades.js';
import { sfx } from './audio.js';
// Hand-Boni: manche Karotten verstaerken alle anderen in der Hand, schwaecher als sie sich selbst. Boni addieren sich.
// Es zaehlen nur die staerksten, so viele wie S.handCap erlaubt. Staerke: S.handPow, fuer Ereignisse zusaetzlich S.handEvent
export const HAND = { honey: .05, magma: .10, ghost: .15, rainbow: .30 };
export const HANDEV = { charmer: .04, magician: .10, disco: .10, royal: .20, ufo: .20, angel: .20, thunder: .20, meteor: .20 };
const COL = { honey: [[1, .55, .05]], magma: [[1, .28, .04], [1, .6, .1]], ghost: [[.62, .78, 1]], rainbow: [[1, .3, .25], [1, .8, .2], [.35, 1, .4], [.35, .7, 1], [.8, .45, 1]] };
export const boostsOf = (mod, ev, tier = 0) => { const l = modList(mod || 0).filter(k => HAND[k]).map(k => ({ k, v: HAND[k] * (S.handPow || 1), cols: COL[k], css: MODS[k].css }));
  if (HANDEV[ev]) { const c = new THREE.Color(TIER[tier].color); l.push({ k: ev, v: HANDEV[ev] * (S.handPow || 1) * (S.handEvent || 1), cols: [[c.r, c.g, c.b]], css: '#' + c.getHexString() }); } return l; };
export const handCap = () => S.handCap ?? 2, pct = v => `+${Math.round(v * 100)}%`;
const NM = 90;
export class Boost {
  constructor(scene, har) { this.har = har; this.active = []; this.count = 0; this.motes = []; this.known = new Set(); this.next = 0;
    const g = this.g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['tint', 3], ['size', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(NM * n), n).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uH: U.uH }, vertexShader: 'attribute vec3 tint; attribute float size; uniform float uH; varying vec3 vC; void main() { vC = tint; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = projectionMatrix[1][1] * uH * .5 * size / max(.2, -mv.z); }',
      fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2., c = smoothstep(.42, .22, r), a = max(c, pow(max(1. - r, 0.), 2.) * .8); if (a < .01) discard; gl_FragColor = vec4(mix(vC, vec3(1.), c * .55), a); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); }
  // locked: beim Einwerfen mit E behalten alle Karotten den Bonus, den sie vorher hatten
  update(dt, locked) { const held = this.har.held; if (!locked) { const all = []; for (const e of held) for (const b of boostsOf(e.c.mod, e.c.special, e.c.tier)) all.push({ ...b, c: e.c });
      all.sort((a, b) => b.v - a.v); this.active = all.slice(0, handCap()); this.count = all.length; }
    let up = 0; const cs = new Set(this.active.map(b => b.c)); this.sum = this.active.reduce((a, b) => a + b.v, 0);
    if (S.full && held.length >= TUNE.carry) for (const { c } of held) c.full = true; // Skill Full Load: gilt weiter, wenn die Haende sich leeren
    for (const { c } of held) { if (locked && c.hand) continue; const h = (1 + this.active.reduce((a, b) => a + (b.c === c && !S.bond ? 0 : b.v), 0)) * (c.full ? 1.25 : 1); if (h > (c.hand || 1) + .001) up++; c.hand = h; c.boosts = cs.has(c); }
    // neuer Bonus: eine Welle von der Karotte zu allen anderen
    const ready = held.filter(e => e.t >= 1).map(e => e.c); for (const c of this.known) if (!cs.has(c)) this.known.delete(c);
    if (ready.length > 1) for (const c of cs) if (!this.known.has(c) && ready.includes(c)) { this.known.add(c); const b = this.active.filter(b => b.c === c); sfx.boost(b.reduce((a, x) => a + x.v, 0)); c.jelly(.02); ready.filter(o => o !== c).slice(0, 12).forEach((o, i) => { for (let k = 0; k < 3; k++) this.send(b[k % b.length], o, i * .03 + k * .05, 1.5); }); }
    // danach ab und zu ein Funke, damit man sieht, wer wen verstaerkt
    if ((this.next -= dt) <= 0 && ready.length > 1 && !locked) { this.next = .34; const b = this.active[Math.floor(Math.random() * this.active.length)]; if (b && ready.includes(b.c)) { const o = ready.filter(c => c !== b.c); this.send(b, o[Math.floor(Math.random() * o.length)], 0, 1); } }
    this.step(dt); }
  send(b, to, wait, k) { if (this.motes.length < NM) this.motes.push({ a: b.c, b: to, t: -wait, d: rand(.5, .7), s: .016 * k * rand(.8, 1.2), col: b.cols[Math.floor(Math.random() * b.cols.length)], y: rand(-.02, .10), side: rand(-.05, .05) }); }
  step(dt) { const P = this.g.attributes.position, C = this.g.attributes.tint, Z = this.g.attributes.size, up = this.har.pl.up, right = V(1, 0, 0).applyQuaternion(this.har.pl.look); let n = 0;
    this.motes = this.motes.filter(m => { m.t += dt / m.d; if (m.a.gone || m.b.gone) return false; if (m.t >= 1) { if (m.s > .017) { m.b.jelly(.009); m.b.lz.v += 3; } return false; } if (m.t < 0) return true;
      const k = sstep(0, 1, m.t), p = m.a.point(V(0, m.y, 0)).lerp(m.b.point(V(0, -.01, 0)), k).addScaledVector(up, 4 * k * (1 - k) * .11).addScaledVector(right, Math.sin(k * 3.14) * m.side); P.setXYZ(n, p.x, p.y, p.z); C.setXYZ(n, ...m.col); Z.setX(n, m.s * clamp(m.t * 6) * clamp((1 - m.t) * 5)); n++; return true; });
    this.g.setDrawRange(0, n); this.mesh.visible = n > 0 && this.har.R.visible !== false; if (n) for (const a of [P, C, Z]) a.needsUpdate = true; }
}
