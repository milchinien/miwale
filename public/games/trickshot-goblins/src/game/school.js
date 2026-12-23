// Die Strecke des Tutorials: Karte, Stationen und Vorführbahnen. Reine Logik ohne Grafik (tests/tutorial.mjs). Ablauf und Aussehen stehen in tutorial.js.
import { FLOOR, WALL, VOID, PATH, ALT, CELL } from '../maps/mapdata.js'; import { slab } from '../maps/gear.js'; import { flatRoom } from './rooms.js'; import { Player } from '../core/player.js';
// Blickrichtungen: yaw 0 schaut nach -z (oben im Plan)
export const NORTH = 0, EAST = -Math.PI / 2, WEST = Math.PI / 2;
// # Fels, . Wasser, P Weg, F Goblins übers Wasser, A Arena. Eine Zelle ist 8 m breit.
// Start unten links, Schießstand übers Wasser, Tor nach rechts, Slide und Slide-Jump, hoch an der Wand entlang, nach links in die Arena.
export const PLAN = [
  '#############',
  '#AAAAA#######',
  '#AAAAA#######',
  '#AAAAA#######',
  '#AAAAA..PPP##',
  '#AAAAA..PPP##',
  '#########P###',
  '#FFF#####.###',
  '#FFF#####.###',
  '#...###.#P###',
  '#PPPPPP.PP###',
  '#PPP###.#####',
  '#PPP#########',
  '#############'];
const N = PLAN.length;
// Palisade mit Spalt zum Durchrutschen (y: Unterkante), Tor hinter dem Schießstand, Baumstamm am Start, Geländer vor dem Wasser
export const BEAM = { x: 44, z: 84, y: 1.15, h: 6 }, GATE = { x: 33.2, z: 84, h: 6 }, LOG = { x: 20, z: 89.6, len: 24, wide: 1.1, h: 1.05 }, RAIL = { x: 20, z: 80.9, len: 24, wide: .3, h: .95 };
// Die Mauern über dem Wasser. Sie beginnen 6 m vor dem Ufer: So gelingt der Wall-Run auch, wenn man schräg oder zu früh kommt.
export const RUNWAY = { x: 78, z: 66.2, len: 19.6 }, KICKWAY = { x: 58.2, z: 46.4, len: 24.6 };
export const ARENA = { x: 28, z: 28 }, PORTAL = { x: 28, z: 13 };
// Hier geht es nach einem Sturz oder beim Überspringen weiter
export const AT = {
  move: { x: 20, z: 101, yaw: NORTH }, range: { x: 20, z: 85, yaw: NORTH }, slide: { x: 35.4, z: 84, yaw: EAST }, slidejump: { x: 46.5, z: 84, yaw: EAST },
  wallrun: { x: 76, z: 85.5, yaw: NORTH }, walljump: { x: 84, z: 44.4, yaw: WEST }, arena: { x: 43, z: 40, yaw: Math.atan2(15, 12) },
};
// Wo die Goblins stehen
export const FOES = { shoot: [[15, 66], [25, 64.5]], head: [[20, 65.5], [13.5, 63.5], [26.5, 66]], noscope: [[30, 29], [21, 33], [35, 23]], combo: [[17, 25], [39, 25]] };
// Beide Bahnen für die Combo: Anlauf von einem Ende, der Goblin steht neben dem anderen. So verdeckt ihn die Leuchtspur nie.
export const LANES = [{ x: 42, z: 31, yaw: WEST }, { x: 14, z: 31, yaw: EAST }];
export function schoolRoom(seed) {
  const map = flatRoom(seed, N, 1), S = map.solids, V = (x, z) => z * (N + 1) + x;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c = PLAN[z][x] || '#', rock = c === '#'; map.set(x, z, rock ? WALL : c === '.' ? VOID : FLOOR, rock ? 2 : 0, c === 'P' || (c === 'A' && z === 3) ? PATH : c === 'A' ? ALT : 0); }
  // Ufer verschieben: 6,6 m schafft nur der Slide-Jump, 12 m die Mauer, 17 m nur die Mauer mit Absprung
  const moveX = (x, z0, z1, d) => { for (let z = z0; z <= z1; z++) map.vx[V(x, z)] += d; }, moveZ = (z, x0, x1, d) => { for (let x = x0; x <= x1; x++) map.vz[V(x, z)] += d; };
  moveX(7, 9, 12, .7); moveX(8, 9, 12, -.7); moveZ(9, 9, 10, -2); moveZ(7, 9, 10, 2); moveX(6, 4, 6, -.5); moveX(8, 4, 6, .5); map.heights();
  // bare: Kollision ohne Modell, das zeichnet tutorial.js. side: Seite mit den Pfeilen
  map.gear.slabs = [slab(LOG.x, LOG.z, 0, LOG.len, LOG.wide, LOG.h, { y: 0, bare: true }), slab(RAIL.x, RAIL.z, 0, RAIL.len, RAIL.wide, RAIL.h, { y: 0, bare: true }), slab(RUNWAY.x, RUNWAY.z, Math.PI / 2, RUNWAY.len, 1.3, 7.5, { y: 0, deep: 9, side: 1 }), slab(KICKWAY.x, KICKWAY.z, 0, KICKWAY.len, 1.3, 8, { y: 0, deep: 9, side: -1 })];
  const fence = (q, y) => Array.from({ length: 9 }, (_, k) => ({ x: q.x, y, z: q.z + k - 4, r: .55, h: q.h })); map.gate = fence(GATE, 0); S.push(...fence(BEAM, BEAM.y), ...map.gate);
  // Der ganze Boden bleibt frei von Deko mit Kollision
  map.used = []; for (let i = 0; i < N * N; i++) { map.dist[i] = map.walk(i) ? 0 : -1; if (map.walk(i)) { const c = map.center(i); map.used.push({ x: c.x, z: c.z, r: CELL * .75 }); } } map.spawn = map.i(2, 12); map.portal = map.i(3, 1); return map;
}
// ---------- Vorführung ----------
// Eine Figur läuft die Übung mit der echten Steuerung vor. Daraus entstehen die Leuchtspur, die Tastenschilder und der Geist.
// d: Strecke entlang der Blickrichtung. hold: gehaltene Taste, hit: kurz gedrückte, turn: Lenken, end: so weit läuft sie.
const SLIDE = 'ShiftLeft', JUMP = 'Space', once = (s, k, c) => c && !s[k] && (s[k] = true) && JUMP;
export const DEMOS = {
  jump: { from: { x: 20, z: 96.5, yaw: NORTH }, end: 11, hit: (d, p, s) => once(s, 'a', d > 4.3) },
  slide: { from: { ...AT.slide }, end: 14, hold: d => d > 5 && d < 12 && SLIDE },
  slidejump: { from: { ...AT.slidejump }, end: 20, hold: d => d > 7 && d < 10 && SLIDE, hit: (d, p, s) => once(s, 'a', d > 9.7) },
  wallrun: { from: { ...AT.wallrun }, end: 31, turn: (d, p) => p.wall || p.pos.x > 76.5 ? 0 : d > 7 ? -.12 : 0, hit: (d, p, s) => once(s, 'a', d > 14.6) },
  walljump: { from: { ...AT.walljump }, end: 40.5, turn: (d, p) => p.wall || p.kicked || p.pos.z > 44.9 ? 0 : d > 7 ? .14 : 0, hit: (d, p, s) => once(s, 'a', d > 18.6) || once(s, 'b', p.wall?.t > .6) },
  combo: { from: { ...LANES[0] }, end: 15.5, hold: d => d > 5 && d < 9 && SLIDE, hit: (d, p, s) => once(s, 'a', d > 8.6), shot: (d, p) => !p.ground && p.vel.y < 4 },
};
const STEP = 1 / 60;
// Liefert { path: Zustand je Bild (passt zu hero.js), marks: Tasten mit Ort, ok }
export function rehearse(world, id, from = DEMOS[id].from) {
  const q = DEMOS[id], p = new Player(world), path = [], marks = [], s = {}, fx = -Math.sin(from.yaw), fz = -Math.cos(from.yaw), inp = { locked: true, k: new Set(), pressed: new Set(), dx: 0, dy: 0, sens: 0, hit(c) { return this.pressed.has(c); } }; p.spawn(from.x, 0, from.z, from.yaw);
  let held = null, shot = false, fell = false, d = 0; const mark = (code, hold) => marks.push({ ...p.pos, code, hold, d, i: path.length });
  for (let i = 0; i < 480 && d < q.end; i++) {
    d = (p.pos.x - from.x) * fx + (p.pos.z - from.z) * fz; p.yaw = from.yaw + (q.turn?.(d, p) || 0); inp.pressed.clear(); inp.k = new Set(['KeyW']);
    const h = q.hold?.(d) || null, hit = q.hit?.(d, p, s) || null; if (h) inp.k.add(h); if (h && h !== held) mark(h, true); held = h; if (hit) { inp.pressed.add(hit); mark(hit, false); } if (!shot && q.shot?.(d, p)) { shot = true; mark('Fire', false); }
    p.update(STEP, inp); if (p.ev.includes('fall')) fell = true;
    path.push({ ...p.pos, vx: p.vel.x, vy: p.vel.y, vz: p.vel.z, yaw: p.yaw, pitch: 0, ads: 0, bob: p.bob, ground: p.ground, slide: !!p.slide, wall: !!p.wall, nx: p.wall?.n.x || 0, nz: p.wall?.n.z || 0, kicked: p.kicked, launched: p.launched, ev: [...p.ev] });
  }
  return { path, marks, ok: !fell && d >= q.end, d };
}
