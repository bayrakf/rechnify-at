// Schreibt die Brutto-Netto-Tabelle + FAQ der AT-Hubseite finanzen/brutto-netto/index.html
// aus der Referenz-Engine (finanzen/gehaltsrechner.html, wie scripts/check_engines.mjs).
// Nach jeder Aenderung der AT-Steuerwerte (z. B. 2027) neu ausfuehren: node scripts/build_hub_netto_table.mjs
// Ersetzt nur Text zwischen den Markern NETTO-TABELLE und NETTO-FAQ-LD.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const file = (p) => new URL(`../${p}`, import.meta.url);
const at = new Function(readFileSync(file('assets/js/at-engine.js'), 'utf8') + '; return calcTaxes;')();

const AMOUNTS = [1500, 1900, 2000, 2200, 2300, 2400, 2500, 2800, 3000, 3500, 4000, 4500, 4800, 5000, 5500, 6000, 6500, 7000, 8000, 9000, 10000];
const eur = (n) => Math.round(n).toLocaleString('de-DE') + ' €';
const pct = (n) => n.toFixed(1).replace('.', ',') + ' %';
const rows = AMOUNTS.map((g) => ({ g, r: at(g, true) }));
const r3 = rows.find((x) => x.g === 3000).r;
assert.ok(Math.abs(r3.netMonthly - 2184.36) < 0.01, 'Engine drift: AT 3000 netto');
const prev = at(3000, true, '2026');

const table = `<h2>Netto pro Monat nach Bruttogehalt</h2>
      <p>So viel Netto bleibt 2027 von deinem Bruttogehalt: für Angestellte und Arbeiter mit 14 Gehältern, nach Lohnsteuertarif und Sozialversicherung 2027 inklusive Verkehrsabsetzbetrag. Klicke auf einen Betrag für die genaue Aufschlüsselung.</p>
      <div class="hub-table-wrap">
      <table class="hub-table">
        <thead><tr><th>Brutto pro Monat</th><th>Netto pro Monat (12×)</th><th>13. und 14. Gehalt netto (je)</th><th>Netto pro Jahr</th><th>Abzüge gesamt</th></tr></thead>
        <tbody>
${rows
  .map(({ g, r }) => `          <tr><td><a href="${g}-brutto-in-netto.html">${eur(g)}</a></td><td>${eur(r.netMonthly)}</td><td>${eur(r.netSonder)}</td><td>${eur(r.totalNetYear)}</td><td>${pct((1 - r.totalNetYear / r.totalGrossYear) * 100)}</td></tr>`)
  .join('\n')}
        </tbody>
      </table>
      </div>
      <p class="help">Nicht berücksichtigt: Familienbonus Plus, Pendlerpauschale, Freibeträge, Gewerkschaftsbeitrag und Überstundenzuschläge. Orientierungswerte, keine Steuerberatung.</p>`;

const faq = [
  ['Wie viel Netto bleibt von 3.000 € brutto in Österreich?',
   `Bei 14 Gehältern bleiben 2027 rund ${eur(r3.netMonthly)} netto pro Monat (12-mal) plus je rund ${eur(r3.netSonder)} netto für das 13. und 14. Gehalt. Das sind etwa ${eur(r3.totalNetYear)} netto im Jahr, die Abzüge betragen rund ${pct((1 - r3.totalNetYear / r3.totalGrossYear) * 100)}.`],
  ['Was ändert sich 2027 beim Netto gegenüber 2026?',
   `Die Tarifstufen der Lohnsteuer werden angehoben, der Verkehrsabsetzbetrag steigt auf 508 € und die Höchstbeitragsgrundlage auf 7.410 €. Bei 3.000 € brutto sind das ${eur(r3.totalNetYear)} netto im Jahr statt ${eur(prev.totalNetYear)} im Jahr 2026.`],
  ['Warum bleibt vom 13. und 14. Gehalt mehr netto übrig?',
   'Sonderzahlungen wie Urlaubs- und Weihnachtsgeld werden im Rahmen des Jahressechstels begünstigt besteuert. Deshalb bleibt davon prozentual mehr netto übrig als vom laufenden Monatsgehalt.'],
  ['Warum weicht mein Netto von der Tabelle ab?',
   'Die Tabelle rechnet ohne Familienbonus Plus, Pendlerpauschale, Freibeträge, Gewerkschaftsbeitrag und Überstundenzuschläge. Auch Teilzeit, ein anderer Kollektivvertrag oder nur 12 Gehälter verändern das Ergebnis. Für deinen Fall nutze den <a href="/finanzen/gehaltsrechner.html">Gehaltsrechner</a>.'],
];
const strip = (t) => t.replace(/<[^>]+>/g, '');
const faqHtml = `<h2>Häufige Fragen zu Brutto und Netto</h2>
${faq.map(([q, an]) => `      <details class="hub-faq"><summary>${q}</summary><p>${an}</p></details>`).join('\n')}`;
const faqLd = `<script type="application/ld+json">
  ${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, an]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(an) } })) }, null, 2).replace(/\n/g, '\n  ')}
  </script>`;

const hubPath = file('finanzen/brutto-netto/index.html');
let s = readFileSync(hubPath, 'utf8');
const put = (name, body) => {
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  assert.ok(re.test(s), `Marker ${name} fehlt`);
  s = s.replace(re, (_, x, y) => `${x}\n      ${body}\n      ${y}`);
};
put('NETTO-TABELLE', table + '\n      ' + faqHtml);
put('NETTO-FAQ-LD', faqLd);
writeFileSync(hubPath, s);
console.log('Hub-Tabelle geschrieben:', rows.length, 'Zeilen');
