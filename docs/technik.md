# Lokal ansehen, Ladezeit, Teilen und Suche

## Lokal ansehen

Die Canvas-Dateien laden ihre Styles per `fetch`, über `file://` bleibt die Seite
deshalb leer. Der Vite-Server kennt die kurzen Adressen und die Spiele:

```bash
npm run dev
```

Die Seite lädt bei jeder Änderung an `shop/`, `index.html`, dem Portfolio, `_ds/` oder `assets/` von selbst neu, auch auf Unterseiten wie `/library` (`tools/games-preview.mjs`, `handleHotUpdate`). Die Skripte sind keine Module, Vite allein würde das nicht tun. Laufen mehrere Dev-Server (die Dev-Zentrale zeigt sie), zeigt jeder den aktuellen Stand – Port im Browser prüfen.

Ein einfacher Server wie `python -m http.server` zeigt nur die Startseite;
`/projekte/...` und `/games` kennt er nicht.

## Ladezeit

Was eine Seite beim Öffnen lädt, misst `node tools/ladezeit.mjs <basis>
[--mobil]` (Anfragen, übertragene KB je Art, größte Dateien, LCP, fremde
Hosts, Konsolenfehler). Lokale Zeiten schwanken; die Bytes sind der
verlässliche Vergleich.

- **Keine fremden Server.** Schriften liegen in `assets/fonts/` (Quicksand,
  Manrope, JetBrains Mono; variable woff2, Latin und Latin-Ext, SIL Open Font
  License), React in `assets/vendor/` (byte-gleich mit den SRI-Hashes in
  `support.js`, das Portfolio lädt es vor `support.js`). Google Fonts blockierte
  die CSP der Spieleseite ohnehin, dort lief sie in Arial. Die CI prüft, dass
  `fonts.googleapis`, `fonts.gstatic` und `unpkg.com` nicht zurückkommen.
  Achtung beim Neu-Export des Design Systems: `_ds/.../tokens/fonts.css` darf
  den Google-Import nicht zurückbringen.
- **Bilder als WebP.** Screenshots mit Qualität 85, Pixel-Art-PNGs mit
  Transparenz verlustfrei. Logo und Maskottchen sind Palette-PNGs mit exakt
  denselben Pixeln. Trailer höchstens 960×540 (VP9, CRF um 34).
- **Caching** (`docker/nginx.conf`): `assets/fonts/` und `assets/vendor/` ein
  Jahr `immutable` — eine neue Version braucht einen neuen Dateinamen.
  `assets/` und `styles/shots/` einen Tag, danach eine Woche
  `stale-while-revalidate`. HTML, Seitenskripte und CSS fragen weiter bei
  jedem Aufruf nach (`max-age=0`), damit ein Deployment sofort ankommt.
- **Kompression** gilt für beide Hosts, also auch für die Spiel-Bundles auf
  `play.miwale.com`.
- Im **Datensparmodus** des Browsers starten die Trailer nicht von selbst.

## Teilen, Suche und Presse

Die Spieleseite ist eine Ein-Seiten-App: `index.html` hat ein leeres `#app`, den
Rest zeichnet `shop/shop.js`. Discord, X, WhatsApp und viele Crawler (auch KI)
führen kein JavaScript aus und sahen deshalb bei jedem Spiel dieselbe Vorschau.
Darum entstehen beim Bauen aus dem Katalog (`shop/spiele.js`) eigene Seiten:

| Adresse | Was |
| --- | --- |
| `/` | Startseite mit Spieleliste, `canonical` und JSON-LD (`WebSite`, `Organization`, `ItemList`) im HTML |
| `/games/<id>` und `/games/<id>/spielen` | je Spiel: eigener Titel, Beschreibung, Vorschaubild, JSON-LD (`VideoGame`, `BreadcrumbList`) und der Text im HTML. `shop.js` ersetzt den Inhalt beim Start wie bisher |
| `/press/` und `/press/miwale-presskit.zip` | Presse-Seite und Presskit: Fakten, Texte (EN/DE), Logo, Maskottchen, Farben, je Spiel Screenshots, Trailer und Teilen-Karte |
| `/sitemap.xml`, `/robots.txt` | alle Spiele, Portfolio, Styles; `/admin`, `/dev`, `/usage`, `/api` ausgeschlossen |
| `/feed.xml` | Atom-Feed: neue Spiele und Neuigkeiten. Kein Konto, keine E-Mail-Adresse |

`tools/seiten.mjs` schreibt das (Bibliothek: `tools/seiten-lib.mjs`). Es steht
**nicht im Repository**: Das Dockerfile ruft es beim Bauen auf, `npm run build`
ebenso (nach `dist/`), und der Vite-Server baut jede Seite bei der Anfrage neu.
So veraltet nichts. nginx liefert `/seiten/spiel/<id>.html`, und ein Spiel ohne
eigene Datei bekommt weiter die allgemeine `index.html`.

- **Teilen-Karten** (`assets/og/<id>.jpg`, 1200×630, JPEG): Screenshot, Logo, Name,
  Kurztext, Tags, „Play free“. `node tools/og-bilder.mjs` erzeugt die fehlenden,
  `--alle` alle neu, oder mit ids. Sie liegen im Repository;
  `tools/sync-games.mjs` erzeugt sie für neu aufgenommene Spiele selbst. Fehlt
  eine, zeigt die Seite `assets/og/miwale.jpg`.
- **Neuigkeiten** zu einem Spiel: im Katalogeintrag
  `neuigkeiten: [{ datum: "2026-11-01", titel: { en, de }, text: { en, de } }]`.
  Sie erscheinen im Feed.
- **Presskit** pflegen: Texte (`BOILERPLATE`), Farben und Kontakt stehen oben in
  `tools/seiten-lib.mjs`. Die Entwürfe der Beschreibung bitte lesen und anpassen.
- Prüfen: `node --test tools/seiten.test.mjs` (CI). Die CI ruft außerdem Spielseite,
  Startseite, Sitemap, Feed und ZIP im gebauten Image ab.
- Link-Vorschau testen: ohne JS, z. B. `curl -s https://miwale.com/games/dropfall | grep og:`,
  oder mit den Debuggern von Facebook und X (zeigen auch alte Zwischenspeicher neu an).
