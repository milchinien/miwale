// Aleator – Jonny und das Tutorial (neue Fassung aus der Unreal-Version, Spec-Anhang H).
// Kurz und knackig: Warm-up (Ziel 150) -> ein Shop -> Showdown gegen eine Tutorial-Frost (Ziel 300), etwa 4-5 Minuten.
// Der Ablauf ist zielbasiert (data/jonny/tutorial.json, "beats"): jede Station hat ein Ziel, der Spieler darf trotzdem
// alles tun. Jonny reagiert auf Abweichungen nie wütend (tutorial_reactions.json), zählt sie aber unsichtbar für die
// Abschlusskarte ("What you learned") und die Geheimnisse teacher_pet / free_spirit. Die Würfel lenkt der Rig Director:
// er baut die Hand der Lektion aus dem, was der Spieler hält. Verlieren kann man nicht (Jonny schenkt eine Hand).
//
// Außerdem hier: Jonnys Sprechblase für das ganze Spiel (makeLine/tickLine/drawSpeech) mit Wort-Effekten und
// Stimmungswechseln mitten im Satz ({@mood}), und das Porträt (jonny-art.js; altes 64-px-Porträt als Ersatz).
//
// Textauszeichnung: {flags|Text}. Flags: s = zittern, w = wellen, d = durchhängen, b = groß, r = rot,
// q = leise, g = Begriff (gold), c = Pips (blau), m = Power (rot), p = pulsieren. {@mood} wechselt die Stimmung.
(() => {
  'use strict';

  window.WGTutorial = function (K) {
    const { S, eng, UI, P, R, B } = K;
    const sfx = (n, o) => K.sfx(n, o);
    const JD = window.WG_JONNY_DATA || null;
    const TD = JD ? JD.tutorial : null, RD = JD ? JD.reactions : null;

    // ── Plätze ────────────────────────────────────────────────────────────
    const TIP = { x: 196, y: 578, w: 800, h: 120 };      // Sprechblase
    const FACE = { x: 40, y: 568, s: 2 };                // Porträt (64 px × s = 128)
    const MODAL_FACE = { x: 196, y: 170, s: 4 };         // Angebot: großes Porträt (256)
    const MODAL_BOX = { x: 492, y: 200, w: 560, h: 150 };
    // Handy: Plätze, Knöpfe und Schriftgröße kommen aus dem Layout (ui/layout-mobile.js, L.tut)
    const MOB = !!K.mobile;
    const LT = () => (MOB && K.L() && K.L().tut) || null;
    const faceBox = () => (LT() ? LT().face : FACE);
    const FONT_K = () => (LT() ? LT().font : 1) * (K.textScale ? K.textScale() : 1);
    const dim = (ctx, a) => { if (K.dim) K.dim(ctx, a); else { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fillRect(0, 0, 1280, 720); ctx.restore(); } };
    // Wörter je Eingabe (H §3.9): auf dem Handy wird getippt statt geklickt
    const adapt = (text) => (MOB && TD ? TD.wording.touch.reduce((t, [a, b]) => t.split(a).join(b), text) : text);

    // ── Text: Auszeichnung zerlegen ───────────────────────────────────────
    // Ergebnis: Wörter (mit Flags) und die Stimmungswechsel (Zeichenposition -> Stimmung)
    function parse(text) {
      const words = [], moodAt = [];
      let chars = 0;
      const re = /\{@([a-z_]+)\}|\{([a-z]+)\|([^}]*)\}|([^{]+)|(\{)/g;
      let m;
      while ((m = re.exec(text))) {
        if (m[1]) { moodAt.push([chars, m[1]]); continue; }
        const flags = m[2] || '', body = m[2] !== undefined ? m[3] : m[4] || m[5];
        body.split(/(\s+)/).forEach((w) => { if (w) { words.push({ t: w, f: flags, space: !w.trim() }); chars += w.length; } });
      }
      return { words, moodAt, chars };
    }
    const plainLen = (text) => parse(text).chars;

    // ── Jonny zeichnen: 64×64-Pixel-Porträt im Comic-Stil (dicke Konturen) ─────────────
    // Längere braune Haare mit Seitenscheitel, dicke eckige Brille mit großen ovalen Augen, rosige Knollennase,
    // schiefes Zahn-Grinsen und kurzer Bart am Kiefer. Varianten (Stimmung, Mund, Blinzeln, Blick) werden zwischengespeichert.
    const N = 64;
    const cache = new Map();
    let g = null;
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // gefüllte Ellipse; pred(x, y) kann einzelne Pixel ausschließen
    function ell(cx, cy, rx, ry, c, pred) {
      g.fillStyle = c;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1 && (!pred || pred(x, y))) g.fillRect(x, y, 1, 1);
        }
      }
    }
    const inEll = (x, y, cx, cy, rx, ry) => { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; return dx * dx + dy * dy <= 1; };
    // Linie aus Punkten (Brauen, Haarsträhnen)
    function line(pts, c, w = 1) {
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let i = 0; i <= n; i++) px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, c);
      }
    }
    const FACES = {
      neutral: { brow: 'flat', eyes: 'open', mouth: 'grin' },
      happy: { brow: 'up', eyes: 'happy', mouth: 'grin', fx: 'sparkle' },
      excited: { brow: 'up', eyes: 'wide', mouth: 'open', fx: 'sparkle', bounce: true },
      smug: { brow: 'raised', eyes: 'half', look: [2, 0], mouth: 'smirk' },
      nervous: { brow: 'worried', eyes: 'open', mouth: 'wobbly', fx: 'sweat', tremble: 1 },
      paranoid: { brow: 'worried', eyes: 'small', mouth: 'flat', fx: 'sweat', tremble: 1, dart: true },
      annoyed: { brow: 'low', eyes: 'half', mouth: 'flat', fx: 'tick' },
      angry: { brow: 'angry', eyes: 'angry', mouth: 'frown', fx: 'vein', blush: true, shake: 2 },
      furious: { brow: 'angry', eyes: 'small', mouth: 'teeth', fx: 'steam', red: true, shake: 4 },
      disappointed: { brow: 'sad', eyes: 'half', look: [0, 2], mouth: 'frown', fx: 'cloud' },
      bored: { brow: 'flat', eyes: 'sleepy', look: [2, 0], mouth: 'flat', fx: 'zzz' },
      shocked: { brow: 'up', eyes: 'wide', mouth: 'O', fx: 'bang' },
      fourth: { brow: 'flat', eyes: 'stare', mouth: 'smile' },
    };
    // neue Stimmungen (jonny_moods.json) auf die alten Gesichter abbilden
    const OLD_MOOD = { hopeful: 'happy', starstruck: 'excited', gasp: 'shocked', proud: 'happy', sad: 'disappointed', thinking: 'smug', confused: 'nervous', sheepish: 'nervous', laughing: 'excited', delighted: 'happy', worried: 'nervous', grumpy: 'annoyed', sleepy: 'bored' };
    const O = '#16111A', HAIR = '#8A5A2E', HAIR_D = '#5C3819', HAIR_L = '#A97A44', BEARD = '#74481F';
    const LENS = '#ECF6FB', LENS_D = '#C9DDE9', MOUTH = '#4A1A1A';

    function paintJonny(mood, open, blink, lx, head) {
      const key = mood + '|' + open + '|' + blink + '|' + lx + '|' + !!head;
      if (cache.has(key)) return cache.get(key);
      const c = document.createElement('canvas'); c.width = c.height = N;
      g = c.getContext('2d');
      const f = FACES[mood] || FACES.neutral;
      const SKIN = f.red ? '#F4A28A' : '#F6D2B6', SKIN_D = f.red ? '#DE806C' : '#E8B596';
      const ly = (f.look || [0, 0])[1];

      // Hemd (senfgelb) mit Kragen und Stifteschutz
      if (!head) {   // ohne Hemd: nur der Kopf (schwebender Jonny im Hintergrund)
        px(4, 57, 56, 7, O); px(5, 58, 54, 6, '#E7B23C'); px(5, 58, 54, 1, '#F3CB62');
        px(22, 55, 20, 4, SKIN_D);
        line([[20, 56], [26, 61], [31, 57]], O); line([[44, 56], [38, 61], [33, 57]], O);
        px(21, 57, 5, 3, '#FFFFFF'); px(38, 57, 5, 3, '#FFFFFF');
        px(9, 60, 8, 4, '#FFFFFF'); px(10, 58, 1, 3, '#2F6FD0'); px(12, 58, 1, 3, '#C2312A'); px(14, 59, 1, 2, '#2E8B57');
      }

      // Kopf etwas höher setzen, damit Hals, Bart und Kragen Platz haben
      g.save(); g.translate(0, -3);
      // Haare hinten (Volumen bis über die Ohren)
      ell(32, 25, 26, 23, O);
      ell(32, 25, 25, 22, HAIR);
      // Ohren
      [[10, 37], [54, 37]].forEach(([x, y]) => { ell(x, y, 4.5, 5.5, O); ell(x, y, 3.5, 4.5, SKIN); px(Math.round(x) - 1, y - 1, 2, 3, SKIN_D); });
      // Gesicht
      ell(32, 37.5, 20, 23.5, O);
      ell(32, 37.5, 19, 22.5, SKIN);
      // Kinnbart: kurzer, zerzauster Streifen ganz unten am Kinn (Haut zwischen Mund und Bart bleibt frei)
      const jag = (x) => ((x * 7) % 5 === 0 ? -1 : (x * 3) % 4 === 0 ? 1 : 0);
      ell(32, 37.5, 19, 22.5, BEARD, (x, y) => x >= 19 && x <= 44 && y >= 55 + jag(x));
      ell(31.5, 59.5, 11.5, 3.6, O, (x, y) => y >= 60);
      ell(31.5, 59.5, 10.5, 2.6, BEARD, (x, y) => y >= 60);
      for (let x = 22; x <= 41; x += 3) { const d = 62 + (x % 2); px(x, d - 1, 1, 1, BEARD); px(x, d, 1, 1, O); }
      px(26, 58, 1, 2, '#5C3517'); px(33, 58, 1, 2, '#5C3517');
      // Haaransatz mit Seitenscheitel: links höher, rechts fällt die Strähne tiefer
      const hl = (x) => 17 + Math.round(2.5 * Math.sin((x - 6) / 8)) + (x > 38 ? Math.round((x - 38) * 0.32) : 0);
      ell(32, 37, 19, 22, HAIR, (x, y) => y < hl(x) || ((x < 15 || x > 49) && y < 31));
      for (let x = 15; x <= 49; x++) { const y = hl(x); if (inEll(x, y, 32, 37, 19, 22)) px(x, y, 1, 1, HAIR_D); }
      // Strähnen und Glanz
      line([[18, 9], [24, 13], [29, 17]], HAIR_D); line([[33, 5], [40, 10], [44, 16]], HAIR_D); line([[46, 9], [51, 15], [53, 22]], HAIR_D);
      line([[12, 18], [11, 26], [12, 31]], HAIR_D); line([[24, 6], [31, 5], [37, 6]], HAIR_L); line([[20, 9], [26, 7]], HAIR_L);

      // Augenbrauen (dick, braun)
      const BROWS = {
        flat: [[[16, 22], [21, 21], [28, 22]], [[36, 22], [43, 21], [48, 22]]],
        up: [[[16, 20], [21, 18], [28, 19]], [[36, 19], [43, 18], [48, 20]]],
        low: [[[16, 23], [22, 23], [28, 23]], [[36, 23], [42, 23], [48, 23]]],
        angry: [[[16, 20], [22, 22], [28, 24]], [[36, 24], [42, 22], [48, 20]]],
        worried: [[[16, 23], [22, 21], [28, 19]], [[36, 19], [42, 21], [48, 23]]],
        sad: [[[16, 23], [22, 21], [28, 20]], [[36, 20], [42, 21], [48, 23]]],
        raised: [[[16, 22], [22, 22], [28, 22]], [[36, 19], [42, 17], [48, 19]]],
      }[f.brow] || null;
      (BROWS || []).forEach((b) => line(b, HAIR_D, 2));

      // Brille: dicke schwarze Rahmen, abgerundete Ecken
      const lens = (x0) => {
        px(x0 + 1, 25, 17, 15, O); px(x0, 26, 19, 13, O);
        px(x0 + 2, 27, 15, 11, LENS); px(x0 + 3, 26 + 1, 13, 1, LENS);
        px(x0 + 2, 35, 15, 3, LENS_D);
        px(x0 + 3, 28, 2, 1, '#FFFFFF'); px(x0 + 3, 29, 1, 1, '#FFFFFF');
      };
      lens(12); lens(33);
      px(31, 29, 2, 2, O); px(9, 29, 3, 2, O); px(52, 29, 3, 2, O);

      // Augen: große, hohe Ovale mit Glanzpunkt
      const eye = (cx) => {
        const x = cx + lx, y = 32 + ly;
        if (blink) { px(cx - 4, 32, 9, 2, O); return; }
        switch (f.eyes) {
          case 'happy': line([[cx - 4, 34], [cx - 2, 31], [cx, 30], [cx + 2, 31], [cx + 4, 34]], O, 2); break;
          case 'wide': ell(x, y, 2.6, 4.8, O); px(x - 1, y - 3, 1, 2, '#FFFFFF'); break;
          case 'small': px(x - 1, y - 1, 2, 3, O); break;
          case 'half': px(cx - 7, 27, 15, 5, LENS_D); px(cx - 7, 32, 15, 1, O); px(x - 1, 34, 3, 3, O); break;
          case 'sleepy': px(cx - 7, 27, 15, 7, LENS_D); px(cx - 7, 34, 15, 1, O); px(x - 1, 35, 3, 1, O); break;
          case 'angry': ell(x, y + 1, 1.8, 3.4, O); line(cx < 32 ? [[cx - 6, 27], [cx + 6, 31]] : [[cx - 6, 31], [cx + 6, 27]], O, 2); break;
          case 'stare': ell(x, y, 3.2, 5.2, O); px(x - 2, y - 3, 2, 2, '#FFFFFF'); px(x + 1, y + 2, 1, 1, '#FFFFFF'); break;
          default: ell(x, y, 1.9, 4.2, O); px(x - 1, y - 3, 1, 2, '#FFFFFF');
        }
      };
      eye(21); eye(42);

      // Knollennase, leicht links
      ell(29, 43.5, 4.2, 3.2, O); ell(29, 43.5, 3.2, 2.2, '#E89A88'); px(28, 42, 2, 1, '#F4B9A8');
      // Wangen
      if (f.blush || f.red) { ell(16, 45, 3, 1.4, '#EE8C86'); ell(48, 45, 3, 1.4, '#EE8C86'); }

      // Mund
      const M = open && !['teeth', 'O'].includes(f.mouth) ? 'talk' : f.mouth;
      const grin = (x0, x1, depth, tilt) => {
        for (let x = x0; x <= x1; x++) {
          const k = (x - x0) / (x1 - x0), top = 48 - Math.round(tilt * k), bot = top + Math.round(depth * Math.sin(Math.PI * k));
          px(x, top, 1, bot - top + 1, O);
          if (bot - top >= 2) { px(x, top + 1, 1, bot - top - 1, MOUTH); px(x, top + 1, 1, Math.min(2, bot - top - 1), '#FFFFFF'); }
        }
        for (let x = x0 + 4; x < x1 - 2; x += 4) { const k = (x - x0) / (x1 - x0); px(x, 48 - Math.round(tilt * k) + 1, 1, 2, '#9A9A9A'); }
      };
      switch (M) {
        case 'grin': grin(21, 45, 6, 3); px(20, 47, 1, 2, O); px(46, 44, 1, 2, O); break;
        case 'smile': grin(23, 43, 4, 2); break;
        case 'talk': ell(33, 49.5, 6, 3.6, O); ell(33, 49.5, 5, 2.6, MOUTH); px(29, 47, 9, 2, '#FFFFFF'); break;
        case 'open': ell(33, 50, 8, 5, O); ell(33, 50, 7, 4, MOUTH); px(28, 46, 11, 2, '#FFFFFF'); ell(33, 52.5, 4, 1.6, '#D96A6A'); break;
        case 'smirk': line([[24, 50], [32, 50], [38, 48], [42, 45]], O, 2); px(33, 51, 4, 1, '#FFFFFF'); break;
        case 'frown': line([[23, 52], [27, 49], [33, 48], [39, 49], [43, 52]], O, 2); break;
        case 'wobbly': for (let x = 24; x <= 42; x++) px(x, 49 + (x % 4 < 2 ? 0 : 1), 1, 2, O); break;
        case 'teeth': px(21, 45, 24, 9, O); px(22, 46, 22, 7, '#FFFFFF'); px(22, 49, 22, 1, '#9A9A9A'); for (let x = 25; x < 44; x += 3) px(x, 46, 1, 7, '#9A9A9A'); break;
        case 'O': ell(33, 50, 3, 3.6, O); ell(33, 50, 2, 2.6, MOUTH); break;
        default: line([[25, 50], [41, 49]], O, 2);
      }
      g.restore();
      cache.set(key, c);
      return c;
    }
    // Effekte um den Kopf (in Koordinaten eines 48er-Rasters, s = Bildschirmpixel pro Rasterpunkt)
    function drawFx(ctx, f, x, y, s, t) {
      const P2 = (px2, py2, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + px2 * s), Math.round(y + py2 * s), Math.round(w * s), Math.round(h * s)); };
      switch (f.fx) {
        case 'sweat': { const k = (t * 0.8) % 1; P2(40, 12 + k * 10, 2, 3, '#7EC8F2'); P2(40.5, 11 + k * 10, 1, 1, '#7EC8F2'); break; }
        case 'vein': { const on = Math.sin(t * 10) > -0.2; if (on) { P2(33, 6, 1, 4, '#D02A2A'); P2(31.5, 7.5, 4, 1, '#D02A2A'); P2(32, 6.5, 1, 1, '#D02A2A'); P2(34, 8.5, 1, 1, '#D02A2A'); } break; }
        case 'steam': for (let k = 0; k < 3; k++) { const q = (t * 0.9 + k / 3) % 1; ctx.globalAlpha = 1 - q; P2(8 + k * 14 + Math.sin(q * 6 + k) * 2, 4 - q * 14, 4 + q * 3, 3 + q * 2, '#E8E8E8'); ctx.globalAlpha = 1; } break;
        case 'sparkle': for (let k = 0; k < 3; k++) { const on = Math.sin(t * 5 + k * 2) > 0.2; if (on) { const sx = [4, 43, 43][k], sy = [8, 6, 30][k]; P2(sx, sy - 1, 1, 3, P.GOLD); P2(sx - 1, sy, 3, 1, P.GOLD); } } break;
        case 'cloud': { const b = Math.sin(t * 1.5) * 0.6; P2(14, -2 + b, 20, 4, '#7C8A93'); P2(17, -4 + b, 12, 3, '#7C8A93'); for (let k = 0; k < 4; k++) { const q = (t * 1.6 + k / 4) % 1; P2(16 + k * 5, 2 + b + q * 6, 1, 2, '#7EC8F2'); } break; }
        case 'zzz': for (let k = 0; k < 3; k++) { const q = (t * 0.5 + k / 3) % 1; ctx.globalAlpha = 1 - q; UI.text(ctx, 'z', x + (40 + q * 6) * s, y + (10 - q * 12) * s, { size: 12 + k * 4, colour: '#DDE6EE' }); ctx.globalAlpha = 1; } break;
        case 'bang': if (Math.sin(t * 8) > -0.4) { P2(42, 2, 2, 6, '#FFD84A'); P2(42, 9, 2, 2, '#FFD84A'); } break;
        case 'tick': if ((t % 1.6) < 0.25) { P2(38, 6, 1, 3, '#FFFFFF'); P2(40, 5, 1, 3, '#FFFFFF'); } break;
        default:
      }
    }
    // s = Bildschirmpixel pro Porträt-Pixel (64er-Raster). bare: ohne Rahmen (jonny-art.js zeichnet ihn). Ersatz, wenn ein Bild fehlt.
    function drawJonnyOld(ctx, x, y, s, mood, talking, t, tag, bare) {
      mood = FACES[mood] ? mood : OLD_MOOD[mood] || 'neutral';
      const f = FACES[mood], size = N * s;
      let ox = 0, oy = Math.sin(t * 2) * 2;
      if (f.bounce) oy = -Math.abs(Math.sin(t * 6)) * 6;
      if (f.tremble) ox += (Math.random() - 0.5) * 2 * f.tremble;
      if (f.shake) { ox += (Math.random() - 0.5) * 2 * f.shake; oy += (Math.random() - 0.5) * f.shake; }
      const zoom = mood === 'fourth' ? 1.3 : 1;
      let lx = (f.look || [0, 0])[0];
      if (f.dart) lx = Math.sin(t * 2.3) > 0.3 ? 3 : Math.sin(t * 2.3) < -0.3 ? -3 : 0;
      const blink = (t % 3.7) < 0.12 && f.eyes !== 'sleepy' && f.eyes !== 'happy';
      const open = talking && Math.floor(t * 9) % 2 === 0;
      const img = paintJonny(mood, open, blink, lx);
      // Rahmen in der Farbe der Stimmung
      const frame = { angry: '#7A2A2A', furious: '#9A1F1F', fourth: '#101418', bored: '#3A4448', disappointed: '#34414F', paranoid: '#3B3550', nervous: '#3B3550' }[mood] || P.PANEL_DARK;
      if (!bare) UI.box(ctx, x - 4, y - 4, size + 8, size + 8, { colour: frame, radius: 14, emboss: 4, outline: mood === 'furious' ? '#FF5A4A' : P.GOLD, outlineWidth: 2 });
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
      const w = size * zoom, bx = x + ox - (w - size) / 2, by = y + oy - (w - size) * 0.3;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(bx), Math.round(by), Math.round(w), Math.round(w));
      ctx.restore();
      drawFx(ctx, f, x + ox, y + oy, size / 48, t);
      if (tag) { UI.box(ctx, x + size / 2 - 46, y + size - 4, 92, 24, { colour: P.GOLD, radius: 8, emboss: 2 }); UI.text(ctx, 'JONNY', x + size / 2, y + size + 8, { size: 16, colour: P.BLACK, shadow: false }); }
    }

    // ── Porträt: Bilder aus der Unreal-Version, altes Porträt als Ersatz ──
    const motionOn = () => (K.motion ? K.motion() : true);
    const ART = window.WGJonnyArt ? window.WGJonnyArt({
      P, UI, eng,
      fallback: (ctx, x, y, size, mood, talking, t) => drawJonnyOld(ctx, x, y, size / 64, mood, talking, t, false, true),
      anims: () => motionOn() && (K.jonnyAnims ? K.jonnyAnims() : true), motion: motionOn, noFlash: () => (K.noFlash ? K.noFlash() : false),
      shake: (px) => eng.shake(px * (K.shakeK ? K.shakeK() : 1)), emit: (x, y, o) => eng.emit(x, y, o), popup: (x, y, txt, o) => eng.popup(x, y, txt, o),
    }) : null;
    if (ART) ART.preload();
    const views = new Map();
    function viewOf(key) { let v = views.get(key); if (!v && ART) { v = ART.view(); views.set(key, v); } return v; }
    const moodDef = (id) => (ART ? ART.mood(id) : { cps: 52, pitch: 520 });
    // Jonny zeichnen. s = Bildschirmpixel pro Rasterpunkt des alten 64er-Porträts (Größe = 64 × s).
    function drawJonny(ctx, x, y, s, mood, talking, t, tag, key = 'corner', o = {}) {
      const v = viewOf(key);
      if (!v) return drawJonnyOld(ctx, x, y, s, mood, talking, t, tag);
      v.mood = mood || 'neutral';
      if (o.blipT !== undefined) v.lastBlip = v.t - Math.max(0, eng.time - o.blipT);
      v.seen = eng.time;
      const rect = ART.draw(ctx, v, x - 4, y - 4, 64 * s, { typing: talking, talking, tag, alpha: o.alpha, mirror: o.mirror, poseSize: o.poseSize });
      v.rect = rect;
      return rect;
    }
    let lastViewT = 0;
    function tickViews() {
      const dt = Math.min(0.1, Math.max(0, eng.time - lastViewT)); lastViewT = eng.time;
      for (const v of views.values()) {
        ART.update(v, dt);
        if (v.rect && eng.time - (v.seen || 0) < 0.2) ART.fx(v, v.rect, dt);
      }
    }

    // ── Sprechblase mit Wort-Effekten ─────────────────────────────────────
    // Umbruch merken, aber neu rechnen, wenn Schrift oder Textgröße umgestellt wurden
    function wordsLaid(ctx, c, maxW, k = 1) {
      const id = UI.FONT + FONT_K() + '|' + maxW;
      if (!c.layout || c.layoutId !== id) { c.layout = layoutWords(ctx, c.words, maxW, k); c.layoutId = id; }
      return c.layout;
    }
    function layoutWords(ctx, words, maxW, k = 1) {
      const out = [];
      let x = 0, row = 0;
      for (const w of words) {
        const size = (w.f.includes('b') ? 26 : w.f.includes('q') ? 16 : 20) * FONT_K() * k;
        ctx.font = UI.font(size);
        const ww = ctx.measureText(w.t).width;
        if (!w.space && x + ww > maxW && x > 0) { x = 0; row++; }
        if (w.space && x === 0) { out.push({ w, x, row, size, width: 0, skip: true }); continue; }
        out.push({ w, x, row, size, width: ww });
        x += ww;
      }
      return out;
    }
    // Stimmung, die der Satz an der getippten Stelle gerade hat ({@mood}-Wechsel)
    function lineMood(c) {
      let m = c.mood;
      for (const [at, id] of c.moodAt) if (at <= Math.floor(c.shown)) m = id;
      return m;
    }
    function drawBubble(ctx, t, box, mood, dark) {
      const { x, y, w, h } = box;
      const fill = dark ? '#14181C' : '#FFF8EA', edge = dark ? '#5A6A72' : mood === 'furious' ? '#C2312A' : '#2A2620';
      ctx.fillStyle = edge;
      ctx.beginPath(); ctx.moveTo(x + 2, y + 44); ctx.lineTo(x - 22, y + 58); ctx.lineTo(x + 2, y + 70); ctx.fill();
      UI.box(ctx, x, y, w, h, { colour: fill, radius: 14, emboss: 4, outline: edge, outlineWidth: 3 });
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(x + 4, y + 48); ctx.lineTo(x - 15, y + 58); ctx.lineTo(x + 4, y + 66); ctx.fill();
    }
    function drawText(ctx, t, box, c, k = 1) {
      const mood = lineMood(c), dark = mood === 'fourth';
      const pad = 22 * k, maxW = box.w - pad * 2 - 30 * k;
      wordsLaid(ctx, c, maxW, k);
      const rows = c.layout.length ? c.layout[c.layout.length - 1].row + 1 : 1;
      const lh = (LT() ? LT().lineH : 28) * k, top = box.y + box.h / 2 - ((rows - 1) * lh) / 2 - (dark ? 4 : 0);
      let budget = Math.floor(c.shown);
      const base = dark ? '#E8EEF2' : mood === 'bored' ? '#6E6A62' : '#2A2620';
      const globalShake = { angry: 0.8, furious: 1.8 }[mood] || 0;
      for (const it of c.layout) {
        if (budget <= 0) break;
        const w = it.w, text = w.t.slice(0, budget);
        budget -= w.t.length;
        if (w.space || it.skip) continue;
        const f = w.f;
        let colour = base;
        if (f.includes('g')) colour = dark ? '#FFD27A' : '#B0700E';
        if (f.includes('c')) colour = P.CHIPS;
        if (f.includes('m')) colour = P.MULT;
        if (f.includes('r')) colour = '#D0261C';
        if (f.includes('q')) colour = dark ? '#9AA8B0' : '#8A8378';
        const x0 = box.x + pad + it.x, y0 = top + it.row * lh;
        const perChar = /[swdp]/.test(f) || globalShake;
        if (!perChar) { UI.text(ctx, text, x0, y0, { size: it.size, colour, align: 'left', shadow: false }); continue; }
        ctx.font = UI.font(it.size);
        let cx = x0;
        [...text].forEach((ch, q) => {
          let dx = 0, dy = 0, sc = 1;
          if (globalShake) { dx += (Math.random() - 0.5) * globalShake; dy += (Math.random() - 0.5) * globalShake; }
          if (f.includes('s')) { dx += (Math.random() - 0.5) * 3.2; dy += (Math.random() - 0.5) * 3.2; }
          if (f.includes('w')) dy += Math.sin(t * 7 + q * 0.7) * 3.5;
          if (f.includes('d')) dy += 1 + q * 0.9 + Math.sin(t * 2 + q) * 0.6;
          if (f.includes('p')) sc = 1 + 0.12 * Math.sin(t * 8);
          ctx.save(); ctx.translate(cx + dx, y0 + dy); ctx.scale(sc, sc);
          UI.text(ctx, ch, 0, 0, { size: it.size, colour, align: 'left', shadow: false });
          ctx.restore();
          cx += ctx.measureText(ch).width;
        });
      }
    }
    function moreArrow(ctx, box, t, dark, dy = 16) {
      const bob = Math.sin(t * 6) * 3;
      ctx.fillStyle = dark ? '#E8EEF2' : '#2A2620';
      for (let q = 0; q < 5; q++) ctx.fillRect(box.x + box.w - 24 + q, box.y + box.h - dy + bob + q, 10 - q * 2, 1.5);
    }

    // ── Sätze (auch für Jonnys Sprüche außerhalb des Tutorials) ───────────
    function makeLine(text, mood = 'neutral') {
      const p = parse(adapt(text));
      const c = { words: p.words, moodAt: p.moodAt, mood, shown: 0, chars: p.chars, layout: null, blip: 0, blipT: -9 };
      if (p.moodAt.length && p.moodAt[0][0] === 0) c.mood = p.moodAt[0][1];
      return c;
    }
    function tickLine(c, dt) {
      if (!c || c.shown >= c.chars) return;
      const before = Math.floor(c.shown);
      c.shown = Math.min(c.chars, c.shown + dt * (moodDef(lineMood(c)).cps || 52) * (K.textSpeed ? K.textSpeed() : 1));
      c.blip += Math.floor(c.shown) - before;
      if (c.blip >= 3) {
        c.blip = 0; c.blipT = eng.time;
        const m = lineMood(c);
        sfx('voice', { f: (moodDef(m).pitch || 520) * (0.92 + Math.random() * 0.16), mood: m });
      }
    }
    // face: {x, y, s} (oder null), box: Sprechblase. o.k: Schriftgröße, o.tag: Namensschild, o.fit: Blase so schmal wie der Text,
    // o.view: welches Porträt (eigene Kamera). Gibt die gezeichnete Blase zurück (für Klicks).
    function drawSpeech(ctx, t, c, face, box, o = {}) {
      const k = o.k || 1, mood = lineMood(c);
      if (face) drawJonny(ctx, face.x, face.y, face.s, mood, c.shown < c.chars, t, !!o.tag, o.view || 'corner', { blipT: c.blipT });
      if (o.fit) {
        const pad = 22 * k, extra = pad * 2 + 30 * k;
        wordsLaid(ctx, c, box.w - extra, k);
        const wide = Math.max(0, ...c.layout.map((it) => it.x + it.width));
        box = Object.assign({}, box, { w: Math.min(box.w, Math.max(o.minW || 180, wide + extra)) });
      }
      drawBubble(ctx, t, box, mood, mood === 'fourth');
      drawText(ctx, t, box, c, k);
      if (c.shown >= c.chars && c.more) moreArrow(ctx, box, t, mood === 'fourth');
      return box;
    }
    // Spielmoment -> Pose (jonny_poses.json) auf einem Porträt
    function pose(key, ev, dur) { const id = ART && (ART.poseForEvent(ev) || (ART.poses[ev] ? ev : null)); return !!(id && ART.showPose(viewOf(key), id, dur || 0)); }
    function setLive(key, mood) { const v = viewOf(key); if (v) v.live = mood || null; }

    // ══ Das Tutorial ══════════════════════════════════════════════════════
    let active = false, modal = false;
    // Sprecher: aktueller Satz + Warteschlange
    let cur = null, queue = [], serial = 0;
    const autoBase = () => (RD ? RD.autoBase : 2.6), autoPerChar = () => (RD ? RD.autoPerChar : 0.035);
    // Platzhalter
    const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    function words(n) {
      n = Math.floor(Math.max(0, n));
      if (n < 20) return ONES[n];
      if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
      if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + words(n % 100) : '');
      if (n < 1e6) return words(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + words(n % 1000) : '');
      return UI.num(n);
    }
    function vars() {
      const pv = preview();
      const rv = lastResultValue > 0 && S.phase === 'won' ? lastResultValue : mostCommon(tableValues())[0];
      return {
        pv: String(targetValue > 0 ? targetValue : holdValue()), rv: String(rv),
        hand: S.phase === 'won' && lastHand ? lastHand : pv ? pv.name : lastHand,
        n: UI.num(lastTotal), nw: words(lastTotal).toUpperCase(), d: UI.num(Math.max(0, S.target - S.score)),
        hw: words(S.hands), lvl: String(S.levels['Three of a Kind'] || 1), count: String(tutorialNumber),
      };
    }
    const fill = (text, extra) => { const v = Object.assign(vars(), extra || {}); return text.replace(/\{([a-z]+)\}/g, (m0, k) => (v[k] !== undefined ? v[k] : m0)); };
    // o: { manual (auf Klick warten), react (Reaktion: läuft nach autoBase + autoPerChar × Zeichen weiter), src, extra }
    function mk(l, o) {
      const c = makeLine(fill(l.text, o.extra), l.mood || 'neutral');
      c.pose = l.pose || null; c.pointer = l.pointer || null; c.spot = !!l.spot; c.auto = !!l.auto;
      c.manual = !!o.manual && !l.auto;
      c.autoHold = (o.react || (!o.manual && !l.auto)) ? autoBase() + autoPerChar() * c.chars : -1;
      c.src = o.src || 'beat'; c.react = !!o.react; c.lineKey = o.key || null;
      return c;
    }
    function say(lines, o = {}) {
      queue = lines.map((l, i) => mk(l, i ? Object.assign({}, o, { key: null }) : o));
      nextLine();
    }
    function nextLine() {
      const v = viewOf(modal ? 'modal' : 'tut');
      cur = queue.shift() || null;
      if (v) { v.pose = null; v.live = null; }
      if (!cur) return;
      cur.serial = ++serial; cur.t0 = eng.time; cur.doneT = -1;
      if (!cur.pose && cur.lineKey && ART) cur.pose = ART.poseForLine(cur.lineKey);   // jonny_poses.json: line:<Beat/Reaktion>
      if (cur.pose && v) ART.showPose(v, cur.pose, 9999);
      if (lineMood(cur) === 'fourth') sfx('page');
    }
    function clearTalk() { cur = null; queue = []; const v = viewOf('tut'); if (v) { v.pose = null; v.heldPose = null; } }
    const talking = () => !!cur;
    function tickTalk(dt) {
      if (!cur) return;
      if (cur.shown < cur.chars) { tickLine(cur, dt); if (cur.shown >= cur.chars) cur.doneT = eng.time; return; }
      if (cur.doneT < 0) cur.doneT = eng.time;
      const hold = cur.autoHold >= 0 ? cur.autoHold : cur.auto ? 0.6 + 0.02 * cur.chars : -1;
      if (hold < 0) return;   // wartet auf einen Klick
      if (eng.time - cur.doneT >= hold) lineRead();
    }
    // Satz gelesen (Klick oder automatisch): Beat-Sätze aus "pending" entfernen, nächsten zeigen
    function lineRead() {
      const was = cur;
      nextLine();
      if (was && was.src === 'beat' && pending.length && pending[0] === was.data) pending.shift();
      if (!cur) feed();
    }
    function advance() {
      lastInput = eng.time;
      if (!cur) return false;
      if (cur.shown < cur.chars) { cur.shown = cur.chars; cur.doneT = eng.time; return true; }
      lineRead();
      return true;
    }

    // ── Zustand des Ablaufs ───────────────────────────────────────────────
    let beats = [], beatIdx = -1, pending = [], manualPending = true, retryQueue = [];
    let lessons = [], offScript = 0, reactions = 0, reacting = false, reactRot = {}, lastActionT = {}, holdToggles = [], lastFiddleT = -99;
    let targetValue = 0, lastTotal = 0, lastHand = '', lastResultValue = 0, won1 = false, showdownWon = false, freePlayed = false;
    let idleCount = 0, lastInput = 0, repeatCount = 0, card = null, confirmSkip = false, skipping = false, ended = false;
    let gaveBuild = false, boughtRelics = [], tutorialNumber = 1, returningKey = '', returningDone = false;
    let rerollNo = 0, rigResult = null, shopTopped = false;

    const isActionWait = (w) => w !== 'click' && w !== 'settle' && w !== 'free';
    const curBeat = () => beats[beatIdx] || null;
    const lesson = (id) => lessons.find((l) => l.id === id);
    function practise(ev) { lessons.forEach((l) => { if (l.practice === ev) l.practised = true; }); }
    function explain(ids) { (ids || []).forEach((id) => { const l = lesson(id); if (l) l.explained = true; }); }

    // Werte auf dem Tisch (Schädel und Joker zählen nicht). Während des Neu-Würfelns steht das Ergebnis schon fest (rigResult).
    function tableValues() {
      if (rigResult && S.phase === 'rolling') return rigResult.slice();
      return K.dice().map((d) => (d.data.die ? faceValue(K.upFace(d)) : 0));
    }
    const faceValue = (f) => (!f || R.isSkull(f) || f.kind === 'wild' ? 0 : f.v);
    function mostCommon(vals, avoid = 0) {
      const n = [0, 0, 0, 0, 0, 0, 0];
      vals.forEach((v) => { if (v >= 1 && v <= 6) n[v]++; });
      let best = 0, bn = 0;
      for (let v = 6; v >= 1; v--) if (v !== avoid && n[v] > bn) { bn = n[v]; best = v; }
      return [best, bn];
    }
    function holdValue() {
      const b = curBeat(), vals = tableValues(), n = [0, 0, 0, 0, 0, 0, 0];
      vals.forEach((v) => { if (v) n[v]++; });
      if (b && b.value > 0 && n[b.value] >= 2) return b.value;
      return mostCommon(vals)[0];
    }
    const preview = () => (K.preview ? K.preview() : null);
    const handNo = () => S.played.length + 1;

    function stage() {
      if (!active) return 'none';
      if (S.phase === 'shop') return 'shop';
      if (showdownWon && !beats.some((b) => b.stage === 'showdown' && b.when === 'roundwon' && !b.done && !b.dropped && ifHolds(b.if))) return 'end';
      if (!['rolling', 'select', 'scoring', 'won'].includes(S.phase)) return 'none';
      return S.blindIdx >= 2 ? 'showdown' : 'warmup';
    }
    const ORDER = { none: -1, warmup: 0, shop: 1, showdown: 2, end: 3 };
    const settled = () => S.phase === 'select' && !K.busy();
    function whenHolds(b) {
      if (b.when === 'select') return settled();
      if (b.when === 'rolling') return ['rolling', 'select'].includes(S.phase);
      if (b.when === 'roundwon') return S.phase === 'won';
      if (b.when === 'shop') return S.phase === 'shop' && !S.choice;
      if (b.when === 'end') return stage() === 'end';
      return true;
    }
    function ifHolds(cond) {
      if (!cond) return true;
      if (cond === 'won1') return won1;
      if (cond === '!won1') return !won1;
      if (cond.startsWith('!L')) { const l = lesson(cond.slice(1)); return !l || !l.practised; }
      if (cond.startsWith('result:')) {
        const n = mostCommon(tableValues())[1], r = cond.slice(7);
        return r === 'toak' ? n === 3 : r === 'better' ? n >= 4 : n < 3;
      }
      return true;
    }

    // ── Beats ─────────────────────────────────────────────────────────────
    const talkingOurs = () => !!cur && cur.src === 'beat' && !reacting;
    let firstOf = null, beatKey = null;
    function sayBeatLines(lines, manual, key) {
      pending = lines.slice(); manualPending = manual;
      firstOf = key ? lines[0] : null; beatKey = key || null;
      feed();
    }
    // nächsten Beat-Satz zeigen, wenn gerade nichts anderes läuft
    function feed() {
      if (reacting || cur || !pending.length) return;
      const l = pending[0];
      queue = [];
      const c = mk(l, { manual: manualPending && !l.auto, react: false, src: 'beat', key: l === firstOf ? beatKey : null });
      c.data = l;
      queue.push(c);
      nextLine();
    }
    function startBeat(i) {
      beatIdx = i;
      const b = beats[i];
      b.started = true;
      explain(b.explains);
      targetValue = b.wait === 'hold' ? holdValue() : 0;
      let lines = (b.lines || []).filter((l) => ifHolds(l.if));
      if (b.id === 'B1' && returningKey && !returningDone && lines.length && TD.returning[returningKey]) {
        const r = Object.assign({}, TD.returning[returningKey][0], { pointer: lines[0].pointer });
        lines = [r].concat(lines.slice(1));
        returningDone = true;
      }
      if (b.wait === 'free') freePlayed = false;
      sayBeatLines(lines, b.id !== 'B4', b.id.replace(/r$/, ''));   // B4 läuft während des Wurfs: automatisch weiter
    }
    function completeBeat(b, quiet) {
      if (b.done) return;
      b.done = true;
      if (!quiet && isActionWait(b.wait)) sfx('chime');   // ein Lernziel geschafft
      pending = [];
      if (!quiet && b.doneLines && b.doneLines.length) sayBeatLines(b.doneLines, false);
      else if (talkingOurs()) clearTalk();
    }
    function dropBeat(b) {
      if (b.done || b.dropped) return;
      b.dropped = true;
      // eine Lektion, die nicht stattfinden konnte, kommt beim nächsten passenden Moment wieder (H §3.3)
      if (b.retry && !b.id.endsWith('r') && (b.practise || []).some((p) => { const l = lesson(p); return l && !l.practised; })) retryQueue.push(beats.indexOf(b));
      if (curBeat() === b) { pending = []; if (talkingOurs()) clearTalk(); }
    }
    function hasItem(id) { return S.relics.some((r) => r.id === id) || S.cons.some((c) => itemId(c) === id); }
    function stateGoalMet(b) {
      if (b.wait === 'hold') {
        if (targetValue <= 0 || S.phase !== 'select') return false;
        const d = K.dice();
        let showing = 0, held = 0;
        d.forEach((sp) => { if (sp.data.die && faceValue(K.upFace(sp)) === targetValue) { showing++; if (sp.data.held) held++; } });
        return showing > 0 && held === showing && held >= Math.min(b.count || 1, showing);
      }
      if (b.wait === 'buy') return b.item === 'Three of a Kind' ? hasItem(b.item) || (S.levels['Three of a Kind'] || 1) >= 2 : hasItem(b.item);
      if (b.wait === 'use') return (S.levels['Three of a Kind'] || 1) >= 2 && !hasItem(b.item);
      return false;
    }
    function goalMet(b, a) {
      const w = b.wait;
      if (w === 'hold') return a.type === 'hold' && stateGoalMet(b);
      if (w === 'reroll') return a.type === 'reroll';
      if (w === 'play') return a.type === 'play';
      if (w === 'shift') return a.type === 'shift';
      if (w === 'any') return a.type !== 'pin' && a.type !== 'other';
      if (w === 'pin') return a.type === 'pin';
      if (w === 'buy') return a.type === 'buy' && a.id === b.item;
      if (w === 'use') return a.type === 'use' && a.id === b.item;
      if (w === 'next') return a.type === 'next';
      return false;
    }
    // Nächstes Lernziel, an Erklärungen und an Shop-Zielen ohne feste Reihenfolge (pin / buy) vorbei
    function nextActionBeat(from, a) {
      const st = stage();
      for (let i = from + 1; i < beats.length; i++) {
        const b = beats[i];
        if (b.done || b.dropped || b.stage !== st || !ifHolds(b.if)) continue;
        if (b.when === 'roundwon' || b.wait === 'free') return -1;
        if (!isActionWait(b.wait)) continue;
        if (goalMet(b, a)) return i;
        if (b.wait !== 'pin' && b.wait !== 'buy') return -1;
      }
      return -1;
    }
    function schedule() {
      if (ended || confirmSkip || skipping) return;
      const st = stage();
      if (st === 'none') return;
      const b0 = curBeat();
      if (b0 && !b0.done && !b0.dropped) {
        const bs = ORDER[b0.stage];
        const handOver = b0.hand > 0 && (st === 'warmup' || st === 'showdown') && handNo() > b0.hand && b0.when !== 'roundwon';
        const roundOver = b0.when !== 'roundwon' && S.phase === 'won' && b0.stage !== 'end';
        if (bs < ORDER[st] || handOver || roundOver) dropBeat(b0);
        else {
          feed();
          const linesDone = !pending.length && !talkingOurs();
          if (b0.wait === 'click' && linesDone) completeBeat(b0, true);
          else if (b0.wait === 'settle' && linesDone && settled()) completeBeat(b0, true);
          else if (isActionWait(b0.wait) && stateGoalMet(b0) && (b0.wait !== 'hold' || settled())) completeBeat(b0, false);
          if (!b0.done) return;
        }
      }
      if (pending.length || talkingOurs()) { feed(); return; }
      for (let i = beatIdx + 1; i < beats.length; i++) {
        const b = beats[i];
        if (b.done || b.dropped) continue;
        const bs = ORDER[b.stage];
        if (bs < ORDER[st]) { dropBeat(b); continue; }
        if (bs > ORDER[st]) return;
        if (!ifHolds(b.if)) {
          if (b.when === 'roundwon' && S.phase !== 'won') return;   // erst bekannt, wenn die Runde entschieden ist
          b.dropped = true; continue;
        }
        if (b.hand > 0 && (st === 'warmup' || st === 'showdown') && handNo() > b.hand && b.when !== 'roundwon') { dropBeat(b); continue; }
        if (b.when === 'roundwon' && S.phase !== 'won') return;
        if (b.when !== 'roundwon' && S.phase === 'won' && b.stage !== 'end') { dropBeat(b); continue; }
        if (b.wait === 'free' && retryQueue.length) {
          // wiederholte Lektionen zuerst: Kopien der ausgefallenen Beats, an keine Hand gebunden
          const clones = retryQueue.filter((r) => beats[r]).map((r, k) => {
            const c = JSON.parse(JSON.stringify(Object.assign({}, beats[r], { done: false, dropped: false, preMet: false, started: false })));
            c.id += 'r'; c.hand = 0;
            if (k === 0 && TD.retryLine) c.lines = [TD.retryLine].concat(c.lines || []);
            return c;
          });
          retryQueue = [];
          beats.splice(i, 0, ...clones);
          i--;
          continue;
        }
        if (!whenHolds(b)) return;
        if (b.preMet || (isActionWait(b.wait) && stateGoalMet(b))) { beatIdx = i; explain(b.explains); completeBeat(b, true); continue; }
        startBeat(i);
        return;
      }
    }

    // ── Reaktionen (nie wütend) ───────────────────────────────────────────
    function react(cat, extra) {
      const c = RD && RD.categories[cat];
      if (!c || !c.entries.length) return;
      const k = (reactRot[cat] || 0) % c.entries.length;   // reihum, nie zweimal dieselbe hintereinander
      reactRot[cat] = (reactRot[cat] || 0) + 1;
      const lines = c.entries[k];
      queue = lines.map((l, i) => mk(l, { manual: true, react: true, src: 'react', extra, key: i === 0 ? cat : null }));
      nextLine();
      sfx('card');
      reacting = true; reactions++;
    }
    function classify(b, a) {
      const fid = RD ? RD.fiddle : { toggles: 4, window: 3 };
      switch (a.type) {
        case 'hold': {
          holdToggles.push(eng.time);
          holdToggles = holdToggles.filter((t) => eng.time - t <= fid.window);
          if (eng.time - lastFiddleT < fid.window) return '-';
          if (holdToggles.length >= fid.toggles) { lastFiddleT = eng.time; return 'fiddling'; }
          if (!a.on && b && targetValue > 0 && a.v === targetValue) return 'unheld_asked';
          return 'held_other';
        }
        case 'reroll': return 'rerolled_early';
        case 'play': return 'played_early';
        case 'shift': return 'dragged';
        case 'buy': return 'bought_other';
        case 'shopReroll': return 'shop_reroll';
        case 'sell': return 'sold_relic';
        case 'use': return 'used_other';
        case 'next': return gaveBuild ? 'left_without_build' : '';
        default: return '';
      }
    }
    // Aktion des Spielers (aus game.js)
    function action(a) {
      if (!active || ended || card || modal) return;
      lastInput = eng.time; repeatCount = 0;
      if (a.type === 'hold' && a.on) practise('hold');
      if (a.type === 'reroll') practise('reroll');
      if (a.type === 'shift') practise('link');
      if (a.type === 'pin') practise('pin');
      if (a.type === 'buy' && a.itemType === 'relic') {
        practise('buy_relic');
        const tags = (R.RELIC_BY_ID[a.id] || {}).tags || [];
        if (boughtRelics.some((o) => ((R.RELIC_BY_ID[o] || {}).tags || []).some((t) => tags.includes(t)))) practise('synergy');
        boughtRelics.push(a.id);
      }
      if (a.type === 'use' && a.itemType === 'constellation') practise('use_constellation');
      // "You sold it?! ...I bought it back." (H §4.4)
      if (a.type === 'sell' && a.itemType === 'relic' && TD.shop.build.includes(a.id)) eng.after(0.4, () => { if (!S.relics.some((r) => r.id === a.id) && S.relics.length < K.relicMax()) K.addRelic(a.id); });
      // doppelte Eingaben innerhalb von 0,8 s zählen nicht (H §4.6)
      const dbl = lastActionT[a.type] !== undefined && eng.time - lastActionT[a.type] < (RD ? RD.debounce : 0.8) && a.type !== 'hold';
      lastActionT[a.type] = eng.time;
      let b = curBeat();
      if (b && (b.done || b.dropped)) b = null;
      if (b && goalMet(b, a)) { completeBeat(b, false); return; }
      if (b && b.wait === 'hold' && a.type === 'hold' && a.on && a.v === targetValue) return;   // auf dem richtigen Weg
      if (b && (b.wait === 'free' || b.wait === 'any')) return;   // freies Spiel (gespielte Hände: scored())
      if (a.type === 'pin' || a.type === 'other') return;
      // Vorauseilen: das nächste Lernziel schon erledigt -> Lob, zählt nicht
      if (!b || ['click', 'settle', 'pin', 'buy'].includes(b.wait)) {
        const nb = nextActionBeat(beatIdx, a);
        if (nb >= 0) { beats[nb].preMet = true; if (!dbl) react('skip_ahead'); return; }
      }
      if (!b && a.type !== 'next' && a.type !== 'sell') return;
      const cat = classify(b, a);
      if (!cat || cat === '-' || dbl) return;
      if (RD.categories[cat] && RD.categories[cat].offScript !== false) offScript++;
      react(cat, { v: String(a.v || ''), item: a.name || a.id || '' });
    }
    // Gewertete Hand (aus game.js nach dem Zählen)
    function scored(r) {
      if (!active) return;
      lastTotal = r.total || 0; lastHand = r.name || '';
      const n = [0, 0, 0, 0, 0, 0, 0];
      (r.vals || []).forEach((v) => { if (v >= 1 && v <= 6) n[v]++; });
      let best = 0;
      for (let v = 6; v >= 1; v--) if (n[v] > n[best]) best = v;
      lastResultValue = best;
      practise('scored');
      if (R.HAND_ORDER.indexOf(r.name) >= 0 && R.HAND_ORDER.indexOf(r.name) <= R.HAND_ORDER.indexOf('Three of a Kind')) practise('toak_played');
      if (r.links > 0) practise('link');
      if (S.blindIdx >= 2 && r.relicSteps > 0) practise('build_scored');
      const b = curBeat();
      if (b && !b.done && !b.dropped && (b.wait === 'free' || b.wait === 'any')) {
        const weak = !r.bust && R.HAND_ORDER.indexOf(r.name) >= R.HAND_ORDER.indexOf('Pair');
        if (weak) { offScript++; react('weak_hand', { hand: r.name }); }
        else if (b.wait === 'free' && !freePlayed && b.doneLines && b.doneLines.length) { freePlayed = true; sayBeatLines(b.doneLines, false); }
      }
    }
    function roundWon() {
      if (!active) return;
      practise(S.blindIdx >= 2 ? 'boss_won' : 'round_won');
      if (S.blindIdx === 0 && S.played.length === 1) won1 = true;
      if (S.blindIdx >= 2) showdownWon = true;
    }

    // ── Rig Director (H §4.2) ─────────────────────────────────────────────
    function planFor(round, hand) {
      const r = round >= 2 ? 'showdown' : 'warmup';
      return TD.plans.find((p) => p.round === r && p.hand === hand) || TD.plans.find((p) => p.round === r && p.hand === 0);
    }
    function buildTowards(kept, honest, kind, max, prefer) {
      const out = honest.slice(), n = honest.length;
      if (!n) return out;
      const kc = [0, 0, 0, 0, 0, 0, 0];
      kept.forEach((v) => { if (v >= 1 && v <= 6) kc[v]++; });
      let v = prefer;
      if (v <= 0) {
        let bestScore = -1;
        for (let x = 6; x >= 1; x--) { if (!kc[x]) continue; const s = (kc[x] + n >= kind ? 100 : 0) + kc[x] * 10; if (s > bestScore) { bestScore = s; v = x; } }
      }
      if (v <= 0) v = mostCommon(honest)[0];
      if (v <= 0) return out;
      let total = kc[v] + out.filter((x) => x === v).length;
      for (let i = 0; i < n && total < kind; i++) if (out[i] !== v) { out[i] = v; total++; }
      for (let i = n - 1; i >= 0 && total > max; i--) if (out[i] === v) { out[i] = (v % 6) + 1; total--; }   // nie mehr als eine Stufe über der Lektion
      return out;
    }
    // idx: Plätze, die gewürfelt werden. Gibt { i: { up, lucky } } wie outcomes() in game.js zurück.
    function rig(idx, initial) {
      const d = K.dice(), honestOut = K.honest(idx, initial);
      const dieOf = (i) => d[i].data.die;
      const valOfFace = (die, up) => faceValue(die.faces[up]);
      const pre = d.map((sp) => (sp.data.die ? faceValue(K.upFace(sp)) : 0));
      const honest = idx.map((i) => valOfFace(dieOf(i), honestOut[i].up));
      const plan = planFor(S.blindIdx, handNo());
      let vals = honest.slice();
      if (initial) rerollNo = 0; else rerollNo++;
      if (plan) {
        const frost = K.bossActive('frost') ? 6 : 0;
        if (initial) {
          if (Array.isArray(plan.initial)) vals = idx.map((i) => plan.initial[i] || 0);
          else {
            const kept = pre.filter((_, i) => !idx.includes(i));
            let v = mostCommon(honest, frost)[0];
            if (!v) v = 3;
            vals = buildTowards(kept, honest, plan.kind, plan.max, v);
          }
        } else {
          const held = [], kept = [];
          d.forEach((sp, i) => { if (idx.includes(i)) return; kept.push(pre[i]); if (sp.data.held) held.push(i); });
          const rr = plan.rerolls[rerollNo - 1];
          let done = false;
          if (held.length && rr && rr.result.length >= d.length && held.every((h) => rr.hold.includes(h) && pre[h] === rr.result[h])) { vals = idx.map((i) => rr.result[i]); done = true; }
          if (!done && held.length) vals = buildTowards(kept, honest, plan.kind, plan.max, 0);
          else if (!done) vals = buildTowards(kept, honest, plan.kind, plan.max, mostCommon(pre, frost)[0]);
        }
      }
      const out = {};
      idx.forEach((i, k) => {
        const die = dieOf(i), v = vals[k];
        let up = die.faces.findIndex((f) => f.v === v && !R.isSkull(f) && f.kind !== 'wild');
        if (up < 0) up = die.faces.findIndex((f) => f.v === v && !R.isSkull(f));
        if (up < 0) up = honestOut[i].up;
        out[i] = { up, lucky: false };
      });
      rigResult = d.map((sp, i) => (out[i] ? valOfFace(dieOf(i), out[i].up) : pre[i]));
      return out;
    }
    // Shop: die gezinkte Ware (bereits Gekauftes fehlt)
    function shopItem(k) {
      const s = TD.shop.slots[k];
      if (!s || hasItem(s.id)) return null;
      return K.makeItem(s.type, s.id);
    }
    function enterShop() {
      if (shopTopped) return;
      shopTopped = true;
      if (S.money < TD.shop.money) { const add = TD.shop.money - S.money; S.money = TD.shop.money; K.moneyGift(add); }
    }
    // Shop verlassen: fehlt der Build, schenkt Jonny ihn (und Three of a Kind mindestens Level 2)
    function leaveShop() {
      let gave = false;
      TD.shop.build.forEach((id) => { if (!S.relics.some((r) => r.id === id) && S.relics.length < K.relicMax()) { K.addRelic(id); gave = true; } });
      const lv = TD.shop.level;
      if ((S.levels[lv.hand] || 1) < lv.min) { S.levels[lv.hand] = lv.min; gave = true; }
      gaveBuild = gaveBuild || gave;
    }
    function extraHand() {
      if (!active) return false;
      react('out_of_hands');
      return true;
    }
    const target = (blindIdx) => (blindIdx >= 2 ? TD.showdown.target : TD.warmup.target);

    // ── Pro Bild ──────────────────────────────────────────────────────────
    let lastT = 0;
    function update() {
      const dt = Math.min(0.1, Math.max(0, eng.time - lastT)); lastT = eng.time;
      if (ART) tickViews();
      if (!active && !modal && !confirmSkip) return;
      if (cur && cur.react && !reacting) cur.react = false;
      tickTalk(dt);
      if (reacting && (!cur || !cur.react)) {
        reacting = false;
        if (skipping) { const cb = onSkipDone; onSkipDone = null; if (cb) cb(); return; }
        feed();
      }
      if (modal || !active) return;
      const tv = viewOf('tut');
      if (card) { if (tv) { tv.heldPose = ART.hasPose(card.pose) ? card.pose : 'point_left'; tv.mood = card.mood; } return; }
      schedule();
      // Jonny zeigt in die Richtung des Ziels, solange der Satz dazu zu sehen ist
      if (tv) {
        let held = null;
        const ptr = pointerId();
        if (ptr && talkingOurs() && !cur.pose) {
          const r = targetRects(ptr)[0];
          if (r) {
            const dx = r.x + r.w / 2 - 124, dy = r.y + r.h / 2 - 584;
            const ev = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'pointer_up' : 'pointer_down') : dx > 0 ? 'pointer_right' : 'pointer_left';
            held = ART.poseForEvent(ev);
          }
        }
        tv.heldPose = held;
        // Live-Stimmung während der Wertung (H §2.1)
        if (S.phase === 'scoring') {
          const ls = JD.moods.liveScoring, rest = Math.max(1, S.target - S.score), ratio = (S.chips * S.mult) / rest;
          let m = ls.steps[0][1];
          ls.steps.forEach(([at, id]) => { if (ratio >= at) m = id; });
          tv.live = K.bustNow && K.bustNow() ? ls.bust : m;
        } else tv.live = null;
      }
      // Ende des Finales -> Karte
      if (stage() === 'end' && !card) {
        const left = beats.some((b) => b.stage === 'end' && !b.done && !b.dropped);
        if (!left && !talkingOurs() && !pending.length && !reacting) showCard();
      }
      // lange nichts getan (H §4.6: 30 s, höchstens 2×)
      const idle = RD ? RD.idle : { after: 30, max: 2 };
      if (waitingForAction() && !cur && !reacting && settledAny() && eng.time - lastInput > idle.after && idleCount < idle.max) {
        react(idleCount === 0 ? 'idle1' : 'idle2');
        idleCount++; lastInput = eng.time;
      }
    }
    const settledAny = () => (S.phase === 'select' || S.phase === 'shop') && !K.busy();
    function waitingForAction() { const b = curBeat(); return !!b && !b.done && !b.dropped && (isActionWait(b.wait) || b.wait === 'free') && !pending.length; }

    // ── Zeigen: Ziele, Pfeile, Spotlight, TO DO ───────────────────────────
    function pointerId() {
      if (card || reacting || confirmSkip) return null;
      if (talkingOurs() && cur.pointer) return cur.pointer;
      const b = curBeat();
      if (b && !b.done && !b.dropped && isActionWait(b.wait) && b.lines && b.lines.length && !talkingOurs()) return b.lines[b.lines.length - 1].pointer;
      return null;
    }
    function targetRects(id) {
      if (!id) return [];
      const Lay = K.L(), d = K.dice(), rr = (x, y, w, h) => [{ x, y, w, h }];
      const dieR = (sp) => ({ x: sp.x - 42, y: sp.y - 44, w: 84, h: 88 });
      const vals = d.map((sp) => (sp.data.die ? faceValue(K.upFace(sp)) : 0));
      const diceWhere = (pred) => d.filter((sp, i) => sp.data.die && pred(i)).map(dieR);
      const A = (MOB && Lay.tutAreas) || {};
      switch (id) {
        case 'target': return A.target ? [A.target] : rr(28, 22, 258, 100);
        case 'hands': return A.hands_left ? [A.hands_left] : rr(28, 344, 124, 76);
        case 'score': return A.score ? [A.score] : rr(28, 134, 258, 56);
        case 'pips': return A.pipspower ? [A.pipspower] : rr(40, 254, 104, 62);
        case 'power': return A.pipspower ? [A.pipspower] : rr(170, 254, 104, 62);
        case 'money': return A.money ? [A.money] : rr(28, 432, 258, 58);
        case 'reroll': return [B.roll];
        case 'play': return [B.play];
        case 'next': return [B.next];
        case 'handlist': return A.hands ? [A.hands] : rr(1004, 168, 256, 312);
        case 'dice': return d.filter((sp) => sp.data.die).map(dieR);
        case 'relics': return K.relicSprites().filter(Boolean).map((sp) => ({ x: sp.x - 44, y: sp.y - 56, w: 88, h: 112 }));
        case 'cons': return K.consSprites().filter(Boolean).map((sp) => ({ x: sp.x - 44, y: sp.y - 56, w: 88, h: 112 }));
        case 'bosspanel': return rr(966, 460, 286, 80);
        case 'bossrule': return rr(380, 218, 560, 34);
        case 'payout': return S.msg ? rr(Lay.msg.x - 330, Lay.msg.y - 70, 660, 150) : [];
        case 'tag': return (K.tagRects() || []).slice();
        case 'frozen': return d.filter((sp) => sp.data.die && K.frozen(sp)).map(dieR);
        case 'use': return B.use && B.use.w && B.use.x ? [B.use] : [];
        case 'dice:pair': {
          const n = [0, 0, 0, 0, 0, 0, 0];
          vals.forEach((v) => { if (v) n[v]++; });
          let best = 0;
          for (let v = 6; v >= 1; v--) if (n[v] > n[best]) best = v;
          if (n[4] >= 2) best = 4;
          return best ? diceWhere((i) => vals[i] === best) : [];
        }
        case 'dice:link': return diceWhere((i) => vals[i] && ((i > 0 && vals[i - 1] === vals[i]) || (i + 1 < vals.length && vals[i + 1] === vals[i])));
        default:
      }
      if (id === 'handrow' || id.startsWith('handrow:')) {
        const pv = preview();
        const name = id.startsWith('handrow:') ? id.slice(8) : S.phase === 'won' && lastHand ? lastHand : pv && pv.name;
        const i = R.HAND_ORDER.indexOf(name);
        return i < 0 || MOB ? (A.hands ? [A.hands] : []) : rr(1010, 212 + i * 29 - 11, 244, 27);
      }
      if (id.startsWith('dice:')) { const v = +id.slice(5); return diceWhere((i) => vals[i] === v); }
      if (id.startsWith('die:')) { const s = +id.slice(4); return diceWhere((i) => i === s); }
      if (id === 'shop:relics') { const a = Lay.shopPos(0), c = Lay.shopPos(2); return rr(a.x - 56, a.y - 96, c.x - a.x + 112, 134 + 60); }
      if (id.startsWith('shop:') || id.startsWith('buy:')) {
        const buy = id.startsWith('buy:'), item = id.slice(buy ? 4 : 5);
        const k = (S.shop || []).findIndex((it) => it && itemId(it) === item);
        if (k < 0) return [];
        const p = Lay.shopPos(k);
        return buy ? [K.buyBtn(k)] : rr(p.x - 54, p.y - 70, 108, 140);
      }
      if (id.startsWith('cons:')) {
        const item = id.slice(5), k = S.cons.findIndex((c) => itemId(c) === item), sp = K.consSprites()[k];
        return sp ? [{ x: sp.x - 44, y: sp.y - 56, w: 88, h: 112 }] : [];
      }
      return [];
    }
    function drawPointers(ctx, id, t) {
      targetRects(id).forEach((r) => {
        if (!r || !r.w) return;
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.45 * pulse;
        UI.box(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, { colour: 'rgba(0,0,0,0)', radius: 12, shadow: false, outline: P.GOLD, outlineWidth: 3 });
        ctx.restore();
        const up = r.y < 70, ax = r.x + r.w / 2, ay = up ? r.y + r.h + 14 + Math.sin(t * 7) * 5 : r.y - 14 - Math.sin(t * 7) * 5;
        ctx.fillStyle = P.GOLD;
        for (let q = 0; q < 7; q++) { const w = (7 - q) * 2; ctx.fillRect(Math.round(ax - w), Math.round(up ? ay + q * 2 : ay - q * 2), w * 2, 2); }
        ctx.fillRect(Math.round(ax - 3), Math.round(up ? ay + 14 : ay - 26), 6, 12);
      });
    }
    // Spotlight: alles außer dem Ziel abdunkeln (0,35)
    function drawSpot(ctx, id) {
      const rs = targetRects(id).filter((r) => r && r.w);
      if (!rs.length) return;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.rect(0, 0, 1280, 720);
      rs.forEach((r) => ctx.rect(r.x + r.w + 8, r.y - 8, -(r.w + 16), r.h + 16));
      ctx.fill('evenodd');
      ctx.restore();
    }
    function todoText() {
      const b = curBeat();
      if (!b || b.done || b.dropped || !b.todo || card) return '';
      return adapt(fill(b.todo));
    }

    // ── Zeichnen ──────────────────────────────────────────────────────────
    let todoRect = null, bubbleRect = null;
    function bubbleBox() {
      if (!LT()) return modal ? MODAL_BOX : TIP;
      const b = Object.assign({}, modal ? LT().modalBox : LT().tip);
      if (cur && cur.layout && cur.layout.length) {
        const rows = cur.layout[cur.layout.length - 1].row + 1, need = rows * LT().lineH + 34;
        if (need > b.h) { if (!modal) b.y -= need - b.h; b.h = need; }
      }
      return b;
    }
    function draw(ctx, t) {
      todoRect = null; bubbleRect = null;
      if (card) return drawCard(ctx, t);
      if (!active && !modal && !confirmSkip) return;
      if (modal) dim(ctx, 0.55);
      const ptr = pointerId();
      if (active && cur && cur.spot && talkingOurs()) drawSpot(ctx, ptr);
      if (active && ptr) drawPointers(ctx, ptr, t);
      const fk = FONT_K();
      const box = bubbleBox();
      if (!cur && !(active && todoText())) return;
      if (cur) {
        wordsLaid(ctx, cur, box.w - 74);
        const mood = lineMood(cur), dark = mood === 'fourth';
        if (dark && !modal) dim(ctx, 0.35);
        const typing = cur.shown < cur.chars;
        const away = modal && leaving ? Math.max(0, eng.time - leaving.t0) : 0;
        if (away > 0) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - away / ((TD && TD.offer.leaveTime) || 1.8)); }
        const mf = LT() ? LT().modalFace : MODAL_FACE, fb = faceBox();
        if (modal) drawJonny(ctx, mf.x - away * away * 260, mf.y + Math.abs(Math.sin(away * 9)) * -8, mf.s, mood, typing, t, true, 'modal', { blipT: cur.blipT });
        else drawJonny(ctx, fb.x, fb.y, fb.s, mood, typing, t, false, 'tut', { blipT: cur.blipT });
        drawBubble(ctx, t, box, mood, dark);
        bubbleRect = box;
        if (!modal) { UI.box(ctx, box.x + 18, box.y - 26 * fk, 96 * fk, 26 * fk, { colour: P.GOLD, radius: 8, emboss: 2 }); UI.text(ctx, 'JONNY', box.x + 18 + 48 * fk, box.y - 13 * fk, { size: 16 * fk, colour: P.BLACK, shadow: false }); }
        if (dark) UI.text(ctx, '(off the record)', box.x + box.w - 16, box.y + 16, { size: 13 * fk, colour: '#7F9099', align: 'right', shadow: false });
        drawText(ctx, t, box, cur);
        if (!typing && cur.autoHold < 0 && !cur.auto && (cur.manual || !talkingOurs()) && !(modal && !queue.length)) moreArrow(ctx, box, t, dark, 22);
        if (away > 0) ctx.restore();
      }
      // TO DO und "Wiederholen"
      const todo = active ? todoText() : '';
      if (todo && !reacting && waitingForAction()) {
        const label = 'TO DO: ' + todo, x = box.x + 18 + (cur ? 106 * fk : 0);
        ctx.font = UI.font(16 * fk);
        const w = ctx.measureText(label).width + 28;
        UI.box(ctx, x, box.y - 26 * fk, w, 26 * fk, { colour: P.PANEL_DARK, radius: 13, emboss: 2, outline: P.GOLD, outlineWidth: 2 });
        UI.text(ctx, label, x + w / 2, box.y - 13 * fk, { size: 16 * fk, colour: P.GOLD, shadow: false });
        todoRect = { x, y: box.y - 26 * fk, w, h: 26 * fk };
        const hint = TD ? TD.wording.repeat[MOB ? 'touch' : 'mouse'] : '';
        if (hint) UI.text(ctx, hint, x + w + 10, box.y - 13 * fk, { size: 13 * fk, colour: P.TEXT_DIM, align: 'left' });
        if (!cur) { const fb = faceBox(); drawJonny(ctx, fb.x, fb.y, fb.s, 'neutral', false, t, false, 'tut'); }
      }
      for (const b of buttons()) UI.button(ctx, b, t);
      if (modal && stageO >= 3 && promptChoice === null) UI.text(ctx, stageO === 3 ? TD.offer.close : TD.offer.really, B.tutX.x + B.tutX.w / 2, B.tutX.y + B.tutX.h + 14 * fk, { size: 14 * fk, colour: P.TEXT_DIM });
    }

    // ── Abschlusskarte "What you learned" (H §4.7) ────────────────────────
    function showCard() {
      ended = true;
      const ec = TD.endCard;
      const c = ec.comments.find((x) => offScript >= x.min && offScript <= x.max) || ec.comments[0];
      card = { t0: eng.time, comment: c.text, mood: c.mood, secret: c.secret || null, pose: offScript === 0 ? (ART && ART.poseForEvent('card_perfect')) || 'frame_photo' : (ART && ART.poseForEvent('card')) || 'point_left' };
      clearTalk();
      pending = [];
      sfx('fanfare');
      eng.emit(640, 300, { count: 60, colours: [P.GOLD, '#FFFFFF', P.GREEN], speed: 520, size: 9, life: 1.2, shape: 'star' });
    }
    function drawCard(ctx, t) {
      const ec = TD.endCard, k = Math.min(1, (eng.time - card.t0) / 0.35), s = 0.7 + 0.3 * (1 - Math.pow(1 - k, 3));
      dim(ctx, 0.55);
      const x = MOB ? 140 : 300, y = 70, w = MOB ? 760 : 660, h = 560;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-(x + w / 2), -(y + h / 2));
      UI.box(ctx, x, y, w, h, { colour: P.PANEL, radius: 18, emboss: 5, outline: P.GOLD, outlineWidth: 3 });
      UI.dynaText(ctx, ec.title, x + w / 2, y + 42, { size: 40, colour: P.GOLD, time: t, wave: 1.5 });
      lessons.forEach((l, i) => {
        const col = i < 7 ? 0 : 1, row = i % 7, lx = x + 34 + col * (w / 2 - 10), ly = y + 96 + row * 46;
        const ok = l.practised;
        UI.box(ctx, lx, ly - 13, 26, 26, { colour: ok ? P.GREEN : P.PANEL_DARK, radius: 6, emboss: 2, outline: ok ? P.GOLD : P.TEXT_DIM, outlineWidth: 2, shadow: false });
        if (ok) UI.text(ctx, '✓', lx + 13, ly, { size: 20, colour: '#FFFFFF' });
        UI.text(ctx, l.name, lx + 38, ly - 4, { size: 17, colour: ok ? P.WHITE || '#FFFFFF' : P.TEXT_SOFT, align: 'left' });
        UI.text(ctx, ok ? ec.practised : ec.remind, lx + 38, ly + 13, { size: 12, colour: ok ? P.GREEN : P.TEXT_DIM, align: 'left' });
      });
      UI.box(ctx, x + 24, y + 432, w - 48, 82, { colour: P.PANEL_DARK, radius: 12, shadow: false });
      UI.text(ctx, ec.offScript.replace('{n}', offScript), x + w / 2, y + 456, { size: 22, colour: P.GOLD });
      const c = makeLine(card.comment, card.mood); c.shown = c.chars;
      const plain = c.words.map((q) => q.t).join('');
      UI.text(ctx, plain, x + w / 2, y + 490, { size: UI.FONT && plain.length > 60 ? 15 : 18, colour: P.TEXT_SOFT });
      ctx.restore();
      // Jonny rechts neben der Karte
      const fx = MOB ? 920 : 980, fy = 300;
      drawJonny(ctx, fx, fy, 3, card.mood, false, t, true, 'tut');
      for (const b of buttons()) UI.button(ctx, b, t);
    }

    // ── Klicks und Knöpfe ─────────────────────────────────────────────────
    function inBubble(m) {
      const b = bubbleRect || bubbleBox(), F = faceBox();
      return (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) || (!modal && m.x >= F.x - 4 && m.x <= F.x + 64 * F.s + 4 && m.y >= F.y - 4 && m.y <= F.y + 64 * F.s + 28);
    }
    function click(m) {
      if (card) return false;
      if (active && todoRect && UI.inside(todoRect, m)) { repeat(); return true; }
      if (!cur || (!active && !modal && !confirmSkip) || !inBubble(m)) return false;
      if ((modal && promptChoice === null && !queue.length) || confirmSkip) { if (cur.shown < cur.chars) { cur.shown = cur.chars; cur.doneT = eng.time; } return true; }
      advance();
      return true;
    }
    function buttons() {
      if (modal && promptChoice === null) return stageO >= 3 ? [B.tutYes, B.tutNo, B.tutX] : [B.tutYes, B.tutNo];
      if (confirmSkip && cur && cur.shown >= cur.chars) return [B.tutYes, B.tutNo];
      if (card && eng.time - card.t0 > 0.6) return [B.tutDone];
      return [];
    }
    // "Repeat that" (J / Tippen auf TO DO): letzte Anweisung noch einmal; beim dritten Mal ein Witz
    function repeat() {
      if (!active || card || ended || confirmSkip || skipping) return;
      const b = curBeat();
      if (!b || b.done || b.dropped) return;
      repeatCount++;
      if (repeatCount >= 3) { repeatCount = 0; react('repeat3'); return; }
      if (!pending.length && b.lines && b.lines.length) { pending = [b.lines[b.lines.length - 1]]; manualPending = true; }
      cur = null; queue = [];
      feed();
    }

    // ── Angebot beim ersten PLAY (H §4.1, O1-O7) ──────────────────────────
    let promptCb = null, promptChoice = null, stageO = 0, leaving = null, saidNo = false;
    const offerLines = (k) => TD.offer[k];
    function prompt(cb) {
      modal = true; promptCb = cb; promptChoice = null; stageO = 0; leaving = null; saidNo = false;
      Object.assign(B.tutYes, { x: 560, y: 400, label: TD.offer.yes, colour: P.GREEN, size: 26, w: 220 });
      Object.assign(B.tutNo, { x: 800, y: 400, label: TD.offer.no, colour: P.RED, size: 24, w: 210 });
      if (LT()) { Object.assign(B.tutYes, LT().yes); Object.assign(B.tutNo, LT().no, { label: TD.offer.no }); Object.assign(B.tutX, LT().x); }
      say(offerLines('O1'), { manual: false, key: 'O1' });
      cur.autoHold = -1;
    }
    function finishPrompt(yes, delay) {
      promptChoice = yes;
      eng.after(delay, () => { modal = false; cur = null; queue = []; leaving = null; const cb = promptCb; promptCb = null; if (cb) cb(yes); });
    }
    function sayOffer(key) { say(offerLines(key), { manual: false, key }); if (cur) cur.autoHold = -1; }
    function answer(yes) {
      if (confirmSkip) return answerSkip(yes);
      if (promptChoice !== null) return;
      // ab O4 ist auch der "Nein"-Knopf ein Ja
      if (yes || stageO >= 2) {
        sayOffer(saidNo ? 'O7' : 'O2');
        sfx('chime');
        finishPrompt(true, (TD.offer.startDelay || 1.8) + 0.6);
        return;
      }
      saidNo = true;
      if (stageO === 0) { stageO = 1; B.tutNo.label = TD.offer.stillNo; sayOffer('O3'); sfx('card'); return; }
      // O4: "Nein" wird ein Ebenbild von "Ja", oben rechts erscheint ein X
      stageO = 3;
      Object.assign(B.tutNo, { label: B.tutYes.label, colour: B.tutYes.colour, size: B.tutYes.size, w: B.tutYes.w });
      if (B.tutNo.juice) { B.tutNo.juice.up(0.5, 0.08); B.tutYes.juice.up(0.5, 0.08); }
      sfx('magic');
      sayOffer('O4');
      stageO = 3;
    }
    function closeX() {
      if (promptChoice !== null || stageO < 3) return;
      if (stageO === 3) { stageO = 4; sfx('card'); sayOffer('O5'); return; }
      // O6: er geht traurig weg
      stageO = 5;
      sayOffer('O6');
      leaving = { t0: eng.time + 2.6 };
      sfx('gameover');
      finishPrompt(false, 2.6 + ((TD && TD.offer.leaveTime) || 1.8));
    }

    // ── Überspringen (Pause > Skip tutorial) ──────────────────────────────
    let onSkipDone = null, savedPending = [];
    function requestSkip(done) {
      if (!active || card || ended || confirmSkip || skipping) return false;
      confirmSkip = true; onSkipDone = done; savedPending = pending.slice();
      clearTalk(); pending = [];
      Object.assign(B.tutYes, { x: 560, y: 470, label: 'Skip', colour: P.RED, size: 24, w: 180 });
      Object.assign(B.tutNo, { x: 760, y: 470, label: 'Stay', colour: P.GREEN, size: 24, w: 180 });
      if (LT()) { Object.assign(B.tutYes, LT().yes, { label: 'Skip' }); Object.assign(B.tutNo, LT().no, { label: 'Stay' }); }
      say(RD.categories.skip_confirm.entries[0], { manual: true, src: 'react', key: 'skip_confirm' });
      return true;
    }
    function answerSkip(yes) {
      confirmSkip = false;
      if (yes) { skipping = true; ended = true; react('skip_yes'); }
      else { onSkipDone = null; react('skip_no'); pending = savedPending; manualPending = true; }
    }

    // ── Start und Ende ────────────────────────────────────────────────────
    function start(opts = {}) {
      active = true; modal = false; ended = false; card = null; confirmSkip = false; skipping = false;
      beats = JSON.parse(JSON.stringify(TD.beats)); beatIdx = -1; pending = []; retryQueue = [];
      lessons = TD.lessons.map((l) => Object.assign({ practised: false, explained: false }, l));
      offScript = 0; reactions = 0; reacting = false; reactRot = {}; lastActionT = {}; holdToggles = []; lastFiddleT = -99;
      targetValue = 0; lastTotal = 0; lastHand = ''; lastResultValue = 0; won1 = false; showdownWon = false; freePlayed = false;
      idleCount = 0; lastInput = eng.time; repeatCount = 0; gaveBuild = false; boughtRelics = []; rerollNo = 0; rigResult = null; shopTopped = false;
      const runs = opts.runs || 0;
      tutorialNumber = runs + 1;
      returningKey = runs >= 2 ? 'third' : runs === 1 ? 'second' : opts.declined ? 'declined' : '';
      returningDone = false;
      clearTalk();
      const v = viewOf('tut'); if (v) { v.live = null; v.heldPose = null; }
    }
    function stop() { active = false; modal = false; card = null; confirmSkip = false; skipping = false; clearTalk(); pending = []; }
    // Ereignisse aus game.js (Systemmomente; Spieleraktionen gehen über action())
    function event(name, data = {}) {
      if (!active) return;
      switch (name) {
        case 'hold': case 'unhold': action({ type: 'hold', on: name === 'hold', v: data.v }); break;
        case 'reroll': action({ type: 'reroll' }); break;
        case 'play': action({ type: 'play' }); break;
        case 'shift': action({ type: 'shift' }); break;
        case 'buy': action({ type: 'buy', id: itemId(data.item), itemType: data.item && data.item.type, name: data.name }); break;
        case 'use': action({ type: 'use', id: itemId(data.item), itemType: data.item && data.item.type }); break;
        case 'sell': action({ type: 'sell', id: itemId(data.item), itemType: data.item && data.item.type, name: data.name }); break;
        case 'shopReroll': action({ type: 'shopReroll' }); break;
        case 'leaveShop': leaveShop(); action({ type: 'next' }); break;
        case 'tipPinned': action({ type: 'pin' }); break;
        case 'drag': case 'vault': action({ type: 'other' }); break;
        case 'scored': scored(data); break;
        case 'roundWon': roundWon(); break;
        case 'shop': enterShop(); break;
        default:
      }
    }
    // Eindeutige Kennung einer Ware: Relikt-Id, Handname (Constellation), Würfelart, Upgrade-Id
    function itemId(it) {
      if (!it) return '';
      if (it.type === 'constellation') return it.hand;
      if (it.type === 'die') return it.dieType || (it.die && it.die.type) || '';
      return it.id || '';
    }

    return {
      get active() { return active; }, get modal() { return modal || confirmSkip || !!card; }, get card() { return !!card; },
      get offScript() { return offScript; }, get secret() { return card ? card.secret : null; }, get skipped() { return skipping; },
      head: (mood, blink) => paintJonny(mood || 'neutral', false, !!blink, 0, true),
      makeLine, tickLine, drawSpeech, lineMood, moods: ART ? Object.keys(ART.moods) : Object.keys(FACES),
      face: (ctx, x, y, s, mood, t, talking, key) => drawJonny(ctx, x, y, s, mood, !!talking, t, false, key || 'shop'),
      portrait: (ctx, x, y, s, mood, t, key) => drawJonny(ctx, x, y, s, mood, false, t, true, key || 'portrait'),
      pose, setLive, art: ART, view: viewOf,
      beginHand() { rigResult = null; }, beginReroll() {}, roundStart() {},
      start, stop, prompt, answer, closeX, event, rig, shopItem, extraHand, target, update, draw, click, buttons, advance, repeat, requestSkip,
      holdRoundWon() {
        if (!active || ended || S.phase !== 'won') return false;
        if (reacting || pending.length || talkingOurs()) return true;
        const st = stage();
        return beats.some((b) => b.when === 'roundwon' && b.stage === st && !b.done && !b.dropped && ifHolds(b.if));
      },
      // nur für Tests
      _dbg: () => ({ beat: curBeat() && curBeat().id, item: curBeat() && curBeat().item, wait: curBeat() && curBeat().wait, done: curBeat() && curBeat().done, stage: stage(), offScript, reacting, card: !!card,
        line: cur && cur.words.map((w) => w.t).join('').slice(0, 80), mood: cur && lineMood(cur), lessons: lessons.filter((l) => l.practised).map((l) => l.id), pending: pending.length, target: targetValue }),
    };
  };
})();
