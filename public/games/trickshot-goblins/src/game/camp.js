// Aufbau des Lagers: links die Waffenkammer aus Holz, rechts der Steinschrein der Abilities, dazu Schilder und Lampen. Maße in rooms.js.
import * as THREE from 'three'; import { Builder, propMat, propGeo } from '../core/assets.js'; import { textCanvas } from '../core/font.js'; import { LOBBY, LAMPS, TORCHES, CRATES, BARRELS, gunSpot, menhirs } from './rooms.js';
const mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, B = (s, l = 'bretter', d = 40) => new Builder(s, l, d);
const WOOD = '#8a5429', DARK = '#5c3a20', PALE = '#b8793f', STONE = '#7a7788', SHADE = '#5d586a', LIGHT = '#9a97a8', RUNE = '#4dd8ff';
// Schrift als Fläche: h = Höhe der Buchstaben in Metern
export function lettering(str, h, col, col2 = col) {
  const c = textCanvas(str, col, col2, '#140a1e', 1, 10), t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, alphaTest: .5 }), k = h / 7 / c.res; mat.addEventListener('dispose', () => t.dispose()); return new THREE.Mesh(new THREE.PlaneGeometry(c.width * k, c.height * k), mat);
}
// Großes Schild auf zwei Pfosten, Blick zum Start
function sign(str, x, z, y, stone) {
  const g = new THREE.Group(), t = lettering(str, .82, '#ffffff', stone ? RUNE : '#ffd23c'), w = t.geometry.parameters.width + .7, b = B('schild' + str, stone ? 'stein' : 'bretter', stone ? 14 : 40);
  for (const s of [-1, 1]) stone ? b.box(.5, y + .9, .5, STONE, s * (w / 2 - .1), (y + .9) / 2 - .1, -.2).box(.7, .3, .7, LIGHT, s * (w / 2 - .1), y + .9, -.2) : b.box(.26, y + .9, .26, DARK, s * (w / 2 - .3), (y + .9) / 2 - .1, -.2);
  b.box(w, 1.5, .24, stone ? SHADE : WOOD, 0, y, 0).box(w + .2, .16, .34, stone ? LIGHT : PALE, 0, y + .78, 0).box(w + .2, .16, .34, stone ? LIGHT : PALE, 0, y - .78, 0);
  t.position.set(0, y, .14); g.add(mesh(b), t); g.position.set(x, 0, z); g.rotation.y = Math.atan2(28 - x, LOBBY.spawn - z); return g;
}
export function plate(str, x, y, z, rot, h = .2, col = '#ffe9b0') { const g = new THREE.Group(), t = lettering(str, h, col), { width: w, height: q } = t.geometry.parameters; t.position.z = .05; g.add(mesh(B('tafel' + str).box(w + .24, q + .16, .07, DARK, 0, 0, 0)), t); g.position.set(x, y, z); g.rotation.y = rot; return g; }
// Waffen nach Art: [Schild, erste, letzte]
export const RACKS = [['PISTOLS', 0, 2], ['AUTOMATIC', 3, 4], ['RIFLES', 5, 7], ['SHOTGUNS', 8, 9], ['HEAVY', 10, 10]];
function armory(n) {
  const g = new THREE.Group(), { north: N, west: W } = LOBBY, last = W.z + (n - N.n - 1) * W.step, x0 = W.x - .7, x1 = N.x + 1.4, z1 = last + 1.4, L = x1 - x0, D = z1 - N.z + .7, cx = (x0 + x1) / 2, cz = (N.z - .7 + z1) / 2, b = B('kammer');
  // Boden, Theke über Eck mit heller Platte
  b.box(L + 1.2, .1, D + 1.4, '#6b4528', cx, .01, cz); b.box(L, .86, 1.1, WOOD, cx, .43, N.z).box(L + .2, .14, 1.4, PALE, cx, .93, N.z).box(1.1, .86, D - 1.2, WOOD, W.x, .43, cz + .6).box(1.4, .14, D - .9, PALE, W.x, .93, cz + .6);
  for (let i = 0; i <= 5; i++) b.box(.16, .92, 1.24, DARK, x0 + i * (L - .1) / 5 + .05, .44, N.z); for (let i = 1; i <= 6; i++) b.box(1.24, .92, .16, DARK, W.x, .44, N.z + i * (D - .9) / 6);
  // Rückwand mit Balken und gestreiftem Vordach
  b.box(.18, 3.5, D, '#74451f', 8.75, 1.75, cz); for (let i = 0; i <= 4; i++) b.box(.32, 3.9, .32, DARK, 8.95, 1.95, z1 - .1 - i * (D - .3) / 4); b.box(.36, .28, D + .3, DARK, 8.95, 3.8, cz);
  b.l('binden', 22); const s = 1.05, m = Math.floor((D + .2) / s); for (let i = 0; i < m; i++) b.box(2.7, .09, s, i % 2 ? '#e8d9b8' : '#b0362c', 10.15, 3.62, z1 - (i + .5) * s, 0, 0, -.26).box(.07, .42, s, i % 2 ? '#d9c9a4' : '#982c24', 11.46, 3.1, z1 - (i + .5) * s);
  // Auflagen für jede Waffe
  b.l('bretter', 40); for (let i = 0; i < n; i++) { const q = gunSpot(i); for (const o of [-.28, .28]) b.box(q.dz ? .1 : .5, .16, q.dz ? .5 : .1, DARK, q.x + (q.dz ? o : 0), 1.05, q.z + (q.dz ? 0 : o)); }
  g.add(mesh(b)); for (const [str, a, e] of RACKS) { const p = gunSpot(a), q = gunSpot(e); g.add(plate(str, (p.x + q.x) / 2 + p.dx * .66, .5, (p.z + q.z) / 2 + p.dz * .66, Math.atan2(p.dx, p.dz), .34)); }
  g.add(sign('ARMORY', 10.4, 25.6, 5, false)); return g;
}
function shrine() {
  const g = new THREE.Group(), { x, z, r } = LOBBY.shrine, b = B('schrein', 'stein', 12);
  // Rundplatte mit leuchtendem Ring
  b.cyl(r, r + .25, .16, 24, SHADE, x, .02, z).cyl(r - .7, r - .7, .17, 24, RUNE, x, .025, z, 0, 0, 0, 1.3).cyl(r - .86, r - .86, .18, 24, STONE, x, .03, z).cyl(1.5, 1.5, .19, 6, RUNE, x, .035, z, 0, 0, 0, 1.3).cyl(1.3, 1.3, .2, 6, SHADE, x, .04, z);
  menhirs().forEach(([a, c, w], i) => { const h = 2.7 + (i % 2) * .7 + (i === 3 ? .8 : 0); b.l('stein', 12).box(1.05, h, .62, i % 2 ? STONE : '#6d687c', a, h / 2 - .1, c, .04, -w, (i - 3) * .02).box(.8, .3, .5, LIGHT, a, h, c, 0, -w, .1); b.l('metall', 14); for (let k = 0; k < 3; k++) b.box(k % 2 ? .16 : .42, .13, .08, RUNE, a - Math.sin(w) * .33, h * .45 + k * .34, c + Math.cos(w) * .33, 0, -w, k === i % 3 ? .7 : 0, 1.7); });
  g.add(mesh(b), sign('ABILITIES', 43.8, 24.6, 6.2, true)); return g;
}
// Altar einer Ability: Sechseck aus Stein, leuchtende Schale, Lichtsäule. Bewusst ganz anders als die Holztheke der Waffen.
export function altar(col) {
  const g = new THREE.Group(), glow = new THREE.Mesh(new THREE.CylinderGeometry(.5, .62, 2.5, 12, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  glow.position.y = 2.35; g.add(mesh(B('altar' + col, 'stein', 12).cyl(1.05, 1.2, .24, 6, SHADE, 0, .16, 0).cyl(.62, .8, .7, 6, STONE, 0, .6, 0).cyl(.95, .72, .22, 6, LIGHT, 0, 1, 0).cyl(.7, .7, .05, 6, col, 0, 1.12, 0, 0, 0, 0, 1.6)), glow); return g;
}
export function campStage(guns) {
  const g = new THREE.Group(), prop = (k, x, z, s = 1, r = 0) => { const m = new THREE.Mesh(propGeo(k).clone(), propMat()); m.position.set(x, -.03, z); m.rotation.y = r; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; g.add(m); };
  g.add(armory(guns), shrine()); for (const [x, z] of LAMPS) prop('lamp', x, z, 1.05); for (const [x, z] of TORCHES) prop('torch', x, z, 1.35);
  CRATES.forEach(([x, z], i) => prop('crate', x, z, 1, i * .4 + .1)); for (const [x, z] of BARRELS) prop('barrel', x, z, 1.05, x);
  // Strohballen hinter der Puppe, Tafeln an Schießstand und Felskante
  const [dx, dz] = LOBBY.dummy, b = B('stroh', 'laub', 14); for (const [x, y, r] of [[-1.5, .5, .1], [.2, .5, -.06], [1.9, .5, .05], [-.7, 1.45, -.1], [1, 1.45, .08]]) b.box(1.6, .95, .9, y > 1 ? '#d9b85a' : '#c9a548', dx - 1.6 + x, y, dz - 3 - x * .1, 0, r, 0); g.add(mesh(b));
  g.add(plate('SHOOTING RANGE', 14.4, 5.8, 8.8, 0, .7), plate('ABILITY TEST', 44, 3.3, 16.22, 0, .55, '#c8f4ff')); return g;
}
