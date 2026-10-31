// Ausführen: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bewerte, filtere, gpaStatus, rangliste, kodiere, dekodiere, plaetze } from '../matching.js';

const lade = f => JSON.parse(readFileSync(new URL(`../daten/${f}`, import.meta.url), 'utf8'));
const { unis } = lade('unis.json'), { staedte } = lade('staedte.json'), { fragen } = lade('fragen.json');
const FILTER = { laender: [], laenderModus: 'aus', programm: 'alle', nurEnglisch: false, nurMitPlaetzen: false, gpaAusblenden: false, semester: 'offen' };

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

test('Notenschnitt (vorläufig): Partner-Anforderung und WU-Formel', () => {
  const u = { platzliste: { gpa_anforderung_partner: 2, empf_min_gesamtscore: 1.5, empf_min_gpa: 1.75 } };
  assert.equal(gpaStatus(u, 2.3).stufe, 'ko');
  assert.equal(gpaStatus(u, 1.9).stufe, 'ambitioniert');   // 0,5*1,9+0,5 = 1,45 ≤ 1,5
  assert.equal(gpaStatus({ platzliste: { empf_min_gesamtscore: 1.25 } }, 1.9).stufe, 'unrealistisch');
  assert.equal(gpaStatus(u, 1.5).stufe, 'realistisch');
  assert.equal(gpaStatus(u, null), null);
  assert.equal(gpaStatus({ platzliste: { plaetze_ws2728: 1 } }, 1.5).stufe, 'unbekannt');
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
