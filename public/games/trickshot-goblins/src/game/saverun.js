// Gespeicherter Run: was beim Verlassen in den Browser geschrieben wird und wie es wieder zurückkommt. Reine Logik (tests/saverun.mjs).
// Ein angefangener Kampf beginnt beim Weiterspielen von vorn, mit dem Stand vom Betreten des Raums. Geschaffte Räume und der Händler bleiben, wie man sie verlassen hat.
import { DAYS, ROOMS, BOOSTS, BOOST_RARITY, LEAST, boostLabel } from './run.js'; import { ITEMS, itemInfo } from './items.js'; import { cleanTrial, flames, effects, REFILL } from './flames.js';
export const RUN_KEY = 'trickshot-goblins-run-v1', VERSION = 1;
const NUM = ['rooms', 'totems', 'bosses', 'chests', 'paid', 'bought', 'clays', 'shotsHit', 'heads', 'top', 'combo', 'bell', 'life', 'phoenix'], STATS = ['money', 'kills', 'hits', 'shots', 'time', 'trickLoads', 'nth'];
const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? v : d, list = v => Array.isArray(v) ? v : [], pick = (o, keys) => Object.fromEntries(keys.map(k => [k, num(o?.[k])]));
// on: { run, P, purse, chain, gun, ability, cleared, gifts: [Herkunft], shop: { offers, stars, rerolls } }
export function pack({ run, P, purse = 0, chain = 0, gun, ability, cleared = false, gifts = [], shop = null }) {
  const { seed, room, ranks, least, trial, earned, won, heart, second } = run;
  return { v: VERSION, seed, room: { ...room }, gun, ability, trial, run: { ...pick(run, NUM), ranks: [...ranks], least: [...least], earned: earned ?? null, won: !!won, heart: !!heart, second: second ?? null }, items: run.items.map(i => i.id), boosts: run.boosts.map(b => [b.id, b.rar]), hp: P.hp, stats: pick(P, STATS), purse, chain, cleared, gifts: [...gifts], shop };
}
// Mitten im Kampf gegangen: Der Raum beginnt neu, aber ein verbrauchtes zweites Leben bleibt weg, und ohne Heilung bleibt auch der Schaden. Verbrauchte Phoenix Eggs bleiben ebenso verbraucht.
export function leaveFight(q, { life, phoenix, mods, hp, hpMax }) { return { ...q, run: { ...q.run, life: Math.min(q.run.life, num(life)), phoenix: Math.max(num(q.run.phoenix), num(phoenix)) }, hp: mods.heal ? q.hp : Math.min(q.hp, Math.max(hp, hpMax * REFILL)) }; }
// Liest einen Spielstand. Was es nicht mehr gibt (z. B. ein entfernter Gegenstand), fällt weg. Unbrauchbares ergibt null.
export function unpack(q, known) {
  if (!q || q.v !== VERSION || !['string', 'number'].includes(typeof q.seed) || !known.gun.includes(q.gun) || !known.ability.includes(q.ability)) return null;
  const { kind, type, week, day } = q.room || {}; if (!['fight', 'shop', 'boss'].includes(kind) || !Object.hasOwn(ROOMS, type) || !Number.isInteger(week) || week < 0 || !Number.isInteger(day) || day < 1 || day > DAYS || !(q.hp > 0)) return null;
  const has = id => Object.hasOwn(ITEMS, id), shop = kind === 'shop' && q.shop ? { offers: list(q.shop.offers).map(id => has(id) ? id : null), stars: list(q.shop.stars).map(Boolean), rerolls: num(q.shop.rerolls) } : null;
  return { ...q, trial: cleanTrial(q.trial), run: { ...pick(q.run, NUM), ranks: list(q.run?.ranks).filter(Number.isInteger), least: list(q.run?.least).filter(Number.isInteger), earned: Number.isInteger(q.run?.earned) ? q.run.earned : null, won: !!q.run?.won, heart: !!q.run?.heart, second: known.ability.includes(q.run?.second) && q.run.second !== q.ability ? q.run.second : null }, items: list(q.items).filter(has), boosts: list(q.boosts).filter(b => Array.isArray(b) && Object.hasOwn(BOOSTS, b[0]) && BOOST_RARITY[b[1]]), stats: pick(q.stats, STATS), purse: num(q.purse), chain: num(q.chain), cleared: kind !== 'shop' && !!q.cleared, gifts: list(q.gifts).filter(k => Object.hasOwn(LEAST, k)), shop };
}
// Der Run, wie ihn das Spiel führt. Preise, Werte und Texte kommen immer frisch aus den Regeln.
export const revive = q => ({ ...q.run, seed: q.seed, room: { ...q.room }, items: q.items.map(itemInfo), boosts: q.boosts.map(([id, rar]) => { const v = BOOSTS[id].v[rar]; return { id, rar, v, col: BOOST_RARITY[rar].col, label: boostLabel(id, v) }; }), trial: q.trial, flames: flames(q.trial), mods: effects(q.trial) });
export const place = q => `week ${q.room.week + 1}, day ${q.room.day}`;
