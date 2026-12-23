// Was im Lager mitwächst: Trophäen der besiegten Bosse, das Pult mit dem Trickbuch, der goldene Goblin. Dazu der Thronsaal des Endbosses.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js'; import { Enemy, SKINS, dye } from '../fps/enemy.js'; import { BOSSES, dressBoss } from './bosses.js'; import { BOOK, TROPHY, STATUE, pillars } from './rooms.js';
const mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, B = (s, l = 'stein', d = 12) => new Builder(s, l, d);
const STONE = '#7a7788', SHADE = '#5d586a', LIGHT = '#9a97a8', GOLD = '#ffd352';
export const LOOKS = Object.keys(BOSSES);
// Kleine Figur eines Gegners in einer festen Haltung, high Meter hoch
function figure(root, skin, look, high, y, gold) {
  const box = new THREE.Group(), e = new Enemy(box, 0, 0, 0, 1, skin); if (gold) { e.mat.map = null; e.mat.color.set('#ffb52e'); e.mat.emissive?.set('#5a3400'); } else dye(e.mat, SKINS[skin]); if (look) dressBoss(e, look); e.t = 1.2; e.age = 1; e.pose(.016); e.j.al?.rotation.set(-2.5, 0, -.35); e.j.ar?.rotation.set(-2.5, 0, .35);
  box.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(e.mesh), k = high / Math.max(.5, b.max.y - b.min.y); box.scale.setScalar(k); box.position.y = y - b.min.y * k; root.add(box); return e;
}
// Sockel für jeden Boss. Unbesiegte zeigen nur ein leeres Podest mit Fragezeichen.
export function trophies(done) {
  const g = new THREE.Group(); LOOKS.forEach((look, i) => { const q = TROPHY(i), s = new THREE.Group(), won = done[look], b = B('sockel' + look + !!won).box(1.05, .2, 1.05, SHADE, 0, .1, 0).box(.8, .7, .8, STONE, 0, .5, 0).box(1, .14, 1, LIGHT, 0, .9, 0).l('metall', 14).box(.5, .18, .04, won ? GOLD : '#4c4f58', 0, .55, .41, 0, 0, 0, won ? 1.3 : 1);
    if (!won) b.box(.3, .08, .08, '#6d687c', 0, 1.62, 0).box(.08, .2, .08, '#6d687c', .13, 1.5, 0).box(.2, .08, .08, '#6d687c', .06, 1.4, 0).box(.08, .12, .08, '#6d687c', 0, 1.3, 0).box(.09, .09, .09, '#6d687c', 0, 1.12, 0); s.add(mesh(b)); if (won) figure(s, 'boss-' + look, look, look === 'king' ? 1.7 : 1.35, .97); s.position.set(q.x, 0, q.z); s.rotation.y = q.rot; g.add(s); });
  return g;
}
// Aufgeschlagenes Buch auf einem Pult
export function bookStand() {
  const g = new THREE.Group(), book = new THREE.Group(); g.add(mesh(B('pult', 'bretter', 40).box(1.1, .14, 1.1, '#5c3a20', 0, .07, 0).cyl(.16, .24, .95, 7, '#8a5429', 0, .55, 0).box(1.25, .1, .9, '#b8793f', 0, 1.05, 0, .35, 0, 0).box(1.25, .1, .08, '#5c3a20', 0, .95, .43, .35, 0, 0)));
  book.add(mesh(B('trickbuch', 'haut', 30).box(1.02, .07, .68, '#7a2f8a', 0, 0, 0).box(.47, .1, .6, '#f4ead0', -.245, .05, 0, 0, 0, -.08).box(.47, .1, .6, '#f4ead0', .245, .05, 0, 0, 0, .08).box(.3, .012, .04, '#2a1a20', -.25, .115, -.18, 0, 0, -.08).box(.34, .012, .03, '#8a7a6a', -.25, .115, -.06, 0, 0, -.08).box(.34, .012, .03, '#8a7a6a', -.25, .115, .04, 0, 0, -.08).box(.34, .012, .03, '#8a7a6a', -.25, .115, .14, 0, 0, -.08).cyl(.13, .13, .015, 10, '#d8362c', .25, .112, 0, 0, 0, 0, 1.3).cyl(.07, .07, .02, 10, '#ffffff', .25, .116, 0, 0, 0, 0, 1.3).box(.05, .02, .5, '#ffd23c', .06, .11, .12)));
  book.position.set(0, 1.16, 0); book.rotation.x = .35; g.add(book); g.position.set(BOOK.x, 0, BOOK.z); g.rotation.y = -1; g.userData.book = book; return g;
}
export function goldenGoblin() { const g = new THREE.Group(); g.add(mesh(B('goldsockel').box(2.2, .3, 2.2, SHADE, 0, .15, 0).box(1.7, 1, 1.7, STONE, 0, .8, 0).box(2, .2, 2, LIGHT, 0, 1.36, 0).l('metall', 14).box(1.1, .3, .05, GOLD, 0, .85, .87, 0, 0, 0, 1.4))); figure(g, 'kobold', null, 2.8, 1.46, true); g.position.set(STATUE.x, 0, STATUE.z); g.rotation.y = Math.atan2(28 - STATUE.x, 40 - STATUE.z); return g; }
// Thronsaal: roter Teppich, Säulen mit Bannern und Feuerschalen, dahinter der Thron auf Gold
export function throneRoom(mid) {
  const g = new THREE.Group(), b = B('saal'), z0 = mid - 24.5; b.l('binden', 22).box(6, .05, 46, '#8a1f2a', mid, .035, mid - 1).l('metall', 14).box(.35, .06, 46, GOLD, mid - 2.8, .036, mid - 1).box(.35, .06, 46, GOLD, mid + 2.8, .036, mid - 1);
  for (const [x, z] of pillars(mid)) { const s = Math.sign(mid - x); b.l('stein', 12).box(2.6, .7, 2.6, SHADE, x, .3, z).cyl(.95, 1.1, 8, 9, STONE, x, 4.5, z).box(2.4, .6, 2.4, LIGHT, x, 8.7, z).l('binden', 22).box(.08, 4, 1.3, '#b0242f', x + s * 1.12, 5.6, z).box(.1, .3, 1.5, GOLD, x + s * 1.12, 7.6, z).l('metall', 14).box(.1, .5, .8, GOLD, x + s * 1.18, 5.8, z, 0, 0, 0, 1.3).cyl(.55, .3, .4, 9, '#4c4f58', x + s * 1.9, 1.5, z).cyl(.08, .1, 1.4, 6, '#4c4f58', x + s * 1.9, .7, z).cyl(.02, .42, .9, 7, '#ff8a2e', x + s * 1.9, 2.1, z, 0, 0, 0, 2.2).cyl(.01, .22, .6, 6, '#ffe07a', x + s * 1.9, 2.1, z, 0, 0, 0, 2.6); }
  b.l('stein', 12).box(9, .5, 6, SHADE, mid, .25, z0).box(7, .5, 4.6, STONE, mid, .7, z0 - .4).l('metall', 14).box(3.4, 1, 2.2, '#8a5a1c', mid, 1.4, z0 - .5).box(3.6, 4.6, .6, '#8a5a1c', mid, 3.2, z0 - 1.5).box(2.6, 3.4, .1, '#b0242f', mid, 3.2, z0 - 1.16).box(.6, 1.1, 2.2, GOLD, mid - 1.6, 2.2, z0 - .5).box(.6, 1.1, 2.2, GOLD, mid + 1.6, 2.2, z0 - .5); for (let i = -2; i <= 2; i++) b.cyl(.02, .42, 1.6 - Math.abs(i) * .25, 4, GOLD, mid + i * .75, 6.2 - Math.abs(i) * .12, z0 - 1.5, 0, 0, 0, 1.4);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 4.4 + (i % 5) * .55; b.cyl(.3 + (i % 3) * .1, .5 + (i % 4) * .12, .18 + (i % 3) * .1, 7, i % 4 ? GOLD : '#ffe98a', mid + Math.cos(a) * r, .12, z0 + Math.sin(a) * r * .62, 0, a, 0, 1.3); }
  g.add(mesh(b)); return g;
}
