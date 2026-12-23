// Was Gegenstände im Kampf auslösen: Zustände, Explosionen, Wolken, zusätzliche Kugeln und Boni auf Zeit. Die Werte kommen aus game/items.js (perks).
// Ohne Gegenstände (Labor, Lager, Übungsräume) sind alle Werte leer und nichts davon passiert.
// Regeln: Kein Effekt lenkt gezielte Kugeln. Schrot würfelt einmal je Schuss. Wolken liegen flach am Boden und verdecken niemanden.
import * as THREE from 'three'; import { sfx } from '../core/audio.js'; import { RUN } from '../core/player.js'; import { F } from './fx.js'; import { ignite, chill, poison, pace, wear, spread, ill, frozen } from './status.js';
const NIL = { x: 0, y: 0, z: 0 }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), chance = p => p > 0 && Math.random() < p, R = (a, b) => a + Math.random() * (b - a);
export const COL = { fire: '#ffae2b', frost: '#8fe4ff', poison: '#7dff5a', bolt: '#b7f3ff', echo: '#c9b8ff', soul: '#ffe27a' }, KINDS = ['fire', 'frost', 'poison'];
// Chancen auf Feuer, Frost und Gift gelten für 6 Schüsse pro Sekunde (Glock). Langsame Waffen lösen je Schuss öfter aus, schnelle seltener.
export const luck = (p, rate) => p > 0 ? 1 - (1 - Math.min(.95, p)) ** (6 / Math.max(.8, rate)) : 0;
// core: { P, X, TR, CH, nums, hit, die, traceWall, volley, mid }
export function createSpecials(ctx, core) {
  const { P, X, TR, CH, nums } = core, { wep } = ctx, K = () => ctx.perks || {}, world = () => ctx.world.world, up = (p, y = .2) => ({ x: p.x, y: p.y + y, z: p.z });
  let cur, zones = [], later = [], pulls = [], orbit = [], doll = null, dark = null, T, heat, heatT, over, n7, storm, guards, shield, warm, warmShot, turn = 0, peak, sum, step7;
  // Neuer Raum: alles auf Anfang
  function clear() { for (const z of zones) z.patch?.remove(); doll?.g.remove(); dark?.g.removeFromParent(); zones = []; later = []; pulls = []; orbit = []; doll = dark = null; T = { tip: 0, run: 0, energy: 0, shield: 0, feet: 0, juggle: 0, bag: 0, show: 0, chalk: 0 }; cur = { id: -1, add: 0, load: {}, once: {}, rays: [] }; heat = heatT = over = n7 = storm = guards = shield = sum = step7 = 0; warm = false; warmShot = -1; peak = -1e9; }
  clear();
  const alive = e => ctx.enemies.includes(e), pay = n => { P.money += n; P.mp = 1; }, g = () => ctx.cfg.g, full = () => g().dmg * wep.spec.pellets, dps = () => full() * g().rate;
  // Waffenschaden für alles, was nicht an einer Kugel hängt. Schnelle Waffen zählen dabei mit einer Drittelsekunde Feuer.
  const might = () => Math.max(full(), dps() / 3), once = k => cur.once[k] ? false : cur.once[k] = true;
  const near = (p, r, not) => ctx.enemies.filter(e => e !== not && !e.clay && !e.under && Math.abs(e.p.y - p.y) < 4.5 && flat(e.p, p) < r + (e.rad || .7)).sort((a, b) => flat(a.p, p) - flat(b.p, p));
  // ---------- Schaden ohne eigenen Schuss ----------
  function strike(e, dmg, o = {}) {
    if (!alive(e) || e.under || e.clay) return; const d = Math.max(1, Math.round(dmg * (e.soak ?? 1))), dir = o.dir || NIL; e.hp -= d; if (e.dummy) { ctx.onSplash?.(e, d); if (e.hp <= 0) e.hp = e.max; }
    if (o.soft) e.flash = Math.max(e.flash || 0, .04); else { e.react(dir, o.power ?? .2, false); sum += d; } if (e.hp <= 0) core.die(e, dir, false, o.soft ? 0 : 1);
  }
  const cool = (e, n) => { if (!chill(e, n)) return; e.st = 'chase'; e.tm = 0; e.drop?.(); e.stun = Math.max(e.stun || 0, .1); ctx.fx.ring(up(e.p, 1), COL.frost, 2, .3); sfx.glint(); };
  const afflict = (e, kind, dmg = might()) => { if (!alive(e) || e.clay) return; if (kind === 'fire') ignite(e, dmg); else if (kind === 'frost') cool(e, 1); else poison(e, 1, might()); };
  function area(p, r, dmg, col, o = {}) {
    ctx.fx.ring(up(p), col, r * 1.15, .4, true); ctx.fx.spray(up(p, .6), 14, NIL, { c: [col, '#ffffff'], a: .1, b: .26, s0: 4, s1: 10, life: .4 }); X.tr = Math.max(X.tr, .22);
    for (const e of near(p, r, o.not)) { if (!alive(e)) continue; const l = flat(e.p, p) || 1, dir = { x: (e.p.x - p.x) / l, y: 0, z: (e.p.z - p.z) / l }; if (dmg) strike(e, dmg, { dir, power: o.power ?? .5 }); if (o.frost && alive(e)) cool(e, o.frost); if (o.fire && alive(e)) ignite(e, o.fire); if (o.poison && alive(e)) poison(e, o.poison, might()); if (o.push && alive(e) && !e.prop && !e.boss) { e.drop?.(); e.toss?.(5, dir.x * o.push, dir.z * o.push); } }
  }
  const bolt = (a, e, dmg) => { const q = core.mid(e), p = new THREE.Vector3(a.x, a.y, a.z), n = 5; let s = p.clone(); for (let i = 1; i <= n; i++) { const t = p.clone().lerp(q, i / n); if (i < n) t.add({ x: R(-.35, .35), y: R(-.35, .35), z: R(-.35, .35) }); ctx.fx.tracer(s, t, COL.bolt); s = t; } ctx.fx.ring(q, COL.bolt, 1, .2); strike(e, dmg, { power: .3 }); };
  // Gerade Linie, die den ersten Gegner trifft: Echo und Schatten
  function line(o, d, dmg, col, from = o) { const W = core.traceWall(o, d).W; let best = null, be; for (const e of ctx.enemies) { const h = e.ray(o, d, .2); if (h && h.t < W && (!best || h.t < best.t)) { best = h; be = e; } } ctx.fx.tracer(from, o.clone().addScaledVector(d, best ? best.t : W), col); if (be) strike(be, dmg, { dir: d, power: .25 }); }
  // ---------- Wolken und Feuer am Boden ----------
  function zone(p, kind, r, life) { if (zones.length > 23) zones.shift().patch?.remove(); const y = world().heightAt(p.x, p.z); zones.push({ x: p.x, y: Math.abs(y - p.y) < 6 ? y : p.y, z: p.z, kind, r, life, t: 0, tick: 0, patch: world().hazards?.disc?.(p.x, y, p.z, r, COL[kind]) }); }
  function stepZones(dt) {
    zones = zones.filter(z => { z.t += dt; const left = z.life - z.t; if (left <= 0) { z.patch?.remove(); return false; } if (z.patch) z.patch.u.a.value = Math.min(.5, left * .8) * (.85 + .15 * Math.sin(z.t * 6));
      if (Math.random() < dt * z.r * 5) { const a = R(0, 6.283), d = Math.sqrt(Math.random()) * z.r; ctx.fx.pop({ x: z.x + Math.sin(a) * d, y: z.y + .15, z: z.z + Math.cos(a) * d }, z.kind === 'fire' ? F.star : F.dot, COL[z.kind], R(.1, .2), .6, { vy: z.kind === 'fire' ? 1.6 : .8, grow: -.4 }); }
      if ((z.tick -= dt) <= 0) { z.tick = .5; for (const e of near(z, z.r)) if (e.p.y - z.y < 2.2) afflict(e, z.kind, dps() * 1.2); } return true; });
  }
  // ---------- Schüsse ----------
  // Vor jedem Schuss oder Hieb: Glück würfeln und Boni sammeln, die für alle Kugeln dieses Schusses gelten
  function shot(knife = false) {
    const k = K(), rate = knife ? 2.5 : wep.spec.rate, all = chance(luck(k.cocktail, rate)) || (!knife && storm > 0 && storm--); cur = { id: P.shots, add: 0, once: {}, rays: [], twice: chance(k.double), load: Object.fromEntries(KINDS.map(q => [q, all || chance(luck(k[q], rate))])) }; if (knife) return;
    if (k.cold && wep.ammo >= g().mag) cur.add += k.cold; if (k.seven && ++n7 % 7 === 0) cur.add += k.seven; cur.add += over; over = 0;
  }
  const freeShot = () => T.show > 0 || T.bag > 0 || chance(K().spare), rate = () => 1 + (K().hot || 0) * Math.min(10, heat) + (T.energy > 0 ? .2 : 0) + (T.bag > 0 ? .25 : 0);
  // Nach dem Schuss. rays: Bahnen aller Kugeln, mz: Mündung
  function fired(rays, mz, connected) {
    const k = K(); if (connected) { heat++; heatT = 1.5; } else if (k.home) { while (orbit.length >= k.home) orbit.shift(); orbit.push(R(0, 6.283)); }
    if (chance(k.salvo)) for (const t of [.07, .14]) later.push({ t, f: () => core.volley() }); if (k.echo) { const dmg = g().dmg * k.echo, from = mz.clone(); later.push({ t: .3, f: () => { for (const [o, d] of rays) line(o, d, dmg, COL.echo, from); } }); }
  }
  // Einschlag der ersten Kugel: Aura entlang der Bahn, Sog der letzten Kugel, Schatten schießt mit
  function impact(from, pt, target) {
    const k = K(); if (cur.id !== P.shots) return;
    if (k.halo && once('halo')) { const [dmg, r] = k.halo, d = pt.clone().sub(from), L = d.length() || 1; d.divideScalar(L); ctx.fx.tracer(from, pt, '#fff6c8', .16); for (const e of [...ctx.enemies]) { if (e === target || e.clay || e.under) continue; const q = core.mid(e).sub(from), t = Math.max(0, Math.min(L, q.dot(d))); if (q.addScaledVector(d, -t).length() < r + (e.rad || .7) * .6) strike(e, full() * dmg, { power: .2 }); } }
    if (k.plug && wep.ammo === 0 && once('plug')) { pulls.push({ x: pt.x, y: pt.y, z: pt.z, r: k.plug, t: .4 }); ctx.fx.ring(up(pt, .1), COL.echo, k.plug, .45, true); sfx.whoosh(wep.spec.id); }
    if (dark && once('dark')) { const o = new THREE.Vector3(dark.x, dark.y + 1.5, dark.z), d = pt.clone().sub(o); if (d.lengthSq() > 1) line(o, d.normalize(), full() * k.shadow, '#a06bff'); }
  }
  // Zuschläge auf den Schaden eines Treffers, alle addiert
  function bonus(e, o) {
    const k = K(), p = ctx.player, dist = Math.hypot(e.p.x - p.pos.x, e.p.y - p.pos.y, e.p.z - p.pos.z); let v = 1; if (o.melee) v += k.knife || 0; else { if (dist >= 15) v += k.long || 0; if (dist <= 6) v += k.short || 0; if (cur.id === P.shots) v += cur.add; }
    if (k.guillotine && e.hp < e.max * .3) v += k.guillotine; if (T.juggle > 0) v += k.juggle || 0; if (T.energy > 0) v += .35; if (warm) { warm = false; warmShot = P.shots; } if (warmShot === P.shots) v += k.warm || 0;
    if (k.wallet) v += Math.min(k.wallet, Math.floor(P.money / 50) * .04); if (k.comet) v += Math.min(k.comet, Math.max(0, (p.sp || 0) - RUN) * .06); return v * (cur.twice && cur.id === P.shots ? 2 : 1);
  }
  // Nach jedem eigenen Treffer. h: { e, dmg, left: Leben davor, head, crit, kill, pt, dir, o, ids }
  function after(h) {
    const k = K(), { e, dmg, kill, pt, dir, o, ids } = h, own = cur.id === P.shots; if (own && !kill) for (const q of KINDS) if (cur.load[q] && once(q + e.g?.id)) afflict(e, q, dmg); if (o.pierce && k.kebab) pay(k.kebab);
    if (orbit.length && !e.clay) { const n = orbit.splice(0); n.forEach((a, i) => later.push({ t: .05 + i * .05, f: () => { if (!alive(e)) return void orbit.push(a); ctx.fx.tracer(orb(a), core.mid(e), COL.soul); strike(e, full() * .4, { power: .15 }); } })); }
    if (k.marble && !e.clay && own && once('marble')) for (let i = 0; i < k.marble; i++) { const d = new THREE.Vector3(dir.x + R(-.45, .45), dir.y + R(-.12, .12), dir.z + R(-.45, .45)).normalize(), f = new THREE.Vector3(pt.x, pt.y, pt.z); let best = null; for (const q of ctx.enemies) { if (q === e) continue; const y = q.ray(f, d, .3, .05); if (y && y.t < 10 && (!best || y.t < best.t)) best = { t: y.t, q }; } ctx.fx.tracer(f, f.clone().addScaledVector(d, best ? best.t : 4), '#bff2ff'); if (best) strike(best.q, full() * .25, { dir: d }); }
    if (k.sock && h.crit && once('sock')) for (const q of near(e.p, 8, e).slice(0, k.sock)) bolt(pt, q, dmg * .35);
    if (k.meteor && h.crit === 2 && once('meteor')) { const at = { ...e.p }, hit = () => { area(at, 4, might() * k.meteor, COL.fire, { power: .8 }); sfx.slam(); X.tr = Math.max(X.tr, .45); }, hz = world().hazards; if (hz) hz.circle({ x: at.x, z: at.z, r: 4, wait: .5, good: 1, soft: 1, col: COL.fire, fall: 'rock', done: hit }); else later.push({ t: .5, f: hit }); }
    if (!kill || e.clay) return; const n = ids.length;
    if (h.head && k.bounty) pay(k.bounty); if (o.melee && k.juggle) { wep.ammo = g().mag; T.juggle = 4; } if (k.left && !o.melee) over = Math.min(k.left, Math.max(0, dmg - h.left) / full());
    if (k.berry && h.head) { area(e.p, 3, dmg * k.berry, '#ff6adf', { not: e }); sfx.splat(); } if (k.trickbat && n) ctx.charge?.(k.trickbat * n); if (k.rewind && (ids.includes('full') || ids.includes('seven'))) ctx.charge?.(1e9);
    if (n >= 4 && chance(k.encore)) { CH.more(); ctx.fx.coins(up(e.p, 1), (3 + h.crit * 4 + (h.head ? 2 : 0)) * (e.skin.coins || 1)); X.label = { t: 0, s: 'ENCORE' }; } if (n >= 6 && k.show) { T.show = k.show; X.label = { t: 0, s: 'SHOWTIME' }; sfx.trick(4, 6); }
  }
  // Jeder Tod eines Gegners, egal wodurch
  function fell(e) {
    if (e.prop) return; const k = K(), p = ctx.player; if (k.magnet && !wep.melee) wep.ammo = Math.min(g().mag, wep.ammo + Math.max(1, Math.round(k.magnet * g().mag))); if (k.bag) T.bag = k.bag; if (k.adren) ctx.charge?.(k.adren); if (k.tip && T.tip > 0) pay(k.tip);
    if (k.chalk && (p.wall || p.touch)) { p.perch = p.lastWall = null; p.left = p.jumps; T.chalk = 3; } if (k.wings && !p.ground) { p.left = p.jumps; p.dash = p.dashes; if (!p.wall && !p.hook) p.vel.y = Math.max(p.vel.y, 5); }
    if (k.zero && ill(e)) for (const q of near(e.p, 10, e).filter(q => !q.prop).slice(0, k.zero)) { ctx.fx.tracer(core.mid(e), core.mid(q), COL.poison); if (spread(e, q)) { q.drop?.(); q.st = 'chase'; } }
    if (k.pick && frozen(e)) { area(e.p, 3, might() * k.pick, COL.frost, { not: e, frost: 1 }); sfx.glint(); }
  }
  // ---------- Ability ----------
  function used() {
    const k = K(), p = { ...ctx.player.pos }, fx = ctx.fx; warm = !!k.warm; if (k.cough) P.hp = Math.min(ctx.hpMax || 100, P.hp + k.cough); if (k.tip) T.tip = 3; if (k.dash) T.run = 3; if (k.energy) T.energy = k.energy; if (k.feet) T.feet = k.feet; if (k.shield) { shield = k.shield; T.shield = 2; fx.ring(up(p, 1), '#dff6ff', 2.4, .4); }
    if (k.refill && !wep.melee) wep.ammo = Math.min(g().mag, wep.ammo + Math.ceil(g().mag * k.refill)); if (k.stink) zone(p, 'poison', k.stink, 4); if (k.sauce) zone(p, 'fire', k.sauce, 3); if (k.cauldron) zone(p, KINDS[turn++ % 3], k.cauldron, 5);
    if (k.vacuum) { pulls.push({ ...p, r: k.vacuum, t: .4 }); fx.ring(up(p), COL.echo, k.vacuum, .45, true); } if (k.push) area(p, k.push, 0, '#ffffff', { push: 14 }); if (k.chill) area(p, k.chill, 0, COL.frost, { frost: 2 });
    if (k.storm) { area(p, k.storm, 0, COL.poison, { frost: 2, fire: dps() * 1.2, poison: 3 }); fx.ring(up(p), COL.fire, k.storm * .8, .5, true); storm = g().mag; } if (k.jar) for (const e of near(p, 14).filter(e => !e.dummy || ctx.enemies.length < 2).slice(0, k.jar)) bolt({ x: p.x, y: p.y + 6, z: p.z }, e, might() * .6);
    if (k.decoy) { doll?.g.remove(); const m = ctx.doll?.(p); doll = m ? { ...p, t: k.decoy, g: m } : null; } if (k.shadow) { dark?.g.removeFromParent(); dark = { ...p, t: 4, g: figure(p, ctx.player.yaw) }; ctx.scene?.add(dark.g); }
  }
  // Dunkle Gestalt, die mitschießt
  function figure(p, yaw) { const q = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#3a1f63', transparent: true, opacity: .6, depthWrite: false }), add = (geo, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; q.add(o); }; add(new THREE.CylinderGeometry(.18, .36, 1.1, 7), 0, .7, 0); add(new THREE.IcosahedronGeometry(.25, 1), 0, 1.48, 0); add(new THREE.CylinderGeometry(.02, .3, .4, 7), 0, 1.8, 0); add(new THREE.BoxGeometry(.08, .1, .8), .28, 1.15, -.35); q.position.set(p.x, p.y, p.z); q.rotation.y = yaw; return q; }
  // ---------- Einstecken ----------
  // true: dieser Treffer macht keinen Schaden
  function guard(e) { const k = K(), stop = s => { P.guard = .5; X.label = { t: 0, s }; sfx.bonk(); ctx.fx.ring(up(ctx.player.pos, 1), '#dff6ff', 2.2, .3); return true; }; if (T.shield > 0 && shield > 0) { shield--; return stop('BLOCKED'); } if (guards < (k.guard || 0)) { guards++; return stop('BODYGUARD'); } if (chance(k.dodge)) return stop('DODGED'); if (k.thorns) later.push({ t: 0, f: () => { if (!alive(e)) return; strike(e, might() * k.thorns, { power: .6 }); if (alive(e) && !e.boss && !e.prop) e.tumble?.(); } }); return false; }
  const orb = a => { const p = ctx.player.pos, q = a + (ctx.time || 0) * 2.2; return new THREE.Vector3(p.x + Math.cos(q) * 1.9, p.y + .75 + Math.sin(q * 2 + a) * .15, p.z + Math.sin(q) * 1.9); };
  // ---------- Je Bild ----------
  function step(dt, rd) {
    const k = K(), p = ctx.player; for (const q in T) T[q] = Math.max(0, T[q] - rd); if (heat && (heatT -= rd) <= 0) heat = 0;
    if (later.length) { const due = []; later = later.filter(q => (q.t -= dt) > 0 || !due.push(q)); if (due.length) { const rec = ctx.rec; ctx.rec = null; try { for (const q of due) q.f(); } finally { ctx.rec = rec; } } }
    pulls = pulls.filter(q => { for (const e of near(q, q.r)) if (!e.boss && !e.prop) { const x = q.x - e.p.x, z = q.z - e.p.z, l = Math.hypot(x, z); if (l < 1) continue; const v = Math.min(15, l * 5); e.kx = x / l * v; e.kz = z / l * v; e.stun = Math.max(e.stun, .15); } return (q.t -= dt) > 0; }); if (zones.length) stepZones(dt);
    if (T.feet > 0 && (step7 -= rd) <= 0) { step7 = .22; if (p.pos.y - world().heightAt(p.pos.x, p.pos.z) < 1.2) zone(p.pos, 'fire', 1.1, 2); }
    if (doll && (doll.t -= dt) <= 0) { ctx.fx.spray(up(doll, 1), 12, NIL, { c: ['#d9b362', '#e8d9a0'], solid: 1, i: 1, a: .08, b: .2, life: .5 }); doll.g.remove(); doll = null; } if (dark && (dark.t -= dt) <= 0) { dark.g.removeFromParent(); dark = null; }
    for (const a of orbit) ctx.fx.pop(orb(a), F.dot, COL.soul, .11, .04, { grow: 0 });
    // Anvil Boots: Fallhöhe seit dem höchsten Punkt
    if (p.ground) { if (k.anvil && peak - p.pos.y >= 4) { area(p.pos, 3, might() * k.anvil, '#ffb04a', { power: .8 }); sfx.slam(); X.tr = Math.max(X.tr, .4); } peak = p.pos.y; } else peak = Math.max(peak, p.pos.y);
    for (const e of [...ctx.enemies]) { if (!e.aff) continue; const d = wear(e, dt); if (d) strike(e, d, { soft: 1 }); if (alive(e)) tint(e, rd); }
    // Alles, was Gegenstände in diesem Bild ausgeteilt haben, als eine kleine Zahl
    if (sum) { nums.add('+' + sum, 0, false, .8, ['#ffffff', '#8fe4ff']); sum = 0; }
  }
  // Farbe zeigt den Zustand, dazu ein paar kleine Funken. Der Gegner bleibt immer gut zu sehen.
  const WHITE = new THREE.Color(1, 1, 1), C = new THREE.Color();
  function tint(e, rd) { const a = e.aff, kind = a.ice > 0 || a.cold > 0 ? 'frost' : a.fire > 0 ? 'fire' : a.venom > 0 ? 'poison' : null, q = !kind ? 0 : a.ice > 0 ? .85 : kind === 'frost' ? .15 + .12 * a.cold : .3; if (e.mat?.color && (q || e.tinted)) { e.mat.color.copy(WHITE).lerp(C.set(kind ? COL[kind] : '#ffffff'), q).multiplyScalar(1.42); e.tinted = q; }
    for (const [on, s] of [[a.fire > 0, 'fire'], [a.venom > 0, 'poison'], [a.ice > 0, 'frost']]) if (on && Math.random() < rd * 7) { const r = (e.rad || .7) * .8, w = R(0, 6.283); ctx.fx.pop({ x: e.p.x + Math.sin(w) * r, y: e.p.y + R(.2, 1.5) * (e.skin.big || 1), z: e.p.z + Math.cos(w) * r }, s === 'fire' ? F.star : F.dot, COL[s], R(.08, .15), .5, { vy: 1.4, grow: -.4 }); } }
  return { shot, freeShot, rate, fired, impact, bonus, after, fell, used, guard, step, clear, area, might, dps, zone, strike, afflict, frozen, pace,
    // Strohpuppe: Goblins in der Nähe laufen zu ihr statt zum Spieler
    lure: e => doll && !e.boss && !e.prop && flat(e.p, doll) < 16 ? doll : null,
    speed: () => 1 + (T.run > 0 ? K().dash || 0 : 0) + (T.chalk > 0 ? K().chalk || 0 : 0),
    // Faktor auf alle Trick-Boni: Spotlight und Showtime
    tricks: () => { const k = K(); return (1 + Math.min(k.spotMax || 0, (k.spot || 0) * (TR.airT || 0))) * (T.show > 0 ? 2 : 1); },
    get state() { return { T, zones, later, orbit, doll, dark, storm, guards, shield, heat, over }; } };
}
