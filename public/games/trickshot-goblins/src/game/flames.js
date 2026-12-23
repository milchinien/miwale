// Flammenschrein: Schwierigkeit und Prüfungen eines Runs, ihre Flammen und die Ränge, die man damit verdient. Reine Logik (tests/flames.mjs).
// Schwierigkeit gibt 1 bis 4 Flammen, jede Prüfung kommt dazu oder zieht ab. Alles Schwere zusammen ergibt genau MAX.
export const MAX = 14;
// Faktoren auf die Grundwerte in run.js. pace: wie oft Gegner und Bosse angreifen, die Ansagen davor bleiben gleich lang. wait, heal: Sekunden ohne Treffer bis zur Heilung, Leben je Sekunde.
export const LEVELS = {
  easy: { name: 'Easy', f: 1, desc: 'Softer hits, quicker healing', hp: .85, boss: .85, dmg: .8, pace: 1, wait: 3.5, heal: 8 },
  normal: { name: 'Normal', f: 2, desc: 'The way it is meant to be', hp: 1, boss: 1, dmg: 1, pace: 1.15, wait: 4.5, heal: 6 },
  hard: { name: 'Hard', f: 3, desc: 'Tougher goblins that attack more often', hp: 1.3, boss: 1.2, dmg: 1.25, pace: 1.3, wait: 5, heal: 5 },
  nightmare: { name: 'Nightmare', f: 4, desc: 'Every mistake hurts', hp: 1.6, boss: 1.3, dmg: 1.5, pace: 1.5, wait: 6, heal: 4 },
};
// f: Flammen je nach Stärke. not: Gegenstück, beides zusammen geht nicht. set: Wirkung auf die Werte aus effects()
export const TRIALS = {
  twins: { name: 'Double bosses', f: 3, desc: 'Two bosses at the same time', set: m => { m.bosses = 2; } },
  brutes: { name: 'Tough goblins', f: 2, desc: 'Goblins have double health', set: m => { m.hp *= 2; } },
  wounds: { name: 'No healing', f: 2, not: 'mender', desc: 'Health never comes back by itself, only 35% with each new room', set: m => { m.heal = 0; } },
  titans: { name: 'Tough bosses', f: 1, desc: 'Bosses have double health', set: m => { m.boss *= 2; } },
  glass: { name: 'Half health', f: 1, not: 'heart', desc: 'You only have half your health', set: m => { m.hpX = .5; } },
  greed: { name: 'Double prices', f: 1, not: 'riches', desc: 'Chests and the trader cost twice as much', set: m => { m.price = 2; } },
  life: { name: 'Second life', f: -2, desc: 'Get back up once per run', set: m => { m.life = 1; } },
  heart: { name: 'More health', f: -1, not: 'glass', desc: '50 extra health', set: m => { m.hpAdd = 50; } },
  mender: { name: 'Fast healing', f: -1, not: 'wounds', desc: 'Health comes back sooner and twice as fast', set: m => { m.wait *= .5; m.heal *= 2; } },
  riches: { name: 'More gold', f: -1, not: 'greed', desc: '50% more gold', set: m => { m.gold = 1.5; } },
};
export const REFILL = .35;
export const cleanTrial = t => { const level = LEVELS[t?.level] ? t.level : 'normal', mods = []; for (const id of Array.isArray(t?.mods) ? t.mods : []) if (Object.hasOwn(TRIALS, id) && !mods.includes(id) && !mods.includes(TRIALS[id].not)) mods.push(id); return { level, mods }; };
// Prüfung an- oder abwählen. Das Gegenstück geht dabei aus.
export const toggle = (t, id) => ({ level: t.level, mods: t.mods.includes(id) ? t.mods.filter(k => k !== id) : [...t.mods.filter(k => k !== TRIALS[id].not), id] });
export const flames = t => Math.max(0, Math.min(MAX, t.mods.reduce((s, id) => s + TRIALS[id].f, LEVELS[t.level].f)));
export function effects(t) { const { hp, boss, dmg, pace, wait, heal } = LEVELS[t.level], m = { hp, boss, dmg, pace, wait, heal, bosses: 1, hpX: 1, hpAdd: 0, price: 1, gold: 1, life: 0 }; for (const id of t.mods) TRIALS[id].set(m); return m; }

// ---------- Ränge ----------
// min: ab so vielen Flammen. pts: Punkte für den Spielerrang. share: Anteil aller möglichen Punkte, ab dem der Spieler selbst diesen Rang hat
export const RANKS = [
  { name: 'No rank', min: 0, pts: 0, share: 0, col: '#8b90a0', hi: '#c9ced8' }, { name: 'Bronze', min: 1, pts: 1, share: .005, col: '#d9813c', hi: '#ffc48a' }, { name: 'Silver', min: 3, pts: 2, share: .04, col: '#a9b9cc', hi: '#ffffff' }, { name: 'Gold', min: 5, pts: 4, share: .12, col: '#ffc021', hi: '#fff2a0' },
  { name: 'Platinum', min: 8, pts: 8, share: .27, col: '#2fd6b4', hi: '#c8fff0' }, { name: 'Diamond', min: 11, pts: 14, share: .5, col: '#4aa8ff', hi: '#d4f0ff' }, { name: 'Master', min: 14, pts: 20, share: 1, col: '#ff3a6e', hi: '#ffc0e0' },
];
export const rankFor = n => { let r = 0; while (r < RANKS.length - 1 && n >= RANKS[r + 1].min) r++; return r; };
// Gespeicherte Ränge: { gun: { id: 1 bis 6 }, ability: { ... } }. known: { gun: [ids], ability: [ids] }
export const cleanRanks = (l, known) => Object.fromEntries(Object.entries(known).map(([kind, ids]) => [kind, Object.fromEntries(ids.filter(id => Number.isInteger(l?.[kind]?.[id]) && l[kind][id] > 0 && l[kind][id] < RANKS.length).map(id => [id, l[kind][id]]))]));
// Sieg über den Endboss: Waffe und Ability behalten immer ihren besten Rang. Liefert, was sich verbessert hat.
export function award(ranks, used, r) { const up = []; for (const [kind, id] of Object.entries(used)) if (r > (ranks[kind][id] || 0)) { ranks[kind][id] = r; up.push(kind); } return up; }
// Spielerrang aus allen Waffen und Abilities. slots: wie viele es gibt. Master heißt: alles auf Master.
export function playerRank(ranks, slots) {
  const pts = Object.values(ranks).flatMap(o => Object.values(o)).reduce((s, r) => s + RANKS[r].pts, 0), full = slots * RANKS.at(-1).pts, need = r => Math.ceil(RANKS[r].share * full); let r = 0; while (r < RANKS.length - 1 && pts >= need(r + 1)) r++;
  const from = need(r), to = r < RANKS.length - 1 ? need(r + 1) : full; return { r, pts, from, to, part: r === RANKS.length - 1 ? 1 : (pts - from) / (to - from) };
}
export const count = n => `${n} ${n === 1 ? 'flame' : 'flames'}`;
