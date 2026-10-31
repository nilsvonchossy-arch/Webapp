// Matching-Logik ohne DOM, damit sie auch in Node getestet werden kann.

export const ANTWORTEN = [
  { wert: 5, text: 'Trifft voll zu' },
  { wert: 4, text: 'Trifft eher zu' },
  { wert: 3, text: 'Neutral' },
  { wert: 2, text: 'Trifft eher nicht zu' },
  { wert: 1, text: 'Trifft gar nicht zu' },
];
// Wichtigkeits-Fragen: Zustimmung -> Gewicht
const GEWICHT = { 5: 1, 4: 0.75, 3: 0.5, 2: 0.25, 1: 0 };

// Bewertung einer Kategorie für eine Uni (Uni-Werte vor Stadt-Werten)
export function wertFuer(uni, stadt, kategorie, semester) {
  const w = { ...(stadt?.werte || {}), ...(uni.werte || {}) };
  if (kategorie !== 'klima') return w[kategorie] || null;
  if (semester === 'ws' || semester === 'ss') return w['klima_' + semester] || null;
  const a = w.klima_ws, b = w.klima_ss;
  if (!a || !b) return a || b || null;
  return { ...a, wert: (a.wert + b.wert) / 2, info: `${a.info} / ${b.info}` };
}

// Liefert { prozent, details } – details pro beantworteter Frage mit Gewicht und Übereinstimmung (0..1)
export function bewerte(uni, stadt, fragen, antworten, semester) {
  let summe = 0, gewichte = 0;
  const details = [];
  for (const f of fragen) {
    const a = antworten[f.id];
    if (!a || a.wert == null) continue;
    const faktor = a.wichtig ? 2 : 1;
    let gewicht, treffer, bewertung = null;
    if (f.typ === 'auswahl') {
      if (!a.wert.length) continue;
      const passend = (uni.sprachen || []).filter(s => a.wert.includes(s));
      gewicht = faktor;
      treffer = passend.length ? 1 : 0;
      bewertung = { wert: passend.length ? 5 : 1, info: (uni.sprachen || []).join(', ') };
    } else {
      bewertung = wertFuer(uni, stadt, f.kategorie, semester);
      if (!bewertung) continue;
      if (f.typ === 'skala') {
        gewicht = faktor;
        treffer = 1 - Math.abs(a.wert - bewertung.wert) / 4;
      } else {
        gewicht = GEWICHT[a.wert] * faktor;
        treffer = (bewertung.wert - 1) / 4;
      }
    }
    details.push({ frage: f, antwort: a, bewertung, gewicht, treffer });
    summe += gewicht * treffer;
    gewichte += gewicht;
  }
  return { prozent: gewichte ? Math.round((summe / gewichte) * 100) : null, details };
}

// Plätze im gewählten Semester; fürs SS 2028 gibt es noch keine Liste -> SoSe 2026 als Richtwert
export function plaetze(uni, semester) {
  const p = uni.platzliste;
  if (!p) return { anzahl: 0, text: 'keine Plätze in der aktuellen Platzliste' };
  const pl = n => `${n} ${n === 1 ? 'Platz' : 'Plätze'}`;
  if (semester === 'ss') return { anzahl: p.plaetze_ss26, text: `${pl(p.plaetze_ss26)} im SoSe 2026 (Richtwert)` };
  if (semester === 'ws') return { anzahl: p.plaetze_ws2728, text: `${pl(p.plaetze_ws2728)} im WS 2027/28` };
  const n = Math.max(p.plaetze_ws2728, p.plaetze_ss26);
  return { anzahl: n, text: `${pl(p.plaetze_ws2728)} WS 27/28 · ${p.plaetze_ss26} SoSe 26` };
}

// Vorläufig (noch zu klären): Einstufung des Notenschnitts nach den Angaben der WU-Platzliste.
// WU-Empfehlung: 50 % eigener GPA + 50 % bestmögliche Interviewnote (1) mit dem empfohlenen Mindestscore vergleichen.
export function gpaStatus(uni, gpa) {
  const p = uni.platzliste;
  if (!gpa || !p) return null;
  const fmt = x => (Math.round(x * 100) / 100).toFixed(2).replace(/0$/, '').replace('.', ',');
  const score = 0.5 * gpa + 0.5;
  if (p.gpa_anforderung_partner && gpa > p.gpa_anforderung_partner)
    return { stufe: 'ko', text: `Partner verlangt ≤ ${fmt(p.gpa_anforderung_partner)}`,
      erklaerung: `Die Partneruni verlangt einen Schnitt von höchstens ${fmt(p.gpa_anforderung_partner)}. Laut WU wird eine Bewerbung mit schlechterem Schnitt nicht berücksichtigt.` };
  if (!p.empf_min_gesamtscore && !p.empf_min_gpa)
    return { stufe: 'unbekannt', text: 'Keine Vergabedaten', erklaerung: 'Für diese Uni gibt es noch keine Statistik aus früheren Vergaben.' };
  if (p.empf_min_gesamtscore && score > p.empf_min_gesamtscore)
    return { stufe: 'unrealistisch', text: 'Schnitt unrealistisch',
      erklaerung: `Selbst mit der besten Interviewnote kommst du auf höchstens ${fmt(score)}; die WU empfiehlt mindestens ${fmt(p.empf_min_gesamtscore)} (je kleiner, desto besser).` };
  if (p.empf_min_gpa && gpa > p.empf_min_gpa)
    return { stufe: 'ambitioniert', text: 'Schnitt ambitioniert',
      erklaerung: `Dein Schnitt liegt über dem empfohlenen Mindest-GPA von ${fmt(p.empf_min_gpa)} – das Interview müsste sehr gut laufen.` };
  return { stufe: 'realistisch', text: 'Schnitt passt', erklaerung: 'Dein Schnitt liegt im Bereich früherer Vergaben.' };
}

// K.O.-Filter. f = { laender: [...], laenderModus: 'aus'|'nur', programm: 'alle'|'europa'|'uebersee',
//                    nurEnglisch, nurMitPlaetzen, gpa, gpaAusblenden, semester }
export function filtere(unis, staedte, f) {
  return unis.filter(u => {
    if (u.status !== 'aktiv') return false;
    const liste = f.laender || [];
    if (liste.length) {
      const drin = liste.includes(u.land);
      if (f.laenderModus === 'nur' ? !drin : drin) return false;
    }
    if (f.programm === 'europa' && u.region !== 'Europa') return false;
    if (f.programm === 'uebersee' && u.region === 'Europa') return false;
    if (f.nurEnglisch && (u.werte?.englisch_kurse?.wert ?? 0) < 3) return false;
    if (f.nurMitPlaetzen && !plaetze(u, f.semester).anzahl) return false;
    if (f.gpaAusblenden) {
      const g = gpaStatus(u, f.gpa);
      if (g && (g.stufe === 'ko' || g.stufe === 'unrealistisch')) return false;
    }
    return true;
  });
}

export function rangliste(unis, staedte, fragen, antworten, f) {
  return filtere(unis, staedte, f)
    .map(u => ({ uni: u, stadt: staedte[u.stadt], ...bewerte(u, staedte[u.stadt], fragen, antworten, f.semester) }))
    .sort((a, b) => (b.prozent ?? -1) - (a.prozent ?? -1) || a.uni.name.localeCompare(b.uni.name, 'de'));
}

// Teilen: Zustand <-> URL-sicherer Base64-String (UTF-8)
export function kodiere(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let s = '';
  bytes.forEach(b => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function dekodiere(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0))));
}
