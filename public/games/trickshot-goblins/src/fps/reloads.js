// Nachladen als Zeitleiste pro Waffe, nach den echten Abläufen. Reine Daten und Rechnung, ohne Grafik.
// Maße am Modell in cm: [rechts, oben, vorn]. Drehungen [rx, ry, rz] im Bogenmaß: Mündung hoch, nach links, Rolle nach links.
// gun: Haltung der Waffe [t, x, y, z, rx, ry, rz] in Metern vor der Kamera
// L, R: linke und rechte Hand [t, Punkt oder 'rest', Drehung, Teil, an dem sich die Hand festhält]
// parts: Verschiebung und Drehung eines Teils [t, [..], [..], 'in' = fällt oder schnappt], show: Sichtbarkeit [t, 0|1]
// ev: [t, Ton, Ruck]   loops: Ende jeder einzelnen Patrone, close: ab hier wird geschlossen
export const PIVOT = { G17: { Magazine: [0, -8, 2], Old: [0, -8, 2] }, Eagle: { Magazine: [0, -9, 1.6], Old: [0, -9, 1.6] }, AWM: { Magazine: [0, -10, 42], Old: [0, -10, 42] }, AK47: { Magazine: [0, -4, 47], Old: [0, -4, 47] }, M249: { Cover: [0, 1.9, 54] }, MP5: { Handle: [0, 1.7, 61], Magazine: [0, -11, 44], Old: [0, -11, 44] }, Python: { Loader: [0, -.85, 5], Cylinder: [0, -.85, 6] }, Double: { Barrels: [0, -4, 44], Lever: [0, 0, 33] } };
export const PARENT = { Rounds: 'Magazine', Rod: 'Cylinder', Cases: 'Cylinder', Loader: 'Cylinder', Hull1: 'Barrels', Hull2: 'Barrels', Shell1: 'Barrels', Shell2: 'Barrels' };
// Nur beim Nachladen zu sehen
export const PROPS = ['Round', 'Shell', 'Loader', 'Clip', 'Shell1', 'Shell2', 'Old'];
const O = [0, 0, 0], REST = 'rest';

// Pistole: Magazin fällt frei heraus, das neue kommt schon hoch. Leer steht der Schlitten offen.
// a: Richtung des Magazinschachts [oben, vorn], hold: Griffpunkt am Magazinboden
function pistol({ a, hold, back, rack }, empty) {
  const d = (n, x = 0) => [x, -a[0] * n, -a[1] * n], A = [-.12, .235, .02, .3, .34, -.38], B = rack ? [-.13, .1, .0, .06, .2, .1] : [-.06, .04, .02, .12, .1, -.12], end = !empty ? 1.4 : rack ? 1.95 : 1.55;
  const c = { len: end, gun: [[0, ...O, ...O], [.24, ...A], [.86, ...A], [1.06, ...(empty ? B : [-.05, .03, .01, .1, .08, -.12])], ...(empty && rack ? [[1.5, ...B]] : []), [end, ...O, ...O]],
    L: [[0, REST], [.34, [-6, -36, -4], [.2, 0, 0]], [.8, hold, [.2, 0, 0], 'Magazine'], [.93, hold, [.2, 0, 0], 'Magazine']], R: [],
    parts: { Old: [[.1, O], [.22, d(9), [-.2, 0, 0]], [.36, [-13, -9, 3], [-2.6, 0, -1.2]], [.6, [-52, 4, 10], [-7, 0, -3.5]]], Magazine: [[.34, [-15, -36, 2], [-12.566, 0, 1]], [.56, [-8, -10, 0], [-4.5, 0, .4]], [.72, d(8), [.12, 0, 0]], [.83, d(9.4)], [.92, O, O, 'in']] },
    show: { Old: [[0, 1], [.6, 0]], Magazine: [[0, 0], [.34, 1]] }, ev: [[.1, 'magout', [0, -2, 7]], [.3, 'whoosh'], [.92, 'magin', [.5, 3.4, 0]]] };
  if (!empty) c.L.push([1.4, REST]);
  else if (rack) { // Schlitten von oben greifen, ganz zurückziehen, loslassen
    const g = [-.4, 2.5, 2.8], q = [.15, -1, 0]; c.L.push([1.2, g, q, 'Slide'], [1.4, g, q, 'Slide'], [1.5, [-1.5, 6, -4], q], [1.95, REST]);
    c.parts.Slide = [[0, [0, 0, -back]], [1.22, [0, 0, -back]], [1.36, [0, 0, -back - .9]], [1.4, [0, 0, -back - .9]], [1.46, O, O, 'in']]; c.ev.push([1.3, 'slideback'], [1.45, 'slide', [-1, -5, 0]]);
  } else { // Der linke Daumen drückt auf dem Weg in den Griff den Schlittenfang
    c.L.push([1.12, [-2.6, -3.2, 5.4], [0, 0, -.2]], [1.2, [-2.6, -3.8, 5.2], [0, 0, -.2]], [1.55, REST]); c.parts.Slide = [[0, [0, 0, -back]], [1.18, [0, 0, -back]], [1.24, O, O, 'in']]; c.ev.push([1.23, 'slide', [-.9, -4.5, 0]]);
  } return c;
}
// Colt Python: Trommel links heraus, Mündung hoch und Hülsen ausstoßen, Mündung runter, Schnelllader, Trommel zu
function revolver() {
  const open = [-4.5, -1.2, 0], hold = [-2.4, -4.6, 7.5], q = [.1, 0, -.35], up = [-.13, .02, .04, .92, .25, -.1], dn = [-.14, .13, .02, -.42, .18, -.12];
  return { len: 2.95, gun: [[0, ...O, ...O], [.28, -.12, .06, .04, .2, .28, -.25], [.52, ...up], [.92, ...up], [1.2, ...dn], [2.1, ...dn], [2.4, -.15, .12, .02, -.2, .16, -.55], [2.54, -.08, .06, .02, .1, .12, .3], [2.95, ...O, ...O]],
    L: [[0, REST], [.24, hold, q], [.4, [-5, -4.4, 7.5], q], [.56, [-4.5, -2, 19], q], [.66, [-4.5, -2.4, 15.6], q], [.78, [-4.5, -2, 19], q], [1.05, [-6.4, -5.2, 8], q], [2.14, [-6.4, -5.2, 8], q], [2.24, [-9.5, -3, 7], q], [2.42, [-9, -6, 7], q], [2.54, hold, q], [2.95, REST]],
    R: [[0, REST], [.9, REST], [1.3, [1.4, -1.6, -4], [.2, .7, 0], 'Loader'], [1.92, [1.4, -1.6, -4], [.2, .7, 0], 'Loader'], [2.1, [6, -14, -14]], [2.34, REST]],
    parts: { Cylinder: [[.22, O], [.4, open], [2.14, open], [2.42, open, [0, 0, 12.56637]], [2.54, O, [0, 0, 12.56637], 'in']], Rod: [[.56, O], [.66, [0, 0, -3.2]], [.78, O]], Cases: [[.58, O], [.66, [0, 0, -3.2]], [.98, [0, -3, -34], [-.3, 0, 0], 'in']],
      Loader: [[1.3, [9, -20, -18], [-.4, 0, 0]], [1.58, [.3, -.4, -9]], [1.72, [0, 0, -3.4]], [1.8, O], [1.86, O, [0, 0, .5]], [1.92, [0, 0, -4], [0, 0, .5]], [2.1, [6, -14, -14], [-.4, 0, .5]]], Rounds: [[1.3, [9, -20, -18], [-.4, 0, 0]], [1.58, [.3, -.4, -9]], [1.72, [0, 0, -3.4]], [1.8, O]] },
    show: { Loader: [[0, 0], [1.3, 1], [2.1, 0]], Rounds: [[0, 0], [1.3, 1]], Cases: [[0, 1], [.98, 0]] }, ev: [[.3, 'cylopen'], [.64, 'eject', [0, -3, 0]], [.95, 'cases'], [1.8, 'magin', [0, -1.5, 0]], [1.86, 'click'], [2.14, 'spin'], [2.53, 'cylclose', [0, 1, -8]]] };
}
// Haltungen der langen Waffen: MAG zeigt den Schacht, TOP den Verschluss von oben, SIDE die rechte Seite
const MAG = [-.13, .115, .08, .22, .22, -.34], TOP = [-.17, .035, .1, -.02, .2, .16], SIDE = [-.3, .06, .02, .1, -.22, .42];
// Magazin lösen, in die Tasche, neues holen. Gibt die Zeit zurück, zu der es sitzt.
function swapMag(c, t, { hold, out, seat, away = [-15, -42, -14], tilt = O, q = [.25, 0, 0] }, empty) {
  c.L.push([t + .26, hold, q, 'Old'], [t + .56, hold, q, 'Old'], [t + .82, [-16, -50, 28], q], [t + .98, hold, q, 'Magazine'], [t + 1.42, hold, q, 'Magazine']); const last = out.at(-1);
  c.parts.Old = [[t + .3, O], ...out.map(([d, p, r]) => [t + .3 + d, p, r]), [t + .9, [last[1][0] - 46, last[1][1] + 12, last[1][2] + 4], [last[2][0] + 5.5, 0, 4]]]; c.show.Old = [[0, 1], [t + .9, 0]]; c.show.Magazine = [[0, 0], [t + .92, 1]];
  c.parts.Magazine = [[t + .92, away, tilt], ...seat.map(([d, p, r, e]) => [t + 1.38 - d, p, r, e]), [t + 1.38, O]];
  c.show.Rounds = [[0, empty ? 0 : 1], [t + .76, 1]]; c.ev.push([t + .3, 'magout', [0, -2, 0]], [t + .52, 'whoosh', [0, 0, 6]], [t + 1.37, 'magin', [.4, 2.4, 1]]); return t + 1.38;
}
const clip = () => ({ gun: [[0, ...O, ...O]], L: [[0, REST]], R: [[0, REST]], parts: {}, show: {}, ev: [] });
const done = (c, t) => { c.gun.push([t, ...O, ...O]); c.L.push([t, REST]); c.R.push([t, REST]); c.len = t; return c; };
// AK: kein Verschlussfang. Magazin nach vorn ausklinken, vorn einhängen, nach hinten einrasten, dann durchladen
function ak(empty) {
  const c = clip(); c.gun.push([.26, ...MAG]); const t = swapMag(c, .06, { hold: [-1.4, -15.5, 47], out: [[.16, O, [.42, 0, 0]], [.24, [-1, -4, 2], [.5, 0, 0]]], seat: [[.3, [-1, -8, 3], [.62, 0, 0]], [.17, [0, -.6, .2], [.52, 0, 0]], [.12, O, [.46, 0, 0]]], tilt: [.5, 0, 0] }, empty);
  c.gun.push([t, ...MAG]); if (!empty) return done(c, t + .42);
  const g = [4.6, 2.6, 45], q = [.15, -1.05, 0], h = t + .38; c.gun.push([t + .3, ...SIDE], [h + .22, ...SIDE]); c.L.push([t + .2, [-1, 9, 44], q], [h, g, q, 'Handle'], [h + .16, g, q, 'Handle'], [h + .28, [2, 9, 34], q]);
  c.parts.Handle = [[h, O], [h + .14, [0, 0, -9.5]], [h + .17, [0, 0, -9.5]], [h + .23, O, O, 'in']]; c.ev.push([h + .08, 'boltback', [.5, 0, 0]], [h + .22, 'boltfwd', [-1.1, -4, 0]]); return done(c, h + .62);
}
// MP5: Hebel zurück und in die Raste, Magazinwechsel, Hebel herunterschlagen
function mp5(empty) {
  const c = clip(); let t = .04; const back = [0, 0, -9.5], up = [0, 0, -.75], g = [-4.6, 1, 61], q = [.1, -.5, 0];
  if (empty) { c.gun.push([.26, -.1, .05, .08, .12, -.05, -.24], [.56, -.1, .05, .08, .12, -.05, -.24]); c.L.push([.24, g, q, 'Handle'], [.56, g, q, 'Handle']); c.parts.Handle = [[.26, O], [.44, back], [.54, back, up]]; c.ev.push([.36, 'boltback', [.5, 0, 0]], [.54, 'click']); t = .58; }
  c.gun.push([t + .24, ...MAG]); const s = swapMag(c, t, { hold: [-1.2, -18, 44], out: [[.12, [0, -5, 0], O], [.2, [-.6, -11, 0], O]], seat: [[.28, [-.6, -12, 0], [.1, 0, 0]], [.17, [0, -7, 0], O], [.05, [0, -1, 0], O]] }, empty);
  c.gun.push([s, ...MAG]); if (!empty) return done(c, s + .42);
  c.gun.push([s + .24, -.1, .05, .08, .1, -.05, -.2], [s + .44, -.1, .05, .08, .1, -.05, -.2]); c.L.push([s + .27, [-3.5, 10.5, 52], [0, -.7, 0]], [s + .36, [-4.6, 3.2, 51.5], [0, -.7, 0]], [s + .46, [-7.5, -5, 52], [0, -.4, 0]]);
  c.parts.Handle.push([s + .33, back, up], [s + .37, back], [s + .43, O, O, 'in']); c.ev.push([s + .36, 'slap', [0, -3, -4]], [s + .43, 'boltfwd', [-1.1, -3, 0]]); return done(c, s + .82);
}
// Kammer öffnen und schließen: Die rechte Hand führt den Kammerstengel. lift: Hebewinkel, len: Weg in cm
const KNOB = [4.6, -4.9, 27.4];
const openBolt = (c, t, { f, lift, len }) => { const k = [KNOB[0], KNOB[1], KNOB[2] + f], q = [.2, 0, .25]; c.R.push([t + .14, k, q, 'Bolt'], [t + .42, k, q, 'Bolt']); c.parts.Bolt = [[t + .15, O], [t + .25, O, [0, 0, lift]], [t + .4, [0, 0, -len], [0, 0, lift]]]; c.ev.push([t + .22, 'boltup'], [t + .39, 'boltback', [.7, 0, 0]]); return t + .42; };
const closeBolt = (c, t, { f, lift, len }) => { const k = [KNOB[0], KNOB[1], KNOB[2] + f], q = [.2, 0, .25]; c.R.push([t, k, q, 'Bolt'], [t + .28, k, q, 'Bolt']); c.parts.Bolt.push([t + .02, [0, 0, -len], [0, 0, lift]], [t + .17, O, [0, 0, lift]], [t + .27, O]); c.ev.push([t + .16, 'boltfwd', [-.7, 0, 0]], [t + .26, 'boltdown', [0, 1, -1]]); return t + .28; };
const AI = { f: 0, lift: 1.047, len: 10.5 }, M70 = { f: 3, lift: 1.55, len: 10.5 };
function awm(empty) {
  const c = clip(); let t = 0; c.gun.push([.24, ...(empty ? [-.13, .02, .08, .04, .16, .1] : MAG)]); if (empty) { t = openBolt(c, .04, AI); c.gun.push([t, -.13, .02, .08, .04, .16, .1], [t + .26, ...MAG]); }
  const s = swapMag(c, t, { hold: [-1, -16, 41], out: [[.12, [0, -5, 0], O], [.2, [-.8, -11, -1], [.12, 0, 0]]], seat: [[.28, [-.8, -12, 0], [.12, 0, 0]], [.17, [0, -7, 0], O], [.05, [0, -1, 0], O]] }, empty); c.gun.push([s, ...MAG]); if (!empty) return done(c, s + .42);
  c.R.push([t + .2, REST], [s - .2, REST]); c.gun.push([s + .22, -.13, .02, .08, .04, .16, .1]); const e = closeBolt(c, s + .16, AI); c.gun.push([e, -.13, .02, .08, .04, .16, .1]); return done(c, e + .36);
}
// Repetieren nach dem Schuss
export function cycleBolt(id) {
  if (id === '870') { const c = clip(), k = [[.1, O], [.24, [0, 0, -9]], [.28, [0, 0, -9]], [.42, O]]; c.gun.push([.24, -.01, .01, .03, .06, .02, .05]); c.L.push([.05, REST, O, 'Pump'], [.43, REST, O, 'Pump']); c.parts = { Pump: k, Bolt: k }; c.ev = [[.2, 'boltback', [.6, 0, 0]], [.4, 'boltfwd', [-.6, 0, 0]]]; return done(c, .52); }
  const m = id === 'AWM' ? AI : id === 'Model 70' ? M70 : null; if (!m) return null; const c = clip(); c.ev = []; let t = openBolt(c, .02, m); t = closeBolt(c, t + .02, m); c.gun = [[0, ...O, ...O], [.24, -.02, .01, .03, .05, .03, .06], [t, -.02, .01, .03, .05, .03, .06]]; return done(c, t + .16); }
// Model 70: Kammer auf, Patronen einzeln von oben ins feste Magazin drücken, Kammer zu
function model70(n) {
  const c = clip(); c.gun.push([.26, ...TOP]); let t = openBolt(c, .04, M70); c.loops = []; const pouch = [15, -22, -16], g = [2.6, 3.4, 37.6], q = [.25, .55, .2]; c.parts.Round = []; c.show.Round = [[0, 0]];
  for (let i = 0; i < n; i++) { const a = t + .16; c.R.push([a, g, q, 'Round'], [a + .27, g, q, 'Round'], [a + .3, [g[0], g[1] - 2.6, g[2]], q]); c.parts.Round.push([a, pouch, [-.3, .3, 0]], [a + .11, [5, 5, -4], [-.2, .15, 0]], [a + .17, [.4, 3.6, -1], [-.12, 0, 0]], [a + .22, [0, 1.6, 0], O], [a + .3, [0, -2.6, 0], O], [a + .31, pouch, [-.3, .3, 0]]); c.show.Round.push([a, 1], [a + .3, 0]); c.ev.push([a + .29, 'round', [0, -1.2, 0]]); t = a + .32; c.loops.push(t); }
  c.close = t; t = closeBolt(c, t + .2, M70); c.gun.push([t, ...TOP]); return done(c, t + .36);
}
// M1 Garand: Nach dem letzten Schuss fliegt der Clip heraus und der Verschluss bleibt offen. Clip mit dem Daumen hineindrücken, Hand weg, Verschluss schnellt vor
function garand(empty) {
  const c = clip(), open = [0, 0, -9], rod = [4.6, 1.6, 45], q = [.2, 0, .3]; let t = 0; c.gun.push([.26, ...TOP]); c.show.Clip = [[0, 0]]; c.parts.Clip = [];
  if (empty) c.parts.Bolt = [[0, open]];
  else { // Angebrochener Clip: Verschluss halten, Cliphalter drücken, Rest springt heraus
    c.R.push([.2, rod, q, 'Bolt'], [.42, rod, q, 'Bolt'], [.58, [10, -5, 34], q], [.79, [14, -19.6, 24.5], q]); c.parts.Bolt = [[.2, O], [.38, open]]; c.show.Clip.push([.44, 1], [.76, 0]); c.parts.Clip.push([.5, O], [.62, [2, 12, -2], [.5, 0, -.4]], [.75, [9, 20, -8], [1.4, 0, -1.4]], [.77, [11, -24, -14]]); c.ev.push([.34, 'boltback'], [.5, 'ping']); t = .5; }
  const g = [3, 4.4, 38.5], h = [.25, .5, .2]; c.R.push([t + .32, g, h, 'Clip'], [t + 1.02, g, h, 'Clip'], [t + 1.14, [8, 9, 36], h]);
  c.parts.Clip.push([t + .32, [11, -24, -14]], [t + .62, [.3, 8.4, -.6], [-.1, 0, 0]], [t + .74, [0, 5.2, 0]], [t + .84, [0, 4.6, 0]], [t + 1.02, O]); c.show.Clip.push([t + .32, 1]);
  c.parts.Bolt.push([t + 1.1, open], [t + 1.17, O, O, 'in']); c.ev.push([t + .76, 'click'], [t + 1.01, 'magin', [0, -3, 0]], [t + 1.16, 'boltfwd', [-1.3, -4, 0]]); c.gun.push([t + 1.2, ...TOP]); return done(c, t + 1.62);
}
// Remington 870: Leer kommt die erste Patrone direkt ins Auswurffenster, der Rest von unten in das Röhrenmagazin
function pump(n, empty) {
  const c = clip(), g = [-2.4, -4, 41.4], q = [.15, 0, 0], UNDER = [-.12, .085, .1, .3, .2, -.62]; let t = .04; c.loops = []; c.parts.Shell = []; c.show.Shell = [[0, 0]]; c.ev = [];
  if (empty) {
    c.gun.push([.24, ...SIDE]); c.L.push([.1, REST, O, 'Pump'], [.28, REST, O, 'Pump']); c.parts.Pump = [[.08, O], [.26, [0, 0, -9]]]; c.parts.Bolt = [[.08, O], [.26, [0, 0, -9]]]; c.ev.push([.24, 'boltback', [.6, 0, 0]]);
    const o = [-.6, 3.6, 43.4], z = [.1, -.95, 0]; c.L.push([.56, o, z, 'Shell'], [.96, o, z, 'Shell'], [1.14, REST, O, 'Pump'], [1.3, REST, O, 'Pump']); c.show.Shell.push([.56, 1], [1.24, 0]); c.parts.Shell.push([.56, [-15, -24, -10]], [.76, [2, 9, -1], [0, 0, .2]], [.86, [3.2, 3.4, 0]], [.95, O], [1.24, O]);
    c.parts.Pump.push([1.14, [0, 0, -9]], [1.27, O]); c.parts.Bolt.push([1.14, [0, 0, -9]], [1.27, O]); c.ev.push([.94, 'round'], [1.26, 'boltfwd', [-.7, 0, 0]]); c.gun.push([1.28, ...SIDE]); t = 1.32; c.loops.push(t); n--;
  }
  if (n > 0) c.gun.push([t + .26, ...UNDER]);
  for (let i = 0; i < n; i++) { const a = t + .18; c.L.push([a, g, q, 'Shell'], [a + .26, g, q, 'Shell'], [a + .29, [g[0], g[1] - 3, g[2] + 5], q]); c.show.Shell.push([a, 1], [a + .29, 0]); c.parts.Shell.push([a, [-13, -26, -16], [.3, 0, 0]], [a + .15, [-.6, -8, -5], [.2, 0, 0]], [a + .21, [0, -4.4, -2]], [a + .29, [0, -3, 5]], [a + .295, [-13, -26, -16], [.3, 0, 0]]); c.ev.push([a + .27, 'shell', [-.25, -1.4, 0]]); t = a + .3; c.loops.push(t); }
  c.close = t; if (n > 0) c.gun.push([t, ...UNDER]); return done(c, t + .42);
}
// Doppelflinte: Hebel zur Seite, Läufe kippen, Hülsen springen heraus, zwei neue Patronen, zuklappen
function breakOpen(n) {
  const c = clip(), dn = [-.62, 0, 0], P = [-.17, .08, .1, .08, .16, .2], two = n > 1, S = two ? ['Shell1', 'Shell2'] : ['Shell2'], hand = [two ? 1.6 : -.6, -1, 39.6], fore = REST; c.gun.push([.28, ...P], [1.6, ...P], [1.78, -.09, .02, .06, .05, .1, .05]);
  c.L.push([.1, fore, O, 'Barrels'], [1.78, fore, O, 'Barrels']); c.parts.Lever = [[.06, O], [.16, O, [0, -.42, 0]], [1.68, O, [0, -.42, 0]], [1.76, O]]; c.parts.Barrels = [[.16, O], [.36, O, dn], [1.54, O, dn], [1.74, O, O, 'in']];
  for (const i of two ? [1, 2] : [2]) { const s = i === 1 ? 1 : -1; c.parts['Hull' + i] = [[.36, O], [.46, [s * .4, .6, -9]], [.72, [s * 5, 4, -24], [2.4, 0, s], 'in']]; c.show['Hull' + i] = [[0, 1], [.7, 0]]; }
  for (const s of S) { c.parts[s] = [[.82, [13, -32, -12], [.5, 0, 0]], [.98, [7, -13, -12], [.25, 0, 0]], [1.12, [.2, .6, -10], [.05, 0, 0]], [1.2, [0, 0, -6.5]], [1.34, O]]; c.show[s] = [[0, 0], [.82, 1]]; }
  c.R.push([.2, REST], [.44, REST], [.82, hand, [.1, .5, 0], S.at(-1)], [1.36, hand, [.1, .5, 0], S.at(-1)], [1.74, REST]); c.ev.push([.15, 'click'], [.34, 'breakopen', [0, -2, 0]], [.4, 'eject'], [.7, 'cases'], [1.33, 'shell'], [1.73, 'breakclose', [-.6, 5, 0]]); return done(c, 2.15);
}
// M249: spannen, Deckel auf, Gurtkasten wechseln, Gurt einlegen, Deckel zu
function saw(empty) {
  const c = clip(), Q = [-.15, .0, .1, .1, .2, .12], lid = [-1.75, 0, 0], g = [6, -1, 47.5]; let t = .06; c.gun.push([.28, ...Q]);
  if (empty) { c.R.push([.26, g, [.1, 0, .3], 'Handle'], [.66, g, [.1, 0, .3], 'Handle'], [.98, REST]); c.parts.Handle = [[.28, O], [.44, [0, 0, -10]], [.5, [0, 0, -10]], [.64, O]]; c.ev.push([.42, 'boltback', [.7, 0, 0]], [.63, 'click']); t = .62; }
  const top = [-2.5, 5.6, 35], q = [.1, -.9, 0]; c.L.push([t + .24, top, q, 'Cover'], [t + .52, top, q, 'Cover']); c.parts.Cover = [[t + .26, O], [t + .52, O, lid]]; c.ev.push([t + .28, 'click'], [t + .5, 'cover', [0, -1, 0]]);
  const m = t + .52, h = [-3, -20, 43], away = [-22, -34, -8], v = [.2, 0, 0], u = [[m + .26, O], [m + .38, [-1, -6, 0]], [m + .6, away], [m + .7, away], [m + 1, [-1, -7, 0]], [m + 1.12, O]];
  c.gun.push([m, ...Q], [m + .26, ...MAG], [m + 1.14, ...MAG], [m + 1.4, ...Q]); c.L.push([m + .24, h, v, 'Magazine'], [m + 1.14, h, v, 'Magazine']); c.parts.Magazine = u; c.ev.push([m + .28, 'magout'], [m + 1.11, 'magin', [0, 2.5, 1.5]]);
  const b = m + 1.14, s = [-5.4, 3.8, 41.5]; c.parts.Belt = [[m + .26, O], [m + .38, [-1, -6, 0]], [m + .6, away], [m + .7, away], [m + 1, [-4, -9, 0], [0, 0, .5]], [m + 1.12, [-2.6, -2.2, 0], [0, 0, .5]], [b + .26, [-2.6, -2.2, 0], [0, 0, .5]], [b + .44, [-.6, 2.4, 0], [0, 0, .2]], [b + .58, O]]; c.show.Belt = [[0, empty ? 0 : 1], [m + .64, 1]];
  c.L.push([b + .26, s, q, 'Belt'], [b + .6, s, q, 'Belt'], [b + .82, top, q, 'Cover'], [b + 1.06, top, q, 'Cover'], [b + 1.14, [-2.5, 6.6, 35], q]); c.ev.push([b + .57, 'belt'], [b + 1.05, 'coverclose', [0, 4, 0]]); c.parts.Cover.push([b + .84, O, lid], [b + 1.06, O, O, 'in']); c.gun.push([b + 1.08, ...Q]); return done(c, b + 1.55);
}
// Passende Zeitleiste: missing = fehlende Schüsse, empty = leergeschossen
// Angabe zum Schluss: [Umdrehungen um rx, um rz, Dauer, Höhe, nach vorn]. Ab c.ready ist die Waffe schussbereit, der Rest ist nur Show.
const FLAIR = { G17: [1, 0, .46, .03, 0], Eagle: [-1, 0, .52, .04, 0], Python: [2, 0, .68, .04, 0], MP5: [1, 0, .5, .06, .16], AK47: [0, 1, .48, .09, .26], Garand: [0, -1, .48, .09, .26], 'Model 70': [0, 1, .48, .09, .26], AWM: [0, -1, .54, .09, .26], 870: [1, 0, .58, .07, .32], Double: [-1, 0, .56, .07, .32], M249: [0, 0, .34, .09, 0] };
const flair = (c, id, t) => { const [x, z, d, h, f] = FLAIR[id]; c.spin = { t, d, x, z, h, f }; if (x || z) c.ev.push([t + .01, 'whoosh']); c.ev.push([t + d, 'catch', [.6, 3, x || z ? -4 : 5]]); };
export function drawClip(id) { const c = { len: .5, gun: [[0, ...O, ...O], [.5, ...O, ...O]], L: [[0, [-14, -34, 10]], [.2, [-14, -34, 10]], [.46, REST]], R: [], parts: {}, show: {}, ev: [], flair: true }; if (id === 'M249') c.L = []; flair(c, id, .02); c.len = c.spin.t + c.spin.d + .06; if (c.L.length) c.L.at(-1)[0] = c.len; return c; }
export function reloadClip(id, missing, empty) {
  const c = baseClip(id, missing, empty), t = Math.max(...c.ev.map(e => e[0])) + .06; c.ready = t; flair(c, id, t); c.len = Math.max(c.len, t + c.spin.d + .08);
  for (const k of [c.gun, c.L, c.R]) if (k.length) { while (k.length > 1 && k.at(-2)[0] >= t) k.splice(-2, 1); k.at(-1)[0] = k === c.gun ? Math.min(c.len - .12, t + .2) : k === c.R ? t + .14 : c.len; }
  // Beim Wirbeln gibt die linke Hand die Waffe frei und fängt sie wieder
  if (c.L.length > 1 && (c.spin.x || c.spin.z)) { const g = id in { G17: 1, Eagle: 1, Python: 1 } ? [-13, -16, 4] : [-13, -13, 42]; c.L.splice(-1, 0, [t + c.spin.d * .35, g, [.1, -.3, 0]], [t + c.spin.d * .7, g, [.1, -.3, 0]]); }
  return c;
}
function baseClip(id, missing, empty) {
  switch (id) {
    case 'G17': return pistol({ a: [.956, .294], hold: [0, -14.2, .2], back: 3.5 }, empty);
    case 'Eagle': return pistol({ a: [.97, .243], hold: [0, -16.8, -.4], back: 3.5, rack: true }, empty);
    case 'Python': return revolver(); case 'MP5': return mp5(empty); case 'AK47': return ak(empty); case 'AWM': return awm(empty);
    case 'Model 70': return model70(missing); case 'Garand': return garand(empty); case '870': return pump(missing, empty); case 'Double': return breakOpen(missing); default: return saw(empty);
  }
}
// Kurve durch alle Punkte ohne Überschwingen (monotone kubische Hermite). get(i) liefert den Wert des i-ten Punkts.
export function curve(keys, t, get) {
  const n = keys.length; if (t <= keys[0][0]) return get(0); if (t >= keys[n - 1][0]) return get(n - 1); let i = 0; while (keys[i + 1][0] <= t) i++;
  const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, a = get(i), b = get(i + 1); if (keys[i + 1].at(-1) === 'in') return a.map((v, k) => v + (b[k] - v) * u * u);
  const p = i ? get(i - 1) : null, q = i + 2 < n && keys[i + 2].at(-1) !== 'in' ? get(i + 2) : null, hp = i ? keys[i][0] - keys[i - 1][0] : 1, hq = q ? keys[i + 2][0] - keys[i + 1][0] : 1, slope = (x, y) => x * y <= 0 ? 0 : 2 * x * y / (x + y);
  return a.map((v, k) => { const d = (b[k] - v) / h, m0 = p ? slope((v - p[k]) / hp, d) : 0, m1 = q ? slope(d, (q[k] - b[k]) / hq) : 0, u2 = u * u, u3 = u2 * u; return v * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2); });
}
export const shown = (keys, t) => { let v = keys[0][1]; for (const k of keys) if (k[0] <= t) v = k[1]; return !!v; };
