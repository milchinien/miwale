// Datenschutzerklaerung der Spieleseite (/privacy). Beschreibt, was die Dienste
// in server/ wirklich speichern -- wer dort etwas aendert, passt es hier an.
(() => {
  "use strict";

  const TEXTE = {
    en: {
      titel: "Privacy policy",
      einstellungen: "Change cookie settings",
      stand: "Last updated: December 2026",
      abschnitte: [
        ["Who is responsible", [
          "Michel Waggoner, contact: michi.waggoner@gmail.com. Write to this address for any question about your data or to use your rights."
        ]],
        ["Playing without an account", [
          "You can play every game without an account and without signing up.",
          "Your browser keeps a few things locally (localStorage): your language, a random device ID for thumbs up/down, drafts of forms and the save games of the games. They stay on your device; only the device ID is sent along when you rate a game."
        ]],
        ["Server logs", [
          "Like every website, the server briefly records technical access data (IP address, time, requested page, browser). This is needed to run and protect the site (Art. 6(1)(f) GDPR). The logs are rotated automatically and overwritten after a short time."
        ]],
        ["Anonymous usage statistics", [
          "To see how the site is used, we count anonymously: which pages are opened and how long they are actively used (tab visible), how far you scroll, which games are started and how long they are played, which website you came from (only its address, e.g. discord.com), the type of device (phone, tablet, computer), your browser language and search terms with the number of results.",
          "Without your consent we set no cookie and store nothing in your browser for this. A visit is a random number that only lives in the open tab. To count visitors per day, the server forms a checksum of your IP address and browser with a key that changes every day and is then discarded. We never store the IP address or the browser string, and we can't recognise you on another day.",
          "The data is only used for statistics about the site and kept for at most one year. Legal basis: our legitimate interest in improving the site (Art. 6(1)(f) GDPR). If your browser sends Global Privacy Control, nothing is counted."
        ]],
        ["Statistics with your consent (cookie banner)", [
          "On your first visit a cookie notice at the bottom asks for your choice (\"Reject all\", \"Accept all\" or \"Settings\", where you can switch statistics on or off). If you click \"Accept all\" or switch statistics on, your browser keeps a random ID in localStorage (\"miwale-besucher\") and sends it along with the usage data described above. Then we can tell that it's the same browser on another day, for example to see whether people come back and how long games are played over several visits. The ID says nothing about who you are and is not linked to your account.",
          "Your choice itself is stored in localStorage (\"miwale-einwilligung\"). Under \"Cookie settings\" at the bottom of every page you can change it at any time; \"Reject all\" or switching statistics off deletes the ID from your browser immediately. The data linked to it is kept for at most one year.",
          "Legal basis: your consent (Art. 6(1)(a) GDPR, § 25(1) TDDDG). If you are under 16, please ask your parents first. Without consent only the anonymous counting above takes place."
        ]],
        ["Reviews and game requests", [
          "Reviews (thumbs, public text, private feedback) and game requests (text, images, optional name) are stored on our server. Next to them we store a salted checksum of your IP address to spot abuse — not the address itself.",
          "Public texts and picked game requests are visible to everyone, together with your account name. Private feedback is only visible to the developer.",
          "Legal basis: providing the feature you use (Art. 6(1)(b) GDPR). They stay until you delete them, delete your account, or we remove them."
        ]],
        ["Account and sign-in with Discord or Google", [
          "Writing reviews and sending game requests needs an account. You sign in with Discord or Google, where we never see your password, or with email and password (see below).",
          "When you click \"Continue with Discord/Google\", you go to their website, and their privacy policy applies there. We ask them only for a user ID (Discord: \"identify\", Google: \"openid\") — no email address, no real name, no friends list. Discord and Google may process data in the USA.",
          "We store: the name you pick, when you signed up and last visited, that you confirmed being at least 13, and a scrambled form of the ID (keyed hash) so we recognise you next time. We can't turn it back into your Discord or Google account.",
          "To keep you signed in, we set one cookie (sign-in session, 30 days after your last visit) and during sign-in two short-lived ones. They are strictly necessary and don't need consent. There are no advertising cookies.",
          "Legal basis: Art. 6(1)(b) GDPR. You need to be at least 13 years old to create an account."
        ]],
        ["Account with email and password", [
          "If email sign-up is offered, you can create an account with an email address instead. We store your email address, a salted hash of your password (never the password itself), the name you pick, when you signed up and last visited, whether you confirmed the address, and that you confirmed being at least 13. Others never see your email address.",
          "We use the address to confirm your account, to reset your password and for messages about your account or your submissions. These emails are sent through a mail provider. Confirmation and reset links work once and for a limited time; we only keep a checksum of them.",
          "Legal basis: Art. 6(1)(b) GDPR. Downloading your data includes the address; deleting your account deletes it."
        ]],
        ["Profile, playtime and pearls", [
          "With an account you also get a profile. It stores: how long you played each game (counted only while the game window is open and the tab is visible), the achievements you unlocked, your level, your pearl balance and its history, the items you bought or picked (avatar, frame, banner, name style, title, accent colour), the achievements you show on your profile, your visit streak, and your privacy settings. We also keep which game page you reviewed and how many game requests you sent, only to pay out pearls once.",
          "Your public profile (/u/your-name) shows your name, avatar and other looks, level, achievements and the showcase. Your playtime is private unless you switch on \"Show my playtime\"; your pearl balance and history are never shown to others. You can hide your profile completely in the profile settings. Search engines are asked not to list profiles.",
          "Playtime is reported by your browser about every 30 seconds while a game window is open. It is only used for your profile, your pearls and achievements — not for advertising and not passed on. Pearls cannot be bought with money.",
          "Legal basis: providing the feature you use (Art. 6(1)(b) GDPR). Your profile is part of your account: downloading your data includes it, deleting your account deletes it."
        ]],
        ["Flag Atlas player profiles", [
          "The Flag Atlas (/atlas/) has its own player profile for signed-in accounts. Playing needs no account; your progress stays in your browser.",
          "If you use the profile, we store: your short bio, your profile picture (built from flags and colours, or a photo you upload), your favourite flag, your privacy setting and a summary of your game statistics (level, XP, streaks, accuracy, learned and mastered flags per continent, best flag, achievements, mini game highscores, daily challenge results). The app sends this summary again when it changes, as long as the profile is linked on that device.",
          "Your profile is private until you switch it to public. Only public profiles appear in the search, and everyone can then see them together with your account name. You can make it private again or delete it at any time without deleting your account.",
          "Uploaded photos are re-encoded in your browser; the server also removes metadata such as location. Signed-in users can report profiles. A reported photo may be hidden until we have checked it, and we may remove content or disable photo uploads.",
          "Legal basis: providing the feature you use (Art. 6(1)(b) GDPR); handling reports: our legitimate interest in a safe site (Art. 6(1)(f) GDPR). Downloading your data includes this profile; deleting your account deletes it."
        ]],
        ["Blocking", [
          "Accounts that break the rules can be blocked. If a blocked account is deleted, we keep only its scrambled ID, so it can't simply sign up again (Art. 6(1)(f) GDPR)."
        ]],
        ["Content from other websites", [
          "Some games run on GitHub Pages (github.io), and the notifications show thumbnails from YouTube (Google). Opening them sends your IP address to those services."
        ]],
        ["Your rights", [
          "You can ask for access to your data, correction, deletion, restriction and a copy, and you can object to processing (Art. 15–21 GDPR). You can download your data and delete your account yourself on the account page, at any time and immediately.",
          "You can also complain to a data protection authority."
        ]]
      ]
    },
    de: {
      titel: "Datenschutzerklärung",
      einstellungen: "Cookie-Einstellungen ändern",
      stand: "Stand: Dezember 2026",
      abschnitte: [
        ["Verantwortlich", [
          "Michel Waggoner, Kontakt: michi.waggoner@gmail.com. An diese Adresse kannst du dich mit allen Fragen zu deinen Daten wenden und deine Rechte geltend machen."
        ]],
        ["Spielen ohne Konto", [
          "Alle Spiele kannst du ohne Konto und ohne Anmeldung spielen.",
          "Dein Browser speichert ein paar Dinge lokal (localStorage): deine Sprache, eine zufällige Gerätekennung für Daumen hoch/runter, Entwürfe von Formularen und die Spielstände der Spiele. Das bleibt auf deinem Gerät; nur die Gerätekennung wird mitgeschickt, wenn du ein Spiel bewertest."
        ]],
        ["Server-Protokolle", [
          "Wie jede Website speichert der Server kurz technische Zugriffsdaten (IP-Adresse, Zeit, aufgerufene Seite, Browser). Das ist nötig, um die Seite zu betreiben und zu schützen (Art. 6 Abs. 1 lit. f DSGVO). Die Protokolle werden automatisch rotiert und nach kurzer Zeit überschrieben."
        ]],
        ["Anonyme Nutzungsstatistik", [
          "Um zu sehen, wie die Seite genutzt wird, zählen wir anonym: welche Seiten aufgerufen und wie lange sie aktiv genutzt werden (Tab sichtbar), wie weit du scrollst, welche Spiele gestartet und wie lange gespielt werden, von welcher Website du kommst (nur deren Adresse, z. B. discord.com), die Art des Geräts (Handy, Tablet, Computer), die Sprache deines Browsers und Suchbegriffe mit der Zahl der Treffer.",
          "Ohne deine Einwilligung setzen wir dafür kein Cookie und speichern nichts in deinem Browser. Ein Besuch ist eine Zufallszahl, die nur im offenen Tab existiert. Um Besucher pro Tag zu zählen, bildet der Server eine Prüfsumme aus IP-Adresse und Browser mit einem Schlüssel, der jeden Tag wechselt und danach verworfen wird. IP-Adresse und Browserkennung speichern wir nie, und an einem anderen Tag können wir dich nicht wiedererkennen.",
          "Die Daten dienen nur der Statistik über die Seite und bleiben höchstens ein Jahr. Rechtsgrundlage: unser berechtigtes Interesse, die Seite zu verbessern (Art. 6 Abs. 1 lit. f DSGVO). Sendet dein Browser Global Privacy Control, wird nichts gezählt."
        ]],
        ["Statistik mit deiner Einwilligung (Cookie-Banner)", [
          "Beim ersten Besuch fragt dich ein Cookie-Hinweis unten nach deiner Wahl („Alle ablehnen“, „Alle akzeptieren“ oder „Einstellungen“, wo du Statistik einzeln an- oder ausschalten kannst). Klickst du auf „Alle akzeptieren“ oder schaltest Statistik an, speichert dein Browser eine zufällige Kennung in localStorage („miwale-besucher“) und schickt sie mit den oben beschriebenen Nutzungsdaten mit. So erkennen wir denselben Browser auch an einem anderen Tag, etwa um zu sehen, ob Leute wiederkommen und wie lange Spiele über mehrere Besuche gespielt werden. Die Kennung sagt nichts darüber, wer du bist, und wird nicht mit deinem Konto verknüpft.",
          "Deine Wahl selbst liegt in localStorage („miwale-einwilligung“). Unter „Cookie-Einstellungen“ unten auf jeder Seite kannst du sie jederzeit ändern; „Alle ablehnen“ oder Statistik ausschalten löscht die Kennung sofort aus deinem Browser. Die damit verknüpften Daten bleiben höchstens ein Jahr.",
          "Rechtsgrundlage: deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Bist du unter 16, frag bitte zuerst deine Eltern. Ohne Einwilligung findet nur die anonyme Zählung oben statt."
        ]],
        ["Bewertungen und Game Requests", [
          "Bewertungen (Daumen, öffentlicher Text, privates Feedback) und Game Requests (Text, Bilder, freiwilliger Name) werden auf unserem Server gespeichert. Dazu speichern wir eine Prüfsumme deiner IP-Adresse mit geheimem Zusatz, um Missbrauch zu erkennen – nicht die Adresse selbst.",
          "Öffentliche Texte und ausgewählte Game Requests sieht jeder, zusammen mit deinem Kontonamen. Privates Feedback sieht nur der Entwickler.",
          "Rechtsgrundlage: Bereitstellung der Funktion, die du nutzt (Art. 6 Abs. 1 lit. b DSGVO). Die Daten bleiben, bis du sie löschst, dein Konto löschst oder wir sie entfernen."
        ]],
        ["Konto und Anmeldung mit Discord oder Google", [
          "Zum Schreiben von Bewertungen und für Game Requests brauchst du ein Konto. Du meldest dich mit Discord oder Google an, wobei wir dein Passwort nie sehen, oder mit E-Mail und Passwort (siehe unten).",
          "Klickst du auf „Weiter mit Discord/Google“, landest du auf deren Seite, und dort gilt deren Datenschutzerklärung. Wir fragen dort nur eine Nutzerkennung ab (Discord: „identify“, Google: „openid“) – keine E-Mail-Adresse, keinen echten Namen, keine Freundesliste. Discord und Google verarbeiten Daten unter Umständen in den USA.",
          "Wir speichern: den Namen, den du wählst, wann du dich angemeldet hast und zuletzt da warst, dass du bestätigt hast, mindestens 13 zu sein, und eine verschlüsselte Form der Kennung (Hash mit geheimem Schlüssel), damit wir dich wiedererkennen. Daraus lässt sich dein Discord- oder Google-Konto nicht zurückrechnen.",
          "Damit du angemeldet bleibst, setzen wir ein Cookie (Sitzung, 30 Tage nach deinem letzten Besuch) und während der Anmeldung zwei kurzlebige. Sie sind technisch notwendig und brauchen keine Einwilligung. Werbe-Cookies gibt es nicht.",
          "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO. Ein Konto kannst du ab 13 Jahren anlegen."
        ]],
        ["Konto mit E-Mail und Passwort", [
          "Wird die Anmeldung mit E-Mail angeboten, kannst du dein Konto stattdessen mit einer E-Mail-Adresse anlegen. Wir speichern deine E-Mail-Adresse, einen gesalzenen Hash deines Passworts (nie das Passwort selbst), den Namen, den du wählst, wann du dich angemeldet hast und zuletzt da warst, ob du die Adresse bestätigt hast und dass du bestätigt hast, mindestens 13 zu sein. Andere sehen deine E-Mail-Adresse nie.",
          "Wir nutzen die Adresse, um dein Konto zu bestätigen, dein Passwort zurückzusetzen und für Nachrichten zu deinem Konto oder deinen Einreichungen. Diese E-Mails werden über einen E-Mail-Anbieter verschickt. Bestätigungs- und Zurücksetzen-Links gelten einmal und nur befristet; wir speichern nur eine Prüfsumme davon.",
          "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO. Der Datenabruf enthält die Adresse; beim Löschen des Kontos wird sie gelöscht."
        ]],
        ["Profil, Spielzeit und Perlen", [
          "Mit einem Konto bekommst du auch ein Profil. Darin stehen: wie lange du jedes Spiel gespielt hast (gezählt nur, solange das Spielfenster offen und der Tab sichtbar ist), deine freigeschalteten Erfolge, dein Level, dein Perlenstand samt Verlauf, die Gegenstände, die du gekauft oder gewählt hast (Avatar, Rahmen, Banner, Namensstil, Titel, Akzentfarbe), die Erfolge in deiner Vitrine, deine Besuchsserie und deine Datenschutz-Einstellungen. Außerdem merken wir uns, für welches Spiel du eine Bewertung geschrieben und wie viele Game Requests du gesendet hast – nur, damit Perlen dafür einmal ausgezahlt werden.",
          "Dein öffentliches Profil (/u/dein-name) zeigt Namen, Avatar und weitere Optik, Level, Erfolge und die Vitrine. Deine Spielzeit ist privat, solange du „Meine Spielzeit zeigen“ nicht einschaltest; Perlenstand und Verlauf sehen andere nie. In den Profil-Einstellungen kannst du dein Profil ganz verstecken. Suchmaschinen werden gebeten, Profile nicht aufzulisten.",
          "Die Spielzeit meldet dein Browser etwa alle 30 Sekunden, solange ein Spielfenster offen ist. Sie dient nur deinem Profil, deinen Perlen und Erfolgen – nicht für Werbung und nicht zur Weitergabe. Perlen lassen sich nicht mit Geld kaufen.",
          "Rechtsgrundlage: Bereitstellung der Funktion, die du nutzt (Art. 6 Abs. 1 lit. b DSGVO). Dein Profil gehört zu deinem Konto: Der Datenabruf enthält es, beim Löschen des Kontos wird es gelöscht."
        ]],
        ["Spielerprofile im Flaggen-Atlas", [
          "Der Flaggen-Atlas (/atlas/) hat für angemeldete Konten ein eigenes Spielerprofil. Zum Spielen brauchst du kein Konto; dein Spielstand bleibt in deinem Browser.",
          "Nutzt du das Profil, speichern wir: deine kurze Bio, dein Profilbild (aus Flaggen und Farben zusammengestellt oder ein hochgeladenes Foto), deine Lieblingsflagge, deine Sichtbarkeits-Einstellung und eine Zusammenfassung deiner Spielstatistik (Level, XP, Serien, Trefferquote, gelernte und gemeisterte Flaggen je Kontinent, beste Flagge, Erfolge, Minispiel-Rekorde, Ergebnisse der täglichen Challenge). Die App sendet diese Zusammenfassung erneut, wenn sie sich ändert, solange das Profil auf diesem Gerät verknüpft ist.",
          "Dein Profil ist privat, bis du es selbst öffentlich schaltest. Nur öffentliche Profile erscheinen in der Suche; dann kann sie jeder zusammen mit deinem Kontonamen sehen. Du kannst es jederzeit wieder privat schalten oder löschen, ohne dein Konto zu löschen.",
          "Hochgeladene Fotos werden in deinem Browser neu berechnet; zusätzlich entfernt der Server Metadaten wie den Aufnahmeort. Angemeldete Nutzer können Profile melden. Ein gemeldetes Foto kann bis zu unserer Prüfung verborgen sein, und wir können Inhalte entfernen oder das Hochladen von Fotos sperren.",
          "Rechtsgrundlage: Bereitstellung der Funktion, die du nutzt (Art. 6 Abs. 1 lit. b DSGVO); Bearbeiten von Meldungen: berechtigtes Interesse an einer sicheren Seite (Art. 6 Abs. 1 lit. f DSGVO). Der Datenabruf enthält dieses Profil, beim Löschen des Kontos wird es gelöscht."
        ]],
        ["Sperren", [
          "Konten, die gegen die Regeln verstoßen, können gesperrt werden. Wird ein gesperrtes Konto gelöscht, behalten wir nur dessen verschlüsselte Kennung, damit es sich nicht einfach neu anmelden kann (Art. 6 Abs. 1 lit. f DSGVO)."
        ]],
        ["Inhalte anderer Seiten", [
          "Einige Spiele laufen auf GitHub Pages (github.io), und die Benachrichtigungen zeigen Vorschaubilder von YouTube (Google). Beim Öffnen geht deine IP-Adresse an diese Dienste."
        ]],
        ["Deine Rechte", [
          "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO). Deine Daten herunterladen und dein Konto löschen kannst du jederzeit selbst auf der Kontoseite, sofort.",
          "Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren."
        ]]
      ]
    }
  };

  function esc(x) {
    return String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function einbauen(el, sprache) {
    if (!el) return;
    const t = TEXTE[sprache] || TEXTE.en;
    el.innerHTML = '<article class="sp-recht">' +
      '<h1 class="sp-ideen__titel">' + esc(t.titel) + "</h1>" +
      '<p class="sp-konto__klein">' + esc(t.stand) + "</p>" +
      t.abschnitte.map(([titel, absaetze]) =>
        '<section><h2 class="sp-ueberschrift sp-ueberschrift--klein">' + esc(titel) + "</h2>" +
        absaetze.map((a) => "<p>" + esc(a) + "</p>").join("") +
        (/cookie/i.test(titel) ? '<p><button type="button" class="sp-knopf sp-knopf--glas" data-einwilligung-oeffnen>' + esc(t.einstellungen) + "</button></p>" : "") +
        "</section>").join("") +
      "</article>";
  }

  window.MIWALE_DATENSCHUTZ = { einbauen, titel: (sprache) => (TEXTE[sprache] || TEXTE.en).titel };
})();
