// Analyse von miwale.com (Plan: docs/analyse-plan.md, Phase 1).
//
// Anonyme Zaehlung ohne Einwilligung: Der Browser (shop/analyse.js) speichert
// nichts, kein Cookie, keine Kennung. Er schickt Seitenaufrufe mit aktiver Zeit
// und Scrolltiefe, gespielte Zeit je Spiel und Suchbegriffe. Eine Sitzung ist
// eine Zufallskennung, die nur im Speicher des Tabs lebt.
//
// Besucher eines Tages erkennt der Server an sha256(Tagessalz | IP | Browser).
// Das Salz wechselt jeden Tag und das alte wird ueberschrieben: ueber Tage
// hinweg laesst sich niemand verfolgen. IP und User-Agent werden nie gespeichert.
//
// Speicher: SQLite (node:sqlite, in Node eingebaut). Fehlt es (zu altes Node),
// ist nur die Analyse aus -- alle anderen Dienste laufen weiter. Rohdaten
// bleiben ein Jahr (ANALYSE_GRENZEN.aufbewahrenTage).
//
// Lesen nur mit Admin-Sitzung: GET /api/analyse/admin/bericht?tage=30 und
// GET /api/analyse/admin/live.

import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  sicherSchreiben, lesen, besucherAdresse, anschluss, tempoGrenze, handlerAus, adminSchutz, adminAbweisung
} from "./gemeinsam.mjs";

let sqlite = null;
let sqliteFehler = "";
try { sqlite = await import("node:sqlite"); } catch (e) { sqliteFehler = e.message; }

export const ANALYSE_GRENZEN = {
  aufbewahrenTage: 365,
  ereignisseProAnfrage: 60,
  anfragenProFenster: 400,
  liveMs: 5 * 60 * 1000, besuchPauseMs: 30 * 60 * 1000,
  // Sitzungen ohne Ereignis laufen im Browser nach 30 min ab (shop/analyse.js).
  maxTage: 400
};

// Eimer fuer Dauer-Histogramme (Sekunden, Untergrenze).
export const DAUER_EIMER = [0, 10, 30, 60, 180, 300, 600, 1200, 1800, 3600, 7200];

const SITZUNG_RE = /^[a-z0-9]{12,40}$/;
const BESUCHER_ID_RE = /^[a-z0-9]{20,40}$/;
const ID_RE = /^[a-z0-9]{6,24}$/;
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|curl|wget|python|httpclient|java\/|go-http/i;

// Tag, Stunde und Wochentag in deutscher Zeit (0 = Montag).
export function zeitTeile(ms) {
  let teile;
  try {
    teile = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short"
    }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  } catch {
    const d = new Date(ms);
    teile = { year: d.getUTCFullYear(), month: String(d.getUTCMonth() + 1).padStart(2, "0"), day: String(d.getUTCDate()).padStart(2, "0"), hour: String(d.getUTCHours()), weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()] };
  }
  const wtag = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(teile.weekday);
  return { tag: teile.year + "-" + teile.month + "-" + teile.day, stunde: Number(teile.hour) % 24, wtag: wtag < 0 ? 0 : wtag };
}

// Tag (YYYY-MM-DD) um n Tage verschieben.
export function tagPlus(tag, n) {
  const d = new Date(tag + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Pfad auf eine feste Form bringen. Liefert { pfad, spiel } oder null.
export function pfadNormal(roh, spiele) {
  if (typeof roh !== "string" || roh.length > 200) return null;
  let p = roh.split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "") || "/";
  try { p = decodeURIComponent(p); } catch { return null; }
  if (!/^\/[a-z0-9/_.-]{0,120}$/.test(p) && p !== "/") return null;
  if (p === "/index.html") p = "/";
  if (/^\/u\/[^/]+$/.test(p)) return { pfad: "/u/*", spiel: null };
  if (/^\/studio\/.+/.test(p)) return { pfad: "/studio/*", spiel: null };
  const m = p.match(/^\/games\/([a-z0-9-]+)(\/spielen)?$/);
  if (m) {
    if (!spiele.has(m[1])) return { pfad: "/games/*" + (m[2] || ""), spiel: null };
    return { pfad: p, spiel: m[1] };
  }
  return { pfad: p, spiel: null };
}

// Herkunft aus dem Host des Referrers.
export function quelleVon(host) {
  if (typeof host !== "string" || !host) return "direkt";
  const h = host.toLowerCase().replace(/^www\./, "").slice(0, 80);
  if (!/^[a-z0-9.-]+$/.test(h)) return "andere";
  const bekannt = [
    [/(^|\.)discord(app)?\.(com|gg)$/, "discord"], [/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"],
    [/(^|\.)duckduckgo\.com$/, "duckduckgo"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)itch\.io$/, "itch.io"],
    [/(^|\.)reddit\.com$/, "reddit"], [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"], [/(^|\.)github\.(com|io)$/, "github"],
    [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)facebook\.com$/, "facebook"],
    [/(^|\.)miwale\.com$/, "miwale"]
  ];
  for (const [re, name] of bekannt) if (re.test(h)) return name;
  return h;
}

// Median und Perzentile aus einer sortierten Liste.
export function perzentil(sortiert, p) {
  if (!sortiert.length) return 0;
  const i = (sortiert.length - 1) * p;
  const u = Math.floor(i), o = Math.ceil(i);
  return Math.round(sortiert[u] + (sortiert[o] - sortiert[u]) * (i - u));
}

export function dauerWerte(liste) {
  const s = liste.slice().sort((a, b) => a - b);
  const histogramm = DAUER_EIMER.map(() => 0);
  let summe = 0;
  for (const v of s) {
    summe += v;
    let i = DAUER_EIMER.length - 1;
    while (i > 0 && v < DAUER_EIMER[i]) i--;
    histogramm[i]++;
  }
  return {
    anzahl: s.length, summe, mittel: s.length ? Math.round(summe / s.length) : 0,
    p25: perzentil(s, 0.25), median: perzentil(s, 0.5), p75: perzentil(s, 0.75), p90: perzentil(s, 0.9),
    histogramm
  };
}

const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const zahl = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);

export function analyseBauen(optionen) {
  const ordner = optionen.ordner;
  mkdirSync(ordner, { recursive: true });
  const passwort = optionen.passwort || "";
  const jetzt = optionen.jetzt || (() => Date.now());
  const begrenzt = tempoGrenze(jetzt);
  const admin = optionen.adminSchutz || adminSchutz(jetzt);
  const feste = new Set(optionen.spiele || []);
  const spieleSet = () => new Set([...feste, ...(optionen.weitereSpiele ? optionen.weitereSpiele() : [])]);

  let db = null;
  if (!sqlite) console.warn("Analyse ist aus: node:sqlite fehlt (" + sqliteFehler + ").");
  else {
    try {
      db = new sqlite.DatabaseSync(optionen.datenbank || join(ordner, "analyse.db"));
      db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        CREATE TABLE IF NOT EXISTS aufrufe (
          id TEXT PRIMARY KEY, sitzung TEXT NOT NULL, besucher TEXT NOT NULL,
          tag TEXT NOT NULL, zeit INTEGER NOT NULL, stunde INTEGER, wtag INTEGER,
          nr INTEGER, pfad TEXT NOT NULL, spiel TEXT, quelle TEXT, utm TEXT, geraet TEXT, sprache TEXT,
          aktiv INTEGER NOT NULL DEFAULT 0, scroll INTEGER NOT NULL DEFAULT 0, zuletzt INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS aufrufe_tag ON aufrufe(tag);
        CREATE INDEX IF NOT EXISTS aufrufe_sitzung ON aufrufe(sitzung, nr);
        CREATE INDEX IF NOT EXISTS aufrufe_zuletzt ON aufrufe(zuletzt);
        CREATE TABLE IF NOT EXISTS spielzeiten (
          id TEXT PRIMARY KEY, sitzung TEXT NOT NULL, besucher TEXT NOT NULL,
          tag TEXT NOT NULL, zeit INTEGER NOT NULL, stunde INTEGER, wtag INTEGER,
          spiel TEXT NOT NULL, aktiv INTEGER NOT NULL DEFAULT 0, vollbild INTEGER NOT NULL DEFAULT 0, zuletzt INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS spielzeiten_tag ON spielzeiten(tag);
        CREATE INDEX IF NOT EXISTS spielzeiten_sitzung ON spielzeiten(sitzung);
        CREATE INDEX IF NOT EXISTS spielzeiten_zuletzt ON spielzeiten(zuletzt);
        CREATE TABLE IF NOT EXISTS suchen (tag TEXT NOT NULL, zeit INTEGER NOT NULL, begriff TEXT NOT NULL, treffer INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS suchen_tag ON suchen(tag);
      `);
    } catch (e) {
      console.warn("Analyse ist aus: Datenbank laesst sich nicht oeffnen (" + e.message + ").");
      db = null;
    }
  }

  // ---- Tagessalz: wechselt taeglich, das alte wird ueberschrieben ----
  const salzDatei = join(ordner, "analyse-tagessalz.json");
  let salz = null;
  try { if (existsSync(salzDatei)) salz = JSON.parse(readFileSync(salzDatei, "utf8")); } catch { salz = null; }
  function tagesSalz(tag) {
    if (!salz || salz.tag !== tag) {
      salz = { tag, wert: randomBytes(24).toString("hex") };
      try { sicherSchreiben(salzDatei, salz); } catch { /* dann nur im Speicher */ }
    }
    return salz.wert;
  }

  // ---- Alte Rohdaten loeschen ----
  function aufraeumen() {
    if (!db) return;
    const grenze = tagPlus(zeitTeile(jetzt()).tag, -ANALYSE_GRENZEN.aufbewahrenTage);
    for (const t of ["aufrufe", "spielzeiten", "suchen"]) db.prepare("DELETE FROM " + t + " WHERE tag < ?").run(grenze);
  }
  aufraeumen();
  const aufraeumTimer = optionen.ohneTimer ? null : setInterval(aufraeumen, 6 * 3600 * 1000);
  if (aufraeumTimer && aufraeumTimer.unref) aufraeumTimer.unref();

  const sql = db ? {
    aufrufNeu: db.prepare(`INSERT INTO aufrufe (id, sitzung, besucher, tag, zeit, stunde, wtag, nr, pfad, spiel, quelle, utm, geraet, sprache, aktiv, scroll, zuletzt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET aktiv = MAX(aktiv, excluded.aktiv), scroll = MAX(scroll, excluded.scroll), zuletzt = excluded.zuletzt`),
    spielNeu: db.prepare(`INSERT INTO spielzeiten (id, sitzung, besucher, tag, zeit, stunde, wtag, spiel, aktiv, vollbild, zuletzt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET aktiv = MAX(aktiv, excluded.aktiv), vollbild = MAX(vollbild, excluded.vollbild), zuletzt = excluded.zuletzt`),
    zeitVon: db.prepare("SELECT zeit FROM aufrufe WHERE id = ? UNION ALL SELECT zeit FROM spielzeiten WHERE id = ?"),
    suche: db.prepare("INSERT INTO suchen (tag, zeit, begriff, treffer) VALUES (?, ?, ?, ?)"),
    umziehenA: db.prepare("UPDATE aufrufe SET besucher = ? WHERE sitzung = ? AND besucher <> ?"),
    umziehenS: db.prepare("UPDATE spielzeiten SET besucher = ? WHERE sitzung = ? AND besucher <> ?")
  } : null;

  // ---- Ereignisse annehmen ----
  function annehmen(k, besucher, t) {
    const sitzung = String(k.s || "");
    if (!SITZUNG_RE.test(sitzung)) return [400, { fehler: "sitzung" }];
    const liste = Array.isArray(k.e) ? k.e.slice(0, ANALYSE_GRENZEN.ereignisseProAnfrage) : [];
    const zt = zeitTeile(t);
    const spiele = spieleSet();
    // Aktive Zeit kann nicht laenger sein als seit dem ersten Melden vergangen ist (+ Puffer).
    const obergrenze = (id) => {
      const r = sql.zeitVon.get(id, id);
      return r ? Math.max(60, Math.ceil((t - r.zeit) / 1000) + 60) : 60;
    };
    let n = 0;
    db.exec("BEGIN");
    try {
      // Gerade eingewilligt: der bisherige Teil dieser Sitzung gehoert zur selben Person.
      if (besucher.startsWith("z")) { sql.umziehenA.run(besucher, sitzung, besucher); sql.umziehenS.run(besucher, sitzung, besucher); }
      for (const e of liste) {
        if (!e || typeof e !== "object") continue;
        if (e.t === "a" && ID_RE.test(String(e.id || ""))) {
          const p = pfadNormal(e.pfad, spiele);
          if (!p) continue;
          const id = sitzung + ":" + e.id;
          const aktiv = Math.min(zahl(e.akt, 86400), obergrenze(id));
          sql.aufrufNeu.run(id, sitzung, besucher, zt.tag, t, zt.stunde, zt.wtag, zahl(e.nr, 100000), p.pfad, p.spiel,
            e.nr === 1 ? quelleVon(text(e.q, 100)) : null, text(e.utm, 60).replace(/[^a-z0-9_.-]/gi, "") || null,
            ["mobil", "tablet", "desktop"].includes(e.g) ? e.g : null, /^[a-z]{2}$/.test(String(e.l || "")) ? e.l : null,
            aktiv, zahl(e.scr, 100), t);
          n++;
        } else if (e.t === "s" && ID_RE.test(String(e.id || "")) && spiele.has(String(e.spiel || ""))) {
          const id = sitzung + ":" + e.id;
          const aktiv = Math.min(zahl(e.akt, 86400), obergrenze(id));
          sql.spielNeu.run(id, sitzung, besucher, zt.tag, t, zt.stunde, zt.wtag, e.spiel, aktiv, e.vb ? 1 : 0, t);
          n++;
        } else if (e.t === "f") {
          const begriff = text(e.b, 60).toLowerCase().replace(/\s+/g, " ").trim();
          if (begriff.length >= 2) { sql.suche.run(zt.tag, t, begriff, zahl(e.n, 1000)); n++; }
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    return [200, { ok: true, n }];
  }

  // ---- Bericht fuer die Verwaltung ----
  function zeitraum(url) {
    const heute = zeitTeile(jetzt()).tag;
    const TAG_RE = /^\d{4}-\d{2}-\d{2}$/;
    let von = url.searchParams.get("von"), bis = url.searchParams.get("bis");
    if (!(von && TAG_RE.test(von))) {
      const tage = Math.max(1, Math.min(ANALYSE_GRENZEN.maxTage, Number(url.searchParams.get("tage")) || 30));
      von = tagPlus(heute, -(tage - 1));
    }
    if (!(bis && TAG_RE.test(bis))) bis = heute;
    if (von > bis) [von, bis] = [bis, von];
    return { von, bis };
  }

  // Besuche: alle Aufrufe einer Person, zwischen denen hoechstens 30 Minuten Pause
  // liegen. Mehrere Tabs, Neuladen und Hin- und Herwechseln sind so ein Besuch.
  // zeilen: nach besucher, zeit sortiert. Gibt die Besuche samt ihrer Zeilen zurueck.
  function besucheAus(zeilen) {
    const besuche = [];
    let b = null;
    for (const a of zeilen) {
      if (!b || b.besucher !== a.besucher || a.zeit > b.ende + ANALYSE_GRENZEN.besuchPauseMs) {
        b = { besucher: a.besucher, tag: a.tag, ende: a.zuletzt, zeilen: [] };
        besuche.push(b);
      }
      b.ende = Math.max(b.ende, a.zuletzt);
      b.zeilen.push(a);
    }
    return besuche;
  }

  function bericht(von, bis) {
    const alle = (s, ...p) => db.prepare(s).all(...p);
    const eins = (s, ...p) => db.prepare(s).get(...p);
    const B = [von, bis];

    const aufrufe = alle("SELECT sitzung, besucher, tag, zeit, zuletzt, nr, pfad, spiel, quelle, utm, geraet, sprache, aktiv, scroll, stunde, wtag FROM aufrufe WHERE tag BETWEEN ? AND ? ORDER BY besucher, zeit, nr", ...B);
    const spieltIn = new Set(alle("SELECT DISTINCT sitzung FROM spielzeiten WHERE tag BETWEEN ? AND ?", ...B).map((r) => r.sitzung));
    const besuche = besucheAus(aufrufe);

    // Je Tag
    const tage = [];
    for (let t = von; t <= bis; t = tagPlus(t, 1)) tage.push(t);
    const proTag = new Map(tage.map((t) => [t, { tag: t, besucher: 0, sitzungen: 0, aufrufe: 0, wechsel: 0, seitenSek: 0, starts: 0, spielSek: 0, spieler: 0 }]));
    for (const r of alle("SELECT tag, COUNT(DISTINCT besucher) b, COUNT(DISTINCT besucher || '|' || pfad) a, COUNT(*) w, SUM(aktiv) sek FROM aufrufe WHERE tag BETWEEN ? AND ? GROUP BY tag", ...B)) {
      Object.assign(proTag.get(r.tag) || {}, { besucher: r.b, aufrufe: r.a, wechsel: r.w, seitenSek: r.sek || 0 });
    }
    for (const r of alle("SELECT tag, COUNT(*) n, SUM(aktiv) sek, COUNT(DISTINCT besucher) b FROM spielzeiten WHERE tag BETWEEN ? AND ? GROUP BY tag", ...B)) {
      Object.assign(proTag.get(r.tag) || {}, { starts: r.n, spielSek: r.sek || 0, spieler: r.b });
    }
    for (const b of besuche) { const t = proTag.get(b.tag); if (t) t.sitzungen++; }

    // Seiten zaehlen je Person und Tag einmal; Wechsel zaehlt jedes Oeffnen.
    const seiten = new Map();
    const seite = (p) => { let s = seiten.get(p); if (!s) seiten.set(p, (s = { pfad: p, aufrufe: 0, wechsel: 0, aktiv: [], scroll: 0, einstiege: 0, ausstiege: 0 })); return s; };
    const gesehen = new Set();
    const uebergaenge = new Map();
    const wochenStunden = Array.from({ length: 7 }, () => Array(24).fill(0));
    const besuchListe = besuche.map((b) => {
      const s = { dauer: 0, seiten: new Set(), einstieg: b.zeilen[0].pfad, ausstieg: b.zeilen[0].pfad, quelle: null, utm: null, geraet: b.zeilen[0].geraet || "?", sprache: b.zeilen[0].sprache || "?", spielt: false };
      const wege = new Set();
      let letzter = null;
      for (const a of b.zeilen) {
        if (a.nr === 1 && s.quelle == null) { s.quelle = a.quelle || "direkt"; s.utm = a.utm; }
        s.dauer += a.aktiv; s.seiten.add(a.pfad); s.ausstieg = a.pfad;
        if (spieltIn.has(a.sitzung)) s.spielt = true;
        if (letzter && letzter !== a.pfad) wege.add(letzter + "\u0000" + a.pfad);
        letzter = a.pfad;
        const x = seite(a.pfad);
        x.wechsel++; x.aktiv.push(a.aktiv);
        const k = a.tag + "|" + b.besucher + "|" + a.pfad;
        if (!gesehen.has(k)) { gesehen.add(k); x.aufrufe++; x.scroll += a.scroll; }
      }
      for (const k of wege) uebergaenge.set(k, (uebergaenge.get(k) || 0) + 1);
      seite(s.einstieg).einstiege++;
      seite(s.ausstieg).ausstiege++;
      const erster = b.zeilen[0];
      if (erster.wtag != null && erster.stunde != null) wochenStunden[erster.wtag][erster.stunde]++;
      if (s.quelle == null) s.quelle = "direkt";
      s.absprung = s.seiten.size === 1 && !s.spielt;
      return s;
    });
    const zaehlen = (fn) => {
      const m = new Map();
      for (const s of besuchListe) { const k = fn(s); if (k != null) m.set(k, (m.get(k) || 0) + 1); }
      return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
    };
    const sitzungsDauer = dauerWerte(besuchListe.map((s) => s.dauer));
    const absprung = besuchListe.length ? besuchListe.filter((s) => s.absprung).length / besuchListe.length : 0;

    // Spiele
    const spielListe = new Map();
    const spiel = (id) => { let s = spielListe.get(id); if (!s) spielListe.set(id, (s = { spiel: id, seitenAufrufe: 0, starts: 0, spieler: new Set(), sek: [], vollbild: 0, stunden: Array(24).fill(0) })); return s; };
    for (const r of alle("SELECT spiel, COUNT(DISTINCT tag || '|' || besucher) n FROM aufrufe WHERE tag BETWEEN ? AND ? AND spiel IS NOT NULL AND pfad NOT LIKE '%/spielen' GROUP BY spiel", ...B)) spiel(r.spiel).seitenAufrufe = r.n;
    for (const r of alle("SELECT spiel, besucher, aktiv, vollbild, stunde FROM spielzeiten WHERE tag BETWEEN ? AND ?", ...B)) {
      const s = spiel(r.spiel);
      s.starts++; s.spieler.add(r.besucher); s.sek.push(r.aktiv); s.vollbild += r.vollbild;
      if (r.stunde != null) s.stunden[r.stunde]++;
    }
    const spieleAus = [...spielListe.values()].map((s) => {
      const d = dauerWerte(s.sek);
      return {
        spiel: s.spiel, seitenAufrufe: s.seitenAufrufe, starts: s.starts, spieler: s.spieler.size,
        startQuote: s.seitenAufrufe ? Math.min(1, s.spieler.size / s.seitenAufrufe) : null,
        unterMinute: s.sek.length ? s.sek.filter((v) => v < 60).length / s.sek.length : 0,
        vollbild: s.starts ? s.vollbild / s.starts : 0,
        dauer: d, stunden: s.stunden
      };
    }).sort((a, b) => b.dauer.summe - a.dauer.summe || b.starts - a.starts);

    const seitenAus = [...seiten.values()].map((s) => ({
      pfad: s.pfad, aufrufe: s.aufrufe, wechsel: s.wechsel, aktivMedian: perzentil(s.aktiv.sort((a, b) => a - b), 0.5),
      scrollMittel: s.aufrufe ? Math.round(s.scroll / s.aufrufe) : 0, einstiege: s.einstiege, ausstiege: s.ausstiege
    })).sort((a, b) => b.aufrufe - a.aufrufe || b.wechsel - a.wechsel);

    const suchen = alle("SELECT begriff, COUNT(*) n, SUM(treffer = 0) ohne, MAX(treffer) treffer FROM suchen WHERE tag BETWEEN ? AND ? GROUP BY begriff ORDER BY n DESC LIMIT 300", ...B);
    const summe = (k) => [...proTag.values()].reduce((x, t) => x + (t[k] || 0), 0);
    const personen = eins("SELECT COUNT(DISTINCT besucher) n FROM aufrufe WHERE tag BETWEEN ? AND ?", ...B).n;
    const spielerGesamt = eins("SELECT COUNT(DISTINCT besucher) n FROM spielzeiten WHERE tag BETWEEN ? AND ?", ...B).n;
    const mitEinwilligung = eins("SELECT COUNT(DISTINCT besucher) n FROM aufrufe WHERE tag BETWEEN ? AND ? AND besucher LIKE 'z%'", ...B).n;
    const seitenSek = summe("seitenSek");

    return {
      von, bis,
      kacheln: {
        besucher: personen, sitzungen: besuchListe.length, aufrufe: gesehen.size, wechsel: aufrufe.length,
        starts: summe("starts"), spielSek: summe("spielSek"), spieler: spielerGesamt,
        seitenSek, mitEinwilligung,
        sitzungMittel: besuchListe.length ? Math.round(seitenSek / besuchListe.length) : 0,
        spielMittel: summe("starts") ? Math.round(summe("spielSek") / summe("starts")) : 0,
        sitzungMedian: sitzungsDauer.median,
        seitenProSitzung: besuchListe.length ? Math.round((besuchListe.reduce((x, s) => x + s.seiten.size, 0) / besuchListe.length) * 10) / 10 : 0,
        absprung: Math.round(absprung * 1000) / 1000
      },
      vorher: vergleich(von, bis),
      proTag: [...proTag.values()],
      sitzungsDauer,
      spiele: spieleAus,
      seiten: seitenAus.slice(0, 100),
      uebergaenge: [...uebergaenge].map(([k, n]) => { const [von, nach] = k.split("\u0000"); return { von, nach, n }; }).sort((a, b) => b.n - a.n).slice(0, 60),
      quellen: zaehlen((s) => s.quelle).slice(0, 40),
      kampagnen: zaehlen((s) => s.utm).slice(0, 40),
      geraete: zaehlen((s) => s.geraet),
      sprachen: zaehlen((s) => s.sprache).slice(0, 30),
      wochenStunden,
      suchen: suchen.filter((s) => s.n > s.ohne).map((s) => ({ begriff: s.begriff, n: s.n - s.ohne, treffer: s.treffer })).sort((a, b) => b.n - a.n).slice(0, 50),
      sucheOhneTreffer: suchen.filter((s) => s.ohne > 0).map((s) => ({ begriff: s.begriff, n: s.ohne, treffer: 0 })).sort((a, b) => b.n - a.n).slice(0, 50)
    };
  }

  // Dieselben Kennzahlen fuer den gleich langen Zeitraum direkt davor (Pfeile).
  function vergleich(von, bis) {
    const laenge = Math.round((Date.parse(bis) - Date.parse(von)) / 86400000) + 1;
    const vBis = tagPlus(von, -1), vVon = tagPlus(von, -laenge);
    const eins = (s) => db.prepare(s).get(vVon, vBis);
    const a = eins("SELECT COUNT(DISTINCT tag || '|' || besucher || '|' || pfad) a, COALESCE(SUM(aktiv), 0) sek, COUNT(DISTINCT besucher) b FROM aufrufe WHERE tag BETWEEN ? AND ?");
    const p = eins("SELECT COUNT(*) n, COALESCE(SUM(aktiv), 0) sek, COUNT(DISTINCT besucher) b FROM spielzeiten WHERE tag BETWEEN ? AND ?");
    const besuche = besucheAus(db.prepare("SELECT besucher, tag, zeit, zuletzt FROM aufrufe WHERE tag BETWEEN ? AND ? ORDER BY besucher, zeit").all(vVon, vBis)).length;
    return {
      von: vVon, bis: vBis,
      aufrufe: a.a, sitzungen: besuche, besucher: a.b, seitenSek: a.sek,
      starts: p.n, spielSek: p.sek, spieler: p.b,
      sitzungMittel: besuche ? Math.round(a.sek / besuche) : 0,
      spielMittel: p.n ? Math.round(p.sek / p.n) : 0
    };
  }

  // Live zaehlt Personen, nicht Tabs: wer zwei Tabs offen hat, ist einmal da.
  // ich: die Kennungen, unter denen dieser Admin-Browser gezaehlt wuerde (siehe unten).
  function live(ich = []) {
    const ab = jetzt() - ANALYSE_GRENZEN.liveMs;
    const leute = db.prepare("SELECT besucher, pfad, MAX(zuletzt) z FROM aufrufe WHERE zuletzt >= ? GROUP BY besucher").all(ab);
    const spiele = db.prepare("SELECT spiel, COUNT(DISTINCT besucher) n FROM spielzeiten WHERE zuletzt >= ? GROUP BY spiel ORDER BY n DESC").all(ab);
    const spielen = db.prepare("SELECT COUNT(DISTINCT besucher) n FROM spielzeiten WHERE zuletzt >= ?").get(ab).n;
    const seiten = new Map();
    for (const a of leute) seiten.set(a.pfad, (seiten.get(a.pfad) || 0) + 1);
    // Letzte 48 Stunden je Stunde (aelteste zuerst); je Person und Seite einmal pro Stunde.
    const t = jetzt(), stunde = 3600000;
    const ende = Math.floor(t / stunde) * stunde + stunde;
    const ab48 = ende - 48 * stunde;
    const stunden48 = Array(48).fill(0);
    const vonTag = tagPlus(zeitTeile(ab48).tag, -1);
    const schon = new Set();
    for (const r of db.prepare("SELECT zeit, besucher, pfad FROM aufrufe WHERE tag >= ? AND zeit >= ?").all(vonTag, ab48)) {
      const i = Math.floor((r.zeit - ab48) / stunde);
      const k = i + "|" + r.besucher + "|" + r.pfad;
      if (i >= 0 && i < 48 && !schon.has(k)) { schon.add(k); stunden48[i]++; }
    }
    const spiele48 = db.prepare("SELECT spiel, COUNT(DISTINCT besucher) n, SUM(aktiv) sek FROM spielzeiten WHERE tag >= ? AND zeit >= ? GROUP BY spiel ORDER BY n DESC, sek DESC LIMIT 5").all(vonTag, ab48);
    return {
      stunden48, stunden48Ende: ende,
      aufrufe48: stunden48.reduce((x, n) => x + n, 0),
      spiele48: spiele48.map((s) => ({ spiel: s.spiel, n: s.n, sek: s.sek || 0 })),
      besucher: leute.length,
      spielen,
      seiten: [...seiten].map(([pfad, n]) => ({ pfad, n })).sort((a, b) => b.n - a.n),
      spiele: spiele.map((s) => ({ spiel: s.spiel, n: s.n })),
      // Ist der Browser, der gerade die Verwaltung offen hat, selbst gezaehlt?
      du: {
        live: leute.some((a) => ich.includes(a.besucher)),
        heute: ich.length ? db.prepare("SELECT COUNT(DISTINCT pfad) n FROM aufrufe WHERE tag = ? AND besucher IN (" + ich.map(() => "?").join(",") + ")").get(zeitTeile(t).tag, ...ich).n : 0
      }
    };
  }

  // Unter welchen Kennungen wuerde dieser Browser gezaehlt? Ohne Einwilligung ist
  // es der heutige Hash aus IP und Browser (dieselbe Rechnung wie bei den
  // Ereignissen), mit Einwilligung zusaetzlich die feste Kennung (?v=).
  function meineKennungen(req, url) {
    const ip = besucherAdresse(req);
    const ids = [createHash("sha256").update(tagesSalz(zeitTeile(jetzt()).tag) + "|" + ip + "|" + String(req.headers["user-agent"] || "")).digest("hex").slice(0, 16)];
    const v = url.searchParams.get("v") || "";
    if (BESUCHER_ID_RE.test(v)) ids.push("z" + createHash("sha256").update("besucher|" + v).digest("hex").slice(0, 15));
    return ids;
  }

  async function verarbeiten(req) {
    const url = new URL(req.url, "http://lokal");
    const teile = url.pathname.replace(/^\/api\/analyse\/?/, "").split("/").filter(Boolean);

    if (teile[0] === "healthz") return [200, { ok: true, aktiv: !!db }];

    // ---- Ereignisse vom Browser ----
    if (teile[0] === "ereignisse" && !teile[1] && req.method === "POST") {
      const k = await lesen(req, 32 * 1024);
      if (!db) return [200, { ok: true, n: 0, aus: true }];
      if (BOT_RE.test(String(req.headers["user-agent"] || ""))) return [200, { ok: true, n: 0 }];
      const ip = besucherAdresse(req);
      if (begrenzt("analyse|" + anschluss(ip), ANALYSE_GRENZEN.anfragenProFenster)) return [429, { fehler: "zu-schnell" }];
      const t = jetzt();
      // Mit Einwilligung schickt der Browser eine feste Zufallskennung (v): dann ist
      // die Person ueber Tage wiedererkennbar ("z…"). Sonst nur innerhalb eines Tages.
      const v = typeof k.v === "string" && BESUCHER_ID_RE.test(k.v) ? k.v : "";
      const besucher = v
        ? "z" + createHash("sha256").update("besucher|" + v).digest("hex").slice(0, 15)
        : createHash("sha256").update(tagesSalz(zeitTeile(t).tag) + "|" + ip + "|" + String(req.headers["user-agent"] || "")).digest("hex").slice(0, 16);
      return annehmen(k, besucher, t);
    }

    // ---- Verwaltung ----
    if (teile[0] === "admin") {
      const nein = adminAbweisung(admin(req, passwort));
      if (nein) return nein;
      if (!db) return [503, { fehler: "analyse-aus", grund: sqliteFehler || "datenbank" }];
      if (req.method !== "GET") return [405, { fehler: "methode" }];
      if (teile[1] === "bericht") { const z = zeitraum(url); return [200, bericht(z.von, z.bis)]; }
      if (teile[1] === "live") return [200, live(meineKennungen(req, url))];
      return [404, { fehler: "unbekannt" }];
    }
    return [404, { fehler: "unbekannt" }];
  }

  const handler = handlerAus(verarbeiten, { herkunft: optionen.herkunft });
  handler.aktiv = () => !!db;
  handler.schliessen = () => { if (aufraeumTimer) clearInterval(aufraeumTimer); if (db) { try { db.close(); } catch { /* egal */ } db = null; } };
  return handler;
}
