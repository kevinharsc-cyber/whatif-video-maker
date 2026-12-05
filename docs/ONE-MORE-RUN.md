# ONE MORE RUN – THE LOST WORLD · Update 3.0

3D-Mobile-Spiel (Hochformat, mit einer Hand spielbar). Es nutzt **Three.js im Browser** und läuft dadurch auf jedem Smartphone ohne App Store. Man kann es auch als Home-Bildschirm-App ablegen.

Alle Modelle, Sounds und die Musik werden im Code erzeugt. Es gibt keine fremden Assets und keine bekannten Songs.

## Ordnerstruktur

```
run.html                 Seite + komplette Oberfläche (HUD, Menüs, Bottom-Sheets, Angel-Fenster, CSS)
src/run/
  main.js       Spielablauf (Titel → Basis → Run → Ergebnis), Kamera, Licht/Abschnitts-Look, Wirtschaft, Angel-Minispiel
  data.js       ALLE Werte zentral: Rohstoffe, Upgrades, 30 Level, Medaillenzeiten, Tiere, Fische, Gebäude (Kosten, Bauzeiten, Effekte), Aufträge
  island.js     Heimatinsel-Logik: Gebäudestufen, Bauaufträge mit echter Uhrzeit, Produktion, Lager-Kapazität, Marktplatz, Schiffsaufträge, Ziel-Anzeige, Spielstand-Umstellung
  objectives.js Leveltypen + Modelle: verlorene Gegenstände, Lieferkisten, Schatztruhen, Nebenaufgaben
  level.js      ein Run: Korridor- oder Boss-Arena-Aufbau, Joystick-Bewegung, Fällen/Abbauen, Herzen, Einsammeln, Ziel
  hazards.js    Gefahren: Schlamm, Fluss + Treibholz, einstürzende Brücken/Plattformen, Sprung-Lücken, kaputte Brücke (reparieren), Felslawine, Mauern, Fallen, Energiefelder
  creatures.js  Tiere: Bär (Honigbaum), Wildschwein, Fuchs (Münzdieb), Hase, Vogel
  boss.js       Bosse: Eichhörnchen-König, Keilerkönig, Waldwächter
  props.js      Modelle für Bäume/Erze/Kristalle/Pflanzen/Ruinen, Beute-Teile, Herzen, Artefakte
  buildings.js  Gebäude-Modelle mit sichtbaren Ausbaustufen: Werkstatt, Lagerhaus, Marktplatz, Sägewerk, Hafen, Bootswerft; Gerüst mit Arbeiter + Countdown
  base.js       die Insel (größer als in Phase 1), Gebäude-Plätze, anklickbare Gebäude, Kollision
  meta.js       Aufträge (täglich/wöchentlich), Sammelbuch, Angel-Werte
  hero.js       der Entdecker: Laufen, Sprinten, Drehen (Kurvenneigung), Abbremsen, Greifen, Fällen, Springen, Treffer, Hinfallen
  models.js     3D-Grundmodelle (Bäume, Felsen, Münze mit „M“, facettierte Kristalle, Held, Stand, Werkbank …)
  input.js      virtueller Joystick (Position frei wählbar), Sprung, Antippen; am PC WASD/Pfeile + Leertaste
  ctrledit.js   Einstellungen → Steuerung anpassen: Joystick + Sprung-Knopf verschieben, Seiten tauschen, Größe
  xmas.js       Weihnachts-Event: Adventskalender (24 Türchen/Aufgaben), Outfits, Weihnachtsbaum, Schnee
  ui.js         HUD + Ziel-Anzeige, Run-HUD, Level-Auswahl, Ergebnis, kompakte Gebäude-Fenster (Nutzen/Ausbau), Inselübersicht, Banner
  save.js       Spielstand (Version 3, alte Stände werden übernommen) + Einstellungen
  fx.js / audio.js / music.js   Effekte, Soundeffekte, Musik
```

## Starten

```
npm install
npm run dev        → http://localhost:5173/run.html
```

Online: `https://kevinharsc-cyber.github.io/whatif-video-maker/run.html` (nach dem Merge).
Mit `?test` am Ende der Adresse ist das Spiel für automatische Tests als `window.__game` erreichbar.

## Steuerung

- **Joystick unten links:** in jede Richtung laufen (relativ zur Kamera). Der Held dreht sich natürlich um und läuft dann vorwärts – kein Rückwärts-„Moonwalk“. Beim Umdrehen wird er kurz langsamer.
- **Joystick ganz ausgelenkt halten** → nach 0,8 s Sprint (+20 %).
- **⤴️-Knopf rechts unten** (PC: Leertaste) → springen. Damit kommt man über Lücken, umgestürzte Stämme und die Druckwelle des Keilerkönigs.
- **Gebäude antippen** → kompaktes Fenster öffnet sich (die Welt bleibt sichtbar). Seitenknöpfe 🏝️ 📜 📖 öffnen Inselübersicht, Aufträge, Sammelbuch.
- **Ziel-Anzeige** oben links: zeigt das nächste Ziel (laufender Bau mit Restzeit, Schiff zurück, bezahlbarer Ausbau oder nächstes Level). Antippen öffnet das passende Fenster. Daneben 📦 = Lagerfüllstand.
- **Steuerung anpassen** (Einstellungen → 🎮): Joystick und Sprung-Knopf mit dem Finger an jede Stelle ziehen, „Seiten tauschen“ (z. B. Joystick rechts, Sprung links), Größe Klein/Normal/Groß/Sehr groß, „Standard“ setzt alles zurück. Der Joystick reagiert auf der Bildschirmseite, auf der er liegt.
- Kamera: erhöht hinter dem Helden, folgt weich und dreht leicht mit, wenn er nach vorn läuft.
- Animationen: Laufen, Sprinten, Drehen mit Kurvenneigung, Abbremsen, Greifen (Einsammeln), Axt-Schwung, Springen + Landen, Treffer-Stolpern, Hinfallen, Jubeln.

## Level (30 Stück)

| Abschnitt | Level | Neu | Boss |
|---|---|---|---|
| 🌿 Green Valley | 1–9 | Bäume, Steine, Dornen, Füchse, Bär am Honigbaum | 10: Eichhörnchen-König |
| 🌊 Riverlands | 11–19 | Hartholz, Stein, Kupfer, Heilpflanzen, Flusskristalle; Strömung, Treibholz, Schlamm, einstürzende Brücken, Felslawinen; Wildschwein | 20: Keilerkönig |
| 🔮 Ancient Forest | 21–29 | Uraltholz, Magiekristalle, alte Bauteile, Metall, Artefakte; gleitende Mauern, Stachelfallen, Plattformen, Energiefelder, Sprung-Lücken | 30: Waldwächter |

- Level werden nacheinander freigeschaltet. Wer Level 1–9 eines Abschnitts schafft, schaltet den Boss frei. Der Boss schaltet den nächsten Abschnitt frei.
- **Zeit:** Gold/Silber/Bronze-Zeiten geben Bonus-Münzen (+50/30/15 % der Level-Belohnung) und Erfahrung. Zu langsam sein ist **kein** Scheitern.
- **Countdown-Level** (7, 17, 27): Nur hier endet der Run, wenn die Zeit abläuft. Der Himmel färbt sich dabei langsam zum Sonnenuntergang.
- **Leveltypen** (Symbol in Level-Liste und Intro): 🪓 Sammeln, 💠 Spezialrohstoffe, 🏃 Hindernisse, ⏳ Zeitlimit, 🔦 **Suche** (verlorene Laternen/Fischernetze/Runensteine mit Lichtsäulen finden – Level 2, 13, 21), 📦 **Transport** (Honigtopf/Fischkiste/Kristallkiste ins Ziel tragen, fällt bei Treffern herunter, 15 % langsamer – Level 6, 15, 23), 🌉 **Reparatur** (kaputte Brücke: mit genug Holz im Rucksack auf den Reparatur-Platz stellen – Level 9, 11, 28).
- **Nebenaufgaben** (⭐, freiwillig): versteckte Schatztruhe, ohne Treffer, Fuchs fangen, alle Kristalle, Gold-Zeit. Belohnung (Kristalle) gibt es pro Level nur einmal. Fortschritt steht in der Level-Liste (⭐ 1/2).
- Jeder Abschnitt hat einen eigenen Look (Himmel, Nebel, Bodenfarben, Bäume).

## Herzen & Tiere

- 3 Herzen. Nach einem Treffer ist man kurz unverwundbar (blinkt). Das Upgrade **Schutz** verlängert das.
- Bei einem Treffer fallen bis zu 3 Teile aus dem Rucksack. Man kann sie wieder aufsammeln.
- 0 Herzen → Run vorbei. **Rohstoffe behält man, die Level-Belohnung gibt es nicht.**
- Rote Herzen im Level heilen (bei vollen Herzen gibt es 20 Münzen).
- **Bär:** bewacht einen Honigbaum. Ausrufezeichen + Knurren → richtet sich auf + brüllt (rote Linie zeigt die Richtung) → stürmt los. Danach kurz erschöpft. Fällt man den Honigbaum, gibt es Honig (+30 Münzen).
- **Wildschwein:** scharrt mit dem Huf (rote Linie) → stürmt geradeaus. Kracht es gegen einen Baum/Felsen, ist es betäubt.
- **Fuchs:** läuft neben dir her, klaut bis zu 10 Münzen und flieht. Holst du ihn ein, bekommst du alles zurück.
- **Deko:** Hasen hoppeln weg, Vögel fliegen auf.

## Bosse (je 3 Axt-Treffer, nur im verwundbaren Moment)

- **Eichhörnchen-König:** sitzt auf einem Baumstumpf vor dem **Ausgangstor** und versperrt es. Angriffe: Eichel-Salven auf rote Zielkreise und **rollende Riesenzapfen** (rote Bahn → ausweichen oder drüberspringen). Regelmäßig taucht eine **goldene Eichel** auf: aufheben, zur **Blaskanone** tragen (leuchtender Kreis) → der Schuss holt ihn vom Stumpf → am Boden zuschlagen. Wird man getroffen, fällt die Eichel herunter. Nach dem Sieg öffnet sich das Tor – hinauslaufen beendet den Kampf.
- **Keilerkönig:** Stampfen → Druckwelle (drüberspringen!) und Anstürmen (rote Linie). Lockt man ihn gegen einen der 4 Felsen, ist er betäubt → zuschlagen.
- **Waldwächter:** Faustschlag auf rote Kreise; danach steckt die Faust fest und der Kristall in der Brust leuchtet → treffen. Jeder 3. Angriff: Wurzeln brechen in einer Linie aus dem Boden.
- Belohnung: Münzen, Kristalle, Trophäe (Sammelbuch), nächster Abschnitt. In der Arena tauchen alle 22 s Herzen auf, wenn man welche verloren hat.

## Heimatinsel (Update 3.0)

**Ein** Bausystem für alle Gebäude. Jeder Ausbau kostet Münzen + Rohstoffe (aus Lager **und** Rucksack), danach steht ein **Gerüst mit Arbeiter und Countdown** am Gebäude. Es gibt einen Baumeister → ein Bauauftrag gleichzeitig. Die Bauzeit läuft mit der echten Uhrzeit – auch bei geschlossener App und nach einem Neustart. „Sofort fertig“ kostet 1 💎 pro angefangene 5 Minuten. Jede Stufe verändert das Gebäude sichtbar.

| Gebäude | frei ab | Stufen | Nutzen |
|---|---|---|---|
| 🔨 Werkstatt | Start | 5 | Ausrüstung kaufen (Rucksack, Axt, Tempo, Magnet, Schutz). Jede Stufe erlaubt 2 Ausrüstungsstufen mehr |
| 📦 Lagerhaus | Start | 5 | Platz für 150 / 400 / 1.000 / 2.500 / 6.000 Teile. Was nicht passt, wird automatisch zum Grundpreis verkauft |
| 🏪 Marktplatz | nach Level 2 | 5 | Verkaufen, Händler-Kasse (10–100 Münzen/Min, bis 8 Std), Preise +5–20 %, ab Stufe 3 Tagesangebot (+50 %) |
| 🪚 Sägewerk | nach Level 4 | 5 | Holzfäller bringen automatisch Holz (2–16/Min), Säge macht Bretter, ab Stufe 3 Holzwaren. Wasserrad ab Stufe 4 |
| ⚓ Hafen | nach Level 6 | 5 | Angeln (1), Schiffsaufträge mit Boot (2), Brücke zur Nachbarinsel (3), Leuchtturm: Aufträge +25 %, seltene Fische ×1,5 (4), großer Pier +1 Boot (5) |
| ⛵ Bootswerft | Hafen 3 | 3 | +1 Boot pro Stufe, Fahrten bis 35 % schneller (auf der Nachbarinsel) |

- Bauzeiten: kleine Ausbauten 2–5 Min, kleine Gebäude 10–20 Min, mittlere 30–60 Min, große Projekte 1,5–3 Std.
- **Stufe 4** braucht die Riverlands (Boss 1), **Stufe 5** den Ancient Forest (Boss 2).
- **Schiffsaufträge:** 3 Angebote (Rohstoff → Ziel, Fahrzeit 5–60 Min). Bringt deutlich mehr als Verkaufen, längere Fahrten auch Kristalle.
- Gebäude-Fenster: Reiter **Nutzen** (was das Gebäude kann) und **Ausbau** (Jetzt/Nächste Stufe, Kosten mit „habe/brauche“, Bauzeit, Sperrgrund, alle Stufen).
- Freischalten: Neue Bauplätze und neue Welten werden nach der Rückkehr ins Lager mit Banner + Klang angekündigt.
- **Holz-Ankauf** (Feld VERKAUFEN), **Auftragsbrett** (3 tägliche + 3 wöchentliche Aufträge), **Sammelbuch** (Zelt) und **Erfahrung (⭐)** bleiben wie gehabt.
- **Alte Spielstände:** Handelsposten → Marktplatz, Sägewerk und Angelplatz/Hafen werden übernommen, die Werkstatt-Stufe passt zur vorhandenen Ausrüstung, das Lagerhaus wird so groß, dass der alte Inhalt hineinpasst. Für die entfernten Bauprojekte Aussichtsturm und Forschungshütte gibt es Kristalle als Ausgleich.

## Weihnachts-Event (1. Dezember – 6. Januar)

- In der Basis steht ein **Weihnachtsbaum** mit Lichtern, Stern und Geschenken, und es schneit. Antippen (oder 🎄 an der Seite) öffnet den **Adventskalender**.
- **24 Türchen**, jedes mit einer eigenen Aufgabe (Bäume fällen, Münzen sammeln, Level schaffen, Fische fangen, Goldmedaillen …). Türchen N lässt sich ab dem N. Dezember öffnen. Die Aufgabe zählt ab dem Öffnen. Verpasste Türchen kann man bis zum 6. Januar nachholen.
- Belohnungen: Münzen, Kristalle und **2 Outfits**: 🧝 **Wichtel** (Tür 12) und 🎅 **Weihnachtsmann** (Tür 24).
- Outfits bleiben für immer. Wechseln im Kalender (Kleiderschrank) oder in den Einstellungen → Outfit.
- Ein roter Punkt zeigt, wenn ein Türchen bereit ist oder eine Belohnung wartet. Nächstes Jahr gibt es einen neuen Kalender.

## Währung

- Münze mit großem goldenem **„M“**, glänzend, mit Aufblitzen beim Einsammeln.
- Kristalle facettiert, leuchtend, halbtransparent.

## Speichern

Alles wird im Gerät gespeichert (localStorage): Gebäudestufen, laufender Bauauftrag (mit echter Endzeit), Schiffe, Nebenaufgaben, Level, Adventskalender, Outfits, Steuerungs-Layout, Medaillen, Bestzeiten, Upgrades, Bosse, Gebäude, passives Einkommen, Fische, Aufträge, Sammelbuch, Münzen, Kristalle, Erfahrung. Automatisch alle 10 s in der Basis, nach jedem Run, bei jedem Kauf und beim Verlassen der App. Alte Spielstände (Phase 1) werden übernommen.

## Bewusste Abweichungen vom Design-Dokument

- **Passives Einkommen:** Das Dokument nennt 50/100/175/300/500 Münzen pro Minute. Das wären bis zu 240.000 Münzen in 8 Stunden – mehr als das ganze Spiel kostet. Deshalb 10/20/35/60/100 pro Minute. Die Werte stehen in `data.js` (`BUILDINGS.markt.rate`) und lassen sich leicht ändern.
- **Werkzeuge/Skins:** „Bessere Werkzeuge“ laufen über die Werkstatt (Ausrüstungsgrenzen), Skins über den Adventskalender. Ein eigener Skin-Shop ist noch nicht drin.
- Grafik ist prozedural (kein 3D-Künstler). Bosse und Tiere sind bewusst einfache, freundliche Formen.

## Bekannte Grenzen

- Nicht auf einem echten iPhone getestet (nur im Test-Browser ohne Grafikkarte). Bitte Leistung und Bedienung am Handy prüfen.
- Balancing (Preise, Schwierigkeit, Zeiten) ist geschätzt und noch nicht durchgespielt.
- Der Spielstand liegt nur im Browser des Geräts (kein Cloud-Speicher).
