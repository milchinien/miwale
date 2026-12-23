import { V, clamp } from './util.js';
import { arc } from './spots.js';
import { GLYPHS } from './glyphs.js';
// Kompass oben: ein Band, das mit dem Blick wandert, dazu Marken fuer das Loch und entdeckte Orte.
// Der Nordpol liegt mit Absicht weit weg vom Start (dort waere er direkt unter den Fuessen und jede Richtung hiesse Sueden)
const POLE = V(0, 0, -1), VIEW = 180, SPAN = 540, MAX = 6, DEG = 180 / Math.PI, LETTERS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const GLYPH = { home: 'house-line', burrow: 'rabbit', giant: 'carrot', meteor: 'meteor', ufo: 'flying-saucer', scare: 'bird', old: 'pipe', dish: 'broadcast' };
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180, icon = k => `<svg viewBox="0 0 256 256" aria-hidden="true"><path d="${GLYPHS[GLYPH[k]]}"/></svg>`;
export class Compass {
  constructor(el, player, hole, burrows, pois) {
    Object.assign(this, { el, pl: player, hole, burrows, pois, marks: new Map() }); let s = '';
    for (let a = -VIEW / 2; a <= 360 + VIEW / 2; a += 15) { const l = LETTERS[(a + 360) % 360]; s += `<${l ? 'b' : 'i'} style="left:${(a + VIEW / 2) / SPAN * 100}%"${l?.length === 1 ? ' class="main"' : ''}>${l || ''}</${l ? 'b' : 'i'}>`; }
    el.innerHTML = `<div class="band"><div class="strip">${s}</div></div><div class="marks"></div><div class="needle"></div><div class="aim"><b></b><span></span></div>`; [this.band, this.box, , this.aim] = el.children; this.strip = this.band.firstChild;
    const fit = () => { this.w = this.box.clientWidth; }; addEventListener('resize', fit); fit();
  }
  // Was gerade markiert wird: das Loch immer, freigelegte alte Loecher immer, sonst die naechsten entdeckten Orte, an denen noch etwas zu tun ist
  places() {
    const up = this.pl.up, home = { id: 'home', kind: 'home', name: 'Home Hole', up: this.hole.up, base: true }, list = [];
    for (const b of this.burrows.list) if (b.found) list.push({ id: b.id, kind: 'burrow', name: b.name, up: b.up });
    for (const p of this.pois.list) if (p.found && !(p.kind === 'giant' && p.state >= p.steps) && !(p.kind === 'dish' && p.state)) list.push({ id: p.id, kind: p.kind, name: p.name, up: p.up, base: p.kind === 'old' && p.state >= p.steps });
    for (const p of list) p.d = arc(p.up, up); home.d = arc(home.up, up); list.sort((a, b) => !!b.base - !!a.base || a.d - b.d);
    return [home, ...list.slice(0, MAX)];
  }
  mark(p) { let m = this.marks.get(p.id); if (m) return m; const el = document.createElement('div'); el.className = `mark ${p.kind}`; el.innerHTML = icon(p.kind) + (p.id === 'home' ? '<span></span>' : ''); this.box.append(el); m = { el, dist: el.querySelector('span') }; this.marks.set(p.id, m); return m; }
  update() {
    const { pl, w } = this, up = pl.up, n = POLE.clone().addScaledVector(up, -POLE.dot(up)).normalize(), e = n.clone().cross(up), bearing = v => Math.atan2(v.dot(e), v.dot(n)) * DEG;
    const look = V(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw)).applyQuaternion(pl.frame), head = (bearing(look) + 360) % 360, x = (-head / SPAN * 100).toFixed(3); if (x !== this.x) { this.x = x; this.strip.style.transform = `translateX(${x}%)`; }
    const list = this.places(), seen = new Set(); let best = null;
    for (const p of list) {
      const a = wrap(bearing(p.up.clone().addScaledVector(up, -p.up.dot(up))) - head), home = p.id === 'home', side = a / VIEW * 2, m = this.mark(p), show = p.d > (home ? .5 : 2) && (home || Math.abs(side) < .97); seen.add(p.id);
      const edge = home ? 1 - 88 / w : 1, at = clamp(side, -edge, edge), t = `translateX(${(at * w / 2).toFixed(1)}px)`, o = !show ? 0 : home ? 1 : clamp((.97 - Math.abs(side)) / .12).toFixed(2), out = home && at !== side ? Math.sign(side) : 0;
      if (t !== m.t) m.el.style.transform = m.t = t; if (o !== m.o) m.el.style.opacity = m.o = o; if (out !== m.out) { m.out = out; m.el.classList.toggle('toL', out < 0); m.el.classList.toggle('toR', out > 0); }
      if (p.base !== m.base) { m.base = p.base; m.el.classList.toggle('base', !!p.base); }
      if (m.dist) { const d = `${Math.round(p.d)} m`; if (d !== m.d) m.dist.textContent = m.d = d; }
      if (show && Math.abs(a) < 7 && (!best || Math.abs(a) < Math.abs(best.a))) best = { p, a };
    }
    // Liegen Marken uebereinander, ist die angeschaute oben, dann das Loch, dann die naechste
    list.forEach((p, i) => { const m = this.marks.get(p.id), z = p === best?.p ? 99 : 50 - i; if (z !== m.z) m.el.style.zIndex = m.z = z; });
    for (const [id, m] of this.marks) if (!seen.has(id)) { m.el.remove(); this.marks.delete(id); }
    // Name des Ortes, auf den man gerade schaut
    const key = best ? `${best.p.id}|${Math.round(best.p.d)}` : ''; if (key !== this.key) { this.key = key; this.aim.classList.toggle('on', !!best); if (best) { this.aim.children[0].textContent = best.p.name; this.aim.children[1].textContent = `${Math.round(best.p.d)} m`; } }
  }
}
