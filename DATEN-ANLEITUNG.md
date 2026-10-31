# Daten bearbeiten – ohne Programmierkenntnisse

Alle Inhalte stehen in drei Dateien im Ordner `daten/`:

| Datei | Inhalt |
|---|---|
| `daten/unis.json` | eine Uni pro Eintrag: Name, Stadt, Land, Programm, Platzliste, Uni-Bewertungen (Prestige, Campus, englische Kurse, Förderung) |
| `daten/staedte.json` | eine Stadt pro Eintrag: Bewertungen, die für alle Unis der Stadt gelten (Nachtleben, Klima, Kosten, Sicherheit …) |
| `daten/fragen.json` | der Fragenkatalog (Text, Kategorie, Typ) |

## So änderst du etwas direkt auf GitHub

1. Datei auf github.com öffnen, z. B. `daten/staedte.json`.
2. Rechts oben auf den Stift („Edit this file“) klicken.
3. Mit `Strg+F` / `Cmd+F` den Eintrag suchen, z. B. `"kopenhagen"`.
4. Wert ändern und unten auf **Commit changes** klicken.
5. Nach ca. einer Minute zeigt der Reiter **Actions** ein grünes Häkchen (Daten in Ordnung) oder ein rotes Kreuz mit der Fehlerstelle. Die Website aktualisiert sich automatisch.

JSON-Regeln: Texte stehen in `"Anführungszeichen"`, zwischen Einträgen steht ein Komma, nach dem letzten Eintrag keines. Zahlen ohne Anführungszeichen, Dezimalpunkt statt Komma (`1.75`).

## Aufbau eines Werts

```json
"nachtleben": {
  "wert": 4,
  "quelle": "Einschätzung (Claude, 31.10.2026): Größe und Ruf der Ausgeh- und Studierendenszene",
  "geschaetzt": true
}
```

- `wert`: ganze Zahl von 1 bis 5 (Bedeutung siehe `info.kategorien` oben in jeder Datei)
- `info`: optional, kurzer Klartext, der in der App angezeigt wird, z. B. `"Ø 7,9 °C (Sep–Jan)"`
- `quelle` und optional `url`: woher der Wert stammt
- `geschaetzt`: `true` = Einschätzung, bitte prüfen; `false` = belegt

**Einen geschätzten Wert bestätigen oder korrigieren:** `wert` anpassen, eure Quelle eintragen (z. B. `"Erfahrungsbericht WS 2025, exchangereports.wu.ac.at/…"`) und `geschaetzt` auf `false` setzen. In der App verschwindet dann der Hinweis „geschätzt“.

## Neue Platzliste eintragen (jedes Semester)

Die WU veröffentlicht vor jeder Bewerbungsrunde eine Excel-Platzliste. Pro Uni steht in `unis.json` unter `platzliste`:

| Feld | Spalte in der WU-Excel |
|---|---|
| `plaetze_ws2728` | Available Places |
| `gpa_anforderung_partner` | GPA Requirement (*) – `null`, wenn leer |
| `plaetze_ss26`, `bewerbungen_ss26` | Available Places / Applications (SoSe 26) |
| `plaetze_ws25`, `bewerbungen_ws25` | Available Places / Applications (WiSe 2025) |
| `empf_min_gpa` | Recommended Minimum GPA – `null`, wenn „-“ |
| `empf_min_gesamtscore` | Recommended Minimum Total Score – `null`, wenn „-“ |

Bei einer neuen Runde ändern sich die Feldnamen nicht, nur die Zahlen. Bitte `quelle` und `url` auf die neue Liste setzen. Uni ohne Plätze: `"platzliste": null`.

## Neue Uni hinzufügen

Am einfachsten einen ähnlichen Eintrag kopieren (von `{` bis `}` samt Komma) und anpassen. Pflichtfelder:

```json
{
  "id": "beispiel-uni",
  "name": "Beispiel University",
  "stadt": "kopenhagen",
  "land": "Dänemark",
  "region": "Europa",
  "status": "aktiv",
  "sprachen": ["Dänisch"],
  "programm": "Erasmus+",
  "werte": {
    "prestige":       { "wert": 3, "quelle": "…", "geschaetzt": true },
    "campus":         { "wert": 2, "quelle": "…", "geschaetzt": true },
    "englisch_kurse": { "wert": 5, "quelle": "…", "geschaetzt": true },
    "foerderung":     { "wert": 5, "info": "ca. € 2.237 pro Semester", "quelle": "…", "geschaetzt": false }
  },
  "platzliste": null,
  "aenderung": ["neu: von uns ergänzt am …"]
}
```

- `id`: eindeutig, nur Kleinbuchstaben, Ziffern und `-`. Sie wird im Teilen-Link verwendet, also nachträglich nicht mehr ändern.
- `stadt`: der Schlüssel aus `staedte.json` (z. B. `"kopenhagen"`). Gibt es die Stadt noch nicht, einen Eintrag dort anlegen (am besten eine ähnliche Stadt kopieren) mit allen Kategorien aus `info.kategorien` sowie `lat`, `lon`, `entfernung_km` und `iata` (Flughafen-Code für die Bordkarte).
- `region`: `Europa`, `Nordamerika`, `Asien`, `Australien/Neuseeland`, `Lateinamerika` oder `Afrika`
- `status`: `aktiv` oder `gesperrt` (gesperrte Unis blendet die App aus)

## Stadtfoto für das Wrapped

Jede Stadt in `staedte.json` kann ein Feld `bild` haben:

```json
"bild": {
  "datei": "Madrid (38624991251).jpg",
  "url": "https://upload.wikimedia.org/wikipedia/commons/thumb/…/1280px-….jpg",
  "seite": "https://commons.wikimedia.org/wiki/File:…"
}
```

Ein anderes Foto nehmt ihr am besten von Wikimedia Commons (freie Lizenz). Auf der Dateiseite unter „Andere Auflösungen“ den Link mit 1280 px Breite als `url` eintragen, den Dateinamen ohne „File:“ als `datei`. Autor und Lizenz holt die App selbst. Fehlt `bild` oder lädt es nicht, zeigt das Wrapped eine Farbgrafik.

## Fragen ändern

In `daten/fragen.json` können Text, Hilfetext und Reihenfolge frei geändert werden. `kategorie` muss zu einer Kategorie in den Daten passen. `typ`:

- `skala`: Zustimmung ist ein Zielwert („Großstadt“ ↔ „Kleinstadt“)
- `wichtigkeit`: Zustimmung bestimmt, wie stark die Kategorie zählt; mehr ist immer besser
- `auswahl`: Mehrfachauswahl, derzeit nur für Sprachen

## Lokal prüfen (optional)

```bash
node --test          # prüft u. a., dass jeder Wert 1–5 ist und eine Quelle hat
python3 -m http.server 8000   # dann http://localhost:8000 öffnen
```
