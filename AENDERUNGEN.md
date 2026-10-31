# Änderungen gegenüber dem Ordner „Auslandssemester“

Ausgangsbasis: `Partneruniversitaeten_WU.csv` aus dem Dropbox-Ordner (200 Bachelor-Partner, Stand WU-PDF August 2026). Eine unveränderte Kopie liegt unter `quellen/Partneruniversitaeten_WU_aus_Ordner.csv`. Die Originaldateien in der Dropbox wurden nicht verändert.

Jede Uni in `daten/unis.json` hat ein Feld `aenderung`, in dem steht, was sich gegenüber dem Ordner geändert hat.

## Neu hinzugefügt

**2 Partner** stehen in der aktuellen WU-Platzliste für das WS 2027/28 (Stand 23.10.2026), aber nicht im WU-PDF vom August 2026:

- University of Toronto (Kanada)
- Makerere University (Uganda)

## Aufgeteilt

Die Platzliste führt bei drei Partnern getrennte Programme mit eigenen Plätzen und Statistiken. Sie sind deshalb getrennt bewertbar:

- Universidade Católica Portuguesa – Lisboa
- Universidade Católica Portuguesa – Porto
- Universidade Nova de Lisboa – Nova SBE (Business & Economics)
- Universidade Nova de Lisboa – Nova IMS (Information Management)
- Ramon Llull University – ESADE
- Ramon Llull University – La Salle

Chulalongkorn University steht in der Platzliste zweimal (`chula`, `chulaecon`). Die Plätze sind addiert, die Statistik stammt von `chulaecon`.

## Ergänzt aus der WU-Platzliste

Die Spalte „Plaetze“ war im Ordner leer, weil die Excel-Datei nicht lesbar war. Jetzt sind für jede Uni mit Plätzen hinterlegt: Plätze WS 2027/28, Plätze und Bewerbungen im SoSe 2026 und WS 2025, die GPA-Anforderung der Partneruni sowie der empfohlene Mindest-GPA und Mindest-Gesamtscore aus früheren Vergaben.

**11 nutzbare Partner haben in der Platzliste WS 2027/28 keine Austauschplätze:**

- Queensland University of Technology
- University of Shkodra, "Luigj Gurakuqi" (CEEPUS)
- University of Banja Luka (CEEPUS)
- University of Rijeka (CEEPUS)
- University of Southampton
- University of Montenegro (CEEPUS)
- University of Belgrade (CEEPUS)
- University of Maribor (CEEPUS)
- Universität St. Gallen
- Baruch College
- FGV Fundação Getulio Vargas Rio de Janeiro

Weiterhin ausgeblendet sind **9 gesperrte Partner** (Russland ausgesetzt; Ukraine und Israel nur Incomings).

## Korrigiert / vereinheitlicht

- **Programm:** Im Ordner war es „abgeleitet“. Jetzt gilt: Erasmus+ (EU/EWR inkl. Türkei, Serbien), SEMP (Schweiz), CEEPUS (Albanien, Montenegro) und sonst das WU-Mobilitätsstipendium (Übersee, Großbritannien, Bosnien). Großbritannien: Rückkehr zu Erasmus+ 2027, für WS 2027/28 von der WU noch nicht bestätigt.
- **Stadt:** Vororte und Mehrfachangaben sind der Stadt zugeordnet, in der man typischerweise lebt. Der Campus-Ort steht als Hinweis bei der Uni:
  - Copenhagen Business School: „Kopenhagen (Frederiksberg)“ → Kopenhagen
  - Aalto University: „Espoo“ → Helsinki
  - EMLYON Business School: „Lyon (Écully)“ → Lyon
  - ESSEC Business School: „Cergy“ → Paris
  - HEC Paris: „Jouy-en-Josas (bei Paris)“ → Paris
  - KEDGE Business School: „Marseille/Bordeaux“ → Bordeaux
  - SKEMA Business School: „mehrere Campi (u.a. Lille, Sophia Antipolis, Paris)“ → Lille
  - Kingston University: „London (Kingston upon Thames)“ → London
  - Universidade Católica Portuguesa – Lisboa: „Lissabon (Campus lt. WU nicht angegeben)“ → Lissabon
  - Universidade Católica Portuguesa – Porto: „Lissabon (Campus lt. WU nicht angegeben)“ → Porto
  - IE University: „Madrid/Segovia“ → Madrid
  - Universidad Carlos III de Madrid: „Madrid (Getafe)“ → Madrid
  - Universitat Autònoma de Barcelona: „Barcelona (Bellaterra)“ → Barcelona
  - Simon Fraser University: „Burnaby/Vancouver“ → Vancouver
  - Arizona State University: „Tempe“ → Tempe (Großraum Phoenix)
  - Babson College: „Wellesley (MA)“ → Boston
  - Bentley University: „Waltham (MA)“ → Boston
  - Boston College: „Chestnut Hill (MA)“ → Boston
  - The University of Georgia: „Athens (GA)“ → Athens (Georgia)
  - The University of Kansas: „Lawrence“ → Lawrence (Kansas)
  - The University of Texas at Dallas: „Richardson (Dallas)“ → Dallas
  - The University of Vermont: „Burlington“ → Burlington (Vermont)
  - University of Florida: „Gainesville“ → Gainesville (Florida)
  - University of Kentucky: „Lexington“ → Lexington (Kentucky)
  - University of Maryland: „College Park“ → College Park (Großraum Washington)
  - University of Richmond: „Richmond“ → Richmond (Virginia)
  - University of South Carolina: „Columbia (SC)“ → Columbia (South Carolina)
  - University of Wisconsin - Madison: „Madison“ → Madison (Wisconsin)
  - Universidad Adolfo Ibañez: „Santiago/Viña del Mar“ → Santiago de Chile
  - Universidad de Chile: „Santiago“ → Santiago de Chile
  - Universidad de los Andes: „Santiago“ → Santiago de Chile

## Neu bewertet

Alle Bewertungen (Skala 1–5) sind neu, denn der Ordner enthielt keine. Für die Spalte „Eignung_Wirtschaftsinformatik“ gibt es in der App keine eigene Frage. Ihr Text erscheint unter „Hinweise aus der Recherche“.

| Kategorie | Werte | davon geschätzt | Quelle der belegten Werte |
|---|---|---|---|
| stadtgroesse | 149 | 28 | GeoNames-Einwohner (Großraum-Aufschlag geschätzt) |
| nachtleben | 149 | 149 | – |
| klima_ws | 149 | 0 | Open-Meteo/ERA5 2016–2025 |
| klima_ss | 149 | 0 | Open-Meteo/ERA5 2016–2025 |
| natur | 149 | 149 | – |
| reisen | 149 | 149 | – |
| kosten | 149 | 47 | Weltbank-Preisniveau (Metropolen-/Collegestadt-Korrektur geschätzt) |
| sicherheit | 149 | 1 | UNODC-Tötungsrate (Land) |
| entfernung | 149 | 0 | berechnet |
| kultur | 149 | 149 | – |
| englisch | 149 | 10 | EF EPI 2025 |
| community | 149 | 149 | – |
| karriere | 149 | 0 | GaWC 2024 |
| foerderung | 196 | 2 | WU-Fördersätze 2026/27 |
| prestige | 196 | 53 | THE 2027 / FT 2025 |
| campus | 196 | 196 | – |
| englisch_kurse | 196 | 189 | Ordner-CSV (wenige) |

## Stadtfotos

Für das Wrapped hat jede der 149 bewertbaren Städte ein Foto: das Repräsentativbild laut Wikidata (Eigenschaft P18), eingebunden von Wikimedia Commons. Die Zuordnung läuft über die GeoNames-ID; 15 Städte wurden über den englischen Wikipedia-Artikel zugeordnet. Autor und Lizenz stehen auf der Commons-Dateiseite (`bild.seite`) und werden im Wrapped genannt.
