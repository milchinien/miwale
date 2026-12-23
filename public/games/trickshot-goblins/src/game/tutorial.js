// Ablauf und Aussehen des Tutorials. Die Strecke steht in school.js, der Haken im Spiel ist W.side in main.js.
// Jede Übung läuft nach demselben Muster: Karte oben mit den Tasten, ein Geist macht es vor, ein Hinweis passt zum Fehler, der gerade passiert ist.
import * as THREE from 'three'; import { Builder, propMat } from '../core/assets.js'; import { text, textW } from '../core/font.js'; import { frame } from '../core/hud.js'; import { sfx } from '../core/audio.js'; import { Hero } from '../fps/hero.js'; import { Enemy } from '../fps/enemy.js'; import { label } from './settings.js'; import { lettering } from './camp.js';
import { AT, BEAM, GATE, LOG, RAIL, FOES, LANES, PORTAL, rehearse } from './school.js';
const GOLD = '#ffd23c', CYAN = '#5fe0ff', GREEN = '#4dffb0', ORANGE = '#ffa04a', INK = '#120c18', flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), NONE = { x: 0, y: 0, z: 0 };
const CODE = { slide: 'ShiftLeft', jump: 'Space', forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', use: 'KeyE' };
const aim = o => ({ mouse: 2, ...o }), fire = { mouse: 0 };
// at: Startplatz (Sturz und Überspringen), keys: Tasten auf der Karte, demo: Vorführung, need: so oft, foes: Goblins dieser Übung
// done(q, p): geschafft? hint(q): was nach einem Sturz oder Fehlschuss hilft. q = Stand der Übung, q.a = laufender Versuch
export const STEPS = [
  { id: 'move', at: 'move', name: 'Move', text: () => 'Walk to the light. The mouse turns your view', keys: () => ['wasd'], spot: { x: 20, z: 94.6 }, done: (q, p) => flat(p.pos, { x: 20, z: 94.6 }) < 2.2, word: 'GOOD' },
  { id: 'jump', at: 'move', name: 'Jump', text: () => 'Jump over the log', keys: () => ['jump'], demo: 'jump', done: (q, p) => p.ground && p.pos.z < LOG.z - 1, word: 'EASY' },
  { id: 'aim', at: 'range', name: 'Aim', text: t => `${t ? 'Click' : 'Hold'} the right mouse button to use the scope`, keys: () => [aim()], foes: 'shoot', hp: 90, done: q => q.scoped > .35, word: 'NICE VIEW' },
  { id: 'shoot', at: 'range', name: 'Shoot', text: () => 'Put the crosshair on a goblin and click', keys: () => [aim(), fire], foes: 'shoot', hp: 90, need: 2, count: h => h.kill, word: 'CLEAN' },
  { id: 'head', at: 'range', name: 'Headshot', text: () => 'Aim for the head. It hurts far more there', keys: () => [aim(), fire], foes: 'head', hp: 240, need: 2, count: h => h.head, miss: h => !h.head && 'That was the body. Aim a little higher', word: 'THE GATE IS OPEN' },
  { id: 'slide', at: 'slide', name: 'Slide', text: () => `Run, then hold ${label('slide')} to slide under the logs`, keys: () => ['forward', '+', 'slide'], demo: 'slide', done: (q, p) => p.pos.x > BEAM.x + 1.4, stuck: { x: BEAM.x, z: BEAM.z, r: 2.4, hint: () => `Take a few steps back, run and hold ${label('slide')}` }, word: 'SMOOTH' },
  { id: 'slidejump', at: 'slidejump', name: 'Slide Jump', text: () => 'Slide, then jump at the edge. A slide makes the jump longer', keys: () => ['slide', '>', 'jump'], demo: 'slidejump', done: (q, p) => p.ground && p.pos.x > 63.6 && p.pos.x < 80 && p.pos.z > 71, word: 'WHAT A JUMP',
    hint: ({ a }) => !a.slid ? `Hold ${label('slide')} before you jump` : !a.jumped ? `Press ${label('jump')} before you reach the water` : a.slideLen > 4.2 ? 'Start the slide later, closer to the water' : 'Jump later, right at the edge' },
  { id: 'wallrun', at: 'wallrun', name: 'Wall Run', text: () => `Jump at the wall and keep holding ${label('forward')}`, keys: () => ['jump', '>', 'forward'], demo: 'wallrun', done: (q, p) => p.ground && p.pos.z < 57.6, word: 'LOOK AT YOU',
    hint: ({ a }) => !a.jumped ? `Press ${label('jump')} before you reach the water` : !a.wall ? 'Stay close to the wall on the right when you jump' : a.wallT < .7 ? `Keep holding ${label('forward')} while you are on the wall` : 'Jump a little later, closer to the water' },
  { id: 'walljump', at: 'walljump', name: 'Wall Jump', text: () => 'This gap is wider. Jump again while you run on the wall', keys: () => ['jump', '>', 'jump'], demo: 'walljump', done: (q, p) => p.ground && p.pos.x < 47.6, word: 'UNREAL',
    hint: ({ a }) => !a.wall ? 'Stay close to the wall on the left when you jump' : !a.kicked ? `Press ${label('jump')} again while you run on the wall` : `Keep holding ${label('forward')} after the wall jump` },
  { id: 'noscope', at: 'arena', name: 'No Scope', text: () => 'Shoot goblins without the scope. That is your first trick', keys: () => [fire], foes: 'noscope', hp: 90, need: 2, count: h => h.ids.includes('noscope'), miss: h => h.dist <= 5 ? 'Too close. Take a few steps back' : 'Let go of the scope before you shoot', lost: 'Close. Put the middle of the screen on the goblin' },
  { id: 'combo', at: 'arena', name: 'Your first combo', text: () => 'Slide, jump and shoot before you land', keys: () => ['slide', '>', 'jump', '>', fire], demo: 'combo', foes: 'combo', hp: 90, need: 2, count: h => h.ids.includes('slidejump'), word: 'SLIDE JUMP SHOT',
    miss: ({ ids, air, slide }) => slide ? `Good slide. Now press ${label('jump')} before you shoot` : air ? `Hold ${label('slide')} first, then jump` : 'Shoot earlier, while you are still in the air', lost: 'Almost. Look at the goblin before you slide' },
  { id: 'out', at: 'arena', name: 'You are ready', text: () => `Press ${label('use')} at the portal to go to the camp`, keys: () => ['use'], portal: true, done: () => false },
];
const LESSONS = STEPS.length - 1;
// ---------- Zeichnen ----------
const box = (hx, x, y, w, h, c) => { hx.fillStyle = c; hx.fillRect(x, y, w, h); };
// Tastenkappe. on: Taste ist gerade gedrückt, sie leuchtet und geht nach unten
function cap(hx, s, x, y, on, w = Math.max(14, Math.ceil(textW(s)) + 8), h = 13) { const d = on ? 1 : 0; box(hx, x, y, w, h + 2, INK); box(hx, x + 1, y + 1 + d, w - 2, h - d, on ? '#b8801a' : '#8d8f98'); box(hx, x + 1, y + 1 + d, w - 2, h - 2 - d, on ? GOLD : '#e6e9f0'); text(hx, s, x + w / 2, y + 2.5 + d, { align: .5, out: null, col: '#1b1d28', col2: '#1b1d28' }); return w; }
function mouse(hx, x, y, side, on) { const w = 15, h = 19, half = side ? x + 8 : x + 1; box(hx, x + 2, y, w - 4, h, INK); box(hx, x, y + 2, w, h - 4, INK); box(hx, x + 1, y + 2, w - 2, h - 4, '#e6e9f0'); box(hx, x + 2, y + 1, w - 4, h - 2, '#e6e9f0'); box(hx, half, y + 2, 6, 7, on ? '#fff27a' : GOLD); box(hx, x + 1, y + 9, w - 2, 1, INK); box(hx, x + 7, y + 1, 1, 8, INK); if (on) box(hx, half + 1, y + 3, 4, 5, '#ffffff'); return w; }
const wrap = (s, max) => { const out = ['']; for (const word of s.split(' ')) { const l = out[out.length - 1]; if (l && textW(`${l} ${word}`) > max) out.push(word); else out[out.length - 1] = l ? `${l} ${word}` : word; } return out; };
const meshOf = b => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = m.receiveShadow = true; return m; }, glow = (col, opacity, o = {}) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...o });
const WOOD = ['#8a5429', '#7a4823', '#96602f'], DARK = '#5c3a20';
// Zaun aus angespitzten Stämmen quer zum Weg, Länge in z. y: Unterkante
function palisade(seed, y, top) {
  const b = new Builder(seed, 'rinde', 14), r = b.r; for (let i = 0; i < 13; i++) { const z = -3.72 + i * .62, h = top + r.range(-.25, .25) - y, c = WOOD[i % 3]; b.cyl(.3, .32, h, 7, c, r.range(-.03, .03), y + h / 2, z).cyl(.02, .3, .55, 7, '#c99a5e', 0, y + h + .27, z); }
  b.l('bretter', 40); for (const u of [y + .45, top - 1]) b.box(.2, .3, 8, DARK, -.34, u, 0).box(.2, .3, 8, DARK, .34, u, 0); return b;
}
function scenery(root) {
  const g = new THREE.Group(), add = (b, x, z, ry = 0) => { const m = meshOf(b); m.position.set(x, 0, z); m.rotation.y = ry; g.add(m); return m; };
  // Baumstamm am Start
  { const b = new Builder('stamm', 'rinde', 12), L = LOG.len; b.cyl(.56, .6, L, 9, '#7a5432', 0, .48, 0, 0, 0, Math.PI / 2); for (const [x, s] of [[-7.2, 1], [-1.4, -1], [4.4, 1], [9.1, -1]]) b.cyl(.1, .17, .8, 6, '#6b4a2c', x, .95, s * .32, s * .7, 0, 0); b.l('laub', 12); for (let x = -L / 2 + 1; x < L / 2; x += 2.3) b.box(b.r.range(1, 1.8), .14, .7, b.r.chance(.5) ? '#557a30' : '#33501f', x, 1.02, b.r.range(-.1, .1), 0, b.r.range(-.2, .2), 0); add(b, LOG.x, LOG.z); }
  // Geländer am Schießstand
  { const b = new Builder('rail', 'bretter', 40), L = RAIL.len; b.box(L, .14, .3, '#b8793f', 0, RAIL.h - .02, 0).box(L, .16, .1, DARK, 0, .48, 0); for (let x = -L / 2 + .6; x < L / 2; x += 2.85) b.box(.2, .95, .2, DARK, x, .46, 0); add(b, RAIL.x, RAIL.z); }
  // Hinter den Goblins: Strohballen und Zielscheiben
  { const b = new Builder('ziel', 'laub', 14); for (const [x, y, z, r] of [[-9.4, .5, 0, .1], [-7.6, .5, .3, -.08], [-8.5, 1.45, .1, .05], [7.4, .5, .2, .06], [9.2, .5, -.1, -.1], [8.4, 1.45, 0, .1]]) b.box(1.6, .95, 1, y > 1 ? '#d9b85a' : '#c9a548', x, y, z, 0, r, 0); b.l('bretter', 30); for (const x of [-4.2, 0, 4.2]) { b.box(.16, 2.6, .16, DARK, x - .5, 1.2, -.3).box(.16, 2.6, .16, DARK, x + .5, 1.2, -.3); [['#e8d9b8', 1], ['#b0362c', .74], ['#e8d9b8', .48], ['#b0362c', .22]].forEach(([c, r], i) => b.cyl(r, r, .1 + i * .03, 16, c, x, 2.1, -.12, Math.PI / 2, 0, 0)); } add(b, 20, 58.2); }
  // Palisade zum Durchrutschen mit Pfeilen am Spalt
  { const b = palisade('zaun', BEAM.y + .06, 5.1); for (const z of [-2, 0, 2]) for (const k of [1, -1]) b.box(.06, .16, .62, GOLD, -.47, 1.75, z + k * .2, k * .72, 0, 0, 2); add(b, BEAM.x, BEAM.z); const t = lettering('SLIDE', .85, '#ffffff', GOLD), w = t.geometry.parameters.width; const s = meshOf(new Builder('tafel', 'bretter', 40).box(.16, 1.35, w + .6, '#8a5429', 0, 0, 0).box(.24, .14, w + .8, '#b8793f', 0, .7, 0).box(.24, .14, w + .8, '#b8793f', 0, -.7, 0)); s.position.set(BEAM.x - .62, 3.35, BEAM.z); t.position.set(BEAM.x - .72, 3.35, BEAM.z); t.rotation.y = -Math.PI / 2; g.add(s, t); }
  // Schild am Start
  { const t = lettering('SNIPER SCHOOL', .62, '#ffffff', GOLD), w = t.geometry.parameters.width + .7, b = new Builder('schule', 'bretter', 40); for (const s of [-1, 1]) b.box(.24, 3.1, .24, DARK, s * (w / 2 - .4), 1.45, -.2); b.box(w, 1.25, .22, '#8a5429', 0, 2.6, 0).box(w + .2, .15, .32, '#b8793f', 0, 3.25, 0).box(w + .2, .15, .32, '#b8793f', 0, 1.95, 0); const q = new THREE.Group(); q.add(meshOf(b), t); t.position.set(0, 2.6, .13); q.position.set(13.8, 0, 91.7); q.rotation.y = .5; g.add(q); }
  const gate = meshOf(palisade('tor', -.1, 5.3)); gate.position.set(GATE.x, 0, GATE.z); g.add(gate); root.add(g); return gate;
}
// Leuchtende Pfeile entlang einer vorgeführten Bahn. Eine helle Welle läuft in Laufrichtung.
class Trail {
  constructor(root) {
    const s = new THREE.Shape(); [[-.42, -.3], [0, .06], [.42, -.3], [.42, -.02], [0, .34], [-.42, -.02]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); this.max = 64; this.m = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), glow('#ffffff', .85), this.max); this.m.frustumCulled = false; this.m.count = 0; this.m.setColorAt(0, new THREE.Color()); root.add(this.m); this.pts = [];
  }
  set(path) {
    this.pts = []; let far = .6; const O = new THREE.Object3D(); O.rotation.order = 'YXZ';
    for (let i = 1; i < path.length && this.pts.length < this.max; i++) { const p = path[i], q = path[i - 1]; far += Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); if (far < 1.05) continue; far = 0; const sp = Math.hypot(p.vx, p.vz), side = p.wall ? Math.sign(p.nx * Math.cos(p.yaw) - p.nz * Math.sin(p.yaw)) : 0;
      O.position.set(p.x - p.nx * .3, p.y + (p.wall ? 1 : p.ground ? .1 : .25), p.z - p.nz * .3); O.rotation.set(p.ground ? 0 : Math.atan2(p.vy, sp), Math.atan2(-p.vx, -p.vz), -side * 1.35); O.updateMatrix(); this.m.setMatrixAt(this.pts.length, O.matrix); this.pts.push(new THREE.Color(p.wall ? CYAN : p.slide && p.ground ? ORANGE : p.ground ? '#c8f0ff' : GREEN)); }
    this.m.count = this.pts.length; this.m.instanceMatrix.needsUpdate = true;
  }
  tick(t, a) { this.m.visible = a > .02 && this.pts.length > 0; if (!this.m.visible) return; this.pts.forEach((c, i) => { const w = (t * .55 - i / 14) % 1, k = .28 + .9 * Math.max(0, 1 - Math.abs((w + 1) % 1 - .5) * 4); this.m.setColorAt(i, V.copy(c).multiplyScalar(k * a)); }); this.m.instanceColor.needsUpdate = true; }
}
const V = new THREE.Color(), PT = new THREE.Vector3();
// Durchsichtige Spielfigur, die die Übung in Echtzeit vormacht
class Ghost {
  constructor(root, spec) { this.mat = new THREE.MeshBasicMaterial({ color: '#58cfff', transparent: true, opacity: .5, blending: THREE.AdditiveBlending }); const h = this.hero = new Hero(); h.mat.dispose(); h.mat = this.mat; h.g.traverse(m => { if (m.isMesh) m.material = this.mat; }); h.equip(spec); h.g.traverse(m => { m.castShadow = false; }); h.g.visible = false; root.add(h.g); this.t = 0; }
  set(path) { this.path = path; this.t = 0; this.hero.p = {}; if (!path) this.hero.g.visible = false; }
  // a: Deckkraft 0 bis 1. eye: Der Geist verblasst, wenn man in ihn hineinläuft.
  tick(dt, a, eye) { const l = this.path; if (!l) return; const len = l.length / 60, all = len + .7; this.t += dt; if (this.t > all) { this.t = 0; this.hero.p = {}; } const h = l[Math.min(l.length - 1, this.t * 60 | 0)], k = a * clamp(this.t * 5) * clamp((all - this.t) * 3) * clamp((flat(h, eye) - 2.2) / 3); this.hero.g.visible = k > .03; if (!this.hero.g.visible) return; this.mat.opacity = .5 * k; this.hero.pose(h, dt); }
}
// ---------- Ablauf ----------
// main liefert: puff, marker, portalAt, replay(), leave(), earn(), WO, calm, awm, gate (Kollision des Tors)
export function createTutorial(G, C, main) {
  const { wep, inp } = G, { P, X } = C, world = G.world.world, root = new THREE.Group(); G.world.root.add(root); G.mode = 'puppe';
  const gate = scenery(root), trail = new Trail(root), ghost = new Ghost(root, main.awm), demos = {}, spot = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.6, 28).rotateX(-Math.PI / 2), glow(GOLD, .8)), tube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.8, 28, 1, true), glow(GOLD, .25)); tube.position.y = .95; ring.position.y = .1; spot.add(ring, tube); root.add(spot);
  const plan = (key, id, from) => demos[key] ||= rehearse(world, id, from);
  let at = 0, q, won = 0, open = 0, lane = 0, foes = [], portal = null, t = 0, shown = 0, shots = P.shots, spawnT = 0, over = false; const step = () => STEPS[at];
  const fresh = () => ({ slid: false, jumped: false, wall: false, kicked: false, wallT: 0, slideLen: 0, from: null, still: 0 });
  const place = s => { const a = AT[s.at]; G.player.spawn(a.x, 0, a.z, a.yaw); G.fx.ring({ x: a.x, y: .2, z: a.z }, CYAN, 3, .4, true); };
  const clear = () => { for (const e of foes) { const i = G.enemies.indexOf(e); if (i < 0) continue; G.enemies.splice(i, 1); G.fx.ring({ x: e.p.x, y: .2, z: e.p.z }, '#dff6ff', 1.8, .3, true); e.remove(); } foes = []; };
  const SKIN = ['kobold', 'schlurf', 'kobold'];
  function populate() { const s = step(); if (!s.foes) return; const list = s.id === 'combo' ? [FOES.combo[lane]] : FOES[s.foes]; foes = list.map(([x, z], i) => { const e = new Enemy(G.scene, x, 0, z, s.hp, SKIN[i % 3]); e.far = 0; G.enemies.push(e); return e; }); main.puff(foes[0].p, foes[0].skin.model); for (const e of foes.slice(1)) G.fx.ring({ x: e.p.x, y: .1, z: e.p.z }, '#dff6ff', 1.8, .4, true); }
  // Die Combo beginnt an dem Ende der Bahn, das näher liegt
  function setDemo() { const s = step(); if (s.id === 'combo') lane = flat(G.player.pos, LANES[0]) <= flat(G.player.pos, LANES[1]) ? 0 : 1; const d = s.demo && plan(s.id === 'combo' ? `combo${lane}` : s.id, s.demo, s.id === 'combo' ? LANES[lane] : undefined); q.demo = d; trail.set(d ? d.path : []); ghost.set(d ? d.path : null); }
  function begin(i) {
    const old = STEPS[at]; at = i; const s = step(); q = { t: 0, n: 0, fails: 0, scoped: 0, hint: '', hintT: 0, a: fresh() }; won = 0; shown = 0; if (!foes.some(e => G.enemies.includes(e)) || old.foes !== s.foes) { clear(); spawnT = .15; } if (i > 4) open ||= .001; setDemo();
    if (s.portal) { portal = main.portalAt({ kind: 'start', type: 'start', week: 0, day: 1 }, { x: PORTAL.x, y: 0, z: PORTAL.z }, 0, 0); sfx.totem(); G.fx.ring({ x: PORTAL.x, y: .2, z: PORTAL.z }, GREEN, 7, .7, true); }
  }
  const tell = s => { if (s) { q.hint = s; q.hintT = 7; } };
  function success() { const s = step(), p = G.player.pos; won = .001; q.hint = ''; if (s.word) X.label = { t: 0, s: s.word }; sfx.trick(Math.min(3, 1 + (at / 4 | 0)), 2); G.fx.ring({ x: p.x, y: p.y + .2, z: p.z }, GOLD, 4, .45, true); G.fx.spray({ x: p.x, y: p.y + .4, z: p.z }, 16, NONE, { c: [GOLD, '#ffffff', GREEN], a: .1, b: .22, s0: 3, s1: 7, up: 1, life: .6 }); if (s.id === 'head') { open = .001; sfx.boxdrop(); X.tr = Math.max(X.tr, .4); } if (s.id === 'combo') { sfx.jingle(3); main.replay(); } }
  // Merkt sich, was der laufende Versuch schon geschafft hat. Daraus wird der passende Hinweis.
  function follow(p, dt) {
    const a = q.a, ev = p.ev; if (ev.includes('land') || (p.ground && !p.slide && a.still > .35)) q.a = fresh(); const b = q.a; b.still = p.ground && !p.slide ? b.still + dt : 0;
    if (ev.includes('slide')) { b.slid = true; b.from = { ...p.pos }; } if (p.slide && b.from) b.slideLen = flat(b.from, p.pos); if (ev.includes('jump')) b.jumped = true; if (p.wall) { b.wall = true; b.wallT += dt; } if (ev.includes('walljump')) b.kicked = true;
  }
  for (const o of STEPS) if (o.demo && o.id !== 'combo') plan(o.id, o.demo); LANES.forEach((l, i) => plan(`combo${i}`, 'combo', l)); begin(0);
  return {
    mode: 'learn', now: step, get at() { return at; }, get q() { return q; }, get foes() { return foes; }, get won() { return won; }, demos, begin,
    sheet: () => ({ sub: at < LESSONS ? `Lesson ${at + 1} of ${LESSONS}` : 'All lessons done', loadout: [{ name: main.awm.name, desc: `${main.awm.dmg} damage, magazine ${main.awm.mag}. You use it for the whole tutorial.`, col: GOLD }], items: [], boosts: [], stats: [] }),
    // Treffer und Kills zählen nur für die Übung
    hit(h) { const s = step(); if (!foes.includes(h.e) || won) return; q.shotOk = P.shots; if (!s.count) return; const p = G.player, r = { kill: h.kill, head: h.head, ids: h.tricks.map(o => o.id), dist: flat(h.e.p, p.pos), air: !p.ground, slide: !!p.slide && p.ground }; if (s.count(r)) { q.n++; q.hint = ''; if (q.n < s.need) sfx.trick(1, q.n); } else tell(s.miss?.(r)); },
    step(dt, rd) {
      const p = G.player, s = step(); t += rd; q.t += rd; shown += rd; P.hp = G.hpMax; q.hintT -= rd; main.WO.step(dt, false);
      if (p.ev.includes('fall')) { q.fails++; const h = q.a; place(s); if (s.hint && !won) tell(s.hint({ ...q, a: h })); q.a = fresh(); sfx.fling(); } else follow(p, dt);
      // Tor: fährt in den Fels, danach blockiert es nichts mehr
      if (open && open < 1) { if (open < .01) for (const o of main.gate) o.y = 99; open = Math.min(1, open + rd / 1.3); gate.position.y = -6 * open * open; if (Math.random() < rd * 26) main.WO.dust({ x: GATE.x, y: 0, z: GATE.z + Math.random() * 7 - 3.5 }, 3); if (open === 1) gate.visible = false; }
      if (s.foes && !won && !foes.some(e => G.enemies.includes(e)) && (spawnT -= rd) <= 0) { if (s.id === 'combo') setDemo(); populate(); spawnT = .9; }
      // Daneben geschossen: Hinweis erst, wenn der Schuss sicher nichts getroffen hat
      if (P.shots !== shots) { shots = P.shots; if (s.foes && !won && q.shotOk !== P.shots) { q.fails += .5; tell(s.lost); } }
      q.scoped = wep.ads > .75 ? q.scoped + rd : 0; q.still = p.sp < 1.5 ? (q.still || 0) + rd : 0; if (s.stuck && q.still > .8 && flat(p.pos, s.stuck) < s.stuck.r) tell(s.stuck.hint());
      if (won) { won += rd; if (won > (s.id === 'combo' ? 1.9 : 1)) begin(at + 1); } else if (s.need ? q.n >= s.need : s.done(q, p)) success(); else if (at < LESSONS && this.canSkip() && (inp.hit('Enter') || inp.hit('NumpadEnter'))) { sfx.ui(); begin(at + 1); if (step().at !== s.at) place(step()); }
      // Vorführung: Der Geist macht Pause, solange man selbst gerade in der Luft ist oder an der Wand läuft
      const show = won || wep.ads > .3 ? 0 : 1, busy = !p.ground || p.slide || q.a.jumped; this.fade = clamp((this.fade ?? 0) + (show && !busy ? rd * 3 : -rd * 5)); ghost.tick(main.calm ? 0 : rd, main.calm ? 0 : this.fade, p.pos); trail.tick(main.calm ? .4 : t, show * (.35 + .65 * this.fade));
      const go = s.spot || (s.id === 'combo' && q.t > 1 && flat(p.pos, LANES[lane]) > 4 && flat(p.pos, foes[0]?.p || p.pos) < 17 ? LANES[lane] : null); spot.visible = !!go && !won; if (go) { spot.position.set(go.x, 0, go.z); const k = 1 + Math.sin(t * 4) * .05; ring.scale.set(k, 1, k); tube.material.opacity = .2 + Math.sin(t * 4) * .06; }
      if (portal) { if (portal.born < 1) { portal.born = Math.min(1, portal.born + rd * 2.6); const v = portal.born - 1; portal.g.scale.setScalar(Math.max(.01, 1 + 2.7 * v * v * v + 1.7 * v * v)); } if (!over && flat(p.pos, PORTAL) < 4.2 && inp.hit('KeyE')) { over = true; sfx.totem(); main.leave(); } }
    },
    canSkip: () => q.fails >= 3 || q.t > 28,
    draw(hx, w, h, rd) {
      C.drawAim(hx, rd, w, h); const s = step(), p = G.player, cx = w / 2 | 0, a = clamp(1 - wep.ads * 1.7), foe = foes.filter(e => G.enemies.includes(e));
      if (a > .02) {
        const tx = s.text(inp.toggleAim), keys = s.keys(), kh = keys[0] === 'wasd' ? 30 : 20, max = Math.min(w - 40, 330), sizes = keys.map(k => k === 'wasd' ? 47 : k === '>' || k === '+' ? 11 : k.mouse !== undefined ? 17 : Math.max(14, Math.ceil(textW(label(k))) + 8)), kw = sizes.reduce((n, v) => n + v + 2, -2), lines = even(tx, max - kw - 32), cnt = s.need ? `${Math.min(s.need, q.n)}/${s.need}` : '', tw = Math.max(textW(s.name, { s: 1.5, b: 1 }) + (cnt ? textW(cnt, { s: 1.5, b: 1 }) + 14 : 0), ...lines.map(l => textW(l)));
        const bw = Math.ceil(kw + tw + 30), bh = Math.max(kh + 12, 24 + lines.length * 10), x = Math.round(cx - bw / 2), drop = (1 - clamp(shown * 5)) ** 2 * 16, y = Math.round(12 - drop); hx.globalAlpha = a; frame(hx, x, y, bw, bh, won ? '#14483a' : '#0a2436');
        const down = k => k.mouse !== undefined ? !!inp.m[k.mouse] : inp.k.has(CODE[k]) || (k === 'slide' && inp.k.has('KeyC')), ky = y + Math.round((bh - kh) / 2); let kx = x + 10;
        keys.forEach((k, i) => { if (k === 'wasd') { cap(hx, label('forward'), kx + 16, ky, down('forward'), 14); ['left', 'back', 'right'].forEach((d, j) => cap(hx, label(d), kx + j * 16, ky + 16, down(d), 14)); } else if (k === '>' || k === '+') text(hx, k, kx + 5.5, ky + 5, { align: .5, a, col: '#fff', col2: GOLD }); else if (k.mouse !== undefined) mouse(hx, kx + 1, ky, k.mouse, down(k)); else cap(hx, label(k), kx, ky + 2, down(k)); hx.globalAlpha = a; kx += sizes[i] + 2; });
        const lx = x + kw + 21; box(hx, lx - 6, y + 6, 1, bh - 12, '#ffffff30'); hx.globalAlpha = 1; text(hx, s.name, lx, y + 6, { s: 1.5, b: 1, a, col: '#fff', col2: won ? GREEN : GOLD }); if (cnt || won) text(hx, won ? 'DONE' : cnt, x + bw - 9, y + 6, { s: 1.5, b: 1, align: 1, a, col: '#fff', col2: won ? GREEN : CYAN }); lines.forEach((l, i) => text(hx, l, lx, y + 21 + i * 10, { a }));
        // Fortschritt: ein Strich je Übung
        const by = y + bh + 8; hx.globalAlpha = a; for (let i = 0; i < LESSONS; i++) { const bx = cx - LESSONS * 6 + i * 12; box(hx, bx, by, 11, 5, INK); box(hx, bx + 1, by + 1, 9, 3, i < at || (i === at && won) ? GREEN : i === at ? '#ffffff' : '#565864'); } hx.globalAlpha = 1; let top = by + 10;
        const tip = q.hintT > 0 && q.hint || (s.foes && wep.ammo <= 1 && !wep.busy ? `Press ${label('reload')} to reload` : ''); if (tip && !won) { text(hx, tip, cx, top, { align: .5, a: a * (q.hintT > 0 ? Math.min(1, q.hintT * 2) : 1), col: '#fff', col2: ORANGE }); top += 11; } if (at < LESSONS && !won && this.canSkip()) { text(hx, 'ENTER: SKIP THIS LESSON', cx, top, { align: .5, a: a * .9, col: '#c9d6ea', col2: '#aeb6c4' }); top += 11; } X.stack = top + 2;
      } else X.stack = 12;
      if (q.demo && !won) this.marks(hx, w, h, a);
      // Weg zur nächsten Übung, solange man noch nicht am Start steht
      if (s.demo && s.id !== 'combo' && !won) { const o = AT[s.at], fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw), u = (p.pos.x - o.x) * fx + (p.pos.z - o.z) * fz, v = Math.abs((p.pos.x - o.x) * fz - (p.pos.z - o.z) * fx); if (v > 6 || u < -6) main.marker({ x: o.x, y: 0, z: o.z }, CYAN, w, h, s.name, 2.6); }
      // Goblins außerhalb des Bildes bekommen einen Pfeil am Rand
      if (!won && a > .5) for (const e of foe.slice(0, 1)) main.marker({ x: e.p.x, y: 0, z: e.p.z }, '#ff5a4a', w, h, null, 2.6); if (s.spot && !won) main.marker(s.spot, GOLD, w, h, null, 2.6);
      if (s.portal) { main.marker(PORTAL2, GREEN, w, h, 'CAMP', 6.8); const e = main.earn(); if (e) { text(hx, e[0], cx, h - 90, { b: 1, align: .5, a, col: '#fff', col2: GOLD }); text(hx, e[1], cx, h - 78, { align: .5, a }); } if (flat(p.pos, PORTAL) < 4.2) text(hx, `${label('use')}: GO TO THE CAMP`, cx, h * .62, { align: .5, col: '#fff', col2: GREEN }); }
      if (s.id === 'combo' && a > .5) this.chain(hx, cx, h); C.drawGun(hx, rd, w, h); main.WO.draw(hx, w, h);
      const shot = G.rec.last, age = shot ? G.rec.t - shot.t : 9; if (age < 6 && shot.r.level > 0) text(hx, `${label('replay')}: WATCH THAT SHOT AGAIN`, cx, h - 20, { align: .5, col: '#fff', col2: GOLD, a: a * Math.min(1, (6 - age) * 2) });
    },
    // Tastenschilder an den Stellen, an denen man drücken soll. Sie stehen links neben der Spur, damit die Vorführfigur frei bleibt. Liegen zwei übereinander, rückt das fernere nach oben.
    marks(hx, w, h, a) {
      const p = G.player.pos, r = G.cam.matrixWorld.elements, set = [], near = q.demo.marks.map(m => { PT.set(m.x - r[0] * 1.5, m.y + (m.code === 'Fire' ? 2 : 1.15), m.z - r[2] * 1.5).project(G.cam); return { m, v: { x: PT.x, y: PT.y, z: PT.z }, d: flat(m, p) }; }).filter(o => o.v.z < 1 && o.d < 24 && o.d > 1.2).sort((a, b) => a.d - b.d);
      for (const { m, v, d } of near) { const x = (v.x * .5 + .5) * w, k = a * clamp((24 - d) / 6) * clamp((d - 1.2) / 1.5); let y = (-v.y * .5 + .5) * h; for (const o of set) if (Math.abs(o.x - x) < 42 && y > o.top - 9) y = o.top - 9; if (k < .05 || x < 8 || x > w - 8 || y < 78 || y > h - 30) continue; set.push({ x, top: y - (m.hold ? 20 : 9) }); hx.globalAlpha = k; if (m.code === 'Fire') mouse(hx, Math.round(x - 7), Math.round(y - 9), 0, inp.m[0]); else { const s = label(m.code === 'Space' ? 'jump' : 'slide'), cw = Math.max(14, Math.ceil(textW(s)) + 8); cap(hx, s, Math.round(x - cw / 2), Math.round(y - 7), inp.k.has(m.code), cw); if (m.hold) text(hx, 'HOLD', x, y - 18, { align: .5, a: k, col: '#fff', col2: ORANGE }); } hx.globalAlpha = 1; }
    },
    // Die drei Teile der Combo leuchten auf, sobald sie im laufenden Versuch gelungen sind
    chain(hx, cx, h) { const b = q.a, on = [b.slid, b.slid && b.jumped && !G.player.ground, !!won || q.shotOk === P.shots && b.slid && b.jumped && !G.player.ground], names = ['SLIDE', 'JUMP', 'SHOOT'], ws = names.map(n => Math.ceil(textW(n, { b: 1 })) + 14); let x = Math.round(cx - (ws.reduce((a, b) => a + b, 0) + 24) / 2); const y = h - 76; names.forEach((n, i) => { box(hx, x, y, ws[i], 17, INK); box(hx, x + 1, y + 1, ws[i] - 2, 15, on[i] ? '#1f8a5c' : '#1d3346'); text(hx, n, x + ws[i] / 2, y + 4, { b: 1, align: .5, col: on[i] ? '#fff' : '#8fa2b8', col2: on[i] ? GREEN : '#8fa2b8' }); x += ws[i]; if (i < 2) { text(hx, '>', x + 6, y + 4, { align: .5, col: '#fff', col2: GOLD }); x += 12; } }); },
  };
}
// Bricht so um, dass kein einzelnes Wort in der letzten Zeile steht
let held = {}; function even(s, w) { if (held.s === s && held.w === w) return held.l; let l = wrap(s, w); const n = l.length; if (n > 1) for (let u = w - 6; u > 60; u -= 6) { const t = wrap(s, u); if (t.length > n) break; l = t; } held = { s, w, l }; return l; }
const PORTAL2 = { ...PORTAL, y: 0 };
