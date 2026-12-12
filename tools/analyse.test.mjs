import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  analyseBauen, pfadNormal, quelleVon, dauerWerte, perzentil, zeitTeile, tagPlus, ANALYSE_GRENZEN
} from "../server/analyse.mjs";

const PASSWORT = "geheim-fuer-tests";
const SPIELE = ["chromatic", "dropfall"];
const S1 = "sitzungaaaaaaaaaaaaa";
const S2 = "sitzungbbbbbbbbbbbbb";

async function starten(t, { jetzt } = {}) {
  const ordner = mkdtempSync(join(tmpdir(), "miwale-analyse-"));
  const uhr = { t: jetzt || Date.parse("2026-12-10T12:00:00Z") };
  const handler = analyseBauen({ ordner, passwort: PASSWORT, spiele: SPIELE, jetzt: () => uhr.t, ohneTimer: true });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.close(); handler.schliessen(); rmSync(ordner, { recursive: true, force: true }); });
  const herkunft = "http://127.0.0.1:" + server.address().port;
  const rufen = async (pfad, { methode = "GET", koerper, auth, ip = "203.0.113.7", ua = "Mozilla/5.0 Test", origin = herkunft } = {}) => {
    const res = await fetch(herkunft + "/api/analyse/" + pfad, {
      method: methode,
      headers: { "content-type": "application/json", "x-forwarded-for": ip, "user-agent": ua, origin, ...(auth ? { authorization: "Bearer " + auth } : {}) },
      body: koerper ? JSON.stringify(koerper) : undefined
    });
    return { status: res.status, daten: await res.json() };
  };
  return { rufen, uhr, ordner, handler };
}

test("helpers: paths, sources, percentiles, days", () => {
  const spiele = new Set(SPIELE);
  assert.deepEqual(pfadNormal("/games/chromatic/spielen?x=1", spiele), { pfad: "/games/chromatic/spielen", spiel: "chromatic" });
  assert.deepEqual(pfadNormal("/games/unbekannt", spiele), { pfad: "/games/*", spiel: null });
  assert.deepEqual(pfadNormal("/u/Michel", spiele), { pfad: "/u/*", spiel: null });
  assert.deepEqual(pfadNormal("/library/", spiele), { pfad: "/library", spiel: null });
  assert.equal(pfadNormal("/<script>", spiele), null);
  assert.equal(pfadNormal(42, spiele), null);
  assert.equal(quelleVon(""), "direkt");
  assert.equal(quelleVon("www.google.de"), "google");
  assert.equal(quelleVon("discord.com"), "discord");
  assert.equal(quelleVon("blog.example.org"), "blog.example.org");
  assert.equal(perzentil([1, 2, 3, 4, 5], 0.5), 3);
  const d = dauerWerte([5, 20, 45, 120, 4000]);
  assert.equal(d.median, 45);
  assert.equal(d.summe, 4190);
  assert.deepEqual(d.histogramm.slice(0, 4), [1, 1, 1, 1]);
  assert.equal(d.histogramm[9], 1);
  assert.equal(zeitTeile(Date.parse("2026-12-10T23:30:00Z")).tag, "2026-12-11"); // Berlin ist UTC+1
  assert.equal(zeitTeile(Date.parse("2026-12-07T08:00:00Z")).wtag, 0); // Montag
  assert.equal(tagPlus("2026-12-31", 1), "2027-01-01");
});

test("counts pages, sessions, games and transitions; report for admins only", async (t) => {
  const { rufen, uhr } = await starten(t);
  // Sitzung 1: Startseite (von Discord) -> Spielseite -> spielen 300 s
  let r = await rufen("ereignisse", { methode: "POST", koerper: { s: S1, e: [
    { t: "a", id: "aufruf1", nr: 1, pfad: "/", q: "discord.com", g: "desktop", l: "de", akt: 20, scr: 80 }
  ] } });
  assert.equal(r.status, 200);
  assert.equal(r.daten.n, 1);
  uhr.t += 400 * 1000;
  r = await rufen("ereignisse", { methode: "POST", koerper: { s: S1, e: [
    { t: "a", id: "aufruf1", nr: 1, pfad: "/", akt: 25, scr: 90 },
    { t: "a", id: "aufruf2", nr: 2, pfad: "/games/chromatic", akt: 10, scr: 50 },
    { t: "a", id: "aufruf3", nr: 3, pfad: "/games/chromatic/spielen", akt: 0, scr: 0 },
    { t: "s", id: "spiel1", spiel: "chromatic", akt: 0, vb: false },
    { t: "f", b: "Zombie", n: 0 },
    { t: "s", id: "spiel2", spiel: "gibtsnicht", akt: 50 }
  ] } });
  assert.equal(r.daten.n, 5);
  uhr.t += 310 * 1000;
  // Spielzeit waechst; aktive Zeit darf nicht ueber die vergangene Zeit springen
  await rufen("ereignisse", { methode: "POST", koerper: { s: S1, e: [
    { t: "a", id: "aufruf3", nr: 3, pfad: "/games/chromatic/spielen", akt: 300, scr: 10 },
    { t: "s", id: "spiel1", spiel: "chromatic", akt: 99999, vb: true }
  ] } });
  // Sitzung 2 von anderem Besucher: nur Startseite (Absprung)
  await rufen("ereignisse", { methode: "POST", ip: "198.51.100.9", koerper: { s: S2, e: [{ t: "a", id: "aufrufx", nr: 1, pfad: "/", g: "mobil", akt: 5 }] } });

  assert.equal((await rufen("admin/bericht?tage=7")).status, 401);
  r = await rufen("admin/bericht?tage=7", { auth: PASSWORT });
  assert.equal(r.status, 200);
  const b = r.daten;
  assert.equal(b.kacheln.besucher, 2);
  assert.equal(b.kacheln.sitzungen, 2);
  assert.equal(b.kacheln.aufrufe, 4);
  assert.equal(b.kacheln.starts, 1);
  assert.equal(b.kacheln.absprung, 0.5);
  const chromatic = b.spiele.find((s) => s.spiel === "chromatic");
  assert.equal(chromatic.starts, 1);
  assert.equal(chromatic.seitenAufrufe, 1);
  assert.equal(chromatic.vollbild, 1);
  // Gekappt: hoechstens vergangene Zeit seit dem ersten Melden + 60 s
  assert.ok(chromatic.dauer.summe <= 310 + 60, "Spielzeit gekappt: " + chromatic.dauer.summe);
  assert.ok(chromatic.dauer.summe >= 300);
  assert.ok(!b.spiele.some((s) => s.spiel === "gibtsnicht"));
  assert.deepEqual(b.uebergaenge.map((u) => [u.von, u.nach]).sort(), [["/", "/games/chromatic"], ["/games/chromatic", "/games/chromatic/spielen"]]);
  assert.equal(b.uebergaenge.length, 2);
  assert.deepEqual(b.quellen.find((q) => q.name === "discord"), { name: "discord", n: 1 });
  assert.deepEqual(b.sucheOhneTreffer, [{ begriff: "zombie", n: 1, treffer: 0 }]);
  // Zeit auf der Seite: Summe der aktiven Zeit aller Aufrufe; Vergleich mit dem Zeitraum davor
  assert.equal(b.kacheln.seitenSek, b.proTag.reduce((x, t) => x + t.seitenSek, 0));
  assert.ok(b.kacheln.seitenSek >= 25 + 10 + 300 + 5);
  assert.equal(b.kacheln.sitzungMittel, Math.round(b.kacheln.seitenSek / 2));
  assert.equal(b.kacheln.spielMittel, chromatic.dauer.summe);
  assert.equal(b.vorher.aufrufe, 0);
  assert.equal(Date.parse(b.von) - Date.parse(b.vorher.bis), 86400000);
  const start = b.seiten.find((s) => s.pfad === "/");
  assert.equal(start.einstiege, 2);
  assert.equal(start.aufrufe, 2);

  r = await rufen("admin/live", { auth: PASSWORT });
  assert.equal(r.status, 200);
  assert.equal(r.daten.besucher, 2);
  assert.deepEqual(r.daten.spiele, [{ spiel: "chromatic", n: 1 }]);
  assert.equal(r.daten.stunden48.length, 48);
  assert.equal(r.daten.aufrufe48, 4);
  assert.equal(r.daten.spiele48[0].spiel, "chromatic");
});

test("stores no IP address or user agent, salt changes per day", async (t) => {
  const { rufen, uhr, ordner } = await starten(t);
  await rufen("ereignisse", { methode: "POST", ip: "192.0.2.55", ua: "Mozilla/5.0 Geheim", koerper: { s: S1, e: [{ t: "a", id: "aufruf1", nr: 1, pfad: "/" }] } });
  const salz1 = JSON.parse(readFileSync(join(ordner, "analyse-tagessalz.json"), "utf8"));
  uhr.t += 24 * 3600 * 1000;
  await rufen("ereignisse", { methode: "POST", ip: "192.0.2.55", ua: "Mozilla/5.0 Geheim", koerper: { s: S2, e: [{ t: "a", id: "aufruf1", nr: 1, pfad: "/" }] } });
  const salz2 = JSON.parse(readFileSync(join(ordner, "analyse-tagessalz.json"), "utf8"));
  assert.notEqual(salz1.wert, salz2.wert);
  const roh = readFileSync(join(ordner, "analyse.db"));
  const wal = (() => { try { return readFileSync(join(ordner, "analyse.db-wal")); } catch { return Buffer.alloc(0); } })();
  for (const geheim of ["192.0.2.55", "Geheim"]) {
    assert.ok(!roh.includes(geheim) && !wal.includes(geheim), geheim + " darf nicht in der Datenbank stehen");
  }
});

test("rejects foreign origins, bots and bad sessions", async (t) => {
  const { rufen } = await starten(t);
  let r = await rufen("ereignisse", { methode: "POST", origin: "https://boese.example", koerper: { s: S1, e: [] } });
  assert.equal(r.status, 403);
  r = await rufen("ereignisse", { methode: "POST", koerper: { s: "kurz", e: [] } });
  assert.equal(r.status, 400);
  r = await rufen("ereignisse", { methode: "POST", ua: "Googlebot/2.1", koerper: { s: S1, e: [{ t: "a", id: "aufruf1", nr: 1, pfad: "/" }] } });
  assert.equal(r.daten.n, 0);
  for (let i = 0; i < ANALYSE_GRENZEN.anfragenProFenster; i++) await rufen("ereignisse", { methode: "POST", ip: "203.0.113.99", koerper: { s: S1, e: [] } });
  r = await rufen("ereignisse", { methode: "POST", ip: "203.0.113.99", koerper: { s: S1, e: [] } });
  assert.equal(r.status, 429);
});

test("deletes raw data older than a year", async (t) => {
  const { rufen, uhr, ordner } = await starten(t);
  await rufen("ereignisse", { methode: "POST", koerper: { s: S1, e: [{ t: "a", id: "aufruf1", nr: 1, pfad: "/" }] } });
  // Neu starten, 400 Tage spaeter: beim Start wird aufgeraeumt
  const spaeter = uhr.t + 400 * 24 * 3600 * 1000;
  const h2 = analyseBauen({ ordner, passwort: PASSWORT, spiele: SPIELE, jetzt: () => spaeter, ohneTimer: true });
  const server = http.createServer(h2);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/analyse/admin/bericht?tage=400", { headers: { authorization: "Bearer " + PASSWORT } });
  const b = await res.json();
  server.close();
  h2.schliessen();
  assert.equal(b.kacheln.aufrufe, 0);
});

test("one person switching pages in two tabs counts once; consent ID survives days", async (t) => {
  const { rufen, uhr } = await starten(t);
  const S3 = "sitzungccccccccccccc";
  // Tab 1: Home -> Library -> Home -> Library (gleiche Person)
  const wege = ["/", "/library", "/", "/library"];
  await rufen("ereignisse", { methode: "POST", koerper: { s: S1, e: wege.map((pfad, i) => ({ t: "a", id: "aufruf" + i, nr: i + 1, pfad, akt: 10 })) } });
  uhr.t += 60 * 1000;
  // Tab 2 (neu geladen) derselben Person, eine Minute spaeter
  await rufen("ereignisse", { methode: "POST", koerper: { s: S2, e: [{ t: "a", id: "aufrufz", nr: 1, pfad: "/", akt: 10 }] } });
  let r = await rufen("admin/bericht?tage=1", { auth: PASSWORT });
  let b = r.daten;
  assert.equal(b.kacheln.aufrufe, 2, "Home und Library je einmal");
  assert.equal(b.kacheln.wechsel, 5);
  assert.equal(b.kacheln.sitzungen, 1, "beide Tabs sind ein Besuch");
  assert.equal(b.kacheln.besucher, 1);
  assert.equal(b.seiten.find((s) => s.pfad === "/").aufrufe, 1);
  assert.equal(b.seiten.find((s) => s.pfad === "/").wechsel, 3);
  assert.deepEqual(b.uebergaenge.map((u) => u.n), [1, 1], "jeder Weg einmal pro Besuch");
  r = await rufen("admin/live", { auth: PASSWORT });
  assert.equal(r.daten.besucher, 1, "zwei Tabs, eine Person");
  assert.equal(r.daten.aufrufe48, 2);

  // Mit Einwilligung: gleiche Kennung an zwei Tagen und mit anderer IP = eine Person
  const v = "einwilligungabcdefgh1234";
  await rufen("ereignisse", { methode: "POST", ip: "198.51.100.20", koerper: { s: S3, v, e: [{ t: "a", id: "aufrufv", nr: 1, pfad: "/", akt: 5 }] } });
  uhr.t += 86400000;
  await rufen("ereignisse", { methode: "POST", ip: "198.51.100.21", koerper: { s: "sitzungddddddddddddd", v, e: [{ t: "a", id: "aufrufw", nr: 1, pfad: "/", akt: 5 }] } });
  r = await rufen("admin/bericht?tage=2", { auth: PASSWORT });
  b = r.daten;
  assert.equal(b.kacheln.mitEinwilligung, 1);
  assert.equal(b.kacheln.besucher, 2, "anonyme Person + eine Person mit Einwilligung");
  // Einwilligung mitten im Besuch: der Teil davor zieht zur Kennung um, keine zweite Person
  const S5 = "sitzungeeeeeeeeeeeee";
  await rufen("ereignisse", { methode: "POST", ip: "198.51.100.30", koerper: { s: S5, e: [{ t: "a", id: "aufrufa", nr: 1, pfad: "/library", akt: 5 }] } });
  await rufen("ereignisse", { methode: "POST", ip: "198.51.100.30", koerper: { s: S5, v: "andereskennungxyz98765", e: [{ t: "a", id: "aufrufb", nr: 2, pfad: "/", akt: 5 }] } });
  r = await rufen("admin/bericht?tage=1", { auth: PASSWORT });
  assert.equal(r.daten.kacheln.besucher, 2, "Person mit Kennung v + Person mit Kennung andereskennung");
  assert.equal(r.daten.kacheln.mitEinwilligung, 2);
});
