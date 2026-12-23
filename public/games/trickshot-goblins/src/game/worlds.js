// Verbindet das Eigene jeder Welt mit dem Spiel: Gegner mit eigenem Verhalten, angesagte Gefahren, Trick-Elemente, Tontauben und kurze Hinweise beim ersten Mal.
import { text, textW } from '../core/font.js'; import { frame } from '../core/hud.js'; import { sfx } from '../core/audio.js'; import { MAX_FOES } from '../fps/config.js'; import { F } from '../fps/fx.js';
import { FOES, makeFoe, pickWorldFoe } from '../fps/foes.js'; import { STUNTS } from '../maps/stunts.js'; import { STUNT_COL } from '../maps/stunts3d.js'; import { Hazards } from './hazards.js'; import { CLAY, launch } from './skeet.js';
const NONE = { x: 0, y: 0, z: 0 }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DUST = ['#cbbfb0', '#8f8478'];
// main liefert: W() aktueller Raum, puff(p, art), say(a, b, farbe), seen (Speicher), save()
export function createWorlds(G, C, main) {
  const { X } = C, world = () => G.world.world, tips = []; let tip = null;
  const shake = (at, big, fall = .04) => { X.tr = Math.max(X.tr, Math.max(.1, big - flat(at, G.player.pos) * fall)); }, up = (p, y = .2) => ({ x: p.x, y: p.y + y, z: p.z });
  const dust = (p, n = 12) => G.fx.spray(up(p), n, NONE, { c: DUST, solid: 1, i: 1, a: .15, b: .35, s0: 3, s1: 8, up: .4, life: .6 });
  // Luftstoß: helle Streifen vor dem Gegner
  const gust = e => { const s = Math.sin(e.yaw), c = Math.cos(e.yaw); sfx.pad(); G.fx.spray({ x: e.p.x + s, y: e.p.y + 1.2, z: e.p.z + c }, 26, { x: s, y: 0, z: c }, { c: ['#ffffff', '#d8e8ff', '#b9a0ff'], f: F.puff, a: .2, b: .5, s0: 9, s1: 20, up: .05, bias: 1.4, life: .5 }); };
  const line = (a, b, col, big) => { for (const k of big ? [-.12, 0, .12] : [0]) G.fx.tracer({ x: a.x, y: a.y + k, z: a.z }, { x: b.x, y: b.y + k, z: b.z }, col); };
  const foeHooks = {
    puff: p => main.puff(p), dust, gust, line, label: s => { X.label = { t: 0, s }; }, blast: (p, r, dmg, col, o) => C.blast(p, r, dmg, col, o),
    chunks: (e, cols, n = 14) => G.fx.gib(up(e.p, 1.2), cols, n, 4, NONE),
    // Verschwindet ohne Zutun des Spielers: zählt nicht als Kill, dafür kommt Ersatz
    kill: e => { const i = G.enemies.indexOf(e); if (i < 0) return; G.enemies.splice(i, 1); e.onDeath?.(); G.fx.gib(up(e.p, 1), e.skin.gibs, 16, 6, NONE); e.remove(); if (e.wave) e.wave.left--; else main.lost?.(e); },
    spawn: (key, at, hp) => { if (G.enemies.filter(e => !e.prop).length < MAX_FOES + 2) add(key, at, hp); },
  };
  function add(key, at, hp, wave) { const e = makeFoe(G.scene, at, hp, key, world().hazards, foeHooks); e.hp = e.max = e.ghost = hp * (e.skin.hpX || 1); e.wave = wave; e.far = 0; e.pace = G.pace; G.enemies.push(e); hint(key, FOES[key]); return e; }
  // Kurzer Hinweis links, nur beim allerersten Mal
  function hint(key, d, col = '#ff8a5a') { if (!d?.hint || main.seen[key] || tips.some(t => t.key === key)) return; tips.push({ key, name: d.name, hint: d.hint, col, t: -1.2 }); }
  // Karte ohne Gedächtnis, z. B. für eine geschaffte Herausforderung
  const card = (tag, name, text, col) => { tips.push({ tag, name, hint: text, col, t: 0 }); };
  return {
    foeHooks, hint, card, dust, add,
    room(kinds = []) { for (let i = tips.length; i--;) if (tips[i].key) tips.splice(i, 1); if (tip?.key) tip = null; const w = world(); w.hazards = new Hazards(G.scene, w, { boom: m => { shake(m, .55); dust(m, 10); G.fx.ring(up(m), '#ffb04a', Math.min(5, m.r || 2.5), .3, true); sfx.boxdrop(); }, puff: o => { G.fx.spray(o, 8, NONE, { c: [o.col, '#ffffff'], a: .12, b: .26, s0: 2, s1: 6, life: .35 }); } }); for (const k of kinds) hint(k, STUNTS[k], STUNT_COL[k]); },
    clear() { G.world?.world.hazards?.clear(); },
    spawn(week, day, n, biome, at, hp, wave) { return add(pickWorldFoe(week, day, n, biome, G.enemies.filter(e => !e.prop)), at, hp, wave); },
    boss: { gust, line, puff: p => main.puff(p), say: (a, b) => main.say(a, b, '#ff4a5c') },
    onStunt(s) { if (s.kind === 'skeet') this.throw(s); },
    throw(s) { s.hit = .8; s.next = CLAY.every; sfx.fling(); const two = launch(G.scene, s, G.player.pos, world()); for (const c of two) c.skin.coins = Math.round(c.skin.coins * (1 + (G.perks?.disc || 0))); G.enemies.push(...two); G.fx.spray(up(s, 1.4), 8, NONE, { c: DUST, solid: 1, i: 1, a: .1, b: .25, s0: 2, s1: 5, up: 1, life: .4 }); },
    // Je Bild: Werfer, gelandete Scheiben und Ereignisse der Trick-Elemente
    step(dt, fighting) {
      const S = world().stunts, near = p => flat(p, G.player.pos) < 40;
      if (fighting) for (const s of S.of('skeet')) { s.next = (s.next ?? 6) - dt; if (s.next <= 0 && flat(s, G.player.pos) < CLAY.range) this.throw(s); }
      for (const e of [...G.enemies]) if (e.clay && e.done) { G.enemies.splice(G.enemies.indexOf(e), 1); G.fx.gib(e.p, e.skin.gibs, 5, 2, NONE); e.remove(); }
      for (const { type, s, at } of S.ev.splice(0)) {
        if (type === 'add') { G.world.stuntMesh.show(s); if (near(s)) dust(s, 8); } else if (type === 'drop') { G.world.stuntMesh.hide(s); if (near(s)) dust(s, 6); }
        else if (type === 'bounce') { G.fx.ring(up(s, 1), '#ffb0a0', 3.2, .35, true); G.fx.spray(up(s, 1.1), 12, NONE, { c: ['#ffd8c0', '#ff8a7a'], a: .1, b: .24, s0: 3, s1: 7, up: .8, life: .5 }); X.pv -= 3; }
        else if (type === 'ring') { G.fx.ring(s, '#d8fbff', 4, .35); G.fx.spray(s, 14, NONE, { c: ['#ffffff', '#9fe8ff'], a: .1, b: .24, s0: 4, s1: 9, life: .4 }); X.pv -= 5; sfx.trick(1, 2); }
        else if (type === 'grind') G.fx.spray(up(at, .05), 7, NONE, { c: ['#fff27a', '#ffb347', '#ffffff'], f: F.spark, a: .1, b: .24, s0: 3, s1: 8, up: .6, grav: 12, life: .35 });
        else if (type === 'blow' && near(s)) { dust(s, 10); if (flat(s, G.player.pos) < 22) sfx.leap(); }
      }
      if (!tip && tips.length) tip = tips.shift(); if (tip && (tip.t += dt) > 0 && tip.key && !main.seen[tip.key]) { main.seen[tip.key] = 1; main.save(); } if (tip?.t > 6.5) tip = null;
    },
    // Karte links auf halber Höhe, dort steht sonst nichts
    draw(hx, w, h) {
      if (!tip || tip.t < 0) return; const lines = ['']; for (const word of tip.hint.split(' ')) { const l = lines[lines.length - 1]; if (l.length + word.length > 22) lines.push(word); else lines[lines.length - 1] = l ? `${l} ${word}` : word; }
      const bw = Math.ceil(Math.max(textW(tip.name, { b: 1 }), ...lines.map(l => textW(l))) + 16), bh = 30 + lines.length * 10, q = Math.min(1, tip.t * 5, (6.5 - tip.t) * 5), x = Math.round(8 - (1 - q) * (1 - q) * (bw + 20)), y = Math.round(h * .5);
      frame(hx, x, y, bw, bh); text(hx, tip.tag || 'NEW', x + 8, y + 5, { col: '#c9d6ea', col2: '#aeb6c4' }); text(hx, tip.name, x + 8, y + 14, { b: 1, col: '#fff', col2: tip.col }); lines.forEach((l, i) => text(hx, l, x + 8, y + 26 + i * 10));
    },
  };
}
