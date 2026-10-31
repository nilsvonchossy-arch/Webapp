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

// Interview-Rechner. Die WU bildet den Gesamtscore aus 50 % Notenschnitt und 50 % Interview (kleiner = besser)
// und nennt pro Uni den empfohlenen Mindest-Gesamtscore aus früheren Vergaben.
// Annahme: Die vier Interviewstufen entsprechen den Noten 1–4 (Outstanding = 1 … nicht erfüllt = 4).
export const INTERVIEW = [
  { wert: 1, name: 'Outstanding' },
  { wert: 2, name: 'Good' },
  { wert: 3, name: 'Fair' },
];
const fmt = x => String(Math.round(x * 100) / 100).replace('.', ',');

// Welche Interviewnote reicht bei diesem Schnitt für diese Uni? null ohne Schnitt oder ohne Platzliste.
export function interviewBedarf(uni, gpa) {
  const p = uni.platzliste;
  if (!gpa || !p) return null;
  if (p.gpa_anforderung_partner && gpa > p.gpa_anforderung_partner)
    return { stufe: 'ko', text: `Partner verlangt Schnitt ≤ ${fmt(p.gpa_anforderung_partner)}`,
      erklaerung: `Die Partneruni verlangt einen Schnitt von höchstens ${fmt(p.gpa_anforderung_partner)}. Laut WU wird eine Bewerbung mit schlechterem Schnitt nicht berücksichtigt – egal wie gut das Interview läuft.` };
  if (!p.empf_min_gesamtscore)
    return { stufe: 'unbekannt', text: 'Keine Vergabedaten',
      erklaerung: 'Für diese Uni gibt es noch keine Statistik aus früheren Vergaben (z. B. neuer Partner).' };
  const grenze = 2 * p.empf_min_gesamtscore - gpa; // schlechteste Interviewnote, die noch reicht
  const reicht = [...INTERVIEW].reverse().find(i => i.wert <= grenze + 1e-9);
  const rechnung = `Empfohlener Mindest-Gesamtscore: ${fmt(p.empf_min_gesamtscore)}. Mit deinem Schnitt ${fmt(gpa)} darf das Interview höchstens 2 × ${fmt(p.empf_min_gesamtscore)} − ${fmt(gpa)} = ${fmt(grenze)} ergeben.`;
  const gpaHinweis = p.empf_min_gpa && gpa > p.empf_min_gpa ? ` Der schwächste bisher erfolgreiche Schnitt lag bei ${fmt(p.empf_min_gpa)}.` : '';
  if (!reicht)
    return { stufe: 'unerreichbar', grenze, text: 'Kaum erreichbar',
      erklaerung: `${rechnung} Das ist besser als „Outstanding“ (1) – laut WU-Empfehlung lohnt die Bewerbung kaum.${gpaHinweis}` };
  return { stufe: reicht.name.toLowerCase(), noetig: reicht.wert, grenze,
    text: reicht.wert === 1 ? 'Interview „Outstanding“ nötig' : `Interview „${reicht.name}“ reicht`,
    erklaerung: `${rechnung} Das entspricht mindestens „${reicht.name}“.${gpaHinweis}` };
}

// Filter „Welches Interview traust du dir zu?“ (0 = alle zeigen, sonst 1–3)
function interviewPasst(b, max) {
  if (!max || !b || b.stufe === 'unbekannt') return true;
  return b.noetig != null && b.noetig >= max;
}

// K.O.-Filter. f = { laender: [...], laenderModus: 'aus'|'nur', programm: 'alle'|'europa'|'uebersee',
//                    nurEnglisch, nurMitPlaetzen, gpa, interviewMax, semester }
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
    if (f.gpa && !interviewPasst(interviewBedarf(u, f.gpa), f.interviewMax)) return false;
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

// Stärken und Schwächen einer Uni für die Begründung (je höchstens 3)
export function staerken(details) {
  const zaehlt = details.filter(d => d.gewicht > 0);
  return {
    gut: [...zaehlt].sort((a, b) => b.treffer * b.gewicht - a.treffer * a.gewicht).filter(d => d.treffer >= 0.75).slice(0, 3),
    schlecht: [...zaehlt].sort((a, b) => a.treffer - b.treffer || b.gewicht - a.gewicht).filter(d => d.treffer <= 0.5).slice(0, 3),
  };
}

// Ranking als CSV für Excel/Numbers (Semikolon, deutsches Dezimalkomma)
export function alsCsv(liste, gpa, semester) {
  const zelle = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const kurz = d => d.frage.thema;
  const kopf = ['Rang', 'Universität', 'Stadt', 'Land', 'Region', 'Match %', 'Programm', 'Plätze',
    gpa ? `Interview nötig (Schnitt ${String(gpa).replace('.', ',')})` : 'Interview nötig', 'Passt gut', 'Passt weniger', 'Entfernung km'];
  const zeilen = liste.map((e, i) => {
    const { gut, schlecht } = staerken(e.details);
    return [i + 1, e.uni.name, e.stadt.name, e.uni.land, e.uni.region, e.prozent ?? '', e.uni.programm,
      plaetze(e.uni, semester).text, interviewBedarf(e.uni, gpa)?.text ?? (gpa ? 'keine Platzliste' : 'Schnitt nicht angegeben'),
      gut.map(kurz).join(', '), schlecht.map(kurz).join(', '), e.stadt.entfernung_km];
  });
  return [kopf, ...zeilen].map(z => z.map(zelle).join(';')).join('\r\n');
}
