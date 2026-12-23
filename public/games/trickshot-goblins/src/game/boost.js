// Auswahl am Boost-Totem: Das Spiel steht still, drei Karten, eine nehmen. Maus, Tasten 1 bis 3 oder A/D und E.
// Die Maus bleibt gesperrt, der Zeiger wird selbst gezeichnet. So gibt es danach keine Wartezeit vom Browser.
import { text } from '../core/font.js'; import { frame, icon } from '../core/hud.js'; import { sfx } from '../core/audio.js'; import { BOOSTS, BOOST_RARITY, boostSum } from './run.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), OPEN = .3, CLOSE = .16;
export class BoostMenu {
  start(rar, options, owned) { Object.assign(this, { rar, options, t: 0, bye: 0, sel: -1, owned: options.map(o => boostSum(owned, o.id)), x: null, y: 0, mouse: false, lift: options.map(() => 0) }); }
  // Lage der Karten, gleich für Zeichnen und Maus
  cards(w, h) { const n = this.options.length, gap = 14, cw = Math.min(136, (w - 24 - gap * (n - 1)) / n) | 0, ch = Math.min(150, h - 110) | 0, x0 = (w - cw * n - gap * (n - 1)) / 2 | 0, y = (h - ch) / 2 + 8 | 0; return this.options.map((_, i) => ({ x: x0 + i * (cw + gap), y, w: cw, h: ch })); }
  pick(i) { if (i < 0 || this.bye || this.t < OPEN) return; this.sel = i; this.bye = .0001; sfx.take(); }
  aim(i) { if (i !== this.sel) { this.sel = i; if (i >= 0) sfx.click(); } }
  // Liefert die gewählte Karte, sobald das Menü zu ist, sonst null. k: Bildschirmpunkte je HUD-Punkt
  update(dt, inp, w, h, k) {
    this.t += dt; const n = this.options.length; this.lift = this.lift.map((v, i) => v + ((i === this.sel) - v) * Math.min(1, dt * 18));
    if (this.bye) return (this.bye += dt) >= CLOSE ? this.options[this.sel] : null;
    if (this.x === null) { this.x = w / 2; this.y = h - 24; }
    if (inp.dx || inp.dy) { this.mouse = true; this.x = clamp(this.x + inp.dx / k, 0, w - 2); this.y = clamp(this.y + inp.dy / k, 0, h - 2); this.aim(this.over(w, h)); }
    const step = (inp.hit('KeyD') || inp.hit('ArrowRight')) - (inp.hit('KeyA') || inp.hit('ArrowLeft')); if (step) { this.mouse = false; this.aim(this.sel < 0 ? (step > 0 ? 0 : n - 1) : (this.sel + step + n) % n); }
    for (let i = 0; i < n; i++) if (inp.hit('Digit' + (i + 1)) || inp.hit('Numpad' + (i + 1))) this.pick(i);
    if (inp.hit('Fire')) this.pick(this.over(w, h)); else if (inp.hit('KeyE') || inp.hit('Enter') || inp.hit('Space')) this.pick(this.sel);
    return null;
  }
  over(w, h) { return this.x === null ? -1 : this.cards(w, h).findIndex(c => this.x >= c.x - 4 && this.x < c.x + c.w + 4 && this.y >= c.y - 8 && this.y < c.y + c.h + 4); }
  draw(x, w, h) {
    const R = BOOST_RARITY[this.rar], out = clamp(this.bye / CLOSE), a = clamp(this.t * 8) * (1 - out), cx = w / 2 | 0, list = this.cards(w, h), top = list[0].y;
    x.globalAlpha = a * .68; x.fillStyle = '#0b0912'; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
    text(x, `${R.name} totem`, cx, top - 46, { s: 2, b: 1, align: .5, col: '#ffffff', col2: R.col, a }); text(x, 'Choose one boost for the whole run', cx, top - 24, { align: .5, a });
    list.forEach((c, i) => {
      const o = this.options[i], B = BOOSTS[o.id], u = clamp((this.t - i * .05) / .2), on = i === this.sel, y = Math.round(c.y + (1 - u) ** 3 * 40 - this.lift[i] * 5), m = c.x + c.w / 2 | 0, al = u * (1 - out) * (this.bye && !on ? .3 : 1); if (al <= 0) return;
      if (on) { x.globalAlpha = al; x.fillStyle = R.col; x.fillRect(c.x - 7, y - 7, c.w + 14, c.h + 14); }
      x.globalAlpha = al; frame(x, c.x, y, c.w, c.h, on ? '#16405c' : '#0a2436'); x.fillStyle = R.col; x.fillRect(c.x, y, c.w, 3);
      x.imageSmoothingEnabled = false; icon(x, o.id, m - 18, y + 14, 4);
      text(x, `+${o.v}${B.unit}`, m, y + 60, { s: 2, b: 1, align: .5, col: '#ffffff', col2: R.col, a: al }); text(x, B.name, m, y + 84, { align: .5, a: al });
      if (this.owned[i]) text(x, `Total +${this.owned[i] + o.v}${B.unit}`, m, y + 98, { align: .5, col: '#aeb6c4', col2: '#aeb6c4', a: al });
      text(x, String(i + 1), m, y + c.h - 16, { b: 1, align: .5, col: on ? '#fff27a' : '#8b90a0', col2: on ? '#ffd23c' : '#8b90a0', a: al }); });
    text(x, 'Click or press 1, 2, 3', cx, top + list[0].h + 18, { align: .5, col: '#c9d6ea', col2: '#aeb6c4', a });
    if (this.mouse && !this.bye) { const X = this.x | 0, Y = this.y | 0; for (const [c, d] of [['#120c18', 1], ['#ffffff', 0]]) { x.fillStyle = c; for (let i = 0; i < 9; i++) x.fillRect(X - d, Y + i - d, Math.min(i + 1, 10 - i + 2) + d * 2, 1 + d * 2); } }
    x.globalAlpha = 1;
  }
}
