// Seltene Ansager-Sprüche (assets/voice, geschnitten mit tools/voice.py). Reine Regeln: wann ein Spruch kommen darf.
// Anzahl der Varianten je Moment
export const VOICES = { full: 2, seven: 1, dive: 2, insanity: 2, stylish: 2, noscope: 1, pierce: 2, pinball: 1, dance: 1, frenzy: 1, brink: 2, boss: 2, loot: 2, challenge: 1, bell: 1, death: 2 };
export const PAUSE = 20;
// Diese kommen immer und unterbrechen einen laufenden Spruch
const ALWAYS = new Set(['boss', 'death', 'challenge']), CHANCE = { full: .5, seven: .5, dive: .5, insanity: .5, loot: .5, bell: .5 };
// Von den Trick-Boni eines Treffers zählt nur der erste in dieser Reihenfolge
const ORDER = [['seven', 'seven'], ['full', 'full'], ['combo6', 'insanity'], ['dive', 'dive'], ['noscope', 'noscope'], ['pierce', 'pierce'], ['pinball', 'pinball'], ['dance', 'dance'], ['combo4', 'stylish'], ['frenzy', 'frenzy']];
export const forTricks = (ids, kill) => kill && ids.includes('brink') ? 'brink' : ORDER.find(o => ids.includes(o[0]))?.[1];
export class Announcer {
  constructor(rnd = Math.random) { this.rnd = rnd; this.next = 0; this.last = {}; }
  // Liefert { name, i, cut } oder null. now in Sekunden, sure: ohne Würfeln
  pick(name, now, sure = false) {
    const n = VOICES[name], cut = ALWAYS.has(name); if (!n || (!cut && (now < this.next || (!sure && this.rnd() >= (CHANCE[name] ?? .2))))) return null;
    let i = Math.floor(this.rnd() * n); if (n > 1 && i === this.last[name]) i = (i + 1) % n; this.last[name] = i; this.next = now + PAUSE; return { name, i, cut };
  }
}
