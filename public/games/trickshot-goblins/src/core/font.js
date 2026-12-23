// Schrift im Spielbild: Skranji (lib/skranji-*.ttf) mit Kontur und zweifarbiger Füllung, für HUD und Schilder.
// Maße sind logisch: Großbuchstaben 7 hoch, die Zeile 9. Gezeichnet wird in der echten Auflösung des Bildschirms.
const CAP = 740 / 1024, SIZE = 7 / CAP, PAD = 2, FACE = b => `${b ? 700 : 400} ${SIZE}px Skranji, sans-serif`, up = s => String(s).replace(/ß/g, 'ss').toUpperCase();
if (globalThis.document?.fonts) await Promise.all([400, 700].map(w => document.fonts.load(`${w} 16px Skranji`))).catch(() => {});
const cache = new Map(), wide = new Map(); let ruler;
// Breite eines Textes, dieselben Optionen wie text()
export function textW(str, { s = 1, b = 0 } = {}) { str = up(str); const k = (b ? 1 : 0) + str; let w = wide.get(k); if (w === undefined) { if (wide.size > 3000) wide.clear(); ruler ??= document.createElement('canvas').getContext('2d'); ruler.font = FACE(b); wide.set(k, w = ruler.measureText(str).width + 2); } return w * s; }
// Bricht einen Text in Zeilen um, die höchstens max breit sind
export function wrap(str, max, o) { const l = ['']; for (const word of String(str).split(' ')) { const t = l[l.length - 1] ? `${l[l.length - 1]} ${word}` : word; if (l[l.length - 1] && textW(t, o) > max) l.push(word); else l[l.length - 1] = t; } return l; }
// Fertiger Text als Bild. res: Bildpunkte je logischem Pixel. w: logische Breite samt Kontur
export function textCanvas(str, col = '#fff', col2 = col, out = '#140a1e', b = 0, res = 4) {
  str = up(str); const key = [str, col, col2, out, b ? 1 : 0, res].join('|'); let c = cache.get(key); if (c) return c; if (cache.size > 1500) cache.clear();
  c = document.createElement('canvas'); c.w = textW(str, { b }); c.res = res; c.width = Math.ceil((c.w + PAD * 2) * res); c.height = Math.ceil((9 + PAD * 2) * res);
  const x = c.getContext('2d'); x.scale(res, res); x.translate(PAD, PAD); x.font = FACE(b); x.lineJoin = 'round'; x.lineWidth = 2.2;
  // Kontur, nach unten etwas dicker, das gibt Gewicht
  if (out) { x.strokeStyle = x.fillStyle = out; x.strokeText(str, 1, 8); x.strokeText(str, 1, 8.6); }
  if (col === col2) x.fillStyle = col; else { const g = x.createLinearGradient(0, 1, 0, 8); g.addColorStop(.42, col); g.addColorStop(.62, col2); x.fillStyle = g; }
  x.fillText(str, 1, 8); cache.set(key, c); return c;
}
// Passende Auflösung für Größe s auf dieser Leinwand, in halben Stufen, damit wachsende Texte nicht jedes Bild neu entstehen
export const resFor = (ctx, s) => Math.max(1, Math.ceil(s * (ctx.canvas.k || 1) * 2 - .01) / 2);
// Bild aus textCanvas zeichnen, linke obere Ecke bei x, y. sx: waagerechte Stauchung
export function stamp(ctx, c, x, y, s = 1, sx = 1) { const k = s / c.res; ctx.imageSmoothingEnabled = Math.abs(k * (ctx.canvas.k || 1) - 1) > .001 || sx !== 1; ctx.drawImage(c, x - PAD * s * sx, y - PAD * s, c.width * k * sx, c.height * k); ctx.imageSmoothingEnabled = false; }
export function text(ctx, str, x, y, { s = 1, col, col2, out, align = 0, rot = 0, a = 1, b = 0 } = {}) {
  const c = textCanvas(str, col, col2, out, b, resFor(ctx, s)), w = c.w * s, k = ctx.canvas.k || 1, snap = v => Math.round(v * k) / k; ctx.globalAlpha = a;
  if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); stamp(ctx, c, -w * align, -4.5 * s, s); ctx.restore(); } else stamp(ctx, c, snap(x - w * align), snap(y), s);
  ctx.globalAlpha = 1; return w;
}
// HUD-Leinwand in voller Auflösung. Gerechnet wird weiter mit rund 300 logischen Pixeln Höhe: cv.w, cv.h. Die Mitte liegt genau in der Bildmitte.
export function fitHud(cv) {
  const k = Math.max(1, Math.round(innerHeight / 300)), d = Math.min(2, devicePixelRatio || 1), K = k * d, even = v => Math.ceil(v / k / 2) * 2; cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); cv.w = even(innerWidth); cv.h = even(innerHeight); cv.k = K;
  cv.getContext('2d').setTransform(K, 0, 0, K, Math.round((cv.width - cv.w * K) / 2), Math.round((cv.height - cv.h * K) / 2));
}
