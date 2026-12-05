# ONE MORE RUN – THE LOST WORLD · Update 2.0

3D-Mobile-Spiel (Hochformat, mit einer Hand spielbar). Es nutzt **Three.js im Browser** und läuft dadurch auf jedem Smartphone ohne App Store. Man kann es auch als Home-Bildschirm-App ablegen.

Alle Modelle, Sounds und die Musik werden im Code erzeugt. Es gibt keine fremden Assets und keine bekannten Songs.

## Ordnerstruktur

```
run.html                 Seite + komplette Oberfläche (HUD, Menüs, Bottom-Sheets, Angel-Fenster, CSS)
src/run/
  main.js       Spielablauf (Titel → Basis → Run → Ergebnis), Kamera, Licht/Abschnitts-Look, Wirtschaft, Angel-Minispiel
  data.js       ALLE Werte zentral: Rohstoffe, Upgrades, 30 Level, Medaillenzeiten, Tiere, Fische, Gebäude, Aufträge
  level.js      ein Run: Korridor- oder Boss-Arena-Aufbau, Joystick-Bewegung, Fällen/Abbauen, Herzen, Einsammeln, Ziel
  hazards.js    Gefahren: Schlamm, Fluss + Treibholz, einstürzende Brücken/Plattformen, Sprung-Lücken, Felslawine, Mauern, Fallen, Energiefelder
  creatures.js  Tiere: Bär (Honigbaum), Wildschwein, Fuchs (Münzdieb), Hase, Vogel
  boss.js       Bosse: Eichhörnchen-König, Keilerkönig, Waldwächter
  props.js      Modelle für Bäume/Erze/Kristalle/Pflanzen/Ruinen, Beute-Teile, Herzen, Artefakte
  buildings.js  Gebäude: Handelsposten (5 Stufen), Sägewerk mit Förderband, Angelplatz, Auftragsbrett, 6 Bauprojekte
  base.js       die Insel (größer als in Phase 1), Gebäude-Plätze, anklickbare Gebäude, Kollision
  meta.js       Aufträge (täglich/wöchentlich), passives Einkommen, Sägewerk, Offline-Fortschritt, Sammelbuch, Angel-Werte
  hero.js       der Entdecker: Laufen, Sprinten, Drehen (Kurvenneigung), Abbremsen, Greifen, Fällen, Springen, Treffer, Hinfallen
  models.js     3D-Grundmodelle (Bäume, Felsen, Münze mit „M“, facettierte Kristalle, Held, Stand, Werkbank …)
  input.js      virtueller Joystick (Position frei wählbar), Sprung, Antippen; am PC WASD/Pfeile + Leertaste
  ctrledit.js   Einstellungen → Steuerung anpassen: Joystick + Sprung-Knopf verschieben, Seiten tauschen, Größe
  xmas.js       Weihnachts-Event: Adventskalender (24 Türchen/Aufgaben), Outfits, Weihnachtsbaum, Schnee
  ui.js         HUD, Run-HUD (Zeit/Medaille, Herzen, Aufgaben, Boss-Balken), Level-Auswahl, Ergebnis, Gebäude-Menüs
  save.js       Spielstand (Version 2, alte Stände werden übernommen) + Einstellungen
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
- **Gebäude antippen** → Menü öffnet sich. Seitenknöpfe 📜 📖 🏗️ 📦 öffnen Aufträge, Sammelbuch, Bauprojekte, Lager.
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

- **Eichhörnchen-König:** sitzt auf einem Baumstumpf und wirft Eicheln auf rote Zielkreise. Nach 3 Würfen klettert er zum Nachladen herunter → zuschlagen.
- **Keilerkönig:** Stampfen → Druckwelle (drüberspringen!) und Anstürmen (rote Linie). Lockt man ihn gegen einen der 4 Felsen, ist er betäubt → zuschlagen.
- **Waldwächter:** Faustschlag auf rote Kreise; danach steckt die Faust fest und der Kristall in der Brust leuchtet → treffen. Jeder 3. Angriff: Wurzeln brechen in einer Linie aus dem Boden.
- Belohnung: Münzen, Kristalle, Trophäe (Sammelbuch), nächster Abschnitt. In der Arena tauchen alle 22 s Herzen auf, wenn man welche verloren hat.

## Basis

- **Holz-Ankauf** (Feld VERKAUFEN): verkauft Holz aus dem Rucksack. Andere Rohstoffe wandern dabei automatisch ins Lager.
- **Lager:** alle Rohstoffe. Einzeln oder alles verkaufen. Beim Start eines Runs wird der Rucksack automatisch eingelagert.
- **Werkstatt:** Rucksack, Axt, Tempo, Magnet, **Schutz** (neu).
- **Handelsposten:** passives Einkommen, 5 Stufen (10/20/35/60/100 Münzen pro Minute), Speicher reicht für 8 Stunden. Beim Zurückkommen gibt es eine Zusammenfassung. Das Gebäude wird mit jeder Stufe größer.
- **Sägewerk:** macht aus Lager-Holz automatisch Bretter (Förderband + Säge sind sichtbar), ab Stufe 3 aus Brettern Holzwaren.
- **Angelplatz:** Warten → Biss → im grünen Bereich ZIEHEN. Forelle, Flussbarsch, Goldkarpfen, Kristallfisch, Legendärer Waldwels. Verkaufen, Sammlung, 5 Upgrades (Angel, Fangchance, Geschwindigkeit, Köder, Seltenheit).
- **Auftragsbrett:** 3 tägliche + 3 wöchentliche Aufträge (wechseln automatisch).
- **Sammelbuch** (Zelt): Tiere, Fische, Rohstoffe, Artefakte & Trophäen. Volle Seite = Belohnung.
- **Bauprojekte:** Brücke (+5 % Münzwert, Nachbarinsel), Aussichtsturm (+15 % XP), Marktplatz (+10 % Preise), Lagerhaus (Sägewerk +50 %), Hafen (seltene Fische ×2, +25 % Fischpreis), Forschungshütte (+1 Kristall pro Level, +0,5 m Magnet).
- **Erfahrung (⭐):** fürs Schaffen von Leveln, Medaillen und Bosse.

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

Alles wird im Gerät gespeichert (localStorage): Level, Adventskalender, Outfits, Steuerungs-Layout, Medaillen, Bestzeiten, Upgrades, Bosse, Gebäude, passives Einkommen, Fische, Aufträge, Sammelbuch, Münzen, Kristalle, Erfahrung. Automatisch alle 10 s in der Basis, nach jedem Run, bei jedem Kauf und beim Verlassen der App. Alte Spielstände (Phase 1) werden übernommen.

## Bewusste Abweichungen vom Design-Dokument

- **Passives Einkommen:** Das Dokument nennt 50/100/175/300/500 Münzen pro Minute. Das wären bis zu 240.000 Münzen in 8 Stunden – mehr als das ganze Spiel kostet. Deshalb 10/20/35/60/100 pro Minute. Die Werte stehen in `data.js` (`TRADE.rate`) und lassen sich leicht ändern.
- Grafik ist prozedural (kein 3D-Künstler). Bosse und Tiere sind bewusst einfache, freundliche Formen.

## Bekannte Grenzen

- Nicht auf einem echten iPhone getestet (nur im Test-Browser ohne Grafikkarte). Bitte Leistung und Bedienung am Handy prüfen.
- Balancing (Preise, Schwierigkeit, Zeiten) ist geschätzt und noch nicht durchgespielt.
- Der Spielstand liegt nur im Browser des Geräts (kein Cloud-Speicher).
