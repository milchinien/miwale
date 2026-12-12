// Cookie-Hinweis der Spieleseite (docs/analyse-plan.md), aufgebaut wie bei
// grossen Seiten: unten eine kleine Karte mit "Ablehnen", "Alle akzeptieren" und
// "Einstellungen"; die Einstellungen oeffnen ein Fenster, das in Stichpunkten
// erklaert, wofuer immer und wofuer nur mit Zustimmung Daten genutzt werden,
// mit Schalter je Bereich. Ablehnen und Akzeptieren sehen gleich aus.
//
// Die Wahl liegt in localStorage "miwale-einwilligung" ({ v, statistik, zeit }).
// Mit Zustimmung bekommt der Browser eine Zufallskennung ("miwale-besucher"),
// die shop/analyse.js mitschickt; so erkennt die Statistik eine Person auch an
// anderen Tagen wieder. Ablehnen und jeder Widerruf loeschen die Kennung sofort.
// Ohne Einwilligung zaehlt shop/analyse.js weiter anonym (ohne Kennung im Browser).
//
// Ein Knopf mit [data-einwilligung-oeffnen] (Fusszeile, Datenschutz) oeffnet die
// Einstellungen. Wer die Texte hier aendert, passt shop/datenschutz.js an.
(() => {
  "use strict";
  const WAHL = "miwale-einwilligung";
  const KENNUNG = "miwale-besucher";
  const VERSION = 1;

  // Kleine Strich-Symbole (24er Raster) fuer die Stichpunkte im Fenster.
  const SYMBOL = {
    schloss: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    sprache: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
    speicher: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    balken: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    wieder: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
    uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    schild: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    zu: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const symbol = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + SYMBOL[n] + "</svg>";

  const TEXTE = {
    en: {
      titel: "We use cookies",
      kurz: "miwale uses cookies and similar storage so that sign-in, language and save games work. With your permission we also count whether you come back, to improve the games. No ads.",
      kurzVerwalten: "Manage",
      kurzRest: " your choice any time. More in our ",
      datenschutz: "privacy policy",
      ablehnen: "Reject all",
      annehmen: "Accept all",
      einstellungen: "Settings",
      fensterTitel: "Your privacy on miwale",
      immer: "We always use cookies and data to",
      immerListe: [
        ["schloss", "Keep you signed in and protect the site against spam and abuse"],
        ["sprache", "Remember your language and settings"],
        ["speicher", "Store your save games, drafts and thumbs up/down"],
        ["balken", "Count anonymously which pages and games are used, without a cookie and without storing your IP address"]
      ],
      mitJa: "If you choose “Accept all”, we also",
      jaListe: [
        ["wieder", "Recognise your browser on other days with a random ID, so we can see whether people come back"],
        ["uhr", "Measure how long games are played over several visits, to improve them"]
      ],
      mitNein: "If you choose “Reject all”, nothing is stored in your browser for these extra purposes.",
      nie: "Whatever you choose: no ads, no tracking across other sites, nothing is sold or passed on.",
      bereiche: "Choose for yourself",
      bereichListe: [
        ["notwendig", "Necessary", "Sign-in cookie (30 days after your last visit), language, device ID for thumbs up/down, drafts, save games and this choice. The site doesn't work without them.", "Always on"],
        ["anonym", "Anonymous counting", "Pages, active time, games, the website you came from, device type, browser language and searches. Nothing stored in your browser, kept for one year. If your browser sends Global Privacy Control, nothing is counted at all.", "Always on"],
        ["statistik", "Statistics", "A random ID (“miwale-besucher”) in your browser until you withdraw. Usage data linked to it is kept for one year.", ""]
      ],
      jung: "Under 16? Please ask your parents before you accept.",
      speichern: "Save choice",
      schliessen: "Close",
      region: "Cookie notice"
    },
    de: {
      titel: "Wir verwenden Cookies",
      kurz: "miwale nutzt Cookies und ähnlichen Speicher, damit Anmeldung, Sprache und Spielstände funktionieren. Mit deiner Erlaubnis zählen wir außerdem, ob du wiederkommst, um die Spiele zu verbessern. Keine Werbung.",
      kurzVerwalten: "Ändere",
      kurzRest: " deine Wahl jederzeit. Mehr in der ",
      datenschutz: "Datenschutzerklärung",
      ablehnen: "Alle ablehnen",
      annehmen: "Alle akzeptieren",
      einstellungen: "Einstellungen",
      fensterTitel: "Deine Privatsphäre auf miwale",
      immer: "Wir verwenden immer Cookies und Daten, um",
      immerListe: [
        ["schloss", "dich angemeldet zu halten und die Seite vor Spam und Missbrauch zu schützen"],
        ["sprache", "deine Sprache und Einstellungen zu merken"],
        ["speicher", "deine Spielstände, Entwürfe und Daumen hoch/runter zu speichern"],
        ["balken", "anonym zu zählen, welche Seiten und Spiele genutzt werden, ohne Cookie und ohne deine IP-Adresse zu speichern"]
      ],
      mitJa: "Wenn du „Alle akzeptieren“ wählst, wollen wir außerdem",
      jaListe: [
        ["wieder", "deinen Browser mit einer zufälligen Kennung an anderen Tagen wiedererkennen, um zu sehen, ob Leute wiederkommen"],
        ["uhr", "messen, wie lange Spiele über mehrere Besuche gespielt werden, um sie zu verbessern"]
      ],
      mitNein: "Wenn du „Alle ablehnen“ wählst, wird für diese zusätzlichen Zwecke nichts in deinem Browser gespeichert.",
      nie: "Egal, was du wählst: keine Werbung, kein Verfolgen über andere Seiten, nichts wird verkauft oder weitergegeben.",
      bereiche: "Selbst auswählen",
      bereichListe: [
        ["notwendig", "Notwendig", "Anmelde-Cookie (30 Tage nach deinem letzten Besuch), Sprache, Gerätekennung für Daumen hoch/runter, Entwürfe, Spielstände und diese Wahl. Ohne sie funktioniert die Seite nicht.", "Immer an"],
        ["anonym", "Anonyme Zählung", "Seiten, aktive Zeit, Spiele, die Website, von der du kamst, Gerätetyp, Browsersprache und Suchen. Nichts in deinem Browser, ein Jahr aufbewahrt. Sendet dein Browser Global Privacy Control, wird gar nichts gezählt.", "Immer an"],
        ["statistik", "Statistik", "Eine zufällige Kennung („miwale-besucher“) in deinem Browser, bis du widerrufst. Die damit verknüpften Nutzungsdaten werden ein Jahr aufbewahrt.", ""]
      ],
      jung: "Unter 16? Dann frag bitte deine Eltern, bevor du zustimmst.",
      speichern: "Auswahl speichern",
      schliessen: "Schließen",
      region: "Cookie-Hinweis"
    }
  };
  const texte = () => TEXTE[document.documentElement.lang === "de" ? "de" : "en"];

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
  let karte = null;   // kleine Karte unten
  let fenster = null; // <dialog> mit den Einstellungen
  let zuletztFokus = null;

  function waehlen(statistik) {
    speichern(statistik);
    if (karte) karte.hidden = true;
    if (fenster && fenster.open) fenster.close();
    document.documentElement.classList.remove("sp-mit-einwilligung");
    if (zuletztFokus && document.contains(zuletztFokus)) zuletztFokus.focus();
    zuletztFokus = null;
  }
  // Klicks in Karte und Fenster: Wahl treffen, Einstellungen oeffnen, schliessen.
  function klick(e) {
    const k = e.target.closest("[data-wahl], [data-einstellungen], [data-zu], a");
    if (!k) return;
    if (k.dataset.wahl === "ja") return waehlen(true);
    if (k.dataset.wahl === "nein") return waehlen(false);
    if (k.dataset.wahl === "auswahl") return waehlen(!!fenster.querySelector('input[name="statistik"]:checked'));
    if (k.hasAttribute("data-einstellungen")) { e.preventDefault(); return einstellungen(); }
    if (k.hasAttribute("data-zu")) return fenster.close();
    // Link zur Datenschutzerklaerung: Fenster zu, damit man sie lesen kann; die
    // Karte bleibt, solange noch nichts gewaehlt ist.
    if (k.tagName === "A" && fenster && fenster.open) fenster.close();
  }

  function karteZeigen() {
    const t = texte();
    if (!karte) {
      karte = document.createElement("aside");
      karte.className = "sp-einwilligung";
      karte.addEventListener("click", klick);
      document.body.append(karte);
    }
    karte.setAttribute("aria-label", t.region);
    karte.innerHTML =
      '<div class="sp-einwilligung__text">' +
        '<h2 class="sp-einwilligung__titel">' + esc(t.titel) + "</h2>" +
        "<p>" + esc(t.kurz) + ' <button type="button" class="sp-einwilligung__link" data-einstellungen>' + esc(t.kurzVerwalten) + "</button>" +
        esc(t.kurzRest) + '<a href="/privacy" data-link>' + esc(t.datenschutz) + "</a>.</p>" +
      "</div>" +
      '<div class="sp-einwilligung__knoepfe">' +
        '<button type="button" class="sp-ew-knopf sp-ew-knopf--leise" data-einstellungen>' + esc(t.einstellungen) + "</button>" +
        '<button type="button" class="sp-ew-knopf" data-wahl="nein">' + esc(t.ablehnen) + "</button>" +
        '<button type="button" class="sp-ew-knopf" data-wahl="ja">' + esc(t.annehmen) + "</button>" +
      "</div>";
    karte.hidden = false;
    document.documentElement.classList.add("sp-mit-einwilligung");
  }

  function fensterInhalt() {
    const t = texte();
    const w = lesen();
    const liste = (eintraege) => '<ul class="sp-ew-liste">' + eintraege.map(([s, x]) => "<li>" + symbol(s) + "<span>" + esc(x) + "</span></li>").join("") + "</ul>";
    fenster.setAttribute("aria-label", t.fensterTitel);
    fenster.innerHTML =
      '<div class="sp-ew-fenster__kopf"><span class="sp-ew-fenster__marke">miwale</span>' +
        '<button type="button" class="sp-ew-fenster__zu" data-zu aria-label="' + esc(t.schliessen) + '">' + symbol("zu") + "</button></div>" +
      '<div class="sp-ew-fenster__rumpf">' +
        "<h2>" + esc(t.fensterTitel) + "</h2>" +
        "<p>" + esc(t.immer) + "</p>" + liste(t.immerListe) +
        "<p>" + esc(t.mitJa) + "</p>" + liste(t.jaListe) +
        "<p>" + esc(t.mitNein) + "</p>" +
        '<p class="sp-ew-nie">' + symbol("schild") + "<span>" + esc(t.nie) + "</span></p>" +
        '<h3>' + esc(t.bereiche) + "</h3>" +
        '<div class="sp-ew-bereiche">' + t.bereichListe.map(([name, titel, text, immer]) =>
          '<div class="sp-ew-bereich"><div class="sp-ew-bereich__kopf"><span class="sp-ew-bereich__titel" id="sp-ew-' + name + '">' + esc(titel) + "</span>" +
          (immer
            ? '<span class="sp-ew-bereich__immer">' + esc(immer) + "</span>"
            : '<label class="sp-ew-schalter"><input type="checkbox" role="switch" name="' + name + '"' + (w && w.statistik ? " checked" : "") + ' aria-labelledby="sp-ew-' + name + '"><span></span></label>') +
          "</div><p>" + esc(text) + "</p></div>").join("") + "</div>" +
        '<p class="sp-ew-leise">' + esc(t.jung) + "</p>" +
      "</div>" +
      '<div class="sp-ew-fenster__fuss">' +
        '<a href="/privacy" data-link>' + esc(t.datenschutz) + "</a>" +
        '<div class="sp-ew-fenster__knoepfe">' +
          '<button type="button" class="sp-ew-knopf" data-wahl="nein">' + esc(t.ablehnen) + "</button>" +
          '<button type="button" class="sp-ew-knopf" data-wahl="ja">' + esc(t.annehmen) + "</button>" +
          '<button type="button" class="sp-ew-knopf sp-ew-knopf--leise" data-wahl="auswahl">' + esc(t.speichern) + "</button>" +
        "</div>" +
      "</div>";
  }

  function einstellungen() {
    if (!fenster) {
      fenster = document.createElement("dialog");
      fenster.className = "sp-ew-fenster";
      fenster.addEventListener("click", (e) => { if (e.target === fenster) fenster.close(); else klick(e); });
      // Zu ohne Wahl: die kleine Karte kommt zurueck, solange noch nichts gewaehlt ist.
      fenster.addEventListener("close", () => {
        if (!lesen()) karteZeigen();
        else if (zuletztFokus && document.contains(zuletztFokus)) { zuletztFokus.focus(); zuletztFokus = null; }
      });
      document.body.append(fenster);
    }
    fensterInhalt();
    if (karte) karte.hidden = true;
    if (!fenster.open) fenster.showModal();
    fenster.querySelector("[data-zu]").blur();
    fenster.querySelector(".sp-ew-fenster__rumpf").scrollTop = 0;
  }

  // Fusszeile und Datenschutzseite: Einstellungen oeffnen.
  document.addEventListener("click", (e) => {
    const k = e.target.closest && e.target.closest("[data-einwilligung-oeffnen]");
    if (!k) return;
    e.preventDefault();
    zuletztFokus = k;
    einstellungen();
  });
  // Sprache gewechselt: Texte neu.
  new MutationObserver(() => {
    if (fenster && fenster.open) fensterInhalt();
    else if (karte && !karte.hidden) karteZeigen();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  window.MIWALE_EINWILLIGUNG = { lesen, besucherId, zeigen: einstellungen };

  // Erster Besuch: Karte zeigen. In Vorschau-iframes und automatisierten Browsern nicht.
  let imRahmen = false;
  try { imRahmen = window.top !== window; } catch (e) { imRahmen = true; }
  if (!lesen() && !imRahmen && !navigator.webdriver) karteZeigen();
})();
