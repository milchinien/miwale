// Trickbuch: was der Spieler über alle Runs geschafft hat, die Herausforderungen und was sie freischalten. Reine Logik (tests/book.mjs).
import { TRICKS } from '../fps/tricks.js'; import { BOSSES } from './bosses.js'; import { FOES } from '../fps/foes.js';
const empty = () => ({ tricks: {}, foes: {}, bosses: {}, n: {}, done: [] });
// Kommen von allein und sagen nichts über das Können
const FREE = ['first', 'combo4', 'combo6'], t = id => l => l.tricks[id] || 0, n = id => l => l.n[id] || 0;
export const found = l => Object.keys(TRICKS).filter(id => !FREE.includes(id) && l.tricks[id]).length, beaten = l => Object.keys(BOSSES).filter(id => l.bosses[id]).length;
// gives: [Art, id, Name]. Waffen, Abilities und Gegenstände sind bis dahin gesperrt, 'camp' stellt etwas ins Lager, 'perk' gilt für jeden neuen Run.
export const TASKS = [
  { id: 'heads', group: 'Weapons', text: 'Kill 25 goblins with a headshot', need: 25, at: n('heads'), gives: ['gun', 'Eagle', 'Desert Eagle'] },
  { id: 'close', group: 'Weapons', text: 'Kill 12 goblins at point blank', need: 12, at: t('close'), gives: ['gun', 'Double', 'Double Barrel'] },
  { id: 'last', group: 'Weapons', text: 'Kill 8 goblins with the last bullet', need: 8, at: t('last'), gives: ['gun', 'Garand', 'M1 Garand'] },
  { id: 'quick', group: 'Weapons', text: 'Kill 10 goblins right after aiming', need: 10, at: t('quick'), gives: ['gun', 'AWM', 'AWM'] },
  { id: 'boss2', group: 'Weapons', text: 'Defeat 2 bosses', need: 2, at: n('bosses'), gives: ['gun', 'M249', 'M249'] },
  { id: 'chain', group: 'Abilities', text: 'Build a trick chain of 5', need: 5, at: n('chain'), gives: ['ability', 'focus', 'Bullet Time'] },
  { id: 'clay', group: 'Abilities', text: 'Kill 12 goblins while they are in the air', need: 12, at: t('clay'), gives: ['ability', 'uppercut', 'Uppercut'] },
  { id: 'bounce', group: 'Items', text: 'Kill 8 goblins after a mushroom bounce', need: 8, at: t('bounce'), gives: ['item', 'soles', 'Bouncy Soles'] },
  { id: 'grind', group: 'Items', text: 'Kill 6 goblins from a grind rail', need: 6, at: t('grind'), gives: ['item', 'wax', 'Board Wax'] },
  { id: 'back', group: 'Items', text: 'Kill 8 shield goblins from behind', need: 8, at: t('back'), gives: ['item', 'cloak', "Thief's Cloak"] },
  { id: 'disc', group: 'Items', text: 'Shoot 15 flying discs', need: 15, at: n('clays'), gives: ['item', 'disc', 'Lucky Disc'] },
  { id: 'bank', group: 'Items', text: 'Kill 8 goblins with a bank shot', need: 8, at: t('bank'), gives: ['item', 'mirror', 'Pocket Mirror'] },
  { id: 'parry', group: 'Items', text: 'Shoot 12 projectiles out of the air', need: 12, at: n('shotdown'), gives: ['item', 'racket', 'Old Racket'] },
  { id: 'gong', group: 'Items', text: 'Kill 6 goblins thrown up by a bell', need: 6, at: t('gong'), gives: ['item', 'bell', 'Dinner Bell'] },
  { id: 'king', group: 'Items', text: 'Defeat the Goblin King in week 4', need: 1, at: n('wins'), gives: ['item', 'crown', 'Goblin Crown'] },
  { id: 'rooms3', group: 'Camp', text: 'Clear 3 rooms', need: 3, at: n('rooms'), gives: ['camp', 'shroom', 'Bounce mushrooms in the camp'] },
  { id: 'rooms10', group: 'Camp', text: 'Clear 10 rooms', need: 10, at: n('rooms'), gives: ['camp', 'rail', 'Grind rail in the camp'] },
  { id: 'disc5', group: 'Camp', text: 'Shoot 5 flying discs', need: 5, at: n('clays'), gives: ['camp', 'skeet', 'Clay launcher in the camp'] },
  { id: 'rankS', group: 'Camp', text: 'Finish 3 rooms with style rank S', need: 3, at: n('ranks'), gives: ['camp', 'statue', 'Golden goblin in the camp'] },
  { id: 'found15', group: 'Head start', text: 'Use 15 different tricks for a kill', need: 15, at: found, gives: ['perk', 'purse', 'Start every run with 25 gold'] },
  { id: 'found28', group: 'Head start', text: 'Use 28 different tricks for a kill', need: 28, at: found, gives: ['perk', 'gift', 'Start every run with a common item'] },
  { id: 'hall', group: 'Head start', text: 'Defeat every boss once', need: Object.keys(BOSSES).length, at: beaten, gives: ['perk', 'heart', 'Start every run with 125 health'] },
];
export const GROUPS = [...new Set(TASKS.map(q => q.group))];
export class Book {
  // l: gespeicherter Stand. all: () => true hebt alle Sperren auf (Einstellung)
  constructor(l, all = () => false) { this.l = Object.assign(empty(), l); for (const k of ['tricks', 'foes', 'bosses', 'n']) this.l[k] = { ...this.l[k] }; this.l.done = this.l.done.filter(id => TASKS.some(q => q.id === id)); this.all = all; this.news = []; this.check(true); }
  has(kind, id) { const q = TASKS.find(q => q.gives[0] === kind && q.gives[1] === id); return !q || (this.all() && kind !== 'camp') || this.l.done.includes(q.id); }
  task(kind, id) { return TASKS.find(q => q.gives[0] === kind && q.gives[1] === id); }
  locked(kind) { return TASKS.filter(q => q.gives[0] === kind && !this.has(kind, q.gives[1])).map(q => q.gives[1]); }
  progress(q) { return Math.min(q.need, q.at(this.l)); }
  add(id, k = 1) { this.l.n[id] = (this.l.n[id] || 0) + k; this.check(); }
  max(id, v) { if (v > (this.l.n[id] || 0)) { this.l.n[id] = v; this.check(); } }
  // Ein Kill: Tricks des letzten Treffers und Art des Gegners
  kill(foe, tricks, head) { for (const id of tricks) this.l.tricks[id] = (this.l.tricks[id] || 0) + 1; if (FOES[foe]) this.l.foes[foe] = (this.l.foes[foe] || 0) + 1; this.l.n.kills = (this.l.n.kills || 0) + 1; if (head) this.l.n.heads = (this.l.n.heads || 0) + 1; this.check(); }
  boss(look) { this.l.bosses[look] = (this.l.bosses[look] || 0) + 1; if (look === 'king') this.l.n.wins = (this.l.n.wins || 0) + 1; this.add('bosses'); }
  // Neu Geschafftes landet in news, das Spiel zeigt es an und speichert
  check(quiet) { for (const q of TASKS) if (!this.l.done.includes(q.id) && q.at(this.l) >= q.need) { this.l.done.push(q.id); if (!quiet) this.news.push(q); } }
  // Wer schon mit etwas gespielt hat, das jetzt gesperrt wäre, behält es
  keep(kind, id) { const q = this.task(kind, id); if (q && !this.l.done.includes(q.id)) this.l.done.push(q.id); }
  tricks() { return Object.entries(TRICKS).filter(([id]) => !FREE.includes(id)).map(([id, q]) => ({ id, ...q, used: this.l.tricks[id] || 0 })); }
  foes() { return Object.entries(FOES).filter(([, q]) => q.hint).map(([id, q]) => ({ id, name: q.name, hint: q.hint, used: this.l.foes[id] || 0 })); }
  bosses() { return Object.entries(BOSSES).map(([id, q]) => ({ id, name: q.name, tip: q.tip, used: this.l.bosses[id] || 0 })); }
}
