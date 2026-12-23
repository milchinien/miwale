// Anonyme Analyse der Spieleseite (server/analyse.mjs, docs/analyse-plan.md).
//
// Speichert selbst nichts im Browser: kein Cookie, keine Kennung in localStorage.
// Die Sitzung ist eine Zufallskennung, die nur in diesem Tab lebt; nach 30 Minuten
// ohne Aktivitaet beginnt eine neue. Nur wer im Banner (shop/einwilligung.js)
// Statistik erlaubt, schickt zusaetzlich dessen feste Kennung mit. Gemessen wird:
//   - Seitenaufrufe mit aktiver Zeit (Tab sichtbar, in den letzten 2 Minuten
//     bewegt oder ein Spiel offen) und Scrolltiefe; ein Tab im Hintergrund
//     zaehlt nicht als aktive Zeit, meldet sich fuer „Gerade live“ aber jede Minute,
//   - Spielzeit je Spiel (Spielfenster offen, Tab sichtbar), wie im Profil,
//   - Suchbegriffe samt Trefferzahl.
// Alle 20 Sekunden und beim Verlassen geht der Stand gesammelt an den Server.
//
// Aus: Global Privacy Control, automatisierte Browser und wer in der Verwaltung
// war (localStorage "miwale-analyse-aus" = "1", gesetzt von public/admin/verwaltung.js;
// "0" heisst: dieses Geraet zaehlt trotzdem mit, umschaltbar im Reiter Analyse).
(() => {
  "use strict";
  try {
    if (navigator.webdriver || navigator.globalPrivacyControl) return;
    if (localStorage.getItem("miwale-analyse-aus") === "1") return;
  } catch (e) { /* ohne localStorage einfach zaehlen */ }
  if (!window.fetch || location.protocol === "file:") return;
  // Nur im Hauptfenster: in einem iframe (Spielfenster, Vorschau) wuerde doppelt gezaehlt.
  try { if (window.top !== window) return; } catch (e) { return; }

  const API = "/api/analyse/ereignisse";
  const SENDEN_MS = 20000;
  const RUHE_MS = 2 * 60 * 1000;
  const SITZUNG_ENDE_MS = 30 * 60 * 1000;

  const zufall = (n) => {
    const z = new Uint8Array(n);
    crypto.getRandomValues(z);
    return Array.from(z, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  };

  let sitzung = zufall(20);
  let nr = 0;
  // Spiel in eigenem Fenster oder Tab (shop/shop.js): derselbe Besuch, keine neue Sitzung.
  window.MIWALE_SITZUNG = () => ({ sitzung, nr });
  try {
    const von = window.opener && window.opener.MIWALE_SITZUNG && window.opener.MIWALE_SITZUNG();
    if (von) { sitzung = von.sitzung; nr = von.nr; }
  } catch (e) { /* fremde Seite: eigene Sitzung */ }
  let zuletztAktiv = Date.now();
  let zuletztEreignis = Date.now();
  let aufruf = null; // { id, nr, pfad, q, utm, akt, scr, erster }
  let spiel = null;  // { id, spiel, akt, vb }
  let fertig = [];   // abgeschlossene Ereignisse, die noch raus muessen
  let geaendert = false;

  function geraet() {
    const grob = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (!grob) return "desktop";
    return Math.min(screen.width, screen.height) >= 600 ? "tablet" : "mobil";
  }
  const sprache = String(navigator.language || "").slice(0, 2).toLowerCase();

  function herkunft() {
    try {
      if (!document.referrer) return "";
      const h = new URL(document.referrer).hostname;
      return h === location.hostname ? "" : h;
    } catch (e) { return ""; }
  }
  function kampagne() {
    try {
      const q = new URLSearchParams(location.search);
      return (q.get("utm_source") || q.get("ref") || "").slice(0, 60);
    } catch (e) { return ""; }
  }

  const alsEreignis = (a) => ({ t: "a", id: a.id, nr: a.nr, pfad: a.pfad, q: a.q, utm: a.utm, g: geraet(), l: sprache, akt: a.akt, scr: a.scr });
  const alsSpiel = (s) => ({ t: "s", id: s.id, spiel: s.spiel, akt: s.akt, vb: s.vb });

  // ---- Seitenwechsel (die Seite ist eine Ein-Seiten-App) ----
  function seiteNeu() {
    if (aufruf) fertig.push(alsEreignis(aufruf));
    // Lange Pause: neue Sitzung.
    if (Date.now() - zuletztEreignis > SITZUNG_ENDE_MS) { sitzung = zufall(20); nr = 0; }
    nr++;
    aufruf = { id: zufall(12), nr, pfad: location.pathname, q: nr === 1 ? herkunft() : "", utm: nr === 1 ? kampagne() : "", akt: 0, scr: 0 };
    zuletztEreignis = Date.now();
    scrollMessen();
    geaendert = true;
  }
  let pfadVorher = "";
  function pfadPruefen() {
    if (location.pathname === pfadVorher) return;
    pfadVorher = location.pathname;
    seiteNeu();
  }
  for (const art of ["pushState", "replaceState"]) {
    const original = history[art];
    history[art] = function () { const r = original.apply(this, arguments); setTimeout(pfadPruefen, 0); return r; };
  }
  window.addEventListener("popstate", () => setTimeout(pfadPruefen, 0));

  // ---- Aktivitaet und Scrolltiefe ----
  function scrollMessen() {
    if (!aufruf) return;
    const doc = document.documentElement;
    const hoehe = Math.max(doc.scrollHeight, 1);
    const pct = Math.min(100, Math.round(((window.scrollY + window.innerHeight) / hoehe) * 100));
    if (pct > aufruf.scr) aufruf.scr = pct;
  }
  const aktiv = () => { zuletztAktiv = Date.now(); };
  for (const art of ["pointerdown", "keydown", "touchstart", "wheel"]) window.addEventListener(art, aktiv, { passive: true });
  let bewegt = 0;
  window.addEventListener("pointermove", () => { const t = Date.now(); if (t - bewegt > 1000) { bewegt = t; aktiv(); } }, { passive: true });
  window.addEventListener("scroll", () => { aktiv(); scrollMessen(); }, { passive: true });

  // ---- Spielfenster ----
  function spielPruefen() {
    const m = location.pathname.match(/^\/games\/([a-z0-9-]+)\/spielen\/?$/);
    const offen = m && document.querySelector("[data-spielfenster] iframe");
    const id = offen ? m[1] : null;
    if (spiel && spiel.spiel !== id) { fertig.push(alsSpiel(spiel)); spiel = null; geaendert = true; }
    if (id && !spiel) { spiel = { id: zufall(12), spiel: id, akt: 0, vb: false }; geaendert = true; }
  }

  // ---- Jede Sekunde zaehlen ----
  setInterval(() => {
    pfadPruefen();
    spielPruefen();
    if (document.visibilityState !== "visible") return;
    if (spiel) {
      spiel.akt++;
      if (document.fullscreenElement) spiel.vb = true;
      aktiv();
    }
    if (aufruf && Date.now() - zuletztAktiv < RUHE_MS) {
      aufruf.akt++;
      zuletztEreignis = Date.now();
      geaendert = true;
    }
  }, 1000);

  // ---- Suche ----
  const gesucht = new Set();
  let sucheTimer = 0;
  document.addEventListener("input", (e) => {
    const feld = e.target;
    if (!feld || !feld.matches || !feld.matches("[data-suche-feld]")) return;
    clearTimeout(sucheTimer);
    sucheTimer = setTimeout(() => {
      const begriff = String(feld.value || "").trim().toLowerCase().slice(0, 60);
      if (begriff.length < 2 || gesucht.has(begriff)) return;
      gesucht.add(begriff);
      const liste = feld.parentElement && feld.parentElement.querySelector("[data-suche-liste]");
      const treffer = liste ? liste.querySelectorAll(".sp-suche__treffer").length : 0;
      fertig.push({ t: "f", b: begriff, n: treffer });
      geaendert = true;
    }, 1500);
  });

  // Mit Einwilligung (shop/einwilligung.js) eine feste Zufallskennung, sonst nichts.
  function besucherId() {
    try { return (window.MIWALE_EINWILLIGUNG && window.MIWALE_EINWILLIGUNG.besucherId()) || ""; } catch (e) { return ""; }
  }

  // ---- Senden ----
  let gesendet = 0;
  let verstecktSeit = 0;
  function senden(zumSchluss, lebenszeichen) {
    if (!geaendert && !fertig.length && !lebenszeichen) return;
    gesendet = Date.now();
    const e = fertig.splice(0, 50);
    if (aufruf) e.push(alsEreignis(aufruf));
    if (spiel) e.push(alsSpiel(spiel));
    if (!e.length) return;
    geaendert = false;
    try {
      fetch(API, {
        method: "POST",
        credentials: "omit",
        keepalive: !!zumSchluss,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.assign({ s: sitzung, e }, besucherId() ? { v: besucherId() } : {}))
      }).catch(() => {});
    } catch (err) { /* egal */ }
  }
  // Im Hintergrund zaehlt keine aktive Zeit, aber ein Lebenszeichen pro Minute
  // haelt den offenen Tab in „Gerade live“ (hoechstens 30 Minuten lang).
  setInterval(() => {
    if (document.visibilityState === "visible") senden(false);
    else if (Date.now() - gesendet >= 60000 && Date.now() - verstecktSeit < SITZUNG_ENDE_MS) senden(false, true);
  }, SENDEN_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { verstecktSeit = Date.now(); senden(true); }
  });
  window.addEventListener("pagehide", () => senden(true));

  pfadPruefen();
  // Erster Stand nach ein paar Sekunden: so zaehlen auch kurze Besuche.
  setTimeout(() => senden(false), 5000);
})();
