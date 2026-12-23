// Die Trainingslektionen: Karten, Schritte und Vorführbahnen. Reine Logik ohne Grafik (tests/lessons.mjs). Ablauf und Anzeige stehen in training.js, der Raum mit den Knöpfen in gym.js.
import { MapData, FLOOR, WALL, VOID, PATH, ALT } from '../maps/mapdata.js'; import { slab, pad } from '../maps/gear.js'; import { Stunts } from '../maps/stunts.js'; import { Rng, Noise } from '../core/rng.js'; import { Player } from '../core/player.js'; import { Tricks, TRICKS } from '../fps/tricks.js';
export const LEVELS = [{ name: 'EASY', col: '#5dde5a' }, { name: 'MEDIUM', col: '#ffd23c' }, { name: 'HARD', col: '#ff8a3c' }, { name: 'INSANE', col: '#ff3a6a' }];
const N = 0, W = Math.PI / 2, S = Math.PI, E = -Math.PI / 2;
// ---------- Was ein Schritt verlangt ----------
// miss: Rat, wenn dieser Teil beim Treffer gefehlt hat. n: Name, falls es kein Trick aus tricks.js ist.
export const PARTS = {
  head: { n: 'HEADSHOT', miss: 'AIM FOR THE HEAD' }, load: { n: 'SPIN RELOAD', miss: 'SPIN THE RELOAD FIRST, THEN SHOOT AT ONCE' },
  slidejump: { miss: 'JUMP WHILE YOU ARE STILL SLIDING' }, speed: { miss: 'JUMP SOONER, THE SLIDE LOSES SPEED QUICKLY' }, cool: { miss: 'TURN YOUR BACK ON THE KILL FIRST' }, spin: { miss: 'TURN FASTER, HALF A TURN IN HALF A SECOND' },
  dive: { miss: 'WAIT LONGER, SHOOT JUST BEFORE YOU LAND' }, bounce: { miss: 'COME FROM A MUSHROOM' }, wallrun: { miss: 'SHOOT WHILE YOU ARE ON THE WALL' }, wallkick: { miss: 'JUMP OFF THE WALL FIRST, THEN SHOOT' },
  last: { miss: 'ONLY THE LAST BULLET COUNTS' }, full: { miss: 'SPIN ALL THE WAY AROUND BEFORE YOU SHOOT' }, gong: { miss: 'SHOOT THE BELL FIRST' }, clay: { miss: 'HIT THEM WHILE THEY ARE IN THE AIR' }, air: { miss: 'JUMP TOO, THEN SHOOT' },
  grind: { miss: 'STAY ON THE RAIL OR SHOOT RIGHT AFTER IT' }, dance: { miss: 'THREE WALL JUMPS FIRST, WITHOUT LANDING' }, seven: { miss: 'TWO FULL SPINS BEFORE YOU LAND' },
};
export const partName = q => { const id = q.split('|')[0]; return PARTS[id]?.n || TRICKS[id].n; };
export const partMiss = q => PARTS[q.split('|')[0]].miss;
// Welche der verlangten Teile stecken in diesem Treffer? 'a|b' heißt: einer von beiden genügt.
export const match = (need, ids) => need.map(q => q.split('|').some(id => ids.includes(id)));
// Bewegungen, die ohne Treffer zählen. Gezählt wird, sobald die Bedingung neu wahr wird.
export const ACTS = {
  slidejump: s => s.TR.sj && !s.pl.ground, cool: s => s.P.cool > 4.5, dive: s => s.TR.drop >= 2.5, wallrun: s => !!s.pl.wall && s.pl.wall.t > .25, wallkick: s => s.pl.kicks > 0 && !s.pl.ground && !s.pl.wall, kicks3: s => s.pl.kicks >= 3 && !s.pl.ground,
  load: s => s.loaded > 0, bell: s => s.stunts.of('bell').some(b => b.hit > .5), grind: s => s.pl.rail?.t > .6, spin1: s => !s.pl.ground && Math.abs(s.pl.yaw - s.TR.yaw0) > 5.9, spin2: s => !s.pl.ground && Math.abs(s.pl.yaw - s.TR.yaw0) > 12.2,
};
// ---------- Karten ----------
// # Fels, . Wasser oder Abgrund, F Boden, A zweiter Boden, P Weg. Eine Zelle ist 8 m breit, Zeile 0 liegt im Norden.
export function lessonRoom(seed, id) {
  const L = LESSONS.find(q => q.id === id), rows = L.plan, n = Math.max(rows.length, rows[0].length), map = new MapData(n, 5.5), rng = new Rng(seed + id), c = n * n;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const k = rows[z]?.[x] || rows[0][0], rock = k === '#'; map.set(x, z, rock ? WALL : k === '.' ? VOID : FLOOR, rock ? 2 : 0, k === 'P' ? PATH : k === 'A' ? ALT : 0); }
  map.heights(new Noise(rng.fork('fels')), 0, 4); const first = map.i(Math.floor(L.start[0] / 8), Math.floor(L.start[1] / 8));
  Object.assign(map, { style: 'gebaut', road: false, route: [], extra: [], totems: [], boosts: [], chests: [], spots: [], stunts: [], solids: [], used: [], gear: { slabs: [], pads: [], chests: [] }, rng, dist: new Int32Array(c).fill(-1), spawn: first, portal: first, mid: n * 4 });
  for (let i = 0; i < c; i++) if (map.walk(i)) { map.dist[i] = 0; const p = map.center(i); map.used.push({ x: p.x, z: p.z, r: 6 }); }
  L.build?.(map); return map;
}
// Ufer verschieben: Zeile z der Eckpunkte um d Meter
const shore = (map, z, d) => { for (let x = 1; x < map.n; x++) map.vz[z * (map.n + 1) + x] += d; };
const shroom = (x, z, r = 1.9) => ({ kind: 'shroom', x, y: 0, z, r });
const rail = (x, z0, z1, top = 1.4) => { const n = Math.abs(z1 - z0), dir = Math.sign(z1 - z0), pts = Array.from({ length: n + 1 }, (_, i) => ({ x, y: .7 + top * Math.min(1, Math.min(i, n - i) / 5), z: z0 + dir * i })); let len = 0; for (let i = 1; i <= n; i++) len += Math.hypot(1, pts[i].y - pts[i - 1].y); const m = pts[n >> 1]; return { kind: 'rail', x: m.x, y: m.y, z: m.z, pts, len }; };
const bell = (map, x, z) => { map.stunts.push({ kind: 'bell', x, y: 0, z, r: .85, rot: .4 }); map.solids.push({ x, y: 0, z, r: .7, h: 3.4 }); };
// ---------- Die Lektionen, leicht nach schwer ----------
// learn: was man lernt, parts: Zutaten für die Karte am Knopf, tip: so hilft es im Run.
// start: [x, z, Blick], dummies: Puppen, foes: Plätze der Goblins, door: Portale am Ende [x, z], mock: Ziele, die nur zur Vorführung da sind.
// steps: act = Bewegung aus ACTS, need = Tricks in einem Treffer, chain = Länge der Trick-Kette. n: so oft. live: Goblins gleichzeitig, calm: sie wehren sich nicht. gun: 1 = letzte Kugel
export const LESSONS = [
  { id: 'slidejump', name: ['SLIDE', 'JUMP'], lv: 0, biome: 'wald', learn: 'Fly farther and hit harder out of a slide', parts: ['SLIDE', 'JUMP', 'SHOOT'], tip: 'Start every fight with it. The first hit on a goblin adds OPENER, so one shot is worth four tricks.',
    plan: ['#####', '#FFF#', '#AAA#', '#AAA#', '#...#', '#PPP#', '#FPF#', '#FPF#', '#####'], start: [22, 60, N], dummies: [[14, 24], [21, 20], [28, 24]], foes: [[13, 14], [27, 14], [12, 60], [28, 46], [20, 26]], door: [[15, 13], [25, 13]],
    build(map) { shore(map, 4, .7); shore(map, 5, -.7); },
    steps: [
      { text: 'Run, hold {slide} to slide, then press {jump}', act: 'slidejump', n: 2 }, { text: 'Slide jump over the water and shoot a dummy in the air', need: ['slidejump'], n: 3 },
      { text: 'Tap {slide} and {jump} right after each other to keep full speed', need: ['slidejump', 'speed'], n: 1 }, { text: 'Now for real: get goblins out of a slide jump', need: ['slidejump'], n: 3, live: 2 }],
    demo: { from: [15, 59, N], run(c) { const { z } = c.p.pos; c.hold('forward'); c.face(14, 24, 2); if (z < 41.9 && !c.s.jump) c.hold('slide'); if (c.once('jump', z < 40.6)) c.tap('jump'); if (c.once('fire', z < 37)) c.fire(14, 24); return z < 27; } } },
  { id: 'cool', name: ['COOL', 'GUY'], lv: 0, biome: 'wueste', learn: 'Cool guys never look back. It charges your next shot', parts: ['KILL', 'LOOK AWAY', 'SHOOT'], tip: 'When goblins stand on both sides, get one, flip around and get the next. Every look away also pays gold.',
    plan: ['######', '#FFFF#', '#FAAF#', '#FAAF#', '#FFFF#', '######'], start: [25, 36, N], dummies: [], foes: [[26, 13], [37, 18], [37, 34], [12, 36]], door: [[20, 11], [30, 11]], mock: [[17, 12], [17, 30]],
    steps: [
      { text: 'Take out the goblin, then quickly turn your back on him', act: 'cool', n: 2, live: 1, calm: true }, { text: 'Looking away charged your gun. Hit the next goblin with it', need: ['cool'], n: 2, live: 2, calm: true },
      { text: 'One motion: get one, flip around, shoot the next at once', need: ['cool', 'spin|full|seven'], n: 2, live: 2, calm: true }, { text: 'Now they fight back. Keep the charge going', need: ['cool'], n: 3, live: 3 }],
    demo: { from: [17, 21, N], run(c) { if (c.once('a', c.t > .5)) c.fire(17, 12); if (c.t > .75 && c.p.yaw < S - .01) { c.note('LOOK AWAY'); c.spin(8, S); } if (c.once('b', c.p.yaw >= S - .02)) c.fire(17, 30, { cool: true }); return c.t > 2.2; } } },
  { id: 'dive', name: ['DIVE', 'BOMB'], lv: 1, biome: 'nacht', learn: 'Drop out of the sky and shoot before you land', parts: ['BOUNCE', 'BOUNCE', 'FALL', 'SHOOT'], tip: 'Cliffs, towers and jump pads work too. Anything higher than a small house turns into a dive bomb.',
    plan: ['#####', '#FFF#', '#FFF#', '#AAA#', '#FAF#', '#FPF#', '#FPF#', '#FPF#', '#FPF#', '#####'], start: [20, 68, N], dummies: [[13, 23], [20, 18], [27, 23], [12, 34]], foes: [[13, 14], [27, 14], [12, 40], [28, 40], [20, 26]], door: [[15, 13], [25, 13]],
    build(map) { map.stunts.push(shroom(20, 58), shroom(20, 51.4), shroom(20, 40.6, 2.1)); },
    steps: [
      { text: 'Hop from mushroom to mushroom. Every bounce throws you higher', act: 'dive', n: 2 }, { text: 'Now shoot a dummy on the way down, just before you land', need: ['dive'], n: 2 },
      { text: 'From up there every head is easy to see. Hit one', need: ['dive', 'bounce', 'head'], n: 1 }, { text: 'Now for real: rain down on the goblins', need: ['dive'], n: 3, live: 2 }],
    demo: { from: [20, 67, N], run(c) { const { y, z } = c.p.pos; c.hold('forward'); if (c.p.stunt) c.note('BOUNCE'); if (z < 38 && c.T.drop > 1) c.note('FALL'); c.look(20, 18, 1.2, 3); if (c.once('fire', z < 36 && c.T.drop > 2.7)) c.fire(20, 18); return z < 24 || c.t > 7; } } },
  { id: 'wallkick', name: ['WALL', 'KICK'], lv: 1, biome: 'schnee', learn: 'Run along a wall, jump off and shoot in the air', parts: ['WALL RUN', 'JUMP', 'SHOOT'], tip: 'Walls with glowing arrows are made for this. On a wall no goblin can reach you, and the kick refills your slow motion.',
    plan: ['#####', '#FFF#', '#FFF#', '#AFF#', '#AFF#', '#APF#', '#FPF#', '#FPF#', '#####'], start: [22, 60, N], dummies: [[12, 28], [16, 19], [24, 17], [11, 40]], foes: [[13, 14], [27, 14], [12, 32], [12, 48], [30, 58]], door: [[15, 13], [25, 13]],
    build(map) { map.gear.slabs.push(slab(26, 38, W, 24, 1.3, 7.5, { y: 0, side: 1 })); },
    steps: [
      { text: 'Jump next to the wall and hold {forward} to run along it', act: 'wallrun', n: 1 }, { text: 'Press {jump} on the wall to kick yourself off', act: 'wallkick', n: 3 },
      { text: 'Kick off the wall and shoot a dummy before you land', need: ['wallkick'], n: 3 }, { text: 'Now for real: the goblins cannot follow you up there', need: ['wallkick'], n: 3, live: 2 }],
    demo: { from: [23.6, 58, N], run(c) { const { p } = c, { z } = p.pos; c.hold('forward'); if (!p.wall && !p.kicked) c.turn(z < 52 && p.pos.x < 24.6 ? -.16 : 0); if (c.once('jump', z < 48.6)) c.tap('jump'); if (c.once('kick', p.wall?.t > .55)) c.tap('jump'); if (p.kicked) { c.look(12, 28, 1.2, 9); if (c.once('fire', c.since('kick') > .3)) c.fire(12, 28); } return z < 24 || c.t > 5; } } },
  { id: 'reload', name: ['SPIN', 'RELOAD'], lv: 1, biome: 'kristall', learn: 'Spin once while reloading. The gun is ready at once', parts: ['LAST BULLET', 'SPIN 360', 'SHOOT'], tip: 'Never wait for a reload again. Empty the gun, spin, and the next shot is a THREE SIXTY.',
    plan: ['######', '#FFFF#', '#FAAF#', '#FAAF#', '#FFFF#', '######'], start: [24, 33, N], dummies: [[14, 15], [24, 12], [34, 15]], foes: [[24, 12], [12, 20], [36, 20], [24, 37]], door: [[18, 11], [30, 11]],
    steps: [
      { text: 'Press {reload} and spin all the way around once', act: 'load', n: 2, gun: 1 }, { text: 'One bullet left. The last one in the gun hits harder', need: ['last'], n: 2, gun: 1 },
      { text: 'Fire the last bullet, spin around and shoot again at once', need: ['load', 'full|seven'], n: 2, gun: 1 }, { text: 'Now for real: one bullet, one spin, next goblin', need: ['load', 'full|seven'], n: 2, live: 2, gun: 1 }],
    demo: { from: [15, 32, N], run(c) { if (c.once('a', c.t > .5)) c.fire(14, 15, { ammo: 0 }); if (c.t > .8 && c.p.yaw < 6.28) { c.note('SPIN 360'); c.spin(8.5, 6.283); c.s.reload = true; } else c.s.reload = false; if (c.once('b', c.p.yaw >= 6.28)) c.fire(14, 15, { load: true }); return c.t > 2.8; } } },
  { id: 'bell', name: ['DINNER', 'BELL'], lv: 1, biome: 'gruft', learn: 'Shoot the bell, then the goblins it throws up', parts: ['BELL', 'JUMP', 'SHOOT'], tip: 'You find bells in the Crypt. With Uppercut or a geyser you can throw goblins into the air yourself.',
    plan: ['######', '#FFFF#', '#FAAF#', '#FAAF#', '#FPPF#', '#FPPF#', '######'], start: [24, 44, N], dummies: [], foes: [[24, 15], [17, 22], [31, 22], [18, 30], [30, 30]], door: [[18, 11], [30, 11]], mock: [[14, 20]],
    build(map) { bell(map, 24, 24); },
    steps: [
      { text: 'Shoot the bell. It throws every goblin near it into the air', act: 'bell', n: 1, live: 3, calm: true }, { text: 'Ring the bell and hit a goblin while he is in the air', need: ['gong', 'clay'], n: 2, live: 3, calm: true },
      { text: 'Ring it, jump, and hit him while you are both in the air', need: ['gong', 'clay', 'air|fall|dive'], n: 2, live: 3, calm: true }, { text: 'Now they come for you. Dinner is served', need: ['gong', 'clay'], n: 3, live: 4 }],
    demo: { from: [16, 42, N], run(c) { if (c.once('a', c.t > .5)) c.fire(24, 24, null, 2.4); if (c.once('jump', c.t > .85)) c.tap('jump'); if (c.t > .8) c.look(14, 20, 3, 6); if (c.once('b', c.t > 1.25)) c.fire(14, 20, { gong: true, air: true }, 3); return c.t > 2.6; } } },
  { id: 'grind', name: ['GRIND', 'SPIN'], lv: 2, biome: 'herbst', learn: 'Ride a rail and spin a full turn on the way', parts: ['GRIND', 'SPIN 360', 'SHOOT'], tip: 'Rails stand in many worlds. The spin counts from the moment you leave the ground, so start turning on the rail.',
    plan: ['######', '#FFFF#', '#FAAF#', '#F..F#', '#F..F#', '#F..F#', '#FPPF#', '#FPPF#', '######'], start: [24, 61, N], dummies: [[12, 38], [36, 34], [12, 26], [36, 24], [24, 13]], foes: [[13, 14], [35, 14], [12, 36], [36, 36], [35, 58]], door: [[18, 11], [30, 11]],
    build(map) { map.stunts.push(rail(24, 52, 20)); },
    steps: [
      { text: 'Run onto the rail. {jump} jumps off again', act: 'grind', n: 1 }, { text: 'Shoot a dummy while you ride the rail', need: ['grind'], n: 2 },
      { text: 'Spin a full turn before you touch the ground', act: 'spin1', n: 2 }, { text: 'Ride, spin a full turn and shoot before you land', need: ['grind', 'full|seven'], n: 2 }, { text: 'Now for real: spin and shoot over the chasm', need: ['grind', 'full|seven'], n: 2, live: 3 }],
    demo: { from: [24, 60, N], run(c) { const { p } = c; if (!p.rail && p.stunt !== 'grind') c.hold('forward'); if (p.rail?.t > .3 && p.yaw < 6.283 + 1) { c.note('SPIN 360'); c.spin(5.5, 6.283 + Math.atan2(p.pos.x - 12, p.pos.z - 26)); } if (c.once('fire', p.yaw > 6.6)) c.fire(12, 26); return (c.s.fire && p.ground) || c.t > 6; } } },
  { id: 'dancer', name: ['WALL', 'DANCER'], lv: 2, biome: 'vulkan', learn: 'Jump from wall to wall without touching the ground', parts: ['WALL', 'WALL', 'WALL', 'SHOOT'], tip: 'Streets between two walls are perfect for it. Every wall also refills the slow motion for your shot.',
    plan: ['#####', '#FFF#', '#FFF#', '#FAF#', '#FAF#', '#FAF#', '#FPF#', '#FPF#', '#FPF#', '#####'], start: [20, 68, N], dummies: [[13, 20], [20, 15], [27, 20]], foes: [[13, 14], [27, 14], [20, 22], [11, 40], [29, 40]], door: [[15, 13], [25, 13]],
    build(map) { for (const k of [-1, 1]) map.gear.slabs.push(slab(20 + k * 3.2, 41, W, 30, 1.3, 10, { y: 0, side: k })); },
    steps: [
      { text: 'Jump at one wall, press {jump}, turn to the other, {jump} again', act: 'wallkick', n: 2 }, { text: 'Three wall jumps in a row without landing', act: 'kicks3', n: 2 },
      { text: 'Three wall jumps, then shoot a dummy at the end', need: ['dance'], n: 2 }, { text: 'Now for real: dance above the goblins', need: ['dance'], n: 2, live: 3 }],
    demo: { from: [20, 66, N], run(c) { const { p } = c, { x, z } = p.pos; c.hold('forward'); const n = p.kicks, side = c.s.side || 1; if (p.ev.includes('walljump')) c.s.side = -side; if (n < 4) c.turn(z < 58 ? -side * .62 : 0, 9); else c.look(20, 15, 1.2, 8); if (c.once('jump', z < 54)) c.tap('jump'); else if (n < 4 && !p.ground && p.canKick() && (p.wall || p.touch) && Math.sign(x - 20) === side) c.tap('jump'); if (c.once('fire', n >= 4 && c.since('last') > .25)) c.fire(20, 15); if (n >= 4) c.once('last', true); return (n >= 4 && p.ground) || z < 26 || c.t > 6; } } },
  { id: 'chain', name: ['TRICK', 'CHAIN'], lv: 2, biome: 'wald', learn: 'Never repeat yourself. Every new trick adds damage', parts: ['TRICK', 'OTHER TRICK', 'NEW TRICK'], tip: 'The chain runs through the whole fight and doubles your damage at its best. Mixed tricks also raise your style rank.',
    plan: ['########', '#FFFFFF#', '#FAAAAF#', '#FAFFAF#', '#FAFFAF#', '#FFPPFF#', '#FFPPFF#', '########'], start: [32, 52, N], dummies: [[20, 14], [32, 12], [44, 14], [20, 38], [46, 36]], foes: [[14, 14], [50, 14], [32, 20], [14, 50], [50, 50]], door: [[26, 11], [38, 11]],
    build(map) { map.stunts.push(shroom(26, 28), shroom(33, 24, 1.6), rail(52, 48, 18)); map.gear.slabs.push(slab(13.5, 30, W, 20, 1.3, 7.5, { y: 0, side: -1 })); },
    steps: [
      { text: 'Hit a dummy with one trick, then with a different one', chain: 2 }, { text: 'Chain three different tricks. Repeating one starts over', chain: 3 },
      { text: 'Use everything: slide, wall, rail, mushroom, spin', chain: 5 }, { text: 'Now for real: a chain of four on goblins', chain: 4, live: 4 }],
    demo: { from: [38, 50, N], run(c) { const { p } = c, { z } = p.pos; const up = p.stunt === 'bounce'; if (z > 21 && !up) c.hold('forward'); if (!up) c.look(32, 12, 1.2, 2); if (z < 43 && z > 38.5) c.hold('slide'); if (c.once('a', z < 40.5)) c.fire(32, 12); if (c.once('jump', z < 34)) c.tap('jump'); if (c.once('b', c.s.jump && p.vel.y < 6 && !p.ground)) c.fire(32, 12); if (up && p.yaw < 6.2) { c.note('SPIN 360'); c.spin(8, 6.283); } if (c.once('c', p.yaw > 6.2)) c.fire(32, 12); return c.s.c && c.since('c') > .7; } } },
  { id: 'seven', name: ['SEVEN', 'TWENTY'], lv: 3, biome: 'himmel', gift: 'leap', learn: 'Two full spins in one jump. The biggest trick of all', parts: ['JUMP PAD', 'SKY LEAP', 'SPIN 720', 'SHOOT'], tip: 'Take Sky Leap from the shrine for this. A boss with little health left deserves nothing less.',
    plan: ['.......', '.FFFFF.', '.FAAAF.', '.FAAAF.', '.FAAAF.', '.FFFFF.', '.......'], start: [28, 45, N], dummies: [[16, 16], [28, 12], [40, 16], [14, 32], [42, 32]], foes: [[14, 14], [42, 14], [28, 11], [13, 40], [43, 40]], door: [[22, 11], [34, 11]],
    build(map) { map.gear.pads.push({ ...pad(28, 34, -Math.PI / 2, 17, 2.5, 'jump'), y: 0 }); },
    steps: [
      { text: 'Take the jump pad, press {ability} at the top and spin around once', act: 'spin1', n: 1 }, { text: 'Two full spins before you land. Swipe, lift the mouse, swipe', act: 'spin2', n: 2 },
      { text: 'Two full spins, then shoot a dummy before you land', need: ['seven'], n: 2 }, { text: 'Now for real. Make it look easy', need: ['seven'], n: 1, live: 3 }],
    demo: { from: [28, 42, N], run(c) { const { p } = c; if (p.ground && !c.s.up) c.hold('forward'); if (p.launched) c.once('up', true); if (c.once('leap', c.s.up && p.vel.y < 1.5)) c.leap(); if (c.s.up && p.yaw < 12.8) { c.note('SPIN 720'); c.spin(9, 12.566 + Math.atan2(p.pos.x - 16, p.pos.z - 16)); } if (c.once('fire', p.yaw > 12.7 && c.T.drop > .5)) c.fire(16, 16); return (c.s.fire && p.ground) || c.t > 6; } } },
];
export const lesson = id => LESSONS.find(q => q.id === id);
// ---------- Vorführung ----------
const CODE = { forward: 'KeyW', slide: 'ShiftLeft', jump: 'Space' }, STEP = 1 / 60;
// Eine Figur führt die Combo mit der echten Steuerung vor. Liefert { path: Zustand je Bild (passt zu hero.js) samt gedrückten Tasten, shots: Schüsse mit Trick-IDs }.
export function rehearse(world, L) {
  const w = { ...world, stunts: new Stunts(world.stunts.all.map(({ cd, hit, t, ...o }) => o)) }, p = new Player(w), T = new Tricks(), path = [], shots = [], [x, z, yaw] = L.demo.from, inp = { locked: true, k: new Set(), pressed: new Set(), dx: 0, dy: 0, sens: 0, hit(q) { return this.pressed.has(q); } }, at = {}; p.spawn(x, 0, z, yaw);
  let keys, aim = 0, shot = 0, done = 0; const toward = (a, b, r) => a + Math.max(-r, Math.min(r, b - a)), near = (a, b) => b + Math.round((a - b) / (2 * Math.PI)) * 2 * Math.PI;
  const c = { p, T, s: {}, t: 0, hold(k) { inp.k.add(CODE[k]); keys.push(k); }, tap(k) { inp.pressed.add(CODE[k]); at[k + 'Key'] = c.t; }, note(s) { keys.push('=' + s); }, once(k, v) { if (!v || c.s[k]) return false; c.s[k] = true; at[k] = c.t; return true; }, since: k => at[k] === undefined ? 0 : c.t - at[k],
    turn(a, r = 6) { p.yaw = toward(p.yaw, yaw + a, r * STEP); }, spin(r, to) { p.yaw = Math.min(to, p.yaw + r * STEP); }, face(a, b, r) { p.yaw = toward(p.yaw, near(p.yaw, Math.atan2(p.pos.x - a, p.pos.z - b)), r * STEP); }, look(a, b, y, r) { c.face(a, b, r); aim = Math.atan2(y - p.pos.y - p.eye, Math.hypot(a - p.pos.x, b - p.pos.z)); },
    leap() { p.leap(); at.abilityKey = c.t; }, fire(a, b, o = {}, y = 1.4) { shot = 6; const dist = Math.hypot(a - p.pos.x, b - p.pos.z), ids = o && T.check({ dist, above: p.pos.y, head: false, ammo: 9, hp: 100, streak: 0, fresh: true, ...o }).list.map(t => t.id); if (ids && o.load) ids.unshift('load'); shots.push({ i: path.length, x: a, y, z: b, ids: ids || [] }); } };
  for (let i = 0; i < 600 && done < 24; i++) {
    c.t = i * STEP; keys = []; inp.k.clear(); inp.pressed.clear(); const end = L.demo.run(c); if (end || done) { done++; inp.k.clear(); inp.pressed.clear(); }
    // Kurz gedrückte Tasten bleiben eine Viertelsekunde sichtbar
    for (const k of ['jump', 'ability']) if (at[k + 'Key'] !== undefined && c.t - at[k + 'Key'] < .25) keys.push(k); if (shot > 0) keys.push('=SHOOT');
    w.stunts.update(STEP); p.update(STEP, inp); T.update(STEP, { y: p.pos.y, vy: p.vel.y, ground: p.ground, slide: p.slide, sp: p.sp || 0, yaw: p.yaw, jumped: p.ev.includes('jump'), wall: p.wall, kicked: p.kicked, kicks: p.kicks, launched: p.launched, stunt: p.stunt }, false);
    const n = p.wall?.n; path.push({ ...p.pos, vx: p.vel.x, vy: p.vel.y, vz: p.vel.z, yaw: p.yaw, pitch: Math.max(-1.2, Math.min(1.2, aim)), ads: 0, bob: p.bob, ground: p.ground, slide: !!p.slide, wall: !!p.wall, rail: !!p.rail, nx: n?.x || 0, nz: n?.z || 0, kicked: p.kicked, launched: p.launched, reload: !!c.s.reload, flash: shot-- > 3, fell: p.ev.includes('fall'), keys }); aim *= .9;
  }
  return { path, shots };
}
