// Ausführen: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bewerte, filtere, interviewBedarf, rangliste, alsCsv, kodiere, dekodiere, plaetze } from '../matching.js';

const lade = f => JSON.parse(readFileSync(new URL(`../daten/${f}`, import.meta.url), 'utf8'));
const { unis } = lade('unis.json'), { staedte } = lade('staedte.json'), { fragen } = lade('fragen.json');
const FILTER = { laender: [], laenderModus: 'aus', programm: 'alle', nurEnglisch: false, nurMitPlaetzen: false, interviewMax: 0, semester: 'offen' };

test('Datendateien sind vollständig', () => {
  const ids = new Set();
  for (const u of unis) {
    assert.ok(!ids.has(u.id), `doppelte ID ${u.id}`); ids.add(u.id);
    assert.ok(staedte[u.stadt], `${u.id}: Stadt ${u.stadt} fehlt`);
    if (u.status !== 'aktiv') continue;
    const werte = { ...staedte[u.stadt].werte, ...u.werte };
    for (const f of fragen) {
      if (f.typ === 'auswahl') { assert.ok(u.sprachen?.length, `${u.id}: sprachen fehlt`); continue; }
      const k = f.kategorie === 'klima' ? ['klima_ws', 'klima_ss'] : [f.kategorie];
      for (const kat of k) {
        const w = werte[kat];
        assert.ok(w, `${u.id}: ${kat} fehlt`);
        assert.ok(Number.isInteger(w.wert) && w.wert >= 1 && w.wert <= 5, `${u.id}: ${kat} = ${w.wert}`);
        assert.ok(w.quelle, `${u.id}: ${kat} ohne Quelle`);
        assert.equal(typeof w.geschaetzt, 'boolean', `${u.id}: ${kat} ohne geschaetzt-Flag`);
      }
    }
    assert.ok(u.werte.foerderung && u.werte.englisch_kurse, `${u.id}: Uni-Werte fehlen`);
  }
});

test('Matching: perfekte Übereinstimmung ergibt 100 %, Gegenteil 0 %', () => {
  const u = { id: 'x', status: 'aktiv', sprachen: ['Spanisch'], werte: { prestige: { wert: 5 } } };
  const s = { werte: { nachtleben: { wert: 5 } } };
  const f = [{ id: 'n', kategorie: 'nachtleben', typ: 'skala' }, { id: 'p', kategorie: 'prestige', typ: 'wichtigkeit' }];
  assert.equal(bewerte(u, s, f, { n: { wert: 5 }, p: { wert: 5 } }).prozent, 100);
  assert.equal(bewerte(u, s, f, { n: { wert: 1 } }).prozent, 0);
  // „gar nicht wichtig“ zählt nicht, übersprungen zählt nicht
  assert.equal(bewerte(u, s, f, { n: { wert: null }, p: { wert: 1 } }).prozent, null);
  // besonders wichtig verdoppelt das Gewicht: (2*1 + 1*0) / 3
  assert.equal(bewerte(u, { werte: { nachtleben: { wert: 1 } } }, f, { p: { wert: 5, wichtig: true }, n: { wert: 5 } }).prozent, 67);
  const sp = [{ id: 's', kategorie: 'sprachen', typ: 'auswahl' }];
  assert.equal(bewerte(u, s, sp, { s: { wert: ['Spanisch'] } }).prozent, 100);
  assert.equal(bewerte(u, s, sp, { s: { wert: ['Japanisch'] } }).prozent, 0);
});

test('Filter: Länder-Modi, Europa/Übersee, gesperrte Partner', () => {
  const alle = filtere(unis, staedte, FILTER);
  assert.ok(alle.every(u => u.status === 'aktiv'));
  assert.ok(!alle.some(u => u.land === 'Russland'));
  const nurDK = filtere(unis, staedte, { ...FILTER, laender: ['Dänemark'], laenderModus: 'nur' });
  assert.ok(nurDK.length >= 2 && nurDK.every(u => u.land === 'Dänemark'));
  const ohneUSA = filtere(unis, staedte, { ...FILTER, laender: ['USA'] });
  assert.ok(!ohneUSA.some(u => u.land === 'USA'));
  assert.ok(filtere(unis, staedte, { ...FILTER, programm: 'uebersee' }).every(u => u.region !== 'Europa'));
  assert.ok(filtere(unis, staedte, { ...FILTER, nurMitPlaetzen: true, semester: 'ws' }).every(u => plaetze(u, 'ws').anzahl > 0));
});

test('Interview-Rechner: benötigte Interviewnote = 2 × Mindestscore − Schnitt', () => {
  const u = { platzliste: { gpa_anforderung_partner: 2, empf_min_gesamtscore: 1.5, empf_min_gpa: 1.75 } };
  assert.equal(interviewBedarf(u, 2.3).stufe, 'ko');            // Partner verlangt ≤ 2,0
  assert.equal(interviewBedarf(u, 1.8).stufe, 'outstanding');   // 3 − 1,8 = 1,2
  assert.equal(interviewBedarf(u, 1.0).stufe, 'good');          // 3 − 1,0 = 2,0
  const leicht = { platzliste: { empf_min_gesamtscore: 2.5 } };
  assert.equal(interviewBedarf(leicht, 1.9).stufe, 'fair');     // 5 − 1,9 = 3,1
  assert.equal(interviewBedarf({ platzliste: { empf_min_gesamtscore: 1 } }, 1.5).stufe, 'unerreichbar'); // 0,5
  assert.equal(interviewBedarf({ platzliste: { plaetze_ws2728: 1 } }, 1.5).stufe, 'unbekannt');
  assert.equal(interviewBedarf(u, null), null);
  // Filter: wer sich „Good“ zutraut, sieht keine Unis, die „Outstanding“ brauchen
  const unisT = [{ ...u, id: 'a', status: 'aktiv' }, { ...leicht, id: 'b', status: 'aktiv' }];
  assert.deepEqual(filtere(unisT, {}, { ...FILTER, gpa: 1.8, interviewMax: 2 }).map(x => x.id), ['b']);
  assert.equal(filtere(unisT, {}, { ...FILTER, gpa: 1.8, interviewMax: 0 }).length, 2);
});

test('Teilen-Link überlebt Umlaute', () => {
  const z = { a: { sprachen: [['Französisch', 'Türkisch'], 1] }, s: 'ws' };
  assert.deepEqual(dekodiere(kodiere(z)), z);
});

test('Rangliste ist sortiert und liefert Prozentwerte', () => {
  const antworten = { nachtleben: { wert: 5 }, klima: { wert: 5 }, prestige: { wert: 4, wichtig: true } };
  const r = rangliste(unis, staedte, fragen, antworten, FILTER);
  assert.ok(r.length > 150);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].prozent >= r[i].prozent);
});

test('Download: CSV mit Kopfzeile, einer Zeile pro Uni und sauberem Quoting', () => {
  const r = rangliste(unis, staedte, fragen, { nachtleben: { wert: 5 } }, FILTER);
  const csv = alsCsv(r, 1.8, 'ws');
  const zeilen = csv.split('\r\n');
  assert.equal(zeilen.length, r.length + 1);
  assert.match(zeilen[0], /^"Rang";"Universität";/);
  assert.match(zeilen[0], /Interview nötig \(Schnitt 1,8\)/);
  assert.ok(zeilen[1].startsWith('"1";'));
  assert.equal(alsCsv([{ ...r[0], uni: { ...r[0].uni, name: 'A "B"' } }], null, 'ws').split('\r\n')[1].split(';')[1], '"A ""B"""');
});

test('Wrapped: PDF-Aufbau stimmt (Kopf, Seiten, xref-Offsets)', async () => {
  const { pdfAusJpegs } = await import('../wrapped.js');
  const jpeg = { breite: 4, hoehe: 4, daten: new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]) };
  const pdf = pdfAusJpegs([jpeg, jpeg]);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /\/Count 2/);
  const xref = text.slice(text.lastIndexOf('xref\n0 '));
  const offsets = [...xref.matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  assert.equal(offsets.length, 3 + 2 * 3);
  offsets.forEach((o, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, o), `Objekt ${i + 1} an falscher Stelle`));
  assert.equal(+text.match(/startxref\n(\d+)/)[1], text.lastIndexOf('xref\n0 '));
});

test('Wrapped: Reise-Typ aus den Antworten', async () => {
  const { reiseTyp } = await import('../wrapped.js');
  assert.equal(reiseTyp({ stadtgroesse: { wert: 5 }, nachtleben: { wert: 5, wichtig: true } }).name, 'Großstadt-Nachteule');
  assert.equal(reiseTyp({ prestige: { wert: 5 }, karriere: { wert: 4 } }).name, 'Karriere-Jetsetter:in');
  assert.equal(reiseTyp({}).name, 'Allrounder:in');
});
