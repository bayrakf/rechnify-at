// Schreibt Titel, Beschreibung, H1, Ergebnisblock und FAQ-Werte aller AT-Betragsseiten
// (finanzen/brutto-netto/<Betrag>-brutto-in-netto.html) aus assets/js/at-engine.js.
// Nach jeder Aenderung der AT-Steuerwerte neu ausfuehren: node scripts/build_amount_pages.mjs
// Idempotent: ein zweiter Lauf aendert nichts.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const YEAR = 2027, PREV = 2026;
const file = (p) => new URL(`../${p}`, import.meta.url);
const at = new Function(readFileSync(file('assets/js/at-engine.js'), 'utf8') + '; return calcTaxes;')();

const DIR = 'finanzen/brutto-netto';
const amounts = readdirSync(file(DIR))
  .map((f) => /^(\d+)-brutto-in-netto\.html$/.exec(f))
  .filter(Boolean)
  .map((m) => Number(m[1]))
  .sort((a, b) => a - b);
const exists = new Set(amounts);

const num = (n) => Math.round(n).toLocaleString('de-DE');
const eur = (n) => `${num(n)} €`;
const diff = (n) => (Math.round(n) === 0 ? '±0 €' : `${n > 0 ? '+' : '−'}${eur(Math.abs(n))}`);

// Statistik Austria, Lohnsteuerdaten 2024: Dezile P10–P90 Bruttojahreseinkommen ganzjährig Vollzeit / 14
const D = [2438, 2876, 3237, 3586, 3977, 4456, 5085, 5926, 7458];

function ranking(g) {
  const i = D.findIndex((d) => g < d);
  const median = g === D[4] ? 'Das entspricht dem Median.'
    : `Das sind ${eur(Math.abs(g - D[4]))} ${g < D[4] ? 'unter' : 'über'} dem Median von ${eur(D[4])}`;
  const source = ' (Statistik Austria, Lohnsteuerdaten 2024).';
  const head = `Ein Bruttogehalt von ${eur(g)}/Monat (${eur(g * 14)} im Jahr bei 14 Gehältern)`;
  if (i === 0) return `${head} liegt unter dem 10. Perzentil der ganzjährig Vollzeitbeschäftigten in Österreich. ${median}${source}`;
  if (i === -1) return `${head} gehört zu den oberen 10 % der ganzjährig Vollzeitbeschäftigten in Österreich. ${median}${source}`;
  const p = i * 10 + Math.round(10 * (g - D[i - 1]) / (D[i] - D[i - 1]));
  return `${head} liegt etwa beim ${p}. Perzentil: Rund ${p} % der ganzjährig Vollzeitbeschäftigten in Österreich verdienen weniger, ${100 - p} % mehr. ${median}${source}`;
}

function reason(g, d) {
  if (Math.abs(d) < 10) return `Gegenüber ${PREV} bleibt dir aufs Jahr praktisch gleich viel.`;
  if (d > 0) return `${YEAR} bleiben dir damit <strong>${eur(d)} mehr im Jahr</strong> als ${PREV}.`;
  const why = g > 6930
    ? 'Die Höchstbeitragsgrundlage steigt von 6.930 € auf 7.410 €, damit ist mehr Brutto sozialversicherungspflichtig.'
    : 'Der ermäßigte Beitrag zur Arbeitslosenversicherung wird schrittweise angehoben.';
  return `${YEAR} bleiben dir <strong>${eur(-d)} weniger im Jahr</strong> als ${PREV}. ${why}`;
}

function section(g, percentile) {
  const n = at(g, true), o = at(g, true, String(PREV)), neu = at(g, true, `${YEAR}-neu`);
  const d = n.totalNetYear - o.totalNetYear;
  const row = (label, a, b) =>
    `            <tr><th scope="row" style="text-align:left;font-weight:600;padding:8px 4px;">${label}</th><td style="text-align:right;padding:8px 4px;white-space:nowrap;"><strong>${eur(a)}</strong></td><td style="text-align:right;padding:8px 4px;white-space:nowrap;">${eur(b)}</td><td style="text-align:right;padding:8px 4px;white-space:nowrap;">${diff(a - b)}</td></tr>`;
  const neuNote = Math.round(neu.totalNetYear) !== Math.round(n.totalNetYear)
    ? `\n        <p>Wer ab 1.1.${YEAR} neu in ein Dienstverhältnis eintritt, bekommt bei ${eur(g)} brutto rund <strong>${eur(neu.netMonthly)} netto</strong> pro Monat.</p>`
    : '';
  // oberhalb von 4.900 € gibt es nur 100er-Schritte: dann auf die naechsten runden Betraege verlinken
  const up = exists.has(g + 100) ? [g + 100] : [Math.ceil(g / 100) * 100, Math.ceil((g + 100) / 100) * 100];
  const down = exists.has(g - 100) ? g - 100 : Math.floor(g / 100) * 100;
  const links = [...new Set([g - 500, down, ...up, g + 500])]
    .filter((x) => x !== g && exists.has(x))
    .map((x) => `          <li><a href="/${DIR}/${x}-brutto-in-netto.html">${eur(x)} brutto in netto</a></li>`);

  return `<section class="content-section" style="margin-top:32px;">
        <!-- BETRAG:START -->
        <h2>Wie viel netto sind ${eur(g)} brutto ${YEAR}?</h2>
        <p><strong>${eur(g)} brutto sind ${YEAR} in Österreich ${eur(n.netMonthly)} netto pro Monat.</strong> Dazu kommen das 13. und 14. Gehalt mit je ${eur(n.netSonder)} netto. Im Jahr bleiben ${eur(n.totalNetYear)} von ${eur(n.totalGrossYear)} brutto.</p>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.88rem;">
            <thead><tr><th style="text-align:left;padding:8px 4px;">Netto</th><th style="text-align:right;padding:8px 4px;">${YEAR}</th><th style="text-align:right;padding:8px 4px;">${PREV}</th><th style="text-align:right;padding:8px 4px;">+/−</th></tr></thead>
            <tbody>
${row('Netto/Monat', n.netMonthly, o.netMonthly)}
${row('13./14. (je)', n.netSonder, o.netSonder)}
${row('SV/Jahr', n.totalSvYear, o.totalSvYear)}
${row('Steuer/Jahr', n.totalTaxYear, o.totalTaxYear)}
${row('Netto/Jahr', n.totalNetYear, o.totalNetYear)}
            </tbody>
          </table>
        </div>
        <p>${reason(g, d)}</p>${neuNote}
        <p class="help">Angestellte und Arbeiter mit 14 Gehältern in einem bestehenden Dienstverhältnis, ohne Familienbonus Plus und Pendlerpauschale. Lohnsteuertarif ${YEAR} laut BGBl. II 260/2026, Sozialversicherungswerte ${YEAR} vorläufig laut ÖGK. Orientierungswerte, keine Steuerberatung.</p>
        <h3>Einordnung</h3>
        <p class="einordnung">${percentile}</p>
        <h3>Weiterrechnen</h3>
        <ul>
${links.join('\n')}
          <li><a href="/finanzen/gehaltsrechner.html">Gehaltsrechner ${YEAR} mit eigenem Betrag</a></li>
          <li><a href="/arbeitszeit/teilzeitrechner.html">Teilzeitrechner: Netto bei weniger Stunden</a></li>
          <li><a href="/finanzen/familienbonus-rechner.html">Familienbonus-Rechner ${YEAR}</a></li>
        </ul>
        <!-- BETRAG:END -->
      </section>`;
}

// Feste Textbausteine, die auf allen Betragsseiten gleich sind
const TEXT = [
  ['(6.930 € pro Monat im Jahr 2026). Bis 2.630 € Monatsbrutto ist er niedriger,', '(7.410 € pro Monat im Jahr 2027). Bis 2.751 € Monatsbrutto ist er niedriger,'],
  ['Im Jahr 2026 liegt die Höchstbeitragsgrundlage bei 6.930 € monatlich (83.160 € jährlich).', 'Im Jahr 2027 liegt die Höchstbeitragsgrundlage bei 7.410 € monatlich (88.920 € jährlich).'],
  ['(0 bis 2,95 %)', '(0,5 bis 2,95 %)'],
  ['Grundlagen der Berechnung (Österreich, Stand 2026):', 'Grundlagen der Berechnung (Österreich, Stand 2027):'],
  ['SV-Sätze für das Jahr 2026.', 'SV-Sätze für das Jahr 2027.'],
];

const ENGINE_TAG = '<script src="/assets/js/at-engine.js?v=1"></script>';
const INLINE_ENGINE = /\n[ \t]*function calcTaxes\(grossMonthly, hasSonder\) \{[\s\S]*?return \{ netMonthly[^\n]*\};\n[ \t]*\}\n/;

let changed = 0;
for (const g of amounts) {
  const path = file(`${DIR}/${g}-brutto-in-netto.html`);
  const before = readFileSync(path, 'utf8');
  let s = before;
  const n = at(g, true);

  // 1) gemeinsame Engine statt Kopie im Dokument
  s = s.replace(INLINE_ENGINE, '\n');
  if (!s.includes(ENGINE_TAG)) {
    const i = s.indexOf("<script>\n    'use strict';");
    assert.ok(i > 0, `${g}: Inline-Script nicht gefunden`);
    s = `${s.slice(0, i)}${ENGINE_TAG}\n  ${s.slice(i)}`;
  }

  // 2) Kopf
  const title = `${eur(g)} brutto in netto ${YEAR}: ${eur(n.netMonthly)} | rechnify.at`;
  const ogTitle = `${eur(g)} brutto in netto ${YEAR}: ${eur(n.netMonthly)}`;
  const desc = `${eur(g)} brutto sind ${YEAR} in Österreich ${eur(n.netMonthly)} netto im Monat und ${eur(n.totalNetYear)} im Jahr. Mit 13./14. Gehalt, Abzügen und Vergleich zu ${PREV}.`;
  s = s.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description"\s+content=")[^"]*(")/, `$1${desc}$2`)
    .replace(/(<meta property="og:title"\s+content=")[^"]*(")/, `$1${ogTitle}$2`)
    .replace(/(<meta property="og:description"\s+content=")[^"]*(")/, `$1${desc}$2`)
    .replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/, `$1${eur(g)} Brutto in Netto ${YEAR} (Österreich)$2`);

  // 3) Ergebnisblock
  const re = /<section class="content-section"[\s\S]*?<\/section>/;
  const old = re.exec(s);
  assert.ok(old, `${g}: content-section fehlt`);
  const kept = /<p class="einordnung">([\s\S]*?)<\/p>/.exec(old[0])
    ?? /<p>(Ein Bruttogehalt von[\s\S]*?)<\/p>/.exec(old[0]);
  s = s.replace(re, () => section(g, kept ? kept[1] : ranking(g)));

  // 4) gleichlautende Textbausteine
  for (const [a, b] of TEXT) s = s.split(a).join(b);

  if (s !== before) { writeFileSync(path, s); changed++; }
}
console.log(`Betragsseiten: ${amounts.length}, geaendert: ${changed}`);
