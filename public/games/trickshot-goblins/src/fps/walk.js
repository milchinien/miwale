// Bewegt Gegner durch die Welt. Kein Körper gerät in Wände, Boden oder Bäume, und niemand macht Sätze.
// Regel: Jede Bewegung läuft über step(), jeder Bogen über arc(). Wer e.p direkt setzt, baut wieder Teleports ein.
import { CELL, OPP, VOID } from '../maps/mapdata.js';
// STEP: Stufe, die ein Schritt nimmt. EDGE: so hoch darf der Boden am Körperrand liegen (Schrägen). HIGH: höher klettert niemand.
export const STEP = .35, EDGE = .6, HIGH = 14, RISE = 5;
const RING = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]), TALL = 1.4, DEEP = -3;
export const girth = e => Math.min(e.rad > 1.2 ? 1.3 : .65, (e.rad || .75) * .8);
// Ragt an dieser Stelle eine Wand in den Körper? n: wie viele Seiten, x und z zeigen von der Wand weg
export function wall(w, x, z, y, r, lim = EDGE) {
  let nx = 0, nz = 0, n = 0; for (const [c, s] of RING) if (w.heightAt(x + c * r, z + s * r) > y + lim) { nx -= c; nz -= s; n++; }
  if (!n) return null; const l = Math.hypot(nx, nz); return l > .01 ? { x: nx / l, z: nz / l, n } : { x: 0, z: 0, n };
}
// Baum oder Fels, in dem der Körper steckt. deep: wie weit
export function trunk(w, x, z, y, r, over = -.2) {
  let best = null; for (const o of w.solidsNear?.(x, z) || []) { if (o.y !== undefined && (y > o.y + o.h + over || y + TALL < o.y)) continue; const a = x - o.x, b = z - o.z, l = Math.hypot(a, b), deep = o.r + r * .8 - l; if (deep > 0 && (!best || deep > best.deep)) best = l > .001 ? { x: a / l, z: b / l, deep } : { x: 1, z: 0, deep }; }
  return best;
}
// Ist hier Platz? Von einer Wand weg und an ihr entlang geht es immer, nur nicht hinein. Sonst klemmt der Körper an spitzen Ecken.
function free(w, p, x, z, r, step, edge, fly) {
  const h = w.heightAt(x, z), here = w.heightAt(p.x, p.z); if (h > p.y + step && !(here > p.y + step && h <= here)) return { x: 0, z: 0, n: 9 }; if (!fly && h <= DEEP && here > DEEP) return { x: 0, z: 0, n: 9, pit: true };
  const a = wall(w, x, z, p.y, r, edge); if (a && ((x - p.x) * a.x + (z - p.z) * a.z < -1e-6 || (!a.x && !a.z && !wall(w, p.x, p.z, p.y, r, edge)))) return a;
  const t = trunk(w, x, z, p.y, r); if (t) { const s = trunk(w, p.x, p.z, p.y, r); if (!s || t.deep > s.deep + 1e-6) return { ...t, n: 1, tree: true }; }
  return null;
}
// Schiebt p um (dx, dz), in kleinen Schritten und an Hindernissen entlang. Liefert das letzte Hindernis oder null.
// up: klettert gerade, dann muss der Körper erst ganz über die Kante. side: Seite, auf der es um Bäume herumgeht.
export function step(w, p, dx, dz, { r = .55, up = false, side = 1, fly = false } = {}) {
  const L = Math.hypot(dx, dz); if (L < 1e-7) return null; const n = Math.ceil(L / .15), lim = fly ? .1 : up ? .12 : STEP, edge = fly ? .1 : up ? .15 : EDGE; let hit = null;
  for (let i = 0; i < n; i++) {
    const sx = dx / n, sz = dz / n, a = free(w, p, p.x + sx, p.z + sz, r, lim, edge, fly); if (!a) { p.x += sx; p.z += sz; continue; } hit = a;
    // Entlang der Wand weiter, um einen Baum mit vollem Tempo herum
    const q = a.n < 9 ? a : wall(w, p.x + sx, p.z + sz, p.y, r, lim), s = Math.hypot(sx, sz); let tries = [[sx, 0], [0, sz]];
    if (q && (q.x || q.z)) { const tx = -q.z, tz = q.x, dot = sx * tx + sz * tz, k = a.tree ? s * (Math.abs(dot) > s * .15 ? Math.sign(dot) : side) : dot; tries = [[tx * k, tz * k], [tx * k + q.x * s * .3, tz * k + q.z * s * .3], ...tries]; }
    for (const [tx, tz] of tries) if (Math.hypot(tx, tz) > 1e-6 && !free(w, p, p.x + tx, p.z + tz, r, lim, edge, fly)) { p.x += tx; p.z += tz; break; }
  }
  return hit;
}
// Steckt der Körper doch einmal fest (neu erschienen, Stein taucht auf), gleitet er sichtbar heraus statt zu springen
// Wer von oben auf einen Felsen fällt, rutscht schon über ihm zur Seite.
export function ease(w, p, dt, r) { const a = wall(w, p.x, p.z, p.y, r) || trunk(w, p.x, p.z, p.y, r, .8); if (!a || !(a.x || a.z)) return; const s = Math.min((a.deep ? 8 : 2.5) * dt, a.deep ?? 9), x = p.x + a.x * s, z = p.z + a.z * s; if (w.heightAt(x, z) <= p.y + STEP && w.heightAt(x, z) > DEEP) { p.x = x; p.z = z; } }
// Hält eine Kante den Körper noch, obwohl die Mitte schon darüber hinaus ist?
export function ledge(w, p, r) { for (const [c, s] of RING) { const h = w.heightAt(p.x + c * r, p.z + s * r); if (h <= p.y + .2 && h > p.y - .45) return true; } return false; }
// Sieht der Spieler diesen Punkt? Großzügig gerechnet: im Zweifel ja. Bäume verdecken nichts, Gelände schon.
export function sees(w, eye, yaw, q, half = 1.2) {
  const x = q.x - eye.x, z = q.z - eye.z, d = Math.hypot(x, z); if (d < 3) return true; if ((-Math.sin(yaw) * x - Math.cos(yaw) * z) / d < Math.cos(half)) return false;
  const n = Math.ceil(d / .7); for (const up of [.3, 1.2, 2.4]) { let open = true; for (let i = 1; i < n && open; i++) { const u = i / n; if (w.heightAt(eye.x + x * u, eye.z + z * u) > eye.y + (q.y + up - eye.y) * u + .05) open = false; } if (open) return true; } return false;
}
// Wer den Anschluss trotz Rennen verliert, kommt aus einer Ecke nach, die der Spieler nicht sieht. Versetzt wird nur, wenn er auch den alten Platz nicht sieht.
// place(ok) liefert einen freien Platz, für den ok gilt, oder null.
export function regroup(e, w, pl, yaw, dt, place) {
  e.far = Math.hypot(e.p.x - pl.x, e.p.z - pl.z) > 24 || Math.abs(e.p.y - pl.y) > 9 ? (e.far || 0) + dt : 0; if (e.far < 5 || e.boss) return false; const eye = { x: pl.x, y: pl.y + 1.6, z: pl.z }; if (e.p.y > -8 && sees(w, eye, yaw, e.p)) return false;
  e.far = 4; const p = place(q => !sees(w, eye, yaw, q)); if (!p) return false; e.drop?.(); e.hop = e.way = null; e.p.x = p.x; e.p.z = p.z; e.p.y = p.y + (e.fly || 0); e.far = e.vy = e.kx = e.kz = e.mx = e.mz = e.oy = e.climb = 0; return true;
}
// Platz für einen Körper, z. B. zum Erscheinen oder Landen
export const fits = (w, x, z, y, r = .7) => !w.isVoid?.(x, z) && w.heightAt(x, z) > DEEP && !wall(w, x, z, y, r) && !trunk(w, x, z, y, r);
// Sprungbogen von a nach b: wie hoch er sein muss, damit er über alles hinwegführt. null: kein Weg.
export function arc(w, a, b, up, r = .55, max = 11) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(6, Math.ceil(L / .4)); let H = up;
  for (let i = 1; i < n; i++) { const u = i / n, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, base = a.y + (b.y - a.y) * u, room = Math.min(1, u * L / r, (1 - u) * L / r); let h = w.heightAt(x, z); for (const [c, s] of RING) h = Math.max(h, w.heightAt(x + c * r * room, z + s * r * room)); for (const o of w.solidsNear?.(x, z) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r * room) h = Math.max(h, (o.y ?? 0) + o.h); if (h > base + .05) H = Math.max(H, (h + .25 - base) / (4 * u * (1 - u))); if (H > max) return null; }
  return H;
}
// Steht nur Gelände bis zur Kletterhöhe dazwischen? Abgründe und hohe Wände zählen als versperrt.
export function straight(w, a, b) { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / .9); let top = a.y; for (let i = 1; i <= n; i++) { const u = i / n, h = w.heightAt(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u); if (h <= DEEP || h > top + HIGH - 1) return false; top = h; } return true; }
// Wegweiser über die Kartenzellen: von jeder Zelle der kürzeste Weg zum Spieler, um Abgründe herum und über Brücken
export class Paths {
  constructor(map, w) { this.map = map; this.w = w; this.goal = -1; const c = map.n * map.n; this.cost = new Float32Array(c); this.next = new Int32Array(c); this.y = new Float32Array(c); for (let i = 0; i < c; i++) this.y[i] = map.kind[i] === VOID ? -99 : map.center(i).y; }
  cell(q) { return this.map.locate(q.x, q.z) && this.map.kind[this.map.li] !== VOID ? this.map.li : -1; }
  toward(pl) {
    const g = this.cell(pl); if (g < 0 || g === this.goal) return; this.goal = g; const { map: m, cost, next, y } = this; cost.fill(1e9); next.fill(-1); cost[g] = 0; const open = [g];
    // Rückwärts vom Spieler: Kosten in Sekunden, Klettern zählt extra
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i; const b = open[k]; open[k] = open[open.length - 1]; open.pop(); for (let d = 1; d < 5; d++) { const a = m.nb(b, d); if (a < 0 || y[a] < -90) continue; const rise = y[b] - y[a], walk = m.pass(a, OPP[d]); if (!walk && rise > HIGH - 2) continue; const c = cost[b] + CELL / 3 + (walk ? 0 : 1 + Math.max(0, rise) / RISE); if (c < cost[a] - 1e-4) { if (cost[a] > 1e8) open.push(a); cost[a] = c; next[a] = b; } } }
  }
  // Nächster Punkt auf dem Weg, möglichst weit voraus. null: kein Weg bekannt.
  way(p) { let i = this.cell(p); if (i < 0 || this.next[i] < 0) return null; let best = null; for (let k = 0; k < 4 && this.next[i] >= 0; k++) { i = this.next[i]; const c = this.map.center(i); if (best && !straight(this.w, p, c)) break; best = c; } return best; }
}
// Richtung zum Spieler: geradeaus, wenn das geht, sonst entlang des Weges. Neu geprüft wird nur ab und zu.
export function route(e, w, pl, dt) {
  if (!w.paths || (e.routeT = (e.routeT ?? Math.random() * .3) - dt) > 0) { if (e.way && Math.hypot(e.way.x - e.p.x, e.way.z - e.p.z) < 1.2) e.routeT = 0; return e.way || null; }
  e.routeT = .35; if (straight(w, e.p, pl)) return e.way = null; w.paths.toward(pl); return e.way = w.paths.way(e.p);
}
