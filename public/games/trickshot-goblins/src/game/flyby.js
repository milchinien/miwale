// Kamerafahrten hinter dem Titel: fünf Einstellungen durchs Lager, dazwischen kurz schwarz. Beim Klick fliegt die Kamera in die Augen des Spielers.
// Reine Rechnung ohne Szene, geprüft mit node tests/flyby.mjs. Maße des Lagers: rooms.js
// at: Weg der Kamera (Bogen durch Anfang, Mitte, Ende), look: Blickpunkt von/nach, fov: Öffnung von/nach, t: Sekunden
export const SHOTS = [
  // Von oben über den Weg zum Startportal
  { t: 10, at: [[28, 10, 46], [28, 6.5, 37], [28, 3, 27]], look: [[28, 2, 20], [28, 3.4, 12]], fov: [62, 56] },
  // Dicht an den Waffen der Kammer entlang
  { t: 9, at: [[14.6, 2.1, 43], [14.2, 1.9, 37], [15.4, 2.2, 31]], look: [[10.4, 1.3, 38.5], [10.6, 1.4, 27]], fov: [50, 46] },
  // Im Bogen um den Schrein der Abilities
  { t: 10, at: [[32.6, 3.6, 29], [33, 2.6, 36], [39.4, 1.9, 39.6]], look: [[42, 2.2, 31], [41.6, 2.6, 30]], fov: [58, 52] },
  // Tief am Flammenschrein vorbei auf das Portal
  { t: 9, at: [[31, 1.1, 30.5], [29.4, 1.3, 26.5], [28.6, 1.9, 22]], look: [[34, 1.9, 25.4], [28, 3.2, 12]], fov: [54, 60] },
  // Blick von der Rückwand über das ganze Lager
  { t: 10, at: [[15, 8.6, 15], [22, 9.4, 14], [31, 8.8, 17]], look: [[27, 1, 36], [31, 1, 36]], fov: [64, 60] },
];
export const DIVE = 1.15; const DIP = .55;
const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), clamp = v => Math.max(0, Math.min(1, v)), smooth = k => k * k * (3 - 2 * k);
// Bogen, der wirklich durch den mittleren Punkt geht
const bend = ([a, m, b], k) => a.map((v, i) => { const c = 2 * m[i] - (v + b[i]) / 2; return (1 - k) * (1 - k) * v + 2 * k * (1 - k) * c + k * k * b[i]; });
// Bild zur Zeit t: { p, look, fov, light }. light geht an jedem Schnitt kurz auf 0
export function shotAt(t) {
  const all = SHOTS.reduce((s, q) => s + q.t, 0); t = (t % all + all) % all; let i = 0; while (t >= SHOTS[i].t) t -= SHOTS[i++].t;
  // Fast gleichmäßig, damit die Kamera auch am Schnitt noch in Bewegung ist
  const s = SHOTS[i], k = t / s.t, e = mix(k, smooth(k), .45); return { i, p: bend(s.at, e), look: mix3(...s.look, e), fov: mix(...s.fov, e), light: smooth(clamp(Math.min(t, s.t - t) / DIP)) };
}
// Flug vom Bild from in die Augen: to = { p, look, fov }, k von 0 bis 1. Weite Wege gehen leicht nach oben, über Theke und Lampen hinweg
export function diveAt(from, to, k) {
  const e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, d = Math.hypot(from.p[0] - to.p[0], from.p[2] - to.p[2]), p = mix3(from.p, to.p, e); p[1] += Math.sin(Math.PI * e) * Math.min(4.6, d * .3);
  return { p, look: mix3(from.look, to.look, smooth(clamp(k * 1.15))), fov: mix(from.fov, to.fov, e), light: mix(from.light, 1, clamp(k * 4)) };
}
export class Flyby {
  // calm: bewegte Bilder sind im System abgeschaltet, dann steht die Kamera
  constructor(calm) { this.calm = calm; this.t = 0; this.from = null; }
  start() { this.t = this.calm ? 6 : 0; this.from = null; }
  // zoom: Sichtfeld aus den Einstellungen im Verhältnis zum Standard
  step(dt, zoom = 1) { if (!this.calm) this.t += dt; const v = shotAt(this.t); v.fov *= zoom; return this.now = v; }
  leave() { this.from = this.now || shotAt(this.t); this.k = this.calm ? 1 : 0; }
  // Liefert das Bild auf dem Weg zum Spieler, null = angekommen
  dive(dt, to) { this.k += dt / DIVE; return this.k >= 1 ? null : diveAt(this.from, to, this.k); }
}
