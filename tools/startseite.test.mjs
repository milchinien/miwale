import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { katalogLesen, startseiteLesen, startseiteAnwenden, startSeite } from './seiten-lib.mjs';
import {
  erlaubt, schreibenErlaubt, einstellungPruefen, startseiteDatei, editorMiddleware, liveStellen,
  aenderungBeschreiben, startseiteEditor, DATEI, SEITE,
} from './startseite-editor.mjs';

const wurzel = fileURLToPath(new URL('..', import.meta.url));

function ordnenLaden() {
  const window = {};
  new Function('window', readFileSync(join(wurzel, 'shop/startseite-ordnen.js'), 'utf8'))(window);
  return window.MIWALE_STARTSEITE_ORDNEN;
}

const spiel = (id, mehr = {}) => ({ id, name: id.toUpperCase(), ...mehr });

// ---- Ordnen ------------------------------------------------------------------------

test('ordnen: Reihenfolge, ausgeblendete, neu dazugekommene hinten', () => {
  const ordnen = ordnenLaden();
  const r = ordnen([spiel('a'), spiel('b'), spiel('c'), spiel('d'), spiel('e')], {
    reihenfolge: ['c', 'a', 'b'], versteckt: ['b'], highlights: [], trends: [], neu: [],
  });
  assert.deepEqual(r.alle.map((s) => s.id), ['c', 'a', 'd', 'e']);
});

test('ordnen: Trend-Rang zaehlt nur sichtbare, Flamme vor "Neu", Highlights in eigener Reihenfolge', () => {
  const ordnen = ordnenLaden();
  const spiele = [spiel('a', { trend: 9 }), spiel('b'), spiel('c', { neu: true }), spiel('d')];
  const r = ordnen(spiele, {
    reihenfolge: ['a', 'b', 'c', 'd'], versteckt: ['b'],
    trends: ['b', 'd', 'a', 'gibts-nicht'], neu: ['d', 'a', 'b'], highlights: ['d', 'b', 'a', 'd'],
  });
  const per = Object.fromEntries(spiele.map((s) => [s.id, s]));
  assert.equal(per.d.trend, 1);
  assert.equal(per.a.trend, 2);
  assert.equal(per.b.trend, undefined, 'ausgeblendet: kein Rang');
  assert.equal(per.c.neu, undefined, 'altes Feld aus dem Katalog gilt nicht mehr');
  assert.equal(per.d.neu, undefined, 'Flamme hat Vorrang');
  assert.equal(per.b.neu, undefined, 'ausgeblendet: kein Abzeichen');
  assert.deepEqual(r.highlights.map((s) => s.id), ['d', 'a']);
});

test('ordnen: ohne Einstellung bleibt alles wie im Katalog', () => {
  const ordnen = ordnenLaden();
  const spiele = [spiel('a', { trend: 1 }), spiel('b', { neu: true })];
  const r = ordnen(spiele, undefined);
  assert.deepEqual(r.alle.map((s) => s.id), ['a', 'b']);
  assert.deepEqual(r.highlights.map((s) => s.id), ['a', 'b']);
  assert.equal(spiele[0].trend, 1);
  assert.equal(spiele[1].neu, true);
});

test('shop/startseite.js ist gueltig und der Katalog traegt keine eigenen trend/neu-Felder mehr', () => {
  const e = startseiteLesen(wurzel);
  assert.ok(e, 'shop/startseite.js fehlt');
  einstellungPruefen(e);
  const katalog = katalogLesen(wurzel);
  const handgeschrieben = new Function('window', readFileSync(join(wurzel, 'shop/spiele.js'), 'utf8') + ';return window.MIWALE_SPIELE')({});
  for (const s of handgeschrieben) assert.ok(!('trend' in s) && !('neu' in s), s.id + ': trend/neu gehoeren in shop/startseite.js');
  const { alle, highlights } = startseiteAnwenden(wurzel, katalog, e);
  assert.ok(alle.length > 0);
  assert.ok(highlights.length > 0, 'mindestens ein Highlight');
});

test('Seite laedt die Startseiten-Dateien vor shop.js', () => {
  const html = readFileSync(join(wurzel, 'index.html'), 'utf8');
  const pos = (src) => html.indexOf(`<script src="${src}" defer></script>`);
  assert.ok(pos('shop/startseite.js') > pos('shop/spiele-auto.js'));
  assert.ok(pos('shop/startseite-ordnen.js') > 0);
  assert.ok(pos('shop/startseite-ordnen.js') < pos('shop/shop.js'));
  assert.ok(pos('shop/startseite.js') < pos('shop/shop.js'));
});

function tempWurzel(einstellung) {
  const ziel = mkdtempSync(join(tmpdir(), 'miwale-startseite-'));
  mkdirSync(join(ziel, 'shop'));
  for (const d of ['index.html', 'shop/spiele.js', 'shop/spiele-auto.js', 'shop/startseite-ordnen.js', 'shop/startseite.js']) copyFileSync(join(wurzel, d), join(ziel, d));
  if (einstellung) writeFileSync(join(ziel, DATEI), startseiteDatei(einstellung));
  return ziel;
}

test('vorab gezeichnete Startseite folgt Reihenfolge und laesst ausgeblendete weg', (t) => {
  const katalog = katalogLesen(wurzel);
  const [a, b, c] = katalog.map((s) => s.id);
  const ziel = tempWurzel({ highlights: [c], trends: [], neu: [], reihenfolge: [c, a, b], versteckt: [b] });
  t.after(() => rmSync(ziel, { recursive: true, force: true }));
  const html = startSeite(ziel);
  assert.ok(!html.includes(`href="/games/${b}"`), 'ausgeblendet');
  assert.ok(html.indexOf(`href="/games/${c}"`) < html.indexOf(`href="/games/${a}"`), 'Reihenfolge');
});

// ---- Datei -------------------------------------------------------------------------

test('einstellungPruefen lehnt Unsinn ab und entfernt Doppelte', () => {
  assert.throws(() => einstellungPruefen(null));
  assert.throws(() => einstellungPruefen([]));
  assert.throws(() => einstellungPruefen({ trends: 'a' }));
  assert.throws(() => einstellungPruefen({ trends: ['../x'] }));
  assert.throws(() => einstellungPruefen({ neu: ['<script>'] }));
  assert.deepEqual(einstellungPruefen({ trends: ['a', 'a', 'b'] }), { highlights: [], trends: ['a', 'b'], neu: [], reihenfolge: [], versteckt: [] });
});

test('startseiteDatei laesst sich wieder lesen', (t) => {
  const e = { highlights: ['x'], trends: ['y'], neu: [], reihenfolge: ['y', 'x'], versteckt: ['z'] };
  const ziel = tempWurzel(e);
  t.after(() => rmSync(ziel, { recursive: true, force: true }));
  assert.deepEqual(startseiteLesen(ziel), e);
});

test('aenderungBeschreiben nennt nur, was sich geaendert hat', () => {
  const alt = { highlights: ['a'], trends: ['a'], neu: [], reihenfolge: ['a', 'b'], versteckt: [] };
  const neu = { ...alt, trends: ['b', 'a'], reihenfolge: ['b', 'a'] };
  const text = aenderungBeschreiben(alt, neu, (id) => id.toUpperCase());
  assert.match(text, /^Startseite: Trends, Reihenfolge angepasst/);
  assert.match(text, /Trends: B, A/);
  assert.doesNotMatch(text, /Highlights:/);
});

// ---- Wer darf ----------------------------------------------------------------------

const anfrage = (adresse, kopf = {}) => ({ socket: { remoteAddress: adresse }, headers: kopf });

test('nur vom eigenen Rechner und nur unter localhost', () => {
  assert.ok(erlaubt(anfrage('127.0.0.1', { host: 'localhost:5310' })));
  assert.ok(erlaubt(anfrage('::1', { host: 'localhost:5310' })));
  assert.ok(erlaubt(anfrage('::ffff:127.0.0.1', { host: '127.0.0.1:5310' })));
  assert.ok(!erlaubt(anfrage('192.168.0.23', { host: 'localhost:5310' })), 'Handy im WLAN');
  assert.ok(!erlaubt(anfrage('::ffff:192.168.0.23', { host: '192.168.0.10:5310' })));
  assert.ok(!erlaubt(anfrage('127.0.0.1', { host: 'boese.example:5310' })), 'DNS-Rebinding');
  assert.ok(!erlaubt(anfrage('127.0.0.1', { host: 'localhost.boese.example' })));
  assert.ok(!erlaubt(anfrage(undefined, { host: 'localhost' })));
});

test('schreiben nur von der Editor-Seite selbst', () => {
  const gut = { host: 'localhost:5310', origin: 'http://localhost:5310', 'x-miwale-editor': '1', 'content-type': 'application/json' };
  assert.ok(schreibenErlaubt(anfrage('127.0.0.1', gut)));
  assert.ok(!schreibenErlaubt(anfrage('127.0.0.1', { ...gut, origin: 'https://boese.example' })), 'fremde Seite');
  assert.ok(!schreibenErlaubt(anfrage('127.0.0.1', { ...gut, origin: undefined })));
  assert.ok(!schreibenErlaubt(anfrage('127.0.0.1', { ...gut, 'x-miwale-editor': undefined })));
  assert.ok(!schreibenErlaubt(anfrage('127.0.0.1', { ...gut, 'content-type': 'text/plain' })), 'einfaches Formular');
  assert.ok(!schreibenErlaubt(anfrage('192.168.0.23', gut)));
});

async function editorServer(t, ziel) {
  const fakeGit = async (...args) => (args[0] === 'rev-parse' ? 'main\n' : '');
  const mw = editorMiddleware({ wurzel: ziel, live: null, git: fakeGit });
  const server = createServer((req, res) => mw(req, res, () => { res.statusCode = 418; res.end('weiter'); }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('Editor: Seite, Daten und Speichern ueber HTTP', async (t) => {
  const ziel = tempWurzel();
  t.after(() => rmSync(ziel, { recursive: true, force: true }));
  const basis = await editorServer(t, ziel);

  let r = await fetch(basis + SEITE);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Startseite bearbeiten/);

  r = await fetch(basis + '/irgendwas');
  assert.equal(r.status, 418, 'andere Adressen gehen weiter an Vite');

  r = await fetch(basis + '/__startseite/daten');
  assert.equal(r.status, 200);
  const daten = await r.json();
  assert.ok(daten.spiele.some((s) => s.id === katalogLesen(wurzel)[0].id));
  assert.ok(daten.einstellung && Array.isArray(daten.einstellung.trends));

  const neu = { highlights: ['dropfall'], trends: ['wavebreaker'], neu: [], reihenfolge: ['wavebreaker', 'dropfall'], versteckt: ['chromatic'] };
  const schreiben = (kopf, koerper = JSON.stringify(neu)) => fetch(basis + '/__startseite/speichern', { method: 'POST', headers: kopf, body: koerper });
  const gut = { 'content-type': 'application/json', 'x-miwale-editor': '1', origin: basis };

  r = await schreiben({ 'content-type': 'text/plain' });
  assert.equal(r.status, 403, 'ohne Editor-Kennung');
  r = await schreiben({ ...gut, origin: 'https://boese.example' });
  assert.equal(r.status, 403, 'fremde Seite');
  assert.notDeepEqual(startseiteLesen(ziel), neu);

  r = await schreiben(gut, JSON.stringify({ ...neu, trends: ['../../etc'] }));
  assert.equal(r.status, 400);

  r = await schreiben(gut);
  assert.equal(r.status, 200);
  assert.deepEqual(startseiteLesen(ziel), neu);
});

test('Editor: fremder Host bekommt nichts', async (t) => {
  const ziel = tempWurzel();
  t.after(() => rmSync(ziel, { recursive: true, force: true }));
  const basis = await editorServer(t, ziel);
  const port = new URL(basis).port;
  // fetch setzt den Host selbst; ueber http.request laesst er sich vorgeben.
  const { request } = await import('node:http');
  const status = (pfad, host) => new Promise((ok, fehler) => {
    request({ host: '127.0.0.1', port, path: pfad, headers: { host } }, (res) => { res.resume(); ok(res.statusCode); }).on('error', fehler).end();
  });
  assert.equal(await status(SEITE, 'boese.example:' + port), 404);
  assert.equal(await status('/__startseite/daten', 'boese.example'), 404);
  assert.equal(await status('/__startseite/daten', 'localhost:' + port), 200);
});

// ---- Live stellen (mit echten Git-Repos im Temp-Ordner) -----------------------------

function git(ordner, ...args) {
  return execFileSync('git', args, { cwd: ordner, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
}

function repos(t) {
  const basis = mkdtempSync(join(tmpdir(), 'miwale-live-'));
  t.after(() => rmSync(basis, { recursive: true, force: true }));
  const fern = join(basis, 'fern.git');
  const hier = join(basis, 'hier');
  git(basis, 'init', '--quiet', '--bare', '-b', 'main', fern);
  git(basis, 'init', '--quiet', '-b', 'main', hier);
  for (const o of [hier]) { git(o, 'config', 'user.name', 'Test'); git(o, 'config', 'user.email', 'test@example.invalid'); git(o, 'config', 'core.autocrlf', 'false'); }
  mkdirSync(join(hier, 'shop'));
  writeFileSync(join(hier, DATEI), startseiteDatei({ highlights: ['a'], trends: ['a'], neu: [], reihenfolge: ['a', 'b'], versteckt: [] }));
  writeFileSync(join(hier, 'andere.txt'), 'eins\n');
  git(hier, 'add', '.');
  git(hier, 'commit', '--quiet', '-m', 'Anfang');
  git(hier, 'remote', 'add', 'origin', fern);
  git(hier, 'push', '--quiet', 'origin', 'main');
  return { basis, fern, hier };
}

test('Live stellen: committet nur shop/startseite.js und schiebt es hoch', async (t) => {
  const { fern, hier } = repos(t);
  writeFileSync(join(hier, DATEI), startseiteDatei({ highlights: ['b', 'a'], trends: ['b'], neu: [], reihenfolge: ['b', 'a'], versteckt: [] }));
  writeFileSync(join(hier, 'andere.txt'), 'halb fertig\n');
  writeFileSync(join(hier, 'neu.txt'), 'unversioniert\n');
  git(hier, 'add', 'andere.txt'); // sogar vorgemerkt: darf trotzdem nicht mit

  const r = await liveStellen({ wurzel: hier, name: (id) => id.toUpperCase() });
  assert.equal(r.hochgeladen, true);
  assert.equal(git(fern, 'log', '-1', '--format=%s', 'main').trim(), 'Startseite: Highlights, Trends, Reihenfolge angepasst');
  assert.match(git(fern, 'log', '-1', '--format=%b', 'main'), /Trends: B/);
  assert.deepEqual(git(fern, 'show', '--name-only', '--format=', 'main').trim().split('\n'), [DATEI]);
  assert.match(git(hier, 'status', '--porcelain'), /andere\.txt/, 'andere Aenderung bleibt liegen');

  const nochmal = await liveStellen({ wurzel: hier });
  assert.equal(nochmal.hochgeladen, false, 'nichts Neues');
});

test('Live stellen: nur von main', async (t) => {
  const { hier } = repos(t);
  git(hier, 'switch', '--quiet', '-c', 'baustelle');
  await assert.rejects(liveStellen({ wurzel: hier }), /nur von „main“/);
});

test('Live stellen: nimmt keine fremden, nicht hochgeladenen Commits mit', async (t) => {
  const { fern, hier } = repos(t);
  writeFileSync(join(hier, 'andere.txt'), 'zwei\n');
  git(hier, 'commit', '--quiet', '-am', 'Andere Arbeit');
  writeFileSync(join(hier, DATEI), startseiteDatei({ highlights: ['b'], trends: [], neu: [], reihenfolge: ['b', 'a'], versteckt: [] }));
  await assert.rejects(liveStellen({ wurzel: hier }), /andere Änderungen/);
  assert.equal(git(fern, 'log', '-1', '--format=%s', 'main').trim(), 'Anfang');
});

test('Live stellen: holt neuere Commits von GitHub vorher nach', async (t) => {
  const { basis, fern, hier } = repos(t);
  const zweiter = join(basis, 'zweiter');
  git(basis, 'clone', '--quiet', fern, zweiter);
  git(zweiter, 'config', 'user.name', 'Test'); git(zweiter, 'config', 'user.email', 'test@example.invalid');
  writeFileSync(join(zweiter, 'andere.txt'), 'von woanders\n');
  git(zweiter, 'commit', '--quiet', '-am', 'Von woanders');
  git(zweiter, 'push', '--quiet', 'origin', 'main');

  writeFileSync(join(hier, DATEI), startseiteDatei({ highlights: ['a'], trends: [], neu: ['b'], reihenfolge: ['a', 'b'], versteckt: [] }));
  const r = await liveStellen({ wurzel: hier });
  assert.equal(r.hochgeladen, true);
  assert.deepEqual(git(fern, 'log', '--format=%s', 'main').trim().split('\n'), ['Startseite: Trends, Neu angepasst', 'Von woanders', 'Anfang']);
});

// ---- Nie veroeffentlicht -----------------------------------------------------------

test('der Editor kommt nie auf miwale.com', () => {
  assert.equal(startseiteEditor().apply, 'serve', 'nur im Dev-Server');

  // Das Image kopiert aus tools/ nur die Seiten-Erzeugung.
  const docker = readFileSync(join(wurzel, 'Dockerfile'), 'utf8');
  const kopien = docker.split(/\r?\n/).filter((z) => /^COPY\s/.test(z));
  for (const z of kopien) {
    assert.doesNotMatch(z, /startseite-editor/);
    if (/\btools\//.test(z)) assert.match(z, /^COPY tools\/seiten\.mjs tools\/seiten-lib\.mjs tools\/zip\.mjs \/tmp\/tools\/$/, z);
    assert.doesNotMatch(z, /^COPY (\.|tools) /, 'nie das ganze Repo oder tools/');
  }
  // tools/build-site.mjs (dist) kopiert tools/ auch nicht.
  const build = readFileSync(join(wurzel, 'tools/build-site.mjs'), 'utf8');
  const liste = /for \(const file of \[([^\]]*)\]\)/.exec(build);
  assert.ok(liste, 'Kopierliste in build-site.mjs nicht gefunden');
  assert.doesNotMatch(liste[1], /tools/);

  // Was ausgeliefert wird, kennt die Schnittstelle des Editors nicht.
  const ausgeliefert = ['index.html', 'shop', 'public/admin', 'public/dev'];
  const dateien = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((x) => dateien(join(p, x))) : [p]);
  for (const d of ausgeliefert.flatMap((x) => dateien(join(wurzel, x)))) {
    if (!/\.(js|html|css|json)$/.test(d)) continue;
    const text = readFileSync(d, 'utf8');
    assert.ok(!text.includes('__startseite'), d);
    assert.ok(!text.includes('startseite-editor.mjs') && !text.includes('startseite-editor.html'), d);
  }
});
