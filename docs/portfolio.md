# Portfolio (miwale.com/portfolio)

Die bisherige Version bleibt unter `/portfolio/old` erreichbar. Ihre Unterseiten verwenden denselben Pfad als Pr?fix. Das Archiv in `public/portfolio-old.html` nutzt die gemeinsamen Bilder, Schriften und Spiele.

## Aufbau der Seite

Auf allen Geräten: **Start · Über mich · Der Wal · Projekte · Labor · Arbeitsweise · Devlog · Kontakt**.
Auf schmalen Bildschirmen werden die Inhalte einspaltig und die Navigation
über ein Menü erreichbar. Der Einstieg wählt keine separate Mobil-Datei mehr aus;
alte Mobil-Links werden auf dem Produktionsserver zur gemeinsamen Seite umgeleitet.

### Inhalte und Interaktionen

Die Startseite führt über drei Bilder zur Person, zu den Projekten und ins Labor.
„Über mich“ verbindet ein Fotoalbum mit Michels Werdegang. Die Projektdetails
von Dropfall, Wavebreaker und Chromatic zeigen jeweils drei Bildausschnitte
mit Markierungen. Die Koordinaten in `stories.js` beziehen sich auf das
vollständige Bild in Prozent. Technische Notizen lassen sich aufklappen.

„Arbeitsweise“ vergleicht drei Varianten des Trefferfeedbacks. Das vereinfachte
Dropfall-Modell in `explore.js` berechnet die Bahn mit 144 festen Schritten
pro Sekunde. „Gleicher Wurf“ übernimmt die letzte Startposition. Der Devlog
ordnet Änderungen nach Zeitpunkt ein. Im Kontaktbereich befüllt die Themenwahl
den Betreff des Mail-Links. Der Papierflieger verschickt keine Nachricht.

`node tools/check-stories.mjs` prüft die Interaktionen auf Deutsch und Englisch.

### Der Wal

Unter `/der-wal` zeigt das Portfolio das Maskottchen und erklärt den Namen.
Die Kopfzeile führt über **Games ↗** direkt zu https://miwale.com/.
Im Wal-Tab sind auch Bibliothek und Spielideen verlinkt.

### Das Labor

Unter `/labor` laufen drei lokale Experimente. `assets/portfolio/lab.js`
montiert die Instrumente im gerenderten Tab. Beim Verlassen stoppt die
Wiedergabe und der AudioContext wird geschlossen. `instruments.js`
enthält den deterministischen SVG-Generator, den Synthesizer, den
WAV-Encoder und das Modell für die doppelte Übermittlung.

- Das Landschaftsbild lässt sich über Seed, Höhe, Struktur und Sonne reproduzieren.
- Sonar spielt 16 Schritte auf fünf Tonhöhen. Ein Takt wird als Mono-WAV
  mit 44,1 kHz und 16 Bit gespeichert.
- Das Bestellbeispiel simuliert den Verlust einer Bestätigung mit und ohne
  Idempotenz. Die Implementierung ist unabhängig von XRAI und verschickt keine Daten.

Die technischen Tests laufen über `node --test tools/portfolio-lab.test.mjs`.
Für Desktop- und Mobilansicht, Navigation und Downloads gibt es zusätzlich
`node tools/check-portfolio.mjs`.

### Der Projekte-Tab

Direkt unter den Filtern liegen alle Projekte in einem **Wechselraster**. Vorn stehen die drei mit
einem **Trend-Rang**: Dropfall, Wavebreaker, Chromatic. Sie tragen in der oberen
Ecke ein Flammen-Abzeichen mit ihrer Nummer, warm getönt gegen die aqua Palette,
damit es als Feuer liest und nicht als zweites Statusschild. Den Rang setzt das
Feld `trend: 1|2|3` am Projekt; ohne das Feld bleibt das Abzeichen aus. Dahinter
folgen die übrigen nach Relevanz — was läuft und spielbar ist, steht weiter vorn. Jede Reihe trägt zwei Kacheln im
Verhältnis 5:7, und die nächste Reihe dreht es um: klein links und groß rechts,
dann groß links und klein rechts. Bleibt am Ende eine Kachel allein, nimmt sie
die ganze Breite. Unter 900 px Fensterbreite und auf dem Handy steht alles
untereinander.

Die Projektkacheln zeigen Illustrationen mit einem dunklen Verlauf hinter
dem Text. Der Titel und der Kurztext bleiben beim Überfahren sichtbar.

Beim Überfahren neigt sich die Kachel leicht zum Zeiger, die übrigen treten
zurück, ein Schimmer in der Akzentfarbe legt sich darüber, ein Lichtstreif läuft
einmal quer und am unteren Rand wächst eine Linie auf. Die Neigung kommt aus
einem `pointermove`-Listener am Fenster, alles Übrige aus CSS. Ohne Zeigergerät
und bei `prefers-reduced-motion` entfällt es.

### Die Startseite

Die Startseite ist frei scrollbar. Erst der Kompass im Kopf öffnet die
Rundführung. `assets/portfolio/tour.js` liest Reihenfolge und Texte direkt
aus den acht Navigationsknöpfen. Die Tour startet manuell. „Auto“ fährt
durch längere Seiten und wechselt anschließend den Tab. Beim Scrollen oder
Eingreifen pausiert die Wiedergabe. Escape und × beenden die Tour vor Ort.

`explore.js` steuert die sichtbaren Gameplay-Clips und das Dropfall-Experiment.
Die Bilder im Album, im Devlog und in der Projektgalerie kommen aus dem
vorhandenen Bestand. Die Zeitachse und der Devlog verwenden die Angaben
aus den beiden Sprachfassungen der Seite. Das Bild für XRAI ist eine
Illustration, da betriebliche Screenshots nicht öffentlich sind.

Die Wortmarke ist das Original aus `assets/logo-wordmark-light.png`.
Überschriften verwenden Quicksand aus dem lokalen Designsystem.
`whale.js` erzeugt Körper, Augen und Flossen als animierte WebGL-2-Flächen.
`tide.js` zeichnet Licht und Partikel im Wasser und übernimmt bei fehlendem WebGL 2
auch den Wal als Vektorgrafik. Beim Scrollen schwimmt der Wal nach links.
Scrolltempo und Richtung beeinflussen Flossenschlag und Neigung. An der
Unterkante des Startbereichs geht er in den gezeichneten Begleiter über.
Der 3D-Wal wendet sich vor diesem Wechsel nach rechts. Der 2D-Wal schaut
durchgehend ins Bild und passt seine Neigung der Scrollrichtung an.
Am Seitenende bleibt er flach und waagerecht. Bei reduzierter Bewegung
erfolgt der Wechsel direkt. Der Wal lässt sich per Maus, Touch und
Pfeiltasten drehen. Bei WebGL 2 zeigt „Netz“ ein vereinfachtes Gitter der parametrischen Oberfläche. Doppelklick, Pos1 oder die Beschriftung setzen ihn zurück. Der Browsertest läuft mit
`node tools/check-portfolio.mjs` und benötigt Playwright Chromium.

`scene.css` regelt Layout, Übergänge und reduzierte Bewegung. `motion.js`
steuert den Himmel, das mobile Menü, die optionale Web-Audio-Musik und
das 15-Sekunden-Showreel. Das Reel lädt sechs Spielansichten erst beim
Öffnen. Bei reduzierter Bewegung wechseln die Bilder ohne Kamerafahrten.

- [Video Shotcraft](https://github.com/Vincentwei1021/video-shotcraft/tree/16e66b0/references/shots)
  liefert die Rezepte `title-demote-to-label`, `crash-zoom-punch` und
  `circle-match-iris`. Die Umsetzung ist eine eigene Canvas-Zeitleiste
  mit 450 Frames. Remotion wird im Browser nicht benötigt.
- [PixelFX](https://github.com/patch-gg/pixelfx/tree/5294518)
  liefert `shooting-stars` und den Renderer. Das lokale ES-Modul ist
  mit esbuild gebündelt. Lizenz und Hinweise liegen daneben.
- [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar/tree/439b98a/styles/pixel-rpg)
  ist die Stilreferenz für das 320 × 180 Pixel große Effektbild,
  die gestuften Animationen und den selbst komponierten Chiptune.

### Die Leiste ueber den Kacheln

Drei Ebenen, von grob nach fein:

**Art** teilt zuerst auf: *Alle*, *Projekte*, *Spiele*. „Projekte" ist das, was
Arbeit ist — bislang allein das Bestellsystem; alles andere sind Spiele oder
Spielkonzepte. Das Feld dazu heisst `art`. Dass **Alle** dabei ist und der
Standard bleibt, ist Absicht: mit nur zwei Knoepfen waere beim Aufschlagen der
Seite immer eine Haelfte versteckt, und bei einem Verhaeltnis von 1 zu 10 waere
das die falsche.

**Sortieren nach** kennt drei Ordnungen. *Empfohlen* ist die feste Reihenfolge
aus `PROJECTS`, die drei mit Trend-Rang zuerst. *Zuletzt gebaut* geht nach dem
Feld `stand`, einem `JJJJ-MM` aus dem jeweiligen Zeitraum in den Eckdaten; was
keinen Stand hat, weil noch kein Baustart war, rutscht ans Ende statt nach vorn.
*Name A–Z* sortiert mit `localeCompare(..., "de")`, damit Umlaute und
Kleinschreibung richtig einsortiert werden.

**Filter** klappt Genre und Geraet auf. Der Knopf traegt die Zahl der gesetzten
Filter, damit im zugeklappten Zustand sichtbar bleibt, dass etwas aktiv ist.

### Filter nach Genre und Geraet

Ueber dem Kachelraster stehen zwei Reihen Knoepfe. **Genre** hat bewusst nur sechs
grobe Schubladen — Idle, Strategie, Karten, Lernspiel, Experiment, Anwendung —
damit jeder Knopf mehrere Projekte trifft; feinere Begriffe haetten meist nur
einen Treffer gehabt. **Spielbar auf** trennt Handy und PC.

Innerhalb einer Reihe gilt **oder**, zwischen den Reihen **und**: „Idle oder
Karten, und davon nur das, was am Handy laeuft". Jeder Knopf traegt seine
Trefferzahl, gezaehlt gegen die jeweils andere Reihe — die Zahl zeigt also, was
ein Klick wirklich braechte. Findet eine Auswahl nichts, steht dort ein Hinweis
statt einer leeren Flaeche.

`geraete` steht nur an dem, was sich wirklich spielen laesst. Von den sechs
Browserspielen laeuft bislang allein **Dropfall** am Handy; die uebrigen fuenf
sind auf PC gesetzt. Projekte ohne Spielfassung — das Bestellsystem, die
Lernspiele, das Design-Dokument — tragen gar kein `geraete` und tauchen unter
keinem der beiden Geraeteknoepfe auf. Das ist gewollt: man kann sie nirgends
spielen.

Die Filter stehen bewusst **nicht** in der Adresse. Sonst legte jeder Knopfdruck
einen Verlaufseintrag an und die Zurueck-Taste kaeme nicht mehr aus den Projekten
heraus.

Auf dem Desktop rechnet das Wechselraster mit der **gefilterten** Laenge, nicht
mit der vollen Projektzahl — sonst bekaeme die letzte Kachel einer ungeraden
Auswahl nie die volle Breite.

### Die Detailseite

Drei Spalten: links das Hauptbild in einem Glasrand mit Pfeilen, in der Mitte
eine schmale senkrechte Spalte mit den Miniaturen, rechts die Textspalte.
Hauptbild und Zusatzbilder bilden eine gemeinsame Galerie, der Zustand `bild`
sagt, welches groß zu sehen ist. Die mittlere Spalte ist mit 126 px fest, damit
das Bild groß bleibt; passen mehr Miniaturen nicht ins Bild, scrollt sie.

In der Textspalte stehen Name und Beschreibung auf je einer Glasfläche, und
direkt darunter nebeneinander zwei gleich hohe Blöcke: links **Spielen**, rechts
die **Eckdaten** mit zweispaltigen Kennzahlen. Der Spielen-Knopf ist selbst eine
Glasfläche (`.mw-spielen`), keine Pille darauf — aqua getönt, damit er als
Hauptaktion liest. Gibt es kein Browserspiel, nehmen die Eckdaten über
`:only-child` die ganze Breite. Erst darunter folgt „Wie und wann gebaut" über
die volle Breite, dann die Links.

Die drei Spalten bekommen ihre `grid-column` ausdrücklich zugewiesen. Ohne das
rutschte bei Projekten ohne Zusatzbilder — die mittlere Spalte entfällt dann —
die Textspalte in die 126 px schmale Miniaturenspalte. `.mw-detail__bild +
.mw-detail__text` fängt genau diesen Fall ab und lässt den Text die freie Spalte
mitnehmen.

Die Glasflächen (`.mw-glas`) sind ein Nachbau von **LiquidGlassCard** von
dorianbaffier (kokonutui.com, MIT): ein SVG-Verzerrungsfilter aus `feTurbulence`
und `feDisplacementMap` liegt als `backdrop-filter` auf einer eigenen Ebene und
bricht den Hintergrund, darüber zeichnen gestapelte Inset-Schatten die Glaskante.

Wichtig ist die Füllung: **keine eigene dunkle Farbe**, sondern eine dünne helle
Scheibe (`rgba(255,255,255,.10)` über `blur(18px) saturate(1.6) brightness(1.06)`).
So nimmt das Glas an, was dahinter liegt, und hebt es nur leicht an — auf dem
hellen Wasser wird es hell, im dunklen Bereich dunkel. Eine feste dunkle Füllung
sah wie ein aufgeklebtes Rechteck aus.

Weil die Scheibe hell ist, wurde der Kontrast der weißen Schrift nachgemessen:
Titel 3,6:1 bei 48 px (Grenze für große Schrift 3:1), Fließtext 4,68:1
(Grenze 4,5:1), Eckdaten 12,8:1. Wer die Füllung heller macht, sollte das
erneut prüfen.

Der Filter wird in `glasFilterEinsetzen()` per JS erzeugt und nicht in die
Vorlage geschrieben: beim HTML-Parsen würden Attributnamen wie `baseFrequency`
kleingeschrieben und der Filter bliebe wirkungslos. Die Verzerrung läuft mit
`scale: 14` statt der Vorlagen-30 — auf großen Flächen schmiert der höhere Wert.
Wo `backdrop-filter: url()` nicht unterstützt wird (Safari, Firefox), fällt nur
die Brechungsebene aus; Unschärfe und Kante bleiben.

Die `GlassCard` des Design Systems ist weiterhin auf den übrigen Tabs im
Einsatz — ersetzt wurde sie nur auf der Detailseite.

Ein Klick öffnet keine fremde Seite und startet auch nicht direkt das Spiel,
sondern eine **Detailseite**: Hauptscreenshot und Galerie oben, darunter „Wie und
wann gebaut" mit Eckdaten, und ganz unten die Links zum jeweiligen Repository.
Wo ein Spiel im Browser läuft, sitzt dort zusätzlich „Jetzt im Browser spielen"
und öffnet es als Overlay. Das gilt auch auf dem Handy.

Die gemeinsame Vorlage enthält `PROJECTS` und `PROJECTS_DE`.
Neue Projekte müssen in beiden Sprachlisten stehen.

Enthalten sind zwoelf Projekte, in dieser Reihenfolge: Dropfall, Wavebreaker,
Chromatic, Reliktenschieber, XRAI Order System, Runecall, Harmonics, Dungeons & Diplomas,
Michis Mathe Universe, mindforge-playground, The Last Outpost und der
Flappy-Prototyp. Die ersten drei sind die mit Trend-Rang.

Der Devlog-Tab steht bewusst auf „bald" und bleibt leer, bis es echte Einträge
gibt.

## Adresse und Verlauf

Der sichtbare Zustand des Portfolios steht in kurzen Adressen: `/portfolio`
fuer den Start, `/projekte`, `/projekte/chromatic`, `/projekte/chromatic/spielen`,
`/ueber-mich`, `/der-wal`, `/labor`, `/ki-workflow`, `/devlog`, `/kontakt`. Ohne das führte die
Zurück-Taste am Handy aus der Seite heraus, sobald eine Detailansicht oder ein
Spiel offen war; jetzt schließt sie sie. Nebenbei lässt sich damit ein einzelnes
Projekt verschicken.

Tabwechsel, Detailansicht und Spiel legen über `zeige()` je einen Verlaufseintrag
an. Die Schließen-Knöpfe gehen über `schliesse()` denselben Weg zurück, damit kein
toter Eintrag liegen bleibt. Der Zähler `eigeneEintraege` merkt sich, ob es
überhaupt einen eigenen Eintrag gibt — bei einem direkt geteilten Link wird der
Zustand stattdessen ersetzt, sonst verließe Schließen die Seite.

Alle diese Pfade liefern dieselbe Datei `miwale Portfolio.dc.html` aus
(`docker/nginx.conf`, lokal `tools/games-preview.mjs`); welcher Reiter und
welches Projekt, liest die Seite aus dem Pfad. Damit `support.js`, `_ds/` und
`assets/` auch unter `/projekte/chromatic` gefunden werden, setzt die Datei
`<base href="/">`.

Auf der Spieleseite ist `/games/chromatic` ohne Schraegstrich die Spielseite,
`/games/chromatic/` mit Schraegstrich das mitgelieferte Spiel selbst.

Alte Links wie `/miwale%20Portfolio.dc.html#projekte/chromatic` gelten weiter:
nginx leitet den Dateinamen auf `/portfolio` um, der Browser behaelt den Teil hinter dem
Doppelkreuz, und die Seite ersetzt ihn durch die kurze Adresse.

## Mobile Grundlagen

Das Viewport-Meta der Mobil-Fassung trägt `viewport-fit=cover`. Ohne das liefert
`env(safe-area-inset-bottom)` auf iOS immer 0, und die Navileiste säße auf dem
Home-Indicator. Seitenrahmen und Sheet rechnen in `dvh` statt `vh`, damit die
ein- und ausfahrende Adressleiste die Höhe nicht springen lässt.

In der Desktop-Fassung steht `viewport-fit=cover` bewusst **nicht**: dort gibt es
keine Safe-Area-Angaben, und mit `cover` rutschte Inhalt im Querformat unter die
Notch.

## Rückkehr in den Tab

Browser halten weggeschaltete Tabs an: `requestAnimationFrame` ruht, Zeitgeber
werden gedrosselt, CSS-Animationen pausieren. Beim Zurückschalten liefen sie
sichtbar weiter, statt schon fertig zu sein — Elemente blendeten erneut ein, und
eine Kachel blieb unter dem alten Zeigerort geneigt stehen, bis man die Maus
bewegte.

`sofortFertig()` hängt an `visibilitychange` und `pageshow` und setzt beim
Sichtbarwerden alles in einem Rutsch in den Endzustand: Kachelneigung
zurücksetzen, einmalige Animationen per `finish()` ans Ende, alles im Bild ohne
Einblenden zeigen, dann `paintDepth()` und `scanReveal()`. Währenddessen liegt
`.mw-sofort` auf `<html>` und kappt alle Übergänge, damit nichts nachanimiert.

Der Sternenhimmel pausiert außerhalb des sichtbaren Bereichs, bei geöffnetem Showreel und in inaktiven Tabs.

Die Sperre wird über `requestAnimationFrame` **und** einen `setTimeout` von
150 ms gelöst. Nur über rAF wäre sie hängen geblieben, wenn der Browser gerade
keine Bilder liefert — und damit wären alle Übergänge dauerhaft tot.

## Design System

Unter `_ds/` liegt das miwale Design System: Tokens für Farben, Typografie,
Abstände, Radien, Elevation, Glas-Effekte und Motion, dazu die Komponenten in
`components/`. Die Dichteregeln des Systems gelten — ein Hintergrundeffekt pro
Sektion, ein BorderBeam pro Screen, ein Scroll-Set-Piece pro Seite.

## Projektvorschauen

Elf der zwoelf Projekte verwenden eigene Illustrationen in den Projektkacheln und auf
der Startseite, auf Desktop und Mobil. Der Reliktenschieber zeigt vorerst einen
Screenshot aus dem Spiel, bis eine Illustration entsteht. Die Zuordnung steht im Feld `preview`;
`shot` und `shots` behalten die bisherigen Detailbilder. Unter
`assets/games/previews/` liegen die PNG-Originale, die WebP-Webdateien
und die vollständigen Generierungsprompts in `prompts.md`. Die PNG-Originale
kommen nicht ins Image (`.dockerignore`).


### Minispiele

Über das Gamepad oder durch Scrollen ist auf jedem Tab außer „Der Wal“ ein Minispiel erreichbar.
Die sieben Spiele aus `assets/portfolio/arcade.js` verwenden dieselbe Reihenfolge
wie die Navigation. „Weiter zu …“ öffnet den Tab des nächsten Spiels. Gelöste
Rätsel zählen einmal. Die sieben Erfolge und der Start des Papierfliegers
werden unter `miwale.arcade.v1` im lokalen Browser gespeichert. Sind alle
acht Bedingungen erfüllt, erscheint auf der Startseite der Sternenwal.
Ohne verfügbaren Browserspeicher gilt der Fortschritt bis zum Neuladen. `node tools/check-arcade.mjs` spielt
alle sieben Spiele durch und prüft den erneuten Start des Papierfliegers.

### Tabwechsel

Die Kamerafahrt in `assets/portfolio/passage.js` folgt dem Wal beim Wechsel
über die obere Navigation. Die Reihenfolge der Tabs bestimmt die Richtung
von Wal und neuem Inhalt. Zunächst schwimmt der Wal los. Dann gleitet die
Seite zusammen mit ihrem Sternbild aus `sky.js` aus dem Bild. Die neue Seite
kommt aus der Gegenrichtung. Ferne Lichtpunkte und Lichtstrahlen bewegen
sich nur leicht. Der blau leuchtende Wal bleibt rund
eine Sekunde im Fokus, bevor der neue Bereich ins Bild gleitet. Außerhalb der Startseite schwimmt der gezeichnete Wal
am linken Rand weiter. Bei reduzierter Bewegung entfällt die Kamerafahrt.
Escape beendet die Fahrt sofort. `node tools/check-passage.mjs` prüft
Desktop, Mobilmenü, schnelle Zielwechsel und die Rückkehr zur Startseite.

### Bewegung und Effekte

Der Knopf unten links öffnet die drei Stufen mit einem statischen Vorschaubild.
Voll zeigt die Kamerafahrt, bewegte Inhalte und Lichtspuren. Bei Low schwimmt
der Wal vor einem ruhigen Hintergrund. Inhalte blenden an Ort und Stelle über.
Aus wechselt unmittelbar und stoppt die automatischen Bewegungen.
Ohne gespeicherte Wahl gilt Voll, bei reduzierter Systembewegung Aus.
Der Browser speichert die Auswahl unter `miwale.effects.v1` und den einmaligen
Hinweis nach der ersten abgeschlossenen Fahrt unter `miwale.effects.v1.hint`.
`node tools/check-effects.mjs` prüft alle Stufen und den Hinweis.
