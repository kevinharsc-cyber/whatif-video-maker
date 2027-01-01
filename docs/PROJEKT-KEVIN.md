# PROJEKT KEVIN

Persönliche Fitness- und Abnehm-App für genau eine Person. Seite: `kevin.html`, Code: `src/kevin/`.

| Teil | Technik |
|---|---|
| Oberfläche | Preact, TypeScript, eigenes CSS und eigene SVG-Diagramme |
| Speicher | IndexedDB auf dem Gerät (funktioniert offline), Abgleich mit Supabase nach der Anmeldung |
| Datenbank und Fotos | `supabase/kevin.sql`: eine Tabelle, privater Speicherbereich, Zugriff nur für ein Besitzerkonto |
| KI | `supabase/functions/kevin-ai`: Mahlzeiten, Fotos, Vergleich, Woche, Sprache in Text. Schlüssel liegen nur dort |
| Apple Health | iPhone-Kurzbefehl schickt Schritte an `kevin_schritte` (geheimer Code, nur als Prüfsumme gespeichert) |

Im Repository stehen keine persönlichen Daten. Start- und Zielgewicht werden beim ersten Start eingegeben.

## Einrichten
Die Schritte stehen mit Kopier-Knöpfen in der App unter **Einstellungen**: Cloud, KI, Apple Health.
Geheimnisse der Funktion: `ANTHROPIC_API_KEY`, für das Mikrofon `GROQ_API_KEY` (oder `OPENAI_API_KEY`), optional `KI_MODELL`. „Verify JWT“ ist aus, die Funktion prüft die Anmeldung und das Besitzerkonto selbst.

## Prüfen
```
npx tsc -p src/kevin
node --test scripts/test-kevin.mjs
npm run build
```

## Später: direkte HealthKit-Anbindung
Nur mit einer nativen iOS-App möglich (Mac mit Xcode, Apple-Entwicklerkonto). Sie würde dieselbe Datenbank benutzen: HealthKit-Berechtigung für Schritte, Hintergrundabfrage, Übergabe an `kevin_schritte`.
