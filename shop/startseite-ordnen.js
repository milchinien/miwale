// Ordnet die Spiele fuer die Startseite nach shop/startseite.js (Erklaerung dort).
// Laeuft im Browser (shop/shop.js) und in Node (tools/seiten-lib.mjs, Editor).
//
// MIWALE_STARTSEITE_ORDNEN(spiele, einstellung) gibt zurueck:
//   alle:       die sichtbaren Spiele in der eingestellten Reihenfolge. Spiele,
//               die in "reihenfolge" fehlen (neu dazugekommen), stehen hinten.
//   highlights: die Spiele fuer das grosse Banner, in ihrer Reihenfolge.
// Ausserdem setzt die Funktion "trend" (Rang 1, 2, ...) und "neu" an den
// Spielen selbst, damit Spielseite, Bibliothek und Teilen-Karten dasselbe
// Abzeichen zeigen. Ausgeblendete Spiele bekommen keins.
//
// Ohne Einstellung (Datei fehlt) bleibt alles wie im Katalog: alle Spiele in
// Katalog-Reihenfolge, alle im Banner, Felder unangetastet.
(function (w) {
  "use strict";

  function ids(x) {
    const gesehen = new Set();
    return (Array.isArray(x) ? x : []).filter((id) => typeof id === "string" && !gesehen.has(id) && gesehen.add(id));
  }

  function ordnen(spiele, einstellung) {
    const liste = (Array.isArray(spiele) ? spiele : []).filter((s) => s && typeof s.id === "string");
    if (!einstellung || typeof einstellung !== "object") return { alle: liste.slice(), highlights: liste.slice() };

    const versteckt = new Set(ids(einstellung.versteckt));
    const platz = new Map(ids(einstellung.reihenfolge).map((id, i) => [id, i]));
    const alle = liste
      .filter((s) => !versteckt.has(s.id))
      .map((s, i) => ({ s, i, p: platz.has(s.id) ? platz.get(s.id) : Infinity }))
      .sort((a, b) => a.p - b.p || a.i - b.i)
      .map((x) => x.s);
    const perId = new Map(alle.map((s) => [s.id, s]));

    for (const s of liste) { delete s.trend; delete s.neu; }
    ids(einstellung.trends).filter((id) => perId.has(id)).forEach((id, i) => { perId.get(id).trend = i + 1; });
    for (const id of ids(einstellung.neu)) {
      const s = perId.get(id);
      if (s && !s.trend) s.neu = true;
    }

    const highlights = ids(einstellung.highlights).filter((id) => perId.has(id)).map((id) => perId.get(id));
    return { alle, highlights };
  }

  w.MIWALE_STARTSEITE_ORDNEN = ordnen;
})(typeof window !== "undefined" ? window : globalThis);
