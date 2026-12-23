// Ablauf der Trainingslektionen: Aufgaben, Zählen, Vorführung als blaue Figur und die Anzeige. Inhalte und Karten stehen in lessons.js, der Raum mit den Knöpfen in gym.js.
import * as THREE from 'three'; import { text, textW } from '../core/font.js'; import { frame } from '../core/hud.js'; import { sfx } from '../core/audio.js'; import { makePortal } from '../core/assets.js'; import { BIOME_SKIN } from '../fps/enemy.js'; import { Hero } from '../fps/hero.js'; import { TRICKS } from '../fps/tricks.js';
import { LESSONS, LEVELS, ACTS, lesson, match, partName, partMiss, rehearse } from './lessons.js'; import { Target } from './props.js'; import { label } from './settings.js'; import { trainingHall } from './gym.js';
const BLUE = '#7fd8ff', GHOST = '#58cfff', GREEN = '#4dffb0', RED = '#ff5a5a', INK = '#120c18', IDLE = 40, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Erster Knopf im Raum: das Tutorial für den Einstieg, der Rest sind die Lektionen
export const BASICS = { id: 'basics', name: ['BASICS'], lv: 0, learn: 'Moving, sliding, wall runs and your first combo', parts: ['MOVE', 'SLIDE', 'WALL RUN', 'SHOOT'] };
// Vorschläge für die Trick-Kette, solange sie noch nicht benutzt sind
const IDEAS = ['slide', 'air', 'bounce', 'wallrun', 'slidejump', 'grind', 'wallkick', 'spin', 'fall', 'full'];
// main liefert: W() aktueller Raum, S und save() Speicher, WO Welt-Dinge, lock/say/puff/light/marker/near/banner/abilityHud/sheet, open(id) Lektion starten, camp() zurück, learn() und basics() fürs Tutorial
export function createTraining(G, C, main) {
  const { P, X, TR, CH } = C, { S } = main, V = new THREE.Vector3(); S.lessons ||= {}; let T = null, hall = null, ghost = null;
  const list = main.learn ? [BASICS, ...LESSONS] : LESSONS, done = id => id === 'basics' ? !!main.basics?.() : !!S.lessons[id], live = () => G.enemies.filter(e => !e.prop);
  // ---------- Texte ----------
  // Taste als kleine Kappe, liefert die Breite
  const capW = (s, k) => (textW(s) + 7) * k;
  function cap(hx, s, x, y, k, a = 1) { const w = capW(s, k), h = 12 * k; hx.globalAlpha = a; hx.fillStyle = INK; hx.fillRect(x - 1, y - 1, w + 2, h + 3); hx.fillStyle = '#b8a888'; hx.fillRect(x, y, w, h + 1); hx.fillStyle = '#f4ead0'; hx.fillRect(x, y, w, h - 1); hx.globalAlpha = 1; text(hx, s, x + w / 2, y + 1.5 * k, { s: k, align: .5, col: '#2a1a20', col2: '#2a1a20', out: '', a }); return w; }
  // Satz mit {aktion} als Taste, mittig und bei Bedarf in zwei Zeilen. Liefert die Höhe
  function rich(hx, str, cx, y, k, max) {
    const words = str.split(' ').map(s => { const m = s.match(/^\{(\w+)\}(.*)$/); return m ? { key: label(m[1]), rest: m[2] } : { s }; }), wide = q => q.key ? capW(q.key, k) + (q.rest ? textW(q.rest) * k : 0) : textW(q.s) * k, gap = 2.5 * k, total = words.reduce((s, q) => s + wide(q) + gap, -gap), pack = lim => { const out = [[]]; let l = 0; for (const q of words) { const w = wide(q); if (l > 0 && l + w > lim) { out.push([]); l = 0; } out[out.length - 1].push(q); l += w + gap; } return out; };
    // So schmal wie möglich, ohne eine Zeile mehr zu brauchen. So bleibt kein einzelnes Wort übrig
    const rows = pack(max).length; let lim = total / rows, lines = pack(lim); while (lines.length > rows) lines = pack(lim += 4);
    lines.forEach((line, i) => { let x = cx - line.reduce((s, q) => s + wide(q) + gap, -gap) / 2; const py = y + i * 14 * k; for (const q of line) { if (q.key) { x += cap(hx, q.key, x, py - 2 * k, k); if (q.rest) x += text(hx, q.rest, x, py, { s: k, col: '#fff', col2: '#dfe4f0' }); } else x += text(hx, q.s, x, py, { s: k, col: '#fff', col2: '#dfe4f0' }); x += gap; } }); return lines.length * 14 * k;
  }
  // Zutaten der Combo als Reihe von Schildchen. state(i): 1 geschafft, -1 gefehlt, 0 offen
  function chips(hx, names, cx, y, state = () => 0, shake = 0, plus = '+') {
    const w = names.map(n => textW(n) + 10), gap = 10; let x = Math.round(cx - w.reduce((a, b) => a + b + gap, -gap) / 2); names.forEach((n, i) => { const q = state(i), col = q > 0 ? GREEN : q < 0 ? RED : '#8d8f98', dx = q < 0 ? Math.sin(shake * 50) * shake * 5 : 0; if (i && plus) text(hx, plus, x - gap / 2, y + 2.5, { align: .5, col: '#8b90a0', col2: '#8b90a0' }); hx.fillStyle = INK; hx.fillRect(x - 1 + dx, y - 1, w[i] + 2, 15); hx.fillStyle = col; hx.fillRect(x + dx, y, w[i], 13); hx.fillStyle = q > 0 ? '#0f3a2c' : q < 0 ? '#3a1420' : '#10212f'; hx.fillRect(x + 1 + dx, y + 1, w[i] - 2, 11); text(hx, n, x + w[i] / 2 + dx, y + 2.5, { align: .5, col: q ? col : '#fff', col2: q ? col : '#dfe4f0' }); x += w[i] + gap; });
  }
  // ---------- Vorführung ----------
  const holo = o => new THREE.MeshBasicMaterial({ color: GHOST, transparent: true, opacity: o, blending: THREE.AdditiveBlending, fog: false });
  function show(L) {
    if (!ghost) { const hero = new Hero(), mat = holo(.5); hero.mat = mat; hero.g.traverse(m => { if (m.isMesh) { m.material = mat; m.castShadow = false; } }); ghost = { hero, dot: new THREE.SphereGeometry(.07, 6, 4), dotMat: holo(.5), mock: holo(.35) }; }
    const { hero } = ghost, { path, shots } = rehearse(G.world.world, L), g = new THREE.Group(), at = []; hero.equip(G.wep.spec); hero.g.traverse(m => { if (m.isMesh) m.castShadow = false; }); hero.p = {};
    // Punkte entlang der Bahn, damit man den Weg auch ohne die Figur sieht
    let last = null; for (const p of path) if (!last || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > .8) at.push(last = p); if (at.length > 5) { const dots = new THREE.InstancedMesh(ghost.dot, ghost.dotMat, at.length), M = new THREE.Matrix4(); at.forEach((p, i) => dots.setMatrixAt(i, M.makeTranslation(p.x, p.y + .25, p.z))); dots.frustumCulled = false; g.add(dots); }
    for (const [x, z] of L.mock || []) new Target(g, { x, y: 0, z }, 1, 'dummy', Math.atan2(L.demo.from[0] - x, L.demo.from[1] - z)).g.traverse(m => { if (m.isMesh) { m.material = ghost.mock; m.castShadow = false; } });
    g.add(hero.g); G.scene.add(g); return { g, path, shots, t: -.6, i: -1, keys: [] };
  }
  function play(q, dt) {
    q.t += dt * .85; const end = q.path.length / 60; if (q.t > end + .7) { q.t = -.4; q.i = -1; } const i = Math.max(0, Math.min(q.path.length - 1, Math.floor(q.t * 60))), h = q.path[i]; ghost.hero.pose(h, dt); ghost.hero.g.visible = flat(h, G.player.pos) > 2; q.keys = q.t > 0 && q.t < end ? h.keys : []; q.at = h;
    for (const s of q.shots) if (s.i > q.i && s.i <= i) { const b = { x: s.x, y: s.y, z: s.z }; G.fx.tracer(ghost.hero.muzzle(V), b, BLUE); G.fx.ring(b, BLUE, 1.2, .3); q.shot = { t: 0, ids: s.ids.filter(k => k !== 'first' && k !== 'hip' && k !== 'far') }; } q.i = q.t < 0 ? -1 : i; if (q.shot && (q.shot.t += dt) > 1.4) q.shot = null;
  }
  const hide = () => { if (T?.show) { G.scene.remove(T.show.g); T.show = null; } };
  // ---------- Ablauf ----------
  const step = () => T.L.steps[T.i], goal = st => st.chain || st.n;
  function begin(i) {
    T.i = i; T.n = T.wait = T.idle = T.next = 0; T.was = true; T.shown = null; const st = step(); G.mode = st.calm ? 'puppe' : undefined; CH.clear(); P.cool = 0;
    if (st.live) { if (!st.calm) hide(); for (const e of T.dummies.splice(0)) { G.enemies.splice(G.enemies.indexOf(e), 1); main.puff(e.p); e.remove(); } if (!st.calm) { main.say('FOR REAL', 'THE GOBLINS FIGHT BACK. YOU CANNOT DIE HERE', '#ff8a5a'); sfx.totem(); } }
  }
  function good(at) {
    T.idle = 0; if (step().chain) return; T.n++; G.fx.ring({ x: at.x, y: at.y + .2, z: at.z }, GREEN, 3, .4, true); if (T.n < goal(step())) sfx.trick(Math.min(3, T.n), 2); else next();
  }
  function next() { T.n = goal(step()); T.wait = 1.3; sfx.jingle(1); X.label = { t: 0, s: T.i + 1 < T.L.steps.length ? 'GOT IT' : 'NAILED IT' }; }
  function door(to, name, col, [x, z]) { const g = makePortal(col), pl = G.player.pos, poi = { kind: 'exit', g, x, y: 0, z, to, name, col, born: 0 }; g.userData.animate = t => { g.userData.swirl.material.uniforms.t.value = t; }; g.position.set(x, -.08, z); g.rotation.y = Math.atan2(pl.x - x, pl.z - z); g.scale.setScalar(.01); G.world.root.add(g); main.light(poi, col); G.world.pois.push(poi); G.fx.ring({ x, y: .2, z }, col, 7, .7, true); }
  function finish() {
    const { L } = T; T.over = true; hide(); G.mode = undefined; for (const e of live()) { main.puff(e.p); G.enemies.splice(G.enemies.indexOf(e), 1); e.remove(); } if (!T.skipped) { S.lessons[L.id] = 1; main.save(); } sfx.jingle(T.skipped ? 1 : 3); X.tr = Math.max(X.tr, .4);
    main.say(T.skipped ? 'LESSON OVER' : `${L.name.join(' ')} LEARNED`, T.skipped ? 'COME BACK ANY TIME TO FINISH IT' : 'USE IT IN YOUR NEXT RUN', LEVELS[L.lv].col); const n = LESSONS[LESSONS.indexOf(L) + 1]; if (n) door(n.id, `NEXT: ${n.name.join(' ')}`, LEVELS[n.lv].col, L.door[0]); door('camp', 'CAMP', GREEN, L.door[n ? 1 : 0]); sfx.totem();
  }
  // Neuer Goblin an dem freien Platz, der am weitesten von den anderen und nicht direkt am Spieler liegt, bei der ersten Aufgabe vor ihm
  function spawn() { const foes = live(), pl = G.player.pos, best = T.L.foes.map(([x, z]) => ({ x, z })).map(q => ({ q, d: Math.min(30, ...foes.map(e => flat(e.p, q))) + Math.min(9, flat(q, pl)) * 2 + Math.random() * 4 + (T.i ? 0 : 12) * (-(q.x - pl.x) * Math.sin(G.player.yaw) - (q.z - pl.z) * Math.cos(G.player.yaw)) / (flat(q, pl) || 1) })).sort((a, b) => b.d - a.d)[0].q, p = { x: best.x, y: G.world.world.heightAt(best.x, best.z), z: best.z }, key = BIOME_SKIN[T.L.biome]; main.WO.add(key, p, 1); main.puff(p, key); }
  const side = {
    mode: 'lesson', get gift() { return T?.L.gift; }, quit: () => main.camp(), sheet: () => ({ ...main.sheet(), loadout: main.sheet().loadout.slice(0, T.L.gift ? 2 : 1), sub: `${T.L.name.join(' ')}: step ${Math.min(T.i + 1, T.L.steps.length)} of ${T.L.steps.length}`, stats: [['Combos learned', `${LESSONS.filter(L => done(L.id)).length}/${LESSONS.length}`]] }),
    step(dt, rd) {
      P.hp = G.hpMax; main.WO.step(dt, false); if (!T) return; const st = step(), pl = G.player, stunts = G.world.world.stunts; T.t += dt; if (P.trickLoads !== T.loads) { T.loads = P.trickLoads; T.loaded = 1.6; } else T.loaded = Math.max(0, T.loaded - rd); if (T.shown) T.shown.t += rd;
      for (const c of G.world.pois) if (c.born < 1) { c.born = Math.min(1, c.born + dt * 2.6); const v = c.born - 1; c.g.scale.setScalar(Math.max(.01, 1 + 2.7 * v * v * v + 1.7 * v * v)); }
      if (T.show) play(T.show, dt); if (pl.ev.includes('fall')) { X.label = { t: 0, s: 'TRY AGAIN' }; CH.clear(); }
      // Glocken sind hier schneller wieder bereit als im Run
      for (const b of stunts.of('bell')) b.cd = Math.min(b.cd, 2.4);
      main.near(); const n = main.W().near; if (n?.kind === 'exit' && G.inp.hit('KeyE')) { sfx.totem(); return n.to === 'camp' ? main.camp() : main.open(n.to); } if (T.over) return;
      if (T.wait > 0) { if ((T.wait -= rd) <= 0) T.i + 1 < T.L.steps.length ? begin(T.i + 1) : finish(); return; }
      // Aufgaben mit der letzten Kugel: Nach dem Trick bleibt kurz ein volles Magazin
      if (st.gun && !G.wep.melee && !G.wep.busy && G.wep.ammo > st.gun && T.loaded <= 0) G.wep.ammo = st.gun;
      const foes = live().length; if (st.live && foes < st.live && (T.next -= dt) <= 0) { spawn(); T.next = .5; }
      if (st.act) { const now = ACTS[st.act]({ pl, TR, P, CH, stunts, loaded: T.loaded }); if (now && !T.was) good(pl.pos); T.was = now; }
      else if (st.chain) { const l = Math.min(st.chain, CH.l.length); if (l > T.n) { T.idle = 0; sfx.trick(Math.min(4, l), l); } T.n = l; if (l >= st.chain) next(); }
      if (T.wait <= 0 && (T.idle += rd) > IDLE && !n && G.inp.hit('KeyE')) { T.skipped = true; sfx.ui(); T.i + 1 < T.L.steps.length ? begin(T.i + 1) : finish(); }
    },
    // Alle Kugeln eines Schusses zählen zusammen einmal
    hit(h) {
      if (!T || T.over || T.wait > 0 || h.e.clay) return; const st = step(); if (!st.need || T.shot === P.shots) return; const ids = h.tricks.map(t => t.id); if (h.head) ids.push('head'); if (T.loaded > 0) ids.push('load');
      const ok = match(st.need, ids), miss = ok.indexOf(false); if (T.shown?.shot === P.shots && T.shown.ok.filter(Boolean).length >= ok.filter(Boolean).length) return; T.shown = { ok, t: 0, shot: P.shots, miss: miss < 0 ? '' : partMiss(st.need[miss]) }; if (miss < 0) { T.shot = P.shots; good(h.e.p); }
    },
    kill() {},
    draw(hx, w, h, rd) {
      if (!T) return; const cx = w / 2 | 0, { L } = T, st = step(), { col } = LEVELS[L.lv]; C.drawAim(hx, rd, w, h); main.WO.draw(hx, w, h); if (L.gift) main.abilityHud(w, h); if (T.show) keys(hx, w, h);
      // Oben: die Schritte als Balken. Name und Schwierigkeit stehen schon auf dem Ladebild
      const k = L.steps.length, bw = 26, Y = 9; for (let i = 0; i < k; i++) { const x = cx + (i - k / 2) * (bw + 3) + 1.5; hx.fillStyle = INK; hx.fillRect(x - 1, Y - 1, bw + 2, 5); hx.fillStyle = i < T.i || T.over ? GREEN : i === T.i ? '#fff' : '#3a3a50'; hx.fillRect(x, Y, bw, 3); if (i === T.i && !T.over) { hx.fillStyle = GREEN; hx.fillRect(x, Y, Math.round(bw * Math.min(1, T.n / goal(st))), 3); } }
      let y = 20; const near = main.W().near;
      if (T.over) { const bw = Math.min(w - 16, 330), by = h - 100; frame(hx, cx - bw / 2 | 0, by, bw, 60); text(hx, 'HOW TO USE IT IN A RUN', cx, by + 7, { b: 1, align: .5, col: '#fff', col2: col }); rich(hx, L.tip, cx, by + 24, 1, bw - 24); }
      else {
        y += rich(hx, st.text, cx, y, w < 560 ? 1 : 1.2, w * .8) + 3;
                if (st.chain) { const free = IDEAS.filter(id => !CH.l.some(q => q.id === id)).slice(0, 3); chips(hx, free.map(id => TRICKS[id].n), cx, y, undefined, 0, ''); y += 19; }
        // Wie oft noch
        const g = goal(st), t = T.wait > 0 ? 1 : 0; for (let i = 0; i < g; i++) { const x = Math.round(cx + (i - (g - 1) / 2) * 16), on = i < T.n; hx.fillStyle = INK; hx.fillRect(x - 6, y - 1, 12, 12); hx.fillStyle = on ? GREEN : '#8d8f98'; hx.fillRect(x - 5, y, 10, 10); hx.fillStyle = on ? '#0f5a3c' : '#10212f'; hx.fillRect(x - 4, y + 1, 8, 8); if (on) for (const [a, b] of [[-3, 4], [-2, 5], [-1, 6], [0, 5], [1, 4], [2, 3], [3, 2]]) { hx.fillStyle = t && Math.sin(T.wait * 30) > 0 ? '#fff' : GREEN; hx.fillRect(x + a - .5, y + b - .5, 1.5, 2); } } y += 18;
        // Nach einem Treffer kurz: welche Teile saßen, und was beim nächsten Mal hilft
        const q = st.need && T.shown?.t < 2.4 ? T.shown : null; if (q) { chips(hx, st.need.map(partName), cx, y, i => q.ok[i] ? 1 : -1, Math.max(0, .5 - q.t)); y += 19; if (q.miss) { text(hx, q.miss, cx, y, { align: .5, col: '#ffb0a8', col2: RED, a: Math.min(1, (2.4 - q.t) * 3) }); y += 13; } }
        if (T.idle > IDLE && !near && T.wait <= 0) text(hx, `STUCK?  ${label('use')}: SKIP THIS STEP`, cx, h * .66, { align: .5, col: '#fff', col2: '#c9d6ea' });
      }
      X.stack = Math.max(y, h * .3); C.drawGun(hx, rd, w, h); if (T.over) for (const p of G.world.pois) if (p.kind === 'exit') { if (p !== near) main.marker(p, p.col, w, h, p.to === 'camp' ? 'CAMP' : 'NEXT', 6.8); else text(hx, `${label('use')}: ${p.to === 'camp' ? 'BACK TO THE TRAINING ROOM' : p.name}`, cx, h * .62, { align: .5, col: '#fff', col2: p.col }); }
      main.banner(rd, cx, h);
    },
  };
  // Über der blauen Figur steht, was sie gerade drückt, und welche Tricks ihr Schuss gebracht hat
  function keys(hx, w, h) {
    const q = T.show, at = q.at; if (!at) return; V.set(at.x, at.y + 2.35, at.z).project(G.cam); if (V.z > 1 || Math.abs(V.x) > 1.05 || Math.abs(V.y) > 1.05) return; const x = (V.x * .5 + .5) * w, y = Math.max((X.stack || 0) + 28, (-V.y * .5 + .5) * h), all = [...new Set(q.keys)], show = all.some(k => k !== 'forward') ? all.filter(k => k !== 'forward') : all, names = show.map(k => k[0] === '=' ? { s: k.slice(1) } : { key: label(k) });
    const wide = names.map(n => n.key ? capW(n.key, 1) : textW(n.s)); let px = x - wide.reduce((a, b) => a + b + 4, -4) / 2; names.forEach((n, i) => { if (n.key) cap(hx, n.key, px, y - 12, 1); else text(hx, n.s, px, y - 10, { col: '#fff', col2: BLUE }); px += wide[i] + 4; });
    if (q.shot) text(hx, q.shot.ids.filter(id => TRICKS[id]).slice(0, 4).map(id => TRICKS[id].n).join(' + '), x, y - 24 - q.shot.t * 6, { align: .5, col: '#fff', col2: BLUE, a: Math.min(1, (1.4 - q.shot.t) * 3) });
  }
  return {
    count: list.length, side, get now() { return T; },
    // Im Lager: baut den Raum mit den Knöpfen und liefert seine Stände
    hall() { hall = trainingHall(list, done); G.world.root.add(hall.root); return hall.stalls; },
    hallStep(dt, near) { hall?.step(dt, near, G.time); if (hall?.go && (hall.go.t -= dt) <= 0) { const { id } = hall.go; hall.go = null; id === 'basics' ? main.learn() : main.open(id); } },
    // Knopf drücken: erst sinkt er ein, dann geht es los
    press(n) { if (hall.go) return; n.down = 1; hall.go = { id: n.id, t: .4 }; const { col } = LEVELS[n.L.lv]; sfx.boxstep(n.L.lv + 1); sfx.totem(); X.tr = Math.max(X.tr, .25); G.fx.ring({ x: n.x, y: 1.2, z: n.z }, col, 3, .4, true); G.fx.ring({ x: G.player.pos.x, y: .2, z: G.player.pos.z }, col, 5, .5, true); },
    learned: () => LESSONS.filter(L => done(L.id)).length, total: LESSONS.length,
    // Karte zu dem Knopf, vor dem man steht. Name und Schwierigkeit stehen schon groß auf der Tafel
    card(hx, n, w, h) {
      const { L } = n, bw = Math.min(w - 16, textW(L.learn) + 28), bh = 48, bx = Math.round((w - bw) / 2), by = Math.round(h - bh - 34), cx = bx + bw / 2; frame(hx, bx, by, bw, bh); text(hx, L.learn, cx, by + 6, { align: .5 }); chips(hx, L.parts, cx, by + 18); text(hx, `${label('use')}: ${done(L.id) ? 'PRACTICE AGAIN' : 'START'}`, cx, by + bh - 12, { align: .5, col: '#fff27a', col2: '#ffd23c' });
    },
    // Nach loadRoom: Spieler, Puppen und Vorführung aufstellen
    setup(id) {
      const L = lesson(id), [x, z, yaw] = L.start; G.player.spawn(x, 0, z, yaw); T = { L, t: 0, loaded: 0, loads: P.trickLoads, shot: -1, dummies: L.dummies.map(([a, b]) => new Target(G.scene, { x: a, y: 0, z: b }, 100000, 'dummy', Math.atan2(x - a, z - b))), show: null }; G.enemies.push(...T.dummies); T.show = show(L); if (G.wep.melee) G.wep.swap(false); begin(0); return side;
    },
    clear() { hide(); T = hall = null; G.mode = undefined; },
  };
}
