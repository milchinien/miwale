// Angesagte Gefahren: Marken am Boden (Kreis, Bahn, Kegel), Druckwellen, kreisende Balken, Pfützen und Geschosse.
// Alles zeigt vorher, wo es trifft. Gegner und Bosse benutzen dieselben Bausteine.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js';
const RED = '#ff3020', U = 36, V = 7, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CIRCLE = [0, .3, .6, .88, .88, .94, 1], LANE = [-1, -.9, -.9, 0, .9, .9, 1], EDGE_C = [0, 0, 0, 0, 1, 1, 1], EDGE_L = [1, 1, 0, 0, 0, 1, 1];
// Fläche aus U x V Punkten, die dem Gelände folgt. at(u, v) liefert die Stelle in der Ebene.
class Patch {
  constructor(scene, color, edge) {
    const ix = []; for (let j = 0; j < V - 1; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const n = (U + 1) * V, al = new Float32Array(n); for (let j = 0; j < V; j++) for (let i = 0; i <= U; i++) al[j * (U + 1) + i] = edge[j] ? 1 : .34;
    this.g = new THREE.BufferGeometry().setIndex(ix).setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)).setAttribute('al', new THREE.BufferAttribute(al, 1));
    this.u = { c: { value: new THREE.Color(color) }, a: { value: .6 }, k: { value: 0 } };
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'attribute float al;varying float v;void main(){v=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float a,k;varying float v;void main(){gl_FragColor=vec4(c*(1.+k*.8),a*mix(v,1.,k*.45));}' })); this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m); this.scene = scene;
  }
  shape(world, y0, rows, at) { const P = this.g.attributes.position.array; let q = 0; for (let j = 0; j < V; j++) for (let i = 0; i <= U; i++) { const [x, z] = at(i / U, rows[j]), h = world.heightAt(x, z); P[q++] = x; P[q++] = (Math.abs(h - y0) < 3 ? h : y0) + .1; P[q++] = z; } this.g.attributes.position.needsUpdate = true; }
  remove() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
// Modelle der Geschosse
const B = (s, l, d = 16) => new Builder('schuss-' + s, l, d);
export const SHOTS = {
  acorn: () => B('acorn', 'rinde').ico(.3, '#a86a2e', 0, 0, 0, 0, 1.15, 1, 1).l('laub', 16).cyl(.12, .34, .2, 8, '#5a3c1e', 0, .26, 0).cyl(.04, .04, .16, 5, '#5a3c1e', 0, .42, 0),
  spore: () => B('spore', 'haut').ico(.42, '#d8452e', 0, 0, 0, 0, .8, 1.3, 1).cyl(.16, .22, .34, 7, '#e8dcc0', 0, -.36, 0),
  moon: () => B('moon', 'korn').ico(.34, '#c9b8ff', 0, 0, 0, 0, 1, 2, 1).ico(.2, '#ffffff', 0, 0, .16, 0, 1, 2.2, 1),
  pumpkin: () => { const b = B('pumpkin', 'haut', 12); for (let i = 0; i < 7; i++) b.ico(.42, i % 2 ? '#ea7a22' : '#d8651a', Math.cos(i * .9) * .3, 0, Math.sin(i * .9) * .3, 0, 1.15, 1, 1); return b.cyl(.06, .1, .28, 5, '#4a6a24', 0, .55, 0); },
  wrap: () => B('wrap', 'binden').ico(.3, '#e0cf9c', 0, 0, 0, 0, .8, 1.1, 1), dart: () => B('dart', 'metall').cyl(0, .12, .5, 6, '#ffffff', 0, 0, .25, 1.5708, 0, 0, 1.5).box(.3, .03, .2, '#ff6ac0', 0, 0, -.2, 0, 0, 0, 1.4).box(.03, .3, .2, '#ff6ac0', 0, 0, -.2, 0, 0, 0, 1.4),
  snow: () => B('snow', 'korn', 10).ico(1, '#e8f4ff', 0, 0, 0, .08, 1, 1.05, 1), skull: () => B('skull', 'haut').ico(.36, '#e8dcc0', 0, .06, 0, 0, 1, 1.1, 1).box(.34, .2, .3, '#d8c8a4', 0, -.26, .06).box(.13, .15, .06, '#4dff9a', -.13, .06, .32, 0, 0, 0, 2).box(.13, .15, .06, '#4dff9a', .13, .06, .32, 0, 0, 0, 2),
  shard: () => B('shard', 'metall').cyl(0, .22, .8, 5, '#9af0ff', 0, 0, .3, 1.5708, 0, 0, 1.6).cyl(.22, 0, .4, 5, '#5ab8ff', 0, 0, -.3, 1.5708, 0, 0, 1.4), fire: () => B('fire', 'korn').ico(.36, '#ff7a1f', 0, 0, 0, .15, 1, 1.9, 1).ico(.22, '#ffe07a', 0, .05, .16, 0, 1, 2.3, 1), bolt: () => B('bolt', 'metall').ico(.3, '#bfe0ff', 0, 0, 0, 0, 1, 2, 0).box(.7, .06, .06, '#ffffff', 0, 0, 0, 0, 0, .6, 2.2).box(.7, .06, .06, '#ffffff', 0, 0, 0, 0, 0, -.7, 2.2), rock: () => B('rock', 'stein').ico(.6, '#8f8478', 0, 0, 0, .15),
};
const geos = {}, geo = k => geos[k] ||= SHOTS[k]().geo();
export class Hazards {
  constructor(scene, world, hooks = {}) { this.scene = scene; this.world = world; this.hooks = hooks; this.marks = []; this.orbs = []; this.waves = []; this.arms = []; this.puddles = []; this.thorns = []; }
  patch(col, edge) { return new Patch(this.scene, col, edge); }
  // Nur gezeichnet: Fläche für Wolken und Feuer des Spielers. Wer sie anlegt, entfernt sie auch.
  disc(x, y, z, r, col) { const p = this.patch(col, EDGE_C); p.shape(this.world, y, CIRCLE, (u, v) => [x + Math.sin(u * 6.2832) * v * r, z + Math.cos(u * 6.2832) * v * r]); return p; }
  y(p) { return p.y ?? this.world.heightAt(p.x, p.z); }
  // ---------- Marken: nach wait Sekunden trifft es alle darin ----------
  add(m, rows, edge, at) { m.t = 0; m.wait ??= 1; m.y = this.y(m); m.p = this.patch(m.col || (m.good ? '#4dffb0' : RED), edge); m.redraw = () => m.p.shape(this.world, m.y, rows, at); m.redraw(); this.marks.push(m); return m; }
  // { x, z, r, wait, src, k, push, fall: Modell das herunterfällt, done(m) }. inv: draußen gefährlich, drinnen sicher
  circle(m) { m.in = p => flat(p, m) < m.r; this.add(m, CIRCLE, EDGE_C, (u, v) => [m.x + Math.sin(u * 6.2832) * v * m.r, m.z + Math.cos(u * 6.2832) * v * m.r]); if (m.fall) { m.o = this.model(m.fall, m.size || 1.6); m.o.visible = false; } return m; }
  // { x, z, dx, dz, len, w }
  lane(m) { m.in = p => { const a = (p.x - m.x) * m.dx + (p.z - m.z) * m.dz, b = (p.z - m.z) * m.dx - (p.x - m.x) * m.dz; return a > -.4 && a < m.len && Math.abs(b) < m.w; }; return this.add(m, LANE, EDGE_L, (u, v) => [m.x + m.dx * u * m.len - m.dz * v * m.w, m.z + m.dz * u * m.len + m.dx * v * m.w]); }
  // { x, z, yaw, ang (halber Winkel), r, r0 }
  cone(m) { m.r0 ||= 0; m.in = p => { const d = flat(p, m), a = Math.atan2(p.x - m.x, p.z - m.z) - m.yaw; return d < m.r && d > m.r0 && (d < 1 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < m.ang); }; return this.add(m, LANE.map(v => v), [0, 0, 0, 0, 0, 1, 1], (u, v) => { const a = m.yaw + (u * 2 - 1) * m.ang, r = m.r0 + (m.r - m.r0) * (v + 1) / 2; return [m.x + Math.sin(a) * r, m.z + Math.cos(a) * r]; }); }
  // Druckwelle zum Drüberspringen: { x, y, z, range, speed, src }
  wave(w) { w.r = w.r0 ?? 1.2; w.y = this.y(w); w.speed ||= 9; w.range ||= 14; w.p = this.patch(w.col || '#ffb04a', [0, 0, 1, 1, 1, 0, 0]); this.waves.push(w); return w; }
  // Kreisende Balken: { x, z, n, len, speed (rad/s), life, wait, h }
  arm(a) { a.t = 0; a.wait ??= 1; a.y = this.y(a); a.n ||= 2; a.a = a.yaw || 0; a.h ||= .55; a.m = Array.from({ length: a.n }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, a.h, 1).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: a.col || '#ff5a3c', transparent: true, opacity: .3, depthWrite: false })); this.scene.add(m); return m; }); this.arms.push(a); return a; }
  // Bleibt liegen und verletzt, wer darin steht: { x, z, r, life }
  puddle(p) { p.t = 0; p.y = this.y(p); p.hit = .4; p.p = this.patch(p.col || '#ff7a1f', EDGE_C); p.p.shape(this.world, p.y, CIRCLE, (u, v) => [p.x + Math.sin(u * 6.2832) * v * p.r, p.z + Math.cos(u * 6.2832) * v * p.r]); this.puddles.push(p); return p; }
  // ---------- Geschosse ----------
  model(kind, size = 1) { const m = new THREE.Mesh(geo(kind), propMat()); m.castShadow = true; m.scale.setScalar(size); this.scene.add(m); return m; }
  // { x, y, z, vx, vy, vz, grav, r, kind, src, k, home (rad/s), roll: rollt am Boden, life, col, land(o), safe: trifft nicht im Flug }
  orb(o) { o.t = 0; o.r ||= .45; o.life ||= 8; o.grav ||= 0; o.vy ||= 0; o.col ||= '#ff8a5a'; o.hp ||= 1; o.m = this.model(o.kind, o.size || 1); this.orbs.push(o); this.place(o); return o; }
  place(o) { o.m.position.set(o.x, o.y, o.z); if (o.kind === 'shard' || o.kind === 'dart' || o.kind === 'skull') o.m.rotation.y = Math.atan2(o.vx, o.vz); else { o.m.rotation.x = o.t * (o.roll ? 7 : 5); o.m.rotation.y = Math.atan2(o.vx, o.vz); o.m.rotation.order = 'YXZ'; } }
  // Wurf in hohem Bogen auf eine Marke. Die Marke steht genau so lange wie der Flug.
  lob(from, to, o) { const T = o.time || 1.15, g = 18, m = { x: to.x, z: to.z, y: this.world.heightAt(to.x, to.z), r: o.r || 1.9, wait: T, src: o.src, k: o.k, push: o.push, col: o.col, soft: o.soft, done: o.done }; if (Math.abs(m.y - from.y) > 12) m.y = to.y ?? from.y; const s = this.orb({ kind: o.kind, x: from.x, y: from.y, z: from.z, vx: (m.x - from.x) / T, vz: (m.z - from.z) / T, vy: (m.y + .3 - from.y + g / 2 * T * T) / T, grav: g, life: T, safe: true, src: o.src, size: o.size, r: o.shot || .5, col: o.shotCol || '#ffd23c' }); this.circle(m); s.mark = m; return s; }
  ray(o, d, max) { let best = null; for (const q of this.orbs) { if (q.solid) continue; const x = o.x - q.x, y = o.y - q.y, z = o.z - q.z, b = x * d.x + y * d.y + z * d.z, t0 = -b; if (t0 <= 0) continue; const r = q.r + .22 + t0 * .012, D = b * b - (x * x + y * y + z * z - r * r); if (D < 0) continue; const t = t0 - Math.sqrt(D); if (t < max && (!best || t < best.t)) best = { t: Math.max(.1, t), o: q }; } return best; }
  pop(o) { const i = this.orbs.indexOf(o); if (i < 0) return; this.orbs.splice(i, 1); this.scene.remove(o.m); if (o.mark) this.end(o.mark); o.shot?.(o); }
  end(m) { const i = this.marks.indexOf(m); if (i < 0) return; this.marks.splice(i, 1); m.p.remove(); if (m.o) this.scene.remove(m.o); }
  update(dt, player, hurt) {
    const p = player.pos, W = this.world, hit = (h, from) => { if (h.k !== 0) hurt(h.src, { k: h.k ?? 1, push: h.push, from }); };
    for (const m of [...this.marks]) { m.t += dt; const q = Math.min(1, m.t / m.wait); const free = m.follow && q < (m.lock ?? .7); // läuft noch mit: ruhig und blass. Steht sie fest, blinkt sie.
      m.p.u.k.value = !free && (m.follow || q > .75) && Math.sin(m.t * 38) > 0 ? .8 : 0; m.p.u.a.value = free && m.lock ? .3 : .35 + .4 * q; if (free) { Object.assign(m, m.follow()); m.redraw?.(); }
      if (m.o) { const left = m.wait - m.t; m.o.visible = left < .45; m.o.position.set(m.x, m.y + .6 + left * 42, m.z); m.o.rotation.set(m.t * 6, m.x, 0); } if (q < 1) continue; this.end(m); if (m.dead?.()) continue;
      const up = p.y - m.y, inside = m.in(p); if (!m.good && (m.inv ? !inside : inside) && up < (m.tall ?? 2.2) && up > -2.5) { if (m.catch) m.catch(player); hit(m, m.inv ? undefined : m); } if (m.thorn) this.spikes(m); if (!m.soft) this.hooks.boom?.(m); m.done?.(m); }
    for (const s of [...this.thorns]) { s.t += dt; const u = s.t / s.life; if (u >= 1) { this.scene.remove(s.g); this.thorns.splice(this.thorns.indexOf(s), 1); continue; } s.g.children.forEach((c, i) => { c.scale.y = Math.max(.01, Math.min(1, (s.t - i * .012) * 9) * Math.min(1, (1 - u) * 5)); }); }
    for (const w of [...this.waves]) { const r0 = w.r; w.r += w.speed * dt; if (w.r >= w.range) { w.p.remove(); this.waves.splice(this.waves.indexOf(w), 1); continue; } if (w.r <= .2) { w.p.m.visible = false; continue; } w.p.m.visible = true; const wide = .55; w.p.shape(W, w.y, [-1, -.7, -.35, 0, .35, .7, 1], (u, v) => { const r = Math.max(.05, w.r + v * wide); return [w.x + Math.sin(u * 6.2832) * r, w.z + Math.cos(u * 6.2832) * r]; }); w.p.u.a.value = Math.min(.9, (w.range - w.r) * .35); w.p.u.k.value = .6;
      const d = flat(p, w); if (!w.done && d > r0 - .4 && d <= w.r + .25 && p.y - W.heightAt(p.x, p.z) < .35 && Math.abs(p.y - w.y) < 3) { w.done = true; hit(w, w); } }
    for (const a of [...this.arms]) { a.t += dt; const on = a.t > a.wait; if (a.follow) Object.assign(a, a.follow()); if (on) a.a += a.speed * dt; if (a.t > a.wait + a.life || a.dead?.()) { for (const m of a.m) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } this.arms.splice(this.arms.indexOf(a), 1); continue; }
      a.m.forEach((m, i) => { const q = a.a + i / a.n * 6.2832; m.position.set(a.x, a.y + .45, a.z); m.rotation.y = q; m.scale.set(on ? 1 : .35, on ? 1 : .15, a.len); m.material.opacity = on ? .85 : .3 + .25 * Math.sin(a.t * 24); }); if (!on) continue; const d = flat(p, a), q = Math.atan2(p.x - a.x, p.z - a.z); if (d > a.len || d < 1.2 || p.y - a.y > a.h + .25 || p.y < a.y - 2) continue;
      for (let i = 0; i < a.n; i++) { const w = q - a.a - i / a.n * 6.2832, e = Math.atan2(Math.sin(w), Math.cos(w)); if (Math.abs(e) * d < .5) { hit(a, a); break; } } }
    for (const q of [...this.puddles]) { q.t += dt; q.hit -= dt; const left = q.life - q.t; q.p.u.a.value = Math.min(.75, left) * (.8 + .2 * Math.sin(q.t * 9)); if (left <= 0) { q.p.remove(); this.puddles.splice(this.puddles.indexOf(q), 1); continue; } if (q.hit <= 0 && flat(p, q) < q.r && p.y - q.y < .5 && p.y > q.y - 1.5) { q.hit = .8; hit({ ...q, push: 0 }, q); } }
    for (const o of [...this.orbs]) { o.t += dt; if (o.hold) { this.place(o); continue; } if (o.home && o.t < (o.homeT ?? 9)) { const x = p.x - o.x, y = p.y + 1.1 - o.y, z = p.z - o.z, l = Math.hypot(x, y, z) || 1, s = Math.hypot(o.vx, o.vy, o.vz), k = Math.min(1, o.home * dt); o.vx += (x / l * s - o.vx) * k; o.vy += (y / l * s - o.vy) * k; o.vz += (z / l * s - o.vz) * k; }
      o.vy -= o.grav * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const h = W.heightAt(o.x, o.z); if (o.grow) { o.size = (o.size || 1) + o.grow * dt; o.r = o.size * .95; o.m.scale.setScalar(o.size); } if (o.roll) { if (h - o.y > 1.4 || W.isVoid?.(o.x, o.z)) o.t = o.life; else o.y = h + o.r * .95; } this.place(o);
      let end = o.t >= o.life || (!o.roll && !o.safe && o.y < h + .1); if (!o.safe && !end && flat(p, o) < o.r + .42 && p.y < o.y + o.r && p.y + 1.7 > o.y - o.r) { hit(o, { x: o.x - o.vx, z: o.z - o.vz }); end = true; } if (!end) continue; const i = this.orbs.indexOf(o); if (i >= 0) this.orbs.splice(i, 1); this.scene.remove(o.m); o.land?.(o); if (!o.safe) this.hooks.puff?.(o); }
  }
  // Stacheln, die nach dem Treffer kurz aus dem Boden stehen: thorn = Farbe
  spikes(m) {
    const g = new THREE.Group(), geoS = geos.thorn ||= B('thorn', 'stein', 12).add(new THREE.ConeGeometry(.42, 2.1, 5).translate(0, .75, 0), '#ffffff', 0, 0, 0).geo(), mat = geos['m' + m.thorn] ||= new THREE.MeshLambertMaterial({ color: m.thorn, flatShading: true }), put = (x, z, s) => { const c = new THREE.Mesh(geoS, mat); c.position.set(x, this.world.heightAt(x, z), z); c.rotation.set((Math.sin(x * 9) * .3), x * 5, Math.cos(z * 7) * .3); c.scale.set(s, .01, s); c.castShadow = true; g.add(c); };
    if (m.len) for (let a = .8; a < m.len; a += 1.5) { const b = Math.sin(a * 7) * m.w * .5; put(m.x + m.dx * a - m.dz * b, m.z + m.dz * a + m.dx * b, .8 + .3 * Math.sin(a * 3)); } else for (let i = 0; i < 6; i++) put(m.x + Math.cos(i * 1.047) * m.r * (i ? .55 : 0), m.z + Math.sin(i * 1.047) * m.r * (i ? .55 : 0), i ? .8 : 1.2);
    this.scene.add(g); this.thorns.push({ g, t: 0, life: .9 });
  }
  // Alles eines Verursachers entfernen (oder alles)
  clear(src) { const mine = q => !src || q.src === src; for (const m of this.marks.filter(mine)) this.end(m); for (const o of this.orbs.filter(mine)) { this.orbs.splice(this.orbs.indexOf(o), 1); this.scene.remove(o.m); } for (const l of [this.waves, this.puddles]) for (const w of l.filter(mine)) { w.p.remove(); l.splice(l.indexOf(w), 1); } for (const a of this.arms.filter(mine)) { for (const m of a.m) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } this.arms.splice(this.arms.indexOf(a), 1); } }
}
