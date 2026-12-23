// Wie krass war der Schuss? Bewertet alle Treffer EINES Schusses zusammen, liefert den Ausruf dazu und entscheidet, ob von allein ein Replay läuft.
// Reine Logik ohne Grafik (tests/replay.mjs).
import { TRICKS } from './tricks.js';
// Folgen aus anderen Tricks oder kommen von allein, zählen deshalb nicht als Können
const FREE = ['first', 'combo4', 'combo6'];
// min: ab dieser Wertung. words: Ausrufe, wechseln sich ab
export const LEVELS = [
  { min: 0, words: [] },
  { min: .8, r: 1, words: ['NICE', 'CLEAN', 'SMOOTH', 'SHARP'] },
  { min: 1.5, r: 2, words: ['WHAT A SHOT', 'FILTHY', 'SHOW-OFF', 'TOO EASY'] },
  { min: 2.3, r: 3, words: ['HOW?!', 'NO WAY', 'WHAT?!', 'UNREAL'] },
  { min: 3.4, r: 4, words: ['HOW DID YOU DO THAT?!', 'THAT WAS IMPOSSIBLE', 'ARE YOU KIDDING ME?!', 'PHYSICS LEFT THE CHAT'] },
];
// hits: [{ foe, ids (Tricks), kill, head, crit, dist }], alle aus demselben Schuss
export function rate(hits) {
  if (!hits.length) return { score: 0, level: 0, ids: [], kills: 0, foes: 0, dist: 0 };
  const ids = [...new Set(hits.flatMap(h => h.ids))].filter(id => !FREE.includes(id) && TRICKS[id]).sort((a, b) => TRICKS[b].b - TRICKS[a].b), kills = new Set(hits.filter(h => h.kill).map(h => h.foe)).size, foes = new Set(hits.map(h => h.foe)).size, dist = Math.max(...hits.map(h => h.dist));
  let s = ids.reduce((a, id) => a + TRICKS[id].b, 0) + (ids.length > 3 ? .3 : 0) + (ids.length > 5 ? .5 : 0) + (hits.some(h => h.head) ? .25 : 0) + (hits.some(h => h.crit === 2) ? .2 : 0) + Math.max(0, Math.min(.5, (dist - 22) / 40)) + (foes - 1) * .4 + Math.max(0, kills - 1) * .4;
  // Ein Treffer ohne Kill ist nur halb so spektakulär
  if (!kills) s *= .5; let level = 0; while (level < LEVELS.length - 1 && s >= LEVELS[level + 1].min) level++;
  return { score: s, level, ids, kills, foes, dist };
}
export const word = (level, n) => { const w = LEVELS[level].words; return w.length ? w[n % w.length] : ''; };
// Die besten Tricks als Name des Schusses, z. B. "WALL KICK + ONE EIGHTY"
export const title = (ids, max = 3) => ids.slice(0, max).map(id => TRICKS[id].n).join(' + ');
// Automatisches Replay. need: Mindestwertung, gap: Pause danach in Sekunden, damit es besonders bleibt
export const AUTO = { off: null, rare: { need: 3, gap: 60 }, normal: { need: 1.9, gap: 20 }, often: { need: 1.3, gap: 8 } };
// final: letzter Gegner des Raums. Der Kampf ist dann vorbei, deshalb reicht ein guter Schuss.
export function wants(mode, r, since, final = false) { const a = AUTO[mode]; return !!a && r.kills > 0 && (final ? r.score >= a.need * .5 && since > 4 : r.score >= a.need && since >= a.gap); }
