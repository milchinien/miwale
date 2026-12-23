import { V, clamp } from './util.js';
import { MODS } from './mods.js';
import { TIER } from './looks.js';
import { label } from './events.js';
import { powerOf } from './bag.js';
import { sfx } from './audio.js';
import { fx } from './screenfx.js';
// Verkauf: rechts die Abrechnung (Grundwert, dann ein Aufschlag nach dem anderen), am Ende die Summe gross ueber dem Loch.
// Alles, was am Stueck im Loch landet, ist ein Verkauf. Die Schritte kommen aus reward() und hole.js, die Summe ist genau das ausgezahlte Geld.
const UPS = { rim: 'Hole', traitUp: 'Trait Upgrades', eventUp: 'Event Upgrades', hand: 'Hand Boost', value: 'Market Price', lining: 'Pipe', streak: 'Streak Bonus', bulk: 'Bulk Order', far: 'Trick Shot', jackpot: 'Jackpot!', twice: 'Paid Twice' }, HOT = { hand: '#ffffff', jackpot: '#ffd21f', twice: '#ffd21f', far: '#6cc8ff' };
const ORDER = ['rim', ...Object.keys(MODS), 'event', 'eventUp', 'traitUp', 'hand', 'value', 'lining', 'streak', 'bulk', 'jackpot', 'far', 'twice'], rank = k => ORDER.indexOf(k.startsWith('event:') ? 'event' : k), LUCK = k => MODS[k] || k.startsWith('event:') || k === 'hand' || k === 'jackpot' || k === 'far', FLAT = ['rim', 'streak'];
const COL = [[1, .89, .48], [1, .91, .77], [.48, .91, .37], [.36, .72, 1], [.81, .55, 1], [1, .78, .18], [1, 1, 1]], fmt = n => Math.round(n).toLocaleString('en-US'), xx = f => '×' + +f.toFixed(f < 10 ? 2 : 1), calm = matchMedia('(prefers-reduced-motion: reduce)');
const again = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
export class Sale {
  constructor(hole, har, cam, box, pop) { Object.assign(this, { hole, har, cam, box, pop }); this.queue = []; this.batch = this.run = null; this.popT = 0; hole.on.sold = (c, steps, total) => this.add(c, steps, total);
    box.innerHTML = '<div class="base"><span></span><b></b></div><div class="rows"></div><div class="total"><i></i><img src="assets/icons/coin.png" alt=""><b></b></div>'; [this.base, this.rows, this.total] = box.children; this.sumEl = this.total.querySelector('b'); pop.innerHTML = '<div><i></i><img src="assets/icons/coin.png" alt=""><b></b></div>'; this.num = pop.querySelector('b'); }
  get busy() { return this.hole.partner?.busy || this.hole.feeding || this.hole.eat.length > 0 || this.har.loose.some(l => l.sold && l.t < 3); }
  // steps: [Name, Wert danach] je Karotte, der erste ist der Grundwert
  add(c, steps, total) { const b = this.batch ??= { n: 0, base: 0, total: 0, luck: 1, keys: new Map() }; let prev = steps[0][1], luck = 1; b.n++; b.base += prev; b.total += total;
    for (const [k, v] of steps.slice(1)) { const f = prev ? v / prev : 1; if (Math.abs(v - prev) > 1e-6) { const r = b.keys.get(k) || { k, d: 0, n: 0, lo: f, hi: f }; r.d += v - prev; r.n++; r.lo = Math.min(r.lo, f); r.hi = Math.max(r.hi, f); b.keys.set(k, r); if (LUCK(k)) luck *= f; } prev = v; }
    b.luck = Math.max(b.luck, luck); if (!this.run) this.open(b); }
  // Kasten mit Grundwert, zaehlt schon mit, waehrend noch Karotten fallen
  open(b) { const { box, base } = this; if (this.shown !== b) { this.shown = b; this.rows.innerHTML = ''; box.className = 'p0'; box.style.setProperty('--s', 1); this.val = this.goal = 0; again(box, 'on'); } base.children[0].textContent = b.n > 1 ? `${b.n} carrots` : 'Carrot'; base.children[1].textContent = fmt(b.base); this.goal = b.base; }
  start(b) { this.open(b); const total = b.total, list = []; let cur = b.base, shown = Math.round(cur); for (const r of [...b.keys.values()].sort((x, y) => rank(x.k) - rank(y.k))) { cur += r.d; const d = Math.round(cur) - shown; if (d > 0) { shown += d; list.push({ ...r, plus: d, to: shown }); } }
    if (list.length) { const l = list.at(-1); l.plus += total - l.to; l.to = total; } const n = list.length, power = powerOf(b.luck) + (b.luck >= 12 ? 1 : 0), size = clamp(Math.log10(Math.max(1, total)) / 4.5);
    this.box.classList.toggle('many', n > 9); this.run = { b, list, total, size, i: 0, t: 0, power, level: clamp(Math.max(power, Math.floor(size * 5) - 1), 0, 6), gap: n ? clamp(2.4 / n, .13, .34) : .15, next: n ? .32 : .12, done: false }; }
  row(r, b) { const ev = r.k.startsWith('event:') && r.k.slice(6), el = document.createElement('div'), css = ev ? '#' + TIER[this.tierOf(ev)].color.toString(16).padStart(6, '0') : MODS[r.k]?.css || HOT[r.k] || '#d9a876', add = ev ? TIER[this.tierOf(ev)].mult : MODS[r.k]?.mult, f = add ? `+${Math.round((add - 1) * 100)}%` : !FLAT.includes(r.k) && r.hi - r.lo < .01 && r.hi > 1.004 ? xx(r.hi) : '';
    el.className = LUCK(r.k) ? 'luck' : ''; el.style.setProperty('--c', css); el.innerHTML = `<i></i><span>${ev ? label[ev] : MODS[r.k]?.n || UPS[r.k]}${r.n < b.n ? `<small>${r.n} of ${b.n}</small>` : ''}</span><em>${f}</em><b>+${fmt(r.plus)}</b>`; this.rows.append(el); }
  tierOf(ev) { return this.tiers?.[ev] ?? 1; }
  finish(r) { r.done = true; r.t = 0; const { box, pop, num, har } = this, l = r.level; this.goal = this.val = r.total; this.write(r.total); box.classList.add('done', 'p' + r.power); const len = fmt(r.total).length; box.style.setProperty('--s', Math.min(1 + .17 * r.power + .03 * Math.min(r.list.length, 10), Math.max(1, 13 / (len + 1)))); again(this.total, 'slam');
    num.textContent = num.dataset.n = '+' + fmt(r.total); pop.className = 'p' + l; this.edge = innerWidth - 40 - box.offsetWidth - (har.held.length ? parseFloat(box.style.getPropertyValue('--off')) * -1 || 0 : 0); this.wide = .62 * len + 1.7; this.z = Math.min(46 + 120 * r.size + 7 * l, (this.edge - 40) / this.wide / 1.15); pop.style.setProperty('--z', this.z + 'px'); again(pop, 'on'); this.popT = 1.5 + .28 * l;
    const at = this.anchor(); fx.sale(l, COL[l], at); sfx.sale(l); this.place(); if (l > 1 && this.seen && !calm.matches) this.coins([0, 0, 7, 13, 22, 32, 44][l], l); }
  // Muenzen spritzen aus der Zahl
  coins(n, l) { const { x, y } = this.seen; for (let i = 0; i < n; i++) { const c = new Image(); c.src = 'assets/icons/coin.png'; c.className = 'spray'; const s = 18 + Math.random() * (16 + 5 * l), dx = (Math.random() - .5) * (260 + 170 * l), h = 90 + Math.random() * (90 + 55 * l), rot = (Math.random() - .5) * 900, P = (X, Y, R) => `translate(${x + X}px, ${y + Y}px) rotate(${R}deg)`; c.style.width = s + 'px'; this.hud ??= this.box.parentNode; this.hud.append(c);
      c.animate([{ transform: P(0, 0, 0) + ' scale(.3)', easing: 'cubic-bezier(.15,.7,.45,1)' }, { transform: P(dx * .45, -h, rot * .45) + ' scale(1)', offset: .36, easing: 'cubic-bezier(.5,0,.85,.6)' }, { transform: P(dx, innerHeight - y + 60, rot) + ' scale(1)' }], { duration: 1100 + Math.random() * 700, delay: Math.random() * 40 * l, fill: 'backwards' }).onfinish = () => c.remove(); } }
  anchor() { return this.hole.site || this.hole.world(V(0, 1.2, 0)); }
  // Zahl haengt in der Welt ueber dem Loch, bleibt aber im Bild, solange man grob hinsieht
  place() { const w = this.anchor(), d = w.distanceTo(this.cam.position), p = w.clone().project(this.cam), front = p.z < 1; this.pop.style.visibility = front ? 'visible' : 'hidden'; this.seen = null; if (!front) return; const k = clamp(4.2 / d, .4, 1.15), x = Math.min(clamp(p.x * .5 + .5, -.3, 1.3) * innerWidth, this.edge - this.wide * this.z * k / 2), // nie unter die Abrechnung rutschen
      y = Math.max((.5 - p.y * .5) * innerHeight, 190 + .6 * k * this.z); // unter der Level-Meldung bleiben
    if (x > 0 && x < innerWidth && y < innerHeight) this.seen = { x, y }; this.pop.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(3)})`; }
  write(v) { const s = fmt(v); if (s !== this.txt) { this.txt = s; this.sumEl.textContent = this.sumEl.dataset.n = s; } }
  update(dt) { const { har, box } = this, r = this.run; if (this.batch && !this.busy) { const b = this.batch, q = this.queue.at(-1); this.batch = null; if (q) this.merge(q, b); else this.queue.push(b); }
    if (!r && this.queue.length) this.start(this.queue.shift());
    else if (r) { r.t += dt; if (!r.done && r.t >= r.next) { if (r.i < r.list.length) { const s = r.list[r.i++]; this.row(s, r.b); this.goal = s.to; box.style.setProperty('--s', 1 + .035 * r.i); again(this.total, 'bump'); const big = LUCK(s.k) ? s.hi : 1; sfx.tally(r.i, big); if (big >= 3) { fx.add('edge', Math.min(.45, .1 * big), { col: COL[powerOf(big)], hold: 0, rel: .3 }); fx.add('punch', Math.min(.4, .06 * big), { hold: 0, rel: .2 }); } r.next += r.i < r.list.length ? r.gap : .34; } else this.finish(r); }
      else if (r.done && r.t > (this.queue.length || this.batch ? .55 : 1.5 + .3 * r.level)) { this.run = null; if (!this.queue.length) { if (this.batch) this.open(this.batch); else { box.classList.remove('on'); this.shown = null; } } } }
    if (this.shown) { this.val += (this.goal - this.val) * (1 - Math.exp(-dt * 16)); if (Math.abs(this.goal - this.val) < .6) this.val = this.goal; this.write(this.val); }
    if (this.popT > 0) { this.place(); if ((this.popT -= dt) <= 0) this.pop.classList.remove('on'); else if (this.popT < .35) this.pop.classList.add('out'); }
    // neben den Karotten in der Hand stehen, sonst ganz rechts
    const on = !!this.shown, held = har.held.length, key = `${on}|${held}|${innerWidth}`; if (key !== this.key) { this.key = key; document.body.classList.toggle('selling', on && !held); if (on) { const bag = document.querySelector('#bag'); box.style.setProperty('--off', held ? -(bag.getBoundingClientRect().width + (bag.className ? 24 : 72)) / (box.currentCSSZoom || 1) + 'px' : '0px'); } } }
  merge(a, b) { a.n += b.n; a.base += b.base; a.total += b.total; a.luck = Math.max(a.luck, b.luck); for (const [k, r] of b.keys) { const o = a.keys.get(k); if (!o) a.keys.set(k, r); else { o.d += r.d; o.n += r.n; o.lo = Math.min(o.lo, r.lo); o.hi = Math.max(o.hi, r.hi); } } }
}
