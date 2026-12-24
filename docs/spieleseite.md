# Spieleseite (miwale.com)

`miwale.com/` ist die Spieleseite fuer Spieler, die zum Beispiel aus einem
YouTube-Short kommen. Aufgebaut wie ein Spieleshop, aber ohne Preise:

- **Highlights** oben: grosses Bild oder Trailer, daneben Name, darunter das
  Trend-Abzeichen, Kurztext, Screenshots (Ueberfahren zeigt sie gross), Tags
  und ein Play-Knopf. Wechselt alle 9 s. Die Buehne hat eine feste Hoehe
  (`--sp-hl-hoehe`, nur von der Fensterbreite abhaengig), damit beim Wechsel
  nichts springt. Links und rechts schaut das vorige und naechste Spiel
  herein und verblasst zum Rand hin; ab 1330 px Breite, darunter fehlt der Platz.
- **Beliebt & neu** in einem Kasten: je Seite zwei hohe und zwei kleine Karten,
  ein Pfeil blaettert weiter. Die Nachbarseite schaut links und rechts
  verschwommen herein (`--sp-reihe-guck`). Am Handy eine Wischleiste.
- **Suche** in der Kopfzeile: trifft auf Name, Tags und Kurztext; Pfeiltasten
  und Enter waehlen, Escape leert.
- **Alle Spiele** in einem Kasten: Liste mit Bild, Genres und Veroeffentlichung; beim
  Ueberfahren zeigt rechts eine Vorschau Trailer, Screenshots und Beschreibung.
- **Spielseite** `/games/<id>`: Galerie, Eckdaten, Play-Box, "Ueber das
  Spiel", Features, Steuerung und rechts aehnliche Spiele (gleiche Tags).
  `/games/<id>/spielen` oeffnet das Spiel im Vollfenster.

Dateien: `index.html` (Rahmen), `shop/shop.js` (Seite), `shop/shop.css`,
`shop/spiele.js` (Katalog). Der Katalog ist bewusst getrennt von `PROJECTS` im
Portfolio: dort stehen technische Texte, hier Texte fuer Spieler. Neue Spiele
von GitHub kommen von selbst dazu (`shop/spiele-auto.js`, siehe "Spiele von
GitHub"); ein handgeschriebener Eintrag hier ersetzt den automatischen. Nicht im Katalog stehen Projekte, die man
nicht spielen kann (Bestellsystem, Dungeons & Diplomas mit kaputter Anmeldung,
mindforge, The Last Outpost, Flappy).

## Startseiten-Editor (nur lokal)

Welche Spiele auf der Startseite wo stehen, steht nicht im Katalog, sondern in
`shop/startseite.js`:

- **highlights**: das große Banner oben, in dieser Reihenfolge
- **trends**: Flamme „Trending #1, #2 …“, vorn in „Beliebt & neu“
- **neu**: Abzeichen „Neu“ (die Flamme hat Vorrang)
- **reihenfolge**: „Alle Spiele“ (Beliebt), Suche und „Beliebt & neu“ nach den Trends
- **versteckt**: gar nicht auf der Startseite; `/games/<id>` bleibt per Link erreichbar

Spiele, die dort fehlen (neu von GitHub dazugekommen), stehen hinten und nicht im
Banner. Angewendet wird das von `shop/startseite-ordnen.js`, im Browser
(`shop.js`) und beim Vorab-Zeichnen der Startseite und der Teilen-Karten
(`tools/seiten-lib.mjs`, `tools/og-bilder.mjs`). Die Online-Verwaltung (`/admin`,
Reiter Spiele) wirkt zusätzlich: Was sie hervorhebt, steht ganz vorn, was sie
ausblendet, fehlt.

Bearbeitet wird die Datei mit dem **Startseiten-Editor**: `npm run startseite`
(oder `npm run dev`, dann `http://localhost:5310/startseite-editor`). Ziehen oder
↑ ↓ ändert die Reihenfolge, Knöpfe je Spiel schalten Startseite, Highlight, Trend
und Neu. **Speichern** schreibt die Datei, localhost zeigt es sofort. **Live
stellen** committet nur `shop/startseite.js` auf `main` und schiebt sie zu GitHub;
miwale.com zeigt es nach ein paar Minuten, der Editor meldet, wenn es so weit ist.
Liegen auf `main` andere, noch nicht hochgeladene Commits oder ist ein anderer
Branch ausgecheckt, bricht er ab, statt sie mitzunehmen.

Den Editor gibt es nur im Vite-Dev-Server (`tools/startseite-editor.mjs`, Plugin
mit `apply: 'serve'`). Er liegt in `tools/`, das weder das Dockerfile noch
`tools/build-site.mjs` kopiert. Er antwortet nur Anfragen vom eigenen Rechner an
`localhost`, nicht dem Handy im WLAN, und speichert nur aus der eigenen Seite
(Origin, eigener Header, JSON), damit keine fremde Webseite über localhost
schreiben kann. `tools/startseite.test.mjs` prüft das.

Trailer und Screenshots im Querformat liegen unter `assets/games/shop/`. Ohne
eigene Aufnahmen faellt die Seite auf die Bilder aus `bilder` zurueck.
Screenshots als WebP, Trailer als VP9-WebM mit hoechstens 960×540 (siehe
"Ladezeit").

**Gameplay-Trailer.** Jedes Spiel im Katalog hat einen; `npm run check:games` bricht
ab, wenn einer fehlt (bei automatisch aufgenommenen Spielen nur eine Warnung).
Aufgenommen werden sie mit `node tools/trailer-aufnahme.mjs <id>`, die Szenen
stehen in `tools/trailer-szenen.mjs`. Das Werkzeug haelt die Uhr des Spiels an und
erfasst Bild fuer Bild, ruckelt also nie. `--probe` macht nur ein Kontaktblatt.

Oben rechts fuehrt **Portfolio →** nach `/portfolio`. `/games` leitet auf `/` um.

## Bewertungen

Jede Spielseite (`/games/<id>`) hat ganz unten, unter den Beschreibungen, einen
Bewertungsbereich wie bei Steam: Ja oder Nein zur Empfehlung, dazu freiwillig
ein oeffentlicher Satz und ein privates Feedback, das nur die Verwaltung sieht.
Die Oberflaeche steht in `shop/bewertungen.js` und `shop/bewertungen.css`;
`shop.js` legt nur den leeren Abschnitt an und ruft sie auf.

- **Daumen ohne, Text mit Konto.** Den Daumen und das private Feedback gibt es
  ohne Konto: Jedes Geraet bekommt beim ersten Besuch eine zufaellige Kennung im
  localStorage, pro Spiel zaehlt eine Stimme je Kennung. Oeffentlicher Text
  braucht ein Konto und steht mit dessen Namen da. Wer sich anmeldet, nimmt die
  Bewertung seines Geraets mit. Bewertungen erscheinen sofort.
- **Schutz.** Wortsperrliste auf Englisch und Deutsch, die auch Schreibweisen
  wie `sh1t` oder `s h i t` erkennt; verstecktes Feld gegen Bots; hoechstens 20
  schreibende Anfragen je Adresse in zehn Minuten. Adressen werden nur als
  Pruefsumme gespeichert.
- **Urteil.** Ab fuenf Stimmen steht ein Urteil wie "Very positive", darunter
  nur Prozent und Anzahl.
- **Dienst.** `server/bewertungen.mjs`, ohne Abhaengigkeiten, laeuft im selben
  Container neben nginx auf `127.0.0.1:8081` (gestartet von
  `server/start.mjs` aus `docker/40-dienste.sh`, startet sich nach einem Absturz selbst neu). nginx
  reicht `/api/bewertungen/` durch. Welche Spiele bewertet werden duerfen, liest
  der Dienst beim Start aus `shop/spiele.js`. Gespeichert wird in `/data`.
- **Verwaltung unter `/admin/`.** Alle Bewertungen samt privatem Feedback,
  Text oder ganze Bewertung loeschen, oeffentlich als Entwickler antworten,
  Sperrliste pflegen. Das Passwort kommt aus `BEWERTUNGEN_ADMIN_PASSWORT`; ohne
  die Variable bleibt die Verwaltung gesperrt.
- **Lokal.** `npm run dev` bedient auch die Bewertungen; sie landen in
  `.bewertungen-dev/`, das Passwort fuer `/admin/` ist `dev`.

## Game Requests

Zweiter Reiter neben Home, fuer das Format "I build your game ideas in one day".

- **`/requests`** zeigt zuerst die oeffentlichen Ideen anderer, jede mit Pfeil
  hoch und runter. Reiter *Top* (nach Punkten), *New* und *Your ideas* (die
  eigenen, auch private, mit Stand und Nachricht von miwale; dort laesst sich
  eine Idee privat oder oeffentlich schalten oder zurueckziehen). Nach dem
  Abstimmen bleibt die Reihenfolge stehen, bis man neu laedt oder den Reiter
  wechselt, damit keine Karte unter dem Finger wegspringt. Oben rechts der
  Knopf **Submit your idea**.
- **`/requests/new`** ist das Formular: Name, Genre, Plattform, Beschreibung,
  bis zu vier Skizzen oder Screenshots. Dann ohne Vorauswahl **oeffentlich**
  (alle sehen die Idee und stimmen ab) oder **privat** (nur die Verwaltung).
  Drei Haken: erwaehnt werden (nur dann fragt das Formular nach Name oder
  @Handle, und nur dann wird er gespeichert), das fertige Spiel darf auf
  miwale.com erscheinen, und Pflicht: Idee und Spiel gehoeren miwale, nicht
  dem Einsender. Den Zeitpunkt dieser Bestaetigung speichert der Dienst.
  Eigene Adresse, damit die Zurueck-Taste am Handy das Formular schliesst.
- **Abstimmen.** Eine Stimme je Geraet und Idee, nochmal tippen nimmt sie
  zurueck, fuer die eigene Idee geht es nicht. Wer wie gestimmt hat, sieht
  niemand.
- **Oeffentlich heisst sofort sichtbar**, wie bei den Bewertungen. Nur die
  **Bilder** oeffentlicher Ideen erscheinen erst, wenn die Verwaltung sie
  freigibt; bis dahin steht "images waiting for review" da. Der Einsender sieht
  seine Bilder immer.
- **Bilder.** Der Browser rechnet sie vor dem Hochladen klein (hoechstens
  1600 px, unter 900 KB, WebP oder JPEG) und neu, das entfernt auch
  Standortdaten aus Handyfotos. Jedes Bild geht einzeln an
  `POST /api/ideen/bild`, damit keine Anfrage 1 MB ueberschreitet. Der Dienst
  prueft den Bildtyp am Inhalt, legt die Dateien in `/data/ideen-bilder/` und
  raeumt Bilder weg, die nach einem Tag noch keiner Idee gehoeren. Insgesamt
  hoechstens 2 GB.
- **Einreichen nur mit Konto.** Ansehen und abstimmen kann jeder, einreichen
  nur angemeldet. Ohne Konto steht statt des Formulars "Sign in to send a game
  request"; der Entwurf bleibt.
- **Schutz.** Dieselbe Wortsperrliste wie bei den Bewertungen, verstecktes Feld
  gegen Bots, je Adresse (Einreichen und Bilder auch je Konto) in zehn Minuten
  hoechstens 8 Einreichungen, 24 Bilder und 150 Stimmen, hoechstens 10
  unbearbeitete Ideen je Konto.
- **Entwurf.** Der Text bleibt bis zum Absenden im localStorage; am Handy laedt
  die Seite manchmal neu, wenn man zum Bildauswaehlen in die Galerie wechselt.
  Den Rechte-Haken merkt er sich absichtlich nicht.
- **Verwaltung.** Reiter "Game Requests" unter `/admin/`, dasselbe Passwort:
  Stand setzen, oeffentliche Ideen ausblenden, Bilder freigeben (Kachel
  "Bilder zu prüfen" und Filter), Nachricht an den Einsender, Link zum Video
  oder Spiel, loeschen. Private Ideen kann die Verwaltung nicht oeffentlich
  machen. Zu jeder Idee stehen die drei Haken des Einsenders dabei.

Dateien: `shop/ideen.js`, `shop/ideen.css`, `server/ideen.mjs`, Tests in
`tools/ideen.test.mjs`.

**Wem gehoert was.** Ideen gehoeren einem Konto (`besitzer: "konto:<id>"`).
Stimmen gehen auch ohne Konto: dann je Geraet (`"geraet:<id>"`, die Kennung aus
`shop/identitaet.js`), angemeldet je Konto. Beides entscheidet `besitzerVon()`
in `server/gemeinsam.mjs`.

Bewertungen, Game Requests und Konten laufen in einem Node-Prozess
(`server/start.mjs`, gestartet von `docker/40-dienste.sh`) und teilen Hilfen aus
`server/gemeinsam.mjs`.
