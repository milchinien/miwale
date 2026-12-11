// Reiter „Analyse“ der Verwaltung (server/analyse.mjs, docs/analyse-plan.md).
// Zeichnet den Bericht der anonymen Zaehlung: Kacheln, Verlauf je Tag, Spiele mit
// Dauer-Verteilung, Seiten, Wege, Herkunft, Geraete, Uhrzeiten, Suche und live.
// Diagramme sind schlichtes SVG, damit die Verwaltung ohne fremde Bibliothek
// auskommt. Alles kommt per textContent ins DOM.
(() => {
  "use strict";
  const API = "/api/analyse/admin/";
  const SVG = "http://www.w3.org/2000/svg";
  const EIMER = ["0–10 s", "10–30 s", "30–60 s", "1–3 min", "3–5 min", "5–10 min", "10–20 min", "20–30 min", "30–60 min", "1–2 h", "> 2 h"];
  const ZEITRAEUME = [["1", "Heute"], ["7", "7 Tage"], ["30", "30 Tage"], ["90", "90 Tage"], ["365", "1 Jahr"]];
  const WTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

  let h = null;        // Hilfen aus verwaltung.js: el, rufen, toast
  let ziel = null;
  let tage = "30";
  let daten = null;
  let offenesSpiel = null;
  let liveTimer = 0;
  let namen = new Map();

  const zahl = (n) => Number(n || 0).toLocaleString("de-DE");
  const prozent = (x) => (x == null ? "–" : Math.round(x * 100) + " %");
  function dauer(sek) {
    sek = Math.round(sek || 0);
    if (sek < 60) return sek + " s";
    if (sek < 3600) return Math.floor(sek / 60) + " min " + String(sek % 60).padStart(2, "0") + " s";
    const std = Math.floor(sek / 3600);
    return std >= 100 ? zahl(std) + " h" : std + " h " + String(Math.floor((sek % 3600) / 60)).padStart(2, "0") + " min";
  }
  const spielName = (id) => namen.get(id) || id;

  function svg(tag, attrs = {}, ...kinder) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    for (const k of kinder) if (k != null) e.append(k);
    return e;
  }

  // ---- Diagramme ----
  // Linien (mehrere Reihen) ueber den Tagen.
  function linien(reihen, beschriftung) {
    const B = 760, H = 220, L = 44, R = 12, O = 12, U = 28;
    const n = beschriftung.length;
    const max = Math.max(1, ...reihen.flatMap((r) => r.werte));
    const x = (i) => L + (n <= 1 ? (B - L - R) / 2 : (i * (B - L - R)) / (n - 1));
    const y = (v) => O + (H - O - U) * (1 - v / max);
    const g = svg("svg", { viewBox: "0 0 " + B + " " + H, class: "an-diagramm", role: "img" });
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      g.append(svg("line", { x1: L, x2: B - R, y1: y(v), y2: y(v), class: "an-gitter" }));
      g.append(svg("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "an-achse" }, document.createTextNode(Math.round(v).toLocaleString("de-DE"))));
    }
    const schritt = Math.max(1, Math.ceil(n / 8));
    beschriftung.forEach((t, i) => {
      // Das letzte Datum nur, wenn es dem vorigen nicht zu nahe kommt.
      if (i % schritt === 0 || (i === n - 1 && (n - 1) % schritt >= schritt / 2)) g.append(svg("text", { x: x(i), y: H - 8, "text-anchor": "middle", class: "an-achse" }, document.createTextNode(t)));
    });
    for (const r of reihen) {
      const punkte = r.werte.map((v, i) => x(i) + "," + y(v)).join(" ");
      g.append(svg("polyline", { points: punkte, fill: "none", stroke: r.farbe, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      r.werte.forEach((v, i) => {
        const c = svg("circle", { cx: x(i), cy: y(v), r: n > 60 ? 0 : 3, fill: r.farbe });
        c.append(svg("title", {}, document.createTextNode(r.name + " · " + beschriftung[i] + ": " + v.toLocaleString("de-DE"))));
        g.append(c);
      });
    }
    return g;
  }

  // Senkrechte Balken (Histogramm, Stunden).
  function balken(werte, beschriftung, farbe, format = zahl) {
    const B = 760, H = 200, L = 8, R = 8, O = 18, U = 30;
    const max = Math.max(1, ...werte);
    const breite = (B - L - R) / werte.length;
    const g = svg("svg", { viewBox: "0 0 " + B + " " + H, class: "an-diagramm", role: "img" });
    werte.forEach((v, i) => {
      const hoehe = ((H - O - U) * v) / max;
      const r = svg("rect", { x: L + i * breite + 2, y: H - U - hoehe, width: Math.max(1, breite - 4), height: hoehe, rx: 3, fill: farbe });
      r.append(svg("title", {}, document.createTextNode(beschriftung[i] + ": " + format(v))));
      g.append(r);
      if (v && breite >= 44) g.append(svg("text", { x: L + i * breite + breite / 2, y: H - U - hoehe - 4, "text-anchor": "middle", class: "an-achse" }, document.createTextNode(format(v))));
      if (werte.length <= 12 || i % Math.ceil(werte.length / 12) === 0) g.append(svg("text", { x: L + i * breite + breite / 2, y: H - 10, "text-anchor": "middle", class: "an-achse" }, document.createTextNode(beschriftung[i])));
    });
    return g;
  }

  // Waagrechte Balkenliste: [{ name, n }]
  function balkenListe(liste, { format = zahl, leer = "Noch keine Daten." } = {}) {
    const { el } = h;
    if (!liste.length) return el("p", { class: "klein" }, leer);
    const max = Math.max(1, ...liste.map((x) => x.n));
    return el("div", { class: "an-balken" }, ...liste.map((x) =>
      el("div", { class: "an-balken__zeile" },
        el("span", { class: "an-balken__name", title: x.name }, x.name),
        el("span", { class: "an-balken__spur" }, el("span", { class: "an-balken__fuell", style: "width:" + Math.max(1, (x.n / max) * 100) + "%" })),
        el("span", { class: "an-balken__zahl" }, format(x.n)))));
  }

  function tabelle(kopf, zeilen, { klick } = {}) {
    const { el } = h;
    if (!zeilen.length) return el("p", { class: "klein" }, "Noch keine Daten.");
    return el("div", { class: "an-tabelle-rahmen" },
      el("table", { class: "an-tabelle" },
        el("thead", {}, el("tr", {}, ...kopf.map((k, i) => el("th", { class: i ? "zahl" : null }, k)))),
        el("tbody", {}, ...zeilen.map((z, zi) => el("tr", klick ? { class: "klickbar", tabindex: "0", on: { click: () => klick(zi), keydown: (e) => { if (e.key === "Enter") klick(zi); } } } : {},
          ...z.map((zelle, i) => el("td", { class: i ? "zahl" : null }, zelle)))))));
  }

  // Woche x Stunde als Waermebild.
  function waermebild(matrix) {
    const { el } = h;
    const max = Math.max(1, ...matrix.flat());
    const gitter = el("div", { class: "an-waerme" });
    gitter.append(el("span", {}));
    for (let s = 0; s < 24; s++) gitter.append(el("span", { class: "an-waerme__kopf" }, s % 3 === 0 ? String(s) : ""));
    matrix.forEach((zeile, w) => {
      gitter.append(el("span", { class: "an-waerme__kopf" }, WTAGE[w]));
      zeile.forEach((v, s) => gitter.append(el("span", {
        class: "an-waerme__feld", title: WTAGE[w] + " " + s + "–" + (s + 1) + " Uhr: " + zahl(v) + " Sitzungen",
        style: "background: rgba(127,224,238," + (v ? 0.12 + 0.88 * (v / max) : 0.04).toFixed(2) + ")"
      })));
    });
    return gitter;
  }

  function karte(titel, untertitel, ...inhalt) {
    const { el } = h;
    return el("section", { class: "karte" }, el("div", {}, el("h2", {}, titel), untertitel ? el("p", { class: "klein" }, untertitel) : null), ...inhalt);
  }

  // ---- Herunterladen ----
  function herunterladen(name, inhalt, typ) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
    a.download = name;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function csv(zeilen) {
    return zeilen.map((z) => z.map((v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(";")).join("\n");
  }

  // ---- Zeichnen ----
  function zeichnen() {
    const { el } = h;
    const d = daten;
    const k = d.kacheln;
    const tageListe = d.proTag.map((t) => t.tag.slice(8, 10) + "." + t.tag.slice(5, 7) + ".");

    const kopf = el("div", { class: "zeile zwischen" },
      el("div", { class: "zeile an-zeitraum", role: "group", "aria-label": "Zeitraum" },
        ...ZEITRAEUME.map(([w, name]) => el("button", {
          type: "button", class: "klein-knopf" + (w === tage ? " an-an" : ""), "aria-pressed": String(w === tage),
          on: { click: () => { tage = w; laden(); } }
        }, name))),
      el("div", { class: "zeile" },
        el("span", { class: "klein" }, d.von === d.bis ? d.von : d.von + " bis " + d.bis),
        el("button", { type: "button", class: "klein-knopf", on: { click: () => herunterladen("miwale-analyse-" + d.von + "-" + d.bis + ".json", JSON.stringify(d, null, 2), "application/json") } }, "JSON"),
        el("button", { type: "button", class: "klein-knopf", on: { click: () => herunterladen("miwale-spiele-" + d.von + "-" + d.bis + ".csv", csv([
          ["Spiel", "Seitenaufrufe", "Starts", "Spieler", "Spielzeit (s)", "Median (s)", "P25", "P75", "P90", "Mittel (s)", "unter 1 min", "Vollbild"],
          ...d.spiele.map((s) => [spielName(s.spiel), s.seitenAufrufe, s.starts, s.spieler, s.dauer.summe, s.dauer.median, s.dauer.p25, s.dauer.p75, s.dauer.p90, s.dauer.mittel, prozent(s.unterMinute), prozent(s.vollbild)])
        ]), "text/csv;charset=utf-8") } }, "CSV Spiele"),
        el("button", { type: "button", class: "klein-knopf", on: { click: laden } }, "Neu laden")));

    const wert = (titel, v, hilfe) => el("div", { class: "wert", title: hilfe || null }, el("span", { class: "klein" }, titel), el("b", { class: "an-gross" }, v));
    const kacheln = el("div", { class: "werte" },
      wert("Besucher", zahl(k.besucher), "Summe der Besucher je Tag. Ohne Einwilligung erkennt die Zählung niemanden über Tage wieder."),
      wert("Sitzungen", zahl(k.sitzungen)),
      wert("Seitenaufrufe", zahl(k.aufrufe)),
      wert("Seiten je Sitzung", String(k.seitenProSitzung).replace(".", ",")),
      wert("Spielstarts", zahl(k.starts)),
      wert("Spieler", zahl(k.spieler), "Besucher, die ein Spiel geöffnet haben (je Tag gezählt)."),
      wert("Spielzeit gesamt", dauer(k.spielSek)),
      wert("Sitzungsdauer (Median)", dauer(k.sitzungMedian), "Aktive Zeit: Tab sichtbar und in den letzten 2 Minuten benutzt oder ein Spiel offen."),
      wert("Absprungrate", prozent(k.absprung), "Sitzungen mit nur einer Seite und ohne Spiel."));

    const verlauf = karte("Verlauf", "Besucher, Spieler und Sitzungen je Tag",
      linien([
        { name: "Besucher", farbe: "#7FE0EE", werte: d.proTag.map((t) => t.besucher) },
        { name: "Sitzungen", farbe: "#B49BFF", werte: d.proTag.map((t) => t.sitzungen) },
        { name: "Spieler", farbe: "#9BE7B4", werte: d.proTag.map((t) => t.spieler) }
      ], tageListe),
      el("div", { class: "zeile klein" }, el("span", { class: "an-punkt", style: "background:#7FE0EE" }), "Besucher", el("span", { class: "an-punkt", style: "background:#B49BFF" }), "Sitzungen", el("span", { class: "an-punkt", style: "background:#9BE7B4" }), "Spieler"));
    const spielzeit = karte("Spielzeit je Tag", "Summe aller Spiele, in Minuten",
      balken(d.proTag.map((t) => Math.round(t.spielSek / 60)), tageListe, "#9BE7B4", (v) => zahl(v) + " min"));

    // Spiele
    const spieleZeilen = d.spiele.map((s) => [
      spielName(s.spiel), zahl(s.seitenAufrufe), zahl(s.starts), prozent(s.startQuote), zahl(s.spieler), dauer(s.dauer.summe),
      dauer(s.dauer.median), dauer(s.dauer.p25) + " – " + dauer(s.dauer.p75), dauer(s.dauer.p90), dauer(s.dauer.mittel), prozent(s.unterMinute)
    ]);
    const spiele = karte("Spiele", "Klick auf ein Spiel zeigt die Verteilung der Spieldauer und die Uhrzeiten. „Start-Quote“: Starts je Besuch der Spielseite.",
      tabelle(["Spiel", "Seite besucht", "Starts", "Start-Quote", "Spieler", "Spielzeit", "Median", "P25 – P75", "P90", "Mittel", "< 1 min"], spieleZeilen,
        { klick: (i) => { offenesSpiel = d.spiele[i].spiel; zeichnen(); document.getElementById("an-spiel")?.scrollIntoView({ behavior: "smooth", block: "start" }); } }));
    const sp = d.spiele.find((s) => s.spiel === offenesSpiel);
    const spielDetail = sp ? el("section", { class: "karte", id: "an-spiel" },
      el("div", { class: "zeile zwischen" }, el("h2", {}, spielName(sp.spiel)), el("button", { type: "button", class: "klein-knopf", on: { click: () => { offenesSpiel = null; zeichnen(); } } }, "Schließen")),
      el("div", { class: "werte" },
        wert("Starts", zahl(sp.starts)), wert("Spieler", zahl(sp.spieler)), wert("Median", dauer(sp.dauer.median)),
        wert("P90", dauer(sp.dauer.p90)), wert("Mittel", dauer(sp.dauer.mittel)), wert("Unter 1 min", prozent(sp.unterMinute)), wert("Vollbild", prozent(sp.vollbild))),
      el("h3", {}, "Wie lange wird gespielt?"),
      balken(sp.dauer.histogramm, EIMER, "#7FE0EE"),
      el("h3", {}, "Wann wird gestartet? (Uhrzeit)"),
      balken(sp.stunden, sp.stunden.map((_, i) => String(i)), "#B49BFF")) : null;

    const sitzungsDauer = karte("Sitzungsdauer", "Verteilung der aktiven Zeit je Sitzung · Median " + dauer(d.sitzungsDauer.median) + " · P75 " + dauer(d.sitzungsDauer.p75) + " · P90 " + dauer(d.sitzungsDauer.p90),
      balken(d.sitzungsDauer.histogramm, EIMER, "#B49BFF"));

    const seiten = karte("Seiten", "Aktive Zeit als Median, Scrolltiefe im Mittel",
      tabelle(["Seite", "Aufrufe", "Aktive Zeit", "Scroll", "Einstiege", "Ausstiege"],
        d.seiten.map((s) => [s.pfad, zahl(s.aufrufe), dauer(s.aktivMedian), s.scrollMittel + " %", zahl(s.einstiege), zahl(s.ausstiege)])));

    const wege = karte("Wege", "Von welcher Seite die Leute auf welche wechseln (häufigste zuerst)",
      balkenListe(d.uebergaenge.map((u) => ({ name: u.von + "  →  " + u.nach, n: u.n }))));

    const herkunft = el("div", { class: "spalten" },
      karte("Herkunft", "Erste Seite einer Sitzung: woher kam der Besuch?", balkenListe(d.quellen)),
      karte("Kampagnen", "?utm_source= oder ?ref= im Link", balkenListe(d.kampagnen, { leer: "Keine Kampagnen-Links benutzt." })),
      karte("Geräte", null, balkenListe(d.geraete)),
      karte("Sprachen", "Sprache des Browsers", balkenListe(d.sprachen)));

    const uhrzeiten = karte("Wann sind die Leute da?", "Beginn der Sitzungen nach Wochentag und Uhrzeit (deutsche Zeit)", waermebild(d.wochenStunden));

    const suche = el("div", { class: "spalten" },
      karte("Suche", "Begriffe mit Treffern", balkenListe(d.suchen.map((s) => ({ name: s.begriff, n: s.n })), { leer: "Noch nichts gesucht." })),
      karte("Suche ohne Treffer", "Wonach gesucht wurde, was es nicht gibt – Ideen für neue Spiele", balkenListe(d.sucheOhneTreffer.map((s) => ({ name: s.begriff, n: s.n })), { leer: "Bisher hat jede Suche etwas gefunden." })));

    const live = el("section", { class: "karte", id: "an-live" }, el("h2", {}, "Live"), el("p", { class: "klein" }, "Lade …"));

    const zaehltMit = (() => { try { return localStorage.getItem("miwale-analyse-aus") === "0"; } catch { return false; } })();
    const geraet = el("div", { class: "hinweis" + (zaehltMit ? "" : " warn") },
      el("div", { class: "zeile zwischen" },
        el("span", {}, zaehltMit
          ? "Dieses Gerät zählt mit: deine eigenen Besuche auf miwale.com erscheinen in der Statistik."
          : "Dieses Gerät zählt nicht mit: Wer in der Verwaltung angemeldet war, wird nicht gezählt, damit deine eigenen Besuche die Zahlen nicht verfälschen."),
        el("button", { type: "button", class: "klein-knopf", on: { click: () => {
          try { localStorage.setItem("miwale-analyse-aus", zaehltMit ? "1" : "0"); } catch { /* egal */ }
          zeichnen();
        } } }, zaehltMit ? "Nicht mehr mitzählen" : "Dieses Gerät mitzählen")));
    const leer = !d.kacheln.aufrufe ? el("div", { class: "hinweis" }, "Im gewählten Zeitraum ist noch nichts gezählt. Die Zählung läuft seit dem 11.12.2026; neue Besuche erscheinen sofort, live in den letzten 5 Minuten.") : null;
    ziel.replaceChildren(...[
      el("p", { class: "klein" }, "Anonyme Zählung ohne Cookies und ohne gespeicherte Kennung. Besucher werden nur innerhalb eines Tages wiedererkannt."),
      geraet, leer,
      kopf, live, kacheln, verlauf, spielzeit, spiele, spielDetail, sitzungsDauer, seiten, wege, herkunft, uhrzeiten, suche].filter(Boolean));
    liveLaden();
  }

  async function liveLaden() {
    const kasten = document.getElementById("an-live");
    if (!kasten || !h) return;
    const { el } = h;
    try {
      const l = await h.rufen("live", { basis: API });
      kasten.replaceChildren(
        el("div", { class: "zeile zwischen" }, el("h2", {}, "Live"), el("span", { class: "klein" }, "letzte 5 Minuten · aktualisiert " + new Date().toLocaleTimeString("de-DE"))),
        el("div", { class: "werte" },
          el("div", { class: "wert" }, el("span", { class: "klein" }, "Gerade auf miwale"), el("b", { class: "an-gross" }, el("span", { class: "an-live-punkt" }), zahl(l.besucher))),
          el("div", { class: "wert" }, el("span", { class: "klein" }, "Spielen gerade"), el("b", { class: "an-gross" }, zahl(l.spielen)))),
        el("div", { class: "spalten" },
          el("div", {}, el("h3", {}, "Seiten"), balkenListe(l.seiten.map((s) => ({ name: s.pfad, n: s.n })), { leer: "Gerade niemand da." })),
          el("div", {}, el("h3", {}, "Spiele"), balkenListe(l.spiele.map((s) => ({ name: spielName(s.spiel), n: s.n })), { leer: "Gerade spielt niemand." }))));
    } catch (e) {
      if (e.message !== "abgemeldet") kasten.replaceChildren(el("h2", {}, "Live"), el("p", { class: "klein fehler" }, "Live-Daten nicht geladen: " + e.message));
    }
  }

  async function laden() {
    const { el } = h;
    if (!daten) ziel.replaceChildren(el("p", { class: "klein" }, "Lade …"));
    try {
      daten = await h.rufen("bericht?tage=" + tage, { basis: API });
      zeichnen();
    } catch (e) {
      if (e.message === "abgemeldet") return;
      const aus = e.message === "analyse-aus";
      ziel.replaceChildren(el("div", { class: "hinweis " + (aus ? "warn" : "fehler") },
        aus ? "Die Analyse ist auf dem Server aus: Node hat kein eingebautes SQLite (node:sqlite, ab Node 22.13). Die übrige Seite läuft normal." : "Bericht nicht geladen: " + e.message));
    }
  }

  window.MIWALE_ANALYSE_ADMIN = {
    async zeigen(element, hilfen) {
      h = hilfen;
      ziel = element;
      if (hilfen.spieleLaden) {
        try {
          await hilfen.spieleLaden();
          namen = new Map((window.MIWALE_SPIELE || []).map((s) => [s.id, s.name]));
        } catch (e) { /* dann Kennungen */ }
      }
      await laden();
      clearInterval(liveTimer);
      liveTimer = setInterval(() => { if (document.visibilityState === "visible" && document.getElementById("an-live")) liveLaden(); }, 15000);
    },
    verlassen() { clearInterval(liveTimer); liveTimer = 0; }
  };
})();
