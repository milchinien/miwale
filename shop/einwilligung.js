// Cookie-Banner der Spieleseite: Leiste unten, blockiert nichts (docs/analyse-plan.md).
//
// Die Wahl liegt in localStorage "miwale-einwilligung" ({ v, statistik, zeit }).
// Mit "Statistik erlauben" bekommt der Browser eine Zufallskennung
// ("miwale-besucher"), die shop/analyse.js mitschickt; so erkennt die Statistik
// eine Person auch an anderen Tagen wieder. "Nur notwendige" und jeder Widerruf
// loeschen die Kennung sofort. Ohne Einwilligung zaehlt shop/analyse.js weiter
// anonym (ohne Kennung im Browser).
//
// Ein Knopf mit [data-einwilligung-oeffnen] (Fusszeile, Datenschutz) oeffnet die
// Leiste wieder. Wer die Texte hier aendert, passt shop/datenschutz.js an.
(() => {
  "use strict";
  const WAHL = "miwale-einwilligung";
  const KENNUNG = "miwale-besucher";
  const VERSION = 1;

  const TEXTE = {
    en: {
      titel: "Cookies & statistics",
      text: "miwale needs a few things in your browser to work, for example your sign-in, your language and the save games. We also count anonymously which pages and games are used, without a cookie and without recognising you on another day.",
      statistik: "If you allow statistics, your browser keeps a random ID. Then we can see whether people come back and how long games are played over several visits. No ads, nothing is passed on. You can change this any time under \"Cookie settings\" at the bottom of the page.",
      jung: "Under 16? Please ask your parents before you allow statistics.",
      mehr: "What exactly is stored?",
      details: [
        ["Necessary (always)", "Sign-in cookie (30 days after your last visit), your language, a device ID for thumbs up/down, drafts, save games and this choice. Without them the site doesn't work."],
        ["Anonymous counting (always)", "Pages, active time, games, the website you came from, device type, browser language and searches. No cookie, nothing stored in your browser, no IP address stored, kept for one year. Not counted at all if your browser sends Global Privacy Control."],
        ["Statistics (only if you allow it)", "A random ID (\"miwale-besucher\") in your browser until you withdraw. Usage data linked to it is kept for one year."]
      ],
      datenschutz: "Privacy policy",
      ablehnen: "Only necessary",
      erlauben: "Allow statistics",
      region: "Cookie settings"
    },
    de: {
      titel: "Cookies & Statistik",
      text: "miwale braucht ein paar Dinge in deinem Browser, damit alles funktioniert, zum Beispiel deine Anmeldung, deine Sprache und die Spielstände. Außerdem zählen wir anonym, welche Seiten und Spiele genutzt werden, ohne Cookie und ohne dich an einem anderen Tag wiederzuerkennen.",
      statistik: "Wenn du Statistik erlaubst, merkt sich dein Browser eine zufällige Kennung. Dann sehen wir, ob Leute wiederkommen und wie lange Spiele über mehrere Besuche gespielt werden. Keine Werbung, nichts wird weitergegeben. Du kannst das jederzeit unten auf der Seite unter „Cookie-Einstellungen“ ändern.",
      jung: "Unter 16? Dann frag bitte deine Eltern, bevor du Statistik erlaubst.",
      mehr: "Was genau wird gespeichert?",
      details: [
        ["Notwendig (immer)", "Anmelde-Cookie (30 Tage nach deinem letzten Besuch), deine Sprache, eine Gerätekennung für Daumen hoch/runter, Entwürfe, Spielstände und diese Wahl. Ohne sie funktioniert die Seite nicht."],
        ["Anonyme Zählung (immer)", "Seiten, aktive Zeit, Spiele, die Website, von der du kamst, Gerätetyp, Browsersprache und Suchen. Kein Cookie, nichts in deinem Browser, keine IP-Adresse gespeichert, ein Jahr aufbewahrt. Sendet dein Browser Global Privacy Control, wird gar nichts gezählt."],
        ["Statistik (nur wenn du sie erlaubst)", "Eine zufällige Kennung („miwale-besucher“) in deinem Browser, bis du widerrufst. Die damit verknüpften Nutzungsdaten werden ein Jahr aufbewahrt."]
      ],
      datenschutz: "Datenschutzerklärung",
      ablehnen: "Nur notwendige",
      erlauben: "Statistik erlauben",
      region: "Cookie-Einstellungen"
    }
  };

  function lesen() {
    try {
      const w = JSON.parse(localStorage.getItem(WAHL) || "null");
      return w && w.v === VERSION && typeof w.statistik === "boolean" ? w : null;
    } catch (e) { return null; }
  }
  function zufall(n) {
    const z = new Uint8Array(n);
    crypto.getRandomValues(z);
    return Array.from(z, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  }
  function speichern(statistik) {
    try {
      localStorage.setItem(WAHL, JSON.stringify({ v: VERSION, statistik, zeit: new Date().toISOString().slice(0, 10) }));
      if (statistik) { if (!/^[a-z0-9]{24}$/.test(localStorage.getItem(KENNUNG) || "")) localStorage.setItem(KENNUNG, zufall(24)); }
      else localStorage.removeItem(KENNUNG);
    } catch (e) { /* ohne localStorage gilt: nur notwendige */ }
    window.dispatchEvent(new CustomEvent("miwale:einwilligung", { detail: { statistik } }));
  }
  // Fuer shop/analyse.js: die Kennung nur, solange die Einwilligung gilt.
  function besucherId() {
    const w = lesen();
    if (!w || !w.statistik) return "";
    try { return localStorage.getItem(KENNUNG) || ""; } catch (e) { return ""; }
  }

  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let leiste = null;
  let zuletztFokus = null;

  function zeigen() {
    const t = TEXTE[document.documentElement.lang === "de" ? "de" : "en"];
    if (!leiste) {
      leiste = document.createElement("aside");
      leiste.className = "sp-einwilligung";
      leiste.addEventListener("click", (e) => {
        const k = e.target.closest("[data-wahl]");
        if (!k) return;
        speichern(k.dataset.wahl === "ja");
        schliessen();
      });
      document.body.append(leiste);
    }
    const w = lesen();
    leiste.setAttribute("aria-label", t.region);
    leiste.innerHTML =
      '<div class="sp-einwilligung__innen">' +
        '<div class="sp-einwilligung__text">' +
          '<h2 class="sp-einwilligung__titel">' + esc(t.titel) + "</h2>" +
          "<p>" + esc(t.text) + "</p>" +
          "<p>" + esc(t.statistik) + "</p>" +
          '<p class="sp-einwilligung__leise">' + esc(t.jung) + "</p>" +
          '<details class="sp-einwilligung__mehr"><summary>' + esc(t.mehr) + "</summary><dl>" +
            t.details.map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") +
          '</dl><p><a href="/privacy" data-link>' + esc(t.datenschutz) + "</a></p></details>" +
        "</div>" +
        '<div class="sp-einwilligung__knoepfe">' +
          '<button type="button" class="sp-knopf sp-knopf--glas" data-wahl="nein" aria-pressed="' + String(!!w && !w.statistik) + '">' + esc(t.ablehnen) + "</button>" +
          '<button type="button" class="sp-knopf sp-knopf--glas" data-wahl="ja" aria-pressed="' + String(!!w && w.statistik) + '">' + esc(t.erlauben) + "</button>" +
        "</div>" +
      "</div>";
    leiste.hidden = false;
    document.documentElement.classList.add("sp-mit-einwilligung");
  }
  function schliessen() {
    if (leiste) leiste.hidden = true;
    document.documentElement.classList.remove("sp-mit-einwilligung");
    if (zuletztFokus && document.contains(zuletztFokus)) zuletztFokus.focus();
    zuletztFokus = null;
  }

  // Fusszeile und Datenschutzseite: Leiste wieder oeffnen.
  document.addEventListener("click", (e) => {
    const k = e.target.closest && e.target.closest("[data-einwilligung-oeffnen]");
    if (!k) return;
    e.preventDefault();
    zuletztFokus = k;
    zeigen();
    leiste.querySelector("[data-wahl]").focus();
  });
  // Sprache gewechselt: Texte neu.
  new MutationObserver(() => { if (leiste && !leiste.hidden) zeigen(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  window.MIWALE_EINWILLIGUNG = { lesen, besucherId, zeigen };

  // Erster Besuch: Leiste zeigen. In Vorschau-iframes und automatisierten Browsern nicht.
  let imRahmen = false;
  try { imRahmen = window.top !== window; } catch (e) { imRahmen = true; }
  if (!lesen() && !imRahmen && !navigator.webdriver) zeigen();
})();
