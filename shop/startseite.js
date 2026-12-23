// Startseite von miwale.com: welche Spiele wo stehen.
//
// Geschrieben vom Startseiten-Editor, den es nur lokal gibt: npm run startseite
// (oder npm run dev, dann http://localhost:5310/startseite-editor).
// Von Hand aendern geht auch. Angewendet von shop/startseite-ordnen.js.
//
// highlights:  das grosse Banner ganz oben, in dieser Reihenfolge
// trends:      Flamme "Trending #1, #2 ...", stehen vorn in "Beliebt & neu"
// neu:         Abzeichen "Neu" (wenn das Spiel keine Flamme hat)
// reihenfolge: "Alle Spiele" (Beliebt), Suche und "Beliebt & neu" nach den Trends
// versteckt:   gar nicht auf der Startseite; /games/<id> bleibt per Link erreichbar
//
// Spiele, die hier fehlen (neu dazugekommen), stehen hinten und nicht im Banner.
// Was die Online-Verwaltung (/admin, Reiter Spiele) hervorhebt oder ausblendet,
// gilt zusaetzlich: hervorgehobene stehen dann ganz vorn.
window.MIWALE_STARTSEITE = {
  "highlights": [
    "aleator",
    "trickshot-goblins",
    "dropfall",
    "timberline-idle",
    "wavebreaker",
    "chromatic",
    "last-ember",
    "keepers-light",
    "jack-vs-the-turnip-ancestors",
    "reliktenschieber",
    "runecall",
    "harmonics",
    "castle-scaremore"
  ],
  "trends": [
    "aleator",
    "dropfall",
    "timberline-idle",
    "wavebreaker",
    "chromatic"
  ],
  "neu": [
    "zombie-horde",
    "trickshot-goblins",
    "aleator"
  ],
  "reihenfolge": [
    "aleator",
    "dropfall",
    "timberline-idle",
    "wavebreaker",
    "chromatic",
    "trickshot-goblins",
    "zombie-horde",
    "last-ember",
    "keepers-light",
    "jack-vs-the-turnip-ancestors",
    "reliktenschieber",
    "runecall",
    "harmonics",
    "mathuniverse",
    "castle-scaremore"
  ],
  "versteckt": [
    "zombie-horde",
    "mathuniverse"
  ]
};
