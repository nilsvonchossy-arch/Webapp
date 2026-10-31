import { erstelleWrapped } from './wrapped.js';
import { ANTWORTEN, INTERVIEW, bewerte, wertFuer, plaetze, interviewBedarf, filtere, rangliste, staerken, alsCsv, kodiere, dekodiere } from './matching.js';

const SPEICHER = 'auslandsuni-finder-v1';
const app = document.getElementById('app');
let D; // { unis, staedte, fragen }
let S = laden() || neuerZustand();
let view = 'start';
let geteilt = null;         // Zustand aus einem geteilten Link (überschreibt eigene Antworten nicht)
let wichtigTmp = false, auswahlTmp = [];
const offen = new Set();
let vergleich = [];
let vglHinweis = '', gpaFehler = false, gpaRoh = '', wechselt = false;
let wrapped = null, wrappedLaeuft = false; // fertiges Wrapped { png, pdf, pngUrl, pdfUrl, schluessel }

function neuerZustand() {
  return { antworten: {}, semester: 'offen', gpa: null, idx: 0,
    filter: { laender: [], laenderModus: 'aus', programm: 'alle', nurEnglisch: false, nurMitPlaetzen: false, interviewMax: 0 } };
}
function laden() {
  try { const s = JSON.parse(localStorage.getItem(SPEICHER)); return s && s.antworten ? { ...neuerZustand(), ...s } : null; } catch { return null; }
}
function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(S)); } catch { /* privater Modus */ } }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const komma = x => String(Math.round(x * 10) / 10).replace('.', ',');
const tausend = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const kurz = s => String(s || '').split(' (')[0].split(', Großraum')[0];
const ICON = {
  zurueck: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  laden: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M8 11l4 4 4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  teilen: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  filter: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  chevron: '<svg class="icon chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  stern: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/></svg>',
  sternLeer: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
};

function zustand() { return geteilt || S; }
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('sichtbar');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('sichtbar'), 4000);
}
function go(v, ersetzen = false) {
  view = v;
  history[ersetzen ? 'replaceState' : 'pushState']({ view: v, idx: S.idx }, '', location.pathname + location.search);
  render(true);
}
window.addEventListener('popstate', e => {
  view = e.state?.view || 'start';
  if (e.state?.idx != null) S.idx = e.state.idx;
  if (view === 'frage') frageVorbereiten();
  render(true);
});

function render(neu = false) {
  speichern();
  // Fokus nach dem Neu-Zeichnen auf dasselbe Bedienelement zurücksetzen (Tastatur, VoiceOver)
  const a = document.activeElement, d = a?.dataset || {};
  const sel = d.a ? `[data-a="${d.a}"]${d.v != null ? `[data-v="${CSS.escape(d.v)}"]` : ''}` : d.i ? `[data-i="${d.i}"]` : null;
  app.innerHTML = { start: vStart, setup: vSetup, frage: vFrage, filter: vFilter, ergebnis: vErgebnis, vergleich: vVergleich }[view]();
  if (neu) {
    window.scrollTo(0, 0);
    app.querySelector('h1')?.focus({ preventScroll: true });
  } else if (sel) app.querySelector(sel)?.focus({ preventScroll: true });
}

/* ---------- Bildschirme ---------- */

function kopf(aktion, label = 'Zurück') {
  return `<header class="kopf"><button class="icon-btn" data-a="${aktion}">${ICON.zurueck}<span>${esc(label)}</span></button></header>`;
}
function gpaFeld(id) {
  return `<input id="${id}" class="feld" inputmode="decimal" autocomplete="off" placeholder="z. B. 1,8" value="${esc(gpaFehler ? gpaRoh : S.gpa ? komma(S.gpa) : '')}" data-i="gpa"
    ${gpaFehler ? `aria-invalid="true" aria-describedby="${id}-fehler"` : ''}>
    ${gpaFehler ? `<p class="fehler" id="${id}-fehler">Bitte einen Schnitt zwischen 1,0 und 5,0 eingeben, z. B. 1,8.</p>` : ''}`;
}

function vStart() {
  const aktiv = D.unis.filter(u => u.status === 'aktiv').length;
  const hatErgebnis = Object.keys(S.antworten).length > 0, n = D.fragen.length;
  return `<section class="start">
    <div class="ticket-deko" aria-hidden="true"><b>VIE</b> ✈ <b>???</b><span>· WU-Austausch</span></div>
    <h1 tabindex="-1">Auslandsuni-Finder</h1>
    <p class="leise abstand">Beantworte ${n} kurze Fragen wie beim Wahl-O-Mat. Danach siehst du, welche WU-Partneruniversitäten am besten zu dir passen – mit Begründung und Quellen.</p>
    <div class="fakten">
      <div class="fakt"><b>${aktiv}</b>Partnerunis</div>
      <div class="fakt"><b>${n}</b>Fragen</div>
      <div class="fakt"><b>3 Min.</b>Dauer</div>
    </div>
    <div class="stack">
      ${hatErgebnis ? `<button class="btn btn-primaer" data-a="zum-ergebnis">Zu meinem Ergebnis</button>
      <button class="btn btn-sekundaer" data-a="start">Antworten überarbeiten</button>` : '<button class="btn btn-primaer" data-a="start">Interview starten</button>'}
    </div>
    <p class="hinweis-box abstand">Inoffizielles Projekt von Studierenden, nicht von der WU. Datenbasis: WU-Partnerliste (Aug. 2026) und Platzliste WS 2027/28 (Okt. 2026). Viele Werte sind geschätzt und so markiert – vor der Bewerbung bitte in den offiziellen WU-Unterlagen prüfen. Deine Antworten bleiben auf deinem Gerät.</p>
  </section>`;
}

function segment(aktion, aktuell, optionen, label) {
  return `<div class="segment" role="group" aria-label="${esc(label)}">${optionen.map(([v, t]) =>
    `<button data-a="${aktion}" data-v="${v}" aria-pressed="${aktuell === v}">${t}</button>`).join('')}</div>`;
}
const SEMESTER = [['ws', 'WS 2027/28'], ['ss', 'SS 2028'], ['offen', 'Noch offen']];

function vSetup() {
  return `${kopf('zur-start', 'Start')}
  <h1 tabindex="-1">Zwei Dinge vorab</h1>
  <div class="abstand">
    <div class="gruppe">
      <h3>Für welches Semester planst du?</h3>
      <p class="leise">Bestimmt, welche Platzzahlen und welches Klima zählen. Fürs SS 2028 gibt es noch keine Platzliste – dann gilt das SoSe 2026 als Richtwert.</p>
      ${segment('semester', S.semester, SEMESTER, 'Semester')}
    </div>
    <div class="gruppe">
      <h3><label for="gpa">Dein Notenschnitt (optional)</label></h3>
      <p class="leise">WU-Skala, z. B. 1,8. Damit zeigen wir dir pro Uni, welches Interview-Ergebnis du bräuchtest – das Interview kommt ja erst nach der Bewerbung. Du kannst ihn auch später im Ranking eingeben. Er bleibt auf deinem Gerät und wird nie geteilt.</p>
      ${gpaFeld('gpa')}
    </div>
  </div>
  <div class="abstand"><button class="btn btn-primaer" data-a="setup-weiter">Weiter zu den Fragen</button></div>`;
}

function sprachenListe() {
  const set = new Set(D.unis.filter(u => u.status === 'aktiv').flatMap(u => u.sprachen || []));
  return [...set].filter(s => s !== 'Englisch').sort((a, b) => a.localeCompare(b, 'de'));
}

function vFrage() {
  const f = D.fragen[S.idx], n = D.fragen.length;
  const a = S.antworten[f.id];
  const pct = Math.round((S.idx / n) * 100);
  let antworten;
  if (f.typ === 'auswahl') {
    antworten = `<div class="antworten"><div class="chips" role="group" aria-label="Sprachen">${sprachenListe().map(s =>
      `<button class="chip" data-a="sprache" data-v="${esc(s)}" aria-pressed="${auswahlTmp.includes(s)}">${esc(s)}</button>`).join('')}</div>
      <button class="btn btn-primaer" data-a="auswahl-weiter" style="margin-top:16px">${auswahlTmp.length ? 'Weiter' : 'Keine davon – weiter'}</button></div>`;
  } else {
    antworten = `<div class="antworten" role="group" aria-label="Antwort">${ANTWORTEN.map(o =>
      `<button class="antwort" data-a="antwort" data-v="${o.wert}" aria-pressed="${a?.wert === o.wert}">${o.text}</button>`).join('')}</div>`;
  }
  return `<header class="kopf">
      <button class="icon-btn" data-a="frage-zurueck" aria-label="${S.idx ? 'Vorherige Frage' : 'Zurück zu den Vorab-Fragen'}">${ICON.zurueck}</button>
      <div class="fortschritt" role="progressbar" aria-label="Frage ${S.idx + 1} von ${n}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${S.idx}"><span style="width:${pct}%"></span></div>
      <span class="zaehler" aria-hidden="true">${S.idx + 1}/${n}</span>
    </header>
    <section class="frage">
      <p class="thema">${esc(f.thema)}</p>
      <h1 tabindex="-1">${esc(f.text)}</h1>
      ${f.hilfe ? `<p class="leise hilfe">${esc(f.hilfe)}</p>` : ''}
      ${antworten}
      <div class="frage-aktionen">
        <button class="btn-text wichtig" data-a="wichtig" aria-pressed="${wichtigTmp}">${wichtigTmp ? ICON.stern : ICON.sternLeer} Besonders wichtig</button>
        <button class="btn-text" data-a="ueberspringen">Überspringen</button>
      </div>
    </section>`;
}

function laenderNachRegion() {
  const m = {};
  for (const u of D.unis) if (u.status === 'aktiv') (m[u.region] ||= new Set()).add(u.land);
  const ordnung = ['Europa', 'Nordamerika', 'Asien', 'Australien/Neuseeland', 'Lateinamerika', 'Afrika'];
  return Object.entries(m).sort((a, b) => ordnung.indexOf(a[0]) - ordnung.indexOf(b[0]))
    .map(([r, l]) => [r, [...l].sort((a, b) => a.localeCompare(b, 'de'))]);
}

function vFilter() {
  const z = zustand(), f = z.filter;
  const anzahl = filtere(D.unis, D.staedte, { ...f, semester: z.semester, gpa: S.gpa }).length;
  const regionen = laenderNachRegion().map(([r, laender]) => {
    const alle = laender.every(l => f.laender.includes(l));
    return `<div class="region"><div class="region-kopf"><h3>${esc(r)}</h3>
      <button class="btn-text" data-a="region" data-v="${esc(r)}">${alle ? 'Keine' : 'Alle'}</button></div>
      <div class="chips">${laender.map(l => `<button class="chip" data-a="land" data-v="${esc(l)}" aria-pressed="${f.laender.includes(l)}">${esc(l)}</button>`).join('')}</div></div>`;
  }).join('');
  const schalter = (k, text, hilfe) => `<label class="schalter"><span>${text}${hilfe ? `<br><span class="klein">${hilfe}</span>` : ''}</span>
    <input type="checkbox" role="switch" data-i="${k}" ${f[k] ? 'checked' : ''}></label>`;
  return `${kopf('filter-zurueck', 'Ranking')}
  <h1 tabindex="-1">Filter &amp; K.-o.-Kriterien</h1>
  <p class="leise" style="margin-top:6px">Ausgeschlossene Unis tauchen im Ranking nicht auf.</p>
  <div class="abstand">
    <div class="gruppe"><h3>Semester</h3><p class="leise">Für Plätze und Klima.</p>${segment('semester', z.semester, SEMESTER, 'Semester')}</div>
    <div class="gruppe"><h3>Erasmus oder Übersee?</h3><p class="leise">Europa umfasst Erasmus+, Schweiz, Großbritannien und CEEPUS.</p>
      ${segment('programm', f.programm, [['alle', 'Beides'], ['europa', 'Europa'], ['uebersee', 'Übersee']], 'Programm')}</div>
    <div class="gruppe">
      ${schalter('nurEnglisch', 'Nur Unis mit genug englischen Kursen', 'Englisches Kursangebot mind. 3 von 5 (meist geschätzt)')}
      ${schalter('nurMitPlaetzen', 'Nur Unis mit Plätzen im gewählten Semester')}
    </div>
    <div class="gruppe"><h3><label for="gpa2">Notenschnitt</label></h3>
      <p class="leise">Für den Interview-Rechner. Bleibt auf deinem Gerät.</p>
      ${gpaFeld('gpa2')}
      <h3 style="margin-top:16px">Welches Interview traust du dir zu?</h3>
      <p class="leise">${S.gpa ? 'Blendet Unis aus, für die du ein besseres Interview bräuchtest, und Unis, deren GPA-Anforderung du nicht erfüllst.' : 'Gib zuerst deinen Notenschnitt ein.'}</p>
      ${segment('interviewMax', String(f.interviewMax || 0), [['0', 'Alle'], ...INTERVIEW.map(i => [String(i.wert), i.name])], 'Interview-Erwartung')}
    </div>
    <div class="gruppe"><h3>Länder</h3>
      <p class="leise">${f.laenderModus === 'aus' ? 'Markierte Länder werden ausgeschlossen.' : 'Nur markierte Länder werden angezeigt.'}</p>
      ${segment('laenderModus', f.laenderModus, [['aus', 'Ausschließen'], ['nur', 'Nur diese']], 'Ländermodus')}
      <div class="abstand">${regionen}</div>
      ${f.laender.length ? '<button class="btn-text" data-a="laender-leeren" style="margin-top:12px">Auswahl zurücksetzen</button>' : ''}
    </div>
  </div>
  <div class="vergleich-leiste"><span>${anzahl} ${anzahl === 1 ? 'Uni' : 'Unis'}</span><button class="btn" data-a="filter-fertig">Ranking anzeigen</button></div>`;
}

function punkte(w) {
  const r = Math.round(w);
  return `<span class="punkte" aria-label="${komma(w)} von 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= r ? 'an' : ''}"></i>`).join('')}</span>`;
}
function antwortText(f, a) {
  if (!a || a.wert == null) return 'übersprungen';
  const t = f.typ === 'auswahl' ? (a.wert.length ? a.wert.join(', ') : 'keine') : ANTWORTEN.find(o => o.wert === a.wert).text;
  return t + (a.wichtig ? ' ★' : '');
}
function quelle(b) {
  if (!b?.quelle) return '';
  return `<span class="quelle">Quelle: ${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.quelle)}</a>` : esc(b.quelle)}</span>`;
}

function gruende(details, stadt) {
  const satz = d => {
    const b = d.bewertung;
    const was = d.frage.typ === 'auswahl' ? `Landessprache ${b.info}` : (b.info || `${komma(b.wert)} von 5`);
    return `<b>${esc(d.frage.thema)}:</b> ${esc(was)}${b.geschaetzt ? '<span class="pill">geschätzt</span>' : ''}`;
  };
  const { gut, schlecht } = staerken(details);
  return `<h4>Warum sie passt</h4>${gut.length ? `<ul class="passt">${gut.map(d => `<li><span class="zeichen plus">+</span><span>${satz(d)}</span></li>`).join('')}</ul>` : '<p class="leise">Keine klare Stärke für deine Antworten.</p>'}
    <h4>Was weniger passt</h4>${schlecht.length ? `<ul class="passt">${schlecht.map(d => `<li><span class="zeichen minus">−</span><span>${satz(d)}</span></li>`).join('')}</ul>` : '<p class="leise">Keine deutliche Schwäche.</p>'}`;
}

function platzTabelle(u) {
  const p = u.platzliste;
  if (!p) return '<p class="leise">Keine Austauschplätze in der Platzliste WS 2027/28.</p>';
  const f = x => (x == null ? '–' : String(Math.round(x * 100) / 100).replace('.', ','));
  const nachfrage = [[p.bewerbungen_ws25, p.plaetze_ws25], [p.bewerbungen_ss26, p.plaetze_ss26]].filter(([b, n]) => n);
  const quote = nachfrage.length ? komma(nachfrage.reduce((s, [b, n]) => s + b / n, 0) / nachfrage.length) : '–';
  return `<table class="tabelle"><tbody>
    <tr><td>Plätze WS 2027/28</td><td>${p.plaetze_ws2728}</td></tr>
    <tr><td>SoSe 2026: Plätze / Bewerbungen</td><td>${p.plaetze_ss26} / ${p.bewerbungen_ss26}</td></tr>
    <tr><td>WS 2025: Plätze / Bewerbungen</td><td>${p.plaetze_ws25} / ${p.bewerbungen_ws25}</td></tr>
    <tr><td>Ø Bewerbungen pro Platz</td><td>${quote}</td></tr>
    <tr><td>GPA-Anforderung der Partneruni</td><td>${p.gpa_anforderung_partner ? f(p.gpa_anforderung_partner) : 'keine'}</td></tr>
    <tr><td>Empfohlener Mindest-GPA (WU)</td><td>${f(p.empf_min_gpa)}</td></tr>
    <tr><td>Empfohlener Mindest-Gesamtscore (WU)</td><td>${f(p.empf_min_gesamtscore)}</td></tr>
  </tbody></table><p class="klein" style="margin-top:6px">Quelle: <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.quelle)}</a></p>`;
}

function kategorien(u, stadt, details) {
  const z = zustand();
  return D.fragen.map(f => {
    const d = details.find(x => x.frage.id === f.id);
    const b = f.typ === 'auswahl' ? { wert: null, info: (u.sprachen || []).join(', '), quelle: 'Amtssprache(n) des Landes' } : wertFuer(u, stadt, f.kategorie, z.semester);
    if (!b) return '';
    return `<div class="kat"><span class="name">${esc(f.thema)}${b.geschaetzt ? '<span class="pill">geschätzt</span>' : ''}</span>
      <span>${b.wert != null ? punkte(b.wert) : ''}</span>
      ${b.info ? `<span class="info">${esc(b.info)}</span>` : ''}
      <span class="info">Deine Antwort: ${esc(antwortText(f, z.antworten[f.id]))}${d && d.gewicht > 0 ? ` · Übereinstimmung ${Math.round(d.treffer * 100)}\u00a0%` : ''}</span>
      ${quelle(b)}</div>`;
  }).join('');
}

function karte(e, rang) {
  const { uni: u, stadt } = e;
  const z = zustand();
  const p = plaetze(u, z.semester);
  const g = interviewBedarf(u, S.gpa);
  const gk = g ? BEDARF_KLASSE[g.stufe] : '';
  const istOffen = offen.has(u.id), imVgl = vergleich.includes(u.id);
  return `<li class="pass"><div class="pass-oben">
    <div class="pass-haupt">
      <div class="route" aria-hidden="true"><b>VIE</b><span>✈</span><b>${esc(stadt.iata)}</b><span>· ${tausend(stadt.entfernung_km)} km</span><span class="rang">#${rang}</span></div>
      <h3><span class="sr">Platz ${rang}: </span>${esc(u.name)}</h3>
      <p class="meta">${esc(stadt.name)} · ${esc(u.land)}<span class="sr">, ${tausend(stadt.entfernung_km)} Kilometer von Wien</span></p>
      <div class="badges">
        <span class="badge">${esc(u.programm)}</span>
        <span class="badge ${p.anzahl ? '' : 'warn'}">${esc(p.text)}</span>
        ${g ? `<span class="badge ${gk}">${esc(g.text)}</span>` : ''}
      </div>
    </div>
    <div class="pass-stub"><div class="match" aria-hidden="true">${e.prozent ?? '–'}<small>${e.prozent != null ? '%' : ''}</small></div><div class="match-label"><span class="sr">${e.prozent != null ? e.prozent + ' Prozent ' : 'kein '}</span>Match</div></div>
  </div>
  <div class="pass-aktionen">
    <button data-a="details" data-v="${esc(u.id)}" aria-expanded="${istOffen}">Begründung ${ICON.chevron}</button>
    <button data-a="vgl" data-v="${esc(u.id)}" aria-pressed="${imVgl}">${imVgl ? '✓ Im Vergleich' : 'Vergleichen'}</button>
  </div>
  ${istOffen ? `<div class="details">
    ${gruende(e.details, stadt)}
    ${u.campus_hinweis ? `<p class="klein" style="margin-top:12px">Campus: ${esc(u.campus_hinweis)}</p>` : ''}
    <h4>Alle Kategorien</h4>${kategorien(u, stadt, e.details)}
    <h4>Plätze &amp; Interview</h4>${g ? `<p class="notiz"><span class="badge ${gk}">${esc(g.text)}</span> ${esc(g.erklaerung)}</p>
      <p class="klein" style="margin-bottom:8px">Annahme: Outstanding = 1, Good = 2, Fair = 3. Die WU hebt alle Schnitte vor der Vergabe etwas an (Upscaling, Beispiel der WU: 1,90 → 1,55) – deine Chancen sind also eher etwas besser als hier gerechnet.</p>`
      : (geteilt || S.gpa ? '' : '<p class="leise" style="margin-bottom:8px">Gib oben im Ranking deinen Notenschnitt ein, dann steht hier, welches Interview du bräuchtest.</p>')}${platzTabelle(u)}
    ${u.programm_hinweis ? `<p class="klein" style="margin-top:8px">${esc(u.programm_hinweis)}</p>` : ''}
    ${u.hinweise ? `<h4>Hinweise aus der Recherche</h4><ul class="passt">${u.hinweise.map(h => `<li><span class="zeichen">·</span><span>${esc(h)}</span></li>`).join('')}</ul>` : ''}
    <p class="klein" style="margin-top:12px"><a href="https://exchangereports.wu.ac.at/en/pub/reports" target="_blank" rel="noopener">Erfahrungsberichte auf exchangereports.wu.ac.at</a></p>
  </div>` : ''}
  </li>`;
}

function vErgebnis() {
  const z = zustand();
  const fl = { ...z.filter, semester: z.semester, gpa: S.gpa };
  const liste = rangliste(D.unis, D.staedte, D.fragen, z.antworten, fl);
  const beantwortet = Object.values(z.antworten).filter(a => a && a.wert != null && (!Array.isArray(a.wert) || a.wert.length)).length;
  const sichtbar = liste.slice(0, ergebnisLimit);
  return `${geteilt ? `<div class="banner"><b>Geteiltes Ranking</b><p class="leise">Du siehst das Ergebnis von jemand anderem. Deine eigenen Antworten bleiben unverändert.</p>
      <button class="btn btn-primaer" data-a="geteilt-eigenes">Eigenes Interview starten</button>
      <button class="btn btn-text" data-a="geteilt-zu">Zu meinem Ergebnis</button></div>` : ''}
    ${kopf('zur-start', 'Start')}
    <div class="ergebnis-kopf"><div><h1 tabindex="-1">${geteilt ? 'Geteiltes Ranking' : 'Dein Ranking'}</h1><p class="leise">${liste.length} Unis · ${beantwortet} von ${D.fragen.length} Fragen beantwortet</p></div></div>
    <div class="leiste">
      <button class="btn btn-sekundaer" data-a="teilen">${ICON.teilen}Teilen</button>
      ${liste.length ? `<button class="btn btn-sekundaer" data-a="wrapped" ${wrappedLaeuft ? 'disabled' : ''}>${ICON.stern}${wrappedLaeuft ? 'Wird erstellt …' : 'Wrapped erstellen'}</button>` : ''}
      <button class="btn btn-sekundaer" data-a="zum-filter">${ICON.filter}Filter${filterAnzahl(z.filter) ? ` (${filterAnzahl(z.filter)})` : ''}</button>
      ${geteilt ? '' : '<button class="btn btn-sekundaer" data-a="antworten-aendern">Antworten ändern</button>'}
    </div>
    ${wrappedKarte(z)}
    ${interviewBox(fl)}
    ${beantwortet ? '' : `<div class="hinweis-box">Noch keine Frage beantwortet – das Ranking ist deshalb alphabetisch.${geteilt ? '' : '<button class="btn btn-primaer" data-a="antworten-aendern">Interview starten</button>'}</div>`}
    ${liste.length ? `<ol class="liste">${sichtbar.map((e, i) => karte(e, i + 1)).join('')}</ol>` : '<div class="hinweis-box">Keine Uni erfüllt alle Filter.<button class="btn btn-sekundaer" data-a="zum-filter">Filter anpassen</button></div>'}
    ${liste.length ? `<p class="abstand"><button class="btn-text links" data-a="herunterladen">${ICON.laden}Komplettes Ranking als Tabelle (CSV)</button></p>` : ''}
    ${liste.length > sichtbar.length ? `<button class="btn btn-sekundaer abstand" data-a="mehr">Weitere ${Math.min(30, liste.length - sichtbar.length)} anzeigen</button>` : ''}
    ${vergleich.length ? `<div class="vergleich-leiste"><span>${vergleich.length} von 3 ausgewählt${vglHinweis ? `<span class="klein" role="status">${vglHinweis}</span>` : ''}</span><button class="btn" data-a="vergleichen" ${vergleich.length < 2 ? 'disabled' : ''}>${vergleich.length < 2 ? 'Mind. 2 wählen' : 'Vergleichen'}</button></div>` : ''}`;
}
let ergebnisLimit = 30;
function filterAnzahl(f) {
  return (f.laender.length ? 1 : 0) + (f.programm !== 'alle') + f.nurEnglisch + f.nurMitPlaetzen + (!!f.interviewMax && !!S.gpa);
}
const wrappedSchluessel = z => JSON.stringify([z.antworten, z.filter, z.semester, S.gpa]);
function wrappedKarte(z) {
  if (!wrapped || wrapped.schluessel !== wrappedSchluessel(z)) return '';
  const dateien = wrappedDateien();
  const teilbar = !!navigator.canShare?.({ files: dateien });
  return `<section class="gruppe wrapped" aria-labelledby="wrapped-titel" style="margin-bottom:16px">
    <div class="wrapped-kopf"><h3 id="wrapped-titel" tabindex="-1">Dein Wrapped ist fertig</h3>
      <button class="icon-btn" data-a="wrapped-zu" aria-label="Wrapped schließen">✕</button></div>
    <p class="leise">Seite 1: deine Top 7 als Story. Seite 2: der komplette Rest.</p>
    <img class="wrapped-bild" src="${wrapped.pngUrl}" alt="Vorschau der Story: deine Top 7 mit Foto der Stadt deiner Nummer 1">
    <div class="stack">
      ${teilbar ? `<button class="btn btn-primaer" data-a="wrapped-teilen">${ICON.teilen}Teilen</button>` : ''}
      <a class="btn ${teilbar ? 'btn-sekundaer' : 'btn-primaer'}" href="${wrapped.pdfUrl}" download="auslandsuni-wrapped.pdf">${ICON.laden}PDF herunterladen (2 Seiten)</a>
      <a class="btn btn-sekundaer" href="${wrapped.pngUrl}" download="auslandsuni-top7.png">${ICON.laden}Story-Bild speichern</a>
    </div></section>`;
}
const wrappedDateien = () => [new File([wrapped.png], 'auslandsuni-top7.png', { type: 'image/png' }),
  new File([wrapped.pdf], 'auslandsuni-wrapped.pdf', { type: 'application/pdf' })];
const BEDARF_KLASSE = { ko: 'bad', unerreichbar: 'bad', outstanding: 'warn', good: 'ok', fair: 'ok', unbekannt: '' };

// Interview-Rechner oben im Ranking: Eingabe des Schnitts oder Übersicht, wie viele Unis welches Interview brauchen
function interviewBox(fl) {
  if (!S.gpa) return `<div class="gruppe" style="margin-bottom:16px"><h3><label for="gpa3">Interview-Rechner</label></h3>
    <p class="leise">Das Interview kommt erst nach der Bewerbung. Gib deinen Notenschnitt ein, dann steht bei jeder Uni, welches Interview-Ergebnis du für sie bräuchtest – so kannst du deine 7 Wünsche gezielt mischen.</p>
    ${gpaFeld('gpa3')}</div>`;
  const basis = filtere(D.unis, D.staedte, { ...fl, interviewMax: 0 });
  const n = {};
  for (const u of basis) { const b = interviewBedarf(u, S.gpa); if (b) n[b.stufe] = (n[b.stufe] || 0) + 1; }
  const zeile = (k, text) => n[k] ? `<li class="badge ${BEDARF_KLASSE[k]}">${n[k]} ${text}</li>` : '';
  return `<div class="gruppe" style="margin-bottom:16px"><h3>Interview-Rechner · Schnitt ${komma(S.gpa)}</h3>
    <p class="leise">Unis in deinem Ranking nach nötigem Interview-Ergebnis (laut WU-Empfehlung):</p>
    <ul class="verteilung">
      ${zeile('fair', 'Fair reicht')}${zeile('good', 'Good reicht')}${zeile('outstanding', 'Outstanding nötig')}
      ${zeile('unerreichbar', 'kaum erreichbar')}${zeile('ko', 'GPA-Anforderung verfehlt')}${zeile('unbekannt', 'ohne Daten')}
    </ul>
    <p class="klein" style="margin-top:10px">Tipp: Die WU vergibt die Plätze nach Gesamtscore der Reihe nach. Nimm unter deine 7 Wünsche auch Unis, für die „Good“ oder „Fair“ reicht.</p>
    <button class="btn-text links" data-a="zum-filter">Schnitt ändern oder nach Interview filtern</button></div>`;
}

function vVergleich() {
  const z = zustand();
  const eintraege = vergleich.map(id => D.unis.find(u => u.id === id)).filter(Boolean)
    .map(u => ({ uni: u, stadt: D.staedte[u.stadt], ...bewerte(u, D.staedte[u.stadt], D.fragen, z.antworten, z.semester) }));
  const spalten = `grid-template-columns: repeat(${eintraege.length}, minmax(0, 1fr))`;
  const reihe = (titel, zellen) => `<div class="vgl-reihe"><h3>${titel}</h3><div class="vgl-spalten" style="${spalten}">${zellen.join('')}</div></div>`;
  const kopfzeile = reihe('Uni', eintraege.map(e => `<div class="vgl-zelle"><span class="uni-name">${esc(e.uni.name)}</span><br><span class="klein">${esc(e.stadt.name)}</span></div>`));
  const best = vals => Math.max(...vals.filter(v => v != null));
  const match = eintraege.map(e => e.prozent);
  const rows = [
    reihe('Match', eintraege.map(e => `<div class="vgl-zelle ${e.prozent === best(match) ? 'beste' : ''}"><span class="match">${e.prozent ?? '–'}<small>${e.prozent != null ? '%' : ''}</small></span>${e.prozent === best(match) ? ' ✓' : ''}</div>`)),
    reihe('Programm &amp; Plätze', eintraege.map(e => `<div class="vgl-zelle">${esc(e.uni.programm)}<br><span class="klein">${esc(plaetze(e.uni, z.semester).text)}</span></div>`)),
    ...D.fragen.map(f => {
      const tr = eintraege.map(e => e.details.find(d => d.frage.id === f.id)?.treffer ?? null);
      return reihe(`${esc(f.thema)} <span class="klein">· ${esc(antwortText(f, z.antworten[f.id]))}</span>`, eintraege.map((e, i) => {
        const b = f.typ === 'auswahl' ? { info: (e.uni.sprachen || []).join(', ') } : wertFuer(e.uni, e.stadt, f.kategorie, z.semester);
        const top = tr[i] != null && tr.filter(x => x != null).length > 1 && tr[i] === best(tr);
        return `<div class="vgl-zelle ${top ? 'beste' : ''}">${b?.wert != null ? punkte(b.wert) + (top ? ' ✓' : '') + '<br>' : ''}<span class="klein">${esc(kurz(b?.info))}${b?.geschaetzt ? ' (geschätzt)' : ''}</span></div>`;
      }));
    }),
  ];
  return `${kopf('zum-ergebnis', 'Ranking')}<h1 tabindex="-1">Vergleich</h1><p class="leise" style="margin:6px 0 16px">✓ = beste Übereinstimmung mit deinen Antworten.</p>
    <div class="vgl">${kopfzeile}${rows.join('')}</div>`;
}

/* ---------- Aktionen ---------- */

function frageVorbereiten() {
  const f = D.fragen[S.idx], a = S.antworten[f.id];
  wichtigTmp = !!a?.wichtig;
  auswahlTmp = f.typ === 'auswahl' && Array.isArray(a?.wert) ? [...a.wert] : [];
}
function naechsteFrage() {
  if (S.idx < D.fragen.length - 1) { S.idx++; frageVorbereiten(); go('frage'); }
  else go('ergebnis');
}

const AKTIONEN = {
  'start': () => { S.idx = 0; go('setup'); },
  'zum-ergebnis': () => go('ergebnis'),
  'zur-start': () => go('start'),
  'zum-filter': () => go('filter'),
  'semester': v => { if (geteilt) geteilt.semester = v; else S.semester = v; render(); },
  'setup-weiter': () => { S.idx = 0; frageVorbereiten(); go('frage'); },
  'antwort': (v, el) => {
    if (wechselt) return;
    wechselt = true;
    S.antworten[D.fragen[S.idx].id] = { wert: +v, wichtig: wichtigTmp };
    app.querySelectorAll('.antwort').forEach(b => b.setAttribute('aria-pressed', b === el));
    setTimeout(() => { wechselt = false; naechsteFrage(); }, 180); // kurz die Auswahl zeigen, dann weiter
  },
  'wichtig': () => {
    wichtigTmp = !wichtigTmp;
    const a = S.antworten[D.fragen[S.idx].id];
    if (a) a.wichtig = wichtigTmp;
    render();
  },
  'ueberspringen': () => { S.antworten[D.fragen[S.idx].id] = { wert: null }; naechsteFrage(); },
  'frage-zurueck': () => { if (S.idx > 0) { S.idx--; frageVorbereiten(); go('frage'); } else go('setup'); },
  'sprache': v => { auswahlTmp = auswahlTmp.includes(v) ? auswahlTmp.filter(x => x !== v) : [...auswahlTmp, v]; render(); },
  'auswahl-weiter': () => { S.antworten[D.fragen[S.idx].id] = { wert: auswahlTmp, wichtig: wichtigTmp }; naechsteFrage(); },
  'programm': v => { zustand().filter.programm = v; render(); },
  'interviewMax': v => { zustand().filter.interviewMax = +v; render(); },
  'laenderModus': v => { zustand().filter.laenderModus = v; render(); },
  'land': v => { const f = zustand().filter; f.laender = f.laender.includes(v) ? f.laender.filter(x => x !== v) : [...f.laender, v]; render(); },
  'region': v => {
    const f = zustand().filter, laender = laenderNachRegion().find(([r]) => r === v)[1];
    const alle = laender.every(l => f.laender.includes(l));
    f.laender = alle ? f.laender.filter(l => !laender.includes(l)) : [...new Set([...f.laender, ...laender])];
    render();
  },
  'laender-leeren': () => { zustand().filter.laender = []; render(); },
  'filter-fertig': () => go('ergebnis'),
  'filter-zurueck': () => history.length > 1 ? history.back() : go('ergebnis'),
  'zurueck': () => history.back(),
  'details': v => { offen.has(v) ? offen.delete(v) : offen.add(v); render(); },
  'vgl': v => {
    if (vergleich.includes(v)) vergleich = vergleich.filter(x => x !== v);
    else if (vergleich.length >= 3) { vglHinweis = 'Höchstens 3 – entferne zuerst eine.'; return render(); }
    else vergleich = [...vergleich, v];
    vglHinweis = '';
    render();
  },
  'vergleichen': () => go('vergleich'),
  'mehr': () => { ergebnisLimit += 30; render(); },
  'antworten-aendern': () => { S.idx = 0; frageVorbereiten(); go('frage'); },
  'teilen': teilen,
  'wrapped': async () => {
    const z = zustand();
    const liste = rangliste(D.unis, D.staedte, D.fragen, z.antworten, { ...z.filter, semester: z.semester, gpa: S.gpa });
    if (!liste.length || wrappedLaeuft) return;
    wrappedLaeuft = true; render();
    try {
      const { png, pdf } = await erstelleWrapped(liste, z.antworten, z.semester);
      if (wrapped) { URL.revokeObjectURL(wrapped.pngUrl); URL.revokeObjectURL(wrapped.pdfUrl); }
      wrapped = { png, pdf, pngUrl: URL.createObjectURL(png), pdfUrl: URL.createObjectURL(pdf), schluessel: wrappedSchluessel(z) };
    } catch (e) {
      console.error(e);
      toast('Das Wrapped konnte nicht erstellt werden. Bitte noch einmal versuchen.');
    }
    wrappedLaeuft = false; render();
    const k = document.getElementById('wrapped-titel');
    if (k) { k.scrollIntoView({ block: 'start', behavior: 'smooth' }); k.focus({ preventScroll: true }); }
  },
  'wrapped-zu': () => { wrapped = null; render(); },
  'wrapped-teilen': async () => {
    try {
      await navigator.share({ files: wrappedDateien(), title: 'Meine Top 7 fürs Auslandssemester',
        text: `Meine Top 7 fürs Auslandssemester – finde deine: ${location.origin}${location.pathname}` });
    } catch (e) { if (e?.name !== 'AbortError') toast('Teilen hat nicht geklappt – lade das PDF herunter und schick es direkt.'); }
  },
  'herunterladen': () => {
    const z = zustand();
    const liste = rangliste(D.unis, D.staedte, D.fragen, z.antworten, { ...z.filter, semester: z.semester, gpa: S.gpa });
    const datei = new Blob(['\uFEFF' + alsCsv(liste, S.gpa, z.semester)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(datei);
    a.download = `auslandsuni-ranking-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`Ranking mit ${liste.length} Unis gespeichert – öffnet sich in Excel, Numbers oder Google Sheets.`);
  },
  'geteilt-eigenes': () => { geteilt = null; S.idx = 0; go('setup'); },
  'geteilt-zu': () => { geteilt = null; go('ergebnis', true); },
};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]');
  if (!t || t.disabled) return;
  AKTIONEN[t.dataset.a]?.(t.dataset.v, t);
});
document.addEventListener('change', e => {
  const k = e.target.dataset?.i;
  if (!k) return;
  if (k === 'gpa') {
    const n = parseFloat(e.target.value.replace(',', '.'));
    S.gpa = n >= 1 && n <= 5 ? n : null;
    gpaRoh = e.target.value;
    gpaFehler = !!gpaRoh.trim() && !S.gpa;
  } else {
    zustand().filter[k] = e.target.checked;
  }
  render();
});

async function teilen() {
  const z = zustand();
  const a = {};
  for (const [id, x] of Object.entries(z.antworten)) a[id] = [x.wert, x.wichtig ? 1 : 0];
  const { interviewMax, ...filter } = z.filter; // Notenschnitt und Interview-Filter werden nicht geteilt
  const url = `${location.origin}${location.pathname}#r=${kodiere({ v: 1, a, s: z.semester, f: filter })}`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Mein Auslandsuni-Ranking', url }); return; }
    await navigator.clipboard.writeText(url);
    toast('Link kopiert – schick ihn deinen Mitstudierenden.');
  } catch (err) {
    if (err?.name === 'AbortError') return;
    window.prompt('Link zum Kopieren:', url);
  }
}

function geteiltLesen() {
  const m = location.hash.match(/^#r=([\w-]+)/);
  if (!m) return null;
  try {
    const d = dekodiere(m[1]);
    const antworten = {};
    for (const [id, [wert, w]] of Object.entries(d.a || {})) antworten[id] = { wert, wichtig: !!w };
    return { antworten, semester: d.s || 'offen', filter: { ...neuerZustand().filter, ...d.f, interviewMax: 0 } };
  } catch { return null; }
}

async function init() {
  try {
    const [u, s, f] = await Promise.all(['daten/unis.json', 'daten/staedte.json', 'daten/fragen.json'].map(p => fetch(p).then(r => {
      if (!r.ok) throw new Error(p); return r.json();
    })));
    D = { unis: u.unis, staedte: s.staedte, fragen: f.fragen };
  } catch (e) {
    app.innerHTML = `<p class="hinweis-box" style="margin:auto 0">Die Daten konnten nicht geladen werden (${esc(e.message)}). Bitte Seite neu laden.</p>`;
    return;
  }
  if (S.idx >= D.fragen.length) S.idx = 0;
  geteilt = geteiltLesen();
  if (geteilt) { history.replaceState(null, '', location.pathname + location.search); go('ergebnis', true); }
  else go('start', true);
}
init();
