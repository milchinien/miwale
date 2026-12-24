// Was in den Gameplay-Trailern passiert, je Spiel (siehe trailer-aufnahme.mjs).
// Jeder Trailer zeigt nur echtes Spielgeschehen aus dem Build in public/.
//   oeffnen:  [Suchtext, Ersatz] legt im Browser einen Testzugang ins Spiel
//   speicher: Spielstand, damit man mehr sieht als die erste Minute
//   poster:   Sekunde, aus der das Vorschaubild kommt

// Jack: Autopilot des Spiels, dazu Stufen wie nach ein paar Minuten Sammeln
async function jack(k, welt, stufen, vor, sek, boss) {
  await k.oeffne('/jam-spiele/jack-vs-the-turnip-ancestors/?auto=1&slot=2&world=' + welt);
  await k.lauf(1, null, 30);
  await k.eval((n) => {
    const g = window.__game, u = g.update;
    g.applyMeta({ mods: { vitality: 8, power: 8, haste: 4, reach: 8, startRocket: 1, startAura: 1, startBoulder: 1 }, mastery: { rate: 1 }, rarities: { rare: true, epic: true } });
    for (let i = 0; i < n; i++) { g.openLevelUp({ chest: true }); const w = g.choices.findIndex((c) => c.weapon); g.choose(Math.max(0, w)); }
    g.update = function (...a) { g.player.hp = Math.max(g.player.hp, g.player.maxHp * 0.45); return u.apply(this, a); };
  }, stufen);
  const karte = () => k.eval(() => { if (__game.state === 'levelup') window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' })); });
  for (let s = 0; s < vor; s += 0.5) { await k.lauf(0.5); await karte(); }
  if (boss) { await k.eval(() => { __game.worldTime = __game.waveSeconds - 0.5; }); for (let s = 0; s < 5; s += 0.5) { await k.lauf(0.5); await karte(); } }
  let offen = 0;
  await k.film(sek, async (t, i) => {
    if (i % 5) return;
    offen = (await k.eval(() => __game.state === 'levelup')) ? offen + 1 : 0;
    if (offen > 5) { offen = 0; await karte(); }
  });
}

// Last Ember: Held weicht aus, die Waffen treffen von selbst
const emberSteuern = () => {
  const run = window.__game.run;
  if (!run || run.phase !== 'play') return;
  run.hp = Math.max(run.hp, run.maxHp * 0.6); run.fuel = Math.max(run.fuel, run.fuelCap * 0.75);
  if (run.choosing) { window.__wahl = (window.__wahl || 0) + 1; if (window.__wahl > 28) { window.__wahl = 0; dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit1' })); } return; }
  let x = Math.cos(run.t * 0.55) * 0.9, y = Math.sin(run.t * 0.55) * 0.9;
  for (const e of run.enemies) { const dx = run.px - e.x, dy = run.py - e.y, d = Math.hypot(dx, dy) || 1; if (d < 60) { x += (dx / d) * (60 - d) / 14; y += (dy / d) * (60 - d) / 14; } }
  const taste = (code, an) => dispatchEvent(new KeyboardEvent(an ? 'keydown' : 'keyup', { code }));
  taste('KeyD', x > 0.4); taste('KeyA', x < -0.4); taste('KeyS', y > 0.4); taste('KeyW', y < -0.4);
};
async function ember(k, gebiet, zeit, waffen, vor, sek, boss) {
  await k.oeffne('/jam-spiele/last-ember/');
  await k.lauf(1.5, null, 20);
  await k.eval((g) => window.__los(g), gebiet);
  await k.warte(() => window.__game.run && window.__game.run.phase === 'play', 30);
  await k.eval(([t, w, b]) => {
    const r = window.__game.run;
    r.t = b ? r.bossT - 1 : t; r.nextEventT = 1e9; r.warnedBoss = true; r.level = 14; r.xpNext = 900;
    r.weapons = w.map(([id, level]) => ({ id, level, cd: 0.3 }));
    r.buffs.might = 2; r.buffs.haste = 2; r.buffs.bright = 3;
  }, [zeit, waffen, boss]);
  const st = () => k.eval(emberSteuern);
  await k.lauf(vor, st);
  await k.film(sek, st);
}

// Keeper's Light: der Lichtkegel folgt dem dringendsten Ziel
const lampe = () => {
  const g = window.__game, r = g.region, ein = window.__ein;
  if (g.note) g.closeNote(); // Flaschenpost haelt das Spiel an
  ein.keyboardAim = true;
  const nah = (o) => Math.hypot(o.x - 224, o.y - r.world.coast[224]);
  const mon = r.mons.filter((m) => !m.dead).sort((a, b) => nah(a) - nah(b))[0];
  const schiff = r.ships.filter((s) => s.state === 'sail').sort((a, b) => a.guideT - b.guideT)[0];
  const z = window.__ziel = (mon && nah(mon) < 190 && (g.nightT % 7) < 4.2 ? mon : schiff || mon);
  if (z) g.setAimFromPoint(z.x, z.y);
  ein.down = !!mon && z === mon;
};
async function leuchtturm(k, nacht, vor, sek) {
  await k.oeffne('/jam-spiele/keepers-light/');
  await k.lauf(1, null, 30);
  await k.eval((n) => {
    const g = window.__game;
    g.newGame(); g.tutorial = false; g.script = null; g.tutor.hide(); g.addHint = () => {};
    Object.assign(g.lv, { power: 3, range: 4, width: 3, turn: 4, wick: 4, prism: 1, buoys: 1, lamp: 1, walls: 2, harpoon: 1 });
    g.towerMax = 12;
    // die Kueste waechst Nacht fuer Nacht, wie im Spiel
    for (let i = 0; i < n - 1; i++) { g.night++; g.region.prepareDawn(g.night + 1); }
    g.startNight(); g.beginNight(); g.script = null; g.tutor.hide();
  }, nacht);
  const st = () => k.eval(lampe);
  await k.lauf(vor, st);
  await k.film(sek, st);
}

// Chromatic: Kaempfe mit einem ausgebauten Deck
async function schlacht(k, welt, raum, sek) {
  await k.eval(([w, r]) => { const g = window.__game; g.run.world = w; g.setWorld(w); g.enterRoom(r); }, [welt, raum]);
  await k.warte(() => { const c = [...document.querySelectorAll('.hand-layer.on .hand-card')]; return c.length === 3 && c.every((x) => x.getAnimations({ subtree: true }).every((a) => a.playState === 'finished' || a.effect.getComputedTiming().iterations === Infinity)); }, 25);
  await k.film(0.6);
  // lieber Truppen als Priester: das gibt die groessere Schlacht
  const wahl = await k.eval(() => [0, 1, 2].sort((a, b) => { const p = (n) => /priest|siege|mage/i.test(document.querySelector('.hand-card[data-k="' + n + '"]').textContent) ? 1 : 0; return p(a) - p(b); }).slice(0, 2));
  for (const n of wahl) { await k.eval((i) => document.querySelector('.hand-card[data-k="' + i + '"]').click(), n); await k.film(0.6); }
  await k.warte(() => !document.querySelector('.wbtn.fight').disabled, 5);
  await k.eval(() => document.querySelector('.wbtn.fight').click());
  // Aufstellung und Kartenschau wegklicken, bis die Schlacht laeuft (dann geht Pause)
  for (let n = 0; n < 12; n++) {
    await k.lauf(0.7, null, 5);
    if (await k.eval(() => [...document.querySelectorAll('.wbtn, button')].some((b) => /pause/i.test(b.textContent) && !b.disabled))) break;
    await k.seite.mouse.click(640, 330);
  }
  await k.lauf(5);
  await k.film(sek);
}

const ARBEITER = [['Pip', 'legendary', 9], ['Juno', 'epic', 8], ['Mossy', 'rare', 7], ['Bean', 'rare', 6], ['Twig', 'epic', 8]];

const BAEUME = [[1, 1, 'oak'], [3, 0, 'birch'], [0, 4, 'pine'], [2, 6, 'oak'], [6, 7, 'birch'], [9, 5, 'pine'], [8, 8, 'oak'], [-2, 2, 'birch'], [4, 10, 'pine'], [10, 2, 'oak'], [5, -2, 'pine'], [-1, 8, 'oak']];

// Veggie Planet: Karotten der Reihe nach ziehen, dann ab damit ins Loch
const ernten = (ziel) => {
  const g = window.__g, { player: P, har: H, hole: L } = g, b = window.__bot ||= { n: 0 };
  const lokal = (p) => p.clone().sub(P.eye).applyQuaternion(P.frame.clone().invert());
  const schau = (v, k) => {
    let d = Math.atan2(-v.x, -v.z) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    P.yaw += d * k; P.pitch += (Math.atan2(v.y, Math.hypot(v.x, v.z)) - P.pitch) * k; return Math.abs(d);
  };
  const geh = (an) => { if (an) P.keys.add('KeyW'); else P.keys.delete('KeyW'); };
  if (b.heim || H.held.length >= ziel) {
    b.heim = true; H.press(false);
    const v = lokal(L.up.clone().multiplyScalar(P.r)), weit = Math.hypot(v.x, v.z);
    const ab = schau(v, 0.09);
    geh(!L.hot && weit > 1.6 && ab < 0.7);
    if (L.hot && !b.rein && H.held.every((h) => h.t >= 1)) b.rein = L.use();
    if (b.rein && !H.held.length && ++b.n > 45) { b.heim = b.rein = false; b.n = 0; b.p = null; }
    return;
  }
  const frei = [...g.planet.around(P.pos, 9)];
  if (H.state === 'idle' && !frei.includes(b.p)) {
    const wert = (p) => { const v = lokal(p.p); let d = Math.atan2(-v.x, -v.z) - P.yaw; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); return Math.hypot(v.x, v.z) + d * 1.6 + (Math.hypot(v.x, v.z) < 1 ? 3 : 0); };
    b.p = frei.sort((x, y) => wert(x) - wert(y))[0];
  }
  if (!b.p) return geh(true);
  const v = lokal(b.p.p);
  if (H.state === 'idle') schau(v, 0.16);
  geh(H.state === 'idle' && Math.hypot(v.x, v.z) > 1.9);
  H.press(!!H.target || H.state !== 'idle');
};

// Trickshot Goblins: laufen, springen, zielen, treffen. drehung: Schuss aus der vollen Drehung
const jagen = ({ drehung, abstand }) => {
  const g = window.__g, { G, P, inp, wep } = g, pl = G.player, b = window.__bot ||= { t: 0, spin: 0 };
  if (g.state !== 'play') { inp.m[0] = false; return; }
  g.book.news.length = 0; // Meldungen zu Herausforderungen verdecken sonst das Bild
  b.t++; P.hp = Math.max(P.hp, G.hpMax * 0.7);
  const auge = { x: pl.pos.x, y: pl.pos.y + pl.eye, z: pl.pos.z }, welt = G.world.world;
  const mitte = (e) => ({ x: e.p.x, y: e.p.y + (e.skin?.mid || 1.2) * 1.15, z: e.p.z });
  const frei = (q) => { for (let i = 1; i < 24; i++) { const k = i / 24; if (welt.heightAt(auge.x + (q.x - auge.x) * k, auge.z + (q.z - auge.z) * k) > auge.y + (q.y - auge.y) * k) return false; } return true; };
  const weit = (e) => Math.hypot(e.p.x - auge.x, e.p.z - auge.z);
  const alle = G.enemies.filter((e) => !e.prop && !e.under && !e.dead);
  if (!alle.includes(b.e) || b.t % 25 === 0 && !b.spin && !frei(mitte(b.e))) b.e = alle.sort((x, y) => weit(x) + (frei(mitte(x)) ? 0 : 60) - weit(y) - (frei(mitte(y)) ? 0 : 60))[0];
  const taste = (c, an) => { if (an && !inp.k.has(c)) inp.pressed.add(c); if (an) inp.k.add(c); else inp.k.delete(c); };
  inp.m[0] = false;
  if (!b.e) { taste('KeyW', true); return; }
  const q = mitte(b.e), d = weit(b.e), sicht = frei(q);
  const yaw = Math.atan2(auge.x - q.x, auge.z - q.z), pitch = Math.atan2(q.y - auge.y, d);
  const rest = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const schuss = () => { inp.m[0] = true; inp.pressed.add('Fire'); };
  taste('KeyW', d > abstand); taste('KeyS', d < abstand * 0.45);
  taste(Math.floor(b.t / 40) % 2 ? 'KeyA' : 'KeyD', true); taste(Math.floor(b.t / 40) % 2 ? 'KeyD' : 'KeyA', false);
  if (drehung) {
    if (b.spin) {
      b.spin++; const k = Math.min(1, b.spin / 17);
      pl.yaw = yaw + Math.PI * 2 * (1 - k * (2 - k)) + b.rest * (1 - k); pl.pitch += (pitch - pl.pitch) * 0.25;
      if (b.spin >= 17) { pl.pitch = pitch; schuss(); } if (b.spin >= 19) { b.spin = 0; b.pause = 24; }
      return;
    }
    pl.yaw += rest(yaw - pl.yaw) * 0.14; pl.pitch += (pitch - pl.pitch) * 0.14;
    b.pause = (b.pause || 0) - 1;
    if (b.pause <= 0 && sicht && d < 15 && pl.ground && wep.rel < 0 && wep.ammo > 0 && Math.abs(rest(yaw - pl.yaw)) < 0.3) { inp.pressed.add('Space'); inp.k.add('Space'); b.spin = 1; b.rest = rest(pl.yaw - yaw); } else inp.k.delete('Space');
    return;
  }
  pl.yaw += rest(yaw - pl.yaw) * 0.2; pl.pitch += (pitch - pl.pitch) * 0.2;
  taste('Space', b.t % 70 === 0 || (!sicht && b.t % 30 === 0));
  taste('ShiftLeft', b.t % 110 > 92);
  if (sicht && Math.abs(rest(yaw - pl.yaw)) < 0.12 && b.t % 3) schuss();
};
async function goblins(k, saat, raum, waffe, vor, sek, bot) {
  await k.eval(([saat, raum, waffe]) => {
    const g = window.__g; window.__bot = null;
    let z = [...saat].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7); // fester Zufall, damit die Aufnahme wiederholbar ist
    Math.random = () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; g.inp.fake = true; g.start(); g.run.seed = saat;
    g.wep.equip(g.guns.find((x) => x.id === waffe)); g.applyBoosts(); g.enter(raum);
  }, [saat, raum, waffe]);
  await k.warte(() => window.__g.state === 'play', 60);
  const st = () => k.eval(jagen, bot);
  await k.lauf(vor, st);
  await k.eval(() => { const g = window.__g; g.wep.ammo = g.cfg.g.mag; g.wep.rel = -1; });
  await k.film(sek, st);
}

export const SZENEN = {
  'veggie-planet': {
    poster: 8.5, crf: 45,
    oeffnen: [['LUCK0 = .6', 'LUCK0 = 2.5']], // Glueck wie voll ausgebaut: mehr besondere Karotten
    async spiele(k) {
      await k.oeffne('/games/veggie-planet/?coins=240');
      await k.lauf(2, null, 40);
      await k.eval(() => { const g = window.__g; g.S.carry = g.TUNE.carry = 7; g.S.pull *= 2.2; g.S.reach += 0.8; g.S.speed *= 1.25; g.TUNE.special = 0.4; document.querySelector('#title').click(); });
      await k.film(2.7);
      await k.eval(() => window.__g.begin());
      const st = () => k.eval(ernten, 7);
      await k.film(16.5, st);
    }
  },
  'trickshot-goblins': {
    poster: 12.4, crf: 45,
    oeffnen: [['seen: {}', 'seen: new Proxy({}, { get: (o, n) => (n === "toJSON" ? undefined : 1) })'], ['asked: false, taught: false', "asked: true, taught: true, replay: 'off'"]],
    async spiele(k) {
      await k.oeffne('/games/trickshot-goblins/');
      await k.warte(() => window.__g && window.__g.state === 'title', 60);
      await goblins(k, 'miwale-1', { kind: 'fight', type: 'hunt', week: 0, day: 3 }, 'AK47', 5, 5, { abstand: 11 });
      await goblins(k, 'miwale-3', { kind: 'fight', type: 'survive', week: 1, day: 3 }, 'AWM', 9, 7, { drehung: true, abstand: 8 });
      await goblins(k, 'miwale-1', { kind: 'boss', type: 'boss', week: 2, day: 7 }, 'M249', 5, 5, { abstand: 14 });
    }
  },
  'aleator': {
    poster: 3,
    speicher: { wg_tutorial: 'declined' },
    async spiele(k) {
      await k.oeffne('/games/aleator/?test');
      await k.lauf(3, null, 40);
      await k.eval(() => { __WG.beginRun(); });
      await k.lauf(2.5, null, 20);
      await k.eval(() => { const ids = Object.values(__WG.R.RELIC_BY_ID).filter((r) => r.rarity === 'R' || r.rarity === 'L').map((r) => r.id); __WG.setRelics(ids.slice(0, 5)); __WG.S.target = 1000; __WG.S.money = 24; });
      await k.lauf(1, null, 20);
      const hand = async (vorher, augen, behalten) => {
        await k.warte(() => __WG.S.phase === 'select', 20);
        await k.eval((a) => __WG.setFaces(a), vorher);
        await k.film(0.7);
        for (const i of behalten) { await k.eval((n) => __WG.toggleHold(n), i); await k.film(0.25); }
        await k.eval(() => __WG.reroll()); await k.film(0.8);
        await k.warte(() => __WG.S.phase === 'select', 10);
        await k.eval((a) => __WG.setFaces(a), augen);
        await k.film(0.6);
        await k.eval(() => __WG.playHand());
        await k.film(4.2);
      };
      await hand([6, 6, 1, 2, 3], [6, 6, 6, 5, 5], [0, 1]);
      await hand([2, 1, 5, 5, 5], [5, 5, 5, 5, 5], [2, 3, 4]);
      await k.film(3.5); // Runde geschafft, der Laden geht auf
    }
  },
  'zombie-horde': {
    poster: 9, crf: 45,
    async spiele(k) {
      await k.oeffne('/games/zombie-horde/?city=manhattan&speed=16&res=1');
      await k.lauf(3, null, 60);
      await k.eval(() => { for (let i = 0; i < 260; i++) { const a = i * 2.4, r = 40 + (i % 13) * 9; __game.send({ type: 'spawn', x: Math.cos(a) * r, y: Math.sin(a) * r }); } });
      const flug = (von, bis, sek) => (t) => k.eval(([a, b, u]) => {
        const s = u * u * (3 - 2 * u), m = (x, y) => x + (y - x) * s, g = __game;
        const d = m(a.d, b.d), w = m(a.w, b.w), h = m(a.h, b.h);
        g.controls.target.set(m(a.x, b.x), 0, m(a.z, b.z));
        g.camera.position.set(g.controls.target.x + Math.sin(w) * Math.cos(h) * d, Math.sin(h) * d, g.controls.target.z + Math.cos(w) * Math.cos(h) * d);
        g.controls.update();
      }, [von, bis, Math.min(1, t / sek)]);
      await k.eval(() => document.querySelector('[data-speed="4"]').click());
      await k.film(5, flug({ x: 0, z: 0, d: 400, w: 0.5, h: 0.95 }, { x: 0, z: 0, d: 470, w: 0.75, h: 0.9 }, 5), 25);
      await k.eval(() => document.querySelector('[data-speed="16"]').click());
      await k.lauf(5, null, 40);
      await k.film(9, flug({ x: 0, z: 0, d: 520, w: 0.75, h: 0.85 }, { x: 0, z: 0, d: 1500, w: 1.2, h: 0.95 }, 9), 25);
    }
  },
  'last-ember': {
    poster: 3, pixelig: true,
    oeffnen: [['requestAnimationFrame(la);Promise.race([document.fonts.ready', 'window.__game={get run(){return X}};window.__los=(i)=>Fi(Ht[i],1);requestAnimationFrame(la);Promise.race([document.fonts.ready']],
    speicher: { 'lastember.save.v1': { introSeen: true, muted: true, runs: 9, tips: ['move', 'fuel', 'dash', 'glut', 'cards', 'dark', 'boss', 'items', 'shop', 'chest', 'shrine', 'coins'] } },
    async spiele(k) {
      await ember(k, 0, 200, [['spark', 5], ['ring', 4], ['moths', 4]], 5, 5);
      await ember(k, 1, 330, [['spark', 5], ['arc', 5], ['flask', 4], ['crow', 4]], 6, 5);
      await ember(k, 0, 0, [['spark', 5], ['bell', 5], ['moon', 4], ['ring', 5]], 5, 5, true);
    }
  },
  'keepers-light': {
    poster: 4, pixelig: true,
    oeffnen: [['const Xn=new FontFace("VT323"', 'window.__game=I;window.__ein=j;const Xn=new FontFace("VT323"']],
    async spiele(k) { await leuchtturm(k, 3, 62, 6); k.ausschnitt({ x: 160, y: 130, width: 960, height: 540 }); await leuchtturm(k, 6, 84, 9); }
  },
  'jack-vs-the-turnip-ancestors': {
    poster: 2, crf: 45,
    async spiele(k) { await jack(k, 1, 7, 25, 5); await jack(k, 2, 9, 35, 5); await jack(k, 3, 12, 8, 5, true); }
  },
  'chromatic': {
    poster: 5, pixelig: true,
    oeffnen: [['await e.init(),e.root.style', 'window.__game=e;await e.init(),e.root.style']],
    speicher: {
      'c2-windowed': '1', 'c2-tutorial': '1',
      'c2-save': { colors: ['ashclan', 'wildwood', 'sunlegion'], deck: [], gold: 240, lives: 3, worldNo: 3, world: 'tidebound', roomNo: 2, enchants: [], defeated: ['drifters', 'deepforge'], battlesWon: 9, seed: 4711, lastRoom: 'shop' }
    },
    async spiele(k) {
      await k.oeffne('/games/chromatic/index.html');
      await k.warte(() => window.__game && document.querySelector('[data-a="enter"]'), 30);
      await k.eval(() => { const g = window.__game; g.startRun(['ashclan', 'wildwood', 'sunlegion']); g.run.worldNo = 3; g.run.deck.forEach((d, i) => { d.stars = i % 2 ? 3 : 2; }); });
      await k.lauf(3, null, 15);
      await schlacht(k, 'tidebound', { kind: 'battle', stars: 4 }, 6);
      await schlacht(k, 'plague', { kind: 'boss', stars: 5 }, 6);
    }
  },
  'timberline-idle': {
    datei: 'timberline', poster: 3, crf: 45, schaerfe: 2,
    oeffnen: [['let c=performance.now();function l(e){let t=Math.max(0', 'window.__game={state:n,world:r,ui:i};let c=performance.now();function l(e){let t=Math.max(0']],
    speicher: {
      'lumberjack-idle-slot-1': {
        version: 2, savedAt: 0,
        state: {
          money: 8450, day: 14, hour: 9, speed: 1, tutorial: 'done', reputation: 60, playTime: 7200, beds: BAEUME.map(([i, j]) => i + ',' + j), land: { n: 1, e: 1, s: 1, w: 1 },
          inventory: { wood: 9, birch_log: 6, pine_log: 4, oak_plank: 5, sapling: 6, birch_sapling: 3 },
          skills: { haul: 1, axe: 3, iron_axe: 1, crit: 2, thorough: 2, reach: 1, golden: 2, magnet: 2, autosell: 1, rhythm: 1, chest: 4, orders: 1, trade: 3, construction: 1, fertilizer: 2, market: 1, annex: 1, plot_tree: 2, saplings: 1, stump_grinder: 1, hut: 1, boots: 2, bunk: 3, whetstone: 2, camp: 1, backpacks: 1 },
          workers: ARBEITER.map(([name, rarity, w], i) => ({ id: 'w' + i, name, rarity, stats: { walk: w, swing: w, strength: w, carry: w }, traits: [], level: 5, xp: 0, hiredDay: 2 }))
        },
        world: {
          trees: BAEUME.map(([i, j, species], n) => ({ cell: [i, j], variant: n % 3, auto: false, phase: 'grown', species, autoRegrow: false, growth: 1, stumpTimer: 0 })),
          items: [], seeds: [], buildings: [{ type: 'sawmill', cell: [7, 0], rot: 0, level: 2 }, { type: 'spout', cell: [1, 7], rot: 0 }]
        }
      }
    },
    async spiele(k) {
      await k.seite.addInitScript(() => { if (!sessionStorage.__boot) { sessionStorage.__boot = 1; sessionStorage.setItem('lumberjack-idle-boot', JSON.stringify({ slot: 1, newGame: null })); } });
      await k.oeffne('/games/timberline-idle/index.html');
      await k.warte(() => window.__game, 20);
      // Tipps gelten als gesehen, sonst liegen sie ueber der Wiese
      await k.eval(() => { __game.state.hints = new Proxy({}, { get: (o, n) => (n === 'toJSON' ? undefined : true) }); __game.state.workerCap = 5; });
      await k.lauf(14, null, 2);
      k.ausschnitt({ x: 464, y: 122, width: 512, height: 288 }); // nur die Wiese
      // mitspielen: wie ein Spieler auf gewachsene Baeume klicken
      const hacken = async (t, i) => {
        if (i % 9) return;
        await k.eval(() => { const w = __game.world, b = w.trees.find((x) => x.phase === 'grown'); if (b) w.debug.hit(b); });
      };
      await k.film(5, hacken);
      await k.eval(() => { __game.state.hour = 17.6; __game.state.speed = 2; });
      await k.lauf(3);
      await k.film(5, hacken);
      k.ausschnitt(null);
      await k.eval(() => __game.ui.showTree('economy'));
      await k.lauf(0.5);
      await k.film(3);
    }
  },
  'castle-scaremore': {
    poster: 5, breite: 420, hoehe: 860, schaerfe: 3,
    speicher: { 'scaremore-v4': { frights: 48200, gems: 640, upg: { visitors: 30, scare: 38, perfect: 30, decor: 14, police: 0, groups: 2, helperCount: 0, helperSpeed: 0 }, rooms: 3, currentRoom: 0, tutorialDone: true, seenPolice: true, seenPhoto: true, ghostLevel: 6, level: 9, xp: 20, lifetime: 90000, seen: { tourist: true, kid: true, photographer: true, police: true, jogger: true, skeptic: true } } },
    async spiele(k) {
      const raum = async (nr, sek) => {
        await k.eval((n) => { Scaremore.S.currentRoom = n; Scaremore.refresh(); }, nr);
        await k.lauf(9, null, 4);
        const r = await k.eval(() => { const b = document.querySelector('#scene').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
        const h = r.w * 9 / 16;
        k.ausschnitt({ x: r.x, y: r.y + (r.h - h) * 0.55, width: r.w, height: h });
        await k.film(sek, () => k.eval(() => {
          const d = Scaremore.debug(), jetzt = performance.now();
          const da = d.visitors.some((v) => v.state === 'walk' && v.x > d.L.armorX - 6 && v.x < d.L.armorX + 8);
          if (da && jetzt - (window.__zuletzt || 0) > 1100) { window.__zuletzt = jetzt; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })); }
        }));
      };
      await k.oeffne('/games/castle-scaremore/index.html');
      await k.lauf(2, null, 40);
      await k.eval(() => document.querySelector('#splash').click());
      await k.lauf(1.5, null, 20);
      await raum(0, 6); await raum(1, 5); await raum(2, 5);
    }
  }
};
