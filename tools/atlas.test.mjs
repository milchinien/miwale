// Spielerprofile des Flaggen-Atlas (server/atlas.mjs): Sichtbarkeit, Suche, Fotos, Melden.
// Der Kontendienst ist hier ein kleiner Ersatz: wer angemeldet ist, steht im Kopf X-Test-Konto.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { atlasBauen, jpegSaeubern, statistikPruefen, avatarPruefen, GRENZEN, MELDUNGEN_VERSTECKEN } from "../server/atlas.mjs";

const PASSWORT = "geheim-fuer-tests";
const KONTEN = Object.fromEntries(
  ["Alice", "Bob_2", "Carla", "Dora", "Emil"].map((name, i) => ["abcde"[i], { id: "konto-" + "abcde"[i], name, gesperrt: false }])
);
const gesperrt = new Set();
const kontenErsatz = {
  wer: (req) => {
    const k = KONTEN[String(req.headers["x-test-konto"] || "")];
    return k ? { ...k, gesperrt: gesperrt.has(k.id) } : null;
  },
  nameVon: (id) => Object.values(KONTEN).find((k) => k.id === id)?.name || null,
  idVon: (name) => Object.values(KONTEN).find((k) => k.name.toLowerCase() === String(name).toLowerCase())?.id || null,
  istGesperrt: (id) => gesperrt.has(id)
};

/** kleinstes JPEG-Geruest: APP0, ein EXIF-Block mit "GEHEIMER-ORT", Masse, Bilddaten */
function jpeg({ breite = 256, hoehe = 256, exif = true } = {}) {
  const segment = (marke, inhalt) => Buffer.concat([Buffer.from([0xff, marke, (inhalt.length + 2) >> 8, (inhalt.length + 2) & 255]), inhalt]);
  const sof = Buffer.from([8, hoehe >> 8, hoehe & 255, breite >> 8, breite & 255, 1, 1, 0x11, 0]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    segment(0xe0, Buffer.from("JFIF\0")),
    ...(exif ? [segment(0xe1, Buffer.from("Exif\0\0GEHEIMER-ORT")), segment(0xfe, Buffer.from("KOMMENTAR"))] : []),
    segment(0xc0, sof),
    segment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.from([1, 2, 3, 0xff, 0xd9]),
    Buffer.from("ANHANG")
  ]);
}

async function starten(t, zusatz = {}) {
  const ordner = mkdtempSync(join(tmpdir(), "miwale-atlas-"));
  const meldungen = [];
  gesperrt.clear();
  const dienst = atlasBauen({ ordner, passwort: PASSWORT, konten: kontenErsatz, beiMeldung: (name, grund) => meldungen.push([name, grund]), ...zusatz });
  const server = http.createServer(dienst);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.close(); rmSync(ordner, { recursive: true, force: true }); });
  const herkunft = "http://127.0.0.1:" + server.address().port;
  const rufen = async (pfad, { methode = "GET", koerper, roh, typ, wer = "a", auth, ip = "203.0.113.7", origin = herkunft } = {}) => {
    const res = await fetch(herkunft + "/api/atlas/" + pfad, {
      method: methode,
      headers: { "content-type": typ || "application/json", "x-forwarded-for": ip, origin, ...(wer ? { "x-test-konto": wer } : {}), ...(auth ? { authorization: "Bearer " + auth } : {}) },
      body: methode === "GET" ? undefined : roh || (koerper ? JSON.stringify(koerper) : undefined)
    });
    const bytes = Buffer.from(await res.arrayBuffer());
    const art = res.headers.get("content-type") || "";
    return { status: res.status, art, bytes, daten: art.startsWith("application/json") ? JSON.parse(bytes) : null };
  };
  const oeffentlich = (wer, mehr = {}) => rufen("ich", { methode: "PUT", wer, koerper: { oeffentlich: true, ...mehr } });
  const hochladen = (wer, bild = jpeg()) => rufen("foto", { methode: "PUT", wer, roh: bild, typ: "image/jpeg" });
  return { rufen, oeffentlich, hochladen, ordner, meldungen, dienst };
}

test("a profile is private by default and only public ones are found", async (t) => {
  const { rufen, oeffentlich } = await starten(t);
  const neu = await rufen("ich");
  assert.equal(neu.daten.vorhanden, false);
  assert.equal(neu.daten.profil.oeffentlich, false);
  await rufen("ich", { methode: "PUT", koerper: { bio: "Hallo" } });
  assert.equal((await rufen("u/Alice", { wer: "b" })).status, 404);
  assert.equal((await rufen("u/Alice", { wer: null })).status, 404);
  assert.deepEqual((await rufen("suche?q=ali", { wer: null })).daten.treffer, []);
  assert.equal((await rufen("u/Alice")).status, 200, "the owner sees it");

  await oeffentlich("a");
  const gast = await rufen("u/alice", { wer: null });
  assert.equal(gast.daten.profil.bio, "Hallo");
  assert.equal(gast.daten.profil.oeffentlich, undefined, "settings stay private");
  assert.deepEqual((await rufen("suche?q=LIC", { wer: null })).daten.treffer.map((x) => x.name), ["Alice"]);

  await rufen("ich", { methode: "PUT", koerper: { oeffentlich: false } });
  assert.equal((await rufen("u/Alice", { wer: null })).status, 404);
});

test("search puts names that start with the query first", async (t) => {
  const { rufen, oeffentlich } = await starten(t);
  for (const k of ["a", "c", "d", "e"]) await oeffentlich(k);
  assert.deepEqual((await rufen("suche?q=a", { wer: null })).daten.treffer.map((x) => x.name), ["Alice", "Carla", "Dora"]);
  assert.equal((await rufen("suche?q=", { wer: null })).daten.treffer.length, 4);
  assert.deepEqual((await rufen("suche?q=%3Cscript%3E", { wer: null })).daten.treffer, []);
});

test("writing needs an account, a matching origin and a clean bio", async (t) => {
  const { rufen } = await starten(t);
  assert.equal((await rufen("ich", { wer: null })).status, 401);
  assert.equal((await rufen("ich", { methode: "PUT", koerper: { bio: "x" }, origin: "https://evil.example" })).status, 403);
  assert.equal((await rufen("ich", { methode: "PUT", koerper: { bio: "x".repeat(GRENZEN.bio + 1) } })).status, 400);
  assert.equal((await rufen("ich", { methode: "PUT", koerper: { oeffentlich: "ja" } })).status, 400);
});

test("statistics and avatar keep only known fields within limits", () => {
  const s = statistikPruefen({ level: 1e12, antworten: 10, richtig: 99, besteChallenge: 55, geheim: "x", kontinente: { europe: [900, 50] }, erfolge: ["a-1", "<b>", "a-1"], besteFlagge: "../..", minispiele: [{ id: "time", punkte: -4 }, { id: "<" }], seit: "gestern" });
  assert.equal(s.level, 1000);
  assert.equal(s.richtig, 10);
  assert.equal(s.besteChallenge, 10);
  assert.equal(s.geheim, undefined);
  assert.deepEqual(s.kontinente.europe, [50, 50]);
  assert.deepEqual(s.erfolge, ["a-1"]);
  assert.equal(s.besteFlagge, null);
  assert.deepEqual(s.minispiele, [{ id: "time", punkte: 0 }]);
  assert.equal(s.seit, null);
  assert.deepEqual(avatarPruefen({ art: "x", flagge: "de-by", hintergrund: "<", rahmen: "gold" }), { art: "baukasten", flagge: "de-by", hintergrund: "meer", symbol: null, rahmen: "gold" });
});

test("photos: only small JPEGs, metadata removed", async (t) => {
  const sauber = jpegSaeubern(jpeg());
  assert.ok(sauber);
  assert.ok(!sauber.includes("GEHEIMER-ORT") && !sauber.includes("KOMMENTAR") && !sauber.includes("ANHANG"));
  assert.ok(sauber.includes("JFIF"));
  assert.equal(jpegSaeubern(jpeg({ breite: 5000 })), null);
  assert.equal(jpegSaeubern(Buffer.from("<svg onload=alert(1)>")), null);
  assert.equal(jpegSaeubern(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])), null);

  const { rufen, hochladen, ordner } = await starten(t);
  assert.equal((await rufen("foto", { methode: "PUT", roh: Buffer.from("png"), typ: "image/png" })).status, 415);
  assert.equal((await hochladen("a", Buffer.alloc(GRENZEN.fotoBytes + 10))).status, 413);
  const erst = (await hochladen("a")).daten.profil.foto;
  const zweit = (await hochladen("a")).daten.profil.foto;
  assert.notEqual(erst, zweit);
  assert.equal(readdirSync(join(ordner, "atlas-fotos")).length, 1, "the old photo is deleted");
});

test("a photo of a private profile is only for its owner", async (t) => {
  const { rufen, oeffentlich, hochladen } = await starten(t);
  const pfad = (await hochladen("a")).daten.profil.foto.replace("/api/atlas/", "");
  assert.equal((await rufen(pfad, { wer: null })).status, 404);
  assert.equal((await rufen(pfad, { wer: "b" })).status, 404);
  const eigen = await rufen(pfad);
  assert.equal(eigen.art, "image/jpeg");
  assert.ok(!eigen.bytes.includes("GEHEIMER-ORT"));
  await oeffentlich("a");
  assert.equal((await rufen(pfad, { wer: null })).status, 200);
});

test("reports hide a photo; the admin decides", async (t) => {
  const { rufen, oeffentlich, hochladen, meldungen } = await starten(t);
  await oeffentlich("a");
  const pfad = (await hochladen("a")).daten.profil.foto.replace("/api/atlas/", "");
  const melden = (wer) => rufen("melden", { methode: "POST", wer, koerper: { name: "Alice", grund: "foto" } });
  assert.equal((await melden(null)).status, 401);
  assert.equal((await melden("a")).status, 404, "not oneself");
  await melden("b");
  await melden("b");
  assert.equal(meldungen.length, 1, "one report per person");
  assert.equal((await rufen(pfad, { wer: null })).status, 200);
  for (const wer of ["c", "d"].slice(0, MELDUNGEN_VERSTECKEN - 1)) await melden(wer);
  assert.equal((await rufen(pfad, { wer: null })).status, 404);
  assert.equal((await rufen("u/Alice", { wer: null })).daten.profil.foto, null);
  assert.equal((await rufen("ich")).daten.profil.fotoVersteckt, true);

  assert.equal((await rufen("admin/meldungen", { wer: null })).status, 401);
  const liste = (await rufen("admin/meldungen", { wer: null, auth: PASSWORT })).daten.profile;
  assert.equal(liste[0].name, "Alice");
  assert.ok(liste[0].foto.startsWith("data:image/jpeg;base64,"));
  const tun = (aktion) => rufen("admin/profil/konto-a", { methode: "PUT", wer: null, auth: PASSWORT, koerper: { aktion } });
  await tun("freigeben");
  assert.equal((await rufen(pfad, { wer: null })).status, 200);
  await tun("foto-verbieten");
  assert.equal((await rufen(pfad, { wer: null })).status, 404);
  assert.equal((await hochladen("a")).status, 403);
  // deleting the profile must not lift the ban
  await rufen("ich", { methode: "DELETE" });
  assert.equal((await hochladen("a")).status, 403);
});

test("blocked accounts vanish and cannot write; deleting the account removes everything", async (t) => {
  const { rufen, oeffentlich, hochladen, ordner, dienst } = await starten(t);
  await oeffentlich("a", { bio: "Hi" });
  await hochladen("a");
  await oeffentlich("b");
  await rufen("melden", { methode: "POST", wer: "a", koerper: { name: "Bob_2", grund: "text" } });
  assert.equal(dienst.kontoDaten("konto-a").profil.bio, "Hi");
  assert.ok(dienst.kontoDaten("konto-a").profil.foto.jpegBase64);
  assert.equal(dienst.kontoDaten("konto-a").meineMeldungen.length, 1);

  gesperrt.add("konto-a");
  assert.equal((await rufen("u/Alice", { wer: null })).status, 404);
  assert.deepEqual((await rufen("suche?q=ali", { wer: null })).daten.treffer, []);
  assert.equal((await rufen("ich", { methode: "PUT", koerper: { bio: "x" } })).status, 403);
  gesperrt.clear();

  dienst.kontoLoeschen("konto-a");
  assert.equal(dienst.kontoDaten("konto-a").profil, null);
  assert.equal(dienst.kontoDaten("konto-a").meineMeldungen.length, 0, "reports by the account are removed");
  assert.equal(readdirSync(join(ordner, "atlas-fotos")).length, 0);
});
