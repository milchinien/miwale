// Startseiten-Editor: legt fest, welche Spiele auf miwale.com/ wo stehen
// (Highlights, Trends, "Neu", Reihenfolge, ein- und ausblenden).
//
//   npm run startseite      startet den Dev-Server und oeffnet den Editor
//   npm run dev             dann http://localhost:5310/startseite-editor
//
// Den Editor gibt es NUR hier, im Vite-Dev-Server auf dem eigenen Rechner:
//  - Er liegt in tools/. Weder das Dockerfile noch tools/build-site.mjs kopieren
//    ihn, auf miwale.com existiert er nicht (tools/startseite.test.mjs prueft das).
//  - Er antwortet nur Anfragen vom eigenen Rechner (127.0.0.1/::1) an localhost.
//    Der Dev-Server ist sonst im WLAN offen, damit man am Handy testen kann.
//  - Schreiben geht nur von der Editor-Seite selbst (Origin, eigener Header,
//    JSON), damit keine fremde Webseite im Browser ueber localhost speichern kann.
//
// Gespeichert wird in shop/startseite.js. Live geht das erst mit "Live stellen":
// Der Editor committet NUR diese Datei auf main und schiebt sie zu GitHub; der
// Server holt das neue Image nach ein paar Minuten.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { katalogLesen, startseiteLesen } from './seiten-lib.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const SEITE_HTML = fileURLToPath(new URL('./startseite-editor.html', import.meta.url));
export const DATEI = 'shop/startseite.js';
export const SEITE = '/startseite-editor';
const API = '/__startseite/';
const LIVE = 'https://miwale.com';
export const FELDER = ['highlights', 'trends', 'neu', 'reihenfolge', 'versteckt'];
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

// ---- Wer darf ----------------------------------------------------------------------

const LOKALE_ADRESSE = /^(::1|127\.|::ffff:127\.)/;
const LOKALER_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;

/** Nur vom eigenen Rechner und nur unter localhost (auch gegen DNS-Rebinding). */
export function erlaubt(req) {
  return LOKALE_ADRESSE.test(req.socket?.remoteAddress || '') && LOKALER_HOST.test(String(req.headers.host || ''));
}

/** Schreiben nur von der Editor-Seite selbst. */
export function schreibenErlaubt(req) {
  return erlaubt(req) &&
    req.headers.origin === 'http://' + req.headers.host &&
    req.headers['x-miwale-editor'] === '1' &&
    /^application\/json\b/i.test(String(req.headers['content-type'] || ''));
}

// ---- Datei -------------------------------------------------------------------------

// Erwartete Fehler: Hinweis (409, fuer den Menschen) und Ungueltig (400). Beide
// landen als Meldung im Editor, nicht im Server-Log.
class Hinweis extends Error {}
class Ungueltig extends Error {}

/** Prueft eine Einstellung aus dem Editor und gibt sie bereinigt zurueck. */
export function einstellungPruefen(roh) {
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) throw new Ungueltig('Keine Einstellung');
  const sauber = {};
  for (const feld of FELDER) {
    const liste = roh[feld] === undefined ? [] : roh[feld];
    if (!Array.isArray(liste) || liste.length > 1000) throw new Ungueltig('Feld ' + feld + ' ist keine Liste');
    for (const id of liste) if (typeof id !== 'string' || !ID.test(id)) throw new Ungueltig('Ungueltige Spiel-ID in ' + feld + ': ' + String(id).slice(0, 40));
    sauber[feld] = [...new Set(liste)];
  }
  return sauber;
}

/** Inhalt von shop/startseite.js. */
export function startseiteDatei(einstellung) {
  const e = einstellungPruefen(einstellung);
  return `// Startseite von miwale.com: welche Spiele wo stehen.
//
// Geschrieben vom Startseiten-Editor, den es nur lokal gibt: npm run startseite
// (oder npm run dev, dann http://localhost:5310/startseite-editor).
// Von Hand aendern geht auch. Angewendet von shop/startseite-ordnen.js.
//
// highlights:  das grosse Banner ganz oben, in dieser Reihenfolge
// trends:      Flamme "Trending #1, #2 ...", stehen vorn in "Beliebt & neu"
// neu:         Abzeichen "Neu" (wenn das Spiel keine Flamme hat)
// reihenfolge: "Alle Spiele" (Beliebt), Suche und "Beliebt & neu" nach den Trends
// versteckt:   gar nicht auf der Startseite; /games/<id> bleibt per Link erreichbar
//
// Spiele, die hier fehlen (neu dazugekommen), stehen hinten und nicht im Banner.
// Was die Online-Verwaltung (/admin, Reiter Spiele) hervorhebt oder ausblendet,
// gilt zusaetzlich: hervorgehobene stehen dann ganz vorn.
window.MIWALE_STARTSEITE = ${JSON.stringify(e, null, 2)};
`;
}

const gleich = (a, b) => String(a).replace(/\r\n/g, '\n').trim() === String(b).replace(/\r\n/g, '\n').trim();

function einstellungAusText(text) {
  const window = {};
  new Function('window', text)(window);
  return window.MIWALE_STARTSEITE || null;
}

// ---- Git ---------------------------------------------------------------------------

function gitBauen(wurzel) {
  return (...args) => new Promise((resolve, reject) => {
    execFile('git', args, {
      cwd: wurzel, windowsHide: true, timeout: 90_000, maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    }, (fehler, stdout, stderr) => {
      if (fehler) { fehler.ausgabe = String(stderr || stdout || fehler.message).trim(); reject(fehler); }
      else resolve(String(stdout));
    });
  });
}


/** Beschreibt fuer die Commit-Nachricht, was sich geaendert hat. */
export function aenderungBeschreiben(alt, neu, name = (id) => id) {
  const a = alt || {};
  const namen = (liste) => (liste.length ? liste.map(name).join(', ') : '(keine)');
  const teile = [];
  const zeilen = [];
  const pruefen = (feld, titel, mitListe = true) => {
    if (JSON.stringify(a[feld] || []) === JSON.stringify(neu[feld] || [])) return;
    teile.push(titel);
    if (mitListe) zeilen.push(titel + ': ' + namen(neu[feld] || []));
  };
  pruefen('highlights', 'Highlights');
  pruefen('trends', 'Trends');
  pruefen('neu', 'Neu');
  pruefen('versteckt', 'Ausgeblendet');
  pruefen('reihenfolge', 'Reihenfolge', false);
  const titel = 'Startseite: ' + (teile.length ? teile.join(', ') + ' angepasst' : 'aktualisiert');
  return titel + '\n\nGeaendert mit dem Startseiten-Editor.' + (zeilen.length ? '\n\n' + zeilen.join('\n') : '');
}

/**
 * Committet shop/startseite.js auf main und schiebt es zu GitHub. Nimmt nie
 * andere Dateien oder fremde, noch nicht hochgeladene Commits mit.
 */
export async function liveStellen({ wurzel = REPO, git = gitBauen(wurzel), name } = {}) {
  const zweig = (await git('rev-parse', '--abbrev-ref', 'HEAD')).trim();
  if (zweig !== 'main') throw new Hinweis(`Das Projekt ist gerade auf dem Branch „${zweig}“. Live stellen geht nur von „main“ aus. Sag Claude Bescheid.`);
  try { await git('fetch', '--quiet', 'origin', 'main'); }
  catch (f) { throw new Hinweis('GitHub ist nicht erreichbar: ' + (f.ausgabe || f.message)); }
  const hinterher = Number((await git('rev-list', '--count', 'HEAD..origin/main')).trim());
  if (hinterher) {
    try { await git('merge', '--ff-only', '--quiet', 'origin/main'); }
    catch { throw new Hinweis('Auf GitHub gibt es neuere Änderungen, die sich nicht von selbst übernehmen lassen. Sag Claude Bescheid.'); }
  }
  const fremd = [...new Set((await git('log', '--name-only', '--format=', 'origin/main..HEAD')).split('\n').map((x) => x.trim()).filter((x) => x && x !== DATEI))];
  if (fremd.length) throw new Hinweis('Auf main liegen noch andere Änderungen, die nicht hochgeladen sind (' + fremd.slice(0, 4).join(', ') + (fremd.length > 4 ? ' …' : '') + '). Die sollen nicht aus Versehen mit live gehen. Sag Claude Bescheid.');

  let commit = null;
  if ((await git('status', '--porcelain', '--', DATEI)).trim()) {
    let alt = null;
    try { alt = einstellungAusText(await git('show', 'HEAD:' + DATEI)); } catch { /* neue Datei */ }
    const neu = einstellungPruefen(startseiteLesen(wurzel));
    const wer = [];
    const gesetzt = async (k) => { try { return (await git('config', k)).trim(); } catch { return ''; } };
    if (!(await gesetzt('user.name')) || !(await gesetzt('user.email'))) {
      const [an, ae] = (await git('log', '-1', '--format=%an%n%ae')).split('\n');
      wer.push('-c', 'user.name=' + an.trim(), '-c', 'user.email=' + ae.trim());
    }
    await git('add', '--', DATEI);
    await git(...wer, 'commit', '--quiet', '-m', aenderungBeschreiben(alt, neu, name), '--', DATEI);
    commit = (await git('rev-parse', '--short', 'HEAD')).trim();
  }
  const vorn = Number((await git('rev-list', '--count', 'origin/main..HEAD')).trim());
  if (!vorn) return { hochgeladen: false, commit };
  try { await git('push', '--quiet', 'origin', 'HEAD:main'); }
  catch (f) { throw new Hinweis('Hochladen hat nicht geklappt: ' + (f.ausgabe || f.message)); }
  return { hochgeladen: true, commit: commit || (await git('rev-parse', '--short', 'HEAD')).trim() };
}

/** Ist der lokale Stand schon committet und hochgeladen? (ohne Netz) */
async function lokalerStand(git) {
  try {
    const zweig = (await git('rev-parse', '--abbrev-ref', 'HEAD')).trim();
    const geaendert = Boolean((await git('status', '--porcelain', '--', DATEI)).trim());
    let offen = false;
    try { offen = Boolean((await git('log', '--format=%h', 'origin/main..HEAD', '--', DATEI)).trim()); } catch { /* kein origin/main */ }
    return { zweig, nichtHochgeladen: geaendert || offen };
  } catch {
    return { zweig: null, nichtHochgeladen: null };
  }
}

// ---- Live-Seite --------------------------------------------------------------------

async function holenText(url, ms = 8000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'cache-control': 'no-cache' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

/** Community-Spiele und Einstellungen der Online-Verwaltung von miwale.com. Nur JSON lesen, nichts ausfuehren. */
async function onlineLesen(live) {
  const text = await holenText(live + '/api/studio/katalog.js');
  const wert = (name) => {
    const m = new RegExp('^window\\.' + name + ' = (.*);$', 'm').exec(text);
    return m ? JSON.parse(m[1]) : null;
  };
  const community = (wert('MIWALE_COMMUNITY') || []).filter((s) => s && typeof s.id === 'string' && ID.test(s.id));
  const seite = wert('MIWALE_SEITE') || {};
  const spiele = seite.spiele || {};
  const abs = (p) => (typeof p === 'string' && p.startsWith('/') ? live + p : p || '');
  return {
    community: community.map((s) => ({ id: s.id, name: String(s.name || s.id), bild: abs(s.kapsel || s.bild), quelle: 'community', veroeffentlicht: s.veroeffentlicht || '' })),
    hervorgehoben: Array.isArray(spiele.hervorgehoben) ? spiele.hervorgehoben.filter((x) => typeof x === 'string') : [],
    versteckt: Array.isArray(spiele.versteckt) ? spiele.versteckt.filter((x) => typeof x === 'string') : [],
  };
}

// ---- Anfragen ----------------------------------------------------------------------

function senden(res, status, daten) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(daten));
}

function koerperLesen(req, grenze = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', (stueck) => { text += stueck; if (text.length > grenze) { reject(new Ungueltig('zu gross')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(text || 'null')); } catch { reject(new Ungueltig('Kein JSON')); } });
    req.on('error', reject);
  });
}

/**
 * Middleware fuer den Editor. optionen.wurzel (Repo), optionen.live (Adresse der
 * Live-Seite, null = nicht nachsehen), optionen.git (fuer Tests).
 */
export function editorMiddleware(optionen = {}) {
  const wurzel = optionen.wurzel || REPO;
  const live = optionen.live === undefined ? LIVE : optionen.live;
  const git = optionen.git || gitBauen(wurzel);
  const pfad = join(wurzel, DATEI);
  let online = { zeit: 0, wert: null };
  let beschaeftigt = false;

  async function onlineHolen() {
    if (!live) return null;
    if (Date.now() - online.zeit < 60_000) return online.wert;
    let wert = null;
    try { wert = await onlineLesen(live); } catch { wert = null; }
    online = { zeit: Date.now(), wert };
    return wert;
  }

  function spieleListe(on) {
    const katalog = katalogLesen(wurzel).map((s) => ({
      id: s.id, name: s.name, bild: s.bild ? '/' + String(s.bild).replace(/^\//, '') : '',
      quelle: s.auto ? 'github' : String(s.spielen || '').startsWith('/jam-spiele/') ? 'jam' : 'katalog',
      veroeffentlicht: s.veroeffentlicht || '',
    }));
    const da = new Set(katalog.map((s) => s.id));
    return katalog.concat(((on && on.community) || []).filter((s) => !da.has(s.id)));
  }

  // Die lokale Test-Verwaltung (npm run dev, /admin mit Passwort "dev") kann Spiele
  // hervorheben und ausblenden. Das wirkt nur auf localhost, nicht live; der
  // Editor sagt es, damit die Vorschau nicht verwirrt.
  function lokaleVerwaltung() {
    try {
      const s = JSON.parse(readFileSync(join(wurzel, '.bewertungen-dev/einstellungen.json'), 'utf8')).spiele || {};
      const liste = (x) => (Array.isArray(x) ? x.filter((id) => typeof id === 'string') : []);
      return { hervorgehoben: liste(s.hervorgehoben), versteckt: liste(s.versteckt) };
    } catch {
      return { hervorgehoben: [], versteckt: [] };
    }
  }

  return async function startseiteEditor(req, res, next) {
    const url = new URL(req.url, 'http://localhost');
    const istSeite = url.pathname === SEITE || url.pathname === SEITE + '/';
    if (!istSeite && !url.pathname.startsWith(API)) return next();
    // Fuer alle anderen gibt es den Editor nicht.
    if (!erlaubt(req)) { res.statusCode = 404; return res.end('Not found'); }

    try {
      if (istSeite && req.method === 'GET') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Frame-Options', 'DENY');
        return res.end(readFileSync(SEITE_HTML, 'utf8'));
      }
      const weg = url.pathname.slice(API.length);

      if (weg === 'daten' && req.method === 'GET') {
        const on = await onlineHolen();
        return senden(res, 200, {
          spiele: spieleListe(on),
          einstellung: existsSync(pfad) ? startseiteLesen(wurzel) : null,
          online: on ? { erreichbar: true, hervorgehoben: on.hervorgehoben, versteckt: on.versteckt } : { erreichbar: false, hervorgehoben: [], versteckt: [] },
          lokal: lokaleVerwaltung(),
          stand: await lokalerStand(git),
        });
      }

      if (weg === 'live-stand' && req.method === 'GET') {
        if (!live) return senden(res, 200, { live: null });
        try {
          const dort = await holenText(live + '/' + DATEI + '?stand=' + Date.now());
          return senden(res, 200, { live: existsSync(pfad) && gleich(dort, readFileSync(pfad, 'utf8')) });
        } catch {
          return senden(res, 200, { live: null });
        }
      }

      if (req.method !== 'POST') return senden(res, 405, { fehler: 'Methode' });
      if (!schreibenErlaubt(req)) return senden(res, 403, { fehler: 'Nur aus dem Editor auf diesem Rechner.' });

      if (weg === 'speichern') {
        const e = einstellungPruefen(await koerperLesen(req));
        writeFileSync(pfad, startseiteDatei(e));
        return senden(res, 200, { ok: true, einstellung: e, stand: await lokalerStand(git) });
      }

      if (weg === 'live') {
        if (beschaeftigt) return senden(res, 409, { fehler: 'Läuft schon.' });
        beschaeftigt = true;
        try {
          const namen = new Map(spieleListe(online.wert).map((s) => [s.id, s.name]));
          const r = await liveStellen({ wurzel, git, name: (id) => namen.get(id) || id });
          return senden(res, 200, { ok: true, ...r, stand: await lokalerStand(git) });
        } finally {
          beschaeftigt = false;
        }
      }

      return senden(res, 404, { fehler: 'Unbekannt' });
    } catch (f) {
      if (f instanceof Hinweis) return senden(res, 409, { fehler: f.message });
      if (f instanceof Ungueltig) return senden(res, 400, { fehler: f.message });
      console.error('[startseite-editor]', f);
      return senden(res, 500, { fehler: f.message });
    }
  };
}

/** Vite-Plugin: nur im Dev-Server (apply: 'serve'), nie im Build. */
export function startseiteEditor(optionen = {}) {
  return {
    name: 'startseite-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(editorMiddleware(optionen));
      server.httpServer?.once('listening', () => {
        const a = server.httpServer.address();
        if (a && typeof a === 'object') setTimeout(() => console.log(`  ➜  Startseite-Editor: http://localhost:${a.port}${SEITE}  (nur auf diesem PC)`), 50);
      });
    },
  };
}
