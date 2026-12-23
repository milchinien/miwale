// Der Trainingsraum hinter dem Lager: ein Tor, dahinter im Bogen eine Tafel mit großem Knopf je Lektion, von links nach rechts immer schwerer. Maße in rooms.js, Inhalte in lessons.js.
import * as THREE from 'three'; import { Builder, propMat, propGeo } from '../core/assets.js'; import { lettering, plate } from './camp.js'; import { HALL, stationSpot } from './rooms.js'; import { LEVELS } from './lessons.js';
const mesh = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, B = (s, l = 'bretter', d = 40) => new Builder(s, l, d);
const WOOD = '#8a5429', DARK = '#5c3a20', PALE = '#b8793f', STONE = '#7a7788', SHADE = '#5d586a', LIGHT = '#9a97a8', OFF = '#3a3444', GOLD = '#ffd23c';
// Tor zwischen den Felsen, Schrift zum Lager. Drinnen steht auf der Rückseite, wohin es zurückgeht.
function gate() {
  const g = new THREE.Group(), { x, gate: z, half } = HALL, b = B('trainingstor'), w = half * 2; for (const s of [-1, 1]) b.l('stein', 12).box(1.1, 1, 1.1, SHADE, x + s * half, .4, z).l('bretter', 40).box(.55, 5.6, .55, DARK, x + s * half, 3.2, z).box(.2, 1.9, .2, DARK, x + s * (half - .75), 4.7, z, 0, 0, s * .72);
  b.box(w + 1.6, .4, .6, DARK, x, 5.8, z).box(6.6, 1.7, .26, WOOD, x, 6.9, z).box(6.9, .16, .38, PALE, x, 7.78, z).box(6.9, .16, .38, PALE, x, 6.04, z);
  // Bohlenweg vom Lager bis unter den Rand des Steinplatzes
  for (let i = 0; i < 13; i++) b.box(3.4 + b.r.range(-.2, .2), .08, .62, i % 2 ? '#79502e' : '#8a5e38', x + b.r.range(-.08, .08), .03, z - 3 + i * .68, 0, b.r.range(-.04, .04), 0); g.add(mesh(b));
  const t = lettering('TRAINING', .92, '#ffffff', GOLD), q = lettering('CAMP', .92, '#ffffff', '#4dffb0'); t.position.set(x, 6.92, z - .16); t.rotation.y = Math.PI; q.position.set(x, 6.92, z + .16); g.add(t, q); return g;
}
// list: { id, name: [Zeile 1, Zeile 2], lv }. done(id): gelernt? Liefert { root, stalls, step(dt, near) }
export function trainingHall(list, done) {
  const root = new THREE.Group(), n = list.length, b = B('tafeln'), stalls = []; root.add(gate());
  // Runder Boden in der Mitte
  b.l('stein', 12).cyl(5.4, 5.6, .16, 28, SHADE, HALL.x, .02, HALL.z + 2.4).cyl(4.9, 4.9, .16, 28, STONE, HALL.x, .04, HALL.z + 2.4).cyl(1.7, 1.7, .16, 6, GOLD, HALL.x, .06, HALL.z + 2.4, 0, 0, 0, 1.3).cyl(1.45, 1.45, .16, 6, SHADE, HALL.x, .08, HALL.z + 2.4);
  list.forEach((L, i) => {
    const p = stationSpot(i, n), { col } = LEVELS[L.lv], c = Math.cos(p.rot), s = Math.sin(p.rot), at = (a, y, d) => [p.x + a * c + d * s, y, p.z - a * s + d * c], box = (w, h, d, k, a, y, q, rz = 0, glow) => b.box(w, h, d, k, ...at(a, y, q), 0, p.rot, rz, glow);
    // Tafel auf zwei Pfosten, unten die Stufen der Schwierigkeit
    b.l('bretter', 40); for (const k of [-1, 1]) box(.2, 3.5, .2, DARK, k * 1.42, 1.7, -1.3); box(2.9, 2.05, .16, WOOD, 0, 2.55, -1.26); box(3.1, .16, .3, PALE, 0, 3.62, -1.24); box(3.1, .16, .3, PALE, 0, 1.5, -1.24); box(2.66, .5, .05, DARK, 0, 1.88, -1.17);
    b.l('metall', 14); for (let k = 0; k < LEVELS.length; k++) box(.4, .22, .06, k <= L.lv ? col : OFF, (k - 1.5) * .54, 1.88, -1.13, 0, k <= L.lv ? 1.7 : 1);
    // Sockel mit Ring, der Knopf selbst bewegt sich
    b.l('stein', 12).cyl(.62, .78, .25, 9, SHADE, p.x, .1, p.z).cyl(.44, .56, .62, 9, STONE, p.x, .5, p.z).cyl(.66, .5, .16, 9, LIGHT, p.x, .86, p.z).l('metall', 14).cyl(.52, .56, .1, 14, '#4c4f58', p.x, .97, p.z);
    // Farbige Spur vor dem Knopf
    b.cyl(.95, .95, .05, 18, col, ...at(0, .03, 1.5), 0, 0, 0, 1.4).cyl(.82, .82, .06, 18, SHADE, ...at(0, .032, 1.5));
    L.name.forEach((str, k) => { const t = lettering(str, L.name.length > 1 ? .37 : .44, '#ffffff', col), w = t.geometry.parameters.width; t.scale.setScalar(Math.min(1, 2.55 / w)); t.position.set(...at(0, L.name.length > 1 ? 3.13 - k * .52 : 2.86, -1.16)); t.rotation.y = p.rot; root.add(t); });
    // Goldener Haken für Gelerntes
    if (done(L.id)) { b.l('metall', 14).cyl(.4, .4, .12, 12, GOLD, ...at(1.36, 3.66, -1.12), Math.PI / 2, 0, -p.rot); box(.12, .3, .08, '#2f8f3a', 1.27, 3.61, -1.02, .75, 1.5); box(.12, .52, .08, '#2f8f3a', 1.42, 3.68, -1.02, -.65, 1.5); }
    const cap = mesh(B('knopf' + col, 'metall', 14).cyl(.42, .46, .24, 16, col, 0, 0, 0, 0, 0, 0, 1.35).cyl(.3, .3, .05, 16, '#ffffff', 0, .11, 0, 0, 0, 0, 1.25).cyl(.24, .24, .06, 16, col, 0, .115, 0, 0, 0, 0, 1.5)); cap.position.set(p.x, 1.08, p.z); root.add(cap);
    stalls.push({ kind: 'lesson', id: L.id, L, x: p.x, y: 0, z: p.z, born: 1, cap, down: 0 });
  });
  // Schild über jeder Stufe
  LEVELS.forEach(({ name, col }, lv) => { const own = list.map((L, i) => [L, i]).filter(([L]) => L.lv === lv).map(q => q[1]); if (!own.length) return; const p = stationSpot((own[0] + own[own.length - 1]) / 2, n), t = plate(name, p.x - Math.sin(p.rot) * 1.3, 4.55, p.z - Math.cos(p.rot) * 1.3, p.rot, .5, col); root.add(t); });
  root.add(mesh(b)); for (const [x, z] of HALL.torches) { const m = new THREE.Mesh(propGeo('torch').clone(), propMat()); m.position.set(x, -.03, z); m.scale.setScalar(1.35); m.castShadow = true; root.add(m); }
  return { root, stalls, step(dt, near, t) { for (const s of stalls) { s.down = Math.max(0, s.down - dt * 1.6); const q = s.down > 0 ? Math.sin(Math.min(1, s.down * 1.4) * Math.PI / 2) : 0; s.cap.position.y = 1.08 - q * .14 + (near === s && !q ? Math.sin(t * 5) * .025 : 0); s.cap.scale.setScalar(near === s ? 1.08 : 1); } } };
}
