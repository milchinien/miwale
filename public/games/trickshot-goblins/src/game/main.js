// Das Spiel: Lager als Hauptmenü und Run in Wochen. Tag 1-5 Kampfräume mit Wellen und Ziel, Tag 6 Shop, Tag 7 Boss, dann die nächste Welt.
import * as THREE from 'three'; import { Retro } from '../core/retro.js'; import { Input, Player } from '../core/player.js'; import { text, textW, wrap, fitHud } from '../core/font.js'; import { initAudio, sfx, setVolume, setMix, say as speak } from '../core/audio.js'; import { forTricks } from '../core/voice.js';
import { topRow, hpBar, radar, clock, icon, dayTrack, frame as stoneFrame } from '../core/hud.js'; import { randomSeed } from '../core/rng.js'; import { BIOMES } from '../maps/biomes.js'; import { buildWorld, lightScene, drawMap } from '../maps/build3d.js';
import { TIERS, GENERAL } from '../fps/config.js'; import { guns } from '../fps/arsenal.js'; import { Weapon } from '../fps/weapon.js'; import { fits, regroup } from '../fps/walk.js'; import { Effects } from '../fps/fx.js'; import { createCombat } from '../fps/combat.js'; import { Recorder } from '../fps/record.js'; import { Replay } from '../fps/replay.js'; import { Style, RANKS } from '../fps/style.js'; import { fancy } from '../fps/tricklist.js';
import { DAYS, SHOP_DAY, BOSS_DAY, ROOMS, RARITY, LEAST, goalFor, biomeFor, genFor, doors, makeWorld, WAVE_CAP, waveSize, waveLimit, guardSize, foeHp, bossHp, foeDmg, chestPrice, rollRarity, BOOSTS, BOOST_RARITY, rollBoosts, boostChoices, boostSum, boostLabel } from './run.js';
import { ITEMS, LOCKED, itemInfo, count, rollItem, price, rerollPrice, shopOffers, perks, CATS, OFFERS } from './items.js'; import { BOOK, FLAME, SAVED, SHOP, shopRoom, arenaRoom, LOBBY, HALL, lobbyRoom, gunSpot, abilitySpot } from './rooms.js'; import { Target, shopStone, itemMesh, gunDisplay, abilityDisplay } from './props.js'; import { ABILITIES, HOOK_RANGE, LOBBY_COOL, UPPERCUT, FOCUS, Charge } from './abilities.js';
import { makeChest, makePortal } from '../core/assets.js'; import { OUT } from '../maps/mapdata.js'; import { MAX_FOES } from '../fps/config.js'; import { Boss, bossFor, clash, STAGGER } from './boss.js'; import { BOSSES } from './bosses.js'; import { createWorlds } from './worlds.js'; import { Book } from './book.js'; import { LOOKS, trophies, bookStand, goldenGoblin, throneRoom } from './hall.js'; import { ChestStage } from './chest.js'; import { BoostMenu } from './boost.js';
import { createTraining } from './training.js'; import { LEVELS, lesson, lessonRoom } from './lessons.js'; import { campStage, altar } from './camp.js'; import { Menu } from './menu.js'; import { loading } from './loading.js'; import { Flyby } from './flyby.js'; import { schoolRoom, AT } from './school.js'; import { createTutorial } from './tutorial.js'; import { makeTabs, defaults, clean, keyMap, label } from './settings.js';
import { LEVELS as HEATS, TRIALS, RANKS as FLAME_RANKS, REFILL, cleanTrial, cleanRanks, flames, effects, rankFor, award, playerRank, count as flameCount } from './flames.js'; import { pyre, medal } from './pyre.js'; import { RUN_KEY, pack, unpack, leaveFight, revive, place as savedAt } from './saverun.js';

const $ = id => document.getElementById(id), R = (a, b) => a + Math.random() * (b - a), KEY = 'trickshot-goblins-v1';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TABS = makeTabs(calm), S = { ...defaults(TABS), weapon: 'G17', ability: 'hook', record: null, seen: {}, log: null, free: false, asked: false, taught: false, trial: null, ranks: null };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY))); } catch {}
clean(S, TABS); S.trial = cleanTrial(S.trial); S.ranks = cleanRanks(S.ranks, { gun: guns.map(g => g.id), ability: Object.keys(ABILITIES) });
// Spielerrang und Worte für die Flammen eines Runs
const myRank = () => playerRank(S.ranks, guns.length + Object.keys(ABILITIES).length), heat = n => `${flameCount(n)}, ${FLAME_RANKS[rankFor(n)].name}`;
// Trickbuch: Fortschritt über alle Runs. Wer beim ersten Start schon etwas ausgerüstet hat, behält es.
const first = !S.log, book = new Book(S.log, () => S.free); S.log = book.l; if (first) { book.keep('gun', S.weapon); book.keep('ability', S.ability); }
const own = () => { LOCKED.clear(); for (const id of book.locked('item')) LOCKED.add(id); if (!ABILITIES[S.ability] || !book.has('ability', S.ability)) S.ability = 'hook'; if (!book.has('gun', S.weapon)) S.weapon = 'G17'; }; own();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
// Der gespeicherte Run, höchstens einer. Er bleibt, bis er zu Ende ist oder ein neuer beginnt.
let saved = null; try { saved = unpack(JSON.parse(localStorage.getItem(RUN_KEY)), { gun: guns.map(g => g.id), ability: Object.keys(ABILITIES) }); } catch {}
const store = q => { saved = q; try { q ? localStorage.setItem(RUN_KEY, JSON.stringify(q)) : localStorage.removeItem(RUN_KEY); } catch {} };

const retro = new Retro(document.body), hud = $('hud'), hx = hud.getContext('2d'), cam = new THREE.PerspectiveCamera(78, 1, .08, 900), wep = new Weapon(), inp = new Input(retro.canvas), mini = document.createElement('canvas');
document.body.prepend(retro.canvas);
const cfg = { g: Object.fromEntries(GENERAL.map(k => [k[0], k[5]])), t: Object.fromEntries(Object.entries(TIERS).map(([k, t]) => [k, { ...t.v }])), force: 'auto' };
const BASE = { ...cfg.g };
const ZONE = 5, G = { cam, wep, inp, retro, cfg, slots: true, label, enemies: [], corpses: [], time: 0, safe: true, listTop: 90 }, C = createCombat(G), { P, X, TR, CH } = C;
let state = 'load', run, W, dying = 0, banner = null, shadowT = 0; const stage = new ChestStage(), menu = new BoostMenu(), FLY = new Flyby(calm);
// Eigene Gegner, Gefahren und Trick-Elemente der Welten (worlds.js)
const WO = createWorlds(G, C, { seen: S.seen, save: () => save(), say: (...a) => say(...a), puff: (p, kind = 'kobold') => puff(p, kind), lost: () => { if (W.room.type === 'hunt' && !W.done) W.obj.spawned--; } }); G.onStunt = s => WO.onStunt(s); G.onParry = () => book.add('shotdown');
// Trainingsraum im Lager und seine Lektionen (training.js)
const LES = createTraining(G, C, { S, save: () => save(), W: () => W, WO, say: (...a) => say(...a), puff: (...a) => puff(...a), light: (...a) => light(...a), marker: (...a) => marker(...a), near: () => findNear(), banner: (...a) => drawBanner(...a), abilityHud: (...a) => abilityHud(...a), sheet: () => sheet(true), open: id => train(id), camp: () => toCamp(HALL.at), learn: () => learn(), basics: () => S.taught });
// Geschaffte Herausforderungen melden und gleich speichern
function news() { for (const q of book.news.splice(0)) { WO.card('CHALLENGE DONE', q.gives[2].toUpperCase(), q.gives[0] === 'gun' ? 'WAITING FOR YOU IN THE ARMORY' : q.gives[0] === 'ability' ? 'WAITING FOR YOU AT THE SHRINE' : q.gives[0] === 'item' ? 'NOW IN CHESTS AND AT THE TRADER' : q.gives[0] === 'camp' ? 'LOOK AROUND THE CAMP' : 'FROM YOUR NEXT RUN ON', '#ffd23c'); sfx.jingle(2); speak('challenge', { at: .5 }); own(); save(); } }

// ---------- Welt ----------
function beam(color, p) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 70, 8, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(p.x, p.y + 38, p.z); G.scene.add(m); return m;
}
function loadRoom(room) {
  const was = W?.side; G.mode = undefined; LES.clear();
  for (const e of [...G.enemies, ...G.corpses.map(c => c.e)]) e.remove(); G.enemies.length = G.corpses.length = 0; WO.clear();
  G.world?.dispose(); if (W) { W.sun.dispose(); for (const o of W.beams) { o.geometry.dispose(); o.material.dispose(); } if (W.zone) W.zone.mesh.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); }
  C.S.clear(); run.room = room; P.cool = 0; X.away = null; CH.clear(); const { kind, type, week, day } = room, biome = kind === 'learn' ? 'wald' : kind === 'lesson' ? lesson(room.id).biome : biomeFor(run.seed, week), bio = BIOMES[biome], key = `${run.seed}-${week}-${day}-${type}`, gen = kind === 'fight' ? genFor(run.seed, week, day, type) : { biome, name: kind === 'shop' ? 'The Trader' : kind === 'lobby' ? 'Camp' : kind === 'learn' ? 'Tutorial' : kind === 'lesson' ? lesson(room.id).name.join(' ') : type === 'king' ? 'Throne Room' : 'Boss Arena' };
  const map = kind === 'fight' ? makeWorld(gen, key) : kind === 'shop' ? shopRoom(key) : kind === 'learn' ? schoolRoom(key) : kind === 'lesson' ? lessonRoom(key, room.id) : kind === 'lobby' ? lobbyRoom(key, guns.length, Object.keys(ABILITIES).length, ['shroom', 'rail', 'skeet', 'statue'].filter(id => book.has('camp', id)), LOOKS.length, LES.count) : arenaRoom(key, type === 'king' ? 'king' : biome);
  if (kind === 'shop') map.solids.push({ x: map.mid + 8.6, y: 0, z: SHOP.stone, r: .8, h: 1.6 });
  const gifts = rollBoosts(`${run.seed}-${week}-${day}`, week, map.boosts.length); map.boosts.forEach((b, i) => { b.boost = gifts[i]; });
  G.world = buildWorld(map, bio, { density: kind === 'fight' ? .85 : .3, portal: false }); G.scene = new THREE.Scene(); G.scene.add(G.world.root);
  if (type === 'king') G.world.root.add(throneRoom(map.mid)); const sun = lightScene(G.scene, bio, map.size); sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  G.fx = new Effects(G.scene, G.world.world); G.fx.onCoin = () => { purse += G.gold; const c = Math.floor(purse + 1e-6); purse -= c; P.money += c; P.cc = P.ct > 0 ? P.cc + 1 : 0; P.ct = .5; sfx.coin(P.cc); P.mp = 1; };
  G.player = new Player(G.world.world); applyBoosts();
  if (kind === 'fight') { const s = map.center(map.spawn), n = map.totems[0] || map.spots[0] || map.center(map.portal); G.player.spawn(s.x, s.y, s.z, Math.atan2(s.x - n.x, s.z - n.z)); }
  else if (kind === 'learn') G.player.spawn(AT.move.x, 0, AT.move.z, AT.move.yaw);
  else G.player.spawn(map.mid, 0, kind === 'shop' ? SHOP.spawn : kind === 'lobby' ? LOBBY.spawn : map.mid + 20, 0);
  A.reset(); B.reset(); G.scene.add(rope); asked = 0; RP.room();
  TR.reset(); drawMap(mini, map, bio, false); for (const c of G.world.pois) if (c.kind === 'chest') c.from = c.gold ? 'gold' : 'chest';
  const totems = G.world.pois.filter(p => p.kind === 'totem'), boosts = G.world.pois.filter(p => p.kind === 'boost');
  W = { room, gen, biome, bio, map, sun, totems, boosts, beams: [], stalls: [], t: 0, kills: 0, held: 0, guard: null, bossIn: 0, done: false, cleared: false, near: null, yaw: G.player.yaw, goal: goalFor(type, week, day), bosses: [], get boss() { return this.bosses[0] || null; }, obj: { n: 0, queue: 0, spawned: 0, next: 2.5, gap: 0 }, zone: null, offers: [], rerolls: 0, log: [], used: 0, style: new Style(), rank: null, side: null }; G.recent = W.style.last; if (was) selectGun(S.weapon);
  for (const o of totems) light(o, '#b04dff'); for (const o of boosts) light(o, o.boost.col);
  const real = kind === 'fight' || kind === 'boss'; G.foeDmg = real ? foeDmg(week) * run.mods.dmg : 1; G.pace = real ? run.mods.pace : 1; shade(); WO.room(kind === 'fight' || kind === 'boss' ? map.stuntKinds : []);
  if (type === 'destroy') for (const [i, q] of map.spots.entries()) G.enemies.push(new Target(G.scene, q, W.goal.hp, 'crystal', i * 2));
  if (type === 'hold') W.zone = makeZone(map);
  if (kind === 'shop') setupShop();
  if (kind === 'lobby') setupLobby();
  if (kind === 'learn') setupLearn();
  if (kind === 'lesson') { W.side = LES.setup(room.id); W.yaw = G.player.yaw; }
  if (kind === 'boss') W.bossIn = 2.5;
}
function light(o, col) { o.beam = beam(col, o); W.beams.push(o.beam); }
// Zone zum Halten: die ebenste der freien Stellen
function makeZone(map) {
  const rough = q => { let n = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 2 ? ZONE : ZONE * .55; if (Math.abs(G.world.world.heightAt(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r) - q.y) > .9) n++; } return n; };
  const list = map.spots.length ? map.spots : [map.center(map.spawn)], q = list.reduce((a, b) => rough(b) < rough(a) ? b : a), mesh = new THREE.Group(), mat = (o) => new THREE.MeshBasicMaterial({ color: ROOMS.hold.col, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(ZONE, ZONE, 1.1, 40, 1, true), mat(.3)), rim = new THREE.Mesh(new THREE.RingGeometry(ZONE - .35, ZONE, 40), mat(.8)), pole = beam(ROOMS.hold.col, q); wall.position.y = .55; rim.rotation.x = -Math.PI / 2; rim.position.y = .12; mesh.position.set(q.x, q.y, q.z); mesh.add(wall, rim); G.scene.add(mesh); W.beams.push(pole);
  return { x: q.x, y: q.y, z: q.z, mesh, wall };
}
// ---------- Shop ----------
function setupShop() {
  const c = W.map.mid, n = OFFERS + G.perks.offers, gap = Math.min(SHOP.gap, OFFERS * SHOP.gap / n), stone = shopStone(n, gap); stone.position.set(c, 0, SHOP.stone); G.world.root.add(stone);
  G.world.root.add(shopDice());
  for (let i = 0; i < n; i++) W.stalls.push({ kind: 'buy', slot: i, x: c + (i - (n - 1) / 2) * gap, y: 0, z: SHOP.stone, born: 1, mesh: null });
  W.stalls.push({ kind: 'reroll', x: c + 8.6, y: 0, z: SHOP.stone, born: 1 });
  // Räume mit Rang A oder S verbessern je ein Angebot, die besten zuerst
  const least = run.least.sort((a, b) => b - a).slice(0, 4); run.least = []; restock(shopOffers(run.items, Math.random, n, least)); W.stalls.forEach((st, i) => { st.star = i < least.length; });
  const [dx, dz] = SHOP.dummy, dummy = new Target(G.scene, { x: dx, y: 0, z: dz }, 100000, 'dummy', Math.atan2(c - dx, SHOP.spawn - dz)); G.enemies.push(dummy);
  portalAt(doors(run.seed, W.room.week, W.room.day)[0], { x: c, y: 0, z: SHOP.portal }, 0, 1);
}
// ---------- Lager ----------
function setupLobby() {
  const c = W.map.mid, put = (kind, id, q, col, mesh, y0, rot) => {
    const gun = kind === 'gun', ring = new THREE.Mesh(gun ? new THREE.BoxGeometry(q.dz ? 2 : 1.1, .05, q.dz ? 1.1 : 2) : new THREE.RingGeometry(1.35, 1.6, 6), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); mesh.position.set(q.x, y0, q.z); mesh.rotation.y = rot; ring.position.set(q.x, gun ? 1.01 : .16, q.z); if (!gun) ring.rotation.x = -Math.PI / 2;
    if (!gun) { const base = altar(col); base.position.set(q.x, 0, q.z); G.world.root.add(base); } G.world.root.add(mesh, ring); ring.visible = id === (kind === 'gun' ? wep.spec.id : S.ability); const lock = !book.has(kind, id); if (lock) mesh.traverse(m => { if (m.isMesh) m.material = SHADOW; }); const rank = S.ranks[kind][id]; if (rank) { const c = medal(rank); c.position.set(q.x + q.dx * (gun ? .5 : .82) + (gun ? q.dz * .72 : 0), gun ? 1.03 : 1.14, q.z + q.dz * (gun ? .5 : .82) - (gun ? q.dx * .72 : 0)); c.rotation.y = Math.atan2(q.dx, q.dz); G.world.root.add(c); } W.stalls.push({ kind, id, lock, x: q.x, y: 0, z: q.z, born: 1, mesh, ring, y0, rot, lift: 0 });
  };
  G.world.root.add(campStage(guns.length), trophies(book.l.bosses), bookStand()); if (book.has('camp', 'statue')) G.world.root.add(goldenGoblin()); W.stalls.push({ kind: 'book', x: BOOK.x, y: 0, z: BOOK.z, born: 1 }, ...LES.hall()); W.pyre = pyre(flames(S.trial)); G.world.root.add(W.pyre.g); W.stalls.push({ kind: 'flame', x: FLAME.x, y: 0, z: FLAME.z, born: 1 });
  guns.forEach((g, i) => { const q = gunSpot(i), m = gunDisplay(g); put('gun', g.id, q, '#ffd23c', m, 1.16 + m.userData.low, q.rot); });
  Object.entries(ABILITIES).forEach(([id, a], i, all) => { const q = abilitySpot(i, all.length), m = abilityDisplay(id); m.scale.setScalar(1.45); put('ability', id, q, a.col, m, 2.15, q.rot); });
  const [dx, dz] = LOBBY.dummy; G.enemies.push(new Target(G.scene, { x: dx, y: 0, z: dz }, 100000, 'dummy', Math.atan2(20 - dx, 30 - dz)));
  portalAt({ kind: 'start', type: 'start', week: 0, day: 1 }, { x: c, y: 0, z: LOBBY.portal }, 0, 1); if (saved) portalAt({ kind: 'saved', type: 'saved', week: 0, day: 1 }, { x: SAVED.x, y: 0, z: SAVED.z }, SAVED.rot, 1);
}
// ---------- Übungsräume ----------
// W.side: Raum mit eigenem Ablauf im Zustand 'lobby', ohne Schaden und ohne Folgen für Run und Trickbuch.
// { mode: Eintrag im Esc-Menü, sheet(), step(dt, rd), draw(hx, w, h, rd), hit(h), kill(e), quit(), gift: Ability nur für diesen Raum }
function setupLearn() {
  const awm = guns.find(g => g.id === 'AWM'); wep.equip(awm); applyBoosts(); wep.ammo = awm.mag;
  W.side = createTutorial(G, C, { awm, calm, WO, puff, marker, portalAt, gate: W.map.gate, replay: () => { if (S.replay !== 'off') asked = 1.5; }, leave: () => { S.taught = true; save(); toCamp(); },
    earn: () => book.has('gun', 'AWM') ? ['The AWM is yours', 'Take it from the armory in the camp'] : ['Earn the AWM', book.task('gun', 'AWM').text] });
}
// Gesperrtes steht als Schatten da
const SHADOW = new THREE.MeshLambertMaterial({ color: '#17131f' });
const chosen = st => st.id === (st.kind === 'gun' ? wep.spec.id : S.ability);
function camp(dt) {
  P.hp = G.hpMax; W.pyre.step(dt); W.sure = Math.max(0, (W.sure || 0) - dt);
  WO.step(dt, false); for (const st of W.stalls) { if (!st.mesh) continue; const near = W.near === st, on = chosen(st); st.lift += ((near ? .35 : on ? .2 : 0) - st.lift) * Math.min(1, dt * 10); st.mesh.position.y = st.y0 + st.lift + (near || on ? Math.sin(G.time * 2) * .04 : 0); st.mesh.rotation.y = near ? st.mesh.rotation.y + dt * 1.4 : st.rot; st.ring.visible = on; }
  findNear(); LES.hallStep(dt, W.near); const n = W.near; if (state !== 'lobby' || !n || !inp.hit('KeyE')) return;
  // Ein neuer Run ersetzt den gespeicherten, deshalb fragt das Startportal dann noch einmal nach
  if (n.kind === 'portal') { if (n.door.kind === 'saved') return goOn(); if (!saved || W.sure > 0) return start(); W.sure = 4; return sfx.deny(); } if (n.kind === 'lesson') return LES.press(n);
  if (n.kind === 'book' || n.kind === 'flame') return pause(n.kind); if (n.lock) { W.broke = .5; return sfx.deny(); }
  if (chosen(n)) return;
  if (n.kind === 'gun') selectGun(n.id); else { S.ability = n.id; A.reset(); G.player.hook = null; save(); }
  sfx.take(); G.fx.ring({ x: n.x, y: 1.2, z: n.z }, n.kind === 'gun' ? '#ffd23c' : ABILITIES[n.id].col, 2.2, .4, true);
}
// ---------- Ability ----------
// A: die Ability aus dem Lager. B: die zweite aus dem Stolen Spellbook, mit eigener Taste
const skill = () => W?.side?.gift || S.ability, A = new Charge(), B = new Charge(), coolOf = (id, k = 1) => ABILITIES[id].cool * k * (1 - (G.perks?.cd || 0)), SECOND = 1.5, rope = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 5).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e8dfc9' })); rope.visible = false; rope.frustumCulled = false;
function ability(rd) {
  const fast = rd * (G.perks?.spin && !G.player.ground ? 3 : 1); A.step(fast); B.step(fast); if (A.slow > 0 && (A.slow -= rd) <= 0) sfx.focus(false); if (!inp.locked) return;
  if (inp.hit('KeyQ')) cast(A, skill(), 1); if (state === 'play' && run.second && inp.hit('KeyX')) cast(B, run.second, SECOND);
}
// Kills und Tricks verkürzen die Abklingzeit
G.charge = s => { A.step(s); B.step(s); };
function cast(c, id, k) {
  const a = ABILITIES[id], pl = G.player, pw = 1 + (G.perks?.power || 0); if (c.n < 1) return sfx.deny();
  if (id === 'focus') { X.slow = X.slowMax = A.slow = FOCUS * pw; sfx.focus(true); G.fx.ring(ground(pl.pos), a.col, 7, .6, true); X.pv -= 6; }
  else if (id === 'uppercut') {
    let n = 0; const f = { x: -Math.sin(pl.yaw), z: -Math.cos(pl.yaw) }; for (const e of goblins()) { const x = e.p.x - pl.pos.x, z = e.p.z - pl.pos.z, l = Math.hypot(x, z) || 1; if (l > UPPERCUT.range * pw || Math.abs(e.p.y - pl.pos.y) > 5 || (l > 3 && (x * f.x + z * f.z) / l < UPPERCUT.wide / pw)) continue; e.drop?.(); if (!e.boss) e.toss(UPPERCUT.up, x / l * 1.5, z / l * 1.5); G.fx.ring(ground(e.p), a.col, 2.6, .35, true); n++; }
    sfx.fling(); if (n) sfx.slam(); const c = { x: pl.pos.x + f.x * 3, y: pl.pos.y + .3, z: pl.pos.z + f.z * 3 }; G.fx.ring(c, a.col, 7, .4, true); G.fx.spray(c, 26, { x: f.x, y: 0, z: f.z }, { c: ['#ffffff', a.col, '#ffd23c'], a: .12, b: .3, s0: 4, s1: 12, up: 1.2, life: .5 }); X.tr = Math.max(X.tr, .45); X.pv -= 6;
  }
  else if (id === 'leap') { pl.leap(); pl.vel.y *= Math.sqrt(pw); sfx.fling(); G.fx.ring(ground(pl.pos), a.col, 3, .4, true); X.tr = Math.max(X.tr, .35); }
  else {
    const o = C.v3({ x: pl.pos.x, y: pl.pos.y + pl.eye, z: pl.pos.z }), d = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pl.pitch, pl.yaw, 0, 'YXZ')), hit = C.traceWall(o, d);
    if (!hit.wall || hit.W > HOOK_RANGE * pw) return sfx.deny();
    // Am Ende der Karte ist nur Luft, dort greift der Haken nicht
    if (G.world.world.heightAt(o.x + d.x * (hit.W + .4), o.z + d.z * (hit.W + .4)) >= OUT) return sfx.deny();
    const at = o.addScaledVector(d, hit.W); pl.grapple(at); sfx.hook(); G.fx.ring(at, a.col, 1.2, .3); X.tr = Math.max(X.tr, .2);
  }
  c.use(state === 'lobby' ? LOBBY_COOL : coolOf(id, k)); if (Math.random() < (G.perks?.deja || 0)) { c.back(); X.label = { t: 0, s: 'DEJA VU' }; sfx.totem(); } C.S.used();
}
function drawRope() {
  if (state === 'replay') return; const h = G.player?.hook; rope.visible = !!h && state !== 'end'; if (!rope.visible) return;
  rope.position.set(-.28, -.3, -.6).applyQuaternion(cam.quaternion).add(cam.position); rope.lookAt(h.x, h.y, h.z); rope.scale.z = rope.position.distanceTo(V.set(h.x, h.y, h.z));
}
function shopDice() { const g = new THREE.Group(), c = W.map.mid + 8.6, box = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col })); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  box(1.3, 1, 1.3, '#6d687c', 0, .5, 0); box(1.5, .18, 1.5, '#9a97a8', 0, 1.08, 0); const die = new THREE.Group(); die.position.set(0, 1.62, 0); g.add(die); for (const [w, h, d, col, x, y, z] of [[.62, .62, .62, '#f4ead0', 0, 0, 0], [.12, .12, .04, '#2a1a20', -.15, .15, .32], [.12, .12, .04, '#2a1a20', 0, 0, .32], [.12, .12, .04, '#2a1a20', .15, -.15, .32], [.04, .12, .12, '#2a1a20', .32, .15, .15], [.04, .12, .12, '#2a1a20', .32, -.15, -.15]]) die.add(box(w, h, d, col, x, y, z)); die.rotation.set(.3, .6, .2); g.position.set(c, 0, SHOP.stone); return g; }
function restock(offers) {
  W.offers = offers; for (const st of W.stalls) { if (st.kind !== 'buy') continue; if (st.mesh) G.world.root.remove(st.mesh); st.id = offers[st.slot]; st.gone = !st.id; st.mesh = null; if (!st.id) continue; const m = st.mesh = itemMesh(st.id); m.scale.setScalar(1.3); m.castShadow = true; m.position.set(st.x, 1.75, st.z); G.world.root.add(m); }
}
// Preis nach der Prüfung "Double prices"
const tax = n => Math.round(n * run.mods.price), cost = {
  buy: id => tax(price(id, run.items) * (1 - G.perks.coupon)), chest: () => tax(chestPrice(run.paid) * (1 - G.perks.key)),
  // Loaded Dice: die ersten Male gratis, danach beginnt der Preis von vorn
  reroll: () => W.rerolls < G.perks.dice ? 0 : tax(rerollPrice(W.rerolls - G.perks.dice) * (1 - G.perks.coupon)) }, gold = n => n ? `${n} GOLD` : 'FREE';
// Neuer Gegenstand für den Spieler. Das Zauberbuch bringt eine zweite, zufällige Ability mit.
function gain(it) {
  run.items.push(it); if (it.id === 'spellbook' && !run.second) { const l = Object.keys(ABILITIES).filter(id => id !== S.ability && book.has('ability', id)); run.second = l[Math.floor(Math.random() * l.length)] || 'leap'; B.reset(); } applyBoosts(); if (it.id === 'breakfast') P.hp = Math.min(G.hpMax, P.hp + 10);
}
// Text zu einem Gegenstand, beim Zauberbuch mit der Ability, die darin steht
const about = id => id === 'spellbook' && run.second ? `Second ability: ${ABILITIES[run.second].name}. Key ${label('ability2')}, 50% more cooldown` : ITEMS[id].desc;
function buy(st) {
  const pay = cost.buy(st.id); if (P.money < pay) { sfx.deny(); W.broke = .5; return; }
  P.money -= pay; const it = itemInfo(st.id), col = RARITY[it.rar].col; gain(it); run.bought++; sfx.take(); sfx.jingle(Math.min(2, it.rar)); G.fx.spray({ x: st.x, y: 2.3, z: st.z }, 18, { x: 0, y: 0, z: 0 }, { c: [col, '#ffffff'], a: .1, b: .22, s0: 3, s1: 6, up: .6, life: .6 }); X.tr = Math.max(X.tr, .25);
  say(it.name.toUpperCase(), it.id === 'spellbook' ? about(it.id).toUpperCase() : `YOU NOW HAVE ${count(run.items, st.id)}`, col);
  if (count(run.items, st.id) >= (ITEMS[st.id].max ?? Infinity)) { G.world.root.remove(st.mesh); st.mesh = null; st.gone = true; }
}
function reroll() { const pay = cost.reroll(); if (P.money < pay) { sfx.deny(); W.broke = .5; return; } P.money -= pay; W.rerolls++; for (const st of W.stalls) st.star = false; sfx.boxstep(2); restock(shopOffers(run.items, Math.random, W.offers.length)); }
const chests = () => G.world.pois.filter(p => p.kind === 'chest');
// Gegenstands-Bildchen: Jedes 3D-Modell wird einmal klein gerendert
const icons = {};
function itemIcon(id) {
  if (icons[id]) return icons[id];
  const n = 36, r = retro.renderer, rt = new THREE.WebGLRenderTarget(n, n), sc = new THREE.Scene(), view = new THREE.OrthographicCamera(-.5, .5, .5, -.5, .1, 9), m = itemMesh(id), sun = new THREE.DirectionalLight('#fff', 2.2), old = r.getRenderTarget(), col = new THREE.Color(), alpha = r.getClearAlpha(), px = new Uint8Array(n * n * 4);
  rt.texture.colorSpace = THREE.SRGBColorSpace; m.rotation.set(.3, -.45, 0); sun.position.set(1, 2, 3); sc.add(m, sun, new THREE.AmbientLight('#fff', 1.6)); view.position.z = 3; r.getClearColor(col);
  r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, view); r.readRenderTargetPixels(rt, 0, 0, n, n, px); r.setRenderTarget(old); r.setClearColor(col, alpha); rt.dispose();
  const c = icons[id] = document.createElement('canvas'), q = c.getContext('2d'), img = q.createImageData(n, n); c.width = c.height = n; for (let y = 0; y < n; y++) img.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); q.putImageData(img, 0, 0); return c;
}
const roomAt = (x, z) => { const m = W.map; return m.locate(x, z) && m.walk(m.li) && m.dist[m.li] >= 0 && !G.world.world.solidsNear(x, z).some(s => Math.hypot(s.x - x, s.z - z) < s.r + .8); };
// Freier Platz rund um den Spieler, möglichst auf seiner Höhe
function place(lo = 9, hi = 17, ok = null) {
  const c = G.player.pos; for (let t = 0; t < 90; t++) {
    const a = R(0, 6.283), d = R(lo, hi + t * .2), x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (!roomAt(x, z)) continue;
    const y = G.world.world.heightAt(x, z); if (Math.abs(y - c.y) > (t < 50 ? 4 : 13) || G.enemies.some(e => Math.hypot(e.p.x - x, e.p.z - z) < 2) || !fits(G.world.world, x, z, y) || (ok && !ok({ x, y, z }))) continue; return { x, y, z };
  } return null;
}
const puff = (p, kind) => { G.fx.ring({ x: p.x, y: p.y + .1, z: p.z }, '#dff6ff', 1.8, .4, true); sfx.spawn(kind); };
const goblins = () => G.enemies.filter(e => !e.prop);
function spawn(guard, weak = 1) {
  const p = place(); if (!p) return false; const { week, day } = W.room, e = WO.spawn(week, day, W.obj.n + W.used, W.biome, p, foeHp(week, day) * run.mods.hp * weak, guard); puff(p, e.skin.model); return true;
}
// Freie Stelle dicht an einem Punkt, zuerst auf der Seite des Spielers
function beside(o, lo, hi, away = 0) {
  const a0 = Math.atan2(G.player.pos.x - o.x, G.player.pos.z - o.z); for (let d = lo; d <= hi; d += .7) for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .39, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (!roomAt(x, z) || Math.hypot(x - G.player.pos.x, z - G.player.pos.z) < away || (!away && G.world.pois.some(q => q.kind === 'portal' && flat({ x, z }, q) < 5))) continue; const y = G.world.world.heightAt(x, z); if (Math.abs(y - o.y) < 1.6) return { x, y, z }; } return null;
}
// ---------- Ziel ----------
const say = (a, b, col = '#ffd23c') => { banner = { t: 0, a, b, col }; }, ground = o => ({ x: o.x, y: o.y + .2, z: o.z });
// Gratis-Kiste als Belohnung, ploppt neben dem Ort auf. Sie bleibt auch nach dem Kampf offen.
function reward(at, from) { const p = beside(at, 2.6, 9) || place(2, 6) || { ...G.player.pos }, g = makeChest(true), yaw = Math.atan2(G.player.pos.x - p.x, G.player.pos.z - p.z); g.position.set(p.x, p.y - .08, p.z); g.rotation.y = yaw; g.scale.setScalar(.01); G.world.root.add(g); const poi = { kind: 'chest', g, ...p, gold: true, gift: true, from, born: 0 }; light(poi, '#ffd23c'); G.world.pois.push(poi); G.fx.ring(ground(p), '#ffd23c', 5, .6, true); return poi; }
function startWave(totem) { const n = guardSize(W.room.week, W.room.day); sfx.totem(); W.guard = { totem, left: n, total: n, next: .5 }; say('TOTEM AWAKENED', 'DEFEAT THE GUARDIANS FOR A CHEST', '#d05cff'); X.tr = .7; G.fx.ring(ground(totem), '#d05cff', 9, .7, true); }
function clearTotem(totem) { totem.used = true; totem.beam.visible = false; W.guard = null; W.used++; run.totems++; sfx.chest(2); G.fx.ring(ground(totem), '#ffd23c', 12, .8, true); X.tr = .8; reward(totem, 'totem'); say('TOTEM CLEARED', 'YOUR CHEST IS WAITING'); }
// ---------- Portale ----------
function portalAt(door, p, yaw, born = 0) {
  const col = ROOMS[door.type].col, g = makePortal(col); g.position.set(p.x, p.y - .08, p.z); g.rotation.y = yaw; if (!born) g.scale.setScalar(.01); G.world.root.add(g);
  const poi = { kind: 'portal', g, x: p.x, y: p.y, z: p.z, door, born }; light(poi, col); G.world.pois.push(poi); return poi;
}
// Die Portale erscheinen nebeneinander vor dem Spieler, mit freiem Platz und auf seiner Höhe
function openPortals(list) {
  const pl = G.player.pos, clear = (x, z) => roomAt(x, z) && Math.abs(G.world.world.heightAt(x, z) - pl.y) < 2 && !G.world.world.solidsNear(x, z).some(s => Math.hypot(s.x - x, s.z - z) < s.r + 2.4);
  let spots = null; for (const d of [9, 7.5, 11, 13, 6]) for (const turn of [0, .5, -.5, 1.1, -1.1, 1.8, -1.8, 2.5, -2.5, 3.14]) { if (spots) break; const a = G.player.yaw + turn, pts = list.map((_, i) => { const off = (i - (list.length - 1) / 2) * 6.8; return { x: pl.x - Math.sin(a) * d + Math.cos(a) * off, z: pl.z - Math.cos(a) * d - Math.sin(a) * off }; }); if (pts.every(q => clear(q.x, q.z))) spots = pts; }
  spots ||= list.map((_, i) => place(5 + i * 3, 10 + i * 3) || { x: pl.x + i * 5, z: pl.z });
  list.forEach((door, i) => { const q = spots[i], p = { x: q.x, y: G.world.world.heightAt(q.x, q.z), z: q.z }; portalAt(door, p, Math.atan2(pl.x - p.x, pl.z - p.z)); G.fx.ring(ground(p), ROOMS[door.type].col, 7, .7, true); }); sfx.totem();
}
// Style-Rang des Raums auszahlen: Gold sofort, ab Rang A dazu ein besseres Angebot im nächsten Shop
function payStyle() { const r = W.style.rank, q = RANKS[r], gold = Math.round(q.gold * (1 + .25 * W.room.week) * G.gold); W.rank = { r, t: 0 }; run.ranks.push(r); if (r === RANKS.length - 1) book.add('ranks'); if (gold) { P.money += gold; P.mp = 1; } if (q.least) run.least.push(q.least); CH.clear(); sfx.jingle(r); return gold ? `+${gold} GOLD${q.least ? `   ${RARITY[q.least].name.toUpperCase()} OFFER AT THE TRADER` : ''}` : 'MIX YOUR TRICKS FOR A BETTER RANK'; }
// Kampfraum geschafft: Totems und bezahlte Kisten versiegeln, verdiente Belohnungen bleiben
function roomCleared() {
  W.cleared = true; WO.clear(); run.rooms++; book.add('rooms'); const pay = payStyle(); X.tr = .8; seal(); openPortals(doors(run.seed, W.room.week, W.room.day)); say('ROOM CLEARED', pay, '#4dffb0'); keep();
}
function seal() { for (const p of G.world.pois) if (p.kind !== 'portal' && !p.gift && !p.used && !p.open) { p.sealed = true; if (p.beam) p.beam.visible = false; } if (W.zone) W.zone.mesh.visible = false; }
// ---------- Boost-Totems ----------
// Rechnet alle Werte aus Waffe, Grundwerten und den gesammelten Boni neu aus
let purse = 0; function applyBoosts() {
  const own = run?.boosts || [], M = run?.mods || effects(S.trial), K = G.perks = perks(run?.items || []), up = id => 1 + boostSum(own, id) / 100, gun = wep.spec, g = cfg.g; g.dmg = gun.dmg * (up('damage') + K.dmg); g.rate = gun.rate * Math.max(.3, up('rate') + K.rate); g.mag = Math.max(gun.mag + K.magMin, Math.round(gun.mag * (1 + K.mag))); g.recoil = gun.recoil * (1 - K.recoil);
  const crit = BASE.critP + boostSum(own, 'critP'); g.headX = BASE.headX * (up('head') + K.headX); g.critP = Math.max(crit, Math.min(75, crit + K.critP)); g.critX = BASE.critX * (up('critX') + K.critX); g.megaX = BASE.megaX * (up('critX') + K.critX); g.trick = BASE.trick * up('trick'); wep.quick = up('reload') + K.reload - 1; if (G.player) Object.assign(G.player, { bobK: S.bob, slideLong: K.slide, grip: K.grip, jumps: K.jumps, high: K.high, hop: K.hop, soap: K.soap, airy: K.air, glide: K.glide, moon: K.moon, dashes: K.dashes }); CH.bonus = K.chain; CH.extra = K.chainT; CH.keep = !!K.board; A.size(1 + K.charges); B.size(1 + K.charges); G.gold = (up('gold') + K.gold) * M.gold; G.speed = 1 + Math.max(boostSum(own, 'speed'), Math.min(BOOSTS.speed.max, boostSum(own, 'speed') + K.speed)) / 100; G.hpMax = Math.round(((run?.heart ? 125 : 100) + boostSum(own, 'health') + K.hp + M.hpAdd) * M.hpX);
}
// Auswahl öffnen: Welt, Gegner und Uhr stehen still, bis eine Karte genommen ist
function openBoost(o) { menu.start(o.boost.rar, boostChoices(o.boost, run.boosts), run.boosts); menu.totem = o; state = 'boost'; inp.pressed.clear(); inp.m[0] = false; sfx.totem(); }
function closeBoost(b) { state = 'play'; inp.pressed.clear(); inp.m[0] = false; P.trig = true; wep.cd = Math.max(wep.cd, .25); takeBoost(menu.totem, b); if (!inp.locked) pause(); }
function takeBoost(o, b) {
  const r = b.rar, name = BOOST_RARITY[r].name; o.used = true; o.beam.visible = false; run.boosts.push(b); applyBoosts(); if (b.id === 'health') P.hp = Math.min(G.hpMax, P.hp + b.v);
  sfx.jingle(r); X.tr = Math.max(X.tr, .4 + r * .12); G.fx.ring(ground(o), b.col, 7 + r * 1.5, .7, true); if (r > 2) G.fx.ring(ground(o), '#ffffff', 5 + r * 2, .9, true);
  G.fx.spray({ x: o.x, y: o.y + 3.6, z: o.z }, 14 + r * 8, { x: 0, y: 0, z: 0 }, { c: [b.col, '#ffffff'], a: .12, b: .28, s0: 3, s1: 7 + r, up: .5, life: .8 }); say(b.label.toUpperCase(), `${name.toUpperCase()} TOTEM, LASTS THE WHOLE RUN`, b.col);
}
// Summe je Bonus für Anzeige und Pause, Farbe der besten Seltenheit
const boostRows = () => Object.keys(BOOSTS).filter(id => boostSum(run.boosts, id)).map(id => ({ s: boostLabel(id, boostSum(run.boosts, id)), col: BOOST_RARITY[Math.max(...run.boosts.filter(b => b.id === id).map(b => b.rar))].col }));
function summon() {
  const c = W.map.mid, two = run.mods.bosses > 1, hp = bossHp(W.room.week) * run.mods.boss, near = at => flat(at, G.player.pos), dust = (at, n) => G.fx.spray(ground(at), n, { x: 0, y: 0, z: 0 }, { c: ['#cbbfb0', '#8f8478'], solid: 1, i: 1, a: .15, b: .35, s0: 4, s1: 9, up: .4, life: .6 });
  for (const k of two ? [-1, 1] : [0]) { const p = { x: c + k * 8, y: 0, z: c - 6 }, b = new Boss(G.scene, p, hp, bossFor(W.biome, W.room.type === 'king'), { hz: G.world.world.hazards, ...WO.boss, wait: (me, kind) => W.bosses.some(o => o !== me && clash(kind, o.leap ? 'leap' : o.act?.kind)),
    slam: at => { X.tr = Math.max(X.tr, Math.max(.25, 1.05 - near(at) * .045)); G.fx.ring(ground(at), '#ffb04a', 6, .4, true); dust(at, 22); },
    crash: at => { X.tr = Math.max(X.tr, Math.max(.15, .7 - near(at) * .04)); G.fx.ring(ground(at), '#ffb04a', 3.2, .3, true); dust(at, 10); sfx.boxdrop(); },
    summon: n => { for (let i = 0; i < n && goblins().length < MAX_FOES; i++) spawn(null, .6); say('REINFORCEMENTS', '', '#ff4a5c'); } });
  b.far = 0; b.boss = true; b.pace = G.pace; if (k > 0) { b.next += 2.2; b.turnNo = 1; } G.enemies.push(b); W.bosses.push(b); G.fx.ring(ground(p), '#ff4a5c', 12, .8, true); }
  WO.hint('bossmarks', { name: 'Boss attacks', hint: 'RED MARKS FOLLOW YOU. TURN AROUND WHEN THEY START TO BLINK' }, '#ff4a5c');
  const b = W.boss; X.tr = 1; sfx.roar(1); say((two ? '2 x ' : '') + b.skin.name.toUpperCase(), BOSSES[b.look]?.tip || 'WATCH THE RED MARKS', '#ff4a5c');
}
function bossDown(b) {
  W.bosses.splice(W.bosses.indexOf(b), 1); if (W.boss) { X.slow = X.slowMax = .7; X.tr = 1; sfx.slam(); G.fx.ring(ground(b.p), '#ff4a5c', 9, .9, true); return say('ONE DOWN', 'ONE TO GO', '#ff4a5c'); }
  book.boss(b.look); if (b.look === 'king') run.won = true;
  W.cleared = W.done = true; run.bosses++; X.slow = X.slowMax = 1.1; X.tr = 1.2; sfx.bosswin(); speak('boss', { at: .9 }); WO.clear(); for (const e of [...goblins()]) { puff(e.p, e.skin.model); G.enemies.splice(G.enemies.indexOf(e), 1); e.remove(); }
  reward(b.p, 'boss'); for (const c of ['#ffd23c', '#ff4a5c']) G.fx.ring(ground(b.p), c, c === '#ffd23c' ? 14 : 9, .9, true); openPortals(doors(run.seed, W.room.week, W.room.day)); say(b.look === 'king' ? 'THE KING HAS FALLEN' : 'BOSS DEFEATED', payStyle()); if (b.look === 'king') crowned(); keep();
}
// Der Endboss ist besiegt: Waffe und Ability bekommen den Rang der Flammen dieses Runs
function crowned() {
  const r = rankFor(run.flames), q = FLAME_RANKS[r], was = myRank().r, up = award(S.ranks, { gun: S.weapon, ability: S.ability }, r); run.earned = r; save();
  if (!r) return WO.card('NO FLAMES', 'NO RANK', 'LIGHT THE FLAME SHRINE IN THE CAMP TO EARN ONE', q.col);
  const names = { gun: wep.spec.name, ability: ABILITIES[S.ability].name }; if (up.length) { WO.card('NEW RANK', q.name.toUpperCase(), up.map(k => names[k].toUpperCase()).join(' AND '), q.col); sfx.jingle(Math.min(4, r - 1)); }
  const me = myRank().r; if (me > was) WO.card('PLAYER RANK', FLAME_RANKS[me].name.toUpperCase(), 'ALL YOUR WEAPONS AND ABILITIES TOGETHER', FLAME_RANKS[me].col);
}
// ---------- Kisten ----------
function openChest(c) {
  const pay = c.gold ? 0 : cost.chest(); if (P.money < pay) { sfx.deny(); W.broke = .5; return; }
  P.money -= pay; if (!c.gold) run.paid++; c.open = true; if (c.beam) c.beam.visible = false; run.chests++;
  more = Math.random() < G.perks.box ? c : null; find(c); state = 'chest'; inp.clear();
}
// Four-Leaf Clover hebt den Fund manchmal eine Stufe an. Magician's Box: Dieselbe Kiste geht danach noch einmal auf.
let more = null; function find(c) {
  const rar = Math.min(RARITY.length - 1, rollRarity(LEAST[c.from] ?? 0) + (Math.random() < G.perks.clover)), it = rollItem(rar, run.items); gain(it); const have = count(run.items, it.id), desc = about(it.id);
  stage.start(it.rar, !!c.gold, { ...it, desc: have > 1 ? `${desc}  (x${have})` : desc }); if (S.fastChest) { stage.t = .13; stage.press(); }
}
function closeChest() { if (more) { const c = more; more = null; return find(c); } retro.u.stage.value.w = 0; retro.u.flash.value.w = 0; inp.clear(); P.trig = true; wep.cd = Math.max(wep.cd, .25); state = 'play'; if (!inp.locked) pause(); }
G.onKill = e => { if (W.side) return W.side.kill?.(e); W.style.kill(e, CH.mult); if (e.clay) { if (state === 'play') { run.clays++; book.add('clays'); } return; } bellKill(); if (e.boss) return bossDown(e); if (e.prop) { sfx.boxopen(2); X.tr = Math.max(X.tr, .7); G.fx.ring(ground(e.p), '#c56bff', 8, .6, true); return; } if (e.wave) e.wave.left--; else W.kills++; };
// Dinner Bell: jeder N-te Kill wirft alle Goblins in der Nähe hoch
function bellKill() { const n = G.perks?.bell; if (!n || (run.bell = (run.bell || 0) + 1) % n) return; let hit = 0; for (const e of goblins()) if (!e.boss && flat(e.p, G.player.pos) < 14) { e.gong = 2.4; e.toss(12); hit++; } sfx.ping(); sfx.totem(); G.fx.ring(ground(G.player.pos), '#ffd23c', 14, .6, true); if (hit) { X.label = { t: 0, s: 'DING DONG' }; speak('bell'); } }
G.onHit = h => { if (W.side) return W.side.hit?.(h); if (h.e.dummy) { W.log.push([G.time, h.dmg]); return; } run.shotsHit++; const line = forTricks(h.tricks.map(t => t.id), h.kill); if (line) speak(line, { at: .35 }); if (h.kill && !h.e.prop) book.kill(h.e.key, h.tricks.map(t => t.id), h.head); W.style.note(h.e, h.tricks.map(t => t.id)); if (h.e.boss && !h.kill && h.e.stagger(h.dmg, h.tricks)) { X.label = { t: 0, s: 'STAGGERED' }; X.tr = Math.max(X.tr, .8); sfx.bonk(); sfx.slam(); G.fx.ring(ground(h.e.p), '#ffd23c', 9, .6, true); } if (h.e.boss && !h.kill) { const n = Math.ceil(h.e.hp / h.e.max * 10); if (n < (h.e.tenth ?? 10)) { h.e.tenth = n; W.style.kill(h.e, CH.mult); } } if (h.head) run.heads++; if (h.dmg > run.top) run.top = h.dmg; if (h.tricks.length > run.combo) run.combo = h.tricks.length; };
G.onDeath = () => { if (state !== 'play') return; if (run.life > 0) return rise(); if ((run.phoenix || 0) < (G.perks?.phoenix || 0)) return rise(true); state = 'dying'; over(); dying = 1.3; G.safe = true; sfx.die(); speak('death', { at: .5 }); X.slow = 0; };
// Prüfung "Second life": einmal je Run mit halbem Leben weiter, kurz unverwundbar
// egg: das Phoenix Egg gibt volles Leben und verbrennt alle ringsum
function rise(egg) { if (egg) { run.phoenix = (run.phoenix || 0) + 1; C.S.area(G.player.pos, 10, C.S.might() * 3, '#ffae2b', { fire: C.S.dps(), power: .8 }); } else run.life--; P.hp = egg ? G.hpMax : Math.ceil(G.hpMax / 2); P.guard = 2.5; P.calm = 0; X.slow = X.slowMax = .8; X.tr = 1; for (const e of goblins()) if (!e.boss && flat(e.p, G.player.pos) < 10) e.toss(10); for (const c of ['#ffd23c', '#ffffff']) G.fx.ring(ground(G.player.pos), c, c === '#ffd23c' ? 10 : 6, .7, true); sfx.totem(); sfx.jingle(3); egg ? say('PHOENIX EGG', 'YOU RISE FROM THE ASHES', '#ffae2b') : say('SECOND LIFE', 'NO MORE AFTER THIS ONE'); }
// Schaden durch Gegenstände an der Übungspuppe, und die Strohpuppe der Ability
G.onSplash = (e, d) => { if (!W.side) W.log.push([G.time, d]); }; G.doll = p => new Target(G.scene, p, 1, 'dummy', G.player.yaw);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), inZone = () => W.zone && flat(G.player.pos, W.zone) < ZONE && Math.abs(G.player.pos.y - W.zone.y) < 3.5;
// Wellen und Ziel eines Kampfraums
function fight(dt) {
  const g = W.guard, o = W.obj, { type, week, day } = W.room;
  if (g) { if (g.left <= 0) clearTotem(g.totem); else if ((g.next -= dt) <= 0) { const mine = G.enemies.filter(e => e.wave === g).length; g.next = mine < g.left && goblins().length < MAX_FOES && spawn(g) ? .7 : .25; } }
  if (!W.done) {
    const foes = goblins().filter(e => !e.wave).length, staged = type === 'destroy' || type === 'hold', broken = W.map.spots.length - G.enemies.filter(e => e.kind === 'crystal').length, more = staged ? o.n < waveLimit(type, broken, W.held) : type !== 'hunt' || o.spawned < W.goal.kills;
    if (o.queue > 0) { if ((o.next -= dt) <= 0) o.next = foes < WAVE_CAP && goblins().length < MAX_FOES && spawn(null) ? (o.queue--, o.spawned++, .55) : .3; }
    else if (more && (staged || (o.gap -= dt) <= 0 || (foes <= 1 && (!o.n || o.gap < 14)))) { o.n++; o.queue = waveSize(week, day, o.n); if (type === 'hunt') o.queue = Math.min(o.queue, W.goal.kills - o.spawned); o.gap = 16; if (o.n > 1) { o.next = 1; say(`WAVE ${o.n}`, '', '#ff8a5a'); sfx.totem(); } }
    if (type === 'hold' && inZone()) W.held += dt;
    W.done = type === 'hunt' ? W.kills >= W.goal.kills : type === 'survive' ? W.t >= W.goal.secs : type === 'hold' ? W.held >= W.goal.secs : !G.enemies.some(e => e.kind === 'crystal');
    if (W.done) { o.queue = 0; if (goblins().length) { say('OBJECTIVE COMPLETE', 'FINISH THE LAST GOBLINS', '#4dffb0'); sfx.totem(); } }
  }
  if (W.done && !W.cleared && !W.guard && !goblins().length) roomCleared();
}
// Nächstes Ding, mit dem man etwas tun kann. Kisten haben Vorrang, im Shop zählt, worauf man schaut.
function findNear() {
  const pl = G.player; let best = 1e9; W.near = null;
  for (const p of [...G.world.pois, ...W.stalls]) {
    if (p.open || p.used || p.sealed || p.gone || p.born < 1 || (p.kind === 'totem' && W.guard)) continue;
    const far = flat(p, pl.pos), shop = ['buy', 'reroll', 'gun', 'ability', 'book', 'flame', 'lesson'].includes(p.kind), chest = p.kind === 'chest'; if (far >= (chest ? 3.4 : shop ? 3.6 : 4.2) || Math.abs(p.y - pl.pos.y) >= 3) continue;
    const a = Math.atan2(pl.pos.x - p.x, pl.pos.z - p.z) - pl.yaw, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (shop && off > 1.1) continue;
    const d = chest ? far - 5 : shop ? off * 4 + far * .3 : far; if (d < best) { best = d; W.near = p; }
  }
}
function goal(dt) {
  const pl = G.player; W.t += dt; W.broke = Math.max(0, (W.broke || 0) - dt);
  for (const c of G.world.pois) if (c.born < 1) { c.born = Math.min(1, c.born + dt * 2.6); const v = c.born - 1; c.g.scale.setScalar(Math.max(.01, 1 + 2.7 * v * v * v + 1.7 * v * v)); }
  for (const st of W.stalls) if (st.mesh) { st.mesh.rotation.y += dt * (W.near === st ? 2.4 : .7); st.mesh.position.y = 1.75 + Math.sin(G.time * 2 + st.slot) * .07 + (W.near === st ? .18 : 0); }
  WO.step(dt, !W.cleared && (W.room.kind === 'fight' || !!W.boss));
  if (W.zone) { W.zone.wall.material.opacity = inZone() ? .5 : .22 + .08 * Math.sin(G.time * 4); }
  if (W.room.kind === 'fight') fight(dt);
  else if (W.bossIn > 0 && (W.bossIn -= dt) <= 0) summon();
  findNear();
  // Wer den Anschluss verliert, kommt ungesehen nach. So bleibt keine Welle hängen, und niemand verschwindet vor den Augen des Spielers.
  for (const e of G.enemies) if (!e.prop && !e.busy) regroup(e, G.world.world, pl.pos, pl.yaw, dt, ok => place(14, 22, ok));
  const n = W.near; if (!n || !inp.hit('KeyE')) return;
  if (n.kind === 'chest') openChest(n); else if (n.kind === 'boost') openBoost(n); else if (n.kind === 'totem') startWave(n); else if (n.kind === 'buy') buy(n); else if (n.kind === 'reroll') reroll(); else if (n.door.kind === 'home') { sfx.totem(); finish(false); } else { sfx.totem(); enter(n.door); }
}
// ---------- Ablauf ----------
const screens = ['title', 'ask', 'pause', 'end'], show = id => { for (const s of screens) $(s).hidden = s !== id; document.body.classList.toggle('playing', !id); if (id) $(id).querySelector('button.main')?.focus({ preventScroll: true }); };
// Nach Esc sperrt der Browser die Maus erst nach gut einer Sekunde wieder. Deshalb mehrere Versuche.
let locking = 0; function lock(tries = 6) { const id = ++locking; if (inp.fake) return; const go = () => { if (id !== locking || inp.locked) return; Promise.resolve(retro.canvas.requestPointerLock()).catch(() => { if (--tries > 0) setTimeout(go, 350); else esc.nudge(); }); }; go(); }
const unlock = () => { locking++; document.exitPointerLock?.(); };
// Ladebild zeigen, work ausführen, dann done. dots: Tag der Woche, -1 = ohne
// Die Kamerafahrt im Titel blendet das Bild an jedem Schnitt aus. Wer genau dann das Tutorial startet, bekäme sonst einen dunklen Raum
function curtain(a, b, c, dots, work, done) {
  loading({ a, b, c, least: dots < 0 ? 0 : 1500, dots: dots < 0 ? [] : Array.from({ length: DAYS }, (_, i) => i < dots ? 'done' : i === dots ? 'now' : ''), done, steps: [() => { retro.canvas.style.opacity = ''; return work(); }, () => retro.renderer.compile(G.scene, cam), () => retro.renderer.compile(stage.scene, stage.cam)] });
}
// ---------- Run speichern ----------
// Schreibt den Run fest: beim Betreten eines Raums, nach dem Sieg und bei jeder Pause. Im laufenden Kampf gilt weiter der Stand vom Betreten.
function keep(entered = false) {
  if (!run?.live || (state === 'load' && !entered)) return; const shop = W.room.kind === 'shop';
  if (!entered && !W.cleared && !shop) return saved && store(leaveFight(saved, { life: run.life, phoenix: run.phoenix, mods: run.mods, hp: P.hp, hpMax: G.hpMax }));
  const buys = W.stalls.filter(st => st.kind === 'buy');
  store(pack({ run, P, purse, chain: CH.best, gun: wep.spec.id, ability: S.ability, cleared: W.cleared, gifts: chests().filter(c => c.gift && !c.open).map(c => c.from), shop: shop ? { offers: buys.map(st => st.gone ? null : st.id), stars: buys.map(st => !!st.star), rerolls: W.rerolls } : null }));
}
// Der Run ist vorbei: Spielstand löschen
function over() { if (!run?.live) return; run.live = false; store(null); }
// Mit gespeichertem Run zurück ins Lager
function leave() { keep(); const fresh = !W.cleared && W.room.kind !== 'shop'; newRun(); toCamp(null, ['RUN SAVED', `THE ORANGE PORTAL TAKES YOU BACK TO ${savedAt(saved).toUpperCase()}${fresh ? ', THE ROOM STARTS OVER' : ''}`]); }
// Durch das orange Portal zurück in den gespeicherten Run, mit dessen Waffe, Ability und Flammen
function goOn() {
  const q = saved; initAudio(); lock(); newRun(q.seed); resetRun(); Object.assign(run, revive(q)); Object.assign(P, q.stats); purse = q.purse; CH.best = q.chain;
  S.weapon = q.gun; S.ability = q.ability; save(); wep.equip(guns.find(g => g.id === q.gun)); applyBoosts(); enter(run.room, q);
}
// Stellt einen schon geschafften Raum oder den Händler so hin, wie man ihn verlassen hat
function restore(q) {
  if (q.shop) { restock(q.shop.offers); W.rerolls = q.shop.rerolls; W.stalls.forEach((st, i) => { st.star = !!q.shop.stars[i]; }); }
  if (!q.cleared) return; W.done = W.cleared = true; W.bossIn = 0; WO.clear(); for (const e of G.enemies.filter(e => e.kind === 'crystal')) { G.enemies.splice(G.enemies.indexOf(e), 1); e.remove(); } seal();
  openPortals(doors(run.seed, W.room.week, W.room.day)); for (const from of q.gifts) reward(G.player.pos, from);
}
function newRun(seed = randomSeed()) { run = { seed, room: { kind: 'fight', type: 'hunt', week: 0, day: 1 }, rooms: 0, totems: 0, bosses: 0, chests: 0, paid: 0, bought: 0, items: [], boosts: [], ranks: [], least: [], clays: 0, shotsHit: 0, heads: 0, top: 0, combo: 0, trial: cleanTrial(S.trial), flames: flames(S.trial), mods: effects(S.trial), earned: null, second: null, phoenix: 0 }; run.life = run.mods.life; purse = 0; applyBoosts(); }
// q: gespeicherter Run, der hier weitergeht
function enter(room, q) {
  state = 'load'; G.safe = true; show(null); const t = ROOMS[room.type], task = t.task(goalFor(room.type, room.week, room.day));
  // Prüfung "No healing": nur ein Teil kommt mit jedem neuen Raum zurück
  const fresh = run.mods.heal || (!room.week && room.day === 1); curtain(`Week ${room.week + 1}  -  Day ${room.day} of ${DAYS}`, room.kind === 'fight' ? BIOMES[biomeFor(run.seed, room.week)].name : t.name === 'SHOP' ? 'The Trader' : room.type === 'king' ? 'The Goblin King' : 'The Boss', task, room.day - 1, () => loadRoom(room), () => {
    P.hp = q ? Math.min(G.hpMax, q.hp) : fresh ? G.hpMax : Math.min(G.hpMax, P.hp + G.hpMax * REFILL); P.hurt = P.guard = 0; P.foe = null; wep.ammo = cfg.g.mag; wep.rel = -1; inp.clear(); state = 'play'; G.safe = false; say(room.kind === 'fight' ? t.name : W.gen.name.toUpperCase(), task.toUpperCase(), t.col); banner.day = true; if (q) { restore(q); if (q.cleared) say('WELCOME BACK', q.gifts.length ? 'YOUR CHEST IS STILL HERE' : 'TAKE A PORTAL WHEN YOU ARE READY', '#4dffb0'); } keep(true); if (!inp.locked) pause(); });
}
function resetRun() {
  run.live = true; Object.assign(P, { hp: 100, money: 0, mp: 0, kills: 0, streak: 0, st: 0, hits: 0, hitT: 0, hurt: 0, dmg: [], shots: 0, time: 0, foe: null }); P.nth = P.trickLoads = CH.best = 0; Object.assign(X, { stop: 0, slow: 0, label: null, mark: null, impact: 0, flash: 0 });
}
function start() {
  initAudio(); lock(); newRun(); resetRun(); if (book.has('perk', 'purse')) P.money = 25; if (book.has('perk', 'gift')) run.items.push(rollItem(0)); run.heart = book.has('perk', 'heart'); applyBoosts(); enter(run.room);
}
// ---------- Esc-Menü ----------
// Was rechts im Menü steht: Ausrüstung, Zahlen und Gesammeltes, im Lager nur die Ausrüstung
const trialRows = t => [{ s: HEATS[t.level].name, col: '#ffd23c' }, ...t.mods.map(id => ({ s: TRIALS[id].name, col: TRIALS[id].f > 0 ? '#ff8a5a' : '#7fd8ff' }))];
function sheet(camp) {
  const a = ABILITIES[skill()], g = wep.spec, { week, day, type } = W.room, loadout = [{ name: g.name, desc: `${g.dmg}${g.pellets > 1 ? ` x ${g.pellets}` : ''} damage, ${g.rate} shots per second, magazine ${g.mag}`, col: '#ffd23c' }, { name: a.name, desc: `${a.desc}. Key ${label('ability')}, ready again after ${+coolOf(skill()).toFixed(1)} s`, col: a.col }]; if (!camp && run.second) { const b = ABILITIES[run.second]; loadout.push({ name: b.name, desc: `${b.desc}. Key ${label('ability2')}, ready again after ${+coolOf(run.second, SECOND).toFixed(1)} s`, col: b.col }); }
  if (camp) { const b = S.record; return { sub: 'Take your time', loadout, items: [], boosts: [], trials: trialRows(S.trial), stats: [['Player rank', FLAME_RANKS[myRank().r].name], ['Next run', heat(flames(S.trial))], ...(saved ? [['Saved run', `Week ${saved.room.week + 1}, day ${saved.room.day}`]] : []), ...(b ? [['Best run', `Week ${b.week + 1}, day ${b.day}`]] : [])] }; }
  return { restart: !W.cleared && W.room.kind !== 'shop', sub: `Week ${week + 1}, day ${day}: ${W.bio.name}`, loadout, empty: 'No items yet. Open chests or visit the trader on day 6.', boosts: boostRows(), trials: trialRows(run.trial),
    stats: [['Flames', heat(run.flames)], ['Goal', type === 'hunt' && !W.cleared ? `${ROOMS[type].name}, ${Math.min(W.kills, W.goal.kills)} of ${W.goal.kills} goblins` : ROOMS[type].name], ['Time', clock(P.time)], ['Gold', P.money], ['Kills', P.kills], ['Rooms cleared', run.rooms], ['Best style rank', run.ranks.length ? RANKS[Math.max(...run.ranks)].n : '-'], ['Highest damage', run.top], ['Longest chain', CH.best]],
    items: Object.keys(ITEMS).filter(id => count(run.items, id)).map(id => ({ name: ITEMS[id].name, n: count(run.items, id), cat: CATS[ITEMS[id].cat], desc: about(id), col: RARITY[ITEMS[id].rar].col, icon: itemIcon(id) })) };
}
let back = 'play'; function pause(page) { if (state !== 'play' && state !== 'lobby') return; if (page) unlock(); back = state; state = 'pause'; save(); keep(); esc.open(W.side?.mode || (back === 'lobby' ? 'camp' : 'run'), W.side?.sheet?.() || sheet(back === 'lobby'), page); show('pause'); }
function resume() { state = back; show(null); inp.clear(); P.trig = true; }
function finish(quit) {
  over(); state = 'end'; G.safe = true; unlock(); const { week, day, type } = run.room, b = S.record, rec = !b || week * DAYS + day > b.week * DAYS + b.day; if (rec) { S.record = { week, day }; save(); }
  const won = run.won && P.hp > 0; save(); if (won) sfx.bosswin();
  $('endT').textContent = won ? 'You won!' : quit ? 'Run ended' : 'You died'; $('endP').textContent = `${won ? 'The Goblin King has fallen. You went home' : quit ? 'You stopped' : 'The goblins got you'} in week ${week + 1}, day ${day} (${ROOMS[type].name.toLowerCase()}, ${W.bio.name}).` + (run.earned ? ` ${wep.spec.name} and ${ABILITIES[S.ability].name} played at ${FLAME_RANKS[run.earned].name}.` : '') + (rec ? ' New record.' : '');
  $('res').innerHTML = [['Flames', heat(run.flames)], ['Player rank', FLAME_RANKS[myRank().r].name], ['Time', clock(P.time)], ['Week reached', week + 1], ['Rooms cleared', run.rooms], ['Bosses defeated', run.bosses], ['Totems cleared', run.totems], ['Boost totems used', run.boosts.length], ['Chests opened', run.chests], ['Items collected', run.items.length], ['Bought at the trader', run.bought], ['Kills', P.kills], ['Headshots', run.heads], ['Highest damage', run.top], ['Most bonuses in one hit', run.combo], ['Longest trick chain', CH.best], ['Trick reloads', P.trickLoads], ['Clay discs hit', run.clays], ['Best style rank', run.ranks.length ? RANKS[Math.max(...run.ranks)].n : '-'], ['Gold', P.money]].map(([a, v]) => `<span>${a}</span><b>${v}</b>`).join(''); show('end');
}
// Hauptmenü ist das begehbare Lager. Davor liegt der Titel: Die Kamera fliegt durchs Lager (flyby.js), ein Klick irgendwohin startet.
function title() {
  state = 'load'; G.safe = true; newRun(); show(null);
  curtain('Loading', 'Trickshot Goblins', '', -1, () => { loadRoom({ kind: 'lobby', type: 'start', week: 0, day: 1 }); Object.assign(P, { hurt: 0, money: 0, cool: 0, foe: null }); wep.ammo = cfg.g.mag; wep.rel = -1; banner = null; }, () => { state = 'title'; FLY.start(); bestLine(); show('title'); });
}
// Klick im Titel: Die Kamera fliegt in die Augen des Spielers, erst dann geht es los
function walk() { if (state !== 'title') return; state = 'dive'; FLY.leave(); show(null); inp.clear(); sfx.fling(); }
function land() { state = 'lobby'; retro.canvas.style.opacity = ''; inp.pressed.clear(); G.safe = false; P.trig = true; wep.raise(); if (!inp.locked) pause(); }
const eyeDir = new THREE.Vector3();
function fly(rd) {
  const skip = inp.hit('Fire') || inp.hit('Space'), held = inp.k; inp.k = new Set(); inp.pressed.clear(); inp.m = [false, false, false]; inp.dx = inp.dy = 0; G.time += rd; camp(C.step(rd)); inp.k = held; retro.u.hurt.value = 0;
  let v; if (state === 'title') v = FLY.step(rd, S.fov / 78); else { const p = cam.position, d = cam.getWorldDirection(eyeDir); v = skip ? null : FLY.dive(rd, { p: [p.x, p.y, p.z], look: [p.x + d.x * 14, p.y + d.y * 14, p.z + d.z * 14], fov: cam.fov }); if (!v) return land(); }
  cam.position.set(...v.p); cam.lookAt(...v.look); cam.fov = v.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); G.world.sky.position.copy(cam.position); retro.canvas.style.opacity = v.light < 1 ? v.light.toFixed(3) : '';
}
// Tutorial: beim ersten Betreten des Lagers wird einmal gefragt, danach startet es über den Titel
function learn() { state = 'load'; G.safe = true; show(null); curtain('Tutorial', 'Sniper School', '', -1, () => { loadRoom({ kind: 'learn', type: 'start', week: 0, day: 1 }); calmDown(); }, arrive); }
// Eine Lektion aus dem Trainingsraum starten (training.js)
function train(id) { const L = lesson(id); state = 'load'; G.safe = true; show(null); curtain(`Training  -  ${LEVELS[L.lv].name}`, L.name.join(' '), L.learn, -1, () => { loadRoom({ kind: 'lesson', type: 'start', id, week: 0, day: 1 }); calmDown(); }, arrive); }
// Zurück ins Lager, auf Wunsch an einen bestimmten Ort: { x, z, yaw }
// note: Meldung zur Begrüßung statt der üblichen, [Titel, Text]
function toCamp(at, note) { state = 'load'; G.safe = true; show(null); curtain('Back to the', 'Camp', '', -1, () => { loadRoom({ kind: 'lobby', type: 'start', week: 0, day: 1 }); if (at) G.player.spawn(at.x, 0, at.z, at.yaw || 0); W.note = note; calmDown(); }, arrive); }
const calmDown = () => { Object.assign(P, { hp: G.hpMax, hurt: 0, money: 0, cool: 0, foe: null }); Object.assign(X, { slow: 0, label: null, wow: null, stack: 0 }); wep.rel = -1; banner = null; }, arrive = () => { state = 'lobby'; G.safe = false; inp.clear(); P.trig = true; if (!inp.locked) pause(); };
const answer = yes => { S.asked = true; save(); initAudio(); lock(); if (yes) return learn(); show('title'); if (inp.locked) walk(); };
const bestLine = () => { const b = S.record; const wins = book.l.n.wins || 0, me = myRank().r; $('best').textContent = (saved ? `Saved run: ${savedAt(saved)}. ` : '') + (me ? `Player rank: ${FLAME_RANKS[me].name}. ` : '') + (b ? `Best run: week ${b.week + 1}, day ${b.day}${wins ? `. Kings defeated: ${wins}` : ''}` : ''); };
// ---------- Menüs ----------
function selectGun(id) {
  const g = guns.find(q => q.id === id && book.has('gun', id)) || guns[0]; S.weapon = g.id; save(); wep.equip(g); applyBoosts(); wep.ammo = g.mag;
}
// Überträgt alle Einstellungen. k: nur das hat sich geändert
function apply(k) {
  const g = cfg.g; Object.assign(inp, { sens: .0022 * S.sens, flip: S.invertY ? -1 : 1, toggleAim: S.aimToggle, map: keyMap(S.binds) }); setVolume(S.vol); setMix({ gun: S.vGun, foe: S.vFoe, move: S.vMove, ui: S.vUi, voice: S.vVoice });
  Object.assign(g, { gShake: S.shake, gFlash: S.flash, gFx: .8 * S.fx, txt: S.textfx, aimS: .45 * S.aimSens }); Object.assign(G, { fov: S.fov, autoReload: S.autoReload, numK: S.numbers, trickList: S.trickList, zen: S.zen, cross: { kind: S.cross, col: S.crossCol, size: S.crossSize } });
  if (G.player) G.player.bobK = S.bob; const u = retro.u; u.ink.value = S.ink; u.sat.value = 1.02 * S.sat; u.bright.value = S.bright; if (retro.pixel !== S.pixel) retro.setPixel(S.pixel);
  // Im Pausenbild sofort zeigen, dort rechnet keine Kamera mit
  if (k === 'fov') { X.fov = cam.fov = S.fov; cam.updateProjectionMatrix(); } if (k === 'shadows') shade(); if (k === 'free') { own(); if (W?.room.kind === 'lobby') { selectGun(S.weapon); relock(); } } if (k?.startsWith?.('cross')) esc.cross();
}
// Die Einstellung "Everything unlocked" wirkt sofort auf das, was im Lager steht
function relock() { const p = G.player, at = { ...p.pos }, yaw = p.yaw; loadRoom(W.room); G.player.spawn(at.x, at.y, at.z, yaw); }
function shade() { if (!W) return; const s = W.sun, n = S.shadows === 'low' ? 1024 : 2048; s.castShadow = S.shadows !== 'off'; if (s.shadow.mapSize.x !== n) { s.shadow.mapSize.set(n, n); s.shadow.map?.dispose(); s.shadow.map = null; } s.shadow.needsUpdate = true; }
const TEST = { vol: () => sfx.shot(wep.spec.id), vGun: () => sfx.shot(wep.spec.id), vFoe: () => { sfx.hit(); sfx.head(); }, vMove: () => sfx.move('jump'), vUi: () => sfx.take(), vVoice: () => speak('stylish', { at: 0, sure: true }) };
// Was die Seite des Flammenschreins anzeigt und ändert
const FIRE = { get trial() { return S.trial; }, get ranks() { return S.ranks; }, guns, abilities: Object.entries(ABILITIES).map(([id, a]) => ({ id, name: a.name })), change: t => { S.trial = cleanTrial(t); W.pyre?.set(flames(S.trial)); save(); } };
const esc = new Menu(S, TABS, { book, flame: FIRE, change: k => { apply(k); save(); }, sample: k => { initAudio(); TEST[k]?.(); }, click: () => { initAudio(); sfx.ui(); }, resume: () => { initAudio(); lock(); if (inp.fake) resume(); }, leave: () => { lock(); leave(); }, quit: () => { if (W.side) { lock(); return W.side.quit ? W.side.quit() : toCamp(); } back === 'lobby' ? title() : finish(true); }, back: () => show('title') });
$('play').onclick = () => { initAudio(); if (!S.asked) { sfx.ui(); return show('ask'); } lock(); if (inp.locked) walk(); }; $('learnT').onclick = $('askYes').onclick = () => answer(true); $('askNo').onclick = () => answer(false);
addEventListener('keydown', e => { if (e.code === 'Escape' && !$('ask').hidden) show('title'); }); $('again').onclick = start; $('menu').onclick = title;
$('setT').onclick = () => { initAudio(); sfx.ui(); esc.open('title'); show('pause'); };
// Wer in der Auswahl Esc gedrückt hat, holt die Maus mit einem Klick zurück
// Mausrad wechselt zwischen Waffe und Messer. Ein Schwung am Rad zählt nur einmal.
let wheelT = -1e3; addEventListener('wheel', e => { if (!inp.locked || !e.deltaY || (state !== 'play' && state !== 'lobby')) return; const t = performance.now(); if (t - wheelT > 160) inp.pressed.add('Wheel'); wheelT = t; }, { passive: true });
retro.canvas.addEventListener('mousedown', () => { if (state === 'boost' && !inp.locked) lock(); });
inp.onLock = l => { if (!l) { if (state === 'replay') endReplay(); pause(); } else if (state === 'pause') resume(); else walk(); };
addEventListener('keydown', e => { if ((e.code === 'Tab' || e.code === 'Escape') && inp.locked && !esc.isOpen) { e.preventDefault(); unlock(); } });
retro.onResize(r => { cam.aspect = wep.cam.aspect = r.aspect; cam.updateProjectionMatrix(); wep.cam.updateProjectionMatrix(); fitHud(hud); });
// ---------- Replay ----------
// Läuft von allein nach einem krassen Schuss (Einstellung "Auto replay") oder auf Tastendruck. Die Welt steht so lange still.
const REC = G.rec = new Recorder(G), RP = new Replay(G, REC); G.combat = C; rope.userData.pov = true; let asked = 0, from = 'play';
function watch(rd) {
  if (inp.hit('KeyT')) { if (REC.last) asked = 1.5; else { sfx.deny(); X.label = { t: 0, s: 'NO HIT TO REPLAY YET' }; } }
  let s = null, auto = false; if (asked > 0) { asked -= rd; s = REC.ask(); } else if (state === 'play' && (s = REC.due(S.replay, W.cleared))) auto = true;
  if (s) { asked = 0; from = state; state = 'replay'; RP.start(s, auto); }
}
// Zurück ins Spiel mit einem kurzen Moment Zeitlupe, damit man sich wieder zurechtfindet
function endReplay() { RP.end(); state = from; P.trig = true; X.slow = X.slowMax = .45; }
// ---------- Anzeige ----------
const V = new THREE.Vector3();
// Wegweiser zum Ziel: sitzt über dem Ziel oder klebt am Bildrand
function marker(o, col, w, h, label, up = 5.4) {
  V.set(o.x, o.y + up, o.z).project(cam); const back = V.z > 1; let x = V.x * (back ? -1 : 1), y = -V.y * (back ? -1 : 1); if (back) y = 1; const m = Math.max(Math.abs(x) / .9, Math.abs(y) / .66, back ? 1 / .9 : 0); if (m > 1) { x /= m; y /= m; }
  if (!label && Math.hypot(x * w, y * h) < 44 && m <= 1) return; const a = Math.round((x * .5 + .5) * w), b = Math.round((y * .5 + .5) * h);
  for (const [c, s] of [['#120c18', 5], [col, 3]]) { hx.fillStyle = c; for (let i = -s; i <= s; i++) hx.fillRect(a - (s - Math.abs(i)), b + i, (s - Math.abs(i)) * 2 + 1, 1); } if (label) text(hx, label, a, b - 16, { b: 1, align: .5, col: '#fff', col2: col }); text(hx, `${Math.round(flat(o, G.player.pos))}M`, a, b + 7, { align: .5 });
}
// Schaden der letzten 5 Sekunden über der Puppe
function dummyHud(w, h) {
  const d = G.enemies.find(e => e.dummy); if (!d) return; W.log = W.log.filter(q => G.time - q[0] < 5); V.set(d.p.x, 3.5, d.p.z).project(cam); if (V.z >= 1) return;
  const a = Math.round((V.x * .5 + .5) * w), b = Math.round((-V.y * .5 + .5) * h); if (W.log.length) text(hx, `${W.log.reduce((s, q) => s + q[1], 0)} IN 5S`, a, b + 10, { b: 1, align: .5, col: '#fff27a', col2: '#ffd23c' });
}
// Unten Mitte: die Ability mit Abklingzeit
const HP_W = 100; function abilityHud(w, h) {
  const l = 26, x0 = state === 'play' || state === 'dying' ? HP_W + 14 : 8, y = h - 23, box = (c, id, key, x) => { const on = c.n > 0, q = c.cd > 0 ? 1 - c.cd / c.full : 1;
    hx.fillStyle = '#120c18'; hx.fillRect(x, y, l, 12); hx.fillStyle = ABILITIES[id].col; hx.globalAlpha = on ? .9 : .35; hx.fillRect(x + 1, y + 1, Math.round((l - 2) * (on ? 1 : q)), 10); hx.globalAlpha = 1; text(hx, on ? label(key) : String(Math.ceil(c.cd)), x + l / 2, y + 2, { align: .5 });
    // Mehrere Ladungen: ein Punkt je Ladung, der nächste füllt sich
    if (c.max > 1) for (let i = 0; i < c.max; i++) { hx.fillStyle = '#120c18'; hx.fillRect(x + i * 7, y - 5, 6, 4); hx.fillStyle = i < c.n ? '#ffffff' : ABILITIES[id].col; hx.fillRect(x + i * 7 + 1, y - 4, i < c.n ? 4 : i === c.n ? Math.round(4 * q) : 0, 2); } };
  box(A, skill(), 'ability', x0); if (run.second && state !== 'lobby') box(B, run.second, 'ability2', x0 + l + 4);
  // Nach einem guten Schuss: Hinweis auf die Replay-Taste
  const s = REC.last, age = s ? REC.t - s.t : 9; if (age < 5 && s.r.level > 0) text(hx, `${label('replay')}: REPLAY`, w / 2, h - 40, { align: .5, col: '#fff', col2: '#ffd23c', a: Math.min(1, (5 - age) * 2) });
}
// Schilder über den Podesten und die Karte zu dem, was man gerade ansieht
function campHud(w, h) {
  C.drawAim(hx, lastRd, w, h); C.drawGun(hx, lastRd, w, h); WO.draw(hx, w, h); abilityHud(w, h);
  const n = W.near; for (const st of W.stalls) { if (st === n || st.kind !== 'ability' || flat(st, G.player.pos) > 10) continue; V.set(st.x, 3.3, st.z).project(cam); if (V.z > 1) continue; const on = chosen(st), col = st.lock ? '#8b90a0' : on ? '#4dffb0' : ABILITIES[st.id].col; text(hx, ABILITIES[st.id].name, (V.x * .5 + .5) * w | 0, (-V.y * .5 + .5) * h | 0, { align: .5, col, col2: col }); }
  if (G.player.pos.z < HALL.gate) for (const p of G.world.pois) if (p.kind === 'portal') marker(p, ROOMS[p.door.type].col, w, h, ROOMS[p.door.type].name, 6.8 + (p.door.kind === 'saved' ? Math.min(7, flat(p, G.player.pos) * .2) : 0)); dummyHud(w, h);
  // Über dem Schrein steht, wie schwer der nächste Run wird
  if (n?.kind !== 'flame' && flat(FLAME, G.player.pos) < 13) { const f = flames(S.trial), q = FLAME_RANKS[rankFor(f)]; V.set(FLAME.x, 3.9, FLAME.z).project(cam); if (V.z < 1) { const x = (V.x * .5 + .5) * w | 0, y = (-V.y * .5 + .5) * h | 0; text(hx, flameCount(f), x, y, { b: 1, align: .5, col: q.hi, col2: q.col }); text(hx, q.name, x, y + 10, { align: .5, col: q.col, col2: q.col }); } }
  if ((W.hello = (W.hello ?? 7) - lastRd) > 0) { const [a, b] = W.note || ['CAMP', 'WEAPONS LEFT, ABILITIES RIGHT, PORTAL AHEAD, TRAINING BEHIND YOU']; text(hx, a, w / 2 | 0, 8, { b: 1, s: 2, align: .5, col: '#fff', col2: '#ffd23c' }); if (!n) text(hx, b, w / 2 | 0, 30, { align: .5, col: '#fff', col2: '#c9d6ea' }); }
  if (n?.door?.kind === 'saved') { const { room, trial, gun, ability } = saved, f = flames(trial), q = FLAME_RANKS[rankFor(f)]; [[`${label('use')}: CONTINUE RUN`, '#fff', ROOMS.saved.col], [`${savedAt(saved)}: ${ROOMS[room.type].name}${saved.cleared ? ' CLEARED' : ''}`, '#fff', '#c9d6ea'], [`${guns.find(g => g.id === gun).name}, ${ABILITIES[ability].name}`, '#fff', '#c9d6ea'], [`${HEATS[trial.level].name}: ${heat(f)}`, q.hi, q.col]].forEach(([s, col, col2], i) => text(hx, s, w / 2 | 0, h * .62 + i * 12, { align: .5, col, col2 })); }
  else if (n?.kind === 'portal' && W.sure > 0) { text(hx, `${label('use')} AGAIN: START A NEW RUN`, w / 2 | 0, h * .62, { align: .5, col: '#ff8a8a', col2: '#ff5a5a' }); text(hx, `YOUR SAVED RUN (${savedAt(saved)}) WILL BE LOST`, w / 2 | 0, h * .62 + 12, { align: .5, col: '#ff8a8a', col2: '#ff5a5a' }); }
  else if (n?.kind === 'portal') { const f = flames(S.trial), q = FLAME_RANKS[rankFor(f)]; text(hx, `${label('use')}: START RUN`, w / 2 | 0, h * .62, { align: .5, col: '#fff', col2: ROOMS.start.col }); text(hx, `${HEATS[S.trial.level].name}: ${heat(f)}`, w / 2 | 0, h * .62 + 12, { align: .5, col: q.hi, col2: q.col }); }
  else if (n?.kind === 'lesson') LES.card(hx, n, w, h);
  else if (n?.kind === 'flame') text(hx, `${label('use')}: FLAME SHRINE, CHOOSE YOUR DIFFICULTY`, w / 2 | 0, h * .62, { align: .5, col: '#fff', col2: '#ff9a4a' });
  else if (n?.kind === 'book') text(hx, `${label('use')}: READ THE TRICK BOOK`, w / 2 | 0, h * .62, { align: .5, col: '#fff', col2: '#ffd23c' });
  else if (n) card(n, w, h);
}
function card(n, w, h) {
  const on = chosen(n), bw = Math.min(w - 16, 260), bx = Math.round((w - bw) / 2), gun = n.kind === 'gun', g = gun && guns.find(q => q.id === n.id), a = !gun && ABILITIES[n.id], bh = gun ? 80 : 56, by = Math.round(h - bh - 48), cx = bx + bw / 2, col = gun ? '#ffd23c' : a.col;
  stoneFrame(hx, bx, by, bw, bh); text(hx, gun ? g.name : a.name, cx, by + 6, { b: 1, align: .5, col, col2: col });
  if (gun) [['DAMAGE', Math.sqrt(g.dmg * g.pellets / 165)], ['FIRE RATE', Math.sqrt(g.rate / 14)], ['MAGAZINE', Math.sqrt(g.mag / 100)], ['RECOIL', g.recoil / 1.9]].forEach(([s, v], i) => { const y = by + 20 + i * 11; text(hx, s, bx + 10, y); hx.fillStyle = '#120c18'; hx.fillRect(bx + 76, y, bw - 86, 7); hx.fillStyle = col; hx.fillRect(bx + 76, y, Math.round((bw - 86) * Math.min(1, v)), 7); });
  else { text(hx, a.desc, cx, by + 21, { align: .5 }); text(hx, `COOLDOWN ${a.cool}S`, cx, by + 32, { align: .5, col: '#aeb6c4', col2: '#8b90a0' }); }
  if (n.lock) { const q = book.task(n.kind, n.id), x = cx + (W.broke > 0 ? Math.sin(W.broke * 50) * W.broke * 8 : 0); hx.fillStyle = '#10212f'; hx.fillRect(bx, by + 18, bw, bh - 18); text(hx, 'LOCKED', x, by + 21, { align: .5, col: '#ff8a8a', col2: '#ff5a5a' }); text(hx, q.text, cx, by + 33, { align: .5 }); return void text(hx, `${book.progress(q)}/${q.need}`, cx, by + 44, { align: .5, col: '#fff27a', col2: '#ffd23c' }); }
  { const r = S.ranks[n.kind][n.id]; if (r) { const q = FLAME_RANKS[r]; text(hx, q.name, bx + bw - 8, by + 6, { align: 1, col: q.hi, col2: q.col }); } }
  text(hx, on ? 'EQUIPPED' : `${label('use')}: TAKE`, cx, by + bh - 13, { align: .5, col: on ? '#4dffb0' : '#fff27a', col2: on ? '#4dffb0' : '#ffd23c' });
}
function drawBanner(dt, cx, h, y = h * .27) { if (!banner) return; banner.t += dt; const t = banner.t, a = Math.max(0, Math.min(1, (3 - t) * 3)), s = t < .12 ? 3.4 - t * 11 : 2; text(hx, banner.a, cx, y, { s, b: 1, align: .5, col: '#fff', col2: banner.col, a }); text(hx, banner.b, cx, y + 24, { align: .5, a }); if (t > 3) banner = null; }
function shopHud(w, h) {
  for (const st of W.stalls) { const up = st.kind === 'buy' ? 2.9 : 2.5; V.set(st.x, up, st.z).project(cam); if (V.z > 1 || st.gone || flat(st, G.player.pos) > 22) continue; const a = Math.round((V.x * .5 + .5) * w), b = Math.round((-V.y * .5 + .5) * h), pay = st.kind === 'buy' ? cost.buy(st.id) : cost.reroll(), poor = pay > P.money; text(hx, pay ? `${pay} G` : 'FREE', a, b, { align: .5, col: poor ? '#ff8a8a' : '#fff27a', col2: poor ? '#ff5a5a' : '#ffd23c' }); }
  for (const st of W.stalls) if (st.star && !st.gone) { V.set(st.x, 1.75, st.z).project(cam); if (V.z < 1 && flat(st, G.player.pos) < 22) text(hx, 'STYLE OFFER', Math.round((V.x * .5 + .5) * w), Math.round((-V.y * .5 + .5) * h) + 34, { align: .5, col: '#fff6a8', col2: '#ffb01f' }); }
  dummyHud(w, h);
  const n = W.near; if (!n || (n.kind !== 'buy' && n.kind !== 'reroll')) return; const buyIt = n.kind === 'buy', it = buyIt && ITEMS[n.id], col = buyIt ? RARITY[it.rar].col : '#f4ead0', head = buyIt ? it.name : 'Reroll', lines = wrap(buyIt ? about(n.id) : 'New offers', Math.min(w - 36, 320)), cat = buyIt && CATS[it.cat], pay = buyIt ? cost.buy(n.id) : cost.reroll(), poor = pay > P.money, more = lines.length * 10 + (buyIt ? 1 : -9);
  const bw = Math.min(w - 16, Math.max(170, ...lines.map(s => Math.ceil(textW(s)) + 20))), bx = Math.round((w - bw) / 2 + (W.broke > 0 ? Math.sin(W.broke * 50) * W.broke * 8 : 0)), by = Math.round(h * .64); stoneFrame(hx, bx, by, bw, 41 + more); const cx = bx + bw / 2;
  text(hx, buyIt ? `${head}   ${RARITY[it.rar].name}${count(run.items, n.id) ? `   x${count(run.items, n.id)}` : ''}` : head, cx, by + 6, { b: 1, align: .5, col, col2: col }); if (cat) text(hx, `${cat.name} item`, cx, by + 17, { align: .5, col: cat.col, col2: cat.col }); lines.forEach((s, i) => text(hx, s, cx, by + (cat ? 28 : 18) + i * 10, { align: .5 })); text(hx, `${label('use')}: ${buyIt ? 'BUY' : 'REROLL'}   ${gold(pay)}`, cx, by + 27 + more, { align: .5, col: poor ? '#ff8a8a' : '#fff27a', col2: poor ? '#ff5a5a' : '#ffd23c' });
}
function drawHud(dt) {
  const w = hud.w, h = hud.h, cx = w / 2 | 0, cy = h / 2 | 0, pl = G.player, { kind, type, week, day } = W.room, near = W.near; hx.clearRect(0, 0, w, h); hx.imageSmoothingEnabled = false; if (state === 'replay') return RP.draw(hx, w, h, label('jump')); if (state === 'chest') return stage.draw(hx, w, h); if (state === 'boost') return menu.draw(hx, w, h); if (state === 'lobby') return W.side ? W.side.draw(hx, w, h, dt) : campHud(w, h); if (state !== 'play' && state !== 'dying') return;
  const gift = G.world.pois.find(p => p.gift && !p.open), portals = G.world.pois.filter(p => p.kind === 'portal');
  if (gift && gift !== near) marker(gift, '#ffd23c', w, h);
  if (W.cleared || kind === 'shop') for (const p of portals) marker(p, ROOMS[p.door.type].col, w, h, ROOMS[p.door.type].name, kind === 'shop' ? 8.2 : 6.8);
  else if (W.zone && !W.done && !inZone()) marker(W.zone, ROOMS.hold.col, w, h, 'ZONE', 3);
  else if (type === 'destroy') for (const e of G.enemies) if (e.kind === 'crystal') marker(e.p, ROOMS.destroy.col, w, h, null, 5);
  C.drawAim(hx, dt, w, h); C.drawGun(hx, dt, w, h); P.mp = Math.max(0, P.mp - dt * 6);
  // Unten links: Leben und Gold
  topRow(hx, [['coin', String(P.money), P.mp > 0 ? '#fff27a' : '#fff', P.mp]], 8, h - 37); hpBar(hx, Math.max(0, P.hp), G.hpMax, 8, h - 23, HP_W);
  const all = chests();
  radar(hx, w, pl, [...all.filter(c => !c.open && !c.sealed).map(c => [c.x, c.z, c.gold ? '#fff27a' : '#ffa62b', 'punkt']), ...W.totems.filter(s => !s.used && !s.sealed).map(s => [s.x, s.z, '#d05cff', 'raute']), ...W.boosts.filter(b => !b.used && !b.sealed).map(b => [b.x, b.z, b.boost.col, 'pfeil']), ...G.enemies.map(e => [e.p.x, e.p.z, e.prop ? (e.dummy ? '#c9d6ea' : e.clay ? '#ffb347' : '#c56bff') : e.boss ? '#ff2a7a' : '#ff3b30', e.wave || e.boss || (e.prop && !e.clay) ? 'quadrat' : 'punkt']), ...(W.zone && !W.done ? [[W.zone.x, W.zone.z, ROOMS.hold.col, 'raute']] : []), ...portals.map(p => [p.x, p.z, ROOMS[p.door.type].col, 'raute'])], { range: 45, back: mini, size: W.map.size, r: 32, top: 8, names: false });
  // Oben Mitte bleibt frei. Die Woche steht nur zur Begrüßung im Raum da, Zahlen nur, wo die Uhr das Ziel ist. Alles andere steht im Esc-Menü.
  const hello = banner?.day; if (hello) { const out = Math.max(0, banner.t - 2.7) * 200; dayTrack(hx, cx, day, Array.from({ length: DAYS }, (_, i) => i + 1 === BOSS_DAY ? 'boss' : i + 1 === SHOP_DAY ? 'bag' : 'sword'), 18 - out); text(hx, `WEEK ${week + 1}  -  ${W.bio.name.toUpperCase()}`, cx, 35 - out, { align: .5, col: '#fff', col2: '#c9d6ea' }); }
  let top = hello ? 50 : 8; const bar = (s, q, ghost, l, t, col) => { text(hx, s, cx, top, { align: .5 }); hx.fillStyle = '#120c18'; hx.fillRect(cx - l / 2 - 1, top + 11, l + 2, t + 2); hx.fillStyle = '#fff'; hx.fillRect(cx - l / 2, top + 12, Math.round(l * Math.max(0, ghost)), t); hx.fillStyle = col; hx.fillRect(cx - l / 2, top + 12, Math.round(l * Math.max(0, Math.min(1, q))), t); top += t + 18; };
  if (kind === 'fight' && !W.done) { const g = W.goal, s = type === 'survive' ? clock(Math.ceil(Math.max(0, g.secs - W.t))) : type === 'hold' && inZone() ? `${Math.floor(W.held)}/${g.secs}` : ''; if (s) { text(hx, s, cx, top, { b: 1, s: 1.3, align: .5, col: '#fff', col2: ROOMS[type].col }); top += 16; } }
  // Die letzten Goblins bekommen einen Wegweiser, damit niemand suchen muss
  if (kind === 'fight' && !W.cleared && (W.done || (type === 'hunt' && W.goal.kills - W.kills < 3))) { const l = goblins(); if (l.length < 3) for (const e of l) marker(e.p, '#ff4a5c', w, h, null, 2.8); }
  for (const boss of W.bosses) { bar(boss.skin.name, boss.hp / boss.max, boss.ghost / boss.max, Math.min(230, w * .4) | 0, 6, boss.angry ? '#ff2a7a' : '#e8190f'); const l = Math.min(230, w * .4) | 0, down = boss.down > 0, q = down ? boss.down / STAGGER.down : boss.daze; hx.fillStyle = '#120c18'; hx.fillRect(cx - l / 2 - 1, top - 6, l + 2, 5); hx.fillStyle = down && Math.sin(G.time * 22) > 0 ? '#ffffff' : '#ffd23c'; hx.fillRect(cx - l / 2, top - 5, Math.round(l * Math.min(1, q)), 3); if (down) text(hx, 'STAGGERED', cx, top + 2, { align: .5, col: '#fff27a', col2: '#ffd23c' }); top += down ? 14 : 4; }
  C.X.stack = top;
  if (kind === 'shop') shopHud(w, h);
  if (near && near.kind !== 'buy' && near.kind !== 'reroll') { const pay = near.kind === 'chest' && !near.gold ? cost.chest() : 0, poor = pay > P.money, s = `${label('use')}: ` + (near.kind === 'chest' ? pay ? `OPEN CHEST   ${pay} GOLD` : 'OPEN FOR FREE' : near.kind === 'boost' ? `${BOOST_RARITY[near.boost.rar].name} TOTEM   CHOOSE 1 OF 3` : near.kind === 'totem' ? 'WAKE THE TOTEM' : `${ROOMS[near.door.type].name}   ${ROOMS[near.door.type].task(goalFor(near.door.type, near.door.week, near.door.day))}`); text(hx, s, cx + (W.broke > 0 ? Math.sin(W.broke * 50) * W.broke * 8 : 0), h * .62, { align: .5, col: poor ? '#ff8a8a' : '#fff', col2: poor ? '#ff5a5a' : near.kind === 'chest' ? '#ffd23c' : near.kind === 'boost' ? near.boost.col : near.kind === 'totem' ? '#d05cff' : ROOMS[near.door.type].col }); }
  // Von wo der letzte Schlag kam
  if (P.hurt > 0 && P.foe) { const a = Math.atan2(P.foe.p.x - pl.pos.x, P.foe.p.z - pl.pos.z) - pl.yaw; hx.globalAlpha = Math.min(1, P.hurt * 1.5); hx.fillStyle = '#ff3048'; for (let i = -9; i <= 9; i++) { const q = a + i * .035; hx.fillRect(Math.round(cx - Math.sin(q) * 62) - 1, Math.round(cy + Math.cos(q) * 62) - 1, 3, 3); } hx.globalAlpha = 1; }
  WO.draw(hx, w, h); abilityHud(w, h); drawBanner(dt, cx, h, kind === 'shop' ? top + 6 : undefined);
  // Nach dem Raum schlägt der Rang groß neben der Meldung ein
  if (W.rank && (W.rank.t += dt) < 3) { const q = RANKS[W.rank.r], t = W.rank.t, z = 3 + Math.max(0, .15 - t) * 24; fancy(hx, q.n, cx - Math.max(100, banner ? textW(banner.a, { s: 2, b: 1 }) / 2 + 10 : 0), h * .27 - 3 - (z - 3) * 4, { s: z, bold: 1, col: q.col, fx: q.fx, t: G.time, k: cfg.g.txt, a: Math.max(0, Math.min(1, (3 - t) * 3)) }); }
}
let last = performance.now(), fps = 60, lastRd = 0, due = 0;
function frame(now) {
  requestAnimationFrame(frame); if (S.cap) { if (now < due - 1) return; due = Math.max(due + 1000 / S.cap, now); } const rd = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; fps += (1 / Math.max(rd, .001) - fps) * .05; lastRd = rd; if (!W || state === 'load') { inp.end(); return; }
  if (book.news.length) news(); if (state === 'play') book.max('chain', CH.best);
  if (state === 'lobby') { G.time += rd; if (!W.side || W.side.gift) ability(rd); if (W.broke > 0) W.broke -= rd; const dt = C.step(rd); W.side ? W.side.step(dt, rd) : camp(dt); }
  else if (state === 'play') { G.time += rd; P.time += rd; ability(rd); const dt = C.step(rd); if (G.player.ev.includes('slip')) WO.hint('tired', { name: 'Tired legs', hint: 'SIX WALL JUMPS IN A ROW, THEN TOUCH THE GROUND' }, '#ff6adf'); if (G.player.ev.includes('fall') && state === 'play') { P.hp -= 15; P.hurt = 1; P.foe = null; sfx.hurt(); if (P.hp <= 0) G.onDeath(); } if (state === 'play') { const M = run.mods; if (P.hurt <= 0 && (P.calm = (P.calm || 0) + rd) > (W.cleared ? 1 : Math.max(.5, M.wait - G.perks.wait))) P.hp = Math.max(P.hp, Math.min(G.hpMax, P.hp + rd * M.heal * (1 + G.perks.mend) * (W.cleared ? 4 : 1))); else if (P.hurt > 0) P.calm = 0; goal(dt); } }
  else if (state === 'replay') { if (RP.step(rd, inp)) endReplay(); }
  else if (state === 'boost') { const b = menu.update(rd, inp, hud.w, hud.h, innerWidth / hud.w); if (b) closeBoost(b); }
  // Kiste: Die Welt steht still, nur die Bühne läuft
  else if (state === 'chest') { if (inp.hit('KeyE') || inp.hit('Space') || inp.hit('Enter') || inp.hit('Fire')) stage.press(); const done = stage.update(rd); stage.camera(retro.aspect, S.shake); stage.backdrop(retro.u, S.flash); retro.u.hurt.value = retro.u.aim.value = retro.u.impact.value = retro.u.chroma.value = retro.u.zoom.value = 0; retro.u.shock.value.w = 0; if (done) closeChest(); }
  else if (state === 'dying') { inp.clear(); G.time += rd * .3; C.step(rd * .3); const q = 1 - Math.max(0, dying -= rd) / 1.3; cam.position.y -= q * q * 1.2; cam.rotation.z += q * q * .7; retro.u.hurt.value = .4 + q * .5; if (dying <= 0) finish(); }
  else if (state === 'title' || state === 'dive') fly(rd);
  if (state !== 'chest' && (shadowT -= rd) <= 0) { shadowT = .066; W.sun.shadow.needsUpdate = true; }
  drawRope(); drawHud(rd); RP.tail(hx, hud.w, hud.h, rd); if (S.fps && (state === 'play' || state === 'lobby')) text(hx, `${Math.round(fps)} FPS`, 8, hud.h - (state === 'play' ? 51 : 13), { col: '#c9d6ea' }); state === 'chest' ? retro.render(G.scene, cam, stage.scene, stage.cam) : state === 'replay' ? retro.render(G.scene, RP.cam, RP.over ? wep.scene : null, wep.cam) : retro.render(G.scene, cam, ['dying', 'end', 'title', 'dive'].includes(state) ? null : wep.scene, wep.cam);
  if (state === 'play' || state === 'lobby') { REC.frame(rd, X.dt, X.pdt, W.cleared); watch(rd); } inp.end();
}
// Auch wer einfach den Tab schließt, behält seinen Run
addEventListener('pagehide', () => keep());
selectGun(S.weapon); apply(); title(); requestAnimationFrame(frame);
window.__g = { FLY, B, cast, gain, cost, find, REC, RP, wep, endReplay, WO, book, esc, guns, A, G, P, X, S, CH, inp, C, cfg, enter, start, title, learn, toCamp, train, LES, leave, goOn, keep, get saved() { return saved; }, finish, goal, startWave, menu, summon, rise, crowned, openChest, buy, applyBoosts, roomCleared, stage, get W() { return W; }, get run() { return run; }, get state() { return state; }, get fps() { return fps; } };
