// Trick-Elemente der Welten: Platzierung und Bewegung. Reine Logik ohne Grafik (tests/stunts.mjs), Modelle in stunts3d.js.
// Jede Welt hat ihr eigenes Element, dazu kommt je Raum ein zweites als Gast.
import { FLOOR, VOID } from './mapdata.js'; import { Rng } from '../core/rng.js'; import { slab, pad } from './gear.js';
export const STUNTS = {
  shroom: { name: 'Bounce Mushrooms', trick: 'bounce', hint: 'JUMP ON A MUSHROOM, EVERY BOUNCE GOES HIGHER' },
  skeet: { name: 'Clay Launcher', trick: 'skeet', hint: 'SHOOT THE FLYING DISCS FOR GOLD' },
  rail: { name: 'Grind Rails', trick: 'grind', hint: 'JUMP ON A RAIL TO GRIND' },
  pipe: { name: 'Halfpipe', trick: 'pipe', hint: 'RUN UP THE HALFPIPE AND SPIN IN THE AIR' },
  ice: { name: 'Ice Rinks', trick: 'ice', hint: 'ICE MAKES YOU FAST' },
  bell: { name: 'Dinner Bells', trick: 'gong', hint: 'SHOOT A BELL TO THROW GOBLINS INTO THE AIR' },
  prism: { name: 'Prisms', trick: 'bank', hint: 'SHOOT A PRISM TO HIT EVERYONE AROUND IT. IT BREAKS AFTER 3 SHOTS' },
  geyser: { name: 'Geysers', trick: 'geyser', hint: 'RIDE A GEYSER, OR SHOOT IT TO SET IT OFF' },
  ring: { name: 'Wind Rings', trick: 'ring', hint: 'TAKE THE JUMP PAD AND FLY THROUGH THE RINGS' },
};
export const WORLD_STUNT = { wald: 'shroom', nacht: 'skeet', herbst: 'rail', wueste: 'pipe', schnee: 'ice', gruft: 'bell', kristall: 'prism', vulkan: 'geyser', himmel: 'ring' };
export const GUESTS = ['shroom', 'skeet', 'rail', 'pipe', 'prism'];
// Wie viele je Raum: eigene Welt, Gast
const AMOUNT = { shroom: [6, 3], skeet: [2, 1], rail: [3, 2], pipe: [2, 1], ice: [4, 0], bell: [3, 0], prism: [4, 2], geyser: [5, 0], ring: [2, 0] };
export const PIPE = { len: 13, half: 4.6, h: 3.1 }, GEYSER = { rest: 4.2, warn: 1, blow: 1.5, r: 1.7, high: 9 }, RING = { r: 2.1, f: 15, up: 11, gap: 12 }, PRISM = { hits: 3 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- Platzierung ----------
export function placeStunts(map, seed, biome) {
  const rng = new Rng(`${seed}|stunts`), own = WORLD_STUNT[biome], guest = rng.pick(GUESTS.filter(k => k !== own)), out = map.stunts = [], S = map.center(map.spawn);
  const cells = []; for (let i = 0; i < map.n * map.n; i++) if (map.kind[i] === FLOOR && !map.ramp[i] && map.dist[i] >= 0) cells.push(i);
  // Ebene, freie Stelle mit Abstand zu allem, was schon steht
  const spot = (r, gap, near = 7, tol = .7) => { for (let t = 0; t < 400; t++) {
    const p = map.point(rng.pick(cells), rng.range(.1, .9), rng.range(.1, .9)); p.y = map.heightAt(p.x, p.z); if (dist(p, S) < near + r || map.used.some(u => dist(u, p) < u.r + r) || out.some(o => dist(o, p) < gap)) continue;
    let ok = true; for (let k = 0; k < 12 && ok; k++) for (const q of [r, r * .5]) { const a = k * .5236; if (Math.abs(map.heightAt(p.x + Math.cos(a) * q, p.z + Math.sin(a) * q) - p.y) > tol) ok = false; } if (ok) return p; } return null; };
  const put = (o, r) => { out.push(o); map.used.push({ x: o.x, z: o.z, r }); return o; };
  const MAKE = {
    // Pilze stehen zu zweit oder dritt, damit man von einem zum nächsten springt
    shroom(n) { while (n > 0) { const p = spot(1.8, 12); if (!p) return; put({ kind: 'shroom', ...p, r: 1.55 }, 1.9); n--; const a = rng.range(0, 6.283); for (let k = 0; k < 6 && n > 0; k++) { const q = { x: p.x + Math.cos(a + k * 1.05) * 6, z: p.z + Math.sin(a + k * 1.05) * 6 }; q.y = map.heightAt(q.x, q.z); if (map.isVoid(q.x, q.z) || q.y - p.y > 3.6 || p.y - q.y > 7 || map.used.some(u => dist(u, q) < u.r + 1.7)) continue; let ok = true; for (let i = 0; i < 6; i++) if (Math.abs(map.heightAt(q.x + Math.cos(i) * 1.6, q.z + Math.sin(i) * 1.6) - q.y) > .7) ok = false; if (!ok) continue; put({ kind: 'shroom', ...q, r: 1.35 }, 1.7); n--; break; } } },
    skeet(n) { while (n-- > 0) { const p = spot(1.6, 26); if (p) { put({ kind: 'skeet', ...p, r: .7, rot: rng.range(0, 6.283) }, 1.6); map.solids.push({ x: p.x, y: p.y, z: p.z, r: .75, h: 1.4 }); } } },
    ice(n) { while (n-- > 0) { const r = rng.range(4.6, 6.4), p = spot(r, 15, 4, .8) || spot(3.6, 12, 4, .8); if (p) put({ kind: 'ice', ...p, r: Math.min(r, p.r || r) }, r * .8); } },
    bell(n) { while (n-- > 0) { const p = spot(1.8, 22); if (p) { put({ kind: 'bell', ...p, r: .85, rot: rng.range(0, 6.283) }, 1.8); map.solids.push({ x: p.x, y: p.y, z: p.z, r: .7, h: 3.4 }); } } },
    prism(n) { while (n-- > 0) { const p = spot(1.6, 18); if (p) { put({ kind: 'prism', ...p, r: .95 }, 1.7); map.solids.push({ x: p.x, y: p.y, z: p.z, r: .9, h: 3 }); } } },
    geyser(n) { while (n-- > 0) { const p = spot(1.9, 13); if (p) put({ kind: 'geyser', ...p, r: GEYSER.r, t: rng.range(0, 6) }, 2); } },
    pipe(n) { while (n-- > 0) { let done = false; for (const k of [1, .8, .65]) { if (done) break; for (let t = 0; t < 500 && !done; t++) { const L = PIPE.len * k, W = PIPE.half * k, p = map.point(rng.pick(cells), rng.next(), rng.next()), rot = rng.range(0, 3.1416), c = Math.cos(rot), s = Math.sin(rot); p.y = map.heightAt(p.x, p.z); if (dist(p, S) < 11) continue;
      let ok = true; for (let a = -L / 2 - 1.5; a <= L / 2 + 1.5 && ok; a += 1.6) for (let b = -W - .6; b <= W + .6 && ok; b += 1.3) { const x = p.x + c * a - s * b, z = p.z + s * a + c * b; if (Math.abs(map.heightAt(x, z) - p.y) > .55 || map.isVoid(x, z) || map.used.some(u => dist(u, { x, z }) < u.r + .4)) ok = false; } if (!ok) continue;
      const e = slab(p.x, p.z, rot, L, W * 2, PIPE.h * k, { y: p.y - .05, pipe: 1 }); map.gear.slabs.push(e); out.push({ kind: 'pipe', ...p, rot, r: W }); for (let a = -L / 2; a <= L / 2; a += 2.2) for (const b of [-W * .6, 0, W * .6]) map.used.push({ x: p.x + c * a - s * b, z: p.z + s * a + c * b, r: W * .55 }); done = true; } } } },
    rail(n) { while (n-- > 0) { let best = null; for (let t = 0; t < 160; t++) { const a = map.center(rng.pick(cells)), b = map.center(rng.pick(cells)), l = dist(a, b); if (l < 17 || l > 36 || dist(a, S) < 5 || out.some(o => o.kind === 'rail' && o.pts.some(q => dist(q, a) < 7 || dist(q, b) < 7))) continue; const r = railPath(map, a, b, rng.range(-3.5, 3.5)); if (r && (!best || r.fun > best.fun)) best = r; if (best && t > 70) break; } if (!best) return; const m = best.pts[best.pts.length >> 1]; out.push({ kind: 'rail', x: m.x, y: m.y, z: m.z, pts: best.pts, len: best.len }); best.pts.forEach((q, i) => { if (!i || i === best.pts.length - 1) map.used.push({ x: q.x, z: q.z, r: 2 }); else if (i % 2 && q.y - map.heightAt(q.x, q.z) < 6) map.used.push({ x: q.x, z: q.z, r: .9 }); }); } },
    ring(n) { while (n-- > 0) { for (let t = 0; t < 700; t++) { const p = map.point(rng.pick(cells), rng.next(), rng.next()), a = rng.range(0, 6.283), c = Math.cos(a), s = Math.sin(a); p.y = map.heightAt(p.x, p.z); if (dist(p, S) < 5 || out.some(o => o.kind === 'ring' && dist(o, p) < 14) || map.used.some(u => dist(u, p) < u.r + 1.8)) continue; const c2 = ringCourse(map, p, c, s); if (!c2 || c2.some(q => dist(q, S) < 5)) continue; map.gear.pads.push({ ...pad(p.x, p.z, a, 12, 13, 'jump'), y: p.y }); map.used.push({ x: p.x, z: p.z, r: 2.2 }); for (const q of c2) out.push({ kind: 'ring', ...q, dx: c, dz: s, rot: a, r: RING.r }); break; } } },
  };
  map.solids ||= []; MAKE[own](AMOUNT[own][0]); if (!out.some(o => o.kind === own)) MAKE.shroom(4); // zu eng für das eigene Element
  MAKE[guest](AMOUNT[guest][1]); map.stuntKinds = [...new Set(out.map(o => o.kind))]; return out;
}
// Arena: je zwei bis vier Elemente der Welt am Rand, damit man den Boss mit Tricks bekämpft
export function arenaStunts(map, biome) {
  const own = WORLD_STUNT[biome], c = map.mid, out = map.stunts = [], ring = (n, r, f, off = .785) => { for (let i = 0; i < n; i++) { const a = off + i / n * 6.283; f(c + Math.cos(a) * r, c + Math.sin(a) * r, a); } }; map.solids ||= []; map.stuntKinds = [own];
  if (biome === 'king') { map.stuntKinds = ['shroom', 'prism', 'bell']; for (const [kind, r, n, d, off, R] of [['shroom', 1.6, 4, 13, .785, 0], ['prism', .95, 2, 18, 0, .9], ['bell', .85, 2, 19, 1.1, .7]]) ring(n, d, (x, z, a) => { out.push({ kind, x, y: 0, z, r, rot: a }); map.used.push({ x, z, r: r + .5 }); if (R) map.solids.push({ x, y: 0, z, r: R, h: 3 }); }, off); return out; }
  const point = (kind, r, o = {}) => (x, z, a) => { out.push({ kind, x, y: 0, z, r, rot: a, ...o }); map.used.push({ x, z, r: r + .5 }); };
  if (own === 'shroom') ring(4, 13, point('shroom', 1.6)); else if (own === 'geyser') ring(4, 13, (x, z, a) => point('geyser', GEYSER.r, { t: a })(x, z, a)); else if (own === 'ice') ring(3, 14, point('ice', 6)); else if (own === 'skeet') ring(2, 20, (x, z, a) => { point('skeet', .7)(x, z, a); map.solids.push({ x, y: 0, z, r: .75, h: 1.4 }); });
  else if (own === 'bell' || own === 'prism') ring(own === 'bell' ? 2 : 4, 16, (x, z, a) => { point(own, own === 'bell' ? .85 : .95)(x, z, a); map.solids.push({ x, y: 0, z, r: .8, h: 3 }); });
  else if (own === 'pipe') ring(2, 19, (x, z, a) => { map.gear.slabs.push(slab(x, z, a + 1.5708, PIPE.len, PIPE.half * 2, PIPE.h, { y: 0, pipe: 1 })); out.push({ kind: 'pipe', x, y: 0, z, rot: a + 1.5708, r: PIPE.half }); });
  else if (own === 'rail') ring(2, 14, (x, z, a) => { const pts = []; for (let k = -14; k <= 14; k++) { const q = a + k * .07, h = Math.min(1, (14 - Math.abs(k)) / 7); pts.push({ x: c + Math.cos(q) * 15, y: .7 + 1.7 * h * h * (3 - 2 * h), z: c + Math.sin(q) * 15 }); } out.push({ kind: 'rail', x, y: 2.4, z, pts, len: length(pts) }); });
  else if (own === 'ring') ring(2, 20, (x, z, a) => { const q = a + 1.5708 + .4, dx = Math.cos(q), dz = Math.sin(q), px = x - dx * 14, pz = z - dz * 14; map.gear.pads.push({ ...pad(px, pz, q, 12, 13, 'jump'), y: 0 }); map.used.push({ x: px, z: pz, r: 2 }); for (const [d, y] of [[8.3, 2.4], [8.3 + RING.gap, 2.9]]) out.push({ kind: 'ring', x: px + dx * d, y: y + .9, z: pz + dz * d, dx, dz, rot: q, r: RING.r }); });
  return out;
}
const length = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y, p[i].z - p[i - 1].z); return l; };
// Schiene von a nach b: liegt über dem Gelände, Anfang und Ende sind niedrig genug zum Aufspringen
function railPath(map, a, b, bend) {
  const L = dist(a, b), n = Math.round(L), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, P = []; let low = 0;
  for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(u * 3.1416) * bend, x = a.x + (b.x - a.x) * u + nx * w, z = a.z + (b.z - a.z) * u + nz * w, h = map.heightAt(x, z); if (map.barred(x, z)) return null; if (map.isVoid(x, z)) { low++; P.push({ x, z, h: -99 }); } else P.push({ x, z, h }); if (h > Math.max(a.y, b.y) + 5) return null; }
  if (map.isVoid(P[0].x, P[0].z) || map.isVoid(P[n].x, P[n].z)) return null;
  // Untergrenze je Punkt, dann in beide Richtungen auf höchstens 55 % Gefälle bringen und glätten
  const y = P.map((p, i) => Math.max(p.h + (i < 2 || i > n - 2 ? .7 : 1.5), a.y + (b.y - a.y) * i / n + .7)), step = L / n * .55; for (let i = 1; i <= n; i++) y[i] = Math.max(y[i], y[i - 1] - step); for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - step);
  for (let t = 0; t < 3; t++) for (let i = 1; i < n; i++) y[i] = Math.max(y[i], (y[i - 1] + y[i + 1]) / 2); if (y[0] - P[0].h > 1.15 || y[n] - P[n].h > 1.15) return null;
  const pts = P.map((p, i) => ({ x: p.x, y: y[i], z: p.z })); return { pts, len: length(pts), fun: low * .6 + Math.abs(b.y - a.y) + Math.max(...y) - Math.min(...y) + Math.min(L, 28) * .1 };
}
// Zwei Ringe auf der Flugbahn eines Sprungfelds. Unterwegs darf nichts im Weg sein, am Ende muss Boden kommen.
function ringCourse(map, p, c, s) {
  const y1 = p.y + 2.4, y2 = p.y + 2.9, at = d => map.heightAt(p.x + c * d, p.z + s * d); for (let d = 0; d < 34; d += 1) { const lim = d < 8 ? p.y + .2 + d * .25 : d < 21 ? y1 - .6 : y2 - (d - 20) * .25; if (at(d) > lim || map.barred(p.x + c * d, p.z + s * d)) return null; }
  let land = false; for (let d = 27; d < 34 && !land; d++) land = !map.isVoid(p.x + c * d, p.z + s * d) && at(d) > p.y - 9; const x3 = p.x + c * 30, z3 = p.z + s * 30; if (!land || map.isVoid(x3, z3)) return null;
  return [[8.3, y1], [8.3 + RING.gap, y2]].map(([d, y]) => ({ x: p.x + c * d, y: y + .9, z: p.z + s * d }));
}

// ---------- Spielzustand ----------
const along = (r, s) => { const u = Math.max(0, Math.min(1, s / r.len)) * (r.pts.length - 1), i = Math.min(r.pts.length - 2, Math.floor(u)), f = u - i, a = r.pts[i], b = r.pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, dz: (b.z - a.z) / l }; };
export class Stunts {
  constructor(list) { this.all = list.map(s => ({ cd: 0, hit: 0, t: 0, ...s })); this.ev = []; this.by = {}; for (const s of this.all) (this.by[s.kind] ||= []).push(s); }
  of(kind) { return this.by[kind] || []; }
  // Zusätzlich während des Kampfs, z. B. Pilze aus Sporen des Waldbosses
  add(s) { const o = { cd: 0, hit: 0, t: 0, ...s }; this.all.push(o); (this.by[o.kind] ||= []).push(o); this.ev.push({ type: 'add', s: o }); return o; }
  drop(s) { this.all = this.all.filter(o => o !== s); this.by[s.kind] = this.by[s.kind].filter(o => o !== s); this.ev.push({ type: 'drop', s }); }
  // Ein Treffer aufs Prisma. Der letzte zerstört es für den Rest des Raums und liefert true.
  crack(s) { s.cracks = (s.cracks || 0) + 1; if (s.cracks < PRISM.hits) return false; this.drop(s); return true; }
  phase(g) { const c = g.t % (GEYSER.rest + GEYSER.warn + GEYSER.blow); return c < GEYSER.rest ? 'rest' : c < GEYSER.rest + GEYSER.warn ? 'warn' : 'blow'; }
  update(dt) {
    for (const s of this.all) { s.cd -= dt; s.hit = Math.max(0, s.hit - dt); if (s.life !== undefined && (s.life -= dt) <= 0) this.drop(s); }
    for (const g of this.of('geyser')) { const a = this.phase(g); g.t += dt; const b = this.phase(g); if (a !== b && b === 'blow') this.ev.push({ type: 'blow', s: g }); }
  }
  trigger(g) { const T = GEYSER.rest + GEYSER.warn; if (this.phase(g) === 'rest') g.t = Math.floor(g.t / (T + GEYSER.blow)) * (T + GEYSER.blow) + T - .25; }
  // Wirkung auf den Spieler, nach seiner eigenen Bewegung
  player(pl, dt) {
    const p = pl.pos, v = pl.vel, near = s => (s.x - p.x) ** 2 + (s.z - p.z) ** 2; pl.railCd = (pl.railCd || 0) - dt; pl.iced = false;
    for (const s of this.of('shroom')) if (s.cd <= 0 && v.y <= .5 && near(s) < s.r * s.r && p.y <= s.y + .95 && p.y > s.y - .6) {
      const fall = Math.max(-v.y, pl.fell || 0); v.y = Math.min(20, 13 + Math.max(0, fall - 9) * .75); const k = Math.min(1.1, 15 / Math.max(1, Math.hypot(v.x, v.z))); v.x *= k; v.z *= k; this.fly(pl, 'bounce'); s.cd = .25; s.hit = .5; pl.ev.push('pad'); this.ev.push({ type: 'bounce', s, v: v.y }); }
    for (const s of this.of('ice')) if (pl.ground && near(s) < s.r * s.r) pl.iced = true; if (pl.iced && Math.hypot(v.x, v.z) > 8) pl.stunt = 'ice';
    for (const s of this.of('geyser')) if (this.phase(s) === 'blow' && near(s) < s.r * s.r && p.y < s.y + GEYSER.high && p.y > s.y - 1) { if (pl.stunt !== 'geyser' || pl.ground) pl.ev.push('pad'); v.y += (17 - v.y) * Math.min(1, dt * 14); this.fly(pl, 'geyser'); }
    for (const s of this.of('ring')) if (s.cd <= 0 && near(s) < s.r * s.r * 1.1 && Math.abs(p.y + .9 - s.y) < s.r) { const k = v.x * s.dx + v.z * s.dz < -1 ? -1 : 1; v.x = s.dx * RING.f * k; v.z = s.dz * RING.f * k; v.y = RING.up; this.fly(pl, 'ring'); s.cd = 1; s.hit = .7; pl.ev.push('pad'); this.ev.push({ type: 'ring', s }); }
    if (!pl.rail && pl.railCd <= 0 && v.y <= 3 && !pl.hook && !pl.wall && Math.hypot(v.x, v.z) > 2) for (const r of this.of('rail')) { let best = 1, at = -1; r.pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best && p.y > q.y - .85 && p.y < q.y + .8) { best = d; at = i; } }); if (at < 0) continue;
      const s = at / (r.pts.length - 1) * r.len, q = along(r, s), dot = v.x * q.dx + v.z * q.dz, dir = s < 1.2 ? 1 : s > r.len - 1.2 ? -1 : dot >= 0 ? 1 : -1; if (s < 1.2 && dot < 0 || s > r.len - 1.2 && dot > 0) continue; pl.rail = { r, s, dir, v: Math.max(10, Math.min(17, Math.abs(dot) + 1)), t: 0, tick: 0 }; pl.slide = 0; this.fly(pl, 'grind'); pl.ev.push('slide'); r.hit = .4; break; }
    pl.fell = pl.ground ? 0 : Math.max(0, -v.y);
  }
  fly(pl, trick) { pl.ground = false; pl.coy = 0; pl.launched = true; pl.stunt = trick; pl.slide = 0; pl.left = pl.jumps; pl.chain = 0; pl.wall = pl.lastWall = null; if (trick !== 'grind') pl.hook = null; }
  // Ein Schritt auf der Schiene. Leertaste oder das Ende werfen den Spieler nach oben ab.
  grind(pl, dt, jump) {
    const R = pl.rail, p = pl.pos, v = pl.vel; R.t += dt; R.s += R.dir * R.v * dt; const q = along(R.r, R.s), slope = q.dy * R.dir; R.v = Math.max(9, Math.min(19, R.v + (1.2 - slope * 14) * dt)); p.x = q.x; p.y = q.y + .08; p.z = q.z; v.x = q.dx * R.dir * R.v; v.y = q.dy * R.dir * R.v; v.z = q.dz * R.dir * R.v; pl.ground = false; pl.sp = R.v; R.r.hit = .4;
    if ((R.tick -= dt) <= 0) { R.tick = .42; pl.ev.push('slide'); this.ev.push({ type: 'grind', s: R.r, at: { ...p } }); } const end = R.s <= 0 || R.s >= R.r.len; if (!jump && !end) return; v.y = Math.max(0, v.y) + (jump ? 10.5 : 8); pl.rail = null; pl.railCd = .5; pl.ev.push('jump');
  }
  // Gegner werden von Pilzen und Geysiren hochgeworfen und rutschen auf Eis
  enemy(e, dt) {
    if (e.boss || e.prop || e.fly || e.under) return; const p = e.p; e.iced = false; for (const s of this.of('ice')) if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 < s.r * s.r) e.iced = true;
    for (const s of this.of('shroom')) if (e.vy <= 0 && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < s.r * s.r * .7 && Math.abs(p.y - s.y) < 1) { e.toss(11); s.hit = .5; }
    for (const s of this.of('geyser')) if (this.phase(s) === 'blow' && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < s.r * s.r && p.y - s.y < 2 && e.vy <= 0) e.toss(14);
  }
  // Beschießbar: Glocke, Prisma, Werfer und Geysir. Liefert { t, s } oder null.
  ray(o, d, max) {
    let best = null; for (const s of this.all) { const q = AIM[s.kind]; if (!q) continue; const x = o.x - s.x, y = o.y - s.y - q[0], z = o.z - s.z, B = x * d.x + y * d.y + z * d.z, D = B * B - (x * x + y * y + z * z - q[1] * q[1]); if (D < 0) continue; const t = -B - Math.sqrt(D); if (t > .1 && t < max && (!best || t < best.t)) best = { t, s }; } return best;
  }
}
// Höhe und Radius der Trefferkugel
export const AIM = { bell: [2.35, .95], prism: [1.8, 1.05], skeet: [.9, .85], geyser: [.35, 1] };
