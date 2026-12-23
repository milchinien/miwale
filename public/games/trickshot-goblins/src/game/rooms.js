// Feste Räume ohne Generator: der Shop und die Boss-Arena. Ein ebener Platz mit Felsrand.
import { MapData, FLOOR, WALL, ALT, PATH } from '../maps/mapdata.js'; import { Rng } from '../core/rng.js'; import { arenaStunts } from '../maps/stunts.js';
export function flatRoom(seed, n, clear) {
  const map = new MapData(n, 5.5), N = n * n, mid = n * 4;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const rim = !x || !z || x === n - 1 || z === n - 1; map.set(x, z, rim ? WALL : FLOOR, rim ? 2 : 0, x === n >> 1 ? PATH : (x + z) % 3 ? 0 : ALT); }
  map.heights(); const i = map.i(n >> 1, n >> 1);
  // used: In diesem Kreis steht keine Deko mit Kollision
  Object.assign(map, { style: 'gebaut', road: false, route: [], extra: [], totems: [], boosts: [], chests: [], spots: [], gear: { slabs: [], pads: [], chests: [] }, used: [{ x: mid, z: mid, r: clear }], solids: [], rng: new Rng(seed), dist: new Int32Array(N).fill(-1), spawn: i, portal: i, mid });
  for (let k = 0; k < N; k++) if (map.walk(k)) map.dist[k] = 0;
  return map;
}
export const SHOP = { n: 7, spawn: 40, stone: 31, portal: 14, dummy: [17, 29], gap: 2.9 };
// Shop: Steintisch in der Mitte mit den Angeboten, daneben die Puppe, dahinter das Portal zum Boss
export function shopRoom(seed) {
  const map = flatRoom(seed, SHOP.n, 19), c = map.mid;
  for (let k = -9; k <= 9; k++) map.solids.push({ x: c + k * .7, y: 0, z: SHOP.stone, r: .7, h: 1.25 });
  return map;
}
export const arenaRoom = (seed, biome) => { const map = flatRoom(seed, 9, 30); if (biome) arenaStunts(map, biome); if (biome === 'king') { for (const [x, z] of pillars(map.mid)) map.solids.push({ x, y: 0, z, r: 1.2, h: 9 }); map.solids.push({ x: map.mid, y: 0, z: map.mid - 24.5, r: 3, h: 4 }); } return map; };
// Thronsaal: zwei Reihen Säulen links und rechts des Teppichs, außerhalb der Kampffläche
export const pillars = mid => [-1, 1].flatMap(s => [-20, -7, 7, 20].map(z => [mid + s * 24, mid + z]));
// Lager als Hauptmenü: Der Weg vom Start zum Portal ist frei. Links die Waffenkammer mit Schießstand, rechts der Schrein der Abilities mit Felskante.
// Auf jeder Seite gilt: erst nehmen, dann ein paar Schritte weiter ausprobieren.
export const LOBBY = { n: 7, spawn: 43, portal: 12, lane: 4, dummy: [13, 13], north: { z: 25.4, x: 22, step: 2.3, n: 5 }, west: { x: 10.3, z: 28.4, step: 2.25 }, shrine: { x: 40, z: 32, r: 6.6, altar: 3.7 } };
// Theke über Eck: erst die Nordseite vom Weg aus nach innen, dann die Westseite. rot: Lauf zeigt für den Betrachter nach links
export const gunSpot = i => { const { north: N, west: W } = LOBBY; return i < N.n ? { x: N.x - i * N.step, z: N.z, rot: Math.PI / 2, dx: 0, dz: 1 } : { x: W.x, z: W.z + (i - N.n) * W.step, rot: Math.PI, dx: 1, dz: 0 }; };
// Altäre im Bogen auf der vom Start abgewandten Seite des Schreins
export const abilitySpot = (i, n) => { const { x, z, altar } = LOBBY.shrine, a = Math.PI / 4 + (i - (n - 1) / 2) * Math.min(.95, 3.2 / n); return { x: x + Math.sin(a) * altar, z: z - Math.cos(a) * altar, rot: Math.PI / 4 - Math.PI / 2, dx: -Math.sin(a), dz: Math.cos(a) }; };
// Trickbuch rechts vom Start, Trophäen der Bosse links und rechts vor dem Portal, dazu was die Herausforderungen ins Lager bringen
export const BOOK = { x: 36.6, z: 41.4 }, TROPHY = i => ({ x: i % 2 ? 35.6 : 20.4, z: 21.4 - (i >> 1) * 2.1, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2 }), STATUE = { x: 37, z: 10.6 };
// Zweites Portal, nur da, wenn ein Run gespeichert ist: links neben dem Startportal, zum Weg gedreht
export const SAVED = { x: 21.4, z: 11.2, rot: .5 };
// Flammenschrein: am Weg zum Portal, aber neben der freien Gasse
export const FLAME = { x: 34.1, z: 25.6, r: 1.1 };
export const CAMP = { shroom: [{ kind: 'shroom', x: 41.5, y: 0, z: 44.6, r: 1.55 }, { kind: 'shroom', x: 45.6, y: 0, z: 41, r: 1.35 }], skeet: [{ kind: 'skeet', x: 11, y: 0, z: 18, r: .7, rot: .9 }],
  rail: [{ kind: 'rail', x: 47.2, y: 1.6, z: 31, len: 27, pts: Array.from({ length: 28 }, (_, i) => ({ x: 47.2, y: .7 + 1.3 * Math.sin(i / 27 * Math.PI) ** 2, z: 44.5 - i })) }] };
// Trainingsraum hinter dem Start: Tor in der Südwand, dahinter ein Saal mit einer Tafel je Lektion (gym.js). at: hier kommt man nach einer Lektion an.
export const HALL = { x: 28, z: 57, gate: 48.6, half: 3.5, n: 10, rx: 15.2, rz: 12.2, at: { x: 28, z: 56.5, yaw: Math.PI }, torches: [[10, 58.4], [46, 58.4], [22.6, 57.4], [33.4, 57.4]] };
// Von links (leicht) nach rechts (schwer), wenn man hereinkommt. rot: Vorderseite zur Raummitte
export const stationSpot = (i, n) => { const a = 1.43 - i * 2.86 / (n - 1), x = HALL.x + Math.sin(a) * HALL.rx, z = HALL.z + Math.cos(a) * HALL.rz; return { x, z, rot: Math.atan2(HALL.x - x, HALL.z - .5 - z) }; };
export const LAMPS = [[24.1, 41.5], [31.9, 41.5], [24.1, 21.5], [31.9, 21.5]], TORCHES = [[24.4, 12], [31.6, 12]], CRATES = [[9.8, 42.6], [11.4, 43]], BARRELS = [[10.2, 44.6], [10.4, 10.6], [15.6, 9.6]];
export function lobbyRoom(seed, guns, abilities, camp = [], trophies = 0, lessons = 0) {
  // Die Karte ist größer als das Lager selbst, damit der Trainingsraum dahinter passt. mid bleibt die Mitte des Lagers.
  const map = flatRoom(seed, HALL.n, 24), n = LOBBY.n; map.mid = n * 4; map.used = [{ x: map.mid, z: map.mid, r: 24 }, { x: HALL.x, z: HALL.gate, r: 7 }]; for (let x = 12; x <= 44; x += 8) map.used.push({ x, z: 60, r: 6 }, { x, z: 68, r: 6 });
  for (let z = 0; z < HALL.n; z++) for (let x = 0; x < HALL.n; x++) { const hall = z > 6 && z < 9 && x > 0 && x < 6, door = z === 6 && x === 3, open = hall || door || (x && z && x < n - 1 && z < n - 1); map.set(x, z, open ? FLOOR : WALL, open ? 0 : 2, x === 3 && z < 7 ? PATH : hall ? (x + z) % 2 || (x === 3 && z === 7) ? PATH : ALT : (x + z) % 3 ? 0 : ALT); }
  map.heights(); map.dist.fill(-1); for (let i = 0; i < HALL.n ** 2; i++) if (map.walk(i)) map.dist[i] = 0;
  const S = map.solids, { north: N, west: W, shrine } = LOBBY, put = (x, z, r, h) => S.push({ x, y: 0, z, r, h });
  // Felskante zum Üben von Hook und Leap
  map.set(5, 1, FLOOR, 1, ALT); for (const x of [1, 2, 4, 5]) for (const z of [3, 4]) map.set(x, z, FLOOR, 0, PATH); map.heights();
  for (let x = N.x - (N.n - 1) * N.step - 1; x <= N.x + 1.1; x += .7) put(x, N.z, .7, 1.05);
  for (let z = N.z; z <= W.z + (guns - N.n - 1) * W.step + 1.1; z += .7) put(W.x, z, .75, 1.05);
  for (let i = 0; i < abilities; i++) { const q = abilitySpot(i, abilities); put(q.x, q.z, .85, 1.1); }
  for (const [x, z] of menhirs()) put(x, z, .6, 3);
  for (const [x, z] of LAMPS) put(x, z, .28, 3.6); for (const [x, z] of TORCHES) put(x, z, .25, 2); for (const [x, z] of CRATES) put(x, z, .7, 1.2); for (const [x, z] of BARRELS) put(x, z, .5, 1.3);
  for (const k of [-1, 1]) put(HALL.x + k * HALL.half, HALL.gate, .6, 6); for (const [x, z] of HALL.torches) put(x, z, .25, 2);
  for (let i = 0; i < lessons; i++) { const q = stationSpot(i, lessons); put(q.x, q.z, .6, 1.2); for (const k of [-1.1, 0, 1.1]) put(q.x - Math.sin(q.rot) * 1.3 + Math.cos(q.rot) * k, q.z - Math.cos(q.rot) * 1.3 - Math.sin(q.rot) * k, .45, 3.6); }
  put(BOOK.x, BOOK.z, .7, 1.3); put(FLAME.x, FLAME.z, FLAME.r, 1.5); for (let i = 0; i < trophies; i++) { const q = TROPHY(i); put(q.x, q.z, .6, 2.2); } if (camp.includes('statue')) put(STATUE.x, STATUE.z, 1.2, 4);
  map.stunts = camp.flatMap(k => CAMP[k] || []).map(o => ({ ...o })); for (const o of map.stunts) if (o.kind === 'skeet') put(o.x, o.z, .75, 1.4);
  return map;
}
// Stehende Steine hinter den Altären: [x, z, Winkel]
export const menhirs = () => Array.from({ length: 7 }, (_, i) => { const a = Math.PI / 4 + (i - 3) * .5; return [LOBBY.shrine.x + Math.sin(a) * 6.1, LOBBY.shrine.z - Math.cos(a) * 6.1, a]; });
