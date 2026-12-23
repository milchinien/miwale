// Regeln eines Runs, ohne Darstellung: Woche, Räume, Ziele, Gegnerwellen, Boss, Kisten und Seltenheit.
import { Rng } from '../core/rng.js'; import { GENERATORS } from '../maps/generators.js'; import { generate } from '../maps/rules.js'; import { BIOMES } from '../maps/biomes.js'; import { placeStunts } from '../maps/stunts.js';
import { wampeFor } from '../fps/goblins.js';
// Eine Woche: Tag 1-5 Kampf, Tag 6 Shop, Tag 7 Boss. Danach die nächste Woche in einer neuen Welt.
export const DAYS = 7, FIGHT_DAYS = 5, SHOP_DAY = 6, BOSS_DAY = 7, BOOST_TOTEMS = 1, BOOST_CHOICES = 3, TARGETS = 3, SIZE = 12;
// Jede vierte Woche endet mit dem Goblinkönig. Danach darf man heimgehen oder weiterspielen.
export const KING_WEEK = 4, isKing = week => week % KING_WEEK === KING_WEEK - 1;
export const ROOMS = {
  hunt: { name: 'HUNT', col: '#ff5a4a', task: g => `Kill ${g.kills} goblins` },
  survive: { name: 'SURVIVE', col: '#ffb02e', task: g => `Survive ${g.secs} seconds` },
  destroy: { name: 'DESTROY', col: '#c56bff', task: g => `Destroy ${g.targets} crystals` },
  hold: { name: 'HOLD', col: '#4db8ff', task: g => `Stay in the zone for ${g.secs} seconds` },
  shop: { name: 'SHOP', col: '#ffd23c', task: () => 'Spend your gold' },
  boss: { name: 'BOSS', col: '#ff2a4a', task: () => 'Defeat the boss' },
  king: { name: 'THE GOBLIN KING', col: '#ffd23c', task: () => 'Take his crown' },
  home: { name: 'GO HOME', col: '#ffd23c', task: () => 'End the run as the winner' },
  week: { name: 'NEXT WORLD', col: '#4dffb0', task: () => 'A new week begins' },
  saved: { name: 'CONTINUE', col: '#ffb02e', task: () => 'Back into your saved run' },
  start: { name: 'START RUN', col: '#4dffb0', task: () => 'Week 1, day 1' },
};
export const TYPES = ['hunt', 'survive', 'destroy', 'hold'];
// Zähigkeit je Woche. Allein die Boost-Totems machen den Spieler jede Woche rund 1,5-mal so stark, darum wächst sie genauso (tests/run.mjs prüft das).
// 1.8 statt früher 1.55, weil Gegenstände die Waffe jetzt deutlich stärker machen (gemessen in tests/items.mjs)
export const grow = week => 1.8 ** week;
export const goalFor = (type, week, day) => type === 'hunt' ? { kills: 12 + 2 * day + 4 * week } : type === 'survive' ? { secs: 40 + 5 * day } : type === 'destroy' ? { targets: TARGETS, hp: Math.round(550 * grow(week) * (1 + .11 * (day - 1))) } : type === 'hold' ? { secs: 25 + 3 * day } : {};
// Woche 1 ist immer der Wald, danach eine zufällige andere Welt als zuvor
export function biomeFor(seed, week) { let b = 'wald'; for (let w = 1; w <= week; w++) b = new Rng(`${seed}|welt${w}`).pick(Object.keys(BIOMES).filter(k => k !== b)); return b; }
// Jeder Kampfraum hat seine eigene Bauart, die Welt (Farben, Deko, Gegner) bleibt die ganze Woche gleich
export const genFor = (seed, week, day, type) => ({ ...new Rng(`${seed}|raum${week}-${day}-${type}`).pick(GENERATORS), biome: biomeFor(seed, week) });
// Die Portale nach einem Raum: an Tag 1-4 zwei verschiedene Ziele, dann Shop, Boss und die nächste Welt
export function doors(seed, week, day) {
  if (day < FIGHT_DAYS) return new Rng(`${seed}|tor${week}-${day}`).shuffle([...TYPES]).slice(0, 2).map(type => ({ kind: 'fight', type, week, day: day + 1 }));
  if (day === FIGHT_DAYS) return [{ kind: 'shop', type: 'shop', week, day: SHOP_DAY }];
  if (day === SHOP_DAY) return [{ kind: 'boss', type: isKing(week) ? 'king' : 'boss', week, day: BOSS_DAY }];
  const on = { kind: 'fight', type: new Rng(`${seed}|start${week + 1}`).pick(TYPES), next: true, week: week + 1, day: 1 };
  return isKing(week) ? [on, { kind: 'home', type: 'home', week, day }] : [on];
}
// Kampfraum: ein Wächter-Totem (totems[0]), dazu drei weit verteilte Stellen für Kristalle und Zone
export function makeWorld(gen, seed, size = SIZE) {
  const map = generate(gen, seed, {}, { n: size, chests: .8, totems: 3, boosts: BOOST_TOTEMS }), pool = map.totems.filter(t => map.dist[t.i] >= 0), far = [map.center(map.spawn)], out = [];
  while (out.length < TARGETS + 1 && pool.length) { const d = t => Math.min(...far.map(q => Math.hypot(q.x - t.x, q.z - t.z))); pool.sort((a, b) => d(b) - d(a)); const t = pool.shift(); far.push(t); out.push(t); }
  // Das Totem steht an der dem Start nächsten Stelle, die Kristalle weiter weg
  out.sort((a, b) => map.dist[a.i] - map.dist[b.i]); map.spots = out.slice(1); map.totems = out.slice(0, 1).map(t => ({ ...t, type: { id: 'chaos', name: 'Totem', color: '#d05cff' } }));
  placeStunts(map, seed, gen.biome); return map;
}
// Wellen: nie mehr als WAVE_CAP gleichzeitig, schwerer wird es vor allem durch zähere Gegner
export const WAVE_CAP = 7;
export const waveSize = (week, day, n) => Math.min(9, 3 + week + Math.floor(day / 2) + Math.min(2, n));
// Wie viele Wellen bisher kommen dürfen. Destroy: eine zu Beginn und eine je zerstörtem Kristall. Hold: eine zu Beginn und eine je HOLD_STEP Sekunden in der Zone.
// Ohne Fortschritt kommt niemand nach, sonst könnte man dort endlos Gold sammeln.
export const HOLD_STEP = 7;
export const waveLimit = (type, broken, held) => type === 'destroy' ? Math.min(TARGETS, 1 + broken) : type === 'hold' ? 1 + Math.floor(held / HOLD_STEP) : Infinity;
export const guardSize = (week, day) => 4 + week + (day > 3);
// Grundwerte für Normal. Schwierigkeit und Prüfungen vom Flammenschrein kommen als Faktor dazu (flames.js).
export const foeHp = (week, day = 1) => 105 * grow(week) * (1 + .11 * (day - 1));
export const bossHp = week => 34000 * grow(week);
export const foeDmg = week => 1.3 + .29 * week;
// Mischung aus Shuffle Goblins, Gegnern des Bioms und wenigen Big Bellies. level: wie weit der Run ist
export function pickFoe(level, wave, bio, biomeSkin, enemies, rnd = Math.random) {
  const fat = enemies.filter(e => e.skin.fat).length;
  if (fat < (level < 2 ? 1 : 2) && (level > 0 || wave > 1) && rnd() < .16 + .03 * Math.min(4, level)) return wampeFor(bio);
  return rnd() < .45 ? biomeSkin : 'schlurf';
}

// ---------- Boost-Totems ----------
// Mit E öffnen, eine von drei Karten wählen, gratis und ohne Kampf. Der Bonus gilt bis zum Ende des Runs, gleiche Boni addieren sich.
export const BOOST_RARITY = [
  { name: 'Common', col: '#5fe05a', p: .46 }, { name: 'Rare', col: '#3d9bff', p: .28 }, { name: 'Epic', col: '#a64dff', p: .16 }, { name: 'Legendary', col: '#ffc021', p: .075 }, { name: 'Mythic', col: '#ff2b3d', p: .025 },
];
// v: Wert je Seltenheit. unit: Anzeige hinter der Zahl. max: höchste Summe im Run.
export const BOOSTS = {
  damage: { name: 'Damage', unit: '%', v: [10, 15, 22, 32, 50] },
  rate: { name: 'Fire rate', unit: '%', v: [6, 10, 15, 22, 35] },
  head: { name: 'Headshot damage', unit: '%', v: [12, 18, 27, 40, 65] },
  critP: { name: 'Crit chance', unit: '%', v: [4, 6, 9, 13, 20], max: 75 },
  critX: { name: 'Crit damage', unit: '%', v: [12, 18, 27, 40, 65] },
  reload: { name: 'Reload speed', unit: '%', v: [10, 15, 22, 32, 50] },
  trick: { name: 'Trick bonuses', unit: '%', v: [10, 15, 22, 32, 50] },
  gold: { name: 'Gold', unit: '%', v: [15, 25, 35, 50, 80] },
  health: { name: 'Max health', unit: '', v: [10, 18, 28, 40, 65] },
  // Ab 11 m/s gäbe es den Bonus Full Speed schon beim normalen Laufen, daher die Grenze
  speed: { name: 'Move speed', unit: '%', v: [4, 6, 9, 13, 20], max: 40 },
};
// Spätere Welten geben etwas öfter seltene Totems
export const boostOdds = world => { const w = BOOST_RARITY.map((r, k) => r.p * (1 + .12 * world * k)), s = w.reduce((a, b) => a + b, 0); return w.map(x => x / s); };
export const boostLabel = (id, v) => `+${v}${BOOSTS[id].unit} ${BOOSTS[id].name}`;
export const boostSum = (list, id) => list.reduce((s, b) => s + (b.id === id ? b.v : 0), 0);
// Die Totems einer Welt: nur Seltenheit und Aussehen. Die Seltenheit gilt für alle Karten zur Auswahl.
export function rollBoosts(seed, world, n = BOOST_TOTEMS) {
  const rng = new Rng(`${seed}-${world}|boost`), odds = boostOdds(world), out = [];
  for (let i = 0; i < n; i++) { let r = rng.next(), rar = 0; while (rar < odds.length - 1 && (r -= odds[rar]) > 0) rar++; out.push({ rar, col: BOOST_RARITY[rar].col, model: rng.pick(['moai', 'lantern', 'keeper']), seed: `${seed}-${world}-${i}|choice` }); }
  return out;
}
// Karten eines Totems, erst beim Öffnen gewürfelt, damit die Obergrenzen zu den Boni des Runs passen. Keine Karte doppelt.
export function boostChoices(totem, owned = []) {
  const { rar, col } = totem, ids = Object.keys(BOOSTS).filter(id => boostSum(owned, id) + BOOSTS[id].v[rar] <= (BOOSTS[id].max ?? Infinity));
  return new Rng(totem.seed).shuffle(ids).slice(0, BOOST_CHOICES).map(id => { const v = BOOSTS[id].v[rar]; return { id, rar, v, col, label: boostLabel(id, v) }; });
}

// ---------- Kisten ----------
// Preis steigt mit jeder bezahlten Kiste des Runs. Goldene Kisten und Belohnungen sind gratis.
export const chestPrice = paid => Math.round(20 * 1.16 ** paid);
// Eine Skala für alles: Totems, Gegenstände, Kisten und Händler haben dieselben Namen und Farben
export const RARITY = [
  ...[.5, .27, .14, .07, .02].map((p, k) => ({ name: BOOST_RARITY[k].name, col: BOOST_RARITY[k].col, p })),
];
// Mindeststufe je Herkunft: gekauft, goldene Kiste auf Türmen, Totem, Boss
export const LEAST = { chest: 0, gold: 1, totem: 1, boss: 2 };
export function rollRarity(least = 0, rnd = Math.random) {
  const pool = RARITY.slice(least); let r = rnd() * pool.reduce((s, q) => s + q.p, 0), k = 0; while (k < pool.length - 1 && (r -= pool[k].p) > 0) k++; return least + k;
}
