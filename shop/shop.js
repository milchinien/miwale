// Spieleseite von miwale.com — Startseite mit Highlights, Reihe und Liste,
// dazu eine Seite je Spiel unter /games/<id>. Kein Framework: die Seite ist
// klein genug, und so laedt sie auf dem Handy aus einem Short heraus sofort.
(() => {
  "use strict";

  // Feste Spiele (shop/spiele.js) und die veroeffentlichten Community-Spiele aus
  // dem Studio (api/studio/katalog.js). Fehlt die Datei, bleiben es die festen.
  // Die Verwaltung kann Spiele verstecken (nicht in Listen, der Link geht weiter)
  // und hervorheben (vorn in Highlights und "Beliebt").
  const FESTE = window.MIWALE_SPIELE || [];
  const SEITE = window.MIWALE_SEITE && typeof window.MIWALE_SEITE === "object" ? window.MIWALE_SEITE : {};
  const SICHT = SEITE.spiele && typeof SEITE.spiele === "object" ? SEITE.spiele : {};
  const VERSTECKT = new Set(Array.isArray(SICHT.versteckt) ? SICHT.versteckt : []);
  const HERVOR = Array.isArray(SICHT.hervorgehoben) ? SICHT.hervorgehoben : [];
  const COMMUNITY = (Array.isArray(window.MIWALE_COMMUNITY) ? window.MIWALE_COMMUNITY : [])
    .filter((s) => s && typeof s.id === "string" && s.name && !FESTE.some((f) => f.id === s.id))
    .map((s) => ({ ...s, bild: s.bild || s.kapsel, hochformat: s.kapselHoch || s.kapsel || s.bild }));
  const PER_ID = new Map(FESTE.concat(COMMUNITY).map((s) => [s.id, s]));
  // Was wo steht, legt shop/startseite.js fest (Startseiten-Editor, nur lokal):
  // Reihenfolge, ausgeblendete, Highlights, Trends und "Neu". Fehlt die Datei,
  // bleibt die Reihenfolge des Katalogs und alle laufen im Banner.
  const START = typeof window.MIWALE_STARTSEITE_ORDNEN === "function"
    ? window.MIWALE_STARTSEITE_ORDNEN(FESTE.concat(COMMUNITY).filter((s) => !VERSTECKT.has(s.id)), window.MIWALE_STARTSEITE)
    : null;
  const SPIELE = (() => {
    const sichtbar = START ? START.alle : FESTE.concat(COMMUNITY).filter((s) => !VERSTECKT.has(s.id));
    const vorn = HERVOR.map((id) => sichtbar.find((s) => s.id === id)).filter(Boolean);
    return vorn.concat(sichtbar.filter((s) => !vorn.includes(s)));
  })();
  // Das grosse Banner: von der Verwaltung hervorgehobene vorn, dann die Auswahl.
  // Ist nichts ausgewaehlt, laufen alle durch, damit oben nie ein Loch klafft.
  const HIGHLIGHTS = (() => {
    const vorn = HERVOR.map((id) => SPIELE.find((s) => s.id === id)).filter(Boolean);
    const auswahl = START && window.MIWALE_STARTSEITE ? START.highlights : SPIELE;
    const liste = vorn.concat(auswahl.filter((s) => !vorn.includes(s)));
    return liste.length ? liste : SPIELE;
  })();
  // Bibliothek und Benachrichtigungen lesen window.MIWALE_SPIELE: die sichtbaren
  // Community-Spiele hinten anhaengen. Die festen bleiben, wie sie sind.
  if (Array.isArray(window.MIWALE_SPIELE)) {
    for (const s of COMMUNITY) if (!VERSTECKT.has(s.id)) window.MIWALE_SPIELE.push(s);
  }
  const SPRACH_SCHLUESSEL = "miwale-sprache"; // derselbe wie im Portfolio
  const WENIG_BEWEGUNG = matchMedia("(prefers-reduced-motion: reduce)");
  const SEITENWEISE = matchMedia("(min-width: 901px)");
  // Datensparmodus des Browsers (Android, Chrome "Lite"): Trailer nicht von
  // selbst laden, das Vorschaubild bleibt stehen wie bei wenig Bewegung.
  const DATEN_SPAREN = Boolean(navigator.connection && navigator.connection.saveData);

  const TEXTE = {
    en: {
      titel: "miwale games — play free in your browser",
      spiele: "Games",
      portfolio: "Portfolio",
      home: "Home",
      bibliothek: "Library",
      perlen: "Pearl Shop",
      profil: "Profile",
      ideen: "Game Requests",
      ideenTitel: "Game Requests — miwale games",
      ideenNeuTitel: "Submit your idea — miwale games",
      ideenBeschreibung: "Vote for game ideas or pitch your own — I build one in a single day and put it on miwale.com.",
      kontoTitel: "Your account — miwale games",
      kontoBeschreibung: "Sign in with Discord or Google to write reviews and send game requests. Playing never needs an account.",
      profilBeschreibung: "Your miwale profile: playtime, achievements, pearls and a look that is yours. Everything free, nothing needed to play.",
      datenschutz: "Privacy",
      cookieEinstellungen: "Cookie settings",
      zurueckSeite: "Back",
      vorSeite: "Forward",
      neuLaden: "Reload",
      sprachgruppe: "Language",
      highlights: "Featured",
      reihe: "Popular & new",
      alle: "All games",
      beliebt: "Popular",
      neueste: "Newest",
      name: "A–Z",
      spielen: "Play",
      imBrowserSpielen: "Play in Browser",
      startarten: "Play opens the game in its own window, Play in Browser in a new tab. Both in fullscreen.",
      startKnopf: "Start in fullscreen",
      startKnopfOhne: "Start game",
      startHinweis: "Click or press any key",
      endeVollbild: "Leave fullscreen",
      endeFenster: "Close game",
      endeTab: "Close tab",
      endeHandy: "To leave: swipe from the edge or tap Back",
      favoritAn: "Add to favorites",
      inBibliothek: "View in library",
      spieleName: (n) => "Play " + n,
      imBrowser: "Runs right in your browser — no download, no sign-up.",
      neuerTab: "Opens in a new tab.",
      veroeffentlicht: "Released",
      status: "Status",
      entwickler: "Developer",
      plattform: "Plays on",
      pc: "PC",
      handy: "Phone",
      nurPc: "Best on a PC with mouse or keyboard.",
      ueber: "About this game",
      features: "Features",
      steuerung: "How to play",
      aehnlich: "More games from miwale",
      alleSpiele: "All games",
      trend: (n) => "Trending #" + n,
      neu: "New",
      zurueck: "Previous",
      weiter: "Next",
      seite: (i, n) => "Page " + i + " of " + n,
      bild: (i, n) => "Media " + i + " of " + n,
      trailer: "Trailer",
      suche: "Search games",
      sucheLeer: "No game found",
      schliessen: "Close",
      vollbild: "Fullscreen",
      vollbildAus: "Exit fullscreen",
      impressum: "Legal notice",
      impressumText: "Responsible for the content: Michel Waggoner. Contact: michi.waggoner@gmail.com",
      nichtGefunden: "This game doesn't exist (anymore).",
      studio: "Studio",
      studioTitel: "miwale Studio — publish your browser game",
      studioBeschreibung: "Upload your browser game, design its store page and submit it for review. Free, like everything on miwale.",
      spielEinreichen: "Submit a game",
      demnaechst: "Coming soon",
      erscheintAm: (d) => "Coming soon — releases on " + d,
      genre: "Genre",
      sprachen: "Languages",
      alter: "Age rating",
      ab: (a) => "Ages " + a + "+",
      selbstauskunft: "self-declared",
      webseite: "Website",
      inhalte: "Content & notes",
      kiInhalte: "AI-generated content",
      datenschutzSpiel: "Privacy",
      datenschutzLink: "Privacy policy",
      aehnlichAlle: "More games",
      hinweise: {
        "gewalt-comic": "Cartoon violence", "gewalt-fantasie": "Fantasy violence", "gewalt-realistisch": "Realistic violence",
        blut: "Blood", horror: "Horror", "sexuell-andeutungen": "Suggestive themes", "sexuell-nacktheit": "Nudity / sexual content",
        sprache: "Strong language", drogen: "Drugs, alcohol or tobacco", gluecksspiel: "Simulated gambling",
        mikrotransaktionen: "In-game purchases", ki: "AI-generated content", online: "Online multiplayer",
        chat: "Players can chat", daten: "Collects player data"
      },
      monate: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    },
    de: {
      titel: "miwale games — kostenlos im Browser spielen",
      spiele: "Spiele",
      portfolio: "Portfolio",
      home: "Home",
      bibliothek: "Bibliothek",
      perlen: "Perlen-Shop",
      profil: "Profil",
      ideen: "Game Requests",
      ideenTitel: "Game Requests — miwale games",
      ideenNeuTitel: "Eigene Idee einreichen — miwale games",
      ideenBeschreibung: "Stimm für Spielideen ab oder reich deine eigene ein – ich baue eine an einem Tag und stelle sie auf miwale.com.",
      kontoTitel: "Dein Konto — miwale games",
      kontoBeschreibung: "Mit Discord oder Google anmelden, um Bewertungen zu schreiben und Game Requests zu schicken. Spielen geht immer ohne Konto.",
      profilBeschreibung: "Dein miwale-Profil: Spielzeit, Erfolge, Perlen und ein Look, der zu dir passt. Alles kostenlos, zum Spielen brauchst du nichts davon.",
      datenschutz: "Datenschutz",
      cookieEinstellungen: "Cookie-Einstellungen",
      zurueckSeite: "Zurück",
      vorSeite: "Vor",
      neuLaden: "Neu laden",
      sprachgruppe: "Sprache",
      highlights: "Highlights",
      reihe: "Beliebt & neu",
      alle: "Alle Spiele",
      beliebt: "Beliebt",
      neueste: "Neueste",
      name: "A–Z",
      spielen: "Spielen",
      imBrowserSpielen: "Im Browser spielen",
      startarten: "„Spielen“ öffnet ein eigenes Fenster, „Im Browser spielen“ einen neuen Tab. Beides im Vollbild.",
      startKnopf: "Im Vollbild starten",
      startKnopfOhne: "Spiel starten",
      startHinweis: "Klicken oder eine Taste drücken",
      endeVollbild: "Vollbild verlassen",
      endeFenster: "Spiel schließen",
      endeTab: "Tab schließen",
      endeHandy: "Zum Verlassen: vom Rand wischen oder auf Zurück tippen",
      favoritAn: "Zu Favoriten",
      inBibliothek: "In der Bibliothek",
      spieleName: (n) => n + " spielen",
      imBrowser: "Läuft direkt im Browser — ohne Download, ohne Anmeldung.",
      neuerTab: "Öffnet sich in einem neuen Tab.",
      veroeffentlicht: "Veröffentlicht",
      status: "Status",
      entwickler: "Entwickler",
      plattform: "Spielbar auf",
      pc: "PC",
      handy: "Handy",
      nurPc: "Am besten am PC mit Maus oder Tastatur.",
      ueber: "Über das Spiel",
      features: "Das erwartet dich",
      steuerung: "So spielst du",
      aehnlich: "Mehr Spiele von miwale",
      alleSpiele: "Alle Spiele",
      trend: (n) => "Angesagt #" + n,
      neu: "Neu",
      zurueck: "Zurück",
      weiter: "Weiter",
      seite: (i, n) => "Seite " + i + " von " + n,
      bild: (i, n) => "Medium " + i + " von " + n,
      trailer: "Trailer",
      suche: "Spiele suchen",
      sucheLeer: "Kein Spiel gefunden",
      schliessen: "Schließen",
      vollbild: "Vollbild",
      vollbildAus: "Vollbild beenden",
      impressum: "Impressum",
      impressumText: "Verantwortlich für den Inhalt: Michel Waggoner. Kontakt: michi.waggoner@gmail.com",
      nichtGefunden: "Dieses Spiel gibt es (nicht mehr).",
      studio: "Studio",
      studioTitel: "miwale Studio — dein Browserspiel veröffentlichen",
      studioBeschreibung: "Lade dein Browserspiel hoch, gestalte die Store-Seite und reiche es zur Prüfung ein. Kostenlos, wie alles auf miwale.",
      spielEinreichen: "Spiel einreichen",
      demnaechst: "Demnächst",
      erscheintAm: (d) => "Demnächst – erscheint am " + d,
      genre: "Genre",
      sprachen: "Sprachen",
      alter: "Altersempfehlung",
      ab: (a) => "ab " + a,
      selbstauskunft: "Selbstauskunft",
      webseite: "Webseite",
      inhalte: "Inhalte & Hinweise",
      kiInhalte: "KI-generierte Inhalte",
      datenschutzSpiel: "Datenschutz",
      datenschutzLink: "Datenschutzerklärung",
      aehnlichAlle: "Mehr Spiele",
      hinweise: {
        "gewalt-comic": "Comic-Gewalt", "gewalt-fantasie": "Fantasy-Gewalt", "gewalt-realistisch": "Realistische Gewalt",
        blut: "Blut", horror: "Horror", "sexuell-andeutungen": "Sexuelle Andeutungen", "sexuell-nacktheit": "Nacktheit / sexuelle Inhalte",
        sprache: "Grobe Sprache", drogen: "Drogen, Alkohol oder Tabak", gluecksspiel: "Simuliertes Glücksspiel",
        mikrotransaktionen: "Käufe im Spiel", ki: "KI-generierte Inhalte", online: "Online-Multiplayer",
        chat: "Spieler können chatten", daten: "Sammelt Spielerdaten"
      },
      monate: ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."]
    }
  };

  const zustand = {
    sprache: startSprache(),
    sortierung: "beliebt",
    highlight: 0,
    reiheSeite: 0,
    vorschau: null,
    medium: 0,
    // Wie viele Verlaufseintraege diese Seite selbst angelegt hat. Nur dann darf
    // Schliessen history.back() nehmen — sonst verliesse ein geteilter Link die Seite.
    eigeneEintraege: 0
  };
  let t = TEXTE[zustand.sprache];
  let highlightTimer = null;
  const app = document.getElementById("app");
  const START_BESCHREIBUNG = (document.querySelector('meta[name="description"]') || {}).content || "";

  // ---- Hilfen -----------------------------------------------------------------

  function startSprache() {
    const gueltig = (x) => x === "en" || x === "de";
    try {
      const q = new URLSearchParams(location.search).get("lang");
      if (gueltig(q)) return q;
      const gespeichert = localStorage.getItem(SPRACH_SCHLUESSEL);
      if (gueltig(gespeichert)) return gespeichert;
    } catch (e) { /* ohne Speicher eben Englisch */ }
    return "en";
  }

  function esc(x) {
    return String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function text(sp) {
    const tx = sp.texte || {};
    return tx[zustand.sprache] || tx.en || { kurz: "", tags: [], ueber: [], features: [], steuerung: "" };
  }

  function lokal(wert) {
    return wert && typeof wert === "object" ? (wert[zustand.sprache] || wert.en || "") : (wert || "");
  }

  // "2026-09-04" -> "4 Sep 2026" bzw. "4. Sep. 2026"
  function datum(iso) {
    const [j, m, tag] = String(iso || "").split("-").map(Number);
    if (!j || !m) return "";
    const monat = t.monate[m - 1];
    if (!tag) return monat + " " + j;
    return zustand.sprache === "de" ? tag + ". " + monat + " " + j : tag + " " + monat + " " + j;
  }

  // Trailer zuerst, dann die Screenshots. Ohne eigene Aufnahmen die alten Bilder.
  function medien(sp) {
    const m = sp.medien || {};
    const liste = [];
    if (m.trailer) liste.push({ typ: "video", src: m.trailer, poster: m.poster || (m.screens || [])[0] || sp.bild });
    for (const src of (m.screens && m.screens.length ? m.screens : sp.bilder || [])) liste.push({ typ: "bild", src });
    if (!liste.length) liste.push({ typ: "bild", src: sp.bild });
    return liste;
  }

  function screens(sp) {
    return medien(sp).filter((x) => x.typ === "bild").map((x) => x.src);
  }

  function sortiert(wie) {
    const liste = SPIELE.slice();
    if (wie === "neueste") return liste.sort((a, b) => (b.veroeffentlicht || "").localeCompare(a.veroeffentlicht || ""));
    if (wie === "name") return liste.sort((a, b) => a.name.localeCompare(b.name, zustand.sprache));
    return liste;
  }

  // Aehnlich heisst: teilt Tags. Bei Gleichstand gewinnt, was beliebter ist.
  function aehnliche(sp, anzahl) {
    const eigene = new Set((text(sp).tags || []).map((x) => x.toLowerCase()));
    return SPIELE.filter((x) => x.id !== sp.id)
      .map((x, i) => ({ x, i, treffer: (text(x).tags || []).filter((tag) => eigene.has(tag.toLowerCase())).length }))
      .sort((a, b) => b.treffer - a.treffer || a.i - b.i)
      .slice(0, anzahl)
      .map((e) => e.x);
  }

  const ICONS = {
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    handy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>',
    links: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    rechts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    flamme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    zu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    lupe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    voll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
    zurueck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    vor: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    neuLaden: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>'
  };

  function geraete(sp) {
    return '<span class="sp-geraete">' + (sp.geraete || []).map((g) =>
      '<span class="sp-geraet" title="' + esc(t[g]) + '">' + ICONS[g] + '<span class="sp-unsichtbar">' + esc(t[g]) + "</span></span>").join("") + "</span>";
  }

  function abzeichen(sp) {
    if (sp.trend) return '<span class="sp-abzeichen sp-abzeichen--trend">' + ICONS.flamme + esc(t.trend(sp.trend)) + "</span>";
    if (sp.neu) return '<span class="sp-abzeichen sp-abzeichen--neu">' + esc(t.neu) + "</span>";
    return "";
  }

  function tags(sp, max) {
    return '<span class="sp-tags">' + (text(sp).tags || []).slice(0, max || 9).map((x) => '<span class="sp-tag">' + esc(x) + "</span>").join("") + "</span>";
  }

  function mediumHtml(m, klasse, autoplay) {
    if (m.typ === "video") {
      const spielt = autoplay && !WENIG_BEWEGUNG.matches && !DATEN_SPAREN;
      return '<video class="' + klasse + '" src="' + esc(m.src) + '" poster="' + esc(m.poster) + '" muted loop playsinline preload="' + (spielt ? "auto" : "none") + '"' + (spielt ? " autoplay" : klasse === "sp-galerie__medium" ? " controls" : "") + ' aria-label="' + esc(t.trailer) + '"></video>';
    }
    return '<img class="' + klasse + '" src="' + esc(m.src) + '" alt="" loading="lazy" decoding="async">';
  }

  function spielHref(sp) { return "/games/" + sp.id; }
  // "Spielen" oder, wenn ein Community-Spiel erst spaeter erscheint, "Demnaechst".
  function spielenText(sp) { return sp.demnaechst ? t.demnaechst : t.spielen; }
  function spielenSymbol(sp) { return sp.demnaechst ? "" : ICONS.play; }

  // Die zwei Startarten nebeneinander: eigenes Fenster und neuer Tab.
  // Spiele mit eigener Adresse (neuerTab) kennen nur den Tab.
  function startKnoepfe(sp, gross) {
    const g = gross ? " sp-knopf--gross" : "";
    return '<span class="sp-startarten"><button type="button" class="sp-knopf sp-knopf--play' + g + '" data-spielen="' + esc(sp.id) + '">' + spielenSymbol(sp) + esc(spielenText(sp)) + "</button>" +
      (sp.demnaechst || sp.neuerTab ? "" : '<button type="button" class="sp-knopf sp-knopf--glas' + g + '" data-spielen="' + esc(sp.id) + '" data-startart="tab">' + esc(t.imBrowserSpielen) + "</button>") + "</span>";
  }

  // Die Spiele selbst laufen unter einer eigenen Adresse (play.miwale.com),
  // getrennt von Konto und Diensten dieser Seite: Ein Spiel kann so nichts im
  // Namen eines angemeldeten Besuchers tun. Welche Adresse, sagt shop/umgebung.js
  // (im Container aus SPIELE_ADRESSE); ohne sie laufen sie hier mit (lokal).
  function spielAdresse(sp) {
    const basis = (window.MIWALE_UMGEBUNG || {}).spieleAdresse || "";
    return basis && /^\/(games|jam-spiele|community)\//.test(sp.spielen) ? basis + sp.spielen : sp.spielen;
  }

  // Leise Toene aus shop/klang.js; fehlt die Datei, bleibt die Seite still.
  function klang(sorte, richtung) {
    const k = window.MIWALE_KLANG;
    if (k && k[sorte]) k[sorte](richtung);
  }

  // ---- Adresse ------------------------------------------------------------------

  function adresse() {
    const teile = location.pathname.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (teile[0] === "games" && PER_ID.has(teile[1])) {
      // Was noch nicht erschienen ist, laesst sich auch nicht spielen.
      return { seite: "spiel", id: teile[1], spielt: teile[2] === "spielen" && !PER_ID.get(teile[1]).demnaechst };
    }
    // miwale Studio (shop/studio.js): /studio ist die Uebersicht, /studio/<projekt> der Editor.
    if (String(teile[0]).toLowerCase() === "studio" && (teile.length === 1 || (teile.length === 2 && /^[0-9a-f-]{36}$/.test(teile[1])))) {
      return { seite: "studio", id: teile[1] || null };
    }
    // Game Requests: /requests ist die Liste, /requests/new das Formular.
    if (String(teile[0]).toLowerCase() === "requests" && (teile.length === 1 || (teile.length === 2 && teile[1] === "new"))) {
      return { seite: "ideen", neu: teile[1] === "new" };
    }
    if (String(teile[0]).toLowerCase() === "account" && teile.length === 1) return { seite: "konto" };
    // Profil: /profile ist das eigene, /u/<name> das eines anderen; dazu Bibliothek und Perlen-Shop.
    if (String(teile[0]).toLowerCase() === "library" && (teile.length === 1 || (teile.length === 2 && PER_ID.has(teile[1])))) return { seite: "bibliothek", id: teile[1] || null };
    if (String(teile[0]).toLowerCase() === "pearls" && teile.length === 1) return { seite: "perlen" };
    if (String(teile[0]).toLowerCase() === "profile" && teile.length === 1) return { seite: "profil" };
    if (teile[0] === "u" && teile.length === 2 && /^[A-Za-z0-9_-]{3,20}$/.test(teile[1])) return { seite: "nutzer", name: teile[1] };
    if (/^(privacy|datenschutz)$/i.test(String(teile[0])) && teile.length === 1) return { seite: "datenschutz" };
    // Aeltere Links der Spieleseite: /games#chromatic oder /#chromatic/spielen
    const h = (location.hash || "").replace(/^#/, "").split("/").filter(Boolean);
    if (h[0] === "projekte") h.shift();
    if (PER_ID.has(h[0])) return { seite: "spiel", id: h[0], spielt: h[1] === "spielen" };
    return { seite: "start" };
  }

  function pfad(ziel) {
    if (ziel.seite === "ideen") return "/requests" + (ziel.neu ? "/new" : "");
    if (ziel.seite === "konto") return "/account";
    if (ziel.seite === "bibliothek") return "/library" + (ziel.id ? "/" + ziel.id : "");
    if (ziel.seite === "perlen") return "/pearls";
    if (ziel.seite === "profil") return "/profile";
    if (ziel.seite === "nutzer") return "/u/" + ziel.name;
    if (ziel.seite === "datenschutz") return "/privacy";
    if (ziel.seite === "studio") return "/studio" + (ziel.id ? "/" + ziel.id : "");
    if (ziel.seite !== "spiel") return "/";
    return "/games/" + ziel.id + (ziel.spielt ? "/spielen" : "");
  }

  function geheZu(ziel, ersetzen) {
    const neu = pfad(ziel) + location.search;
    try {
      if (ersetzen) history.replaceState(null, "", neu);
      else if (neu !== location.pathname + location.search) { history.pushState(null, "", neu); zustand.eigeneEintraege++; }
    } catch (e) { /* ohne Verlauf, z. B. file:// */ }
    zeichne();
  }

  // ---- Kopf und Fuss -------------------------------------------------------------

  // Kopfzeile wie im Steam-Client, in drei Spalten: Die Mitte ist genau so
  // breit wie der Inhalt darunter (Reiter links, Suche rechts buendig). Verlauf
  // und Logo stehen links davor, Benachrichtigungen und Portfolio rechts daneben.
  // Symbole der Reiter: am Handy stehen sie unten in einer Leiste, am Desktop bleiben sie unsichtbar.
  function symbolReiter(name) {
    const pfade = {
      home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
      bibliothek: "M5 4h4v16H5zM11 4h4v16h-4zM17 6l3.5-1 2 15-3.5 1z",
      ideen: "M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3zM9.5 20h5",
      perlen: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 9.500a3 3 0 0 1 3-2",
      profil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.500 7.500 0 0 1 15 0",
      studio: "M4 7h16v10H4zM8 12h4M10 10v4M15.500 11.500h.01M17 13.500h.01"
    };
    return '<svg class="sp-home__symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="' + pfade[name] + '"/></svg>';
  }

  function kopf() {
    const seite = adresse().seite;
    // Perlen-Shop und Profil brauchen ein Konto. Solange Anmelden nicht eingerichtet
    // ist (Uebergang), bleiben ihre Reiter verborgen; siehe kontoReiter() unten.
    const kontoAus = !(window.MIWALE_IDENTITAET && window.MIWALE_IDENTITAET.kontenAktiv());
    const reiter = (href, name, aktiv, extra, nurKonto) => '<a class="sp-home' + (extra || "") + '" href="' + href + '" data-link' + (nurKonto ? " data-nur-konten" + (kontoAus ? " hidden" : "") : "") + (aktiv ? ' aria-current="page"' : "") + ">" + name + "</a>";
    return '<header class="sp-kopf"><div class="sp-kopf__innen">' +
      '<div class="sp-kopf__aussen sp-kopf__aussen--links">' +
        '<nav class="sp-verlauf" aria-label="' + esc(t.zurueckSeite) + " / " + esc(t.vorSeite) + '">' +
          '<button type="button" class="sp-symbol" data-verlauf="-1" aria-label="' + esc(t.zurueckSeite) + '" title="' + esc(t.zurueckSeite) + '">' + ICONS.zurueck + "</button>" +
          '<button type="button" class="sp-symbol" data-verlauf="1" aria-label="' + esc(t.vorSeite) + '" title="' + esc(t.vorSeite) + '">' + ICONS.vor + "</button>" +
          '<button type="button" class="sp-symbol" data-neu-laden aria-label="' + esc(t.neuLaden) + '" title="' + esc(t.neuLaden) + '">' + ICONS.neuLaden + "</button>" +
        "</nav>" +
        '<a class="sp-marke" href="/" data-link aria-label="miwale games"><img src="assets/logo-wordmark-light.png" alt="miwale"></a>' +
      "</div>" +
      '<div class="sp-kopf__mitte">' +
        '<nav class="sp-reiterkopf" aria-label="miwale games">' +
          reiter("/", symbolReiter("home") + '<span class="sp-home__text">' + esc(t.home) + "</span>", seite === "start", " sp-home--start") +
          reiter("/library", symbolReiter("bibliothek") + '<span class="sp-home__text">' + esc(t.bibliothek) + "</span>", seite === "bibliothek") +
          // Schmal steht nur "Requests"; das "Game" davor faellt weg.
          reiter("/requests", symbolReiter("ideen") + '<span class="sp-home__text">' + esc(t.ideen).replace(/^(Game )/, '<span class="sp-home__vorsilbe">$1</span>') + "</span>", seite === "ideen") +
          reiter("/pearls", symbolReiter("perlen") + '<span class="sp-home__text">' + esc(t.perlen) + "</span>", seite === "perlen", "", true) +
          // Studio: nur breit in der Kopfzeile; schmal fuehren Fuss und Konto-Seite dorthin.
          reiter("/studio", symbolReiter("studio") + '<span class="sp-home__text">' + esc(t.studio) + "</span>", seite === "studio", " sp-home--studio") +
          // Nur schmal sichtbar: die Reiter stehen dann unten wie in einer App, das Profil gehoert dazu.
          reiter("/profile", symbolReiter("profil") + '<span class="sp-home__text">' + esc(t.profil) + "</span>", seite === "profil" || seite === "nutzer", " sp-home--profil", true) +
        "</nav>" +
        '<div class="sp-kopf__werkzeuge">' +
        '<div class="sp-sprache" role="group" aria-label="' + esc(t.sprachgruppe) + '">' +
          ["en", "de"].map((c) => '<button type="button" data-sprache="' + c + '" aria-pressed="' + (c === zustand.sprache) + '" lang="' + c + '">' + c.toUpperCase() + "</button>").join("") +
        "</div>" +
        '<form class="sp-suche" role="search" data-suche autocomplete="off">' + ICONS.lupe +
          '<input type="search" data-suche-feld placeholder="' + esc(t.suche) + '" aria-label="' + esc(t.suche) + '" aria-autocomplete="list" aria-expanded="false" spellcheck="false">' +
          '<div class="sp-suche__liste" data-suche-liste hidden role="listbox"></div>' +
        "</form>" +
        "</div>" +
      "</div>" +
      '<div class="sp-kopf__aussen sp-kopf__aussen--rechts">' +
        // Gefuellt von shop/meldungen.js.
        '<div class="sp-meldungen" data-meldungen></div>' +
        // Gefuellt von shop/konto.js: "Anmelden" oder der Name.
        '<div class="sp-konto-platz" data-konto-knopf></div>' +
        '<a class="sp-knopf sp-knopf--glas" href="/portfolio">' + esc(t.portfolio) + ' <span aria-hidden="true">→</span></a>' +
      "</div></div></header>";
  }

  // Zurueck und Vor nur anbieten, wenn es innerhalb der Seite dorthin geht.
  // Die Navigation API kennt das; aeltere Browser lassen beide Knoepfe an.
  function verlaufAktualisieren() {
    const nav = window.navigation;
    if (!nav || !("canGoBack" in nav)) return;
    app.querySelectorAll("[data-verlauf]").forEach((b) => {
      b.disabled = b.dataset.verlauf === "-1" ? !nav.canGoBack : !nav.canGoForward;
    });
  }

  function fuss() {
    return '<footer class="sp-fuss"><div class="sp-breite">' +
      '<div class="sp-fuss__zeile"><img src="assets/logo-wordmark-light.png" alt="miwale">' +
      '<nav><a href="/studio" data-link>' + esc(t.spielEinreichen) + '</a><a href="/privacy" data-link>' + esc(t.datenschutz) + '</a><button type="button" class="sp-fuss__knopf" data-einwilligung-oeffnen>' + esc(t.cookieEinstellungen) + '</button><a href="/portfolio">' + esc(t.portfolio) + '</a><a href="https://www.youtube.com/@miwale-games" target="_blank" rel="noopener noreferrer">YouTube</a><a href="https://milchinien.itch.io/" target="_blank" rel="noopener noreferrer">itch.io</a><a href="https://github.com/milchinien" target="_blank" rel="noopener noreferrer">GitHub</a></nav></div>' +
      '<p class="sp-fuss__recht"><strong>' + esc(t.impressum) + "</strong> · " + esc(t.impressumText) + "</p>" +
      "</div></footer>";
  }

  // ---- Startseite -------------------------------------------------------------------

  function startSeite() {
    const beliebt = HIGHLIGHTS;
    return '<main class="sp-start">' +
      '<section class="sp-abschnitt sp-breite" aria-labelledby="sp-h-highlights">' +
        '<h2 class="sp-ueberschrift" id="sp-h-highlights">' + esc(t.highlights) + "</h2>" +
        '<div class="sp-highlight" data-highlight>' +
          // Links und rechts schaut das vorige und das naechste Spiel herein,
          // ausgeblendet zum Rand hin — wie die Highlight-Reihe bei Steam.
          '<button type="button" class="sp-highlight__nachbar sp-highlight__nachbar--links" data-highlight-nachbar="-1" tabindex="-1" aria-hidden="true"><img alt=""></button>' +
          '<button type="button" class="sp-highlight__nachbar sp-highlight__nachbar--rechts" data-highlight-nachbar="1" tabindex="-1" aria-hidden="true"><img alt=""></button>' +
          '<button type="button" class="sp-pfeil sp-pfeil--links" data-highlight-schritt="-1" aria-label="' + esc(t.zurueck) + '">' + ICONS.links + "</button>" +
          '<div class="sp-highlight__buehne" data-highlight-buehne></div>' +
          '<button type="button" class="sp-pfeil sp-pfeil--rechts" data-highlight-schritt="1" aria-label="' + esc(t.weiter) + '">' + ICONS.rechts + "</button>" +
        "</div>" +
        '<div class="sp-punkte" data-highlight-punkte>' + beliebt.map((sp, i) =>
          '<button type="button" data-highlight-ziel="' + i + '" aria-label="' + esc(sp.name) + '"></button>').join("") + "</div>" +
      "</section>" +

      '<section class="sp-abschnitt sp-breite" aria-labelledby="sp-h-reihe">' +
        '<h2 class="sp-ueberschrift" id="sp-h-reihe">' + esc(t.reihe) + "</h2>" +
        '<div class="sp-kasten">' +
        '<div class="sp-reihe" data-reihe>' +
          '<button type="button" class="sp-pfeil sp-pfeil--links" data-reihe-schritt="-1" aria-label="' + esc(t.zurueck) + '">' + ICONS.links + "</button>" +
          '<div class="sp-reihe__fenster"><div class="sp-reihe__band" data-reihe-band>' + reiheSeiten() + "</div></div>" +
          '<button type="button" class="sp-pfeil sp-pfeil--rechts" data-reihe-schritt="1" aria-label="' + esc(t.weiter) + '">' + ICONS.rechts + "</button>" +
        "</div>" +
        '<div class="sp-punkte" data-reihe-punkte></div>' +
        "</div>" +
      "</section>" +

      '<section class="sp-abschnitt sp-breite" aria-labelledby="sp-h-alle">' +
        '<h2 class="sp-ueberschrift" id="sp-h-alle">' + esc(t.alle) + "</h2>" +
        '<div class="sp-kasten">' +
          '<div class="sp-reiter" role="group">' + ["beliebt", "neueste", "name"].map((w) =>
            '<button type="button" data-sortierung="' + w + '" aria-pressed="' + (zustand.sortierung === w) + '">' + esc(t[w]) + "</button>").join("") + "</div>" +
          '<div class="sp-liste"><div class="sp-liste__zeilen" data-liste>' + listeZeilen() + "</div>" +
            '<aside class="sp-vorschau" data-vorschau aria-live="polite"></aside></div>' +
        "</div>" +
      "</section>" +
    "</main>";
  }

  function highlightHtml(sp) {
    const tx = text(sp);
    const alle = medien(sp);
    const bilder = screens(sp).slice(0, 4);
    return '<article class="sp-highlight__karte">' +
      '<a class="sp-highlight__medium" href="' + spielHref(sp) + '" data-link aria-label="' + esc(sp.name) + '">' +
        mediumHtml(alle[0], "sp-highlight__haupt", true) +
        '<img class="sp-highlight__wechsel" alt="" hidden>' +
      "</a>" +
      '<div class="sp-highlight__info">' +
        '<div class="sp-highlight__titel"><h3><a href="' + spielHref(sp) + '" data-link>' + esc(sp.name) + "</a></h3>" + abzeichen(sp) + "</div>" +
        '<p class="sp-highlight__kurz">' + esc(tx.kurz) + "</p>" +
        '<div class="sp-highlight__bilder">' + bilder.map((src) =>
          '<button type="button" data-zeige-bild="' + esc(src) + '" aria-label="' + esc(sp.name) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>').join("") + "</div>" +
        tags(sp, 4) +
        '<div class="sp-highlight__fuss">' + geraete(sp) +
          startKnoepfe(sp) + "</div>" +
      "</div></article>";
  }

  // Reihe: je Seite zwei hohe Karten und zwei kleine uebereinander, wie die
  // Angebotsreihe bei Steam. Vorn das Beliebteste, dann das Neueste.
  const PRO_SEITE = 4;
  function reiheReihenfolge() {
    const vorn = HERVOR.map((id) => SPIELE.find((s) => s.id === id)).filter(Boolean);
    const trend = SPIELE.filter((s) => s.trend && !vorn.includes(s)).sort((a, b) => a.trend - b.trend);
    // Nach den Trends: die Reihenfolge aus shop/startseite.js, ohne sie das Neueste.
    const rest = (START && window.MIWALE_STARTSEITE ? SPIELE : sortiert("neueste")).filter((s) => !s.trend && !vorn.includes(s));
    return vorn.concat(trend, rest);
  }
  function reiheSeiten() {
    const liste = reiheReihenfolge();
    let html = "";
    for (let i = 0; i < liste.length; i += PRO_SEITE) {
      const teil = liste.slice(i, i + PRO_SEITE);
      html += '<div class="sp-reihe__seite">' +
        teil.slice(0, 2).map((sp) => reiheKarte(sp, "hoch")).join("") +
        (teil.length > 2 ? '<div class="sp-reihe__stapel">' + teil.slice(2).map((sp) => reiheKarte(sp, "klein")).join("") + "</div>" : "") +
        "</div>";
    }
    return html;
  }
  function reiheKarte(sp, art) {
    const bild = art === "hoch" ? (sp.hochformat || sp.bild) : sp.bild;
    return '<a class="sp-karte sp-karte--' + art + '" href="' + spielHref(sp) + '" data-link>' +
      '<span class="sp-karte__bild"><img src="' + esc(bild) + '" alt="" loading="lazy"></span>' +
      (abzeichen(sp) || '<span class="sp-abzeichen">' + esc((text(sp).tags || [])[0] || "") + "</span>") +
      '<span class="sp-karte__unten"><span class="sp-karte__name">' + esc(sp.name) + "</span>" +
        '<span class="sp-karte__play">' + spielenSymbol(sp) + esc(spielenText(sp)) + "</span></span>" +
      "</a>";
  }

  function listeZeilen() {
    return sortiert(zustand.sortierung).map((sp) => {
      const tx = text(sp);
      return '<a class="sp-zeile" href="' + spielHref(sp) + '" data-link data-vorschau-id="' + esc(sp.id) + '">' +
        '<span class="sp-zeile__bild"><img src="' + esc(sp.bild) + '" alt="" loading="lazy"></span>' +
        '<span class="sp-zeile__text"><span class="sp-zeile__name">' + esc(sp.name) + "</span>" +
          '<span class="sp-zeile__tags">' + esc((tx.tags || []).join(", ")) + "</span>" +
          '<span class="sp-zeile__datum">' + esc(t.veroeffentlicht) + ": " + esc(datum(sp.veroeffentlicht)) + "</span></span>" +
        '<span class="sp-zeile__rechts">' + geraete(sp) + '<span class="sp-zeile__play">' + spielenSymbol(sp) + esc(spielenText(sp)) + "</span></span>" +
      "</a>";
    }).join("");
  }

  function vorschauHtml(sp) {
    const tx = text(sp);
    const alle = medien(sp);
    const video = alle.find((m) => m.typ === "video");
    const bilder = screens(sp).slice(0, video ? 3 : 4);
    return '<div class="sp-vorschau__innen">' +
      '<h3 class="sp-vorschau__name">' + esc(sp.name) + "</h3>" +
      '<p class="sp-vorschau__status">' + esc(lokal(sp.status)) + " · " + esc(datum(sp.veroeffentlicht)) + "</p>" +
      tags(sp, 5) +
      '<p class="sp-vorschau__kurz">' + esc(tx.kurz) + "</p>" +
      (video ? mediumHtml(video, "sp-vorschau__medium", true) : "") +
      bilder.map((src) => '<img class="sp-vorschau__medium" src="' + esc(src) + '" alt="" loading="lazy">').join("") +
      "</div>";
  }

  // ---- Spielseite -------------------------------------------------------------------

  // Sprachnamen in der Sprache der Seite ("de" -> "Deutsch" bzw. "German").
  function sprachName(code) {
    try { return new Intl.DisplayNames([zustand.sprache], { type: "language" }).of(code) || code; } catch (e) { return String(code).toUpperCase(); }
  }

  // Zusaetzliche Angaben eines Community-Spiels (Selbstauskunft des Entwicklers).
  function communityDaten(sp) {
    const e = sp.entwickler || {};
    const i = sp.inhalt || {};
    const name = e.name || e.profil || "";
    let webseite = "";
    try { if (sp.webseite) webseite = new URL(sp.webseite).hostname.replace(/^www\./, ""); } catch (err) { webseite = ""; }
    return "<dt>" + esc(t.entwickler) + "</dt><dd>" + (e.profil && /^[A-Za-z0-9_-]{3,20}$/.test(e.profil)
        ? '<a href="/u/' + esc(e.profil) + '" data-link>' + esc(name) + "</a>" : esc(name)) + "</dd>" +
      (sp.genre ? "<dt>" + esc(t.genre) + "</dt><dd>" + esc(sp.genre) + "</dd>" : "") +
      ((sp.sprachen || []).length ? "<dt>" + esc(t.sprachen) + "</dt><dd>" + esc(sp.sprachen.map(sprachName).join(", ")) + "</dd>" : "") +
      (typeof i.alter === "number" ? "<dt>" + esc(t.alter) + '</dt><dd><span class="sp-alter sp-alter--' + esc(i.alter) + '">' + esc(t.ab(i.alter)) + '</span><span class="sp-alter__hinweis">' + esc(t.selbstauskunft) + "</span></dd>" : "") +
      (webseite ? "<dt>" + esc(t.webseite) + '</dt><dd><a href="' + esc(sp.webseite) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(webseite) + "</a></dd>" : "");
  }

  function communityHinweise(sp) {
    const i = sp.inhalt || {};
    const liste = (i.hinweise || []).filter((h) => t.hinweise[h]);
    if (!liste.length && !i.text && !i.kiText && !i.datenText) return "";
    return '<section class="sp-text sp-inhalt"><h2>' + esc(t.inhalte) + "</h2>" +
      (liste.length ? '<ul class="sp-inhalt__liste">' + liste.map((h) => '<li class="sp-inhalt__hinweis">' + esc(t.hinweise[h]) + "</li>").join("") + "</ul>" : "") +
      (i.text ? "<p>" + esc(i.text) + "</p>" : "") +
      (i.kiText ? '<p class="sp-inhalt__absatz"><strong>' + esc(t.kiInhalte) + ":</strong> " + esc(i.kiText) + "</p>" : "") +
      (i.datenText ? '<p class="sp-inhalt__absatz"><strong>' + esc(t.datenschutzSpiel) + ":</strong> " + esc(i.datenText) +
        (/^https:\/\//.test(i.datenschutzUrl || "") ? ' <a href="' + esc(i.datenschutzUrl) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(t.datenschutzLink) + "</a>" : "") + "</p>" : "") +
      "</section>";
  }

  // vorschau: dieselbe Seite fuer die Vorschau im Studio (shop/studio.js), ohne
  // Bewertungen und Favoriten, die es zum Entwurf noch nicht gibt.
  function spielSeite(sp, vorschau) {
    const tx = text(sp);
    const alle = medien(sp);
    const extern = /^https?:/.test(sp.spielen) && sp.neuerTab;
    const huelle = vorschau ? "div" : "main";
    return "<" + huelle + ' class="sp-detail sp-breite' + (sp.community ? " sp-detail--community" : "") + '">' +
      '<nav class="sp-pfad" aria-label="Breadcrumb"><a href="/" data-link>' + esc(t.alleSpiele) + '</a><span aria-hidden="true">›</span><span>' + esc(sp.name) + "</span></nav>" +
      '<h1 class="sp-detail__titel">' + esc(sp.name) + "</h1>" +

      '<div class="sp-detail__oben">' +
        '<div class="sp-galerie">' +
          '<div class="sp-galerie__buehne" data-galerie-buehne>' + mediumHtml(alle[zustand.medium] || alle[0], "sp-galerie__medium", true) +
            (alle.length > 1 ? '<button type="button" class="sp-pfeil sp-pfeil--links" data-medium-schritt="-1" aria-label="' + esc(t.zurueck) + '">' + ICONS.links + "</button>" +
              '<button type="button" class="sp-pfeil sp-pfeil--rechts" data-medium-schritt="1" aria-label="' + esc(t.weiter) + '">' + ICONS.rechts + "</button>" : "") +
          "</div>" +
          (alle.length > 1 ? '<div class="sp-galerie__leiste">' + alle.map((m, i) =>
            '<button type="button" class="sp-galerie__mini' + (m.typ === "video" ? " sp-galerie__mini--video" : "") + '" data-medium="' + i + '" aria-label="' + esc(t.bild(i + 1, alle.length)) + '" aria-pressed="' + (i === zustand.medium) + '">' +
              '<img src="' + esc(m.typ === "video" ? m.poster : m.src) + '" alt="" loading="lazy">' + (m.typ === "video" ? '<span class="sp-galerie__playzeichen">' + ICONS.play + "</span>" : "") + "</button>").join("") + "</div>" : "") +
        "</div>" +

        '<aside class="sp-detail__info">' +
          '<img class="sp-detail__kopfbild" src="' + esc(sp.bild) + '" alt="">' +
          '<p class="sp-detail__kurz">' + esc(tx.kurz) + "</p>" +
          '<dl class="sp-daten">' +
            "<dt>" + esc(t.status) + "</dt><dd>" + esc(lokal(sp.status)) + "</dd>" +
            "<dt>" + esc(t.veroeffentlicht) + "</dt><dd>" + esc(datum(sp.veroeffentlicht)) + "</dd>" +
            (sp.community ? communityDaten(sp) : "<dt>" + esc(t.entwickler) + '</dt><dd><a href="/portfolio">miwale</a></dd>') +
            "<dt>" + esc(t.plattform) + "</dt><dd>" + geraete(sp) + " " + esc((sp.geraete || []).map((g) => t[g]).join(" · ")) + "</dd>" +
          "</dl>" +
          tags(sp) +
        "</aside>" +
      "</div>" +

      '<div class="sp-detail__unten">' +
        '<div class="sp-detail__haupt">' +
          (sp.demnaechst
            ? '<div class="sp-spielbox sp-spielbox--demnaechst"><div><h2>' + esc(sp.name) + "</h2><p>" + esc(t.erscheintAm(datum(sp.veroeffentlicht))) + "</p></div>" +
              '<span class="sp-knopf sp-knopf--glas sp-knopf--gross sp-demnaechst">' + esc(t.demnaechst) + "</span></div>"
            : '<div class="sp-spielbox">' +
              '<div><h2>' + esc(t.spieleName(sp.name)) + "</h2><p>" + esc(t.imBrowser) +
                ((sp.geraete || []).indexOf("handy") < 0 ? " " + esc(t.nurPc) : "") + (extern ? " " + esc(t.neuerTab) : "") + "</p>" + (sp.neuerTab || !EIGENE_FENSTER ? "" : '<p class="sp-spielbox__arten">' + esc(t.startarten) + "</p>") + "</div>" +
              startKnoepfe(sp, true) +
            "</div>") +
          // Favorit und Bibliothek (shop/profil.js setzt den Zustand des Sterns).
          (vorschau ? "" : '<div class="pf-spielextra"><button type="button" class="pf-favknopf" data-fav-knopf="' + esc(sp.id) + '" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg><span>' + esc(t.favoritAn) + "</span></button>" +
            '<a class="pf-favknopf" href="/library/' + esc(sp.id) + '" data-link><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4v16H5zM11 4h4v16h-4zM17 6l3.5-1 2 15-3.5 1z"/></svg><span>' + esc(t.inBibliothek) + "</span></a></div>") +
          '<section class="sp-text"><h2>' + esc(t.ueber) + "</h2>" + (tx.ueber || []).map((p) => "<p>" + esc(p) + "</p>").join("") + "</section>" +
          ((tx.features || []).length ? '<section class="sp-text"><h2>' + esc(t.features) + '</h2><ul class="sp-features">' + tx.features.map((f) => "<li>" + esc(f) + "</li>").join("") + "</ul></section>" : "") +
          (tx.steuerung ? '<section class="sp-text"><h2>' + esc(t.steuerung) + "</h2><p>" + esc(tx.steuerung) + "</p></section>" : "") +
          (sp.community ? communityHinweise(sp) : "") +
          // Bewertungen unter den Beschreibungen; gefuellt von shop/bewertungen.js.
          (vorschau ? "" : '<section class="sp-text sp-bew" data-bewertungen></section>') +
        "</div>" +
        '<aside class="sp-detail__seite"><h2 class="sp-ueberschrift sp-ueberschrift--klein">' + esc(sp.community ? t.aehnlichAlle : t.aehnlich) + "</h2>" +
          aehnliche(sp, 4).map((x) =>
            '<a class="sp-aehnlich" href="' + spielHref(x) + '" data-link><img src="' + esc(x.bild) + '" alt="" loading="lazy">' +
              '<span><span class="sp-aehnlich__name">' + esc(x.name) + '</span><span class="sp-aehnlich__tags">' + esc((text(x).tags || []).slice(0, 3).join(", ")) + "</span></span></a>").join("") +
          '<a class="sp-knopf sp-knopf--glas sp-knopf--breit" href="/" data-link>' + esc(t.alleSpiele) + "</a>" +
        "</aside>" +
      "</div>" +
    "</" + huelle + ">";
  }

  // Ankuendigung der Verwaltung oben auf jeder Seite (MIWALE_SEITE.banner).
  function banner() {
    const b = SEITE.banner;
    if (!b || b.an !== true) return "";
    const txt = String((zustand.sprache === "de" ? b.de : b.en) || b.de || b.en || "").trim();
    if (!txt) return "";
    const link = typeof b.link === "string" ? b.link : "";
    const innen = '<span class="sp-banner__text">' + esc(txt) + "</span>" + (link ? '<span class="sp-banner__pfeil" aria-hidden="true">→</span>' : "");
    return '<div class="sp-banner" role="note">' +
      (/^\/(?!\/)/.test(link) ? '<a class="sp-banner__innen" href="' + esc(link) + '" data-link>' + innen + "</a>"
        : /^https:\/\//.test(link) ? '<a class="sp-banner__innen" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + innen + "</a>"
        : '<div class="sp-banner__innen">' + innen + "</div>") +
      "</div>";
  }

  // ---- Spielfenster -------------------------------------------------------------------

  // Wie diese Seite geoeffnet wurde: "fenster" (eigenes Fenster, eigener Eintrag
  // in der Taskleiste), "tab" (neuer Tab) oder "" (Spiel liegt ueber der Seite).
  const STARTART = (() => {
    const w = new URLSearchParams(location.search).get("startart");
    return w === "fenster" || w === "tab" ? w : "";
  })();
  // Am Handy gibt es keine eigenen Fenster: dort startet "Spielen" direkt hier.
  const EIGENE_FENSTER = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const spielFensterOffen = new Map();
  const spielTabs = new Set();
  const vollbildMoeglich = () => !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);

  function vollbildAn() {
    const f = app.querySelector("[data-spielfenster]");
    if (f && vollbildMoeglich() && !document.fullscreenElement) f.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }

  // Unten im Vollbild: welche Tasten wieder hinausfuehren.
  function ausstiegHtml() {
    if (!EIGENE_FENSTER) return "<span>" + esc(t.endeHandy) + "</span>";
    const mac = /Mac/.test(navigator.platform || "");
    const tasten = (...k) => k.map((x) => "<kbd>" + x + "</kbd>").join("");
    const strg = zustand.sprache === "de" ? "Strg" : "Ctrl";
    const teile = ["<span>" + tasten("Esc") + esc(t.endeVollbild) + "</span>"];
    if (STARTART === "fenster") teile.push("<span>" + (mac ? tasten("⌘", "W") : tasten("Alt", "F4")) + esc(t.endeFenster) + "</span>");
    if (STARTART === "tab") teile.push("<span>" + (mac ? tasten("⌘", "W") : tasten(strg, "W")) + esc(t.endeTab) + "</span>");
    return teile.join("");
  }
  let ausstiegTimer = 0;
  function ausstiegZeigen() {
    const el = app.querySelector("[data-ausstieg]");
    clearTimeout(ausstiegTimer);
    if (!el) return;
    const an = !!document.fullscreenElement;
    el.innerHTML = an ? ausstiegHtml() : "";
    el.classList.toggle("ist-an", an);
    if (an) ausstiegTimer = setTimeout(() => el.classList.remove("ist-an"), 7000);
  }

  // Ein neues Fenster darf erst nach einem Klick oder Tastendruck darin ins
  // Vollbild (Regel der Browser). Darum steht vor dem Spiel ein Startbild; das
  // Spiel laedt erst danach und laeuft nicht ungesehen los.
  function startBild(sp) {
    return '<button type="button" class="sp-spiel__start" data-spiel-start>' +
      '<img src="' + esc(sp.bild) + '" alt="">' +
      '<span class="sp-knopf sp-knopf--play sp-knopf--gross">' + ICONS.play + esc(vollbildMoeglich() ? t.startKnopf : t.startKnopfOhne) + "</span>" +
      (EIGENE_FENSTER ? "<span>" + esc(t.startHinweis) + "</span>" : "") + "</button>";
  }
  function spielRahmen(sp) {
    return '<iframe src="' + esc(spielAdresse(sp)) + '" title="' + esc(sp.name) + '" allow="autoplay; fullscreen; gamepad"></iframe>';
  }
  function spielZaehlen(sp) {
    // Spielzeit und Erfolge: solange das Spiel laeuft, zaehlt shop/profil.js mit.
    if (window.MIWALE_PROFIL_UI) window.MIWALE_PROFIL_UI.spielStart(sp.id);
  }
  function startBildWeg() {
    const start = app.querySelector("[data-spiel-start]");
    const sp = PER_ID.get(adresse().id);
    if (!start || !sp) return;
    vollbildAn();
    start.insertAdjacentHTML("afterend", spielRahmen(sp));
    start.remove();
    const rahmen = app.querySelector("[data-spielfenster] iframe");
    rahmen.addEventListener("load", () => rahmen.focus(), { once: true });
    rahmen.focus();
    spielZaehlen(sp);
  }

  function spielFenster(sp) {
    return '<div class="sp-spiel" role="dialog" aria-modal="true" aria-label="' + esc(t.spieleName(sp.name)) + '" data-spielfenster>' +
      '<div class="sp-spiel__kopf"><strong>' + esc(sp.name) + "</strong>" +
        // Gefuellt von shop/profil.js: "Spielzeit wird gezaehlt" bzw. der Hinweis zum Anmelden.
        '<span class="pf-spielstatus" data-pf-spiel></span>' +
        '<button type="button" class="sp-knopf sp-knopf--glas" data-vollbild>' + ICONS.voll + '<span data-vollbild-text>' + esc(t.vollbild) + "</span></button>" +
        '<button type="button" class="sp-knopf sp-knopf--glas" data-schliessen>' + ICONS.zu + esc(t.schliessen) + "</button></div>" +
      (STARTART ? startBild(sp) : spielRahmen(sp)) +
      '<div class="sp-ausstieg" role="status" data-ausstieg></div>' +
    "</div>";
  }

  // ---- Zeichnen -----------------------------------------------------------------------

  function zeichne() {
    t = TEXTE[zustand.sprache];
    document.documentElement.lang = zustand.sprache;
    const ort = adresse();
    const sp = ort.seite === "spiel" ? PER_ID.get(ort.id) : null;
    const ideen = ort.seite === "ideen";
    const konto = ort.seite === "konto";
    const datenschutz = ort.seite === "datenschutz";
    const studio = ort.seite === "studio";
    const profilSeite = ort.seite === "bibliothek" || ort.seite === "perlen" || ort.seite === "profil" || ort.seite === "nutzer";
    const seitenSchluessel = sp ? "spiel:" + sp.id : ideen ? (ort.neu ? "ideen:neu" : "ideen") : ort.seite === "nutzer" ? "nutzer:" + String(ort.name).toLowerCase() : ort.seite === "bibliothek" ? "bibliothek:" + (ort.id || "") : studio ? "studio:" + (ort.id || "") : ort.seite;

    // Die Seite nur neu bauen, wenn sich Seite oder Sprache geaendert haben —
    // sonst liefe beim Oeffnen des Spielfensters jeder Trailer von vorn.
    if (app.dataset.seite !== seitenSchluessel || app.dataset.sprache !== zustand.sprache) {
      const seitenwechsel = app.dataset.seite !== seitenSchluessel;
      if (seitenwechsel) zustand.medium = 0;
      // Game Requests fuellt shop/ideen.js.
      // Konto und Datenschutz fuellen shop/konto.js und shop/datenschutz.js.
      const inhalt = sp ? spielSeite(sp)
        : ideen ? '<main class="sp-ideen sp-breite" data-ideen></main>'
        : konto ? '<main class="sp-ideen sp-konto sp-breite" data-konto></main>'
        : datenschutz ? '<main class="sp-ideen sp-breite" data-datenschutz></main>'
        // Das Studio fuellt shop/studio.js.
        : studio ? '<main class="sp-ideen st-seite sp-breite" data-studio></main>'
        // Die Bibliothek nutzt wie bei Steam die ganze Breite; Profil und Shop die normale Spalte.
        : profilSeite ? (ort.seite === "bibliothek" ? '<main class="pf-seite pf-seite--voll" data-profilseite></main>' : '<main class="sp-ideen sp-breite pf-seite" data-profilseite></main>')
        : startSeite();
      app.innerHTML = kopf() + banner() + inhalt + fuss() + '<div data-fenster></div>';
      app.dataset.seite = seitenSchluessel;
      app.dataset.sprache = zustand.sprache;
      if (window.MIWALE_MELDUNGEN) window.MIWALE_MELDUNGEN.einbauen(app.querySelector("[data-meldungen]"), zustand.sprache);
      if (window.MIWALE_KONTO) window.MIWALE_KONTO.knopf(app.querySelector("[data-konto-knopf]"), zustand.sprache);
      document.title = sp ? sp.name + " — miwale games" : ideen ? (ort.neu ? t.ideenNeuTitel : t.ideenTitel) : konto ? t.kontoTitel
        : datenschutz ? t.datenschutz + " — miwale games" : studio ? t.studioTitel : t.titel;
      if (sp) {
        // Beschreibung pro Spiel, damit geteilte Links eine Vorschau bekommen.
        setzeMeta("description", text(sp).kurz);
        if (window.MIWALE_BEWERTUNGEN) window.MIWALE_BEWERTUNGEN.einbauen(app.querySelector("[data-bewertungen]"), sp, zustand.sprache);
        if (window.MIWALE_PROFIL_UI) window.MIWALE_PROFIL_UI.favKnoepfe();
      } else if (ideen) {
        setzeMeta("description", t.ideenBeschreibung);
        if (window.MIWALE_IDEEN) window.MIWALE_IDEEN.einbauen(app.querySelector("[data-ideen]"), zustand.sprache, { ansicht: ort.neu ? "neu" : "liste", zurueck: ideenZurueck });
      } else if (konto) {
        setzeMeta("description", t.kontoBeschreibung);
        if (window.MIWALE_KONTO) window.MIWALE_KONTO.einbauen(app.querySelector("[data-konto]"), zustand.sprache);
      } else if (profilSeite) {
        // Profil, Bibliothek und Perlen-Shop fuellen shop/profil-seite.js, bibliothek.js und perlenshop.js.
        setzeMeta("description", t.profilBeschreibung);
        const S = window.MIWALE_PROFIL_SEITEN || {};
        const platz = app.querySelector("[data-profilseite]");
        if (ort.seite === "bibliothek" && S.bibliothek) S.bibliothek(platz, zustand.sprache, ort.id);
        else if (ort.seite === "perlen" && S.perlen) S.perlen(platz, zustand.sprache);
        else if (S.profil) S.profil(platz, zustand.sprache, ort.seite === "nutzer" ? ort.name : null);
      } else if (studio) {
        setzeMeta("description", t.studioBeschreibung);
        if (window.MIWALE_STUDIO) window.MIWALE_STUDIO.einbauen(app.querySelector("[data-studio]"), zustand.sprache, { id: ort.id });
      } else if (datenschutz) {
        setzeMeta("description", t.datenschutz);
        if (window.MIWALE_DATENSCHUTZ) window.MIWALE_DATENSCHUTZ.einbauen(app.querySelector("[data-datenschutz]"), zustand.sprache);
      } else {
        setzeMeta("description", START_BESCHREIBUNG);
        zeigeHighlight(zustand.highlight, true);
        zeigeReiheSeite(zustand.reiheSeite, true);
        zeigeVorschau(zustand.vorschau || (sortiert(zustand.sortierung)[0] || {}).id);
        starteHighlightTimer();
      }
      if (seitenwechsel) window.scrollTo(0, 0);
    }

    const fenster = app.querySelector("[data-fenster]");
    const offen = fenster.querySelector("[data-spielfenster]");
    // Auch wenn die Seite beim Wechsel neu gebaut wurde (Zurueck aus dem Spielfenster
    // auf die Startseite): ohne offenes Spielfenster zaehlt keine Spielzeit.
    if (!(sp && ort.spielt) && window.MIWALE_PROFIL_UI) window.MIWALE_PROFIL_UI.spielEnde();
    if (sp && ort.spielt) {
      if (!offen) {
        fenster.innerHTML = spielFenster(sp);
        document.documentElement.classList.add("sp-gesperrt");
        if (!STARTART) spielZaehlen(sp);
        pausiereVideos(true);
        const zu = fenster.querySelector("[data-spiel-start]") || fenster.querySelector("[data-schliessen]");
        if (zu) zu.focus();
      }
    } else if (offen) {
      if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) { /* egal */ } }
      fenster.innerHTML = "";
      document.documentElement.classList.remove("sp-gesperrt");
      if (window.MIWALE_PROFIL_UI) window.MIWALE_PROFIL_UI.spielEnde();
      pausiereVideos(false);
    }
    const vollbild = fenster.querySelector("[data-vollbild]");
    if (vollbild && !(document.fullscreenEnabled && fenster.firstElementChild.requestFullscreen)) vollbild.hidden = true;
    verlaufAktualisieren();
  }

  function setzeMeta(name, inhalt) {
    const el = document.querySelector('meta[name="' + name + '"]');
    if (el) el.setAttribute("content", inhalt);
  }

  function pausiereVideos(pause) {
    app.querySelectorAll("main video").forEach((v) => {
      if (pause) v.pause();
      else if (v.autoplay) v.play().catch(() => {});
    });
  }

  function zeigeHighlight(i, sofort) {
    const buehne = app.querySelector("[data-highlight-buehne]");
    if (!buehne || !HIGHLIGHTS.length) return;
    if (!sofort && i !== zustand.highlight) klang("wisch", i - zustand.highlight);
    zustand.highlight = (i + HIGHLIGHTS.length) % HIGHLIGHTS.length;
    const neu = document.createElement("div");
    neu.className = "sp-highlight__folie" + (sofort ? "" : " sp-highlight__folie--rein");
    neu.innerHTML = highlightHtml(HIGHLIGHTS[zustand.highlight]);
    buehne.replaceChildren(neu);
    app.querySelectorAll("[data-highlight-ziel]").forEach((b, k) => b.setAttribute("aria-current", String(k === zustand.highlight)));
    app.querySelectorAll("[data-highlight-nachbar]").forEach((b) => {
      const n = HIGHLIGHTS[(zustand.highlight + Number(b.dataset.highlightNachbar) + HIGHLIGHTS.length) % HIGHLIGHTS.length];
      b.querySelector("img").src = n.bild;
      b.title = n.name;
    });
  }

  function starteHighlightTimer() {
    clearInterval(highlightTimer);
    if (WENIG_BEWEGUNG.matches) return;
    highlightTimer = setInterval(() => {
      const box = app.querySelector("[data-highlight]");
      if (!box || document.hidden || box.matches(":hover") || box.contains(document.activeElement)) return;
      if (app.querySelector("[data-spielfenster]")) return;
      zeigeHighlight(zustand.highlight + 1);
    }, 9000);
  }

  function zeigeReiheSeite(i, sofort) {
    const band = app.querySelector("[data-reihe-band]");
    if (!band) return;
    const n = band.children.length;
    const vorher = zustand.reiheSeite;
    zustand.reiheSeite = Math.max(0, Math.min(n - 1, i));
    if (!sofort && zustand.reiheSeite !== vorher) klang("wisch", zustand.reiheSeite - vorher);
    // Um ganze Seiten schieben, in Pixeln. Die Seiten sind um einen Guckstreifen
    // schmaler als das Fenster; der wandert mit: auf der ersten Seite liegt er
    // rechts (dort schaut die naechste herein, dort sitzt der Pfeil), auf der
    // letzten links, dazwischen anteilig. Das Fenster bleibt dabei gleich gross.
    const seiten = Array.from(band.children);
    const reihe = app.querySelector("[data-reihe]");
    const fenster = reihe.querySelector(".sp-reihe__fenster");
    const guck = parseFloat(getComputedStyle(reihe).getPropertyValue("--sp-reihe-guck")) || 0;
    const links = n > 1 ? guck * zustand.reiheSeite / (n - 1) : 0;
    band.style.transform = "translateX(" + (links - seiten[zustand.reiheSeite].offsetLeft) + "px)";
    fenster.style.setProperty("--guck-links", links + "px");
    fenster.style.setProperty("--guck-rechts", (guck - links) + "px");
    // Nur seitenweise (breiter Schirm) sind die anderen Seiten versteckt; am
    // Handy ist die Reihe eine Wischleiste, dort bleibt alles erreichbar.
    const seitenweise = SEITENWEISE.matches;
    seiten.forEach((s, k) => { s.inert = seitenweise && k !== zustand.reiheSeite; s.classList.toggle("sp-reihe__seite--an", k === zustand.reiheSeite); });
    // Nur der Pfeil, in dessen Richtung es weitergeht.
    reihe.querySelector('[data-reihe-schritt="-1"]').hidden = zustand.reiheSeite === 0;
    reihe.querySelector('[data-reihe-schritt="1"]').hidden = zustand.reiheSeite >= n - 1;
    app.querySelector("[data-reihe-punkte]").innerHTML = n > 1 ? Array.from({ length: n }, (_, k) =>
      '<button type="button" data-reihe-ziel="' + k + '" aria-label="' + esc(t.seite(k + 1, n)) + '" aria-current="' + (k === zustand.reiheSeite) + '"></button>').join("") : "";
  }

  function zeigeVorschau(id) {
    const box = app.querySelector("[data-vorschau]");
    const sp = PER_ID.get(id);
    if (!box || !sp || box.dataset.id === id) return;
    zustand.vorschau = id;
    box.dataset.id = id;
    box.innerHTML = vorschauHtml(sp);
    app.querySelectorAll("[data-vorschau-id]").forEach((z) => z.classList.toggle("sp-zeile--an", z.dataset.vorschauId === id));
  }

  function zeigeMedium(i) {
    const ort = adresse();
    // In der Vorschau des Studios zeigt die Galerie den Entwurf.
    const sp = ort.seite === "studio" ? vorschauSpiel : PER_ID.get(ort.id);
    const buehne = app.querySelector("[data-galerie-buehne]");
    if (!sp || !buehne) return;
    const alle = medien(sp);
    zustand.medium = (i + alle.length) % alle.length;
    const alt = buehne.querySelector(".sp-galerie__medium");
    const tmp = document.createElement("div");
    tmp.innerHTML = mediumHtml(alle[zustand.medium], "sp-galerie__medium", true);
    alt.replaceWith(tmp.firstChild);
    app.querySelectorAll("[data-medium]").forEach((b) => {
      const an = Number(b.dataset.medium) === zustand.medium;
      b.setAttribute("aria-pressed", String(an));
      if (an) b.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  // ---- Ereignisse ------------------------------------------------------------------------

  // art "tab": neuer Browser-Tab. Sonst ein eigenes Fenster ueber den ganzen
  // Bildschirm; am Handy das Spielfenster hier, gleich im Vollbild.
  function spielStarten(id, art) {
    const sp = PER_ID.get(id);
    if (!sp) return;
    // Noch nicht erschienen: zur Spielseite mit dem Datum.
    if (sp.demnaechst) { geheZu({ seite: "spiel", id, spielt: false }); return; }
    if (sp.neuerTab) { window.open(spielAdresse(sp), "_blank", "noopener"); return; }
    if (art === "tab" || (EIGENE_FENSTER && !STARTART)) {
      const url = pfad({ seite: "spiel", id, spielt: true }) + "?startart=" + (art === "tab" ? "tab" : "fenster");
      if (art === "tab") { const tab = window.open(url, "_blank"); if (tab) { spielTabs.add(tab); return; } }
      else {
        // Laeuft es schon, nur nach vorn holen: neu laden wuerde das Spiel abbrechen.
        const offen = spielFensterOffen.get(id);
        if (offen && !offen.closed) { offen.focus(); return; }
        const s = window.screen;
        const w = window.open(url, "_blank", "popup=yes,left=" + (s.availLeft || 0) + ",top=" + (s.availTop || 0) + ",width=" + s.availWidth + ",height=" + s.availHeight);
        if (w) { spielFensterOffen.set(id, w); return; }
      }
      // Vom Browser blockiert: dann eben hier.
    }
    geheZu({ seite: "spiel", id, spielt: true });
    vollbildAn();
  }

  // Vom Formular zurueck zur Liste der Game Requests: wie beim Spielfenster
  // ueber den Verlauf, wenn die Seite den Eintrag selbst angelegt hat.
  function ideenZurueck() {
    if (zustand.eigeneEintraege > 0) { try { history.back(); return; } catch (e) { /* dann ersetzen */ } }
    geheZu({ seite: "ideen", neu: false }, true);
  }

  function spielSchliessen() {
    const ort = adresse();
    if (STARTART) {
      window.close();
      // Laesst sich der Tab nicht schliessen (Adresse von Hand geoeffnet): zur Spielseite.
      setTimeout(() => { if (!window.closed) location.replace("/games/" + ort.id); }, 200);
      return;
    }
    if (zustand.eigeneEintraege > 0) { try { history.back(); return; } catch (e) { /* dann ersetzen */ } }
    geheZu({ seite: "spiel", id: ort.id, spielt: false }, true);
  }

  app.addEventListener("click", (e) => {
    const ziel = e.target.closest("button, a");
    if (!ziel) return;
    const d = ziel.dataset;

    if ("spielen" in d) {
      // Links (Bibliothek, Profil) oeffnen mit Strg/Cmd weiter selbst einen Tab.
      if (ziel.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
      e.preventDefault();
      spielStarten(d.spielen, d.startart);
      return;
    }
    if ("spielStart" in d) { startBildWeg(); return; }
    if (d.verlauf) { history.go(Number(d.verlauf)); return; }
    if ("neuLaden" in d) { location.reload(); return; }
    if ("schliessen" in d) { spielSchliessen(); return; }
    if ("vollbild" in d) {
      const f = app.querySelector("[data-spielfenster]");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (f && f.querySelector("[data-spiel-start]")) startBildWeg();
      else vollbildAn();
      return;
    }
    if (d.sprache) {
      zustand.sprache = d.sprache;
      try { localStorage.setItem(SPRACH_SCHLUESSEL, d.sprache); } catch (err) { /* nur fuer diesen Besuch */ }
      zeichne();
      return;
    }
    if (d.highlightSchritt) { zeigeHighlight(zustand.highlight + Number(d.highlightSchritt)); starteHighlightTimer(); return; }
    if (d.highlightZiel) { zeigeHighlight(Number(d.highlightZiel)); starteHighlightTimer(); return; }
    if (d.highlightNachbar) { zeigeHighlight(zustand.highlight + Number(d.highlightNachbar)); starteHighlightTimer(); return; }
    if (d.reiheSchritt) { zeigeReiheSeite(zustand.reiheSeite + Number(d.reiheSchritt)); return; }
    if (d.reiheZiel) { zeigeReiheSeite(Number(d.reiheZiel)); return; }
    if (d.sortierung) {
      zustand.sortierung = d.sortierung;
      app.querySelector("[data-liste]").innerHTML = listeZeilen();
      app.querySelectorAll("[data-sortierung]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sortierung === d.sortierung)));
      const box = app.querySelector("[data-vorschau]");
      if (box) delete box.dataset.id;
      zeigeVorschau(zustand.vorschau);
      return;
    }
    if (d.medium) { zeigeMedium(Number(d.medium)); return; }
    if (d.mediumSchritt) { zeigeMedium(zustand.medium + Number(d.mediumSchritt)); return; }
    if (d.zeigeBild) { e.preventDefault(); return; }

    // Interne Links ohne Neuladen; Strg/Cmd-Klick oeffnet weiter einen Tab.
    if (ziel.tagName === "A" && "link" in d && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      history.pushState(null, "", ziel.getAttribute("href") + location.search);
      zustand.eigeneEintraege++;
      zeichne();
    }
  });

  // Ein leiser Klick, wenn die Maus auf eine Karte kommt — nur beim Betreten,
  // nicht bei jeder Bewegung innerhalb. Am Handy gibt es kein Ueberfahren.
  const KARTEN = ".sp-karte, .sp-zeile, .sp-highlight__nachbar, .sp-aehnlich, .sp-suche__treffer";
  app.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const karte = e.target.closest(KARTEN);
    if (karte && !karte.contains(e.relatedTarget)) klang("hover");
  });

  // Highlight: Ueberfahren eines Screenshots zeigt ihn gross, wie bei Steam.
  app.addEventListener("pointerover", (e) => {
    const bild = e.target.closest("[data-zeige-bild]");
    const karte = e.target.closest(".sp-highlight__karte");
    if (karte) {
      const wechsel = karte.querySelector(".sp-highlight__wechsel");
      if (bild) { wechsel.src = bild.dataset.zeigeBild; wechsel.hidden = false; }
      else if (!e.target.closest(".sp-highlight__bilder")) wechsel.hidden = true;
    }
    const zeile = e.target.closest("[data-vorschau-id]");
    if (zeile) zeigeVorschau(zeile.dataset.vorschauId);
  });
  app.addEventListener("pointerout", (e) => {
    const bilder = e.target.closest(".sp-highlight__bilder");
    if (bilder && !bilder.contains(e.relatedTarget)) {
      const w = bilder.closest(".sp-highlight__karte").querySelector(".sp-highlight__wechsel");
      if (w) w.hidden = true;
    }
  });
  app.addEventListener("focusin", (e) => {
    const zeile = e.target.closest("[data-vorschau-id]");
    if (zeile) zeigeVorschau(zeile.dataset.vorschauId);
  });

  // ---- Suche in der Kopfzeile -------------------------------------------------------
  // Trifft auf Name, Tags und Kurztext. Was mit dem Namen beginnt, steht vorn.
  function sucheTreffer(frage) {
    const q = frage.trim().toLowerCase();
    if (!q) return [];
    return SPIELE.map((sp, i) => {
      const tx = text(sp);
      const name = sp.name.toLowerCase();
      let rang = 0;
      if (name.startsWith(q)) rang = 3;
      else if (name.includes(q)) rang = 2;
      else if ((tx.tags || []).some((x) => x.toLowerCase().includes(q))) rang = 1;
      else if ((tx.kurz || "").toLowerCase().includes(q)) rang = .5;
      return { sp, i, rang };
    }).filter((x) => x.rang).sort((a, b) => b.rang - a.rang || a.i - b.i).map((x) => x.sp).slice(0, 6);
  }

  function sucheZeigen(feld) {
    const liste = feld.parentElement.querySelector("[data-suche-liste]");
    const q = feld.value;
    if (!q.trim()) { liste.hidden = true; feld.setAttribute("aria-expanded", "false"); return; }
    const treffer = sucheTreffer(q);
    liste.innerHTML = treffer.length ? treffer.map((sp, k) =>
      '<a class="sp-suche__treffer" role="option" href="' + spielHref(sp) + '" data-link aria-selected="' + (k === 0) + '">' +
        '<img src="' + esc(sp.bild) + '" alt=""><span><span class="sp-suche__name">' + esc(sp.name) + '</span><span class="sp-suche__tags">' + esc((text(sp).tags || []).slice(0, 3).join(", ")) + "</span></span></a>").join("")
      : '<p class="sp-suche__leer">' + esc(t.sucheLeer) + "</p>";
    liste.hidden = false;
    feld.setAttribute("aria-expanded", "true");
  }

  app.addEventListener("input", (e) => {
    if (e.target.matches("[data-suche-feld]")) sucheZeigen(e.target);
  });
  app.addEventListener("submit", (e) => {
    if (!e.target.matches("[data-suche]")) return;
    e.preventDefault();
    const gewaehlt = e.target.querySelector('[role="option"][aria-selected="true"]') || e.target.querySelector('[role="option"]');
    if (gewaehlt) gewaehlt.click();
  });
  app.addEventListener("keydown", (e) => {
    if (!e.target.matches("[data-suche-feld]")) return;
    const optionen = Array.from(e.target.parentElement.querySelectorAll('[role="option"]'));
    if (e.key === "Escape") { e.target.value = ""; sucheZeigen(e.target); return; }
    if (!optionen.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const i = optionen.findIndex((o) => o.getAttribute("aria-selected") === "true");
    const neu = (i + (e.key === "ArrowDown" ? 1 : -1) + optionen.length) % optionen.length;
    optionen.forEach((o, k) => o.setAttribute("aria-selected", String(k === neu)));
  });
  app.addEventListener("focusout", (e) => {
    const form = e.target.closest("[data-suche]");
    if (form && !form.contains(e.relatedTarget)) {
      const liste = form.querySelector("[data-suche-liste]");
      if (liste) liste.hidden = true;
    }
  });
  app.addEventListener("focusin", (e) => {
    if (e.target.matches("[data-suche-feld]")) sucheZeigen(e.target);
  });

  // Hoechstens einmal je Bild: zeigeReiheSeite misst das Layout, und resize
  // feuert beim Ziehen am Fenster viele Male pro Bild.
  let reiheMessen = 0;
  window.addEventListener("resize", () => {
    if (!SEITENWEISE.matches || reiheMessen) return;
    reiheMessen = requestAnimationFrame(() => { reiheMessen = 0; zeigeReiheSeite(zustand.reiheSeite, true); });
  });
  // Sobald feststeht, ob Anmelden eingerichtet ist, die Konto-Reiter zeigen oder verbergen.
  function kontoReiter() {
    const an = !!(window.MIWALE_IDENTITAET && window.MIWALE_IDENTITAET.kontenAktiv());
    app.querySelectorAll("[data-nur-konten]").forEach((a) => { a.hidden = !an; });
  }
  window.addEventListener("miwale-konto", kontoReiter);

  window.addEventListener("popstate", () => {
    zustand.eigeneEintraege = Math.max(0, zustand.eigeneEintraege - 1);
    zeichne();
  });
  window.addEventListener("keydown", (e) => {
    if (!app.querySelector("[data-spielfenster]")) return;
    // Eigenes Fenster und Tab: Esc beendet nur das Vollbild, nie das Spiel.
    // Vor dem Start legt jede Taste los (Tab und Enter bedienen die Knoepfe).
    if (STARTART) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(Escape|Tab|Enter| |Shift|F\d+)$/.test(e.key)) return;
      if (app.querySelector("[data-spiel-start]")) { e.preventDefault(); startBildWeg(); }
      return;
    }
    if (e.key === "Escape" && !document.fullscreenElement) spielSchliessen();
  });
  // Zurueck aus einem geschlossenen Spiel: dort lief die Spielzeit weiter, also neu holen.
  // Kurz warten: der Fokus kommt oft, bevor das Fenster als geschlossen gilt.
  window.addEventListener("focus", () => setTimeout(() => {
    let zu = false;
    for (const [id, w] of spielFensterOffen) if (w.closed) { spielFensterOffen.delete(id); zu = true; }
    for (const w of spielTabs) if (w.closed) { spielTabs.delete(w); zu = true; }
    if (zu && window.MIWALE_PROFIL_UI) window.MIWALE_PROFIL_UI.laden();
  }, 500));
  SEITENWEISE.addEventListener("change", () => zeigeReiheSeite(zustand.reiheSeite, true));
  document.addEventListener("fullscreenchange", () => {
    const txt = app.querySelector("[data-vollbild-text]");
    if (txt) txt.textContent = document.fullscreenElement ? t.vollbildAus : t.vollbild;
    ausstiegZeigen();
  });

  // Fuer das Studio (shop/studio.js): die Vorschau zeigt den Entwurf mit derselben
  // Spielseite, und Wechsel innerhalb der Seite laufen ueber denselben Verlauf.
  let vorschauSpiel = null;
  window.MIWALE_SHOP = {
    spielSeiteHtml(sp, sprache) {
      zustand.sprache = sprache === "de" ? "de" : "en";
      t = TEXTE[zustand.sprache];
      if (!vorschauSpiel || vorschauSpiel.id !== sp.id) zustand.medium = 0;
      vorschauSpiel = sp;
      return spielSeite(sp, true);
    },
    hinweisText: (schluessel, sprache) => (TEXTE[sprache] || TEXTE.en).hinweise[schluessel] || schluessel,
    gehe(href, ersetzen) {
      try {
        if (ersetzen) history.replaceState(null, "", href + location.search);
        else { history.pushState(null, "", href + location.search); zustand.eigeneEintraege++; }
      } catch (e) { /* ohne Verlauf */ }
      zeichne();
    }
  };

  // Start: alte Doppelkreuz-Links und unbekannte Spiele auf die kurze Form bringen.
  const anfang = adresse();
  // Im Studio merkt sich das Doppelkreuz den Schritt (#grafiken); das bleibt.
  try { history.replaceState(null, "", pfad(anfang) + location.search + (anfang.seite === "studio" ? location.hash : "")); } catch (e) { /* egal */ }
  zeichne();
})();
