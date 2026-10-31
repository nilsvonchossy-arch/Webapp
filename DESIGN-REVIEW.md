# Design-Review: Auslandsuni-Finder

Geprüft mit dem [Apple Design Skill](https://github.com/dickwu/apple-design-skill) gegen die Human Interface Guidelines (Stand Okt. 2026). Plattform: mobile Web-App (HTML/CSS/JS), deshalb gelten die HIG-Prinzipien und Grundlagen (Barrierefreiheit, Farbe, Typografie, Layout, Texte), aber keine nativen iOS-Komponenten. Getestet mit browser-use in Chromium bei 390 px, 320 px und 1280 px Breite, hell und dunkel, mit „Kontrast erhöhen“ und mit 200 % Textgröße.

## Zusammenfassung

Bewertung: **Gut**. Kern der Gestaltung ist eine Übersicht, die man auf einen Blick erfasst: welche Uni am besten passt und warum. Das Erkennungsmerkmal ist die Ergebniskarte im Stil einer Bordkarte (`VIE ✈ CPH`, Perforation, Match-Abschnitt). Alles andere bleibt bewusst zurückhaltend: Systemschrift, graue gruppierte Flächen, ein einziger Akzent für Interaktives. Alle kritischen Befunde der ersten Version sind behoben.

## Kritisch (behoben)

- **Schrift skalierte nicht mit der Systemtextgröße.** Alle Größen waren in px angegeben.
  `typography.md › Supporting Dynamic Type`: „Make sure your app's layout adapts to all font sizes.“
  **Lösung:** `html { font: -apple-system-body }` (Safari folgt damit Dynamic Type), alle Größen in rem nach den iOS-Textstilen (Body 17, Title 1 28, Large Title 34, Footnote 13). Bei großem Text stapelt eine Container-Query den Match-Abschnitt und die Aktionsknöpfe der Bordkarte. Überschriften wachsen gedämpft, damit der Inhalt Vorrang hat (`typography.md › Conveying hierarchy`). Getestet bei 200 %: kein horizontales Scrollen, kein abgeschnittener Text.

## Verbesserungen (behoben)

- **Hoch – kein Drückzustand.** `buttons.md › Best practices`: „Always include a press state for a custom button.“ → Alle Buttons zeigen beim Antippen einen Drückzustand. Gewählte Antworten bleiben 180 ms mit ✓ sichtbar, bevor die nächste Frage kommt.
- **Hoch – eine Farbe, mehrere Bedeutungen.** `color.md › Best practices`: „Avoid using the same color to mean different things.“ Blau stand für Interaktives und für Bewertungspunkte, Orange für „geschätzt“, „ambitioniert“ und den Stern. → Blau nur noch für Interaktives (Buttons, Links, Auswahl, Fortschritt). Bewertungspunkte sind neutral, „geschätzt“ ist eine gestrichelte graue Marke, Orange steht nur noch für Warnungen.
- **Hoch – Information nur über Farbe.** `accessibility.md › Vision`: „Convey information with more than color alone.“ → Status-Badges haben ✓ bzw. !, ausgewählte Antworten und Chips ein ✓, der beste Wert im Vergleich ein ✓.
- **Hoch – Screenreader.** `aria-live` lag auf dem gesamten Inhalt, sodass jeder Tipp alles neu vorlesen ließ. Nach dem Neu-Zeichnen ging außerdem der Fokus verloren. → `aria-live` entfernt, der Fokus kehrt zum selben Bedienelement zurück, und bei neuen Bildschirmen springt er auf die Überschrift. Bordkarten lesen sich als „Platz 1: …, 870 Kilometer von Wien, 87 Prozent Match“ statt „V I E Flugzeug C P H“.
- **Mittel – Fehler im Toast.** `writing.md › Write clear error messages`: „display it as close to the problem as possible“. Dazu `accessibility.md › Cognitive`: „Minimize use of time-boxed interface elements.“ → Ein ungültiger Notenschnitt wird direkt am Feld gemeldet (`aria-invalid`), die Eingabe bleibt stehen. Das Vergleichs-Limit steht dauerhaft in der Vergleichsleiste.
- **Mittel – „Kontrast erhöhen“ fehlte.** `color.md`: „Make sure all your app's colors work well in light, dark, and increased contrast contexts.“ → Eigene Farbwerte für `prefers-contrast: more`, hell und dunkel.
- **Mittel – irreführende Beschriftung.** „Interview neu starten“ löschte nichts. → Jetzt „Zu meinem Ergebnis“ (primär) und „Antworten überarbeiten“ (`writing.md › Be action oriented`).
- **Niedrig – leere Zustände ohne nächsten Schritt.** `writing.md › Provide clear next steps on any blank screens` → Buttons „Interview starten“ bzw. „Filter anpassen“.
- **Niedrig – vertraute Icons.** `buttons.md › Content` („square.and.arrow.up“ für Teilen) → Teilen- und Filter-Icon nach Vorbild der SF Symbols.
- **Niedrig – Tap-Größen.** `accessibility.md › Mobility`: 44 × 44 pt → Chips und Segmente von 40 auf mindestens 44 px angehoben, Buttons wachsen mit der Textgröße.

## Kontraste (WCAG, berechnet aus den Hex-Werten)

| Paar | hell | dunkel |
|---|---|---|
| Sekundärtext auf Fläche | 6,45:1 | 7,69:1 |
| Akzent (Links, Buttons) auf Fläche | 6,39:1 | 7,56:1 |
| Button-Text auf Akzent | 6,39:1 | 7,63:1 |
| Grün „Schnitt passt“ auf Badge | 5,80:1 | 7,14:1 |
| Rot „unrealistisch“ auf Badge | 5,60:1 | 5,49:1 |
| Orange „ambitioniert“ auf Badge | 4,77:1 | 7,56:1 |

Alle Paare erfüllen 4,5:1 (`accessibility.md › Vision`).

## Was bleiben soll

- Antworten im unteren Bildschirmdrittel, gut mit dem Daumen erreichbar (`designing-for-ios.md › Best practices`: „easier … to reach a control when it's located in the middle or bottom area“).
- Eine Frage pro Bildschirm, Fortschrittsbalken mit Zähler, Zurück per Button und per Wischgeste (Browser-Verlauf).
- Begründung per Aufklappen statt alles auf einmal (`layout.md › Use progressive disclosure`).
- Keine eigene Hell-/Dunkel-Einstellung, die App folgt dem System (`dark-mode.md › Avoid offering an app-specific appearance setting`).
- Bewegung nur als kurzes Feedback; „Bewegung reduzieren“ schaltet alle Übergänge ab (`motion.md`).

## Plattformhinweise

- Über „Zum Home-Bildschirm“ in Safari startet die App wie eine native App (eigenes Icon ohne Text, Manifest). Im Vollbildmodus gibt es keine Browser-Zurück-Taste; jeder Bildschirm hat deshalb einen eigenen Zurück-Button.
- Liquid Glass wird nicht verwendet. Die einzige schwebende Ebene (Vergleichsleiste) ist bewusst deckend, damit Kontrast und „Transparenz reduzieren“ kein Thema sind.
