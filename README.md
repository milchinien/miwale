# miwale

Portfolio-Website von **miwale** — einem angehenden Ein-Personen-Game-Studio,
das Spiele mit KI-Unterstützung baut. Der Name steht für
**mi**chel · **wa**ggoner · **le**ipzig.

Dieses Repository enthält die Website miwale.com: Spieleseite (Shop), Portfolio,
Game Jams, Style Library, Studio, Verwaltung und die kleinen Node-Dienste dahinter.

## Ordner

| Pfad | Was es ist |
| --- | --- |
| `index.html`, `shop/` | Spieleseite (miwale.com): Startseite, Shop, Konto, Profil, Studio |
| `miwale Portfolio.dc.html`, `support.js` | Portfolio (/portfolio) und seine Canvas-Laufzeit |
| `_ds/` | miwale Design System: Tokens, Komponenten, Styles |
| `assets/` | Logos, Wal-Maskottchen, Schriften, Spielbilder, Vendor-Skripte |
| `public/` | Wird 1:1 ausgeliefert: Spiele, Jam, Styles, Admin, Dev-Zentrale, Minecraft, SDK |
| `server/` | Node-Dienste: Konten, Bewertungen, Ideen, Jam, Studio, Verwaltung … |
| `tools/` | Build, Tests (`*.test.mjs`), Spiele-Sync, Startseiten-Editor, Vite-Plugins |
| `docker/`, `Dockerfile` | nginx-Konfiguration und Container-Image |
| `deploy/` | Server: Compose-Datei, Auto-Deploy-Timer, Setup-Skripte |
| `bots/miwale/` | Discord-Bot „miwale Harbor“ (eigenes Paket, läuft lokal) |
| `docs/` | Ausführliche Dokumentation, siehe unten |
| `material/` | Nur lokal, nicht im Git: KI-Bilder, Discord-Grafiken, Short-Vorlagen |
| `.bewertungen-dev/` | Nur lokal: Daten der Dienste im Dev-Server |

Die Dateien direkt im Hauptordner (`index.html`, `miwale Portfolio.dc.html`,
`support.js`, `_ds/`, `assets/`, `shop/`) liegen dort, weil sie unter genau
diesen Adressen ausgeliefert werden (Dockerfile, `docker/nginx.conf`, CI).

## Schnellstart

```bash
npm run dev          # Dev-Server mit allen Adressen und Diensten
npm run startseite   # Startseiten-Editor (nur lokal)
npm test             # alle Tests
npm run build        # Build nach dist/
```

## Dokumentation

| Datei | Thema |
| --- | --- |
| [docs/spieleseite.md](docs/spieleseite.md) | Spieleseite, Startseiten-Editor, Bewertungen, Game Requests |
| [docs/konten-und-studio.md](docs/konten-und-studio.md) | Konten, Anmelden, play.miwale.com, Studio, Verwaltung, Sicherheits-Köpfe |
| [docs/studio-plan.md](docs/studio-plan.md) | Ursprünglicher Plan für Studio und Verwaltung |
| [docs/profil.md](docs/profil.md) | Profil, Perlen und Erfolge |
| [docs/portfolio.md](docs/portfolio.md) | Portfolio: Tabs, Adressen, Mobil, Design System, Projektvorschauen |
| [docs/styles.md](docs/styles.md) | Game Style Library (/styles) |
| [docs/jam.md](docs/jam.md) | Game Jams (/jam) |
| [docs/minecraft.md](docs/minecraft.md) | Minecraft-Statistik |
| [docs/dev-zentrale.md](docs/dev-zentrale.md) | Dev-Zentrale (/dev) |
| [docs/spiele-sync.md](docs/spiele-sync.md) | Spiele automatisch von GitHub |
| [docs/technik.md](docs/technik.md) | Lokal ansehen, Ladezeit, Teilen, Suche und Presse |
| [docs/github-sync.md](docs/github-sync.md) | Aus welchen Repos die Portfolio-Inhalte stammen |

## Kontakt

- E-Mail: michi.waggoner@gmail.com
- itch.io: https://milchinien.itch.io/
- GitHub: https://github.com/milchinien
