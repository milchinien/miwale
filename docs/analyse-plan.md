# Plan: miwale Analyse (Tracking und große Auswertungsseite)

Stand 2026-12-07. Ziel: Wir wissen genau, wie miwale.com genutzt wird: wie viele
Menschen da sind, woher sie kommen, welchen Weg sie über die Seite nehmen, welche
Spiele besucht und gespielt werden, wie lange, wer wiederkommt und wo Leute
aussteigen. Alles läuft in einer eigenen, großen Analyse-Seite in `/admin`, die
**Verteilungen, Verläufe, Wege und Einzelsitzungen** zeigt, nicht nur Durchschnitte.

## Entscheidungen

- **Cookie-Banner ist ok.** Es gibt zwei Stufen:
  - *Ohne Einwilligung* zählen wir anonym: keine Kennung im Browser, keine IP auf
    der Platte. So sind die Gesamtzahlen (Besucher, Aufrufe, Spielstarts,
    Spielzeit) trotzdem vollständig.
  - *Mit Einwilligung* („Statistik“) bekommt der Browser eine feste Besucher-ID.
    Erst damit gehen Wiederkehr, Wege über mehrere Tage, Klicks, Maus-Heatmaps und
    (später) Sitzungsaufnahmen.
- **Selbst gebaut, auf dem eigenen Server.** Keine fremden Dienste (Google
  Analytics, Clarity), wie bei Schriften und React (siehe `docs/technik.md`). Die
  Daten gehören uns, und die Auswertung kann alles, was wir wollen.
- **SQLite statt JSON-Dateien.** Die übrigen Dienste speichern JSON (`sicherSchreiben`).
  Für Millionen Ereignisse geht das nicht. `node:sqlite` ist in Node eingebaut,
  also kommt keine neue Abhängigkeit dazu. Datei: `/data/analyse.db`.
- **Rohdaten 90 Tage, Zusammenfassungen dauerhaft.** Nach 90 Tagen löscht ein Job
  die Einzelereignisse. Tages- und Stundenwerte bleiben für immer.
- **Diagramme mit Apache ECharts**, als Datei in `assets/vendor/` (wie React) und nur
  in `/admin` geladen. ECharts kann alles, was wir brauchen: Linien, Histogramme,
  Sankey (Wege), Heatmaps, Trichter, Karten.

## Fragen, die die Seite beantworten soll

| Bereich | Fragen und Zahlen |
| --- | --- |
| **Besucher** | Wie viele sind *jetzt gerade* da? Besucher pro Tag/Woche/Monat (DAU/WAU/MAU), neue gegenüber wiederkehrenden, Sitzungen pro Besucher, angemeldet oder Gast |
| **Herkunft** | Referrer (Discord, Google, itch.io, YouTube, direkt), UTM-Kampagnen, Land, Sprache, Gerät, Browser, Bildschirmgröße |
| **Seiten** | Aufrufe, aktive Zeit pro Seite (nur sichtbarer Tab), Scrolltiefe, Einstiegs- und Ausstiegsseiten, Absprungrate |
| **Wege** | Von wo nach wo: Sankey der ersten 5 Schritte, Übergangsmatrix Seite→Seite und Spiel→Spiel, Trichter *Startseite → Spielseite → Spielen → > 1 min → wiederkommen* |
| **Spiele** | Besuche der Spielseite, Starts, Anteil Besuch→Start, Spielzeit als **Verteilung** (Histogramm, Median, P25/P75/P90, Mittel), Abbruch in der ersten Minute, Spielzeit pro Spieler, Wiederkehr nach 1/7/30 Tagen, Uhrzeit × Wochentag |
| **Im Spiel** (über das SDK) | Level gestartet/geschafft, Tode mit Position, Fortschritt, an welcher Stelle aufgehört wird |
| **Startseite** | Klickrate jedes Highlights, Trends- und Neu-Eintrags; welche Position wie oft geklickt wird (passt zum Startseiten-Editor) |
| **Interaktion** | Klick-Heatmaps je Seite, Mausbewegung (gesammelt, nicht jede Bewegung), Wut-Klicks, Suchbegriffe, Trailer angesehen |
| **Einzelne Menschen** | Zeitachse eines Besuchers oder Kontos: alle Sitzungen, Seiten, Spiele, Dauer |
| **Technik** | Ladezeit (LCP, INP, CLS), JavaScript-Fehler auf der Seite und in Spielen |

Überall gibt es den Zeitraum, den Vergleich mit dem Zeitraum davor und Filter
(Gerät, Land, Quelle, Gast/angemeldet, Spiel).

## Aufbau

```
Browser (shop/analyse.js)                       Spiel (iframe, play.miwale.com)
  Seitenaufrufe, Sichtbarkeit, Scroll,            miwale.event("level_ende", {...})
  Klicks, Maus (nur mit Einwilligung)              │ postMessage
        │  ◄───────────────────────────────────────┘ (shop/profil.js leitet weiter)
        │  gesammelt, alle 10 s und beim Verlassen per sendBeacon
        ▼
POST /api/analyse/ereignisse  ── server/analyse.mjs ──►  /data/analyse.db (SQLite)
                                                             │
                              Job jede Stunde + nachts ──► Zusammenfassungen
                                                             │
GET /api/analyse/... (nur Admin-Sitzung) ◄───────────────────┘
        ▼
/admin → Reiter „Analyse“ (public/admin/analyse.js, ECharts)
```

### Sammeln im Browser: `shop/analyse.js`

- Wird von allen Seiten geladen (Startseite, Spielseiten, Library, Portfolio, Jam,
  Profil). Fängt die Routenwechsel der Ein-Seiten-App in `shop/shop.js` ab.
- Ereignisse kommen in eine Warteschlange und gehen gesammelt raus: alle 10 s und
  beim Verlassen (`visibilitychange` → `navigator.sendBeacon`).
- **Aktive Zeit** zählt nur, solange der Tab sichtbar ist. Wer 2 Minuten nichts
  tut, gilt als inaktiv (wie die Spielzeit in `shop/profil.js`).
- **Sitzung** = eine Tab-Kennung im Arbeitsspeicher. Nach 30 Minuten ohne Aktivität
  beginnt eine neue.
- **Spielzeit** misst die Seite selbst, von außen (Fenster offen, Tab sichtbar),
  genau wie der Herzschlag für Profile. Damit hat jedes Spiel Zahlen, auch ohne
  SDK. Spiele mit SDK liefern zusätzlich ihre eigenen Ereignisse.
- **Maus**: Klicks mit Position relativ zum Element und zur Seite; Bewegung nur
  alle 100 ms als Stichprobe, auf ein Raster gerundet. Nur mit Einwilligung.
- Bots (`navigator.webdriver`, bekannte User-Agents) und unsere eigenen
  Admin-Aufrufe senden nichts.

### Ereignisarten

| typ | wann | daten |
| --- | --- | --- |
| `seite` | neue Seite/Route | pfad, titel, referrer, utm, bildschirm |
| `seite_ende` | Seite verlassen | aktiveSek, scrollMax |
| `klick` | Klick auf Link/Knopf/Karte | ziel (Kennung des Elements), x, y |
| `maus` | gesammelte Bewegung | Liste von Rasterpunkten |
| `spiel_start` / `spiel_herz` / `spiel_ende` | Spielfenster | spiel, aktiveSek, vollbild |
| `spiel_ereignis` | vom SDK | spiel, name, werte |
| `suche` | Suche benutzt | begriff, treffer |
| `trailer` | Trailer gesehen | spiel, sekunden |
| `fehler` | JS-Fehler | nachricht, datei, zeile (gekürzt) |
| `vitals` | einmal pro Seite | lcp, inp, cls |

### Besucher erkennen

- **Ohne Einwilligung:** Der Server bildet `sha256(tagesSalz + IP + User-Agent)`.
  Das Salz wechselt jeden Tag und wird danach gelöscht. So lassen sich Besucher
  *an einem Tag* zählen, aber nicht über Tage verfolgen. IP und User-Agent werden
  nie gespeichert, nur grobe Merkmale (Gerätetyp, Browserfamilie).
- **Mit Einwilligung:** zufällige `besucherId` in `localStorage`. Meldet sich
  jemand an, verknüpft der Server die ID mit dem Konto. So lassen sich Wiederkehr
  und Spielzeit pro Person über alle Geräte ermitteln.
- **Land:** aus einer freien GeoIP-Datenbank (DB-IP Lite, monatlich aktualisiert)
  auf dem Server, nur das Land wird gespeichert.

### Datenbank (`server/analyse.mjs`)

- `ereignisse` (roh): zeit, typ, sitzung, besucher, konto, pfad, spiel, daten (JSON)
- `sitzungen`: start, ende, aktiveSek, einstieg, ausstieg, seitenZahl, quelle, land, geraet
- `spielsitzungen`: spiel, start, aktiveSek, quelle (vorherige Seite), danach (nächste Seite/Spiel)
- `tag_*` und `stunde_*`: fertige Zahlen je Tag/Stunde und je Seite/Spiel/Quelle/Land,
  dazu Histogramm-Eimer für Dauern (0–10 s, 10–30 s, … , > 2 h), damit Median und
  Perzentile auch für alte Zeiträume ohne Rohdaten stimmen
- `uebergaenge`: von, nach, anzahl je Tag (für Sankey und Matrix)
- `kohorten`: erster Tag, Tage danach, aktive Besucher (für Wiederkehr)

Grobe Größe: 1 000 Besucher am Tag mit 50 Ereignissen sind 50 000 Zeilen am Tag,
in 90 Tagen etwa 4,5 Mio. Zeilen, rund 1–2 GB. Mausdaten sind der größte Teil und
werden nach 30 Tagen zu Heatmap-Rastern zusammengefasst.

### Schutz

- Nur von `miwale.com` (Origin-Prüfung wie bei den anderen Diensten), höchstens
  64 KB pro Anfrage, Tempobremse je Hash.
- Lesen nur mit Admin-Sitzung (`__Host-verwaltung`, siehe `docs/studio-plan.md`).
- Keine Texteingaben, keine Passwortfelder, keine E-Mail-Adressen in den
  Ereignissen. Klickziele sind Kennungen (`data-analyse="highlight-3"`), kein
  Seiteninhalt.

## Die Analyse-Seite (`/admin` → „Analyse“)

Oben immer: Zeitraum (heute, 7, 30, 90 Tage, frei), Vergleich, Filterleiste,
CSV-Export für jede Tabelle.

1. **Übersicht**: Kacheln (Besucher, Sitzungen, Spielstarts, Spielzeit gesamt,
   Median Sitzungsdauer, Wiederkehr-Quote) mit Verlaufslinie und Änderung zum
   Vorzeitraum; darunter Besucher pro Tag und die Top-Spiele.
2. **Live**: Wer ist gerade da (letzte 5 min), auf welcher Seite, in welchem Spiel.
   Aktualisiert sich alle 10 s.
3. **Besucher & Herkunft**: Quellen, Kampagnen, Länder (Weltkarte), Geräte,
   Browser, Bildschirmgrößen, neu/wiederkehrend.
4. **Seiten**: Tabelle aller Seiten mit Aufrufen, aktiver Zeit (Median + Verteilung),
   Scrolltiefe, Ein- und Ausstiegen.
5. **Wege**: Sankey „erste 5 Schritte“, Übergangsmatrix Seite→Seite und Spiel→Spiel,
   frei zusammenstellbare Trichter, „was passiert nach Seite X“.
6. **Spiele**: Rangliste aller Spiele (Besuche, Starts, Anteil, Spielzeit, Median,
   Abbruch < 1 min, Wiederkehr). Klick öffnet die **Spiel-Detailseite**:
   Dauer-Histogramm, Starts pro Tag, Uhrzeit × Wochentag, woher die Spieler kamen
   und wohin sie danach gingen, Geräte, Fehler, SDK-Ereignisse (Level-Trichter,
   Tode auf einer Karte).
7. **Wiederkehr**: Kohorten-Tabelle (Woche des ersten Besuchs × Wochen danach),
   Wiederkehr je Spiel.
8. **Startseite**: Klickrate jedes Highlights, Trend- und Neu-Eintrags und jeder
   Position, damit der Startseiten-Editor Daten bekommt.
9. **Heatmaps**: Seite auswählen, Klicks und Mausbewegung als Wärmebild über einem
   Bildschirmfoto der Seite (Desktop und Mobil getrennt), dazu die Scrolltiefe als
   Balken am Rand.
10. **Besucher & Konten**: Suche nach Konto oder Besucher-ID, Zeitachse aller
    Sitzungen und Spiele dieser Person.
11. **Technik**: Ladezeiten je Seite (P75), JS-Fehler gruppiert, Fehler je Spiel.
12. **Sitzungsaufnahmen** (Phase 5): Liste aufgenommener Sitzungen, Wiedergabe.

## Cookie-Banner und Datenschutz

- Erscheint beim ersten Besuch unten, gleichwertige Knöpfe **„Nur notwendig“** und
  **„Alles erlauben“**, dazu „Einstellungen“ mit *Statistik* und *Maus &
  Aufnahmen* einzeln.
- Die Wahl liegt in `localStorage` (technisch notwendig). Ein Link
  „Cookie-Einstellungen“ im Footer öffnet das Banner wieder; Widerruf löscht die
  Besucher-ID sofort.
- `shop/datenschutz.js` (DE und EN) bekommt einen Abschnitt Analyse: was, wozu,
  wie lange, Rechtsgrundlage (Einwilligung bzw. berechtigtes Interesse für die
  anonyme Zählung), Widerruf. Der Satz „Tracking-Cookies gibt es nicht“ wird ersetzt.
- Die Datenauskunft und Löschung eines Kontos (`server/konten.mjs`) bezieht die
  Analyse-Daten mit ein.
- In Deutschland dürfen erst Jugendliche ab 16 selbst einwilligen (Art. 8 DSGVO).
  Das Banner sagt das; für jüngere bleibt es bei der anonymen Zählung.

## Phasen

| Phase | Inhalt | Fertig, wenn |
| --- | --- | --- |
| **1 Fundament** | Banner, `shop/analyse.js` (Seiten, aktive Zeit, Spielzeit), `server/analyse.mjs` mit SQLite, nginx-Pfad `/api/analyse/`, Datenschutztext, Reiter Analyse mit Übersicht und Live | Besucher, Aufrufe, Spielstarts und Spielzeit je Spiel stimmen mit einem Testlauf (Playwright) überein |
| **2 Spiele & Wege** | Zusammenfassungs-Job, Spiel-Rangliste und Detailseite, Sankey, Übergänge, Trichter, Kohorten | Dauer-Histogramm und Median je Spiel; Weg Startseite→Spiel→Spiel sichtbar |
| **3 Interaktion** | Klicks mit `data-analyse`-Kennungen, Scrolltiefe, Maus-Stichproben, Heatmaps, Startseiten-Klickraten, Suche | Heatmap der Startseite auf Desktop und Mobil |
| **4 Im Spiel** | `miwale.event()` im SDK (`public/sdk/miwale.js`), Weiterleitung in `shop/profil.js`, Level-Trichter und Tode-Karte; erst in 2–3 eigenen Spielen einbauen | Ein Spiel zeigt, an welchem Level die meisten aufhören |
| **5 Ausbau** | Sitzungsaufnahmen mit rrweb (selbst gehostet, nur mit Einwilligung, Eingaben maskiert), Besucher-Zeitachse, CSV-Export, Wochenbericht per Discord-Bot (miwale Harbor) | Wochenbericht kommt montags im Admin-Kanal an |

Phase 1 und 2 sind der Kern und liefern schon alles zu „wie viele Spieler, welche
Spiele, wie lange, von wo nach wo“. Phase 3–5 bringen Maus, Spielinhalt und
Aufnahmen dazu.

## Tests

- `tools/analyse.test.mjs`: Sitzungsgrenzen, aktive Zeit, Perzentile aus
  Histogramm-Eimern, Übergänge, Löschung nach 90 Tagen.
- Playwright-Lauf: Besuch mit „Nur notwendig“ (keine ID im Speicher, keine
  Maus-Ereignisse) und mit „Alles erlauben“; danach stimmen die Zahlen in der
  Analyse-API.
- `tools/ladezeit.mjs`: `analyse.js` macht die Seite höchstens um ~5 KB schwerer,
  ECharts landet nur auf `/admin`.

## Offen (mit Tobias bzw. dem Nutzer klären)

- Hat der Server Platz für die Datenbank (1–3 GB) und liefert das Alpine-Paket
  `nodejs` eine Version mit `node:sqlite` (ab 22.13 ohne Schalter)?
- Sitzungsaufnahmen wirklich? Sie sind am aufwendigsten und datenschutzrechtlich
  am heikelsten.
- Sollen Spiele von anderen Entwicklern (Studio) ihre eigenen Zahlen im Studio
  sehen? Dann bekommt `/studio` später eine abgespeckte Version der Spiel-Detailseite.
- Rohdaten 90 Tage, oder länger/kürzer?
