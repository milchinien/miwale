// Gegner mit eigenem Verhalten, zwei bis drei je Welt. Alle kündigen Angriffe mit Marken am Boden an und bewegen sich ruhig und vorhersehbar.
// Modelle: die vorhandenen Goblins, dazu Ausrüstung aus einfachen Formen an den Gelenken.
import * as THREE from 'three'; import { Enemy, KNOCK, SKINS, BIOME_SKIN, dye } from './enemy.js'; import { Builder, propMat } from '../core/assets.js'; import { pickFoe } from '../game/run.js'; import { arc, fits, step } from './walk.js';
const R = (a, b) => a + Math.random() * (b - a), B = (s, l = 'bretter', d = 18) => new Builder('foe-' + s, l, d), geos = {}, geo = (k, f) => geos[k] ||= f().geo(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// ---------- Ausrüstung ----------
const GEAR = {
  shield: () => { const b = B('shield').cyl(.62, .62, .1, 12, '#8f6236', 0, 0, 0, 1.5708); for (const x of [-.36, -.12, .12, .36]) b.box(.2, 1.12 - Math.abs(x) * .7, .05, x > 0 ? '#a37040' : '#7d532c', x, 0, .06); return b.l('metall', 14).add(new THREE.TorusGeometry(.62, .06, 5, 14), '#8d98a5', 0, 0, .04).ico(.17, '#c9d3dc', 0, 0, .12, 0, 1, 1, 1).ico(.06, '#ffd23c', .4, .3, .1, 0).ico(.06, '#ffd23c', -.4, .3, .1, 0).ico(.06, '#ffd23c', .4, -.3, .1, 0).ico(.06, '#ffd23c', -.4, -.3, .1, 0); },
  helm: () => B('helm', 'metall', 14).add(new THREE.SphereGeometry(.24, 9, 5, 0, 6.2832, 0, 1.6), '#8d98a5', 0, .16, 0).box(.05, .16, .06, '#c9d3dc', 0, .16, .23),
  leafhat: () => { const b = B('leafhat', 'laub', 16); for (let i = 0; i < 6; i++) b.box(.2, .04, .36, i % 2 ? '#6f8f3a' : '#8ab048', Math.sin(i * 1.047) * .16, .3, Math.cos(i * 1.047) * .16, .35, i * 1.047, 0); return b.cyl(.02, .05, .2, 5, '#5a3c22', 0, .42, 0); },
  basket: () => B('basket').cyl(.24, .18, .42, 8, '#a37040', 0, .28, -.26).l('rinde').ico(.1, '#a86a2e', .06, .52, -.26, 0).ico(.1, '#8f5a26', -.08, .52, -.2, 0).ico(.1, '#a86a2e', 0, .5, -.36, 0),
  wings: c => () => { const b = B('wings' + c, 'laub', 10); for (const k of [1, -1]) b.box(1.05, .04, .5, c, k * .62, .32, -.12, 0, k * -.25, k * .2).box(.75, .04, .34, c, k * .55, .28, -.42, 0, k * -.5, k * .12); return b; },
  hood: () => B('hood', 'haut', 14).add(new THREE.ConeGeometry(.3, .62, 7, 1, true), '#3a2a6a', 0, .28, -.03, -.12).box(.09, .06, .04, '#e6d0ff', -.09, .16, .2, 0, 0, 0, 2.2).box(.09, .06, .04, '#e6d0ff', .09, .16, .2, 0, 0, 0, 2.2),
  lantern: () => B('lantern', 'metall', 14).cyl(.035, .035, 1, 5, '#5a3c22', 0, -.4, .3, 1.2).box(.05, .3, .05, '#5b6170', 0, -.36, .78).cyl(.2, .24, .08, 6, '#5b6170', 0, -.82, .78).cyl(.17, .17, .34, 6, '#ffe07a', 0, -.62, .78, 0, 0, 0, 2.3).cyl(.05, .24, .16, 6, '#5b6170', 0, -.4, .78),
  pumpkin: () => { const b = B('pumpkinhead', 'haut', 12); for (let i = 0; i < 7; i++) b.ico(.3, i % 2 ? '#ea7a22' : '#d8651a', Math.cos(i * .9) * .2, 0, Math.sin(i * .9) * .2, 0, 1.1, 1, 1); return b.cyl(.05, .08, .22, 5, '#4a6a24', 0, .4, 0).box(.12, .1, .06, '#ffe07a', -.13, .06, .45, 0, 0, .5, 2.2).box(.12, .1, .06, '#ffe07a', .13, .06, .45, 0, 0, -.5, 2.2).box(.3, .07, .06, '#ffe07a', 0, -.13, .46, 0, 0, 0, 2.2); },
  ball: () => { const b = B('ball', 'haut', 10); for (let i = 0; i < 9; i++) b.ico(.62, i % 2 ? '#ea7a22' : '#c9581a', Math.cos(i * .698) * .36, 0, Math.sin(i * .698) * .36, 0, 1.12, 1, 1); return b.cyl(.09, .14, .3, 5, '#4a6a24', 0, .75, 0); },
  mound: () => { const b = B('mound', 'sand', 12); for (let i = 0; i < 7; i++) b.ico(.42, i % 2 ? '#cfab6c' : '#b48e54', Math.cos(i * .9) * .5, .02, Math.sin(i * .9) * .5, .2, .6); return b.ico(.6, '#c29d60', 0, .1, 0, .15, .7); },
  bandage: () => B('bandage', 'binden', 14).cyl(.16, .16, .5, 8, '#e0cf9c', 0, -.44, .12, 1.5708).cyl(.05, .05, .6, 6, '#7a5230', 0, -.44, .12, 1.5708).box(.12, .6, .03, '#efe0b4', .05, -.75, .2, .2),
  scarf: () => B('scarf', 'binden', 14).cyl(.23, .25, .14, 9, '#d8362c', 0, 0, 0).box(.13, .5, .05, '#d8362c', .16, -.18, -.24, .5, .3, 0).box(.13, .42, .05, '#b0261f', -.02, -.14, -.28, .7, 0, 0),
  beanie: () => B('beanie', 'binden', 16).add(new THREE.SphereGeometry(.25, 9, 5, 0, 6.2832, 0, 1.6), '#3d8fd8', 0, .14, 0).cyl(.27, .27, .1, 9, '#ffffff', 0, .15, 0).ico(.1, '#ffffff', 0, .43, 0, .1),
  iceplate: () => B('iceplate', 'metall', 12).cyl(.36, .3, .7, 6, '#9adcff', 0, .28, .02, 0, 0, 0, 1.25).cyl(0, .13, .5, 5, '#d8f4ff', .34, .62, 0, 0, 0, -.6, 1.4).cyl(0, .13, .5, 5, '#d8f4ff', -.34, .62, 0, 0, 0, .6, 1.4).cyl(0, .1, .4, 5, '#d8f4ff', 0, .55, -.3, -.7, 0, 0, 1.4),
  staff: () => B('staff', 'rinde', 14).cyl(.04, .05, 1.5, 6, '#5a3c22', 0, -.4, .3, 1.35).l('haut', 14).ico(.17, '#e8dcc0', 0, -.26, .98, 0, 1, 1.2, 1).box(.06, .06, .05, '#4dff9a', -.06, -.25, 1.14, 0, 0, 0, 2.4).box(.06, .06, .05, '#4dff9a', .06, -.25, 1.14, 0, 0, 0, 2.4),
  cowl: () => B('cowl', 'haut', 14).add(new THREE.ConeGeometry(.31, .5, 7, 1, true), '#24443a', 0, .26, -.04, -.1).cyl(.33, .36, .12, 8, '#1c332c', 0, -.02, 0),
  eye: () => B('eye', 'metall', 12).ico(.3, '#1b2a50', 0, .26, .12, 0, 1, 1, 1).ico(.2, '#7ae8ff', 0, .28, .3, 0, 1, 2.2, 1).ico(.09, '#ffffff', 0, .3, .46, 0, 1, 2.4, 0).cyl(0, .12, .5, 5, '#8f7bff', .26, .5, -.05, 0, 0, -.5, 1.6).cyl(0, .12, .5, 5, '#8f7bff', -.26, .5, -.05, 0, 0, .5, 1.6),
  crater: () => B('crater', 'stein', 12).cyl(.2, .34, .36, 8, '#3a3238', 0, .32, 0).cyl(.16, .16, .08, 8, '#ffb347', 0, .5, 0, 0, 0, 0, 2.3).box(.05, .22, .04, '#ff7a1f', .2, .3, .2, .3, .6, 0, 2).box(.05, .18, .04, '#ff7a1f', -.18, .28, .23, .3, -.6, 0, 2),
  spikes: () => { const b = B('spikes', 'stein', 12); for (let i = 0; i < 7; i++) b.cyl(0, .11, .34, 5, i % 2 ? '#3a2a2c' : '#ff8a2e', Math.cos(i * .9) * .22, .36, Math.sin(i * .9) * .22, Math.sin(i * .9) * .6, 0, -Math.cos(i * .9) * .6, i % 2 ? 1 : 1.7); return b; },
  balloon: () => B('balloon', 'haut', 10).ico(.56, '#ff5a8a', 0, 1.62, 0, 0, 1.18, 1.15, 1).cyl(.02, .09, .12, 6, '#ff8ab0', 0, .96, 0).cyl(.018, .018, 1.1, 4, '#ffffff', 0, .5, 0, 0, 0, 0, 1.2).box(.12, .2, .04, '#ffffff', -.2, 1.9, .44, 0, -.4, .3, 1.5),
  cheeks: () => B('cheeks', 'haut', 12).ico(.2, '#ffc4dc', .24, .04, .24, 0, .9, 1.1, 1).ico(.2, '#ffc4dc', -.24, .04, .24, 0, .9, 1.1, 1).ico(.26, '#ffffff', .16, .36, -.08, .1, .8, 1.1, 1).ico(.24, '#f0e6ff', -.18, .34, -.06, .1, .8, 1.1, 1).ico(.2, '#ffffff', 0, .46, .02, .1, .8, 1.15, 1),
};
const wear = (e, bone, key, o = {}) => { const m = new THREE.Mesh(geo(o.id || key, o.make || GEAR[key]), propMat()); m.castShadow = true; m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); if (o.s) m.scale.setScalar(o.s); (bone ? e.j[bone] : e.g).add(m); return m; };
// ---------- Bausteine für Verhalten ----------
// Abstand halten: weg, wenn der Spieler näher als lo ist, hin, wenn er weiter als hi weg ist
const keep = (e, q, lo, hi) => q.d < lo ? [1, -q.dx / q.d * e.sp, -q.dz / q.d * e.sp] : q.d > hi ? [1, q.dx / q.d * e.sp, q.dz / q.d * e.sp] : [0, 0, 0];
// e.pace: wie schnell der nächste Angriff kommt (Schwierigkeit), die Ansage dauert immer gleich lang
// Angriff ansagen (wait Sekunden) und auslösen, danach kurz verschnaufen. Liefert true, solange der Gegner damit beschäftigt ist.
function cast(e, dt, every, wait, begin, fire) {
  if (e.act) { e.act.t += dt; e.st = 'wind'; e.tm = Math.max(.05, Math.min(.45, wait - e.act.t)); if (e.act.t >= wait) { const a = e.act; e.act = null; e.st = 'rec'; e.tm = .7; e.cd = every; fire?.(a); } return true; }
  if (e.st === 'rec') { if ((e.tm -= dt) <= 0) e.st = 'chase'; return true; }
  if ((e.cd -= dt * (e.pace || 1)) > 0) return false; e.act = { t: 0 }; if (begin?.(e.act) === false) { e.act = null; e.cd = .6; return false; } return true;
}
const mark = (e, m) => { (e.act.marks ||= []).push(m); return m; };
const chase = (e, dt, q) => q.d > e.reach && e.st === 'chase' ? [1, q.dx / q.d * e.sp, q.dz / q.d * e.sp] : (e.melee(dt, q.pl, q.d, q.onAtk), [0, 0, 0]);
const hand = (e, up = 1.6) => ({ x: e.p.x + Math.sin(e.yaw) * .5, y: e.p.y + up * (e.skin.scale || 1), z: e.p.z + Math.cos(e.yaw) * .5 });
const front = (e, d) => d.x * Math.sin(e.yaw) + d.z * Math.cos(e.yaw), still = [0, 0, 0];
const ahead = (e, q, len) => { const x = q.dx / q.d, z = q.dz / q.d; return { x: e.p.x, z: e.p.z, y: e.p.y, dx: x, dz: z, len, src: e }; };
// Ansturm entlang einer Bahn: trifft den Spieler höchstens einmal
function dash(e, q, speed, len, r) { const D = e.run, p = e.p, k = Math.hypot(p.x - D.x, p.z - D.z); D.t += q.dt; if (!D.hit && q.d < r && Math.abs(q.pl.y - p.y) < 1.8) { D.hit = true; q.onAtk(e); } if (k > len || D.t > len / speed + .5 || (e.bump && D.t > .06)) { e.run = null; return null; } return [1, D.dx * speed, D.dz * speed]; }
// Landeplatz auf dem Weg zum Spieler, höchstens far Meter weit und mit Platz für den ganzen Körper. Der Bogen dorthin führt über alles hinweg.
const airtime = (a, b, T, up, h) => Math.max(T * (h / up) ** .75, (Math.abs(b.y - a.y) + 4 * h) / 23, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 20);
function spot(e, q, far, T, up, high) { for (let l = far; l > 1.5; l -= .8) { const x = e.p.x + q.dx / q.d * l, z = e.p.z + q.dz / q.d * l, y = q.world.heightAt(x, z), to = { x, y, z }; if (Math.abs(y - e.p.y) > high || !fits(q.world, x, z, y)) continue; const h = arc(q.world, e.p, to, up, .55, 6.5); if (h) { to.T = airtime(e.p, to, T, up, h); return to; } } return null; }
// Springt sichtbar im Bogen, false: der Weg ist inzwischen versperrt
function leap(e, world, to, T, up, end) { const h = arc(world, e.p, to, up, .55, 8); if (!h) return false; e.hop = { from: { ...e.p }, to, t: 0, T: airtime(e.p, to, T, up, h), up: h, end }; e.st = 'chase'; return true; }
// ---------- Die Gegner ----------
// max: so viele davon gleichzeitig. hint: wird beim ersten Auftritt gezeigt.
export const FOES = {
  // Wald
  shield: { base: 'kobold', name: 'Shield Goblin', hint: 'HIT HIM FROM BEHIND OR WHILE HE STRIKES', hpX: .9, sp: [2, 2.2], turn: 1.35, dmg: 10, reach: 2.1, coins: 2,
    dress(e) { e.shield = wear(e, 'body', 'shield', { y: .28, z: .42 }); wear(e, 'head', 'helm'); e.guard = e.max * 1.6; },
    think: chase, open: (e, d) => e.guard > 0 && front(e, d) > -.2,
    block(e, d, head, crit, o) { if (e.guard <= 0 || e.st !== 'chase' || e.air || e.stun > .5 || front(e, d) > -.25 || d.y < -.75) return null; e.guard -= o.dmg || 20; e.kx += d.x * 1.5; e.kz += d.z * 1.5; e.sv -= 2; if (e.guard > 0) return { label: 'BLOCKED' }; e.shield.visible = false; e.stun = 1; e.hooks.chunks?.(e, ['#8f6236', '#a37040', '#8d98a5']); return { label: 'SHIELD BROKEN', col: ['#fff27a', '#ffb01f'] }; },
    pose(e) { if (!e.shield.visible) return; const low = e.st === 'wind' || e.air ? 1 : 0; e.low = (e.low || 0) + (low - (e.low || 0)) * .25; e.shield.position.set(-.5 * e.low, .28 - .2 * e.low, .42 - .2 * e.low); e.shield.rotation.y = -1.2 * e.low; if (!low && e.st === 'chase') { e.j.al.rotation.set(-1.05, 0, .45); e.j.el.rotation.x = -.7; } } },
  slinger: { base: 'kobold', name: 'Acorn Slinger', hint: 'SHOOT HIS ACORNS OUT OF THE AIR', max: 2, hpX: .75, sp: [2.2, 2.4], dmg: 9, coins: 2,
    dress(e) { wear(e, 'head', 'leafhat'); wear(e, 'body', 'basket'); }, think(e, dt, q) { if (q.d < 2.1 && !e.act) return chase(e, dt, q); if (cast(e, dt, 3.2, .7, () => q.d < 26, () => e.hz.lob(hand(e, 2), q.pl, { kind: 'acorn', src: e, r: 1.9, time: 1.2 }))) return still; return keep(e, q, 8, 15); } },
  glider: { base: 'kobold', name: 'Leaf Glider', hint: 'A LIVING CLAY PIGEON. SHOOT HIM DOWN', max: 2, hpX: .5, sp: [4.6, 5], dmg: 8, coins: 2, fly: 4.4,
    dress(e) { e.wings = wear(e, 'body', 'wings', { id: 'wingsleaf', make: GEAR.wings('#7fae3c') }); wear(e, 'head', 'leafhat'); }, steer: cross, pose: spread,
    drop: (e, q) => { if (q.d < 4) { e.cd = 3.6; e.hz.lob({ ...e.p }, { x: q.pl.x, y: q.pl.y, z: q.pl.z }, { kind: 'acorn', src: e, r: 1.7, time: 1 }); } } },
  // Nachtwald
  blinker: { base: 'kobold', name: 'Night Hopper', hint: 'THE PURPLE CIRCLE SHOWS WHERE HE LANDS', max: 3, hpX: .85, sp: [2.2, 2.4], dmg: 10, hide: '#7a5cd8', coins: 2,
    dress(e) { wear(e, 'head', 'hood'); }, think(e, dt, q) { if (e.act || q.d > 5) { if (cast(e, dt, 3, .85, a => { if (!(a.to = spot(e, q, Math.min(9, q.d - 2.3), .55, 2.6, 12))) return false; mark(e, e.hz.circle({ ...a.to, r: 1.15, wait: .85 + a.to.T, k: 0, soft: 1, good: 1, col: '#b58cff', src: e })); }, a => { if (leap(e, q.world, a.to, .55, 2.6, () => e.hooks.dust?.(a.to))) { e.mx = e.mz = 0; e.hooks.dust?.(e.p); } })) return still; } return chase(e, dt, q); } },
  lamp: { base: 'kobold', name: 'Lantern Keeper', hint: 'HIS LIGHT PROTECTS THE OTHERS. SHOOT THE LANTERN', max: 1, hpX: 1.1, sp: [2, 2.2], dmg: 8, hide: '#6a78c8', coins: 3, parts: [['er', 0, -.62, .78, .3, 0, 'lamp']],
    dress(e) { e.lamp = wear(e, 'er', 'lantern'); wear(e, 'head', 'hood'); e.rays = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, 1).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; e.scene.add(m); return m; }); },
    think(e, dt, q) { const near = e.lamp.visible ? q.all.filter(o => o !== e && !o.prop && !o.boss && Math.hypot(o.p.x - e.p.x, o.p.z - e.p.z) < 9) : []; for (const o of near) o.soakT = .2; e.near = near; if (q.d < 2.1) return chase(e, dt, q); const pal = near[0] || q.all.find(o => o !== e && !o.prop); if (pal && q.d > 7) { const x = pal.p.x - q.dx / q.d * 3 - e.p.x, z = pal.p.z - q.dz / q.d * 3 - e.p.z, l = Math.hypot(x, z); return l > 1.5 ? [1, x / l * e.sp, z / l * e.sp] : still; } return keep(e, q, 9, 14); },
    block(e, d, h, c, o) { if (o.part !== 'lamp' || !e.lamp.visible) return null; e.lamp.visible = false; e.noPart = true; e.hooks.label?.('LIGHTS OUT'); e.hooks.blast?.({ x: e.p.x, y: e.p.y, z: e.p.z }, 6.5, e.max * .9, '#ffe07a'); return { quiet: 1 }; },
    pose(e) { e.j.ar.rotation.set(-1.5, 0, .2); e.j.er.rotation.x = -.2; const a = new THREE.Vector3(0, -.62, .78).applyMatrix4(e.j.er.matrixWorld); e.rays.forEach((m, i) => { const o = e.near?.[i]; m.visible = !!o && e.lamp.visible; if (!m.visible) return; m.position.copy(a); m.lookAt(o.p.x, o.p.y + 1.1, o.p.z); m.scale.z = a.distanceTo(new THREE.Vector3(o.p.x, o.p.y + 1.1, o.p.z)); m.material.opacity = .3 + .12 * Math.sin(e.t * 6); }); }, off(e) { for (const m of e.rays) { e.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } } },
  moth: { base: 'kobold', name: 'Moon Moth', hint: 'STEP OUT OF THE LANE WHEN IT DIVES', max: 2, hpX: .55, sp: [4.2, 4.6], dmg: 10, hide: '#a894e0', coins: 2, fly: 4,
    dress(e) { e.wings = wear(e, 'body', 'wings', { id: 'wingsmoth', make: GEAR.wings('#a99bff') }); wear(e, 'head', 'hood'); }, steer: swoop, pose: spread },
  // Herbst
  roller: { base: 'herbst', name: 'Pumpkin Roller', hint: 'DODGE THE LANE, THEN HIT HIM WHILE HE IS DIZZY', max: 2, hpX: 1.2, sp: [2.3, 2.5], dmg: 13, push: 11, coins: 3,
    dress(e) { wear(e, 'head', 'pumpkin', { y: .2 }); e.ball = wear(e, null, 'ball', { y: .85 }); e.ball.visible = false; },
    think(e, dt, q) { if (e.run) { const v = dash(e, q, 13, 15, 1.5); if (v) return v; e.trip = 1.9; e.st = 'chase'; e.cd = 2.6; return still; } if ((e.act || q.d > 4.5) && cast(e, dt, 9, .95, a => { if (q.d > 17) return false; a.d = { dx: q.dx / q.d, dz: q.dz / q.d }; mark(e, e.hz.lane({ ...ahead(e, q, 15.5), w: 1.15, wait: .95, k: 0, soft: 1 })); }, a => { e.run = { ...a.d, x: e.p.x, z: e.p.z, t: 0 }; e.st = 'chase'; })) return still; return chase(e, dt, q); },
    pose(e, dt) { const on = !!e.run; e.ball.visible = on; e.mesh.visible = !on; if (on) e.ball.rotation.x += dt * 14; } },
  bomber: { base: 'herbst', name: 'Pumpkin Bomber', hint: 'SHOOT THE PUMPKIN ABOVE HIS HEAD', max: 2, hpX: .8, sp: [3.3, 3.5], dmg: 14, coins: 2, parts: [['head', 0, .78, 0, .5, 0, 'bomb']],
    dress(e) { e.bomb = wear(e, 'head', 'pumpkin', { y: .78, s: 1.05 }); },
    think(e, dt, q) { if (e.act || q.d < 3.2) { if (cast(e, dt, 9, 1, () => void mark(e, e.hz.circle({ x: e.p.x, y: e.p.y, z: e.p.z, r: 3.3, wait: 1, k: 1.3, push: 12, src: e, soft: 1 })), () => { e.act = null; e.boomed = true; e.hooks.blast?.({ ...e.p }, 3.6, e.max * .8, '#ff9a3c', { not: e }); e.hooks.kill?.(e); })) return still; } return [1, q.dx / q.d * e.sp, q.dz / q.d * e.sp]; },
    block(e, d, h, c, o) { if (o.part !== 'bomb' || e.boomed) return null; e.boomed = true; e.noPart = true; e.bomb.visible = false; e.hooks.label?.('KABOOM'); e.hooks.blast?.({ ...e.p }, 5, e.max * 1.6, '#ff9a3c'); return { quiet: 1 }; },
    pose(e) { e.j.al.rotation.set(-2.9, 0, -.25); e.j.ar.rotation.set(-2.9, 0, .25); e.j.el.rotation.x = e.j.er.rotation.x = -.1; if (e.act) e.bomb.scale.setScalar(1.05 + Math.sin(e.t * 30) * .12); } },
  // Wüste
  digger: { base: 'mumie', name: 'Sand Digger', hint: 'HE JUMPS OUT OF THE SAND. SHOOT HIM IN THE AIR', max: 3, hpX: .95, sp: [2.8, 3], dmg: 11, coins: 2,
    dress(e) { e.mound = wear(e, null, 'mound'); e.mound.visible = false; e.up = 0; e.under = true; },
    think(e, dt, q) { e.up -= dt; if (e.under) { e.dig = (e.dig || 0) + dt; if (e.act) { e.act.t += dt; if (e.act.t >= .8) { e.act = null; e.under = false; e.up = R(5, 6.5); e.dig = 0; e.toss(11.5); e.stun = .2; e.hooks.dust?.(e.p); } return still; } if (q.d < 3.4 || e.dig > 5) { e.act = { t: 0 }; mark(e, e.hz.circle({ x: e.p.x, y: e.p.y, z: e.p.z, r: 1.8, wait: .8, src: e, push: 8, soft: 1 })); return still; } return [1, q.dx / q.d * 6, q.dz / q.d * 6]; }
      if (e.up <= 0 && !e.air && e.st === 'chase' && q.d > 4) { e.under = true; e.hooks.dust?.(e.p); return still; } return chase(e, dt, q); },
    pose(e) { e.mound.visible = e.under; e.mesh.visible = !e.under; if (e.under) { e.mound.rotation.y = e.t * 2; e.mound.scale.setScalar(1 + Math.sin(e.t * 13) * .07 + (e.act ? e.act.t * .5 : 0)); } } },
  wrapper: { base: 'mumie', name: 'Wrap Caster', hint: 'HIS WRAP PULLS YOU IN. LEAVE THE LANE', max: 2, hpX: .9, sp: [2, 2.2], dmg: 9, coins: 2,
    dress(e) { wear(e, 'er', 'bandage'); }, think(e, dt, q) { if (q.d < 2.2 && !e.act) return chase(e, dt, q); if (cast(e, dt, 4, .95, a => { if (q.d > 17) return false; a.d = { dx: q.dx / q.d, dz: q.dz / q.d }; mark(e, e.hz.lane({ ...ahead(e, q, 16), w: .95, wait: .95, k: .5, push: 0, soft: 1, catch: pl => { const x = e.p.x - pl.pos.x, z = e.p.z - pl.pos.z, l = Math.hypot(x, z) || 1; pl.vel.x = x / l * 15; pl.vel.z = z / l * 15; pl.vel.y = 6; pl.ground = false; pl.rail = null; } })); }, a => e.hooks.line?.(hand(e, 1.2), { x: e.p.x + a.d.dx * 16, y: e.p.y + 1.1, z: e.p.z + a.d.dz * 16 }, '#efe0b4'))) return still; return keep(e, q, 7, 13); } },
  // Schnee
  skater: { base: 'eis', name: 'Ice Skater', hint: 'HE CIRCLES YOU, THEN RACES THROUGH', max: 2, hpX: .75, sp: [5.4, 5.8], dmg: 10, push: 9, coins: 2,
    dress(e) { wear(e, 'head', 'beanie'); wear(e, 'body', 'scarf', { y: .55 }); },
    think(e, dt, q) { e.iced = true; if (e.run) { const v = dash(e, q, 15, 17, 1.35); if (v) return v; e.cd = 3.6; return still; } if (q.d < 17 && cast(e, dt, 9, .8, a => { a.d = { dx: q.dx / q.d, dz: q.dz / q.d }; mark(e, e.hz.lane({ ...ahead(e, q, 17), w: 1.05, wait: .8, k: 0, soft: 1 })); }, a => { e.run = { ...a.d, x: e.p.x, z: e.p.z, t: 0 }; e.st = 'chase'; e.mx = a.d.dx * 12; e.mz = a.d.dz * 12; })) return still; const r = (q.d - 9) * .5, x = q.dx / q.d, z = q.dz / q.d; return [1, z * e.sp * e.side + x * r, -x * e.sp * e.side + z * r]; } },
  bowler: { base: 'eis', name: 'Snow Bowler', hint: 'JUMP OVER THE SNOWBALL OR SHOOT IT', max: 2, hpX: .9, sp: [2.1, 2.3], dmg: 12, coins: 2,
    dress(e) { wear(e, 'head', 'beanie'); wear(e, 'body', 'basket'); }, think(e, dt, q) { if (q.d < 2.1 && !e.act) return chase(e, dt, q); if (cast(e, dt, 3.8, .85, a => { if (q.d > 24) return false; a.d = { dx: q.dx / q.d, dz: q.dz / q.d }; mark(e, e.hz.lane({ ...ahead(e, q, 24), w: 1, wait: .85, k: 0, soft: 1 })); }, a => e.hz.orb({ kind: 'snow', roll: 1, size: .45, r: .45, grow: .32, x: e.p.x + a.d.dx, y: e.p.y + .5, z: e.p.z + a.d.dz, vx: a.d.dx * 10, vz: a.d.dz * 10, life: 2.6, src: e, push: 10, col: '#e8f4ff' }))) return still; return keep(e, q, 9, 16); } },
  frost: { base: 'eis', name: 'Frost Shell', hint: 'FOUR HITS BREAK THE ICE', max: 2, hpX: .9, sp: [1.9, 2.1], dmg: 13, coins: 3,
    dress(e) { e.ice = 4; e.plate = wear(e, 'body', 'iceplate'); wear(e, 'head', 'iceplate', { s: .62, y: -.02 }); }, think: chase,
    block(e, d, head, crit, o) { if (e.ice <= 0) return null; if (o.shot === e.lastShot) return { quiet: 1 }; e.lastShot = o.shot; e.ice -= crit || head ? 2 : 1; e.sv -= 4; e.plate.scale.setScalar(.7 + e.ice * .075); e.hooks.chunks?.(e, ['#d8f4ff', '#9adcff'], e.ice > 0 ? 5 : 22); if (e.ice > 0) return { label: `ICE ${e.ice}`, col: ['#ffffff', '#8fe4ff'] }; e.plate.visible = false; e.j.head.children.forEach(c => { if (c.isMesh) c.visible = false; }); e.stun = .9; return { label: 'SHATTERED', col: ['#ffffff', '#4fd8ff'] }; } },
  // Gruft
  rattle: { base: 'skelett', name: 'Rattlebones', hint: 'SHOOT THE BONES BEFORE HE GETS UP AGAIN', max: 3, hpX: .7, sp: [2.7, 2.9], dmg: 10, coins: 2,
    think: chase, tick(e, dt) { if (!(e.pile > 0)) return; if ((e.pile -= dt) <= 0) { e.hp = Math.max(e.hp, e.max * .6); e.age = 0; e.trip = 0; } else { e.trip = .3; e.stun = 0; } },
    // Zwei oder mehr Tricks auf einmal erledigen ihn sofort
    cheat(e, list, crit) { if (e.risen || list.filter(t => t.id !== 'first').length >= 2 || crit === 2) return; e.risen = true; e.hp = Math.max(1, e.max * .05); e.pile = 3.4; e.trip = .3; e.hooks.label?.('NOT DEAD YET'); e.hooks.chunks?.(e, ['#e8dcc0', '#cdbb98'], 8); },
    pose(e) { if (!(e.pile > 0)) return; const j = e.j, k = e.pile < .5 ? 1 - e.pile * 2 : 0, s = Math.sin(e.t * 28) * (e.pile < 1.1 ? .12 : 0); e.g.rotation.x = 0; j.body.position.y = .3 + k * .5; j.body.rotation.set(1.35 * (1 - k) + s, 0, .3); j.ll.position.y = j.lr.position.y = .22 + k * .5; j.ll.rotation.x = -1.4 * (1 - k); j.lr.rotation.x = 1.3 * (1 - k); j.al.rotation.set(-1.4, 0, -.9); j.ar.rotation.set(-1, 0, 1.1); j.head.rotation.set(-1 + s, .6, 0); }, limp: 1 },
  caller: { base: 'skelett', name: 'Skull Caller', hint: 'HIS SKULLS FOLLOW YOU. SHOOT THEM', max: 1, hpX: .9, sp: [2, 2.2], dmg: 10, coins: 3,
    dress(e) { wear(e, 'er', 'staff'); wear(e, 'head', 'cowl'); }, think(e, dt, q) { if (q.d < 2.1 && !e.act) return chase(e, dt, q); if (cast(e, dt, 4.4, .9, () => q.d < 30, () => { for (const k of [1, -1]) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); e.hz.orb({ kind: 'skull', x: e.p.x + c * k * .9, y: e.p.y + 2.4, z: e.p.z - s * k * .9, vx: s * 3.6 + c * k * 2.4, vy: .8, vz: c * 3.6 - s * k * 2.4, home: 1.25, homeT: 5, life: 7, r: .42, src: e, col: '#4dff9a' }); } })) return still; return keep(e, q, 11, 18); } },
  // Kristallhöhle
  split: { base: 'geist', name: 'Split Slime', hint: 'IT SPLITS IN TWO', max: 2, hpX: 1.3, sp: [2.5, 2.7], dmg: 11, scale: 1.35, coins: 2, think: chase, onDeath(e) { for (const k of [1, -1]) e.hooks.spawn?.('mini', { x: e.p.x + Math.cos(e.yaw) * k * .8, y: e.p.y, z: e.p.z - Math.sin(e.yaw) * k * .8 }, e.max * .3, k); } },
  mini: { base: 'geist', name: 'Mini Slime', max: 0, hpX: 1, sp: [3.2, 3.5], dmg: 6, scale: .8, coins: 1, think: chase },
  beamer: { base: 'geist', name: 'Prism Eye', hint: 'WHEN THE BEAM STOPS FOLLOWING YOU, STEP ASIDE', max: 2, hpX: .8, sp: [2, 2.2], dmg: 14, hide: '#f07ac8', coins: 3,
    dress(e) { wear(e, 'head', 'eye', { y: -.1 }); }, think(e, dt, q) { if (cast(e, dt, 3.6, 1.55, a => { if (q.d > 26) return false; const aim = () => { const x = e.last?.x ?? q.pl.x, z = e.last?.z ?? q.pl.z, l = Math.hypot(x - e.p.x, z - e.p.z) || 1; return a.d = { x: e.p.x, z: e.p.z, dx: (x - e.p.x) / l, dz: (z - e.p.z) / l }; }; mark(e, e.hz.lane({ ...ahead(e, q, 26), w: .5, wait: 1.5, soft: 1, tall: 3, follow: aim, lock: .68 })); aim(); }, a => e.hooks.line?.(hand(e, .9), { x: e.p.x + a.d.dx * 26, y: e.p.y + .9, z: e.p.z + a.d.dz * 26 }, '#7ae8ff', 1))) { e.last = { x: q.pl.x, z: q.pl.z }; return still; } return keep(e, q, 9, 17); } },
  // Vulkan
  hopper: { base: 'schleim', name: 'Magma Hopper', hint: 'SHOOT IT WHILE IT JUMPS', max: 3, hpX: .9, sp: [2.2, 2.4], dmg: 11, hide: '#ff5a1c', coins: 2,
    dress(e) { wear(e, 'head', 'spikes', { y: -.08 }); }, think(e, dt, q) { if (e.act || q.d > 2.2) { if (cast(e, dt, 2, .6, a => { if (!(a.to = spot(e, q, Math.min(10, q.d), .9, 3.4, 9))) return false; mark(e, e.hz.circle({ ...a.to, r: 2, wait: .6 + a.to.T, src: e, push: 6, soft: 1 })); }, a => leap(e, q.world, a.to, .9, 3.4, () => { e.hz.puddle({ ...a.to, r: 1.7, life: 3, src: e, k: .6, push: 0 }); e.hooks.dust?.(a.to); }))) return still; } return chase(e, dt, q); } },
  spitter: { base: 'glut', name: 'Lava Spitter', hint: 'STAND BETWEEN THE THREE FIREBALLS', max: 2, hpX: .85, sp: [2.1, 2.3], dmg: 9, coins: 2,
    dress(e) { wear(e, 'head', 'crater'); }, think(e, dt, q) { if (q.d < 2.1 && !e.act) return chase(e, dt, q); if (cast(e, dt, 3.3, .75, () => q.d < 24, () => { const a = Math.atan2(q.dx, q.dz), h = hand(e, 1.5), v = 9, up = (q.pl.y + 1 - h.y) / Math.max(4, q.d) * v; for (const k of [-.32, 0, .32]) e.hz.orb({ kind: 'fire', ...h, vx: Math.sin(a + k) * v, vy: up, vz: Math.cos(a + k) * v, r: .36, life: 3.2, src: e, col: '#ff9a3c' }); })) return still; return keep(e, q, 8, 15); } },
  // Himmel
  balloon: { base: 'kobold', name: 'Balloon Goblin', hint: 'POP THE BALLOON', max: 2, hpX: .9, sp: [2, 2.3], dmg: 9, hide: '#c86a9a', coins: 2, fly: 4.8, parts: [['head', 0, 1.72, 0, .62, 0, 'balloon']],
    dress(e) { e.bal = wear(e, 'head', 'balloon', { y: .1 }); }, steer(e, dt, q) { const [m, x, z] = keep(e, q, 7, 12); if (cast(e, dt, 2.8, .7, () => q.d < 24, () => { const h = hand(e, .9), y = q.pl.y + 1 - h.y, l = Math.hypot(q.d, y); e.hz.orb({ kind: 'dart', ...h, vx: q.dx / l * 12, vy: y / l * 12, vz: q.dz / l * 12, r: .3, life: 3, src: e, col: '#ff6ac0' }); })) return [0, 0]; return [x, z]; },
    block(e, d, h, c, o) { if (o.part !== 'balloon' || !e.fly) return null; e.fly = 0; e.noPart = true; e.bal.visible = false; e.act = null; e.vy = 1; e.down = true; e.air = true; e.hooks.label?.('POP'); return { quiet: 1 }; },
    think(e, dt, q) { if (e.down && !e.air) { e.down = false; e.trip = 2.3; } return chase(e, dt, q); }, pose(e) { if (!e.fly) return; e.j.al.rotation.set(-2.8, 0, -.2); e.j.ll.rotation.x = Math.sin(e.t * 2) * .3; e.j.lr.rotation.x = -Math.sin(e.t * 2 + .6) * .3; e.g.rotation.z = Math.sin(e.t * 1.6) * .09; } },
  puffer: { base: 'schleim', name: 'Cloud Puffer', hint: 'GET OUT OF THE CONE OR FLY FAR', max: 2, hpX: 1.1, sp: [2.1, 2.3], dmg: 6, hide: '#d2d8f5', scale: 1.2, coins: 2,
    dress(e) { wear(e, 'head', 'cheeks', { y: -.05 }); }, think(e, dt, q) { if (cast(e, dt, 3.4, .95, () => q.d < 13 && void mark(e, e.hz.cone({ x: e.p.x, y: e.p.y, z: e.p.z, yaw: Math.atan2(q.dx, q.dz), ang: .42, r: 13, wait: .95, src: e, push: 19, k: .6, soft: 1, col: '#9f7bff' })), () => e.hooks.gust?.(e))) return still; return keep(e, q, 5, 10); },
    pose(e) { if (e.act) { const k = 1 + e.act.t * .35; e.g.scale.x *= k; e.g.scale.z *= k; } } },
};
export const WORLD_FOES = { wald: ['shield', 'slinger', 'glider'], nacht: ['blinker', 'moth', 'lamp'], herbst: ['roller', 'bomber'], wueste: ['digger', 'wrapper'], schnee: ['skater', 'bowler', 'frost'], gruft: ['rattle', 'caller'], kristall: ['split', 'beamer'], vulkan: ['hopper', 'spitter'], himmel: ['balloon', 'puffer'] };
// Flug quer über den Spieler: gerade Bahn, weite ruhige Kurve, zurück
function glide(e, dt, q) { const want = Math.atan2(q.dx, q.dz); e.head ??= want; const past = Math.sin(e.head) * q.dx + Math.cos(e.head) * q.dz < 0, w = e.turnT > 0 ? 3.2 : 1.3; e.turnT = (e.turnT || 0) - dt; if (!past || q.d > 11 || w > 2) e.head += Math.max(-w * dt, Math.min(w * dt, wrap(want - e.head))); return [Math.sin(e.head) * e.sp, Math.cos(e.head) * e.sp]; }
function cross(e, dt, q) { if ((e.cd -= dt * (e.pace || 1)) <= 0) e.def.drop(e, q); return glide(e, dt, q); }
// Wie cross, sticht aber alle paar Sekunden entlang einer Bahn herab
function swoop(e, dt, q) {
  if (e.run) { const D = e.run; D.t += dt; e.low = Math.max(0, Math.sin(Math.min(1, D.t / 1.25) * Math.PI)); if (!D.hit && q.d < 1.4 && Math.abs(e.p.y - q.pl.y) < 2) { D.hit = true; q.onAtk(e); } if (D.t > 1.25) { e.run = null; e.low = 0; e.cd = 3.4; } return [D.dx * 13, D.dz * 13]; }
  if (e.act) { const A = e.act; A.t += dt; e.st = 'wind'; e.tm = .2; if (A.t > .9) { e.head = Math.atan2(A.dx, A.dz); e.run = { dx: A.dx, dz: A.dz, t: 0 }; e.act = null; e.st = 'chase'; } return [0, 0]; }
  if ((e.cd -= dt * (e.pace || 1)) <= 0 && q.d < 14 && q.d > 5) { e.act = { t: 0, dx: q.dx / q.d, dz: q.dz / q.d }; mark(e, e.hz.lane({ ...ahead(e, q, 16.5), y: q.pl.y, w: 1.05, wait: .9, k: 0, soft: 1 })); }
  return glide(e, dt, q);
}
function spread(e) { const j = e.j, f = Math.sin(e.t * 5) * .2; j.al.rotation.set(-.2, 0, -1.35 - f); j.ar.rotation.set(-.2, 0, 1.35 + f); j.ll.rotation.x = .5; j.lr.rotation.x = .6; j.kl.rotation.x = j.kr.rotation.x = .3; e.g.rotation.x = .75; e.wings.scale.set(1, 1, 1); e.wings.rotation.z = f * .5; e.g.position.y -= .5; }

for (const [key, d] of Object.entries(FOES)) { const base = SKINS[d.base], { think, tick, block, dress, steer, pose, cheat, onDeath, open, off, drop, ...v } = d; SKINS[key] = { ...base, ...v, foe: key, model: base.model, hits: d.parts ? [...base.hits, ...d.parts] : base.hits, gibs: d.hide ? [d.hide, '#322522', d.hide, '#e7d2ab', d.hide] : base.gibs }; }
export class Foe extends Enemy {
  constructor(scene, x, y, z, hp, key, hz, hooks = {}) {
    super(scene, x, y, z, hp, key); this.key = key; this.def = FOES[key]; this.hz = hz; this.hooks = hooks; this.fly = this.skin.fly || 0; this.cd = R(1.2, 2.4); this.act = this.run = this.hop = null; dye(this.mat, this.skin); this.def.dress?.(this); if (this.fly) { this.p.y = y + this.fly; this.air = true; }
  }
  think(dt, pl, d, dx, dz, mode, onAtk, world, all) { if (mode !== 'angriff' || !this.hz) return super.think(dt, pl, d, dx, dz, mode, onAtk); return this.def.think(this, dt, { pl, d, dx, dz, onAtk, world, all, dt }); }
  block(d, head, crit, o) { return this.def.block?.(this, d, head, crit, o); }
  open(d) { return !!this.def.open?.(this, d); }
  cheat(list, crit) { this.def.cheat?.(this, list, crit); }
  onDeath() { this.hz?.clear(this); if (!this.boomed) this.def.onDeath?.(this); }
  // Angefangenen Angriff abbrechen, die Marken verschwinden
  drop() { for (const m of this.act?.marks || []) this.hz.end(m); if (this.act) this.cd = 1.4; this.act = this.run = null; }
  react(d, power, head) { if (power > .4 && this.act && !this.under) { this.drop(); this.st = 'chase'; this.tm = 0; } super.react(d, power, head); if (this.fly) this.vy = 0; }
  toss(up, x, z) { if (this.fly) { this.stun = .8; return; } if (this.under) return; super.toss(up, x, z); }
  ray(o, d, pad, far) { return this.under ? null : super.ray(o, d, pad, far); }
  spheres() { const l = super.spheres(); return this.noPart ? l.filter(s => !s.part) : l; }
  update(dt, pl, world, mode, all, onAtk) {
    this.def.tick?.(this, dt);
    if (this.hop) { const H = this.hop, p = this.p, u = Math.min(1, (H.t += dt) / H.T); this.age += dt; this.t += dt; this.air = u < 1; for (const k of ['x', 'y', 'z']) p[k] = H.from[k] + (H.to[k] - H.from[k]) * u; p.y += H.up * 4 * u * (1 - u); this.sq = .18 * Math.cos(u * 6.28); if (u >= 1) { this.hop = null; this.sv = -8; this.bv += 14; this.vy = 0; H.end?.(); } return; }
    if (!this.fly) return super.update(dt, pl, world, mode, all, onAtk);
    const p = this.p, dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz) || 1; this.age += dt; this.t += dt; this.stun -= dt; this.gong = (this.gong || 0) - dt; this.soak = (this.soakT = (this.soakT || 0) - dt) > 0 ? .45 : 1; let v = [0, 0]; if (mode === 'angriff' && this.hz && this.age > .45 && this.stun <= 0) v = this.def.steer(this, dt, { pl, d, dx, dz, onAtk, world, all, dt }); if (d > 18 && !this.run) { const k = 1 + Math.min(.7, (d - 18) / 12); v = [v[0] * k, v[1] * k]; }
    if (!this.fly) return; const q = 1 - Math.exp(-(this.run ? 7 : 2.4) * dt); this.mx += (v[0] - this.mx) * q; this.mz += (v[1] - this.mz) * q; this.kx *= Math.exp(-5 * dt); this.kz *= Math.exp(-5 * dt); { const l = Math.hypot(this.kx, this.kz); if (l > KNOCK) { this.kx *= KNOCK / l; this.kz *= KNOCK / l; } } const hit = step(world, p, (this.mx + this.kx * .5) * dt, (this.mz + this.kz * .5) * dt, { r: .6, side: this.side, fly: true });
    // Höhe folgt dem Gelände sanft und schaut etwas voraus. Vor einer Wand steigt er darüber oder dreht zum Spieler um, hindurch geht es nie.
    let rise = -1e9; if (hit && !hit.tree) { const l = Math.hypot(this.mx, this.mz) || 1, top = Math.max(world.heightAt(p.x + this.mx / l * 1.2, p.z + this.mz / l * 1.2), world.heightAt(p.x - hit.x * 1.2, p.z - hit.z * 1.2)); if (top < pl.y + 10) rise = top + 1.4; else this.turnT = 1; }
    const g = Math.max(world.heightAt(p.x, p.z), world.heightAt(p.x + this.mx * .5, p.z + this.mz * .5)), over = g > pl.y + 9 ? pl.y : g < pl.y - 9 ? pl.y : g, want = Math.max(over + this.fly - (this.low || 0) * (this.fly - .5), pl.y + this.fly * (1 - (this.low || 0)) - 1.5, rise) + Math.sin(this.t * 1.8) * .25, dy = (want - p.y) * (1 - Math.exp(-(this.run ? 9 : 2.6) * dt)), top = (this.run ? 15 : 7) * dt; p.y += Math.max(-top, Math.min(top, dy)); const h = world.heightAt(p.x, p.z) + .4; if (p.y < h) p.y = Math.min(h, p.y + 16 * dt);
    const face = this.def.steer === cross || this.def.steer === swoop ? Math.atan2(this.mx, this.mz) : Math.atan2(dx, dz); if (Math.hypot(this.mx, this.mz) > .5 || face) this.yaw += wrap(face - this.yaw) * (1 - Math.exp(-5 * dt)); this.air = true; this.vy = 0; this.go = .2;
    this.sv += (-this.sq * 420 - this.sv * 17) * dt; this.sq = Math.max(-.45, Math.min(.35, this.sq + this.sv * dt)); this.hv += (-this.hx * 260 - this.hv * 13) * dt; this.hx = Math.max(-.9, Math.min(.6, this.hx + this.hv * dt)); this.ghost += (this.hp - this.ghost) * Math.min(1, dt * 5);
  }
  pose(rdt) { super.pose(rdt); const K = this.skin; if (!K.pose) { this.g.rotation.x = this.g.rotation.z = 0; if (K.scale) this.g.scale.multiplyScalar(K.scale); const T = this.trip; if (T > 0 && !this.def.limp && !this.fly) { const f = this.fall = Math.min(1, (this.tripMax ||= T, (this.tripMax - T) * 6), T * 4); this.g.rotation.x = 1.35 * f; this.g.position.y += .32 * f; const s = Math.sin(this.t * 18) * .4 * f; this.j.ll.rotation.x = s; this.j.lr.rotation.x = -s; } else { this.fall = 0; this.tripMax = 0; } }
    for (const k of ['ll', 'lr', 'body']) if (this.def.limp && !(this.pile > 0) && this.j[k]) { if (k !== 'body') this.j[k].position.y = .875; else this.j[k].rotation.z = 0; } this.def.pose?.(this, rdt); }
  remove() { this.def.off?.(this); super.remove(); }
}
// Gewöhnlicher Gegner oder einer mit eigenem Verhalten
export const makeFoe = (scene, p, hp, key, hz, hooks) => FOES[key] ? new Foe(scene, p.x, p.y, p.z, hp, key, hz, hooks) : new Enemy(scene, p.x, p.y, p.z, hp, key);
// Etwa die Hälfte sind Gegner der Welt. In der ersten Woche kommt jeden Tag höchstens eine neue Art dazu.
export function pickWorldFoe(week, day, wave, biome, alive, rnd = Math.random) {
  const list = WORLD_FOES[biome] || [], known = week ? list.length : Math.min(list.length, day === 1 && wave < 2 ? 0 : day), n = k => alive.filter(e => e.key === k).length, open = list.slice(0, known).filter(k => n(k) < (FOES[k].max ?? 2));
  if (open.length && alive.filter(e => e.key).length < 5 && rnd() < .55) return open[Math.floor(rnd() * open.length)];
  return pickFoe(week * 2 + (day > 2), wave, biome, BIOME_SKIN[biome], alive, rnd);
}
