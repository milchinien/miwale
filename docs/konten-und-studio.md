# Konten, Studio und Sicherheit
## Konten

Spielen geht immer ohne Konto. Eines braucht nur, wer eine Bewertung mit Text
schreibt oder einen Game Request schickt. Oben rechts steht "Sign in" bzw. der
Name; `/account` ist die Kontoseite, `/privacy` die Datenschutzerklaerung.
Dienst in `server/konten.mjs`, Oberflaeche in `shop/konto.js` und
`shop/identitaet.js`.

- **Anmelden nur mit Discord oder Google** (OAuth 2.0 mit PKCE, ganz auf dem
  Server). Es gibt keine Passwoerter und keine E-Mail-Adressen. Von Discord wird
  nur `identify`, von Google nur `openid` erfragt. Die Kennung des Anbieters
  wird sofort mit einem Geheimnis des Servers gehasht (HMAC, Datei
  `/data/konten-geheimnis`); gespeichert werden nur dieser Hash, der gewaehlte
  Name, Zeitpunkte und die Bestaetigung "mindestens 13".
- **Namen.** 3-20 Zeichen aus `A-Z a-z 0-9 _ -`, eindeutig ohne Ruecksicht auf
  Gross/klein, nichts mit "miwale", "admin" u. ae., Wortsperrliste gilt auch hier.
- **Sitzung.** Zufaelliges Token im Cookie `__Host-sitzung` (HttpOnly, Secure,
  SameSite=Lax), auf dem Server nur als SHA-256. 30 Tage ab dem letzten Besuch.
  Abmelden, auf allen Geraeten abmelden.
- **Fremde Seiten.** Jede aendernde Anfrage an `/api/` muss `Origin:
  https://miwale.com` tragen und darf laut `Sec-Fetch-Site` nicht von einer
  anderen Adresse kommen (`herkunftOk()` in `server/gemeinsam.mjs`).
- **Selbst loeschen und Auskunft.** Auf `/account`: Daten als JSON
  herunterladen, Konto loeschen (samt Bewertungen, Game Requests und Bildern,
  sofort).
- **Verwaltung.** Reiter "Konten" unter `/admin/`: sperren, entsperren,
  loeschen. Gesperrte Konten schreiben nichts mehr; loescht sich ein gesperrtes
  Konto, bleibt nur sein Hash, damit es nicht neu anfaengt. Bei jeder Bewertung
  und jedem Game Request steht, von welchem Konto er kommt, samt "Konto sperren".
- **Lokal.** `npm run dev` bietet eine Test-Anmeldung an ("Test sign-in (local
  only)"): beliebige Kennung eingeben, gleiche Kennung = gleiches Konto. Die gibt
  es nur in `tools/dienste-dev.mjs`, nie im Container, und nur vom eigenen
  Rechner aus (nicht vom Handy im WLAN).

## Spiele unter eigener Adresse (play.miwale.com)

Die Spiele laufen im iframe. Laegen sie unter `miwale.com`, haetten sie dieselben
Rechte wie die Seite: Ein fehlerhaftes oder boeswilliges Spiel (sie kommen auch
automatisch von GitHub) koennte im Namen eines angemeldeten Besuchers schreiben
oder sein Konto loeschen. Darum bekommen sie eine eigene Adresse.
`docker/nginx.conf` hat dafuer einen zweiten Server-Block `play.*`, der nur
`/games/` ausliefert, keine Dienste und keine Verwaltung.

Solange `SPIELE_ADRESSE` leer ist, laufen die Spiele wie bisher unter
`miwale.com` -- und **Anmelden ist aus** (`server/start.mjs` bietet dann keinen
Anbieter an). Konten gibt es erst, wenn die Spiele getrennt laufen.

**Uebergang.** Solange kein Anbieter aktiv ist, laufen Bewertungen und Game
Requests wie vor den Konten: Text und Einreichen gehen ohne Konto, je Geraet,
der Knopf "Sign in" ist ausgeblendet (`kontenPflicht()` in
`server/gemeinsam.mjs`, `kontenAktiv()` in `shop/identitaet.js`). Sobald
Discord oder Google eingerichtet ist, braucht Schreiben ein Konto, und was ein
Geraet vorher eingereicht hat, uebernimmt das Konto beim ersten Anmelden auf
diesem Geraet. Lokal zeigt `MIWALE_OHNE_KONTEN=1 npm run dev` diesen Zustand. Mit `SPIELE_ADRESSE=https://play.miwale.com` zeigt das
Spielfenster dorthin, und `miwale.com/games/<id>/...` leitet um
(`docker/30-umgebung.sh`). Spielstaende im localStorage haengen an der Adresse:
Wer schon unter `miwale.com` gespielt hat, faengt unter `play.miwale.com` neu an.

### Anmelden einschalten (Checkliste)

Alles kostenlos. Reihenfolge einhalten: ohne getrennte Spiele-Adresse bleibt
Anmelden aus, auch wenn die Zugänge gesetzt sind.

1. **Spiele-Adresse.** DNS: `play.miwale.com` auf denselben Server wie
   `miwale.com`. Im Ingress (`dev-cloud-server-config`, campsite-nginx) einen
   Server-Block für `play.miwale.com` mit TLS, der wie `miwale.com` an den Container
   `miwale:8080` weiterleitet und den `Host` mitschickt. Prüfen:
   `curl -I https://play.miwale.com/games/wavebreaker/` → 200,
   `curl -I https://play.miwale.com/` → 404.
2. **Google.** [console.cloud.google.com](https://console.cloud.google.com) → neues
   Projekt → „APIs & Dienste“ → „OAuth-Zustimmungsbildschirm“: Typ *Extern*, App-Name
   „miwale“, Support-Mail, autorisierte Domain `miwale.com`, Datenschutz-Link
   `https://miwale.com/privacy`; nur der Bereich `openid`. Dann „Anmeldedaten“ →
   „OAuth-Client-ID“ → *Webanwendung*, autorisierte Weiterleitungs-URI genau
   `https://miwale.com/api/konto/rueckruf/google`. Client-ID und -Secret notieren.
   Den Zustimmungsbildschirm auf „In Produktion“ stellen, sonst dürfen sich nur
   eingetragene Testnutzer anmelden.
3. **Discord.** [discord.com/developers/applications](https://discord.com/developers/applications)
   → „New Application“ („miwale“, Logo) → „OAuth2“: Redirect genau
   `https://miwale.com/api/konto/rueckruf/discord`. Client-ID und (mit „Reset Secret“)
   das Secret notieren. Kein Bot, keine weiteren Rechte.
4. **Server.** In die `.env` neben `deploy/docker-compose.prod.yml` (nie ins Repo):
   ```
   SPIELE_ADRESSE=https://play.miwale.com
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   DISCORD_CLIENT_ID=...
   DISCORD_CLIENT_SECRET=...
   BEWERTUNGEN_ADMIN_PASSWORT=<lang und zufällig, z. B. openssl rand -base64 33>
   ```
   Dann `docker compose -f docker-compose.prod.yml up -d`. Das Log darf keine
   Zeile „Anmelden ist aus“ mehr zeigen (`docker logs miwale | head`).
   Kürzer: `deploy/anmelden-einschalten.sh` erledigt Schritt 4 und 5 in einem
   Lauf (fragt die Secrets verdeckt ab, prüft vorher `play.miwale.com`):
   ```
   cd /home/tobias/projects/miwale
   curl -fsSLO https://raw.githubusercontent.com/milchinien/miwale/main/deploy/anmelden-einschalten.sh
   bash anmelden-einschalten.sh
   ```
5. **Prüfen.** `curl -s https://miwale.com/api/konto/ich` zeigt
   `"anbieter":["discord","google"]`. Auf der Seite erscheinen „Sign in“, die Reiter
   „Pearl Shop“ und „Profile“; einmal mit jedem Anbieter anmelden, Namen wählen,
   abmelden, wieder anmelden (dasselbe Konto), Daten herunterladen, ein Testkonto löschen.
6. **Backup.** Das Volume `miwale-bewertungen` (`/data`: Konten, Profile, Bewertungen,
   Game Requests, `konten-geheimnis`) gehört ins nächtliche Backup. Geht
   `konten-geheimnis` verloren, erkennt der Server niemanden wieder.

Sicherheit kurz: Secrets nur in der `.env` auf dem Server; ein geleaktes Secret im
Google- bzw. Discord-Portal sofort neu erzeugen und in der `.env` tauschen. Die
Rückkehr-Adressen sind fest eingetragen, fremde Ziele lehnt der Anbieter ab.

## Studio (miwale.com/studio) und Verwaltung (miwale.com/admin)

Plan und Datenmodell: [`docs/studio-plan.md`](studio-plan.md).

- **Studio** (`server/studio.mjs`): Jede/r mit Konto (Discord, Google oder E-Mail +
  Passwort) legt Projekte an, füllt die feste Shopseite aus (Texte, Genre, Tags,
  Sprachen, Grafiken, Trailer, Fragebogen zu Inhalten, Datenschutz, Rechte) und lädt
  einen Web-Build als ZIP hoch. Checkliste: Seite → Grafiken → Inhalt → Rechte →
  Technik → Build → Datum → Einreichen. Bei jeder Einreichung geht eine Mail an die
  Admins; nach der Freigabe veröffentlicht der Entwickler selbst (sofort oder zum Datum).
- Hochgeladene Spiele sind fremder Code und laufen **nur** unter play.miwale.com
  (`/community/<slug>/`, Testlinks `/vorschau/<build>/`). Ohne `SPIELE_ADRESSE` nimmt
  das Studio keine Builds an.
- **Verwaltung** (`server/verwaltung.mjs`, `public/admin/`): Admins mit Name, Passwort
  und 2FA (TOTP-App). Das erste Konto legt man unter miwale.com/admin mit dem alten
  `BEWERTUNGEN_ADMIN_PASSWORT` an; danach gilt das alte Passwort nicht mehr. Reiter:
  Einreichungen prüfen, Spiele (ausblenden/hervorheben), Seite (Banner, Studio
  offen/zu, Grenzen, Genres, Mail-Empfänger), Admins, Postausgang.
- **Mails** (`server/post.mjs`) per SMTP: `SMTP_HOST`, `SMTP_PORT` (465 TLS, 587
  STARTTLS), `SMTP_BENUTZER`, `SMTP_PASSWORT`, `SMTP_ABSENDER`, optional `MELDUNG_AN`
  in der `.env` auf dem Server. Ohne SMTP landen Mails nur im Postausgang der Verwaltung.
- Daten: `/data/studio` (Projekte, Medien, Builds), `/data/verwaltung.json`,
  `/data/einstellungen.json`, `/data/postausgang.json`. Alles im Volume, gehört ins Backup.

## Sicherheits-Koepfe

`docker/sicherheit.conf` fuer alles (nosniff, Referrer-Policy, X-Frame-Options,
Permissions-Policy, HSTS), `docker/sicherheit-seite.conf` zusaetzlich fuer die
Spieleseite mit einer Content-Security-Policy ohne eingebettete Skripte. Die CI
prueft beides.

**Produktion einmalig einrichten.** Auf dem Server neben
`docker-compose.prod.yml` eine `.env` mit `BEWERTUNGEN_ADMIN_PASSWORT=...`
anlegen und die aktualisierte Compose-Datei dorthin kopieren. Sie bindet das
Volume `miwale-bewertungen` an `/data`. Ohne Volume sind alle Bewertungen nach
dem naechsten Deployment weg.

**Konten einrichten** (einmalig, kostenlos). Die Reihenfolge ist wichtig:
ohne `play.miwale.com` bleibt Anmelden aus.

1. **play.miwale.com:** DNS-Eintrag wie fuer `miwale.com` und im Ingress
   (`dev-cloud-server-config`, campsite-nginx) einen Server-Block fuer
   `play.miwale.com` mit TLS, der wie `miwale.com` an `miwale:8080` weitergibt
   und den Host mitschickt (`proxy_set_header Host $host`). Pruefen:
   `https://play.miwale.com/games/wavebreaker/` laedt. Dann
   `SPIELE_ADRESSE=https://play.miwale.com` in die `.env`.
2. **Discord:** <https://discord.com/developers/applications> -> New
   Application -> OAuth2. Redirect `https://miwale.com/api/konto/rueckruf/discord`
   eintragen. Client ID und Client Secret in die `.env`:
   `DISCORD_CLIENT_ID=...`, `DISCORD_CLIENT_SECRET=...`.
3. **Google:** <https://console.cloud.google.com/> -> neues Projekt -> "Google
   Auth Platform" -> Branding (App-Name miwale, Support-Mail) -> Zielgruppe
   "Extern" -> Clients -> "Webanwendung". Autorisierte Weiterleitungs-URI
   `https://miwale.com/api/konto/rueckruf/google`. Nur der Bereich `openid`
   wird gebraucht, dafuer ist keine Google-Pruefung noetig. In die `.env`:
   `GOOGLE_CLIENT_ID=...`, `GOOGLE_CLIENT_SECRET=...`.
4. `docker compose -f docker-compose.prod.yml up -d`. Fehlt ein Anbieter, bietet
   die Seite ihn einfach nicht an.
5. **Backup:** `/data` (Volume `miwale-bewertungen`) naechtlich sichern, z. B.
   `docker run --rm -v miwale-bewertungen:/data -v /backup:/b alpine tar czf /b/miwale-$(date +%F).tgz -C /data .`
   per Cron. Die Sicherung enthaelt `konten-geheimnis` -- so geschuetzt ablegen
   wie die `.env`.

Secrets gehoeren nur in die `.env` auf dem Server, nie ins Repository.
