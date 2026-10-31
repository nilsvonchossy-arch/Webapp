// „Wrapped“-Export: Story-Seiten (9:16) als Bild und als zweiseitiges PDF.
// Reine Funktionen (reiseTyp, pdfAusJpegs) laufen auch in Node; das Zeichnen braucht einen Browser.

const B = 1080, H = 1920;
const FARBE = { tief: '#08164A', mitte: '#1B3FD1', unten: '#4A2BC9', gelb: '#FFD84D', weiss: '#FFFFFF' };
const SCHRIFT = '-apple-system, "SF Pro Display", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

const TYPEN = [
  { name: 'Großstadt-Nachteule', text: 'Lichter, Clubs, Menschenmengen – du willst mittendrin sein.', fragen: ['stadtgroesse', 'nachtleben'] },
  { name: 'Sonnenanbeter:in', text: 'Hauptsache warm: Dein Semester findet draußen statt.', fragen: ['klima', 'natur'] },
  { name: 'Outdoor-Entdecker:in', text: 'Berge, Meer, Trails – der Hörsaal ist nur der Ausgangspunkt.', fragen: ['natur', 'reisen'] },
  { name: 'Karriere-Jetsetter:in', text: 'Top-Uni und starke Unternehmen – der Lebenslauf reist mit.', fragen: ['prestige', 'karriere'] },
  { name: 'Kultur-Abenteurer:in', text: 'Möglichst weit weg und möglichst anders – genau dein Ding.', fragen: ['kultur', 'entfernung'] },
  { name: 'Budget-Profi', text: 'Viel erleben, wenig ausgeben – und die Förderung mitnehmen.', fragen: ['kosten', 'foerderung'] },
  { name: 'Campus-Mensch', text: 'Uni-Sport, Clubs, Leute aus aller Welt – das volle Studi-Leben.', fragen: ['campus', 'community'] },
];

// Reise-Typ aus den Antworten: höchster Schnitt der zugehörigen Fragen (übersprungen = neutral, „wichtig“ +1)
export function reiseTyp(antworten) {
  const wert = id => { const a = antworten[id]; return (typeof a?.wert === 'number' ? a.wert : 3) + (a?.wichtig ? 1 : 0); };
  let best = null, max = 0;
  for (const t of TYPEN) {
    const s = t.fragen.reduce((n, id) => n + wert(id), 0) / t.fragen.length;
    if (s > max) { max = s; best = t; }
  }
  return max >= 3.75 ? best : { name: 'Allrounder:in', text: 'Von allem etwas – du bist offen für (fast) alles.' };
}

// Minimales PDF: jede Seite ist ein JPEG in Story-Format (540 × 960 pt)
export function pdfAusJpegs(jpegs, titel = 'Auslandsuni-Finder') {
  const enc = new TextEncoder();
  const teile = [], offsets = [];
  let laenge = 0;
  const schreib = x => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); laenge += b.length; };
  const obj = (n, inhalt) => { offsets[n] = laenge; schreib(`${n} 0 obj\n`); inhalt(); schreib('\nendobj\n'); };
  const n = jpegs.length, kids = jpegs.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
  schreib('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, () => schreib('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => schreib(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  obj(3, () => schreib(`<< /Title (${titel.replace(/[()\\]/g, '')}) /Producer (Auslandsuni-Finder) >>`));
  jpegs.forEach((j, i) => {
    const seite = 4 + i * 3, inhalt = seite + 1, bild = seite + 2;
    const strom = 'q 540 0 0 960 0 0 cm /Im0 Do Q';
    obj(seite, () => schreib(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 540 960] /Resources << /XObject << /Im0 ${bild} 0 R >> >> /Contents ${inhalt} 0 R >>`));
    obj(inhalt, () => schreib(`<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`));
    obj(bild, () => {
      schreib(`<< /Type /XObject /Subtype /Image /Width ${j.breite} /Height ${j.hoehe} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.daten.length} >>\nstream\n`);
      schreib(j.daten);
      schreib('\nendstream');
    });
  });
  const anzahl = 4 + n * 3, xref = laenge;
  schreib(`xref\n0 ${anzahl}\n0000000000 65535 f \n`);
  for (let i = 1; i < anzahl; i++) schreib(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  schreib(`trailer\n<< /Size ${anzahl} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const pdf = new Uint8Array(laenge);
  let pos = 0;
  for (const t of teile) { pdf.set(t, pos); pos += t.length; }
  return pdf;
}

/* ---------- Zeichnen (nur im Browser) ---------- */

const tausend = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function schrift(ctx, groesse, gewicht = 400, familie = SCHRIFT) { ctx.font = `${gewicht} ${groesse}px ${familie}`; }
function kuerze(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
  return text.trimEnd() + '…';
}
function umbrechen(ctx, text, max, zeilen) {
  const woerter = text.split(' '), out = [];
  let z = '';
  for (const w of woerter) {
    const t = z ? z + ' ' + w : w;
    if (ctx.measureText(t).width > max && z) { out.push(z); z = w; } else z = t;
  }
  out.push(z);
  if (out.length > zeilen) { out.length = zeilen; out[zeilen - 1] = kuerze(ctx, out[zeilen - 1] + ' …', max); }
  return out;
}
function rund(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function hintergrund(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, FARBE.tief); g.addColorStop(0.55, FARBE.mitte); g.addColorStop(1, FARBE.unten);
  ctx.fillStyle = g; ctx.fillRect(0, 0, B, H);
  // weiche Lichtflecken
  for (const [x, y, r, a] of [[900, 260, 420, 0.18], [120, 1500, 520, 0.14]]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(255,216,77,${a})`); rg.addColorStop(1, 'rgba(255,216,77,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, B, H);
  }
}

function ladeBild(url, ms = 7000) {
  return new Promise(res => {
    if (!url) return res(null);
    const img = new Image();
    const t = setTimeout(() => res(null), ms);
    img.crossOrigin = 'anonymous';
    img.onload = () => { clearTimeout(t); res(img); };
    img.onerror = () => { clearTimeout(t); res(null); };
    img.src = url;
  });
}
// Autor und Lizenz holt der Browser direkt bei Wikimedia Commons (CORS mit origin=*)
async function bildnachweis(bild) {
  if (!bild) return '';
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&titles=${encodeURIComponent('File:' + bild.datei)}`, { signal: ctl.signal });
    const p = Object.values((await r.json()).query.pages)[0];
    const m = p.imageinfo[0].extmetadata;
    const autor = (m.Artist?.value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);
    return `Foto: ${autor || 'Wikimedia Commons'} · ${m.LicenseShortName?.value || 'Wikimedia Commons'}`;
  } catch { return `Foto: Wikimedia Commons · ${bild.datei}`; }
}

function heldenbild(ctx, img, stadt, x, y, w, h) {
  ctx.save(); rund(ctx, x, y, w, h, 48); ctx.clip();
  if (img) {
    const s = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  } else { // Ersatz ohne Foto: Stadtname als Grafik
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#FF8A5B'); g.addColorStop(1, '#7B2FF7');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    schrift(ctx, 220, 800); ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillText(stadt.iata, x + 40, y + 260);
  }
  const v = ctx.createLinearGradient(0, y + h * 0.35, 0, y + h);
  v.addColorStop(0, 'rgba(4,10,40,0)'); v.addColorStop(1, 'rgba(4,10,40,0.88)');
  ctx.fillStyle = v; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// „So weit fliegst du“: Entfernungen der Top 7 ab Wien auf einer logarithmischen Skala
function entfernungsskala(ctx, top, x, y, w, h) {
  const min = 300, max = 20000, ax = y + h - 44, x0 = x + 60, x1 = x + w - 72;
  const px = km => x0 + (Math.log(Math.max(min, Math.min(max, km)) / min) / Math.log(max / min)) * (x1 - x0);
  rund(ctx, x, y, w, h, 32); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, ax); ctx.lineTo(x1, ax); ctx.stroke();
  schrift(ctx, 18, 500); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.textAlign = 'center';
  for (const km of [500, 1000, 2000, 5000, 10000, 20000]) {
    ctx.fillRect(px(km) - 1, ax - 6, 2, 12);
    ctx.fillText(km >= 1000 ? `${km / 1000}.000 km` : `${km} km`, px(km), ax + 32);
  }
  const ziele = [];
  for (const e of top) if (!ziele.some(z => z.iata === e.stadt.iata)) ziele.push({ iata: e.stadt.iata, km: e.stadt.entfernung_km });
  ziele.sort((a, b) => a.km - b.km);
  const ebenen = [-26, -54, -82], belegt = [-1e9, -1e9, -1e9];
  for (const z of ziele) {
    const zx = px(z.km);
    ctx.beginPath(); ctx.arc(zx, ax, 10, 0, Math.PI * 2); ctx.fillStyle = FARBE.gelb; ctx.fill();
    const i = ebenen.findIndex((_, n) => zx - belegt[n] > 74);
    if (i < 0) continue; // kein Platz mehr für die Beschriftung
    belegt[i] = zx;
    schrift(ctx, 22, 700, MONO); ctx.fillStyle = FARBE.weiss; ctx.fillText(z.iata, zx, ax + ebenen[i]);
  }
  ctx.textAlign = 'left';
}

function seiteEins(ctx, top, img, nachweis, info) {
  hintergrund(ctx);
  const [eins, ...rest] = top;
  // Kopf
  schrift(ctx, 28, 700); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.textAlign = 'left';
  ctx.fillText('AUSLANDSUNI-FINDER · MEINE TOP 7', 60, 92);
  ctx.textAlign = 'right'; ctx.fillText(info.semester, B - 60, 92); ctx.textAlign = 'left';
  // Nr. 1 mit Foto
  const hx = 60, hy = 130, hw = B - 120, hh = 740;
  heldenbild(ctx, img, eins.stadt, hx, hy, hw, hh);
  schrift(ctx, 26, 700, MONO); const route = `VIE ✈ ${eins.stadt.iata} · ${tausend(eins.stadt.entfernung_km)} km`;
  const rw = ctx.measureText(route).width + 44;
  rund(ctx, hx + 32, hy + 32, rw, 56, 28); ctx.fillStyle = 'rgba(4,10,40,0.55)'; ctx.fill();
  ctx.fillStyle = FARBE.weiss; ctx.fillText(route, hx + 54, hy + 69);
  // Match-Badge oben rechts
  const mw = 250, mx = hx + hw - 32 - mw, my = hy + 32;
  rund(ctx, mx, my, mw, 172, 36); ctx.fillStyle = FARBE.gelb; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = FARBE.tief;
  schrift(ctx, 100, 800); ctx.fillText(`${eins.prozent ?? '–'}%`, mx + mw / 2, my + 112);
  schrift(ctx, 26, 800); ctx.fillText('MATCH', mx + mw / 2, my + 150);
  ctx.textAlign = 'left';
  // Name unten über die volle Breite
  const stadtY = hy + hh - 48;
  schrift(ctx, 60, 800);
  const zeilen = umbrechen(ctx, eins.uni.name, hw - 80, 2);
  const ersteY = stadtY - 64 - (zeilen.length - 1) * 66;
  ctx.fillStyle = FARBE.weiss;
  zeilen.forEach((z, i) => ctx.fillText(z, hx + 40, ersteY + i * 66));
  schrift(ctx, 30, 800); ctx.fillStyle = FARBE.gelb; ctx.fillText('#1 · DEIN BESTER MATCH', hx + 40, ersteY - 74);
  schrift(ctx, 34, 500); ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(kuerze(ctx, `${eins.stadt.name} · ${eins.uni.land}`, hw - 80), hx + 40, stadtY);
  // Reise-Typ
  schrift(ctx, 26, 700); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('DEIN REISE-TYP', 60, 940);
  schrift(ctx, 64, 800); ctx.fillStyle = FARBE.gelb; ctx.fillText(kuerze(ctx, info.typ.name, B - 120), 60, 1012);
  schrift(ctx, 32, 500); ctx.fillStyle = FARBE.weiss; ctx.fillText(kuerze(ctx, info.typ.text, B - 120), 60, 1062);
  // Plätze 2–7
  let y = 1120;
  for (const [i, e] of rest.entries()) {
    schrift(ctx, 56, 800); ctx.fillStyle = FARBE.gelb; ctx.fillText(String(i + 2), 60, y + 48);
    schrift(ctx, 36, 700); ctx.fillStyle = FARBE.weiss; ctx.fillText(kuerze(ctx, e.uni.name, 600), 140, y + 22);
    schrift(ctx, 26, 500); ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillText(kuerze(ctx, `${e.stadt.name} · ${e.uni.land}`, 600), 140, y + 60);
    const bx = 770, bw = 150, p = (e.prozent ?? 0) / 100;
    rund(ctx, bx, y + 8, bw, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    rund(ctx, bx, y + 8, Math.max(16, bw * p), 16, 8); ctx.fillStyle = FARBE.gelb; ctx.fill();
    schrift(ctx, 30, 800); ctx.fillStyle = FARBE.weiss; ctx.textAlign = 'right'; ctx.fillText(`${e.prozent ?? '–'}%`, B - 60, y + 27); ctx.textAlign = 'left';
    y += 84;
  }
  // Entfernungsskala und Fuß
  schrift(ctx, 26, 700); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('SO WEIT FLIEGST DU AB WIEN', 60, 1668);
  entfernungsskala(ctx, top, 60, 1688, B - 120, 132);
  schrift(ctx, 24, 600); ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Finde deine Auslandsuni: ${info.adresse}`, 60, 1852);
  schrift(ctx, 18, 400); ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(kuerze(ctx, `Inoffiziell · ohne Gewähr · ${nachweis}`, B - 120), 60, 1884);
}

function seiteZwei(ctx, rest, info) {
  ctx.fillStyle = FARBE.tief; ctx.fillRect(0, 0, B, H);
  schrift(ctx, 28, 700); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('AUSLANDSUNI-FINDER · DER REST', 60, 92);
  schrift(ctx, 60, 800); ctx.fillStyle = FARBE.weiss; ctx.fillText(rest.length ? `Platz 8 bis ${rest.length + 7}` : 'Mehr Unis passen nicht', 60, 180);
  schrift(ctx, 28, 500); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('Match in Prozent · Details in der App', 60, 228);
  const spalten = 3, sb = (B - 120 - 40) / spalten, zeilenProSpalte = Math.ceil(rest.length / spalten), top = 290;
  const zh = Math.min(40, (H - top - 110) / Math.max(zeilenProSpalte, 1));
  const gr = Math.max(13, Math.min(24, zh * 0.62));
  rest.forEach((e, i) => {
    const s = Math.floor(i / zeilenProSpalte), z = i % zeilenProSpalte;
    const x = 60 + s * (sb + 20), y = top + z * zh;
    schrift(ctx, gr, 700); ctx.fillStyle = FARBE.gelb; ctx.fillText(String(i + 8), x, y);
    const nx = x + ctx.measureText('000').width + 10;
    schrift(ctx, gr, 500); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillText(kuerze(ctx, e.uni.name, x + sb - gr * 2.2 - nx), nx, y);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.textAlign = 'right'; ctx.fillText(`${e.prozent ?? '–'}`, x + sb - 8, y); ctx.textAlign = 'left';
  });
  schrift(ctx, 22, 500); ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(`Finde deine Auslandsuni: ${info.adresse} · inoffiziell, ohne Gewähr`, 60, H - 48);
}

function leinwand(skala) {
  const c = document.createElement('canvas');
  c.width = B * skala; c.height = H * skala;
  const ctx = c.getContext('2d'); ctx.scale(skala, skala); ctx.textBaseline = 'alphabetic';
  return { c, ctx };
}
const alsBlob = (c, typ, q) => new Promise(r => c.toBlob(r, typ, q));

// Erzeugt { png, pdf } (Blobs) aus der Rangliste
export async function erstelleWrapped(liste, antworten, semester) {
  const top = liste.slice(0, 7), stadt = top[0].stadt;
  const [img, nachweis] = await Promise.all([ladeBild(stadt.bild?.url), bildnachweis(stadt.bild)]);
  const info = {
    typ: reiseTyp(antworten),
    semester: { ws: 'WS 2027/28', ss: 'SS 2028' }[semester] || 'Austausch 2027/28',
    adresse: location.host || 'Auslandsuni-Finder',
  };
  const s1 = leinwand(1); seiteEins(s1.ctx, top, img, img ? nachweis : 'Grafik statt Foto', info);
  const s2 = leinwand(2); seiteZwei(s2.ctx, liste.slice(7), info);
  const jpeg = async (c, w, h) => ({ breite: w, hoehe: h, daten: new Uint8Array(await (await alsBlob(c, 'image/jpeg', 0.9)).arrayBuffer()) });
  const pdf = pdfAusJpegs([await jpeg(s1.c, B, H), await jpeg(s2.c, B * 2, H * 2)], 'Auslandsuni-Finder - Mein Ranking');
  return { png: await alsBlob(s1.c, 'image/png'), pdf: new Blob([pdf], { type: 'application/pdf' }) };
}
