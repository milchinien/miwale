// Trick-Kette und Style-Rang. Reine Logik ohne Grafik (tests/style.mjs).
import { TRICKS } from './tricks.js';
// Kommen von allein oder folgen aus den anderen Tricks, zählen deshalb nicht als eigenes Kettenglied
const FREE = ['first', 'combo4', 'combo6'];
export const CHAIN = { step: .1, max: 2, time: 8, grace: .8 };
// Kette: Jeder ANDERE Trick hängt ein Glied an, +10 % Schaden je Glied nach dem ersten. Wer nur Tricks wiederholt, die schon drin sind, fängt neu an.
export class Chain {
  constructor() { this.clear(); this.best = 0; this.bonus = 0; this.extra = 0; this.keep = false; }
  clear() { this.l = []; this.left = 0; this.shot = -1; this.lost = null; this.t = 0; this.grew = -9; }
  // Sweatband: extra Sekunden. Golden Skateboard (keep): ein Fehler kostet nur ein Glied.
  get time() { return CHAIN.time + this.extra; }
  get mult() { return Math.min(CHAIN.max + this.bonus * 10, 1 + (CHAIN.step + this.bonus) * Math.max(0, this.l.length - 1)); }
  drop(why) { if (this.l.length > 1) this.lost = { n: this.l.length, why, t: this.t }; if (this.keep && this.l.length > 1) { this.l.shift(); this.left = this.time; return true; } this.l = []; }
  // Encore: ein Glied extra
  more() { if (!this.l.length) return; this.l.push({ id: '*', seen: this.t }); this.grew = this.t; this.best = Math.max(this.best, this.l.length); }
  update(dt) { this.t += dt; if (this.l.length && (this.left -= dt) <= 0) this.drop('TOO SLOW'); }
  // ids: Tricks des Treffers. Alle Kugeln eines Schusses zählen zusammen einmal. Liefert den Faktor für diesen Treffer.
  hit(ids, shot) {
    if (shot === this.shot) return this.mult; this.shot = shot;
    const own = ids.filter(id => !FREE.includes(id)); if (!own.length) return this.mult;
    const fresh = own.filter(id => !this.l.some(q => q.id === id)).sort((a, b) => TRICKS[b].b - TRICKS[a].b)[0], old = this.l.filter(q => own.includes(q.id));
    // Dauerfeuer aus derselben Bewegung ist noch keine Wiederholung
    if (!fresh && !old.some(q => this.t - q.seen < CHAIN.grace)) { if (this.drop(TRICKS[old[old.length - 1].id].n + ' AGAIN')) { for (const q of old) q.seen = this.t; return this.mult; } this.l = [{ id: own.sort((a, b) => TRICKS[b].b - TRICKS[a].b)[0], seen: this.t }]; this.left = this.time; return this.mult; }
    for (const q of old) q.seen = this.t; if (fresh) { this.l.push({ id: fresh, seen: this.t }); this.left = this.time; this.grew = this.t; this.best = Math.max(this.best, this.l.length); } return this.mult;
  }
}
// gold: Belohnung nach dem Raum, least: Mindest-Seltenheit eines Shop-Angebots
export const RANKS = [
  { n: 'D', min: 0, gold: 0, col: ['#c9ced8', '#8b90a0'], fx: [] }, { n: 'C', min: .2, gold: 5, col: ['#c9ff8a', '#4fce3a'], fx: [] }, { n: 'B', min: .45, gold: 12, col: ['#a9ecff', '#2f9dff'], fx: ['shine'] },
  { n: 'A', min: .8, gold: 22, least: 2, col: ['#f3b8ff', '#b545ff'], fx: ['shine', 'sparkle'] }, { n: 'S', min: 1.25, gold: 40, least: 3, col: ['#fff6a8', '#ffb01f'], fx: ['rainbow', 'shine', 'sparkle'] },
];
// Durchschnitt je Kill. So zählt weder die Länge des Raums noch die Feuerrate, nur wie abwechslungsreich man trickst.
export class Style {
  constructor() { this.kills = 0; this.sum = 0; this.last = []; this.foes = new WeakMap(); }
  note(foe, ids) { let s = this.foes.get(foe); if (!s) this.foes.set(foe, s = new Set()); for (const id of ids) s.add(id); }
  // Ein Trick ist weniger wert, je öfter er in den letzten 6 Kills schon vorkam. Kills ohne eigenen Treffer (Bowling Ball) zählen nicht.
  kill(foe, mult = 1) {
    const ids = [...this.foes.get(foe) || []]; if (!ids.length) return 0; const v = ids.reduce((s, id) => s + TRICKS[id].b * Math.max(.1, 1 - .15 * this.last.filter(l => l.includes(id)).length), 0) * mult;
    this.last.push(ids); if (this.last.length > 6) this.last.shift(); this.foes.delete(foe); this.kills++; this.sum += v; return v;
  }
  get score() { return this.sum / Math.max(5, this.kills); }
  get rank() { let r = 0; while (r < RANKS.length - 1 && this.score >= RANKS[r + 1].min) r++; return r; }
  // Fortschritt zum nächsten Rang, 0 bis 1
  get next() { const r = this.rank; return r === RANKS.length - 1 ? 1 : (this.score - RANKS[r].min) / (RANKS[r + 1].min - RANKS[r].min); }
}
