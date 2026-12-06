# Game Style Library (miwale.com/styles)

Eine offene Seite **für KIs**: 34 fertige Grafik-Styles, so genau beschrieben,
dass eine KI sie für ein eigenes Projekt übernehmen kann. Viele KIs erfinden
schlechte Styles; hier kopieren sie einen, der funktioniert. Es geht **nur um
Design**: Texte, Specs und Vorschauen erwähnen kein Spiel und keine
Spielmechanik (der Test prüft das über `GAME_WORDS` in `tools/styles-lib.mjs`).
Die Texte sind englisch.

Jeder Style ist in sechs trennbare **Design-Elemente** zerlegt: World,
Characters, Props, Effects, Atmosphere, UI & type. Palette und Render-Technik
gelten für alle.

Jeder Style liegt in `public/styles/library/<id>/` mit drei handgeschriebenen
Dateien – das Format steht in `public/styles/library/AUTHORING.md`:

| Datei | Inhalt |
| --- | --- |
| `STYLE.md` | Die vollständige Spec mit festen Abschnitten, je einer pro Element, dazu Palette, Schriften, Technik, Do/Don't, Rezept, Code, Performance, fertiger Prompt |
| `spec.json` | Dieselben Fakten als Tokens, nach Elementen gruppiert (`world`, `characters`, `props`, `effects`, `atmosphere`, `ui`) |
| `starter.js` | Starter-Code ohne Abhängigkeiten: Palette, Kern-Techniken und `draw(ctx, w, h, t)` |

Die visuelle Referenz jedes Styles ist das Modul `public/styles/js/styles/<id>.js`.

## Seiten

| Adresse | Was |
| --- | --- |
| `/styles/` | Galerie mit Filter, Suche, Mixer-Einstieg und „My designs“ |
| `/styles/<id>/` | Eigene Seite pro Style: Live-Szene, Standbilder, dann je Element ein Abschnitt mit eigener Live-Vorschau, Spec, Tokens und „Copy … spec“; danach Technik und Prompt |
| `/styles/mix/` | **Mix your own design**: pro Element einen Quell-Style wählen, Live-Vorschau, speichern, Link, Prompt |
| `/styles/design/?name=…&w=…&c=…&p=…&e=…&a=…&u=…` | Seite eines gemischten Designs (teilbarer Link) |
| `/styles/stage.html` | Die Vorschau-Engine (in Iframes eingebettet) |

`stage.html` (`js/stage.js`) lädt die Original-Module und baut daraus einen
zusammengesetzten Style: jeder Hook kommt aus dem Style, der für sein Element
gewählt ist (`?world=…&chars=…&props=…&fx=…&atmo=…&ui=…`, oder `?style=<id>`
für alle). `&view=` zeigt das ganze Design (`scene`) oder ein Element allein
(`world`, `characters`, `props`, `effects`, `atmosphere`, `ui`). Zwei Regeln
machen das Mischen stabil:

- `drawGroundOverlay` bereitet in vielen Modulen das Bild vor (Kamera-Versatz
  der Pixel-Blits, Lichtkarten, Nebel). Es läuft für jeden beteiligten Style;
  wo dessen Boden nicht zu sehen ist, gegen einen stummen Kontext.
- Ist ein Element Pixel-Art, läuft der ganze Mix in dessen Pixelraster –
  Pixel-Module blitten in Art-Pixeln und würden auf einer HD-Welt schrumpfen.

Gespeicherte Mixe liegen im `localStorage` des Browsers
(`miwale-style-mixes`); geteilt wird über den Link.

## Bewertungen und Ranglisten

Alles lässt sich mit Daumen hoch oder runter bewerten, ohne Konto, eine Stimme
je Gerät (dieselbe Gerätekennung `miwale-geraet` wie bei den Spielbewertungen):

| Ziel | Wo | Wirkung |
| --- | --- | --- |
| `style:<id>` | Kacheln der Galerie, Kopf der Style-Seite | Galerie sortiert standardmäßig nach Beliebtheit, die Top 3 tragen Abzeichen |
| `el:<id>:<element>` | jeder Element-Abschnitt, Mixer („Rate the … of …“) | Im Mixer stehen je Element die beliebtesten Quellen vorn |
| `mix:<id>` | Community-Designs | Rangliste der Community-Designs (Mixer und Startseite) |

Gereiht wird nach der unteren Grenze des Wilson-Intervalls (95 %), damit drei
von drei Stimmen nicht vor 90 von 100 stehen. Aus dem Mixer lässt sich ein Mix
**in die Community veröffentlichen** (Name mit Wortfilter, mindestens zwei
Quell-Styles; gleiche Mixe gibt es nur einmal). Dienst: `server/stimmen.mjs`
unter `/api/stimmen/`, im selben Prozess wie die Bewertungen, Datei
`stimmen.json` im Datenordner. Welche Styles es gibt, liest er aus
`styles/styles.json` (`STIMMEN_KATALOG`). Verwaltung: `GET`/`DELETE
/api/stimmen/admin/mixe[/<id>]` mit dem Passwort der Verwaltung als Bearer.
Tests: `node --test tools/stimmen.test.mjs`.

## Styles für die Bibliothek und Vorschaubilder

Neben den 20 Styles des Game-Jam-Prototyps gibt es Styles, die eigens für die
Bibliothek entstanden sind (`ORIGINALS` in `tools/styles-lib.mjs`, in der
Galerie „✦ New“). Einige davon sind **Varianten** (`VARIANTS` in
`tools/styles-lib.mjs`): Sie bauen auf der Technik eines vorhandenen Styles
auf, sehen aber deutlich anders aus; Galerie und Style-Seiten verweisen
gegenseitig darauf („⟲ Variant of …“). Ein Style ist immer ein Modul in `js/styles/<id>.js`, das
in `play.html` eingetragen ist.

`node tools/shots-styles.mjs <id> | --all` erzeugt die fünf Vorschaubilder
in `shots/` – nur Design, ohne Spiel-HUD: Szene und dichte Szene
(`stage.html`, `&dense`), Weitsicht (Kartenmodus von `play.html`), UI-Kit
(`stage.html?view=ui`) und eine Nahaufnahme. Chromium kodiert das WebP selbst.
Danach rechnet es für jedes neue Bild eine 800 px breite Fassung nach
`shots/klein/` (`tools/shots-klein.mjs`, einzeln: `node tools/shots-klein.mjs`).
Galerie, Mixer und Collagen laden nur diese; die großen Shots (bis 600 KB)
laden erst die Detailseiten und die Lightbox. Der Style-Test schlägt fehl,
wenn eine kleine Fassung fehlt.

`node tools/build-styles.mjs` erzeugt aus den Library-Ordnern `styles.json`,
`llms.txt`, `llms-full.txt`, die Seiten `/styles/<id>/` und `/styles/design/`
(aus der Vorlage `design.html`, mit vorgerenderter Spec für Leser ohne JS) und
die statische Linkliste in `index.html`. nginx liefert die Spec-Dateien als
UTF-8-Text mit `Access-Control-Allow-Origin: *` aus.

Prüfen:

```bash
node --test tools/styles.test.mjs   # Schema, Elemente, Design-only-Wortwahl, generierte Dateien aktuell (CI)
node tools/check-styles.mjs [id]    # zusätzlich im Browser: starter.js zeichnet, Vorschau-PNG zum Vergleichen
```

Ein neuer Style: Modul nach `js/styles/`, Screenshots nach `shots/`, Ordner
`library/<id>/` nach `AUTHORING.md`, Gruppe in `GROUPS` von
`tools/build-styles.mjs`, dann `node tools/build-styles.mjs`.
