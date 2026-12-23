// Liste der Spezialtreffer am rechten Rand. Jeder Buchstabe wird einzeln gezeichnet, dadurch sind alle Texteffekte frei kombinierbar.
import { textCanvas, textW, resFor, stamp } from '../core/font.js'; import { RAR, TRICKS } from './tricks.js';
const gap = fx => fx.length > 1 ? 1 : .3, wide = (ch, bold, fx) => (ch === ' ' ? 3 : textW(ch, { b: bold }) - 2) + gap(fx);
export const fancyW = (str, { s = 1, fx = [], bold = 0 } = {}) => [...str].reduce((n, ch) => n + wide(ch, bold, fx), 0) * s;
const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); }, hue = h => `hsl(${Math.floor((h - Math.floor(h)) * 24) * 15},100%,`;
const FIRE = [['#fff7b0', '#ffb01f'], ['#ffe25a', '#ff6a1c'], ['#ffc53d', '#ff3a1c'], ['#fff27a', '#ff8a1c']];
// Zeichnet einen Text mit Effekten. right: rechte Kante, t: Laufzeit, age: Zeit seit dem letzten Auslösen, k: Stärke (0 = ruhig)
export function fancy(x, str, right, y, { s = 1, fx = [], col, t = 0, age = 9, k = 1, a = 1, bold = 0 } = {}) {
  const has = new Set(k > .05 ? fx : []), w = fancyW(str, { s, fx, bold }), at = [], glyph = (ch, a, b, z) => textCanvas(ch, a, b, '#140a1e', bold, resFor(x, s * z)), x0 = right - w, H = 9 * s, band = t * 110 % (w + 90) - 20, tick = Math.floor(t * 18), slip = has.has('glitch') && rnd(Math.floor(t * 9), str.length) > .62;
  for (let i = 0, p = 0; i < str.length; i++) { at.push(p); p += wide(str[i], bold, fx) * s; } at.push(w);
  for (let pass = has.has('echo') ? 0 : 1; pass < 2; pass++) for (let i = 0; i < str.length; i++) { if (str[i] === ' ') continue; let dx = 0, dy = 0, sx = 1, z = 1, [c1, c2] = col; const px = at[i], adv = at[i + 1] - px;
    if (has.has('rainbow')) { const h = t * .55 - i * .055; c1 = hue(h) + '78%)'; c2 = hue(h + .06) + '56%)'; } if (has.has('fire')) [c1, c2] = FIRE[Math.floor(rnd(i, tick >> 1) * 4)];
    if (has.has('wave')) dy += Math.sin(t * 7 - i * .7) * 1.7 * k; if (has.has('bounce')) dy -= Math.max(0, Math.sin(t * 6 - i * .45)) * 3 * k; if (has.has('shake')) { dx += (rnd(i, tick) - .5) * 2.2 * k; dy += (rnd(tick, i) - .5) * 2.2 * k; }
    if (has.has('slant')) dx += Math.max(0, 1 - age * 5) * (12 + i * 2) * k; if (has.has('drop')) dy -= Math.max(0, 1 - (age - i * .02) * 6) * 16 * k; if (has.has('pulse') && Math.sin(t * 9) > .55) { c1 = '#ffffff'; dy -= .8 * k; } if (has.has('flip')) { const q = (t * 1.1 - i * .07) % 1.6; if (q > 0 && q < .5) sx = Math.cos(q * 12.566); }
    if (has.has('shine') && Math.abs(px - band) < 9 * s) { c1 = c2 = '#ffffff'; dy -= .8 * k; }
    const put = (c, X, Y, al) => { x.globalAlpha = al; const q = Math.max(.05, Math.abs(sx)); stamp(x, c, X + (adv - c.w * s * z * q) / 2, Y - (z - 1) * H / 2, s * z, q); }, X = x0 + px + dx, Y = y + dy;
    if (!pass) { const g = glyph(str[i], c2, c2, z); put(g, X + (4 + Math.sin(t * 5) * 1.5) * k, Y + 1, a * .28); put(g, X + 2 * k, Y, a * .4); continue; }
    if (slip) { const o = (1 + rnd(tick, 3) * 2) * k; put(glyph(str[i], '#36f0ff', '#36f0ff', z), X - o, Y, a * .7); put(glyph(str[i], '#ff2fd0', '#ff2fd0', z), X + o, Y, a * .7); }
    put(glyph(str[i], c1, c2, z), X, Y, a); }
  if (has.has('fire')) for (let i = 0; i < 7; i++) { const q = (t * 1.6 + rnd(i, 4)) % 1; x.globalAlpha = a * (1 - q); x.fillStyle = i % 2 ? '#ffb01f' : '#ff5a1c'; x.fillRect(Math.round(x0 + rnd(i, Math.floor(t * 1.6 + rnd(i, 4))) * w), Math.round(y + 2 - q * 8 * k), 1, 1); }
  if (has.has('sparkle')) for (let i = 0; i < 3; i++) { const u = t * 1.3 + i * .25, q = u % 1, n = Math.floor(u), X = Math.round(x0 + rnd(i, n) * w), Y = Math.round(y + (rnd(n, i + 9) > .5 ? 0 : H - 1)), r = q < .3 || q > .7 ? 1 : 2; x.globalAlpha = a; x.fillStyle = '#fff'; x.fillRect(X - r, Y, r * 2 + 1, 1); x.fillRect(X, Y - r, 1, r * 2 + 1); }
  x.globalAlpha = 1; return w; }
const pct = b => '+' + Math.round(b * 100) + '%', num = v => 'X' + v.toFixed(1);
export class TrickList {
  constructor() { this.l = []; this.m = 0; this.mt = 9; this.t = 0; }
  add({ list, mult }) { if (!list.length) return; this.m = mult; this.mt = 0; for (const o of this.l) o.now = false; for (const e of list) { const o = this.l.find(q => q.id === e.id); if (o) { o.b = e.b; o.age = 0; o.now = true; } else this.l.push({ ...e, now: true, age: 0, born: this.t, y: null }); } this.l.sort((a, b) => b.r - a.r || TRICKS[b.id].b - TRICKS[a.id].b); }
  clear() { this.l = []; this.mt = 9; }
  // Seltene Einträge stehen oben, größer, und bleiben länger. Gezeigt werden nur die besten vier des letzten Treffers. y0 und y1 begrenzen den Platz zwischen Kompass und Munition.
  draw(x, dt, W, y0, y1, k = 1) { this.t += dt; this.mt += dt; for (const e of this.l) e.age += dt; this.l = this.l.filter(e => e.age < 2.4 + e.r * .35); if (!this.l.length) return; const right = W - 9; let Y = y0 + 20;
    if (this.mt < 3) { const m = this.m, r = m < 1.35 ? 0 : m < 1.8 ? 1 : m < 2.6 ? 2 : m < 4 ? 3 : 4, z = 1.3 + r * .1 + Math.max(0, .12 - this.mt) * 5; fancy(x, num(m), right, y0 + 8 - 4.5 * z, { s: z, bold: 1, col: RAR[r].col, t: this.t, k, a: Math.min(1, (3 - this.mt) * 3), fx: [[], ['shine'], ['shine', 'wave'], ['shine', 'wave', 'sparkle'], ['rainbow', 'wave', 'shake', 'sparkle']][r] }); }
    this.l.filter(e => e.now).slice(0, 4).forEach(e => { if (Y > y1 - 9) return; const end = 2.4 + e.r * .35; e.y = e.y === null ? Y : e.y + (Y - e.y) * Math.min(1, dt * 16); const a = Math.min(1, (end - e.age) * 3, .2 + (this.t - e.born) * 10), pop = Math.max(0, 1 - e.age * 9), o = { t: this.t + e.r * 1.7, age: this.t - e.born, k, a, bold: e.r > 2 ? 1 : 0, col: pop > .5 ? ['#ffffff', '#ffffff'] : e.c || RAR[e.r].col, fx: e.fx }, slide = Math.max(0, 1 - (this.t - e.born) * 7) * 26 + pop * -3; const w = fancy(x, pct(e.b), right + slide, e.y, { ...o, fx: e.r > 3 ? e.fx.filter(f => f === 'rainbow' || f === 'fire') : [] }); fancy(x, e.n, right + slide - w - 5, e.y, o); Y += e.r > 2 ? 13 : 11; }); }
}
