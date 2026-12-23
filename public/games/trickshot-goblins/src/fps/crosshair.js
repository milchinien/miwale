// Fadenkreuz in der gewählten Form, Farbe und Größe. Das Menü zeichnet damit auch seine Vorschau.
export const CROSS = { kind: 'cross', col: '#ffffff', size: 1 };
const INK = '#140a1e';
export function crosshair(x, cx, cy, gap, hip, { kind, col, size } = CROSS) {
  if (kind === 'off') return;
  const bar = (a, b, w, h) => { x.fillStyle = INK; x.fillRect(a - 1, b - 1, w + 2, h + 2); x.fillStyle = col; x.fillRect(a, b, w, h); }, len = 3 + size, t = size > 2 ? 2 : 1, o = t >> 1;
  if (hip && kind === 'cross') { bar(cx - gap - len, cy - o, len, t); bar(cx + gap + 1, cy - o, len, t); bar(cx - o, cy - gap - len, t, len); bar(cx - o, cy + gap + 1, t, len); }
  if (hip && kind === 'circle') { const r = gap + 1 + size, pts = []; for (let i = 0; i < 48; i++) pts.push([Math.round(cx + Math.cos(i * .1309) * r), Math.round(cy + Math.sin(i * .1309) * r)]); x.fillStyle = INK; for (const [a, b] of pts) x.fillRect(a - 1, b - 1, t + 2, t + 2); x.fillStyle = col; for (const [a, b] of pts) x.fillRect(a, b, t, t); }
  if (kind === 'dot') bar(cx - (size >> 1), cy - (size >> 1), size, size); else { x.fillStyle = col; x.fillRect(cx, cy, 1, 1); }
}
