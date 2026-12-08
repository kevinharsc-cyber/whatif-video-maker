# Produkt-Planer (TikTok Shop)

Seite: `planer.html` – live unter `…/whatif-video-maker/planer.html`.

Hilft beim Auswählen von Affiliate-Produkten für 3D-animierte Couple-Videos.

## Funktionen
- **Rangliste:** Produkte mit Bewertung 0–100 (Verdienst pro Verkauf, Verkäufe, Passung zur Couple-Story, Bewertungen, kostenloses Muster, Saison, eigene Video-Ergebnisse).
- **Produktideen:** Vorschläge, wonach man im TikTok-Shop-Marktplatz suchen kann; Zahlen trägt man selbst ein.
- **Videoideen:** aus Vorlagen (kostenlos), per KI (eigener API-Schlüssel) oder als kopierte Frage für die Claude-App.
- **Video-Ergebnisse:** Aufrufe und Verkäufe je Video – fließen in die Bewertung ein.

## Daten
- Alles liegt nur im Browser (`localStorage`, Schlüssel `produktPlaner.v1`).
- Sicherung als JSON-Datei herunterladen/laden – ohne API-Schlüssel.
- Keine Verbindung zu TikTok (die offiziellen Schnittstellen brauchen eine App-Freigabe).

## KI
- `src/planer/ai.js` nutzt das Anthropic-SDK direkt im Browser mit dem Schlüssel des Nutzers; wird erst beim ersten Klick geladen.
- Das Modell wird zur Laufzeit aus der Modell-Liste gewählt (neuestes Opus), mit strukturierter JSON-Antwort und automatischem Ersatzmodell bei Ablehnung.
