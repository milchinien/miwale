// Regeln, die nach jedem Generator laufen: Rand, Rampen, Erreichbarkeit, Start, Portal, Kisten, Totems.
import { MapData, VOID, FLOOR, WALL, BRIDGE, PATH, DIR, OPP } from './mapdata.js';
import { Rng, Noise } from '../core/rng.js'; import { TOTEMS } from '../core/assets.js'; import { placeGear } from './gear.js';

export function carve(map, x0, z0, x1, z1, w, lvl, mat, rng, fn) { // L-förmiger Gang
  const cells = []; let x = x0, z = z0; const first = rng.chance(.5);
  const go = (tx, tz) => { while (x !== tx || z !== tz) { cells.push([x, z]); if (x !== tx) x += Math.sign(tx - x); else z += Math.sign(tz - z); } };
  if (first) { go(x1, z0); go(x1, z1); } else { go(x0, z1); go(x1, z1); } cells.push([x, z]);
  for (const [a, b] of cells) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const X = Math.max(1, Math.min(map.n - 2, a + i)), Z = Math.max(1, Math.min(map.n - 2, b + j)); fn ? fn(X, Z) : map.kind[map.i(X, Z)] !== FLOOR && map.set(X, Z, FLOOR, lvl, mat); }
  return cells;
}
// Räume oder Höhlen, die gar keine Verbindung haben, werden durch einen Tunnel oder eine Brücke angeschlossen
export function joinRegions(map, rng, w = 1) {
  const N = map.n * map.n; for (let guard = 0; guard < 60; guard++) {
    const lab = new Int32Array(N), sizes = [0]; let L = 0;
    for (let s = 0; s < N; s++) if (map.walk(s) && !lab[s]) { L++; const q = [s]; lab[s] = L; for (let k = 0; k < q.length; k++) for (let d = 1; d < 5; d++) { const j = map.nb(q[k], d); if (j >= 0 && map.walk(j) && !lab[j]) { lab[j] = L; q.push(j); } } sizes.push(q.length); }
    if (L <= 1) return; let main = 1; for (let i = 2; i <= L; i++) if (sizes[i] > sizes[main]) main = i;
    for (let i = 0; i < N; i++) if (lab[i] && sizes[lab[i]] < 3) { map.kind[i] = WALL; map.lvl[i] += 1; }
    const from = new Int32Array(N).fill(-1), q = []; for (let i = 0; i < N; i++) if (lab[i] === main) { q.push(i); from[i] = i; } let hit = -1;
    for (let k = 0; k < q.length && hit < 0; k++) for (const d of [1, 3, 2, 4]) { const j = map.nb(q[k], d); if (j < 0 || from[j] >= 0) continue; const x = j % map.n, z = j / map.n | 0; if (x < 1 || z < 1 || x > map.n - 2 || z > map.n - 2) continue; from[j] = q[k]; if (lab[j] && sizes[lab[j]] >= 3) { hit = j; break; } q.push(j); }
    if (hit < 0) return; const path = []; let c = from[hit]; while (lab[c] !== main) { path.push(c); c = from[c]; } const lv = map.lvl[c];
    for (const i of path) for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) { const j = map.i(i % map.n + a, (i / map.n | 0) + b); if (!map.walk(j)) { map.kind[j] = map.kind[j] === VOID ? BRIDGE : FLOOR; map.lvl[j] = lv; map.ramp[j] = 0; map.mat[j] = PATH; } }
  }
}
// Winzige Höheninseln übernehmen die Höhe ihrer Umgebung, sonst entstehen zu viele Rampen
function despeckle(map, min) { const N = map.n * map.n; for (let round = 0; round < 3; round++) { const seen = new Uint8Array(N); let ch = 0; for (let s = 0; s < N; s++) { if (seen[s] || map.kind[s] !== FLOOR || map.ramp[s]) continue; const q = [s], vote = {}; seen[s] = 1; for (let k = 0; k < q.length; k++) for (let d = 1; d < 5; d++) { const j = map.nb(q[k], d); if (j < 0 || map.kind[j] !== FLOOR || map.ramp[j]) continue; if (map.lvl[j] === map.lvl[s]) { if (!seen[j]) { seen[j] = 1; q.push(j); } } else vote[map.lvl[j]] = (vote[map.lvl[j]] || 0) + 1; } const best = Object.keys(vote).sort((a, b) => vote[b] - vote[a])[0]; if (q.length < min && best !== undefined) { for (const i of q) map.lvl[i] = +best; ch++; } } if (!ch) break; } }
const laneAt = (map, top, d, maxClimb = 2) => { // top: obere Zelle, Aufstieg in Richtung d
    if (map.kind[top] !== FLOOR && map.kind[top] !== BRIDGE || map.ramp[top]) return null; const back = OPP[d]; let c = map.nb(top, back); if (c < 0 || map.kind[c] !== FLOOR) return null; const k = map.lvl[top] - map.lvl[c]; if (k < 1 || k > maxClimb) return null; const low = map.lvl[c], cells = [];
    for (let i = 0; i <= k; i++) { if (c < 0 || map.kind[c] !== FLOOR || map.lvl[c] !== low || map.ramp[c] || (i < k && map.lock[c])) return null; cells.push(c); c = map.nb(c, back); } return { cells, k, low, top, d }; };
const buildLane = (map, l) => { l.cells.forEach((c, i) => { map.lock[c] = 1; if (i < l.k) { map.lvl[c] = l.low + l.k - 1 - i; map.ramp[c] = l.d; map.mat[c] = PATH; } }); map.lock[l.top] = 1; };
// Setzt Rampen zwischen Höhenstufen, bis alles zusammenhängt, plus einige für Rundwege
export function connect(map, rng, { loops = .2, maxClimb = 2 } = {}) {
  const N = map.n * map.n, lab = new Int32Array(N); let L = 0; map.heights();
  for (let s = 0; s < N; s++) if (map.walk(s) && !lab[s]) { const q = [s]; lab[s] = ++L; for (let k = 0; k < q.length; k++) for (let d = 1; d < 5; d++) { const j = map.nb(q[k], d); if (j >= 0 && !lab[j] && map.pass(q[k], d)) { lab[j] = L; q.push(j); } } }
  const par = [...Array(L + 1).keys()], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const lane = (t, d) => laneAt(map, t, d, maxClimb), build = l => buildLane(map, l);
  const cand = []; for (let i = 0; i < N; i++) for (let d = 1; d < 5; d++) { const l = lane(i, d); if (l) cand.push([i, d, l.k]); }
  rng.shuffle(cand).sort((a, b) => a[2] - b[2]); const placed = [];
  for (const pass of [0, 1]) for (const [t, d] of cand) { const l = lane(t, d); if (!l) continue; const a = find(lab[l.cells[l.k]]), b = find(lab[t]), x = t % map.n, z = t / map.n | 0;
    if (pass === 0 ? a === b : !(rng.chance(loops) && placed.every(p => Math.abs(p[0] - x) + Math.abs(p[1] - z) > 4))) continue;
    build(l); par[a] = b; placed.push([x, z]); if (rng.chance(.45)) for (const s of rng.shuffle(d < 3 ? [3, 4] : [1, 2])) { const t2 = map.nb(t, s), l2 = t2 >= 0 && map.lvl[t2] === map.lvl[t] && lane(t2, d); if (l2 && l2.k === l.k && l2.low === l.low) { build(l2); break; } } }
  return placed.length;
}
export function flood(map, start) { const dist = new Int32Array(map.n * map.n).fill(-1), from = new Int32Array(map.n * map.n).fill(-1), q = [start]; dist[start] = 0; for (let k = 0; k < q.length; k++) for (let d = 1; d < 5; d++) { const j = map.nb(q[k], d); if (j >= 0 && dist[j] < 0 && map.pass(q[k], d)) { dist[j] = dist[q[k]] + 1; from[j] = q[k]; q.push(j); } } return { dist, from, order: q }; }
function mainRegion(map) { const seen = new Uint8Array(map.n * map.n); let best = []; for (let i = 0; i < seen.length; i++) if (map.walk(i) && !seen[i]) { const o = flood(map, i).order; for (const j of o) seen[j] = 1; if (o.length > best.length) best = o; } return best; }
// Restflächen übernehmen die Höhe der erreichbaren Nachbarn. Danach ist jeder Boden erreichbar.
function absorb(map, main) { const inMain = new Uint8Array(map.n * map.n); for (const i of main) inMain[i] = 1; const q = main.filter(i => !map.ramp[i]); let fixed = 0; for (let k = 0; k < q.length; k++) for (let d = 1; d < 5; d++) { const j = map.nb(q[k], d); if (j >= 0 && map.walk(j) && !inMain[j]) { inMain[j] = 1; map.lvl[j] = map.lvl[q[k]]; map.ramp[j] = 0; q.push(j); fixed++; } } for (let i = 0; i < inMain.length; i++) if (map.walk(i) && !inMain[i]) { map.kind[i] = WALL; map.ramp[i] = 0; map.lvl[i] += 2; fixed++; } return fixed; }

// Findet Sackgassen: Teile, die nur über einen einzigen Übergang am Rest hängen
export function deadEnds(map) { const N = map.n * map.n, disc = new Int32Array(N), low = new Int32Array(N), comp = new Int32Array(N).fill(-1), st = []; let t = 0, C = 0; const cells = [];
  const dfs = (v, p) => { disc[v] = low[v] = ++t; st.push(v); for (let d = 1; d < 5; d++) { const w = map.nb(v, d); if (w < 0 || w === p || !map.pass(v, d)) continue; if (disc[w]) low[v] = Math.min(low[v], disc[w]); else { dfs(w, v); low[v] = Math.min(low[v], low[w]); } } if (low[v] === disc[v]) { const l = []; let w; do { w = st.pop(); comp[w] = C; l.push(w); } while (w !== v); cells.push(l); C++; } };
  for (let i = 0; i < N; i++) if (map.walk(i) && !disc[i]) dfs(i, -1); const deg = new Int32Array(C); for (let i = 0; i < N; i++) if (comp[i] >= 0) for (const d of [1, 3]) if (map.pass(i, d) && comp[map.nb(i, d)] !== comp[i]) { deg[comp[i]]++; deg[comp[map.nb(i, d)]]++; }
  const big = Math.max(0, ...cells.map(c => c.length)), tot = cells.reduce((a, c) => a + c.length, 0); return { comp, leaves: cells.filter((c, k) => deg[k] === 1 && c.length < big), loop: big / Math.max(1, tot) }; }
// Öffnet Sackgassen durch Rampe, Durchbruch oder Brücke. Kurze Stummel ohne Möglichkeit werden zugeschüttet.
function openDeadEnds(map, rng, keep) { const F = ['lvl', 'kind', 'ramp', 'lock', 'mat'], snap = () => F.map(k => map[k].slice()), back = s => F.forEach((k, i) => map[k].set(s[i])), skip = new Set(); let fixed = 0, D = deadEnds(map), size = mainRegion(map).length;
  for (let g = 0; g < 90; g++) { const leaf = D.leaves.filter(l => !skip.has(Math.min(...l))).sort((a, b) => a.length - b.length)[0]; if (!leaf) break; const id = Math.min(...leaf); if (rng.chance(keep)) { skip.add(id); continue; } const L = new Set(leaf), opt = [];
    for (const i of leaf) for (let d = 1; d < 5; d++) { if (!map.ramp[i]) { const mid = []; let j = map.nb(i, d); while (j >= 0 && !map.walk(j) && mid.length < 5) { mid.push(j); j = map.nb(j, d); } if (j >= 0 && mid.length && map.walk(j) && !L.has(j) && !map.ramp[j]) { const k = map.lvl[j] - map.lvl[i]; if (Math.abs(k) <= mid.length) opt.push({ c: mid.length * 2, f: () => mid.forEach((m, q) => { const up = Math.sign(k), done = Math.min(q, Math.abs(k)), rp = q < Math.abs(k); map.kind[m] = map.kind[m] === VOID ? BRIDGE : FLOOR; map.lvl[m] = map.lvl[i] + up * done - (rp && up < 0 ? 1 : 0); map.ramp[m] = rp ? (up > 0 ? d : OPP[d]) : 0; map.mat[m] = PATH; map.lock[m] = 1; }) }); } }
      const tops = [i]; for (let q = 1, c = i; q < 3; q++) { c = map.nb(c, d); if (c >= 0) tops.push(c); } for (const t of tops) { const l = laneAt(map, t, d); if (l && L.has(t) !== L.has(l.cells[l.k])) opt.push({ c: l.k + 1, f: () => buildLane(map, l) }); } }
    let ok = false; for (const o of rng.shuffle(opt).sort((a, b) => a.c - b.c).slice(0, 14)) { const s = snap(); o.f(); map.heights(); const E = deadEnds(map), z = mainRegion(map).length; if (z >= size && E.leaves.length < D.leaves.length) { D = E; size = z; fixed++; ok = true; break; } back(s); map.heights(); }
    if (!ok && leaf.length <= 3 && size > map.n * map.n * .12) { for (const i of leaf) { let m = map.lvl[i]; for (let d = 1; d < 5; d++) { const j = map.nb(i, d); if (j >= 0 && map.kind[j] === WALL) m = Math.max(m, map.lvl[j] - 1); } map.kind[i] = WALL; map.ramp[i] = 0; map.lvl[i] = m + 1; } map.heights(); D = deadEnds(map); size = mainRegion(map).length; ok = true; fixed++; } if (!ok) skip.add(id); }
  return fixed; }

export function generate(gen, seed, params = {}, { n = 22, chests = 1, totems = 1, boosts = 0, organic = 1, dead = .1, levelH = 5.5, tricks = 1 } = {}) {
  const t0 = performance.now(), p = {}; for (const q of gen.params) p[q.key] = params[q.key] ?? q.def; let best = null, tries = 0;
  for (let a = 0; a < 8; a++) { tries++; const rng = new Rng(`${seed}|${gen.id}|${n}|${a}`), map = new MapData(n, levelH); gen.build(map, rng, p);
    if (gen.join !== false) joinRegions(map, rng, 1); despeckle(map, gen.speck ?? 3); map.ramps = connect(map, rng, { loops: p.loops ?? .2 }); map.heights();
    const main = mainRegion(map), total = map.kind.reduce((s, k) => s + (k === FLOOR || k === BRIDGE), 0), share = main.length / Math.max(1, total), score = share * Math.min(1, main.length / (n * n * .2)); if (!best || score > best.score) best = { map, main, share, score, rng }; if (share > .8 && main.length > n * n * .16) break; }
  const { map, main, rng } = best; map.fixed = absorb(map, main); map.heights(); map.opened = openDeadEnds(map, rng.fork('sackgassen'), dead); absorb(map, mainRegion(map)); map.heights(new Noise(rng.fork('wellen')), (gen.undulate || 0) * Math.min(1.3, .3 + organic * .7), (gen.peak || 0) * organic); map.warp(new Noise(rng.fork('kanten')), (gen.jitter ?? .15) * organic, Math.min(1, (gen.relax ?? 1) * organic)); map.style = gen.built ? 'gebaut' : 'natur';
  // Start und Portal: zweimal der weiteste Punkt
  const cells = mainRegion(map); const far = s => { const f = flood(map, s); let b = s, bo = -1, bd = -1; for (const i of f.order) { if (f.dist[i] > bd) { bd = f.dist[i]; b = i; } if (map.open(i) && (bo < 0 || f.dist[i] > f.dist[bo])) bo = i; } return bo >= 0 && bo !== s && f.dist[bo] >= bd * .75 ? bo : b; };
  const spawn = far(rng.pick(cells)), portal = far(spawn), fl = flood(map, spawn); map.dist = fl.dist; map.spawn = spawn; map.portal = portal; map.route = []; map.road = !!gen.road; for (let c = portal; c >= 0; c = fl.from[c]) { map.route.push(c); if (gen.road && map.kind[c] === FLOOR) map.mat[c] = PATH; }
  // Kisten und Totems frei verteilt: beliebiger Punkt, beliebige Drehung, nur Abstand zu Kanten und zueinander
  const area = fl.order.length, m2 = area * 64, S = map.center(spawn), Q = map.center(portal); map.used = [{ x: S.x, z: S.z, r: 3 }, { x: Q.x, z: Q.z, r: 4 }]; map.gear = placeGear(map, rng.fork('tricks'), tricks); const pool = fl.order.filter(i => !map.ramp[i] && map.kind[i] === FLOOR), route = map.route.map(i => map.center(i));
  const scatter = (count, gap, clear, offRoute) => { const out = []; for (let t = 0; t < 5000 && out.length < count; t++) { const i = rng.pick(pool), p = map.point(i, rng.range(.05, .95), rng.range(.05, .95)), g = gap * (1 - t / 6000); if (map.used.some(u => Math.hypot(u.x - p.x, u.z - p.z) < Math.max(g, u.r + clear))) continue; if (offRoute && route.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.4)) continue; p.y = map.heightAt(p.x, p.z); let ok = true; for (let a = 0; a < 8 && ok; a++) { const h = map.heightAt(p.x + Math.cos(a * .785) * clear, p.z + Math.sin(a * .785) * clear); if (Math.abs(h - p.y) > .9) ok = false; } if (!ok) continue; map.used.push({ x: p.x, z: p.z, r: clear }); out.push({ ...p, i, rot: rng.range(0, 6.283) }); } return out; };
  map.totems = scatter(Math.round((2 + m2 / 5500) * totems), 24, 2.2, true).map((o, k) => ({ ...o, type: TOTEMS[(k + rng.int(0, 3)) % 4] })); map.chests = scatter(Math.round((4 + m2 / 2200) * chests), 13, 1.5, false).map((o, k) => ({ ...o, gold: k > 0 && rng.chance(.1) })); if (chests > 0) map.chests.push(...map.gear.chests); map.boosts = scatter(boosts, 16, 2.2, true);
  map.stats = { ms: performance.now() - t0, tries, area, floor: area / (n * n), reach: 1, fixed: map.fixed, ramps: map.ramps, route: fl.dist[portal] * 8, dead: deadEnds(map).leaves.length, loop: deadEnds(map).loop, opened: map.opened, share: best.share, levels: new Set(fl.order.map(i => map.lvl[i])).size };
  let ok = 0, tot = 0; for (let i = 0; i < n * n; i++) if (map.walk(i)) { tot++; if (fl.dist[i] >= 0) ok++; } map.stats.reach = ok / tot; map.rng = rng; return map;
}
