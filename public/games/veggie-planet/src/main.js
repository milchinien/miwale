import { THREE, V, U, TUNE, clamp, lerp, sstep } from './util.js';
import { Planet, R } from './planet.js';
import { Sky } from './sky.js';
import { Player } from './player.js';
import { Harvest } from './harvest.js';
import { Hole } from './hole.js';
import { Fall } from './fall.js';
import { Burrows } from './burrows.js';
import { Pois } from './pois.js';
import { layout } from './spots.js';
import { EVENTS, label } from './events.js';
import { TIER } from './looks.js';
import { MODS, modList, modMult, baseOf, codeOf, TEST } from './mods.js';
import { Bag, multOf } from './bag.js';
import { Boost, boostsOf, pct } from './boost.js';
import { initAudio, sfx } from './audio.js';
import { initTune } from './tune.js';
import { Shop, S, LUCKY, reward, apply } from './upgrades.js';
import { skills, isLuck } from './skills.js';
import { Tree, LevelHud } from './tree.js';
import { Dig } from './dig.js';
import { Save } from './save.js';
import { Sale } from './sale.js';
import { fx } from './screenfx.js';
import { Moments } from './moments.js';
import { Compass } from './compass.js';
import { Hud } from './hud.js';
const $ = s => document.querySelector(s), canvas = $('#c'), body = document.body;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .05, 4000);
const sky = new Sky(scene, renderer), planet = new Planet(scene), player = new Player(cam), har = new Harvest(scene, planet, player), hole = new Hole(scene, player, har); scene.add(cam); har.pit = hole; const fall = new Fall(hole, player, har), burrows = new Burrows(scene, planet, player, har), pois = new Pois(scene, player, har, hole, burrows); player.pit = p => hole.drop(p) || pois.drop(p); fall.from = () => pois.inside; const dig = new Dig(scene, player, har, hole);
const showTune = initTune($('#tune'));
let ratio = Math.min(devicePixelRatio, 2);
function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); U.uH.value = canvas.height; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size); size();

// --- Eingabe
let mode = 'title', intro = 0, noLock = false, hintT = 0;
const locked = () => document.pointerLockElement === canvas, tuning = () => !$('#tune').hidden || shop.open || tree.open;
const lock = () => { if (noLock) return; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { noLock = true; } };
document.addEventListener('pointerlockerror', () => { if (!locked()) noLock = true; });
document.addEventListener('pointerlockchange', () => { if (!locked()) { player.keys.clear(); har.press(false); har.charging = har.spinKey = false; } body.classList.toggle('paused', mode === 'play' && !locked() && !noLock && !tuning()); });
const isY = e => e.key === 'y' || e.key === 'Y'; // nach Zeichen, damit es auf QWERTZ und QWERTY die Y-Taste ist
// Upgrades (Tab) und Skill Tree (Q): hoechstens ein Menue ist offen, die andere Taste wechselt direkt hinueber
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function hideMenu(m) { if (m === tree) { body.classList.remove('dig'); dig.stop(dig.active && tree.solid ? tree.snap() : null); } m.show(false); }
function toggleMenu(m, relock) { const open = !m.open; for (const o of [shop, tree]) if (o !== m && o.open) hideMenu(o); if (!open) hideMenu(m); else if (m === tree && !calm.matches && tree.bg.naturalWidth) { body.classList.add('dig'); dig.start(tree.ready(), () => tree.reveal()); } else m.show(true); player.keys.clear(); har.press(false); har.charging = har.spinKey = false;
  if (open) { document.exitPointerLock?.(); body.classList.remove('paused'); } else { if (lucky) { lucky = false; planet.remod(); } document.activeElement?.blur(); if (relock) lock(); else body.classList.toggle('paused', !noLock); } }
function start() { if (mode !== 'title') return; mode = 'fly'; intro = 0; body.classList.add('playing'); initAudio(); lock(); }
$('#title').addEventListener('click', start); $('#pause').addEventListener('click', () => { initAudio(); lock(); });
canvas.addEventListener('mousedown', e => { dig.skip(); if (mode !== 'play' || tuning() || fall.active || burrows.active) return; if (!locked() && !noLock) return lock(); if (e.button === 0 && !pois.press(true)) har.press(true); if (e.button === 2) har.aimThrow(true); });
addEventListener('mouseup', e => { if (e.button === 0) { har.press(false); pois.press(false); } if (e.button === 2) har.aimThrow(false); }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (mode === 'play' && !tuning() && !fall.active && !burrows.active && (locked() || noLock)) player.turn(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); });
addEventListener('keydown', e => { if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) return start(); if (mode !== 'play' || e.ctrlKey) return; if (fall.active || burrows.active || fall.depth > .3) return e.preventDefault(); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && !tuning()) e.preventDefault();
  const on = shop.open ? shop : tree.open ? tree : null, menu = { Tab: shop, KeyQ: tree, Escape: on }[e.code]; if (menu) { e.preventDefault(); if (!e.repeat && $('#tune').hidden) toggleMenu(menu, e.code !== 'Escape'); return; }
  if (e.code === 'KeyT' && !on) { const t = $('#tune'); t.hidden = !t.hidden; player.keys.clear(); har.press(false); har.charging = har.spinKey = false; if (!t.hidden) document.exitPointerLock?.(); else { document.activeElement?.blur(); lock(); } return; }
  if (tuning()) return; player.keys.add(e.code); if (e.code === 'Space') { player.jumpQ = .15; if (!e.repeat) player.airJump = true; } if (e.code === 'KeyE' && !e.repeat) hole.use() || pois.use() || burrows.use(); if (e.code === 'KeyR' && !e.repeat) har.nextMode(); if (/^Digit[1-9]$/.test(e.code) && !e.repeat) hud.pick(+e.code[5] - 1); if ((isY(e) || e.code === 'KeyF') && !e.repeat) har.spin(true); });
addEventListener('keyup', e => { player.keys.delete(e.code); if (isY(e) || e.code === 'KeyF') har.spin(false); }); addEventListener('blur', () => { player.keys.clear(); har.press(false); har.charging = har.spinKey = false; });

addEventListener('wheel', e => { if (mode === 'play' && !tuning() && !burrows.active && Math.abs(e.deltaY) > 3) { if (burrows.goals().length > 1) burrows.wheel(e.deltaY); else har.wheel(e.deltaY); } }, { passive: true });

// --- Anzeige: so wenig wie moeglich
const fmt = n => n.toLocaleString('en-US'), left = $('#left b'); left.textContent = fmt(planet.left);
har.on.count = n => { left.textContent = fmt(n); const c = $('#left'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); };
// Ansage eines Ereignisses und Auswahl zum Ausprobieren im Regler-Menue
const ev = $('#event'); let et; har.on.special = (s, mod) => { const at = har.held.at(-1)?.c.mesh.position; if (mod) fx.traits(mod, at); if (s?.tier) fx.tier(s.tier, at); const ms = modList(mod), t = s ? s.tier : 0, x = n => '×' + +n.toFixed(2), up = n => `+${Math.round((n - 1) * 100)}%`, chips = ms.map(k => `<em style="background:${MODS[k].css}">${MODS[k].n} ${up(MODS[k].mult)}</em>`), total = modMult(mod) + TIER[t].mult - 1; ev.className = 't' + t; if (s) chips.unshift(`<small>${TIER[t].n}</small><b>${label[s.n]}</b>` + (ms.length ? `<u>${up(TIER[t].mult)}</u>` : '')); const hb = boostsOf(mod, s?.n, t).reduce((a, b) => a + b.v, 0); ev.innerHTML = chips.join('') + (s || ms.length > 1 ? `<i>${x(total)}</i>` : '') + (hb ? `<em class="hand"><img src="assets/icons/hand.png" alt="">Hand ${pct(hb)}</em>` : ''); void ev.offsetWidth; ev.classList.add('on'); clearTimeout(et); et = setTimeout(() => ev.classList.remove('on'), (s ? 1800 : 1300) + t * 350); };
{ const l = document.createElement('label'), s = document.createElement('select'); l.innerHTML = '<span>Ereignis testen</span>'; s.id = 't-event'; s.innerHTML = '<option value="">Zufall (normal)</option>' + ['Gewöhnlich', 'Ungewöhnlich', 'Selten', 'Episch', 'Legendär'].map((n, i) => `<optgroup label="${n} ×${String(TIER[i + 1].mult).replace('.', ',')}">${EVENTS.filter(e => e.tier === i + 1).map(e => `<option value="${e.n}">${label[e.n]}</option>`).join('')}</optgroup>`).join(''); s.onchange = () => { har.pin = s.value || null; }; l.append(s); $('#tune h2').after(l);
  const l2 = document.createElement('label'), s2 = document.createElement('select'); l2.innerHTML = '<span>Karotten testen</span>'; s2.id = 't-mod'; s2.innerHTML = [['', 'Zufall (normal)'], ...[...Object.keys(MODS).map(k => [k]), ['gold', 'shiny'], ['diamond', 'frozen'], ['gold', 'honey'], ['magma', 'shiny'], ['rainbow', 'ghost']].map(l => [codeOf(l), `${l.map(k => MODS[k].de).join(' + ')} ×${String(+modMult(codeOf(l)).toFixed(2)).replace('.', ',')}`])].map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); s2.onchange = () => { TEST.all = s2.value ? +s2.value : null; planet.remod(); }; l2.append(s2); l.after(l2); }
har.on.noTrick = n => toast(n ? 'Inspect works with 1 carrot' : 'Grab a carrot first');
har.on.sprout = code => { if (baseOf(code) === 'rainbow') toast('A rainbow carrot sprouted nearby'); };
har.on.hot = () => toast('Too hot! Let it cool down, then grab it again');
har.on.full = () => toast('Hand full. Throw them down the hole');
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1500); }
// Geld und Aufforderung am Loch
const money = $('#money'), use = $('#use'); let useN = -1; const boost = new Boost(scene, har), bag = new Bag($('#bag'), har, boost, c => reward(c, hole.value(c), 0) * (S.twice ? 2 : 1));
hole.on.money = n => { money.querySelector('b').textContent = fmt(n); money.classList.remove('bump'); void money.offsetWidth; money.classList.add('bump'); if (shop.open) shop.refresh(); }; hole.on.empty = () => toast('Nothing to throw in. Pull a carrot first');
const sale = new Sale(hole, har, cam, $('#sale'), $('#pop')), moments = new Moments(har, player); sale.tiers = Object.fromEntries(EVENTS.map(e => [e.n, e.tier]));
function useHint() { const n = hole.isHot && !hole.feeding && mode === 'play' ? har.held.length : 0; const v = n ? Math.round(bag.total) : 0; if (n * 1e6 + v === useN) return; useN = n * 1e6 + v; use.classList.toggle('on', n > 0); if (n) use.querySelector('span').textContent = `Throw in ${n > 1 ? n + ' carrots' : 'carrot'} for ${v} coins`; }

// --- Upgrades
let lucky = false; // neue Haeufigkeiten: Felder beim Schliessen neu verteilen
const shop = new Shop($('#menu'), hole, id => { TUNE.carry = S.carry; lucky ||= LUCKY.has(id); hole.fx.build(shop.lv); left.textContent = fmt(planet.left); money.querySelector('b').textContent = fmt(hole.money); sfx.coin(1); save.store(); }, () => toggleMenu(shop, true));
// Skill Tree: jede abgegebene Karotte gibt Erfahrung in Hoehe ihres Multiplikators samt Hand-Bonus
const tree = new Tree($('#tree'), n => { if (!skills.buy(n)) { if (!skills.own.has(n.id)) sfx.deny(); return false; } apply(); TUNE.carry = S.carry; lucky ||= isLuck(n); sfx.skill(n.size); lvl.draw(); save.store(); return true; }, () => toggleMenu(tree, true)), lvl = new LevelHud($('#lvl'), $('#lvlup')), hud = new Hud($('#keys'), $('#tools'), $('#acts'), har, toast), compass = new Compass($('#compass'), player, hole, burrows, pois); lvl.on = () => hud.level(); lvl.draw();
hole.on.gone = c => { skills.gain(multOf(c) * (c.hand || 1) * S.xp); if (S.rush) player.rush = 8; };
skills.on.xp = () => { lvl.draw(true); if (tree.open) tree.update(); }; skills.on.level = (l, n) => { lvl.level(l, n); sfx.level(); fx.level(); };
TUNE.carry = S.carry; const test = +new URLSearchParams(location.search).get('coins'), testSkills = +new URLSearchParams(location.search).get('skills'); if (test > 0) { hole.money = test; money.querySelector('b').textContent = fmt(test); }

// --- Spielstand
const allBurrows = new URLSearchParams(location.search).get('bau') === 'alle', save = new Save({ hole, planet, player, shop, fall, skills, har }, test > 0 || testSkills > 0 || allBurrows); while (testSkills > 0 && skills.points < Math.min(testSkills, 500)) skills.gain(skills.need); lvl.draw(); $('#lvlup').classList.remove('on');
if (save.load()) { lvl.draw(); TUNE.carry = S.carry; hole.fx.build(shop.lv); hole.size.x = hole.sizeTo; hole.scaleTo(hole.sizeTo); left.textContent = fmt(planet.left); money.querySelector('b').textContent = fmt(hole.money); }
const seed = Number.isInteger(save.poi?.seed) ? save.poi.seed : Math.floor(Math.random() * 1e9), plan = layout(seed), found = new Set(Array.isArray(save.poi?.found) ? save.poi.found : []);
burrows.place(plan, found, allBurrows); pois.place(plan, found, save.poi?.state, false); planet.setBlocks([...burrows.blocks, ...pois.blocks]); Object.assign(save, { burrows, pois, seed }); pois.toast = toast; pois.changed = () => save.store(); pois.total = () => bag.total; player.land();
{ const l = document.createElement('label'), s = document.createElement('select'); l.innerHTML = '<span>Ort besuchen</span>'; s.id = 't-poi'; s.innerHTML = '<option value="">Auswählen</option>' + pois.list.map((p, i) => `<option value="${i}">${{ giant: 'Riesenkarotte', meteor: 'Meteoritenkrater', ufo: 'UFO', scare: 'Vogelscheuche', old: 'Altes Loch', dish: 'Satellitenschüssel' }[p.kind]} ${+p.id.match(/\d+/)[0] + 1}</option>`).join(''); s.onchange = () => { if (s.value) pois.visit(pois.list[+s.value]); s.value = ''; }; l.append(s); $('#tune h2').after(l); }
 left.textContent = fmt(planet.left);
burrows.on.found = b => { toast(`Burrow found: ${b.name}`); save.store(); }; burrows.on.arrive = () => save.store();
save.start(); fall.onWake = () => save.store();
{ const b = document.createElement('button'); b.textContent = 'Spielstand löschen'; let sure = 0; b.onclick = () => { if (sure) return save.reset(); sure = 1; b.textContent = 'Wirklich alles löschen?'; setTimeout(() => { sure = 0; b.textContent = 'Spielstand löschen'; }, 3000); }; $('#treset').after(b); }

// --- Bild
const look = new THREE.Object3D(), qA = new THREE.Quaternion(), start0 = V(); let spin = 0, last = performance.now(), slow = 0, warm = 0;
function orbit() { spin = U.uTime.value * .045; const d = V(Math.sin(spin) * .92, .52, Math.cos(spin) * .92).normalize().applyQuaternion(player.frame); start0.copy(d); const p = d.clone().multiplyScalar(R * 3.75); look.up.copy(player.up); look.position.copy(p); const side = V().crossVectors(player.up, d).normalize(), off = side.multiplyScalar(innerWidth > innerHeight ? -R * .95 : 0); look.lookAt(off); const m = new THREE.Matrix4().lookAt(p, off, player.up); qA.setFromRotationMatrix(m); return p; }
function tick(dt, draw = true) {
  const raw = dt; dt *= har.time;
  U.uTime.value += dt; const play = mode === 'play' && !body.classList.contains('paused');
  if (play && (fall.active || fall.check(dt))) { if (tree.open) hideMenu(tree); if (dig.active) dig.abort(); fx.clear(); return falling(dt, draw); }
  if (burrows.active && play) return hopping(dt, draw);
  if (play) pois.collide(); player.update(dt, play && !tuning()); burrows.update(dt, play && !tuning(), hole.isHot && har.held.length > 0 || !!pois.here); pois.update(dt, play && !tuning(), false); dig.look(raw); U.uPlayer.value.copy(player.pos); har.update(dt, play && !tuning()); dig.hands(raw); boost.update(dt, hole.feeding || pois.feeding || !!har.salvo); hole.update(dt, play && !tuning()); useHint(); if (mode === 'play') { hud.update(); compass.update(); bag.update(TUNE.carry, U.uTime.value); moments.update(); fx.update(raw); }
  let space = 0;
  if (mode === 'play') { cam.position.copy(player.eye); cam.quaternion.copy(player.look); cam.near = .05; fx.shake(cam); }
  else { const p = orbit(); let e = 0; if (mode === 'fly') { intro += dt / 2.8; e = sstep(0, 1, intro); if (intro >= 1) { mode = 'play'; hintT = 0; body.classList.add('hud'); if (!locked() && !noLock) body.classList.add('paused'); } }
    const r = Math.exp(lerp(Math.log(R * 2.75), Math.log(player.r - R + 1.6), e)) + R, d = start0.clone().lerp(player.up, sstep(0, .75, e)).normalize(); if (e < 1) cam.position.copy(d.multiplyScalar(e ? r : p.length())); else cam.position.copy(player.eye); if (e > .85) cam.position.lerp(player.eye, sstep(.85, 1, e)); cam.quaternion.slerpQuaternions(qA, player.look, sstep(.25, .97, e)); cam.near = Math.max(.05, (cam.position.length() - R - 50) * .1); space = sstep(R * 1.08, R * 1.7, cam.position.length()); }
  har.visible = mode === 'play' || intro > .93;
  cam.fov = (mode === 'play' ? 68 : lerp(42, 68, sstep(0, .8, intro))) + player.fov.x; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (mode === 'play') sale.update(raw);
  planet.update(player.up, player.pos, mode === 'play' ? 3 : 7); sky.update(player.frame, player.pos, cam, space, dt); $('#dot').classList.toggle('hot', !!har.target || har.state === 'pull'); const cg = $('#charge'); cg.style.setProperty('--c', har.charge); cg.classList.toggle('on', har.charging); cg.classList.toggle('max', har.charge >= 1);
  if (draw) { if (mode === 'play') bag.paint(renderer, scene, player, sky, U.uTime.value); renderer.render(scene, cam); if (mode === 'play') fx.render(renderer); }
}
// Sturz ins Loch: die Welt laeuft weiter, die Kamera fuehrt fall.js
function falling(dt, draw) { har.update(dt, false); hole.update(dt, false); useHint(); const view = fall.update(dt, cam);
  if (view === 'cellar') { if (draw) renderer.render(fall.c.s, fall.cam); return; }
  { cam.position.copy(player.eye); cam.quaternion.copy(player.look); cam.fov = 68; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); har.visible = true; }
  planet.update(player.up, player.pos, 3); sky.update(player.frame, player.pos, cam, 0, dt); if (draw) renderer.render(scene, cam); }
// Reise durch den Kaninchenbau: burrows.js fuehrt die Kamera, im Dunkeln wird die neue Gegend geladen
function hopping(dt, draw) { burrows.travel(dt); U.uPlayer.value.copy(player.pos); burrows.list.forEach(b => b.update(dt, player)); pois.update(dt, false); har.update(dt, false); hole.update(dt, false); useHint(); hud.update(); compass.update(); bag.update(TUNE.carry, U.uTime.value);
  cam.position.copy(player.eye); cam.quaternion.copy(player.look); cam.fov = 68; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); planet.update(player.up, player.pos, burrows.phase === 'dark' ? 24 : 3); sky.update(player.frame, player.pos, cam, 0, dt); if (draw) { bag.paint(renderer, scene, player, sky, U.uTime.value); renderer.render(scene, cam); } }
let manual = false;
function loop(now) { requestAnimationFrame(loop); if (manual) return; const raw = (now - last) / 1000; last = now; tick(clamp(raw, .001, .05), !tree.solid);
  // Aufloesung senken, wenn die Grafikkarte nicht hinterherkommt
  if (mode === 'play' && (warm += raw) > 3 && raw < .25) { slow = lerp(slow, raw, .03); if (slow > 1 / 45 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = 0; warm = 0; size(); } } }
renderer.compile(dig.mesh, cam, scene); tree.bg.decode().then(() => { if (tree.open || dig.active) return; dig.paint(tree.ready()); tree.show(false); renderer.initTexture(dig.tex); }).catch(() => {}); // einmal vorab, sonst ruckelt das erste Oeffnen des Skill Trees
body.classList.add('ready'); requestAnimationFrame(loop);
// Zugriff fuer automatische Tests
window.__g = { hud, compass, pois, burrows, fx, sale, dig, skills, tree, S, boost, save, bag, fall, shop, hole, THREE, planet, player, har, cam, renderer, TUNE, U, tick, toss: () => har.toss(), manual: v => { manual = v; last = performance.now(); }, begin: () => { noLock = true; mode = 'play'; body.classList.add('playing', 'hud'); body.classList.remove('paused'); }, get mode() { return mode; }, get ratio() { return ratio; } };
