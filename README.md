# Auslandsuni-Finder

Inoffizieller „Wahl-O-Mat“ für das Bachelor-Austauschsemester an der WU Wien. Man beantwortet 16 Fragen (Stadt, Nachtleben, Klima, Kosten, Prestige, Karriere …) und bekommt die Partneruniversitäten nach Übereinstimmung gerankt – mit Begründung, Quellen, Vergleich von bis zu 3 Unis und Teilen-Link.

- Kein Login, keine Datenbank, kein Build-Schritt: reines HTML/CSS/JavaScript
- Antworten bleiben im Browser (localStorage); der Teilen-Link enthält Antworten und Filter, aber nie den Notenschnitt
- Daten in `daten/*.json`, bearbeitbar ohne Programmierkenntnisse → [DATEN-ANLEITUNG.md](DATEN-ANLEITUNG.md)
- Was sich gegenüber dem ursprünglichen Recherche-Ordner geändert hat → [AENDERUNGEN.md](AENDERUNGEN.md)
- Gestaltung nach Apples Human Interface Guidelines (Dynamic Type, Hell/Dunkel, „Kontrast erhöhen“, VoiceOver) → [DESIGN-REVIEW.md](DESIGN-REVIEW.md)
- Am iPhone über **Teilen → Zum Home-Bildschirm** wie eine App installierbar
- **Wrapped erstellen:** deine Top 7 als Story-Bild (9:16) mit Foto der Stadt deiner Nr. 1, Reise-Typ und Entfernungsgrafik, dazu ein zweiseitiges PDF mit dem kompletten Ranking – direkt per WhatsApp teilbar
- Komplettes Ranking zusätzlich als Tabelle (CSV) für Excel, Numbers und Google Sheets

**Live:** https://auslandsuni-finder.vercel.app (Vercel, jede Änderung auf `main` geht automatisch online)

## Online stellen (kostenlos)

### Variante A: GitHub Pages (empfohlen)

1. Auf github.com im Repository **Settings → Pages** öffnen.
2. Unter **Build and deployment → Source** „Deploy from a branch“ wählen, Branch `main` und Ordner `/ (root)`, dann **Save**.
3. Nach 1–2 Minuten steht oben die Adresse, z. B. `https://<benutzername>.github.io/Webapp/`.

Hinweis: Mit einem kostenlosen GitHub-Konto funktioniert Pages nur bei **öffentlichen** Repositories. Die Daten enthalten keine persönlichen Informationen.

### Variante B: Vercel (geht auch mit privatem Repository)

1. Auf [vercel.com](https://vercel.com) mit GitHub anmelden → **Add New → Project** → dieses Repository importieren.
2. Framework Preset **Other**, Build Command leer lassen, Output Directory leer (= Hauptordner) → **Deploy**.

Jede Änderung auf `main` (z. B. neue Daten) geht bei beiden Varianten automatisch online.

## Lokal starten

```bash
python3 -m http.server 8000
# http://localhost:8000 öffnen (direktes Öffnen der index.html funktioniert nicht, weil die Daten per fetch geladen werden)
```

## Auf dem Handy testen (vor dem Online-Stellen)

Laptop und Handy im selben WLAN:

```bash
python3 -m http.server 8000 --bind 0.0.0.0
```

Dann am Handy `http://<IP-des-Laptops>:8000` öffnen. Die IP zeigt macOS unter Systemeinstellungen → WLAN → Details, Windows über `ipconfig`.

## Tests

```bash
node --test
```

Die Tests prüfen die Matching-Logik, die Filter, den Interview-Rechner, den Teilen-Link, den CSV-Export und ob jeder Datenwert zwischen 1 und 5 liegt und eine Quelle hat. Auf GitHub laufen sie bei jedem Push automatisch (Reiter **Actions**).

## Wie das Matching rechnet

- Jede Uni hat pro Kategorie einen Wert von 1 bis 5 (Stadtwerte aus `staedte.json`, Uni-Werte aus `unis.json`).
- **Skala-Fragen** (Stadtgröße, Nachtleben, Klima, Entfernung, Kultur): Die Antwort ist ein Zielwert (trifft voll zu = 5 … gar nicht = 1). Übereinstimmung = 1 − |Ziel − Wert| / 4.
- **Wichtigkeits-Fragen** (Natur, Reisen, Kosten, Sicherheit, Englisch, Community, Prestige, Karriere, Campus, Förderung): Die Antwort bestimmt das Gewicht (1 / 0,75 / 0,5 / 0,25 / 0). Übereinstimmung = (Wert − 1) / 4.
- **Sprachen** (Mehrfachauswahl): 100 %, wenn im Land eine der gewählten Sprachen gesprochen wird, sonst 0 %.
- „Besonders wichtig“ verdoppelt das Gewicht, übersprungene Fragen zählen nicht.
- **Match % = Σ (Gewicht × Übereinstimmung) / Σ Gewicht.**
- Filter (Länder, Europa/Übersee, englische Kurse, Plätze, Interview) blenden Unis aus und ändern die Prozente nicht.

### Interview-Rechner

Die WU vergibt die Plätze nach einem Gesamtscore aus 50 % Notenschnitt und 50 % Interview (kleiner = besser). Das Interview findet aber erst nach der Bewerbung statt. Gibt man den eigenen Schnitt ein (am Anfang oder im Ranking), rechnet die App für jede Uni aus, welches Interview-Ergebnis reichen würde:

- Höchste noch ausreichende Interviewnote = **2 × empfohlener Mindest-Gesamtscore − eigener Schnitt** (Mindestscore aus der WU-Platzliste, Statistik früherer Vergaben).
- Daraus folgt: „Fair reicht“ (≥ 3), „Good reicht“ (≥ 2), „Outstanding nötig“ (≥ 1) oder „kaum erreichbar“ (< 1).
- Verlangt die Partneruni einen Mindestschnitt, der nicht erfüllt ist, steht dort „Partner verlangt Schnitt ≤ …“. Laut WU wird eine solche Bewerbung nicht berücksichtigt.
- Oben im Ranking steht eine Übersicht, wie viele Unis welches Interview brauchen. Im Filter lässt sich einstellen, welches Interview man sich zutraut. Unis, die mehr verlangen, werden dann ausgeblendet.

**Annahmen, bitte bei der WU bestätigen:** Die vier Interviewstufen entsprechen den Noten 1–4 (Outstanding = 1, Good = 2, Fair = 3). Gerechnet wird wie in der WU-Empfehlung mit dem aktuellen Schnitt. Das Upscaling der WU (Beispiel: 1,90 → 1,55) ist nicht eingerechnet, die echten Chancen sind also eher etwas besser. Die Logik steckt in `interviewBedarf()` in `matching.js`.

## Dateien

```
index.html, style.css, app.js   Oberfläche
wrapped.js                      Wrapped-Export: Story-Bild und PDF (Canvas, eigener PDF-Generator)
manifest.webmanifest, icons/    Home-Bildschirm-Icon
matching.js                     Matching, Filter, Interview-Rechner, Teilen-Link, CSV-Export (ohne DOM, testbar)
daten/                          unis.json, staedte.json, fragen.json
quellen/                        unveränderte Kopie der Partner-CSV aus dem Recherche-Ordner
test/app.test.mjs               Tests (node --test)
```

Stadtfotos: Repräsentativbild der Stadt laut Wikidata (P18) von Wikimedia Commons. Autor und Lizenz werden beim Erstellen des Wrapped abgefragt und unten auf dem Bild genannt.

Inoffizielles Projekt von Studierenden, nicht von der WU Wien. Alle Angaben ohne Gewähr – vor der Bewerbung die offiziellen WU-Seiten prüfen.
