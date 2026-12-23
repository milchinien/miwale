// Die Abilities: Man wählt im Lager genau eine. Eine Ladung, danach läuft die Abklingzeit. Taste Q.
// Gegenstände geben mehr Ladungen oder eine zweite Ability (Stolen Spellbook, Taste X).
// Ladungen: n bereit von max. Solange welche fehlen, läuft cd, danach kommt die nächste zurück.
export class Charge {
  constructor() { this.max = this.n = this.full = 1; this.cd = 0; }
  size(max) { if (max === this.max) return; this.n = Math.max(0, Math.min(max, this.n + max - this.max)); this.max = max; if (this.n >= max) this.cd = 0; }
  reset() { this.n = this.max; this.cd = 0; }
  use(cool) { if (this.n < 1) return false; this.n--; this.full = cool; if (this.cd <= 0) this.cd = cool; return true; }
  // Zeit vergeht, auch als Belohnung für Kills und Tricks
  step(dt) { if (this.n >= this.max) { this.cd = 0; return; } this.cd -= dt; while (this.cd <= 0 && this.n < this.max) { this.n++; this.cd = this.n < this.max ? this.cd + this.full : 0; } }
  // Deja Vu: die eben benutzte Ladung ist sofort wieder da
  back() { this.n = Math.min(this.max, this.n + 1); if (this.n >= this.max) this.cd = 0; }
}
export const ABILITIES = {
  hook: { name: 'Grappling Hook', short: 'HOOK', col: '#4dd8ff', cool: 6, desc: 'Pull yourself to walls and ledges' },
  leap: { name: 'Sky Leap', short: 'LEAP', col: '#ffd23c', cool: 8, desc: 'Launch yourself high into the air' },
  uppercut: { name: 'Uppercut', short: 'UPPERCUT', col: '#ff7a5a', cool: 9, desc: 'Throw goblins in front of you into the air' },
  focus: { name: 'Bullet Time', short: 'BULLET TIME', col: '#b98cff', cool: 13, desc: 'Slow everything down, but not yourself' },
};
export const HOOK_RANGE = 40, UPPERCUT = { range: 10, wide: .45, up: 13 }, FOCUS = 2.8;
// Im Lager lädt die Ability schnell nach, damit man sie ausprobieren kann
export const LOBBY_COOL = 1.5;
