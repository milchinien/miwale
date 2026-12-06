# Profil, Perlen und Erfolge

Wer angemeldet ist (Konten, siehe oben), bekommt ein **Profil**: Spielzeit je Spiel,
Level, Erfolge, **Perlen** und einen Perlen-Shop, in dem sich das Profil anpassen
lässt. Alles ist Optik und kostenlos erspielbar; Geld spielt keine Rolle.

| Adresse | Was |
| --- | --- |
| `/profile` | das eigene Profil mit Anpassen, Vitrine (3 Erfolge), Einstellungen und Perlen-Verlauf |
| `/u/<name>` | das Profil eines anderen, so wie es der Server freigibt |
| `/library` | Bibliothek wie bei Steam: links alle Spiele (Suche, Favoriten zuerst), rechts Regale mit Kacheln – Favoriten, Zuletzt gespielt, Alle Spiele (sortierbar). Stern auf der Kachel = Favorit, Play-Knopf startet direkt |
| `/library/<id>` | ein Spiel in der Bibliothek: Spielen, Spielzeit, zuletzt gespielt, Erfolge (freigeschaltete zuerst, neueste oben, dann nach Fortschritt), Favorit, Link zur Shop-Seite |
| `/pearls` | Perlen-Shop: Avatare, Rahmen, Banner, Namensstile, Titel, Akzentfarben |

**Anmelden** öffnet überall ein Fenster in der Mitte (wie bei den meisten großen Seiten): Wal, „Anmelden oder registrieren“, je Anbieter ein Knopf mit Logo („Weiter mit Google/Discord“). Jeder Link mit `data-anmelden` öffnet es (`shop/konto.js`); ohne JavaScript führt derselbe Link auf `/account`. Neue Konten wählen danach auf `/account` ihren Namen – dieselbe Karte, mitten auf der Seite. Am Handy kommt das Fenster als Blatt von unten.

In der Kopfzeile stehen Home · Library · Game Requests · Pearl Shop und rechts ein
Chip mit Avatar, Level und Perlen. Unter 860 px Breite wandern die Reiter als
Leiste nach unten (mit Profil als fünftem Reiter), wie in einer App. Der Chip ersetzt
dort „Sign in“ nur, wenn jemand angemeldet ist.

**Sichtbarkeit.** Das Profil ist öffentlich, **die Spielzeit privat**, bis man „Meine
Spielzeit zeigen“ einschaltet. Perlenstand und Verlauf sieht niemand außer einem selbst.
Ein verstecktes Profil liefert Fremden 404. `robots.txt` bittet Suchmaschinen, `/u/`,
`/profile` und `/library` nicht aufzulisten. Der Datenschutztext (`shop/datenschutz.js`),
der Datenabruf (`/api/konto/daten`) und das Löschen des Kontos kennen das Profil.

**Ohne Konto** zählt die Spielzeit trotzdem: im Browser (`localStorage`, Schlüssel `miwale-spielzeit`, nur auf diesem Gerät), ebenso Favoriten. Meldet man sich an, wird beides einmal ins Profil übernommen (`POST /api/profil/import`, je Spiel höchstens 6 Stunden, je Konto höchstens 20; für die Zeit selbst gibt es keine Perlen, nur Spielzeit-Erfolge können dadurch frei werden). Mit Konto zählt der Server.

**Favoriten:** Stern auf Kachel, Spielseite der Bibliothek oder der Shop-Seite (`data-fav-knopf`). Mit Konto `POST /api/profil/favorit { spiel, an }`, sonst im Browser.

**Spielzeit** zählt nur, solange das Spielfenster offen und der Tab sichtbar ist. Alle 30
Sekunden kommt ein Herzschlag (`shop/profil.js`); der Server schreibt nur die Zeit gut, die
seit dem letzten Herzschlag **wirklich** vergangen ist (höchstens 90 s, höchstens einer je
20 s, also zählen zwei Tabs nicht doppelt) und nur bis zur Tagesgrenze (12 h, 24 Perlen
aus Spielzeit). Das ist kein Schutz gegen jemanden, der die Anfragen von Hand sendet,
sondern dagegen, dass sich das lohnt: Perlen kaufen nur Optik, alles ist tempobegrenzt.

**Regeln und Katalog** stehen in `shop/profil-katalog.js` — die eine Datei, aus der die
Seite Shop und Profil zeichnet und gegen die der Server Preise, Voraussetzungen und
Erfolge prüft (`REGELN` oben: 1 Perle je 5 Minuten, Besuchsbonus, Bewertung, Game Request,
Level-Belohnung). Zu jedem Spiel entstehen von selbst ein Avatar, ein Banner (kaufbar nach
10 Minuten in diesem Spiel) und drei Spielzeit-Erfolge (10 Min, 1 Std, 10 Std). Neuer
Gegenstand: Eintrag in `ITEMS` (die `id` nie ändern, sonst verlieren Spieler ihren Kauf).
Neuer Erfolg der Plattform: Eintrag in `ERFOLGE` **und** die Bedingung in `PRUEFER` in
`server/profil.mjs` (der Test schlägt fehl, wenn eines fehlt). Texte immer en und de.

**Erfolge in einem Spiel.** Ein Spiel meldet sie über das SDK (`public/sdk/miwale.js`,
eine kleine Datei zum Kopieren ins Spiel, kein Nachladen von miwale.com):

```js
miwale.achievement("first-win");   // Spiel läuft nicht auf miwale.com? Dann tut es nichts.
```

Das Spiel schickt nur eine Nachricht an das Fenster darüber (`postMessage`). Die Seite
nimmt sie an, wenn sie aus dem Rahmen des gerade geöffneten Spiels kommt und jemand
angemeldet ist; der Server nimmt nur ids aus dem Katalog an (`SPIEL_ERFOLGE`) und nur,
wenn der Spieler dort schon gespielt hat. Ein Erfolg zählt einmal. **Es gibt noch keine
Erfolge in den Spielen**: Sie müssen in den Spiel-Repositories gemeldet **und** in
`SPIEL_ERFOLGE` eingetragen werden — ein Erfolg, der nie kommen kann, soll nicht auftauchen.

**Dienst:** `server/profil.mjs`, erreichbar unter `/api/profil/` (nginx, derselbe Prozess
wie die anderen Dienste). Gespeichert wird in `profile.json` im Datenordner, gesammelt alle
paar Sekunden (und beim Beenden). Verwaltung mit dem Passwort der Verwaltung:
`GET /api/profil/admin/profile` (Liste), `PUT …/profile/<konto-id>` mit `{ "perlen": 50 }`
(gutschreiben oder abziehen), `DELETE …/profile/<konto-id>` (zurücksetzen). Bewertungen
und Game Requests melden dem Profil über `beiBewertung` und `beiIdee` (`server/start.mjs`).
Lokal (`npm run dev`) liegen die Daten in `.bewertungen-dev/`; zum Ausprobieren melde dich
mit dem Test-Anbieter an und schenke dir Perlen: `curl -X PUT -H "Authorization: Bearer dev"
-H "Content-Type: application/json" -H "Origin: http://localhost:5310" -d '{"perlen":500}'
http://localhost:5310/api/profil/admin/profile/<konto-id>` (die Id steht in der Liste).

Prüfen: `node --test tools/profil.test.mjs` (Katalog, Regeln, Tagesgrenzen, Shop,
Sichtbarkeit, Neustart, Löschen; CI).
