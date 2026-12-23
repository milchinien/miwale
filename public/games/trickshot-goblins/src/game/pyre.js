// Der Flammenschrein im Lager: eine Feuerschale mit 14 Kerzen. Das Feuer wächst mit den Flammen und trägt die Farbe des Rangs. Dazu die Rangmünzen an Waffen und Altären.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js'; import { FLAME } from './rooms.js'; import { RANKS, MAX, rankFor } from './flames.js'; import { plate } from './camp.js';
const STONE = '#7a7788', SHADE = '#5d586a', LIGHT = '#9a97a8', IRON = '#3f424c', mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, B = (s, l = 'stein', d = 12) => new Builder(s, l, d);
const tongue = new THREE.ConeGeometry(.5, 1, 7).translate(0, .42, 0), spark = new THREE.ConeGeometry(.055, .2, 5).translate(0, .1, 0);
export function pyre(n) {
  const g = new THREE.Group(), b = B('pyre'), glow = c => new THREE.MeshBasicMaterial({ color: c }), outer = glow('#fff'), inner = glow('#fff'), lit = glow('#fff');
  b.cyl(1.75, 1.95, .16, 14, SHADE, 0, .06, 0).cyl(.8, 1, .3, 8, STONE, 0, .28, 0).cyl(.36, .52, .6, 8, SHADE, 0, .7, 0).cyl(.95, .45, .36, 10, LIGHT, 0, 1.12, 0).l('metall', 14).cyl(1.02, .96, .12, 10, IRON, 0, 1.32, 0).l('rinde', 14); for (let i = 0; i < 5; i++) b.box(.16, .16, 1.15, i % 2 ? '#4a2c1c' : '#5c3a20', 0, 1.42 + i * .02, 0, 0, i * 1.257);
  b.l('korn', 10); // Kerzen gehen vorn an, abwechselnd links und rechts
  const front = Math.atan2(28 - FLAME.x, 40 - FLAME.z), at = i => { const a = front + (i % 2 ? -1 : 1) * Math.ceil(i / 2) / MAX * Math.PI * 2; return [Math.sin(a) * 1.42, Math.cos(a) * 1.42, .16 + (i % 3) * .05]; }; for (let i = 0; i < MAX; i++) { const [x, z, h] = at(i); b.cyl(.075, .09, h, 7, '#efe3c4', x, .14 + h / 2, z); } g.add(mesh(b));
  const wicks = Array.from({ length: MAX }, (_, i) => { const [x, z, h] = at(i), m = new THREE.Mesh(spark, lit); m.position.set(x, .13 + h, z); g.add(m); return m; });
  // Eine große Zunge, drei kleinere außen herum und dazwischen drei helle. Die Abstände wachsen mit, so bleibt der helle Kern in jeder Größe sichtbar
  const fire = new THREE.Group(), tips = [[0, 0, 1, outer], ...[0, 1, 2].flatMap(k => [[.27, front + k * 2.094, .6, inner], [.4, front + 1.047 + k * 2.094, .52 + k * .07, outer]])].map(([r, a, s, m], i) => { const t = new THREE.Mesh(tongue, m); t.userData = { s, i, x: Math.sin(a) * r, z: Math.cos(a) * r }; fire.add(t); return t; }); fire.position.y = 1.42; g.add(fire);
  const label = plate('FLAME SHRINE', 0, .52, 0, 0, .24, '#ffd9a0'), a = front; label.position.set(Math.sin(a) * 1.02, .5, Math.cos(a) * 1.02); label.rotation.y = a; g.add(label); g.position.set(FLAME.x, 0, FLAME.z);
  let size = 0, want = 0; const api = { g, t: 0,
    set(n) { const q = RANKS[rankFor(n)]; want = .34 + n * .085; outer.color.set(q.col); inner.color.set(q.hi); lit.color.set(q.hi); wicks.forEach((m, i) => { m.visible = i < n; }); },
    // Ruhiges Flackern
    step(dt) { const t = api.t += dt; size += (want - size) * Math.min(1, dt * 5); for (const m of tips) { const { s, i, x, z } = m.userData, w = Math.sin(t * 7 + i * 2.1) * .07 + Math.sin(t * 11.3 + i) * .05; m.position.set(x * size, 0, z * size); m.scale.set(size * s * (1 - w), size * s * 1.9 * (1 + w), size * s * (1 - w)); m.rotation.z = Math.sin(t * 3.1 + i * 1.7) * .1; } for (const [i, m] of wicks.entries()) m.scale.y = 1 + Math.sin(t * 9 + i * 1.9) * .18; } };
  api.set(n); size = want; api.step(0); return api;
}
// Münze in der Farbe des Rangs, liegt vor der Waffe auf der Theke oder am Altar
export function medal(r) { const q = RANKS[r]; return mesh(B('medal' + r, 'metall', 20).cyl(.17, .17, .05, 12, q.col, 0, 0, 0, 0, 0, 0, 1.3).cyl(.12, .12, .06, 12, q.hi, 0, .005, 0, 0, 0, 0, 1.2).cyl(.004, .075, .16, 5, q.col, 0, .035, -.02, -1.45, 0, 0, 1.4)); }
