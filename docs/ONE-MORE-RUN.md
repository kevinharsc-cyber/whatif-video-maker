# ONE MORE RUN – THE LOST WORLD · Prototyp Phase 1

3D-Mobile-Spiel (Hochformat, mit einer Hand spielbar). Es nutzt **Three.js im Browser** und läuft dadurch auf jedem Smartphone ohne App Store. Man kann es auch als Home-Bildschirm-App ablegen.

Alle Modelle, Sounds und die Musik werden im Code erzeugt. Es gibt also keine fremden Assets und keine bekannten Songs.

## Ordnerstruktur

```
run.html                 Seite + komplette Oberfläche (HUD, Menüs, Dialoge, CSS)
public/run-icon-180.png  App-Icon für den Home-Bildschirm
src/run/
  main.js    Spielablauf: Titel → Lager → Run → Ergebnis → Lager; Verkaufen, Upgrades, Tutorial, Kamera, Licht
  data.js    ALLE Werte zentral: Upgrades (Preise/Stufen), Baumarten, die 5 Level, Holzpreis
  level.js   ein Run im Wald: Level-Aufbau aus den Daten, Laufen/Lenken, Fällen, Einsammeln, Magnet, Hindernisse, Ziel
  base.js    die Heimatbasis (Stufe 1): Insel, Zelt, Lagerfeuer, Holz-Ankauf, Werkstatt, Tor, Holzlager, Bodenfelder
  hero.js    der Entdecker: Animationen (Laufen, Axt-Schwung, Stolpern, Jubeln) + sichtbare Upgrades
  models.js  alle 3D-Modelle prozedural (Bäume, Felsen, Dornen, Münzen, Kristalle, Held, Gebäude)
  fx.js      Partikel (Späne, Blätter, Staub, Funkeln) + fliegende Gegenstände
  input.js   Ein-Finger-Steuerung (halten = laufen, ziehen = lenken; im Lager schwebender Joystick)
  ui.js      HUD, Werkstatt, Level-Auswahl, Ergebnis, Meldungen, fliegende Münzen
  save.js    Spielstand + Einstellungen im Gerät (localStorage)
  audio.js   Soundeffekte (WebAudio)
  music.js   eigene Musik: ruhig im Lager, treibend im Run
```

## Starten (am PC)

```
npm install
npm run dev
```

Dann `http://localhost:5173/run.html` öffnen. Am PC steuerst du mit **W / Pfeil hoch** (laufen) und **A/D** (lenken). Mausziehen funktioniert wie der Finger.

## Auf dem Smartphone

- Online: `https://kevinharsc-cyber.github.io/whatif-video-maker/run.html`
- Als App: Safari → Teilen → „Zum Home-Bildschirm“.

## Was in Phase 1 funktioniert

**Der komplette Spielkreislauf:** Run → Holz sammeln → verkaufen → Upgrade kaufen → nächster Run.

**Steuerung:**
- Im Run: Finger halten = laufen, loslassen = bremsen, nach links/rechts ziehen = lenken.
- Im Lager: Finger ziehen = laufen.
- Aktionen laufen automatisch, wenn du auf ein Feld läufst.

**Fällen:**
- Läufst du an einen Baum, schlägt der Entdecker automatisch zu. Über dem Baum siehst du einen Lebensbalken.
- Der Baum fällt um und zerfällt in Holz. Das Holz fliegt sichtbar in den Rucksack, solange Platz ist. Der Holzstapel auf dem Rucksack wächst dabei mit.
- Ist der Rucksack voll, gibt es eine Meldung und das Holz bleibt liegen.

**Bäume:**
- Laubbaum: 3 Leben, 5 Holz
- Tanne: 6 Leben, 8 Holz
- Baumriese: 16 Leben, 20 Holz, braucht eine Axt ab Stufe 3

**Hindernisse:**
- Felsen und umgestürzte Stämme blockieren den Weg, du musst außen herum laufen.
- Dornenbüsche kosten 1 Herz und 3 Holz. Das Holz fällt heraus und kann wieder eingesammelt werden.

**Zeit und Einsammeln:**
- Bis zum Sonnenuntergang läuft eine Uhr. Gegen Ende wird das Licht orange.
- Münzen und Kristalle werden mit dem Magnet eingesammelt.

**Verkaufen:**
- Im Lager aufs Feld VERKAUFEN laufen. Das Holz fliegt einzeln zum Stand, die Münzen fliegen in den Zähler.
- Das Holzlager neben dem Stand wächst mit.

**Werkstatt:** 4 Upgrades, alle mit sichtbarer Wirkung.

| Upgrade | Wirkung | Sichtbar am Helden |
|---|---|---|
| Rucksack | 25 → 40 → 60 … 300 Holz | Rucksack wird größer |
| Axt | Schlagkraft 1 → 12 | Stein → Eisen → Stahl → Gold → Kristall |
| Tempo | bis zu +100 % | – |
| Magnet | Radius 1,2 m → 5,7 m | leuchtender Ring am Boden |

**Fünf Level in Welt 1 (Green Valley):**
1. 20 Holz
2. 40 Holz
3. 60 Holz + 25 Münzen
4. 3 Baumriesen
5. 100 Holz + mindestens 1 Herz

Jedes Level schaltet das nächste frei. Beim ersten Abschluss gibt es eine Belohnung, beim Wiederholen weniger.

**Sonstiges:**
- Tutorial mit grünem Pfeil: zum Wald → verkaufen → Upgrade kaufen → nächster Run.
- Der Spielstand wird automatisch gespeichert und übersteht das Schließen der App.
- Einstellungen: Musik, Sound, Grafik („schön“ / „schnell“), Spielstand löschen.

## Balancing (Startwerte aus dem Konzept)

- Start: 0 Münzen und 25 Holz Platz.
- Ein voller erster Run bringt 25 Holz × 10 = 250 Münzen, plus 100 Münzen Level-Belohnung.
- Das erste Rucksack-Upgrade (25 → 40) kostet 200 Münzen.

Alle Zahlen stehen in `src/run/data.js`.

## Noch nicht drin (spätere Phasen)

- Springen, Rutschen, Gleiten, Ausdauer, Schutzschild, Spezialfähigkeiten (Phase 2)
- Spieler- und Charakterlevel mit Erfahrung (Phase 2)
- Gebäude bauen, Sägewerk, Produktionsketten, NPCs (Phase 3)
- Weitere Welten (Phase 4)
- Quests, Kosmetik, Shop, Offline-Fortschritt
