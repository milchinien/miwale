// Feuer, Frost und Gift auf Gegnern. Reine Logik ohne Grafik (tests/items.mjs). Der Zustand hängt am Gegner selbst: e.aff
// Feuer: Anteil des Treffers über time Sekunden. Frost: je Stapel langsamer, beim letzten Stapel eingefroren, danach rest Sekunden immun. Gift: Stapel mit Schaden je Sekunde.
export const FIRE = { k: .5, time: 3 }, FROST = { slow: .15, stacks: 4, hold: 1.5, time: 4, rest: 3, boss: .5, daze: .12 }, POISON = { k: .06, max: 5, time: 5 }, TICK = .5;
const of = e => e.aff ||= { fire: 0, burn: 0, cold: 0, coldT: 0, ice: 0, rest: 0, venom: 0, venomT: 0, dose: 0, tick: TICK };
export const ill = e => !!e.aff && (e.aff.fire > 0 || e.aff.cold > 0 || e.aff.ice > 0 || e.aff.venom > 0), frozen = e => e.aff?.ice > 0;
// dmg: Schaden des Treffers, der das Feuer legt. Ein neuer Treffer frischt auf, das stärkere Feuer gewinnt.
export function ignite(e, dmg) { const a = of(e); a.burn = Math.max(a.fire > 0 ? a.burn : 0, dmg * FIRE.k / FIRE.time); a.fire = FIRE.time; }
// Liefert true, wenn der Gegner gerade einfriert. Bosse frieren nie ein, dafür füllt sich ihr Taumel-Balken.
export function chill(e, n = 1) {
  if (e.prop) return false; const a = of(e); if (a.ice > 0 || a.rest > 0) return false; a.cold += n; a.coldT = FROST.time; if (a.cold < FROST.stacks) return false; a.cold = 0;
  a.rest = FROST.rest; if (e.boss) { if (e.daze !== undefined && !(e.down > 0)) e.daze = Math.min(.99, e.daze + FROST.daze); return false; } a.ice = FROST.hold; a.rest += FROST.hold; return true;
}
// might: Waffenschaden, nach dem sich das Gift richtet
export function poison(e, n, might) { const a = of(e); a.venom = Math.min(POISON.max, a.venom + n); a.dose = Math.max(a.venomT > 0 ? a.dose : 0, might * POISON.k); a.venomT = POISON.time; }
// Tempo des Gegners, 1 = normal
export const pace = e => e.aff?.cold > 0 ? 1 - FROST.slow * Math.min(FROST.stacks - 1, e.aff.cold) * (e.boss ? FROST.boss : 1) : 1;
// Zeit vergeht. Liefert den Schaden, der gerade fällig ist: alle halbe Sekunde ein Stoß.
export function wear(e, dt) {
  const a = e.aff; if (!a) return 0; a.ice -= dt; a.rest -= dt; if (a.cold && (a.coldT -= dt) <= 0) a.cold = 0; if (!(a.fire > 0 || a.venom > 0)) { a.tick = TICK; return 0; }
  let out = 0; if ((a.tick -= dt) <= 0) { a.tick += TICK; out = ((a.fire > 0 ? a.burn : 0) + a.venom * a.dose) * TICK; } if (a.fire > 0) a.fire -= dt; if (a.venom && (a.venomT -= dt) <= 0) a.venom = 0; return out;
}
// Alles auf einen anderen übertragen (Patient Zero). Liefert true, wenn der dabei einfriert.
export function spread(from, to) { const a = from.aff; if (!a) return false; if (a.fire > 0) ignite(to, a.burn * FIRE.time / FIRE.k); if (a.venom > 0) poison(to, a.venom, a.dose / POISON.k); return a.cold > 0 || a.ice > 0 ? chill(to, a.ice > 0 ? 2 : a.cold) : false; }
