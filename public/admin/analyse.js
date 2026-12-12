// Reiter „Analyse“ der Verwaltung (server/analyse.mjs, docs/analyse-plan.md).
// Aufbau wie YouTube Studio: oben die wichtigsten Messwerte als Reiter mit grossem
// Verlauf, rechts live und die letzten 48 Stunden, darunter die Top-Spiele und
// die Details (Spiele, Seiten, Wege, Herkunft, Geraete, Uhrzeiten, Suche).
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
  let bilder = new Map();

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

  // ---- YouTube-artige Uebersicht ----
  const komma = (v, st = 1) => Number(v || 0).toLocaleString("de-DE", { maximumFractionDigits: st });
  // Grosse Zahl fuer Zeiten: Sekunden, Minuten oder Stunden wie „11,7 Std.“
  function grossDauer(sek) {
    sek = Math.round(sek || 0);
    if (sek < 60) return sek + " s";
    if (sek < 3600) return Math.floor(sek / 60) + ":" + String(sek % 60).padStart(2, "0") + " min";
    return komma(sek / 3600, sek < 360000 ? 1 : 0) + " Std.";
  }
  // Zahl und Einheit getrennt, damit die Einheit kleiner gesetzt werden kann.
  function mitEinheit(text) {
    const m = /^(.*?)\s(s|min|Std\.)$/.exec(text);
    return m ? [m[1], h.el("span", { class: "an-einheit" }, m[2])] : [text];
  }
  const datumKurz = (iso) => iso.slice(8, 10) + "." + iso.slice(5, 7) + ".";
  const datumLang = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  function schoeneGrenze(v) {
    if (!(v > 0)) return 4;
    const schritt = v / 4, mag = Math.pow(10, Math.floor(Math.log10(schritt)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= schritt) return m * mag * 4;
    return v;
  }

  // Die Reiter der grossen Karte. tag: Wert eines Tages aus proTag.
  const MESSWERTE = [
    { k: "aufrufe", name: "Seitenaufrufe", tag: (t) => t.aufrufe, hilfe: "Jede Seite zählt pro Person und Tag einmal: Hin- und Herwechseln, Neuladen oder ein zweiter Tab zählen nicht doppelt." },
    { k: "besucher", name: "Besucher", tag: (t) => t.besucher, hilfe: "Verschiedene Personen im Zeitraum. Ohne Einwilligung wird eine Person nur innerhalb eines Tages wiedererkannt und zählt an jedem Tag neu." },
    { k: "seitenSek", name: "Zeit auf miwale", zeit: true, tag: (t) => t.seitenSek, hilfe: "Aktive Zeit aller Besucher zusammengerechnet: Tab sichtbar und benutzt oder ein Spiel offen." },
    { k: "sitzungMittel", name: "Ø Zeit pro Besuch", zeit: true, tag: (t) => (t.sitzungen ? Math.round(t.seitenSek / t.sitzungen) : 0), hilfe: "Aktive Zeit je Besuch im Durchschnitt. Ein Besuch endet nach 30 Minuten Pause; mehrere Tabs sind ein Besuch." },
    { k: "starts", name: "Spielstarts", tag: (t) => t.starts },
    { k: "spielSek", name: "Spielzeit", zeit: true, tag: (t) => t.spielSek, hilfe: "Zeit in allen Spielen zusammengerechnet." }
  ];
  let messwert = "aufrufe";

  function vergleich(jetzt, vorher, { wenigerIstGut = false } = {}) {
    const { el } = h;
    if (vorher == null || (!jetzt && !vorher)) return { pfeil: null, text: "noch kein Vergleich" };
    if (jetzt === vorher) return { pfeil: null, text: "gleich wie davor" };
    const hoch = jetzt > vorher;
    const gut = wenigerIstGut ? !hoch : hoch;
    const pct = vorher ? Math.round(((jetzt - vorher) / vorher) * 100) : null;
    const text = pct == null ? "neu: davor nichts" : (pct > 0 ? "+" : "") + pct + " % zu davor";
    return { pfeil: el("span", { class: "an-trend " + (gut ? "gut" : "schlecht"), title: text, "aria-label": text }, hoch ? "↑" : "↓"), text };
  }

  // Grosses Liniendiagramm mit Flaeche, Achse rechts und Hover wie bei YouTube.
  function hauptDiagramm(m, d) {
    const { el } = h;
    const roh = d.proTag.map(m.tag);
    const tage = d.proTag.map((t) => t.tag);
    let teiler = 1, endung = "";
    if (m.zeit) {
      const hoechst = Math.max(0, ...roh);
      [teiler, endung] = hoechst >= 7200 ? [3600, " Std."] : hoechst >= 120 ? [60, " min"] : [1, " s"];
    }
    const werte = roh.map((v) => v / teiler);
    const format = (v) => (m.zeit ? grossDauer(v) : zahl(v));
    const B = 820, H = 300, L = 10, R = 58, O = 14, U = 30;
    const n = werte.length;
    const max = schoeneGrenze(Math.max(0, ...werte));
    const x = (i) => L + (n <= 1 ? (B - L - R) / 2 : (i * (B - L - R)) / (n - 1));
    const y = (v) => O + (H - O - U) * (1 - v / max);
    const g = svg("svg", { viewBox: "0 0 " + B + " " + H, class: "an-diagramm", role: "img", "aria-label": m.name + " je Tag" });
    const verlauf = svg("linearGradient", { id: "an-flaeche", x1: 0, x2: 0, y1: 0, y2: 1 },
      svg("stop", { offset: "0%", "stop-color": "#7FE0EE", "stop-opacity": 0.28 }),
      svg("stop", { offset: "100%", "stop-color": "#7FE0EE", "stop-opacity": 0 }));
    g.append(svg("defs", {}, verlauf));
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      g.append(svg("line", { x1: L, x2: B - R, y1: y(v), y2: y(v), class: k ? "an-gitter" : "an-grundlinie" }));
      g.append(svg("text", { x: B - R + 10, y: y(v) + 4, class: "an-achse" }, document.createTextNode(komma(v, v < 10 && v % 1 ? 1 : 0) + endung)));
    }
    const schritt = Math.max(1, Math.ceil(n / 7));
    tage.forEach((t, i) => {
      const letzter = i === n - 1;
      if ((i % schritt === 0 && (letzter || n - 1 - i >= schritt / 2)) || letzter) {
        g.append(svg("text", { x: x(i), y: H - 8, "text-anchor": n === 1 ? "middle" : i === 0 ? "start" : letzter ? "end" : "middle", class: "an-achse" }, document.createTextNode(datumKurz(t))));
      }
    });
    const punkte = werte.map((v, i) => [x(i), y(v)]);
    if (n > 1) {
      g.append(svg("path", { d: "M" + x(0) + "," + y(0) + punkte.map(([a, b]) => "L" + a + "," + b).join("") + "L" + x(n - 1) + "," + y(0) + "Z", fill: "url(#an-flaeche)" }));
      g.append(svg("polyline", { points: punkte.map((p) => p.join(",")).join(" "), fill: "none", stroke: "#7FE0EE", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    } else {
      g.append(svg("circle", { cx: punkte[0][0], cy: punkte[0][1], r: 5, fill: "#7FE0EE" }));
    }
    const strich = svg("line", { y1: O, y2: H - U, class: "an-zeiger", visibility: "hidden" });
    const punkt = svg("circle", { r: 5, fill: "#050A16", stroke: "#7FE0EE", "stroke-width": 2.5, visibility: "hidden" });
    g.append(strich, punkt);
    const tipp = el("div", { class: "an-tipp", hidden: true });
    const rahmen = el("div", { class: "an-haupt-diagramm" }, g, tipp);
    const zeigen = (e) => {
      const r = g.getBoundingClientRect();
      const sx = ((e.clientX - r.left) / r.width) * B;
      const i = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((sx - L) / (B - L - R)) * (n - 1))));
      const [px, py] = punkte[i];
      strich.setAttribute("x1", px); strich.setAttribute("x2", px); strich.setAttribute("visibility", "visible");
      punkt.setAttribute("cx", px); punkt.setAttribute("cy", py); punkt.setAttribute("visibility", "visible");
      tipp.replaceChildren(el("span", { class: "klein" }, datumLang(tage[i])), el("b", {}, format(roh[i])), el("span", { class: "klein" }, m.name));
      tipp.hidden = false;
      const links = (px / B) * 100;
      tipp.style.left = links + "%";
      tipp.style.transform = "translateX(" + (links > 70 ? "-100%" : links < 20 ? "0" : "-50%") + ")";
    };
    g.addEventListener("pointermove", zeigen);
    g.addEventListener("pointerdown", zeigen);
    g.addEventListener("pointerleave", () => { tipp.hidden = true; strich.setAttribute("visibility", "hidden"); punkt.setAttribute("visibility", "hidden"); });
    return rahmen;
  }

  // Kleine Balken der letzten 48 Stunden.
  function balken48(werte, ende) {
    const B = 480, H = 110, L = 2, R = 34, O = 6, U = 6;
    const max = schoeneGrenze(Math.max(0, ...werte));
    const breite = (B - L - R) / werte.length;
    const y = (v) => O + (H - O - U) * (1 - v / max);
    const g = svg("svg", { viewBox: "0 0 " + B + " " + H, class: "an-diagramm", role: "img", "aria-label": "Seitenaufrufe je Stunde, letzte 48 Stunden" });
    for (const v of [0, max / 2, max]) {
      g.append(svg("line", { x1: L, x2: B - R, y1: y(v), y2: y(v), class: v ? "an-gitter" : "an-grundlinie" }));
      g.append(svg("text", { x: B - R + 8, y: y(v) + 4, class: "an-achse" }, document.createTextNode(komma(v, 1))));
    }
    werte.forEach((v, i) => {
      const beginn = new Date(ende - (48 - i) * 3600000);
      const uhr = beginn.toLocaleString("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
      const hoehe = Math.max(v ? 3 : 0, y(0) - y(v));
      const r = svg("rect", { x: L + i * breite + breite * 0.2, y: y(0) - hoehe, width: Math.max(1, breite * 0.6), height: hoehe, rx: Math.min(3, breite * 0.3), class: "an-balken48" });
      r.append(svg("title", {}, document.createTextNode(uhr + " Uhr: " + zahl(v) + " Aufrufe")));
      g.append(r);
    });
    return g;
  }

  function spielBild(id) {
    const { el } = h;
    const b = bilder.get(id);
    return b ? el("img", { class: "an-vorschau", src: b, alt: "", loading: "lazy", decoding: "async" }) : el("span", { class: "an-vorschau leer" });
  }
  function spielListe(liste, wert, leer) {
    const { el } = h;
    if (!liste.length) return el("p", { class: "klein" }, leer);
    return el("ol", { class: "an-topliste" }, ...liste.map((s, i) => el("li", {},
      el("button", { type: "button", on: { click: () => spielOeffnen(s.spiel) } },
        el("span", { class: "an-rang" }, String(i + 1)), spielBild(s.spiel),
        el("span", { class: "an-topname" }, spielName(s.spiel)),
        el("b", {}, wert(s))))));
  }
  function spielOeffnen(id) {
    offenesSpiel = id;
    zeichnen();
    document.getElementById("an-spiel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---- Zeichnen ----
  function zeichnen() {
    const { el } = h;
    const d = daten;
    const k = d.kacheln;
    const v = d.vorher || null;
    const tageZahl = d.proTag.length;

    // Kopf: Titel, Zeitraum, Mehr
    const mehr = el("details", { class: "an-mehr" },
      el("summary", { class: "klein-knopf" }, "Mehr"),
      el("div", { class: "an-mehr__liste" },
        el("button", { type: "button", on: { click: laden } }, "Neu laden"),
        el("button", { type: "button", on: { click: () => herunterladen("miwale-analyse-" + d.von + "-" + d.bis + ".json", JSON.stringify(d, null, 2), "application/json") } }, "Alles als JSON"),
        el("button", { type: "button", on: { click: () => herunterladen("miwale-spiele-" + d.von + "-" + d.bis + ".csv", csv([
          ["Spiel", "Seitenaufrufe", "Starts", "Spieler", "Spielzeit (s)", "Median (s)", "P25", "P75", "P90", "Mittel (s)", "unter 1 min", "Vollbild"],
          ...d.spiele.map((s) => [spielName(s.spiel), s.seitenAufrufe, s.starts, s.spieler, s.dauer.summe, s.dauer.median, s.dauer.p25, s.dauer.p75, s.dauer.p90, s.dauer.mittel, prozent(s.unterMinute), prozent(s.vollbild)])
        ]), "text/csv;charset=utf-8") } }, "Spiele als CSV")));
    const zaehltMit = (() => { try { return localStorage.getItem("miwale-analyse-aus") === "0"; } catch { return false; } })();
    const geraet = el("button", {
      type: "button", class: "an-geraet" + (zaehltMit ? " an" : ""),
      title: zaehltMit ? "Deine eigenen Besuche auf miwale.com erscheinen in der Statistik. Klick: nicht mehr mitzählen." : "Wer in der Verwaltung angemeldet war, wird nicht gezählt, damit deine eigenen Besuche die Zahlen nicht verfälschen. Klick: mitzählen (offene miwale-Tabs danach einmal neu laden).",
      on: { click: () => { try { localStorage.setItem("miwale-analyse-aus", zaehltMit ? "1" : "0"); } catch { /* egal */ } zeichnen(); } }
    }, zaehltMit ? "Dieses Gerät zählt mit" : "Dieses Gerät zählt nicht mit · mitzählen");
    const kopf = el("div", { class: "an-kopf" },
      el("h2", {}, "Die wichtigsten Messwerte"),
      el("div", { class: "an-zeitraum", role: "group", "aria-label": "Zeitraum" },
        ...ZEITRAEUME.map(([w, name]) => el("button", {
          type: "button", class: "an-pille" + (w === tage ? " an-an" : ""), "aria-pressed": String(w === tage),
          on: { click: () => { tage = w; laden(); } }
        }, name))),
      mehr,
      el("span", { class: "an-kopf__rest klein" }, d.von === d.bis ? datumLang(d.von) : datumKurz(d.von) + d.von.slice(0, 4) + " – " + datumKurz(d.bis) + d.bis.slice(0, 4)),
      geraet);

    const leer = !k.aufrufe ? el("div", { class: "hinweis" }, "Im gewählten Zeitraum ist noch nichts gezählt. Die Zählung läuft seit dem 11.12.2026; neue Besuche erscheinen sofort, live in den letzten 5 Minuten.") : null;

    // Grosse Karte mit Reitern
    const m = MESSWERTE.find((x) => x.k === messwert) || MESSWERTE[0];
    const reiter = el("div", { class: "an-reiter", role: "tablist" }, ...MESSWERTE.map((x) => {
      const ver = vergleich(k[x.k], v ? v[x.k] : null);
      return el("button", {
        type: "button", role: "tab", class: "an-reiter__knopf" + (x === m ? " an-an" : ""), "aria-selected": String(x === m), title: x.hilfe || null,
        on: { click: () => { messwert = x.k; zeichnen(); } }
      },
        el("span", { class: "an-reiter__name" }, x.name),
        el("span", { class: "an-reiter__wert" }, ...(x.zeit ? mitEinheit(grossDauer(k[x.k])) : [zahl(k[x.k])]), ver.pfeil),
        el("span", { class: "an-reiter__vergleich" }, ver.text));
    }));
    const haupt = el("section", { class: "an-karte an-haupt" }, reiter,
      el("div", { class: "an-haupt__inhalt" },
        el("div", { class: "zeile zwischen" }, el("h3", {}, m.name + " je Tag"), m.hilfe ? el("span", { class: "klein" }, m.hilfe) : null),
        hauptDiagramm(m, d),
        v ? el("p", { class: "klein" }, "Pfeile vergleichen mit den " + tageZahl + (tageZahl === 1 ? " Tag" : " Tagen") + " davor (" + datumKurz(v.von) + " – " + datumKurz(v.bis) + ").") : null));

    // Rechte Spalte (live, 48 Std.)
    const rechts = el("div", { class: "an-rechts" },
      el("section", { class: "an-karte", id: "an-live" }, el("h3", {}, "Gerade live"), el("p", { class: "klein" }, "Lade …")),
      el("section", { class: "an-karte", id: "an-48" }, el("h3", {}, "Aufrufe in den letzten 48 Std."), el("p", { class: "klein" }, "Lade …")),
      el("section", { class: "an-karte", id: "an-gespielt" }, el("h3", {}, "Gerade gespielt"), el("p", { class: "klein" }, "Lade …")));

    // Kleine Karten darunter
    const klein = (titel, wert, ver, hilfe) => el("section", { class: "an-karte an-klein", title: hilfe || null },
      el("h3", {}, titel), el("div", { class: "an-klein__wert" }, ...mitEinheit(wert), ver ? ver.pfeil : null), ver && ver.pfeil ? el("span", { class: "klein" }, ver.text) : null);
    const kleine = el("div", { class: "an-kleine" },
      klein("Spieler", zahl(k.spieler), vergleich(k.spieler, v && v.spieler), "Besucher, die ein Spiel geöffnet haben (je Tag gezählt)."),
      klein("Ø Spieldauer pro Start", grossDauer(k.spielMittel), vergleich(k.spielMittel, v && v.spielMittel)),
      klein("Besuche", zahl(k.sitzungen), vergleich(k.sitzungen, v && v.sitzungen), "Ein Besuch endet nach 30 Minuten Pause; mehrere Tabs und Neuladen sind ein Besuch."),
      klein("Seiten je Besuch", komma(k.seitenProSitzung), null, "Verschiedene Seiten je Besuch."),
      klein("Besuchsdauer (Median)", grossDauer(k.sitzungMedian), null, "Die Hälfte der Besuche ist kürzer, die Hälfte länger."),
      klein("Absprungrate", prozent(k.absprung), null, "Besuche mit nur einer Seite und ohne Spiel."),
      klein("Mit Einwilligung", zahl(k.mitEinwilligung || 0), null, "Personen, die im Banner die Statistik erlaubt haben. Sie werden auch an anderen Tagen wiedererkannt."),
      klein("Seitenwechsel", zahl(k.wechsel || 0), null, "Jedes Öffnen einer Seite, auch wiederholt. Nur zum Vergleich mit den Seitenaufrufen."));

    // Top-Spiele
    const gespielt = d.spiele.filter((s) => s.starts > 0);
    const proStart = gespielt.filter((s) => s.starts >= 3);
    const top = el("div", { class: "an-top" },
      el("section", { class: "an-karte" }, el("h3", {}, "Meistgespielte Spiele"), el("p", { class: "klein" }, "nach Starts"),
        spielListe([...gespielt].sort((a, b) => b.starts - a.starts).slice(0, 5), (s) => zahl(s.starts), "Noch kein Spiel gestartet.")),
      el("section", { class: "an-karte" }, el("h3", {}, "Am längsten gespielt"), el("p", { class: "klein" }, "Spielzeit aller Spieler zusammen"),
        spielListe([...gespielt].sort((a, b) => b.dauer.summe - a.dauer.summe).slice(0, 5), (s) => grossDauer(s.dauer.summe), "Noch keine Spielzeit.")),
      el("section", { class: "an-karte" }, el("h3", {}, "Längste Runden"), el("p", { class: "klein" }, "Ø Dauer pro Start" + (proStart.length ? ", ab 3 Starts" : "")),
        spielListe([...(proStart.length ? proStart : gespielt)].sort((a, b) => b.dauer.mittel - a.dauer.mittel).slice(0, 5), (s) => grossDauer(s.dauer.mittel), "Noch keine Spielzeit.")),
      el("section", { class: "an-karte" }, el("h3", {}, "Meistbesuchte Spielseiten"), el("p", { class: "klein" }, "Personen auf der Spielseite"),
        spielListe(d.spiele.filter((s) => s.seitenAufrufe > 0).sort((a, b) => b.seitenAufrufe - a.seitenAufrufe).slice(0, 5), (s) => zahl(s.seitenAufrufe), "Noch keine Spielseite besucht.")));

    // ---- Details ----
    const spieleZeilen = d.spiele.map((s) => [
      spielName(s.spiel), zahl(s.seitenAufrufe), zahl(s.starts), prozent(s.startQuote), zahl(s.spieler), dauer(s.dauer.summe),
      dauer(s.dauer.median), dauer(s.dauer.p25) + " – " + dauer(s.dauer.p75), dauer(s.dauer.p90), dauer(s.dauer.mittel), prozent(s.unterMinute)
    ]);
    const spiele = karte("Alle Spiele", "Klick auf ein Spiel zeigt die Verteilung der Spieldauer und die Uhrzeiten. „Seite besucht“: Personen pro Tag. „Start-Quote“: Anteil davon, der das Spiel gestartet hat.",
      tabelle(["Spiel", "Seite besucht", "Starts", "Start-Quote", "Spieler", "Spielzeit", "Median", "P25 – P75", "P90", "Mittel", "< 1 min"], spieleZeilen,
        { klick: (i) => spielOeffnen(d.spiele[i].spiel) }));
    const wert = (titel, x) => el("div", { class: "wert" }, el("span", { class: "klein" }, titel), el("b", { class: "an-gross" }, x));
    const sp = d.spiele.find((s) => s.spiel === offenesSpiel);
    const spielDetail = sp ? el("section", { class: "karte", id: "an-spiel" },
      el("div", { class: "zeile zwischen" }, el("div", { class: "zeile" }, spielBild(sp.spiel), el("h2", {}, spielName(sp.spiel))), el("button", { type: "button", class: "klein-knopf", on: { click: () => { offenesSpiel = null; zeichnen(); } } }, "Schließen")),
      el("div", { class: "werte" },
        wert("Starts", zahl(sp.starts)), wert("Spieler", zahl(sp.spieler)), wert("Spielzeit gesamt", grossDauer(sp.dauer.summe)), wert("Median", dauer(sp.dauer.median)),
        wert("P90", dauer(sp.dauer.p90)), wert("Mittel", dauer(sp.dauer.mittel)), wert("Unter 1 min", prozent(sp.unterMinute)), wert("Vollbild", prozent(sp.vollbild))),
      el("h3", {}, "Wie lange wird gespielt?"),
      balken(sp.dauer.histogramm, EIMER, "#7FE0EE"),
      el("h3", {}, "Wann wird gestartet? (Uhrzeit)"),
      balken(sp.stunden, sp.stunden.map((_, i) => String(i)), "#B49BFF")) : null;

    const sitzungsDauer = karte("Besuchsdauer", "Verteilung der aktiven Zeit je Besuch · Median " + dauer(d.sitzungsDauer.median) + " · P75 " + dauer(d.sitzungsDauer.p75) + " · P90 " + dauer(d.sitzungsDauer.p90),
      balken(d.sitzungsDauer.histogramm, EIMER, "#B49BFF"));
    const seiten = karte("Seiten", "Aufrufe: pro Person und Tag einmal. Wechsel: jedes Öffnen. Aktive Zeit als Median, Scrolltiefe im Mittel.",
      tabelle(["Seite", "Aufrufe", "Wechsel", "Aktive Zeit", "Scroll", "Einstiege", "Ausstiege"],
        d.seiten.map((s) => [s.pfad, zahl(s.aufrufe), zahl(s.wechsel || 0), dauer(s.aktivMedian), s.scrollMittel + " %", zahl(s.einstiege), zahl(s.ausstiege)])));
    const wege = karte("Wege", "Von welcher Seite die Leute auf welche wechseln, jeder Weg einmal pro Besuch (häufigste zuerst)",
      balkenListe(d.uebergaenge.map((u) => ({ name: u.von + "  →  " + u.nach, n: u.n }))));
    const herkunft = el("div", { class: "spalten" },
      karte("Herkunft", "Woher kam der Besuch?", balkenListe(d.quellen)),
      karte("Kampagnen", "?utm_source= oder ?ref= im Link", balkenListe(d.kampagnen, { leer: "Keine Kampagnen-Links benutzt." })),
      karte("Geräte", null, balkenListe(d.geraete)),
      karte("Sprachen", "Sprache des Browsers", balkenListe(d.sprachen)));
    const uhrzeiten = karte("Wann sind die Leute da?", "Beginn der Besuche nach Wochentag und Uhrzeit (deutsche Zeit)", waermebild(d.wochenStunden));
    const suche = el("div", { class: "spalten" },
      karte("Suche", "Begriffe mit Treffern", balkenListe(d.suchen.map((s) => ({ name: s.begriff, n: s.n })), { leer: "Noch nichts gesucht." })),
      karte("Suche ohne Treffer", "Wonach gesucht wurde, was es nicht gibt – Ideen für neue Spiele", balkenListe(d.sucheOhneTreffer.map((s) => ({ name: s.begriff, n: s.n })), { leer: "Bisher hat jede Suche etwas gefunden." })));

    ziel.replaceChildren(...[
      kopf, leer,
      el("div", { class: "an-raster" }, el("div", { class: "an-links" }, haupt, kleine), rechts),
      top,
      el("div", { class: "an-trenner" }, el("h2", {}, "Details"), el("p", { class: "klein" }, "Ohne Einwilligung zählen wir anonym, ohne Kennung im Browser: eine Person wird nur innerhalb eines Tages wiedererkannt. Mit Einwilligung im Banner hat der Browser eine Zufallskennung, und die Person bleibt über Tage dieselbe.")),
      spielDetail, spiele, sitzungsDauer, seiten, wege, herkunft, uhrzeiten, suche].filter(Boolean));
    liveLaden();
  }

  async function liveLaden() {
    const kasten = document.getElementById("an-live");
    if (!kasten || !h) return;
    const { el } = h;
    const k48 = document.getElementById("an-48");
    const kSp = document.getElementById("an-gespielt");
    try {
      // Mit Einwilligung zaehlt dieser Browser unter seiner festen Kennung; der Server
      // rechnet daraus (und aus IP und Browser) aus, ob du selbst in den Zahlen steckst.
      const v = (() => { try { return localStorage.getItem("miwale-besucher") || ""; } catch { return ""; } })();
      const l = await h.rufen("live" + (v ? "?v=" + encodeURIComponent(v) : ""), { basis: API });
      const zaehltMit = (() => { try { return localStorage.getItem("miwale-analyse-aus") === "0"; } catch { return false; } })();
      const du = l.du || {};
      const duZeile = el("p", { class: "an-du klein" + (du.live || du.heute ? " an-du--dabei" : "") },
        du.live ? "Davon bist du 1: dieser Browser ist gerade auf miwale."
          : du.heute ? "Dieser Browser wurde heute mitgezählt (" + zahl(du.heute) + (du.heute === 1 ? " Seite" : " Seiten") + "), ist aber gerade nicht live."
          : zaehltMit ? "Dieser Browser zählt mit, ist heute aber noch nicht in den Zahlen."
          : "Du bist nicht dabei: dieser Browser wird nicht gezählt.");
      kasten.replaceChildren(
        el("div", { class: "zeile zwischen" }, el("h3", {}, "Gerade live"), el("span", { class: "klein" }, "letzte 5 Min. · " + new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }))),
        el("div", { class: "an-live-zahlen" },
          el("div", {}, el("b", {}, el("span", { class: "an-live-punkt" }), zahl(l.besucher)), el("span", { class: "klein" }, "auf miwale")),
          el("div", {}, el("b", {}, zahl(l.spielen)), el("span", { class: "klein" }, "spielen gerade"))),
        l.seiten.length ? balkenListe(l.seiten.slice(0, 4).map((s) => ({ name: s.pfad, n: s.n }))) : el("p", { class: "klein" }, "Gerade niemand da."),
        duZeile);
      if (k48 && l.stunden48) {
        k48.replaceChildren(el("h3", {}, "Aufrufe in den letzten 48 Std."), el("div", { class: "an-klein__wert" }, zahl(l.aufrufe48)), balken48(l.stunden48, l.stunden48Ende));
      }
      if (kSp && l.spiele48) {
        kSp.replaceChildren(el("div", { class: "zeile zwischen" }, el("h3", {}, "Gerade gespielt"), el("span", { class: "klein" }, "letzte 48 Std. · Spieler")),
          spielListe(l.spiele48, (s) => zahl(s.n), "In den letzten 48 Stunden hat niemand gespielt."));
      }
    } catch (e) {
      if (e.message !== "abgemeldet") kasten.replaceChildren(el("h3", {}, "Gerade live"), el("p", { class: "klein fehler" }, "Live-Daten nicht geladen: " + e.message));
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
          const liste = window.MIWALE_SPIELE || [];
          namen = new Map(liste.map((s) => [s.id, s.name]));
          const pfad = (b) => (typeof b === "string" && b && !/^[a-z]+:/i.test(b) ? (b.startsWith("/") ? b : "/" + b) : null);
          bilder = new Map(liste.map((s) => [s.id, pfad(s.bild || (s.medien && s.medien.poster))]).filter(([, b]) => b));
        } catch (e) { /* dann Kennungen */ }
      }
      await laden();
      clearInterval(liveTimer);
      liveTimer = setInterval(() => { if (document.visibilityState === "visible" && document.getElementById("an-live")) liveLaden(); }, 15000);
    },
    verlassen() { clearInterval(liveTimer); liveTimer = 0; }
  };
})();
