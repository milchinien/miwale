// Nimmt Gameplay-Trailer fuer die Spieleseite auf: startet das Spiel aus public/
// in einem kopflosen Browser und haelt dessen Uhr an. Jedes Bild wird einzeln
// weitergerechnet und erfasst, das Video ruckelt also auch auf einem
// ausgelasteten Rechner nicht.
//
//   node tools/trailer-aufnahme.mjs <spiel-id> [--probe] [--ziel ordner]
//
// --probe macht statt des Videos nur ein Kontaktblatt (ein Bild je Sekunde).
// Die Szenen je Spiel stehen in tools/trailer-szenen.mjs. Braucht ffmpeg.
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { SZENEN } from './trailer-szenen.mjs';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const wurzel = join(site, 'public');
const args = process.argv.slice(2);
const id = args[0];
const probe = args.includes('--probe');
const ziel = args.includes('--ziel') ? resolve(args[args.indexOf('--ziel') + 1]) : join(site, 'assets/games/shop');
const szene = SZENEN[id];
if (!szene) { console.error('Aufruf: node tools/trailer-aufnahme.mjs <' + Object.keys(SZENEN).join('|') + '> [--probe] [--ziel ordner]'); process.exit(1); }
const FPS = 30;
const BREITE = szene.breite || 1280, HOEHE = szene.hoehe || 720;

const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  try {
    let pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pfad.endsWith('/')) pfad += 'index.html';
    const datei = normalize(join(wurzel, pfad));
    if (!datei.startsWith(wurzel + sep)) throw new Error('ausserhalb');
    let inhalt = await readFile(datei);
    const typ = TYP[extname(datei).toLowerCase()] || 'application/octet-stream';
    if (szene.oeffnen && /javascript/.test(typ)) {
      // Testzugang nur in der ausgelieferten Kopie, die Datei bleibt, wie sie ist
      let text = inhalt.toString('utf8');
      for (const [alt, neu] of szene.oeffnen) text = text.replace(alt, neu);
      inhalt = Buffer.from(text);
    }
    res.writeHead(200, { 'content-type': typ, 'cache-control': 'no-store' }).end(inhalt);
  } catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const basis = 'http://127.0.0.1:' + server.address().port;

// Kuenstliche Uhr im Spiel. __uhr.weiter(ms) rechnet Timer, Animationsbilder und
// CSS-Animationen um diese Zeit weiter; von selbst laeuft nichts.
function uhrEinbauen() {
  const echt = { st: window.setTimeout.bind(window), D: Date, jetzt: performance.now.bind(performance) };
  let t = 0, nr = 1;
  const start = echt.D.now();
  const timer = new Map();
  let raf = new Map();
  performance.now = () => t;
  class Datum extends echt.D { constructor(...a) { if (a.length) super(...a); else super(start + t); } static now() { return start + t; } }
  window.Date = Datum;
  const neu = (fn, ms, a, je) => { const k = nr++; const d = Math.max(+ms || 0, je ? 4 : 0); timer.set(k, { fn, a, wann: t + d, je: je ? d : 0 }); return k; };
  window.setTimeout = (fn, ms, ...a) => neu(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => neu(fn, ms, a, true);
  window.clearTimeout = window.clearInterval = (k) => { timer.delete(k); };
  window.requestAnimationFrame = (fn) => { const k = nr++; raf.set(k, fn); return k; };
  window.cancelAnimationFrame = (k) => { raf.delete(k); };
  const ruf = (fn, ...a) => { try { if (typeof fn === 'function') fn(...a); } catch (e) { console.error(e); } };
  const gesehen = new WeakSet();
  window.__uhr = {
    get t() { return t; },
    pause: (ms) => new Promise((ok) => echt.st(ok, ms)),
    weiter(ms) {
      const ende = t + ms;
      for (let n = 0; n < 5000; n++) {
        let erster = null, ek = 0;
        for (const [k, x] of timer) if (x.wann <= ende && (!erster || x.wann < erster.wann)) { erster = x; ek = k; }
        if (!erster) break;
        t = Math.max(t, erster.wann);
        if (erster.je) erster.wann = t + erster.je; else timer.delete(ek);
        ruf(erster.fn, ...erster.a);
      }
      t = ende;
      const jetzt = raf; raf = new Map();
      for (const fn of jetzt.values()) ruf(fn, t);
      for (const a of document.getAnimations()) {
        try {
          if (!gesehen.has(a)) { gesehen.add(a); a.pause(); if (a.currentTime == null) a.currentTime = 0; }
          if (a.playState !== 'paused') continue;
          const bis = a.effect.getComputedTiming().endTime;
          const neuT = (+a.currentTime || 0) + ms;
          if (neuT >= bis) a.finish(); else a.currentTime = neuT;
        } catch { /* Animation ist inzwischen weg */ }
      }
    }
  };
}

const browser = await chromium.launch({ channel: szene.kanal, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const seite = await browser.newPage({ viewport: { width: BREITE, height: HOEHE }, deviceScaleFactor: szene.schaerfe || 1, reducedMotion: 'no-preference' });
const fehler = new Set();
seite.on('pageerror', (e) => fehler.add(String(e.message).slice(0, 200)));
const cdp = await seite.context().newCDPSession(seite);
if (szene.speicher) await seite.addInitScript((s) => { if (sessionStorage.__da) return; sessionStorage.__da = 1; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, szene.speicher);
await seite.addInitScript(uhrEinbauen);

await mkdir(ziel, { recursive: true });
const name = szene.datei || id;
const roh = join(ziel, name + (probe ? '-probe.jpg' : '-trailer.webm'));
const filter = probe
  ? ['-vf', 'scale=480:-2,tile=4x5', '-frames:v', '1', '-q:v', '4']
  : ['-vf', 'scale=960:540:flags=' + (szene.pixelig ? 'area' : 'lanczos') + ',format=yuv420p', '-c:v', 'libvpx-vp9', '-crf', String(szene.crf || 36), '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3', '-an'];
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-threads', '2', ...filter, roh], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffEnde = new Promise((ok) => ff.on('close', ok));
let bilder = 0, ausschnitt = null;
const bild = async () => {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true, ...(ausschnitt ? { clip: { ...ausschnitt, scale: BREITE / ausschnitt.width } } : {}) });
  bilder++;
  const roh64 = Buffer.from(data, 'base64');
  if (!ff.stdin.write(roh64)) await new Promise((ok) => ff.stdin.once('drain', ok));
};

const k = {
  seite, basis, probe, breite: BREITE, hoehe: HOEHE,
  eval: (fn, a) => seite.evaluate(fn, a),
  oeffne: async (pfad) => { await seite.goto(basis + pfad, { waitUntil: 'load' }); },
  // nur dieses Rechteck filmen (16:9, in CSS-Pixeln), null = ganzes Fenster
  ausschnitt: (r) => { ausschnitt = r; },
  // Zeit vergeht ohne Aufnahme. echt: dabei Luft lassen, damit Bilder, Schriften und Worker laden
  lauf: async (sek, tick, echt = 0) => {
    const n = Math.round(sek * FPS);
    if (tick) for (let i = 0; i < n; i++) { await tick(i / FPS); await seite.evaluate(async ([ms, e]) => { __uhr.weiter(ms); await __uhr.pause(e); }, [1000 / FPS, echt]); }
    else await seite.evaluate(async ([anz, ms, e]) => { for (let i = 0; i < anz; i++) { __uhr.weiter(ms); if (e || i % 10 === 0) await __uhr.pause(e); } }, [n, 1000 / FPS, echt]);
  },
  film: async (sek, tick, echt = 0) => {
    const n = Math.round(sek * FPS);
    for (let i = 0; i < n; i++) {
      if (tick) await tick(i / FPS, i);
      await seite.evaluate(async ([ms, e]) => { __uhr.weiter(ms); await __uhr.pause(e); }, [1000 / FPS, echt]);
      if (!probe || i % FPS === 0) await bild();
    }
  },
  warte: async (fn, sek = 60, arg) => {
    for (let i = 0; i < sek * 10; i++) { if (await seite.evaluate(fn, arg)) return; await k.lauf(0.1, null, 10); }
    throw new Error('Wartezeit abgelaufen: ' + String(fn).slice(0, 120));
  }
};

const t0 = Date.now();
let kaputt = null;
try { await szene.spiele(k); } catch (e) { kaputt = e; if (probe) await bild().catch(() => {}); }
ff.stdin.end();
await ffEnde;
await browser.close();
server.close();
if (kaputt) console.error('ABBRUCH:', kaputt.message);
if (fehler.size) console.log('Fehler im Spiel:', [...fehler]);
if (kaputt && !probe) await rm(roh, { force: true });
else if (!probe) {
  // Vorschaubild: ein Bild aus dem Video, das das Spiel gut zeigt
  await new Promise((ok) => spawn('ffmpeg', ['-v', 'error', '-y', '-ss', String(szene.poster || 1), '-i', roh, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', roh.replace(/webm$/, 'webp')], { stdio: 'inherit' }).on('close', ok));
}
console.log(id + ': ' + bilder + ' Bilder, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s → ' + roh);
process.exit(kaputt ? 1 : 0);
