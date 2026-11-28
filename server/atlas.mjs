// Spielerprofile des Flaggen-Atlas (miwale.com/atlas/): Bio, Profilbild
// (Baukasten oder eigenes Foto), Lieblingsflagge und eine Momentaufnahme der
// Statistiken. Dazu Suche, Melden und die Pruefung in der Verwaltung.
//
// Ein Profil gehoert zu einem Konto (konten.mjs); der Name ist der Kontoname.
// Es ist PRIVAT, bis sein Besitzer es selbst oeffentlich schaltet -- unabhaengig
// vom Profil der Spieleseite (profil.mjs).
//
// Ehrlich zur Sicherheit: Die Statistiken meldet der Browser, wer will, kann sie
// faelschen. Sie sind nur Anzeige, es haengt nichts an ihnen. Der Server nimmt
// aber ausschliesslich bekannte Felder in festen Grenzen an.
//
// Fotos: nur JPEG (die App rechnet jedes Bild im Browser neu), hoechstens
// 200 KB und 1024 Pixel. Metadaten (EXIF mit Ort und Kamera) schneidet der
// Server heraus. Melden duerfen nur Konten; ab MELDUNGEN_VERSTECKEN
// verschiedenen Meldungen ist das Foto verborgen, bis die Verwaltung geprueft hat.
//
// Gespeichert wird in atlas.json und im Ordner atlas-fotos/ im Datenordner.

import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { gesperrteWoerter } from "./bewertungen.mjs";
import {
  sicherSchreiben, sperrlisteLesen, lesen, lesenRoh, textPruefen, besucherAdresse, tempoGrenze, handlerAus, adminSchutz, adminAbweisung, anschluss
} from "./gemeinsam.mjs";

export const GRENZEN = {
  // je Konto bzw. Anschluss im Zeitfenster (10 Minuten)
  speichern: 60,
  fotos: 10,
  meldungen: 10,
  suchen: 120,
  ansehen: 240,
  bio: 200,
  fotoBytes: 200 * 1024,
  fotoKante: 1024,
  treffer: 20,
  erfolge: 150,
  minispiele: 40
};

export const MELDUNGEN_VERSTECKEN = 3;
const GRUENDE = ["foto", "text", "name"];
const KONTINENTE = ["europe", "asia", "africa", "northAmerica", "southAmerica", "oceania"];
const FLAGGE_RE = /^[a-z]{2}(-[a-z]{2,3})?$/;
const ID_RE = /^[A-Za-z0-9-]{1,48}$/;
const FOTO_RE = /^[0-9a-f]{32}$/;
const NAME_SUCHE_RE = /^[A-Za-z0-9_-]{0,20}$/;

const zahl = (w, max = 1e9) => (Number.isFinite(w) ? Math.max(0, Math.min(max, Math.floor(w))) : 0);
const flagge = (w) => (typeof w === "string" && FLAGGE_RE.test(w) ? w : null);
const kennung = (w, ersatz = null) => (typeof w === "string" && ID_RE.test(w) ? w : ersatz);
const istObjekt = (w) => !!w && typeof w === "object" && !Array.isArray(w);

/** Nimmt nur bekannte Felder in festen Grenzen an. */
export function statistikPruefen(s) {
  if (!istObjekt(s)) return null;
  const aus = {};
  for (const f of ["level", "xp", "serie", "besteSerie", "antworten", "richtig", "entdeckt", "gemeistert", "legendaer", "gesamt", "besteCombo", "challenges", "besteChallenge"]) aus[f] = zahl(s[f]);
  aus.level = Math.max(1, Math.min(1000, aus.level));
  aus.richtig = Math.min(aus.richtig, aus.antworten);
  aus.besteChallenge = Math.min(aus.besteChallenge, 10);
  aus.kontinente = {};
  for (const k of KONTINENTE) {
    const w = istObjekt(s.kontinente) && Array.isArray(s.kontinente[k]) ? s.kontinente[k] : [0, 0];
    const gesamt = zahl(w[1], 400);
    aus.kontinente[k] = [Math.min(zahl(w[0], 400), gesamt), gesamt];
  }
  aus.erfolge = [...new Set((Array.isArray(s.erfolge) ? s.erfolge : []).filter((x) => kennung(x)))].slice(0, GRENZEN.erfolge);
  aus.besteFlagge = flagge(s.besteFlagge);
  aus.minispiele = (Array.isArray(s.minispiele) ? s.minispiele : [])
    .filter((m) => istObjekt(m) && kennung(m.id))
    .slice(0, GRENZEN.minispiele)
    .map((m) => ({ id: m.id, punkte: zahl(m.punkte) }));
  aus.seit = typeof s.seit === "string" && /^\d{4}-\d{2}$/.test(s.seit) ? s.seit : null;
  return aus;
}

export function avatarPruefen(a) {
  if (!istObjekt(a)) return null;
  return {
    art: a.art === "foto" ? "foto" : "baukasten",
    flagge: flagge(a.flagge),
    hintergrund: kennung(a.hintergrund, "meer"),
    symbol: kennung(a.symbol),
    rahmen: kennung(a.rahmen, "schlicht")
  };
}

/**
 * Prueft ein JPEG und entfernt alle Metadaten (APP1..APP15, Kommentare).
 * Liefert den bereinigten Inhalt oder null, wenn es kein brauchbares JPEG ist.
 */
export function jpegSaeubern(b, kante = GRENZEN.fotoKante) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const teile = [b.subarray(0, 2)];
  let i = 2;
  let masse = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marke = b[i + 1];
    if (marke === 0xff) { i++; continue; }
    const laenge = b.readUInt16BE(i + 2);
    if (laenge < 2 || i + 2 + laenge > b.length) return null;
    // Bildmasse stehen im Start-of-Frame (C0..CF ohne C4, C8, CC)
    if (marke >= 0xc0 && marke <= 0xcf && marke !== 0xc4 && marke !== 0xc8 && marke !== 0xcc) {
      if (laenge < 7) return null;
      const hoehe = b.readUInt16BE(i + 5), breite = b.readUInt16BE(i + 7);
      if (!hoehe || !breite || hoehe > kante || breite > kante) return null;
      masse = true;
    }
    if (marke === 0xda) {
      // ab hier Bilddaten bis zum Ende-Zeichen; was danach kommt, faellt weg
      const ende = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      if (!masse || ende < i) return null;
      teile.push(b.subarray(i, ende + 2));
      return Buffer.concat(teile);
    }
    const metadaten = (marke >= 0xe1 && marke <= 0xef) || marke === 0xfe;
    if (!metadaten) teile.push(b.subarray(i, i + 2 + laenge));
    i += 2 + laenge;
  }
  return null;
}

// optionen: ordner, konten (wer, nameVon, idVon), passwort, herkunft, adminSchutz,
// jetzt, beiMeldung(name, grund) -- z. B. Mail an die Verwaltung
export function atlasBauen(optionen) {
  const ordner = optionen.ordner;
  const fotoOrdner = join(ordner, "atlas-fotos");
  mkdirSync(fotoOrdner, { recursive: true });
  const datei = join(ordner, "atlas.json");
  const daten = existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : {};
  daten.profile = Object.assign(Object.create(null), daten.profile || {});
  const konten = optionen.konten;
  const passwort = optionen.passwort || "";
  const jetzt = optionen.jetzt || (() => Date.now());
  const begrenzt = tempoGrenze(jetzt);
  const admin = optionen.adminSchutz || adminSchutz(jetzt);
  const speichern = () => sicherSchreiben(datei, daten);
  const hat = (id) => Object.hasOwn(daten.profile, id);

  const neu = () => ({
    erstellt: new Date(jetzt()).toISOString(), geaendert: null,
    oeffentlich: false, bio: "", lieblingsflagge: null,
    avatar: { art: "baukasten", flagge: null, hintergrund: "meer", symbol: null, rahmen: "schlicht" },
    statistik: null, foto: null, fotoVerboten: false, meldungen: []
  });

  const fotoPfad = (id) => join(fotoOrdner, id + ".jpg");
  function fotoEntfernen(p) {
    if (!p.foto) return;
    try { unlinkSync(fotoPfad(p.foto.id)); } catch { /* schon weg */ }
    p.foto = null;
    p.meldungen = p.meldungen.filter((m) => m.grund !== "foto");
  }
  const versteckt = (p) => !!p.foto && p.meldungen.filter((m) => m.grund === "foto").length >= MELDUNGEN_VERSTECKEN;
  const fotoAdresse = (p) => (p.foto ? "/api/atlas/foto/" + p.foto.id : null);

  function sicht(p, name, eigenes) {
    const foto = eigenes || !versteckt(p) ? fotoAdresse(p) : null;
    return {
      name, bio: p.bio, lieblingsflagge: p.lieblingsflagge, avatar: p.avatar, foto,
      statistik: p.statistik, geaendert: p.geaendert ? p.geaendert.slice(0, 10) : null,
      ...(eigenes ? { oeffentlich: p.oeffentlich, fotoVersteckt: versteckt(p), fotoVerboten: p.fotoVerboten } : {})
    };
  }
  const leer = (name) => sicht(neu(), name, true);

  /** darf der Aufrufer das Profil mit dieser Konto-Id sehen? */
  const sichtbar = (id, ich) => hat(id) && ((!!ich && ich.id === id) || (daten.profile[id].oeffentlich && !(konten.istGesperrt && konten.istGesperrt(id))));

  function suchen(q) {
    const klein = q.toLowerCase();
    const aus = [];
    for (const [id, p] of Object.entries(daten.profile)) {
      if (!p.oeffentlich || (konten.istGesperrt && konten.istGesperrt(id))) continue;
      const name = konten.nameVon(id);
      if (!name || !name.toLowerCase().includes(klein)) continue;
      aus.push({ id, name, p });
    }
    // ohne Suchwort: zuletzt aktive; sonst Namen, die damit beginnen, zuerst
    aus.sort((a, b) => klein
      ? Number(b.name.toLowerCase().startsWith(klein)) - Number(a.name.toLowerCase().startsWith(klein)) || a.name.localeCompare(b.name)
      : String(b.p.geaendert).localeCompare(String(a.p.geaendert)));
    return aus.slice(0, GRENZEN.treffer).map(({ name, p }) => ({
      name, avatar: p.avatar, foto: versteckt(p) ? null : fotoAdresse(p),
      level: p.statistik ? p.statistik.level : 1, gemeistert: p.statistik ? p.statistik.gemeistert : 0
    }));
  }

  async function verarbeiten(req, res) {
    const url = new URL(req.url, "http://lokal");
    const teile = url.pathname.replace(/^\/api\/atlas\/?/, "").split("/").filter(Boolean);
    const ip = anschluss(besucherAdresse(req));
    const ich = konten.wer(req);

    // ---- Verwaltung ----
    if (teile[0] === "admin") {
      const nein = adminAbweisung(admin(req, passwort));
      if (nein) return nein;
      if (teile[1] === "meldungen" && !teile[2] && req.method === "GET") {
        const profile = Object.entries(daten.profile)
          .filter(([, p]) => p.meldungen.length || p.fotoVerboten)
          .map(([id, p]) => ({
            konto: id, name: konten.nameVon(id), bio: p.bio, oeffentlich: p.oeffentlich, versteckt: versteckt(p), fotoVerboten: p.fotoVerboten,
            // als Daten-Adresse, damit die Verwaltung auch verborgene Fotos sieht
            foto: p.foto && existsSync(fotoPfad(p.foto.id)) ? "data:image/jpeg;base64," + readFileSync(fotoPfad(p.foto.id)).toString("base64") : null,
            meldungen: p.meldungen.map((m) => ({ grund: m.grund, zeit: m.zeit }))
          }))
          .sort((a, b) => b.meldungen.length - a.meldungen.length);
        return [200, { profile }];
      }
      if (teile[1] === "profil" && teile[2] && !teile[3] && req.method === "PUT") {
        if (!hat(teile[2])) return [404, { fehler: "unbekannt" }];
        const p = daten.profile[teile[2]];
        const { aktion } = await lesen(req, 512);
        if (aktion === "freigeben") p.meldungen = [];
        else if (aktion === "foto-loeschen") fotoEntfernen(p);
        else if (aktion === "foto-verbieten") { fotoEntfernen(p); p.fotoVerboten = true; }
        else if (aktion === "foto-erlauben") p.fotoVerboten = false;
        else if (aktion === "text-loeschen") { p.bio = ""; p.meldungen = p.meldungen.filter((m) => m.grund !== "text"); }
        else if (aktion === "verstecken") { p.oeffentlich = false; p.meldungen = []; }
        else return [400, { fehler: "aktion" }];
        speichern();
        return [200, { ok: true }];
      }
      return [404, { fehler: "unbekannt" }];
    }

    // ---- Suche: GET /api/atlas/suche?q= ----
    if (teile[0] === "suche" && !teile[1] && req.method === "GET") {
      if (begrenzt("suche|" + ip, GRENZEN.suchen)) return [429, { fehler: "zu-schnell" }];
      const q = (url.searchParams.get("q") || "").trim();
      if (!NAME_SUCHE_RE.test(q)) return [200, { treffer: [] }];
      return [200, { treffer: suchen(q) }];
    }

    // ---- Profil ansehen: GET /api/atlas/u/<name> ----
    if (teile[0] === "u" && teile.length === 2 && req.method === "GET") {
      if (begrenzt("ansehen|" + ip, GRENZEN.ansehen)) return [429, { fehler: "zu-schnell" }];
      const id = NAME_SUCHE_RE.test(teile[1]) ? konten.idVon(teile[1]) : null;
      // privat und "gibt es nicht" sehen gleich aus
      if (!id || !sichtbar(id, ich)) return [404, { fehler: "unbekannt" }];
      const eigenes = !!ich && ich.id === id;
      return [200, { profil: sicht(daten.profile[id], konten.nameVon(id), eigenes), eigenes }];
    }

    // ---- Foto ausliefern: GET /api/atlas/foto/<id> ----
    if (teile[0] === "foto" && teile.length === 2 && req.method === "GET") {
      if (!FOTO_RE.test(teile[1])) return [404, { fehler: "unbekannt" }];
      const eintrag = Object.entries(daten.profile).find(([, p]) => p.foto && p.foto.id === teile[1]);
      if (!eintrag) return [404, { fehler: "unbekannt" }];
      const [id, p] = eintrag;
      const eigenes = !!ich && ich.id === id;
      if (!eigenes && (!sichtbar(id, ich) || versteckt(p))) return [404, { fehler: "unbekannt" }];
      if (!existsSync(fotoPfad(p.foto.id))) return [404, { fehler: "unbekannt" }];
      res.writeHead(200, {
        "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'",
        // nicht zwischenspeichern: privat schalten und loeschen sollen sofort wirken
        "Cache-Control": "private, no-cache"
      });
      res.end(readFileSync(fotoPfad(p.foto.id)));
      return null;
    }

    // ---- Ab hier nur mit Konto ----
    if (!ich) return [401, { fehler: "anmelden" }];
    if (ich.gesperrt && req.method !== "GET" && !(teile[0] === "ich" && req.method === "DELETE")) return [403, { fehler: "konto-gesperrt" }];

    if (teile[0] === "ich" && !teile[1]) {
      if (req.method === "GET") return [200, { profil: hat(ich.id) ? sicht(daten.profile[ich.id], ich.name, true) : leer(ich.name), vorhanden: hat(ich.id) }];

      if (req.method === "PUT") {
        if (begrenzt("speichern|" + ich.id, GRENZEN.speichern)) return [429, { fehler: "zu-schnell" }];
        const k = await lesen(req, 16 * 1024);
        const p = hat(ich.id) ? daten.profile[ich.id] : neu();
        if (k.oeffentlich !== undefined && typeof k.oeffentlich !== "boolean") return [400, { fehler: "format" }];
        let bio;
        if (k.bio !== undefined) {
          bio = typeof k.bio === "string" ? textPruefen(k.bio, GRENZEN.bio) : null;
          if (bio === null) return [400, { fehler: "bio" }];
          if (gesperrteWoerter(bio, sperrlisteLesen(ordner)).length) return [422, { fehler: "bio-gesperrt" }];
        }
        let statistik;
        if (k.statistik !== undefined) { statistik = statistikPruefen(k.statistik); if (!statistik) return [400, { fehler: "statistik" }]; }
        let avatar;
        if (k.avatar !== undefined) { avatar = avatarPruefen(k.avatar); if (!avatar) return [400, { fehler: "avatar" }]; }

        if (k.oeffentlich !== undefined) p.oeffentlich = k.oeffentlich;
        if (bio !== undefined) p.bio = bio;
        if (statistik) p.statistik = statistik;
        if (avatar) p.avatar = avatar;
        if (k.lieblingsflagge !== undefined) p.lieblingsflagge = flagge(k.lieblingsflagge);
        p.geaendert = new Date(jetzt()).toISOString();
        daten.profile[ich.id] = p;
        speichern();
        return [200, { profil: sicht(p, ich.name, true) }];
      }

      // Profil des Atlas loeschen; das Konto bleibt.
      if (req.method === "DELETE") {
        if (hat(ich.id)) {
          const p = daten.profile[ich.id];
          // ein Foto-Verbot ueberlebt das Loeschen, sonst waere es wirkungslos
          const verboten = p.fotoVerboten;
          fotoEntfernen(p);
          if (verboten) daten.profile[ich.id] = { ...neu(), fotoVerboten: true };
          else delete daten.profile[ich.id];
          speichern();
        }
        return [200, { ok: true }];
      }
    }

    if (teile[0] === "foto" && !teile[1]) {
      if (req.method === "PUT") {
        if (begrenzt("fotos|" + ich.id, GRENZEN.fotos)) return [429, { fehler: "zu-schnell" }];
        if (hat(ich.id) && daten.profile[ich.id].fotoVerboten) return [403, { fehler: "foto-verboten" }];
        if (String(req.headers["content-type"] || "") !== "image/jpeg") return [415, { fehler: "foto-format" }];
        const bild = jpegSaeubern(await lesenRoh(req, GRENZEN.fotoBytes));
        if (!bild) return [415, { fehler: "foto-format" }];
        const p = hat(ich.id) ? daten.profile[ich.id] : neu();
        fotoEntfernen(p);
        const id = randomBytes(16).toString("hex");
        sicherSchreiben(fotoPfad(id), bild);
        p.foto = { id, zeit: new Date(jetzt()).toISOString() };
        p.avatar = { ...p.avatar, art: "foto" };
        p.geaendert = p.foto.zeit;
        daten.profile[ich.id] = p;
        speichern();
        return [201, { profil: sicht(p, ich.name, true) }];
      }
      if (req.method === "DELETE") {
        if (!hat(ich.id)) return [200, { profil: leer(ich.name) }];
        const p = daten.profile[ich.id];
        fotoEntfernen(p);
        p.avatar = { ...p.avatar, art: "baukasten" };
        speichern();
        return [200, { profil: sicht(p, ich.name, true) }];
      }
    }

    // ---- Melden: POST /api/atlas/melden { name, grund } ----
    if (teile[0] === "melden" && !teile[1] && req.method === "POST") {
      if (begrenzt("melden|" + ich.id, GRENZEN.meldungen)) return [429, { fehler: "zu-schnell" }];
      const k = await lesen(req, 512);
      if (!GRUENDE.includes(k.grund) || typeof k.name !== "string") return [400, { fehler: "format" }];
      const id = konten.idVon(k.name);
      if (!id || id === ich.id || !sichtbar(id, ich)) return [404, { fehler: "unbekannt" }];
      const p = daten.profile[id];
      if (!p.meldungen.some((m) => m.von === ich.id && m.grund === k.grund)) {
        p.meldungen.push({ von: ich.id, grund: k.grund, zeit: new Date(jetzt()).toISOString() });
        speichern();
        if (optionen.beiMeldung) optionen.beiMeldung(konten.nameVon(id), k.grund);
      }
      return [200, { ok: true }];
    }

    return [404, { fehler: "unbekannt" }];
  }

  const handler = handlerAus(verarbeiten, { herkunft: optionen.herkunft });
  handler.kontoLoeschen = (id) => {
    for (const p of Object.values(daten.profile)) p.meldungen = p.meldungen.filter((m) => m.von !== id);
    if (hat(id)) { fotoEntfernen(daten.profile[id]); delete daten.profile[id]; }
    speichern();
  };
  handler.kontoDaten = (id) => {
    const gemeldet = Object.values(daten.profile).flatMap((p) => p.meldungen.filter((m) => m.von === id).map((m) => ({ grund: m.grund, zeit: m.zeit })));
    if (!hat(id)) return { profil: null, meineMeldungen: gemeldet };
    const { meldungen, foto, ...rest } = daten.profile[id];
    const fotoDaten = foto && existsSync(fotoPfad(foto.id)) ? { zeit: foto.zeit, jpegBase64: readFileSync(fotoPfad(foto.id)).toString("base64") } : null;
    return { profil: { ...rest, foto: fotoDaten }, meineMeldungen: gemeldet };
  };
  return handler;
}
