import { THREE, V, U, clamp, lerp, sstep, rand } from './util.js';
import { ground, MOUNDS } from './planet.js';
import { Hand } from './hand.js';
import { sfx } from './audio.js';
// Oeffnen des Skill Trees: Blick auf den Boden, beide Haende wischen Gras oder Erde beiseite, darunter liegt der Baum.
// Die Flaeche fuellt am Ende genau das Bild, dann uebernimmt unsichtbar die echte Karte aus tree.js.
const H = .95, FOV = 68, HH = Math.tan(FOV / 2 * Math.PI / 180) * H, BOW = .42; // Augenhoehe ueber dem Boden, halbe Bildhoehe in Metern, Woelbung der Wischkante
const DOWN = .42, WIPE = .30, SWEEP = .66, END = WIPE + SWEEP + .06, UP = .42; // Sekunden: Blick senken, Beginn und Dauer des Wischens, Ende, Aufrichten
const FLAT = [[.10, .12, .08], [.06, .10, .08], [.08, .12, .10], [.14, .16, .12], [-.30, -.10]], REACH = [[.22, .25, .2], [.2, .25, .2], [.24, .28, .2], [.3, .3, .2], [-.1, .05]];

export class Dig {
  constructor(scene, player, har, hole) {
    Object.assign(this, { pl: player, har, hole, t: 0, dir: 0, k: 0, tex: null }); this.m = new THREE.Matrix4(); this.pos = V(); this.q = new THREE.Quaternion(); this.n = V(); this.x = V(); this.y = V();
    this.un = { map: { value: null }, uA: U.uDig, uS: { value: new THREE.Vector2(1, 1) }, uH: { value: [V(), V()] } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: this.un,
      vertexShader: 'varying vec2 vU; varying vec2 vP; uniform vec2 uS; void main(){ vU = uv; vP = position.xy * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.); }',
      fragmentShader: `varying vec2 vU, vP; uniform sampler2D map; uniform vec4 uA; uniform vec3 uH[2];
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main(){ float n = vn(vP * 9.) * .6 + vn(vP * 27.) * .28 + vn(vP * 70.) * .12, y = vP.y - uA.w;
          float d = (vP.x > 0. ? uA.x : uA.y) - abs(vP.x) - ${BOW} * y * y + (n - .5) * .16; // Abstand hinter der Wischkante
          if (d < -.075) discard;
          vec3 c = texture2D(map, vU).rgb; c *= mix(.42, 1., smoothstep(0., .10, d));
          for (int i = 0; i < 2; i++) { vec2 q = (vP - uH[i].xy) / vec2(.17, .20); c *= 1. - .45 * uH[i].z * exp(-dot(q, q)); }
          // aufgeworfene Erde vor der Kante
          float g = vn(vP * 46.); vec3 e = mix(vec3(.050, .017, .007), vec3(.21, .078, .028), smoothstep(-.02, -.05, d) * (.35 + .65 * g)); float a = smoothstep(-.075, -.045 - .02 * g, d);
          c = mix(e, c, smoothstep(-.006, .006, d)); gl_FragColor = vec4(c, d > 0. ? 1. : a); #include <colorspace_fragment>
        }`.replace(' #include <colorspace_fragment>', '\n#include <colorspace_fragment>\n') })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  get active() { return this.dir !== 0 || this.k > 0; }
  // canvas: der gemalte Baum, genau so gross wie das Bild
  paint(canvas) { if (this.tex && (this.tex.image.width !== canvas.width || this.tex.image.height !== canvas.height)) { this.tex.dispose(); this.tex = null; } if (!this.tex) { this.tex = new THREE.CanvasTexture(canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; } this.tex.image = canvas; this.tex.needsUpdate = true; this.un.map.value = this.tex; }
  start(canvas, done) { this.paint(canvas); this.done = done; this.fast = 1; if (!this.active) { this.spot(); this.t = 0; this.fed = 0; this.hit = new Set(); this.wiped = false; } else this.t = this.dir < 0 ? this.k * WIPE : this.t; this.dir = 1; this.mesh.visible = true; }
  skip() { if (this.dir > 0) this.fast = 3.5; }
  // full: der Baum war ganz zu sehen
  stop(canvas) { if (!this.active) return; if (canvas) { this.paint(canvas); this.hw = HH * innerWidth / innerHeight; this.un.uS.value.x = U.uDigS.value.x = this.hw; this.full = this.hw + BOW * (HH + .1) ** 2 + .25; } if (this.dir > 0) { this.k0 = this.k; this.a0 = this.un.uA.value.x; } else { this.k0 = 1; this.a0 = this.full; } this.dir = -1; this.c = 0; this.done = null; }
  abort() { this.k = this.dir = 0; this.done = null; this.mesh.visible = false; this.un.uA.value.set(-1, -1, 0, 0); }
  // Freie Stelle suchen: moeglichst direkt vor den Fuessen, aber nicht ueber Loch, Rohr und Fahne
  spot() { const { pl, hole } = this, asp = innerWidth / innerHeight; this.hw = HH * asp; this.full = this.hw + BOW * (HH + .1) ** 2 + .25; const up = pl.up, f0 = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), pl.yaw).applyQuaternion(pl.frame), r0 = f0.clone().cross(up);
    const flat = p => { const d = p.clone().sub(pl.pos); return [d.dot(r0), d.dot(f0)]; }, block = [[...flat(hole.g.position), 1.62 * hole.k]]; if (hole.g.position.distanceTo(pl.pos) < 9) { for (let i = 0; i < hole.lut.length; i += 6) if (hole.lut[i].y > -.1) block.push([...flat(hole.world(hole.lut[i].clone())), .24]); block.push([...flat(hole.world(V(1.65, 0, -.95))), .12]); } else block.length = 0; for (const m of MOUNDS) if ((m.avoid || m.solid) && m.g.position.distanceTo(pl.pos) < 9) block.push([...flat(m.g.position), m.avoid || m.solid]);
    let best = null, cost = 1e9; for (let d = 0; d <= 3.6; d += .3) for (let i = 0; i < (d ? 16 : 1); i++) { const a = i / 16 * 6.2832, cx = Math.sin(a) * d, cy = .35 + Math.cos(a) * d; for (let j = 0; j < 12; j++) { const h = j / 12 * 6.2832, turn = Math.min(h, 6.2832 - h), s = Math.sin(h), c = Math.cos(h); let v = d + turn * .35; if (v >= cost) continue;
        for (const [x, y, r] of block) { const dx = x - cx, dy = y - cy, u = Math.abs(dx * c - dy * s) - this.hw, w = Math.abs(dx * s + dy * c) - HH, gap = Math.max(u, w) - r; if (gap < 0) v += 4 - gap; } if (v < cost) { cost = v; best = [cx, cy, h]; } } }
    const [cx, cy, h] = best, at = (x, y) => { const u = pl.pos.clone().addScaledVector(r0, x).addScaledVector(f0, y).normalize(); return u.multiplyScalar(ground(u)); }, C = at(cx, cy), X = r0.clone().multiplyScalar(Math.cos(h)).addScaledVector(f0, -Math.sin(h)), Yv = f0.clone().multiplyScalar(Math.cos(h)).addScaledVector(r0, Math.sin(h)), on = (a, b) => { const u = C.clone().addScaledVector(X, a).addScaledVector(Yv, b).normalize(); return u.multiplyScalar(ground(u)); };
    // Ebene an den Hang legen und knapp ueber die hoechste Furche heben
    const ax = V(), ay = V(); for (let i = -2; i <= 2; i++) { ax.add(on(this.hw, i * HH / 2).sub(on(-this.hw, i * HH / 2))); ay.add(on(i * this.hw / 2, HH).sub(on(i * this.hw / 2, -HH))); }
    this.x.copy(ax).normalize(); this.n.copy(this.x).cross(ay).normalize(); this.y.copy(this.n).cross(this.x); let top = -9; for (let i = -14; i <= 14; i++) for (let j = -9; j <= 9; j++) top = Math.max(top, on(i / 14 * this.hw, j / 9 * HH).sub(C).dot(this.n));
    this.pos.copy(C).addScaledVector(this.n, top + .012); this.m.makeBasis(this.x, this.y, this.n); this.q.setFromRotationMatrix(this.m); this.m.setPosition(this.pos); this.mesh.position.copy(this.pos); this.mesh.quaternion.copy(this.q); this.un.uS.value.set(this.hw, HH); U.uDigM.value.copy(this.m).invert(); U.uDigS.value.set(this.hw, HH); this.mesh.updateMatrixWorld(true); }
  at(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
  // Vor har.update: Kamera senken. Die Haende samt Karotten folgen dem Blick von selbst
  look(dt) { if (!this.active) return; const u = this.un.uA.value;
    if (this.dir > 0) { this.t += dt * this.fast; this.k = Math.max(this.k, sstep(0, 1, this.t / DOWN)); if (this.t > END && this.done) { const f = this.done; this.done = null; this.dir = 0; this.k = 1; f(); } }
    else if (this.dir < 0) { this.c += dt; this.k = this.k0 * (1 - sstep(.06, 1, this.c / UP)); const w = sstep(0, 1, this.c / .26); u.x = lerp(this.a0, -.3, w); u.y = lerp(this.a0, -.3, w); if (this.c >= UP) { this.k = 0; this.dir = 0; this.mesh.visible = false; u.set(-1, -1, 0, 0); return; } }
    u.z = this.k; this.pl.eye.lerp(this.at(0, 0, H), this.k); this.pl.look.slerp(this.q, this.k); }
  // Nach har.update: Karotten aus dem Bild nehmen, Haende wischen lassen
  hands(dt) { if (!this.active) return; const { har, pl } = this, u = this.un.uA.value, sh = this.un.uH.value; sh[0].z = sh[1].z = 0;
    const gone = this.dir < 0 ? sstep(.1, .5, this.k) : sstep(0, WIPE * .8, this.t), low = V(0, -.85 * gone, .1 * gone).applyQuaternion(pl.look); for (const e of har.held) e.c.mesh.position.add(low);
    if (this.dir <= 0 || this.t < WIPE * .8) { for (const h of [har.R, har.L]) { h.mesh.position.add(low); h.mesh.updateMatrixWorld(true); } if (this.dir > 0) u.set(-.3, -.3, this.k, .1); return; }
    const hw = this.hw, y0 = .1; u.w = y0;
    [har.R, har.L].forEach((h, i) => { const s = i ? -1 : 1, t = this.t - i * .05, come = sstep(WIPE * .8, WIPE + .05, t), p = clamp((t - WIPE) / SWEEP), e = p * p * (2.2 - 1.2 * p), out = sstep(.72, 1, p); // langsam ansetzen, dann schwungvoll nach aussen
      const x = lerp(.075, hw * .86, sstep(0, .92, e)), y = y0 + .10 * Math.sin(Math.PI * p) - .16 * p * p - (1 - come) * .85 - out * .9, z = .045 + .14 * (1 - come) + .16 * out + .012 * Math.sin(p * 22), turn = lerp(.30, -.62, sstep(0, .85, p)) * s; // Finger zeigen erst zur Mitte, dann nach aussen
      const f = V(Math.sin(-turn), Math.cos(turn), -.10), th = V(-s, 0, .32 * sstep(.05, .5, p)); h.pose = p > 0 ? FLAT : REACH; h.update(dt); h.place(this.at(s * x, y, z), f.transformDirection(this.m), th.transformDirection(this.m), 1.42); h.bendArm(this.at(s * .34, -HH - .42, .34), V(s * .1, 1, -.25).transformDirection(this.m));
      const a = p <= 0 ? -.3 : p < .62 ? x - .02 : Math.max(x - .02, lerp(x - .02, this.full, sstep(.62, 1, p))); u[i ? 'y' : 'x'] = p <= 0 ? -.3 : Math.max(a, u[i ? 'y' : 'x']); sh[i].set(s * x + .03, y + .03, come * (1 - out));
      if (p > .02 && p < .85) { this.dirt(s, x, y); } });
    if (!this.wiped && this.t > WIPE) { this.wiped = true; sfx.brush(); this.un.uA.value.x = Math.max(u.x, 0); }
    // liegende Karotten fliegen mit zur Seite
    for (const l of har.loose) if (!this.hit.has(l)) { const p = l.p.clone().applyMatrix4(U.uDigM.value); if (Math.abs(p.z) < .6 && Math.abs(p.y) < HH + .15 && Math.abs(p.x) < Math.min(p.x > 0 ? u.x : u.y, hw + .1)) { this.hit.add(l); l.rest = 0; l.v.copy(this.x).multiplyScalar((p.x > 0 ? 1 : -1) * rand(3.6, 4.6)).addScaledVector(this.n, rand(1.6, 2.3)); l.w.set(rand(-8, 8), rand(-8, 8), rand(-8, 8)); l.c.jelly(.03); } }
  }
  // Kruemel, die vor der Hand herfliegen
  dirt(s, x, y) { const { har } = this, n = 3, from = har.bi; har.burst(this.at(s * (x + .06), y + rand(-.30, .16), .03), this.n, n, .30, .021); for (let j = 0; j < n; j++) har.bp[(from + j) % har.nb].v.addScaledVector(this.x, s * rand(.5, 2.0)).addScaledVector(this.y, rand(-.4, .4)); }
}
