// DE-Pendant zu build_hub_netto_table.mjs: schreibt Tabelle + FAQ in de/finanzen/brutto-netto/index.html
// aus der DE-Referenz-Engine (de/finanzen/gehaltsrechner.html, Steuerklasse 1, kinderlos, ohne Kirchensteuer).
// Nach Aenderung der DE-Werte neu ausfuehren: node scripts/build_hub_netto_table_de.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const file = (p) => new URL(`../${p}`, import.meta.url);
const gr = readFileSync(file('de/finanzen/gehaltsrechner.html'), 'utf8');
const a = gr.indexOf('function est2026');
const e = gr.indexOf('return { netMonthly', a);
const de = new Function('document', gr.slice(a, gr.indexOf('\n    }', e) + 6) + '; return calcTaxesDE;')({ getElementById: () => null });

const AMOUNTS = [1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000, 9500, 10000];
const eur = (n) => Math.round(n).toLocaleString('de-DE') + ' €';
const pct = (n) => n.toFixed(1).replace('.', ',') + ' %';
const rows = AMOUNTS.map((g) => ({ g, r: de(g) }));
const r3 = rows.find((x) => x.g === 3000).r;
assert.ok(Math.abs(r3.netMonthly - 2054.42) < 0.01, 'Engine drift: DE 3000 netto');
const share = (r) => pct((r.deductions / r.grossMonthly) * 100);

const table = `<h2>Netto pro Monat nach Bruttogehalt</h2>
      <p>So viel Netto bleibt 2026 von deinem Bruttogehalt: für Arbeitnehmer in Steuerklasse 1 ohne Kinder und ohne Kirchensteuer, nach Lohnsteuer, Solidaritätszuschlag und Sozialversicherung 2026. Klicke auf einen Betrag für die genaue Aufschlüsselung.</p>
      <div class="hub-table-wrap">
      <table class="hub-table">
        <thead><tr><th>Brutto pro Monat</th><th>Netto pro Monat</th><th>Sozialabgaben</th><th>Lohnsteuer inkl. Soli</th><th>Abzüge gesamt</th></tr></thead>
        <tbody>
${rows
  .map(({ g, r }) => `          <tr><td><a href="${g}-brutto-in-netto.html">${eur(g)}</a></td><td>${eur(r.netMonthly)}</td><td>${eur(r.svMonthly)}</td><td>${eur(r.taxMonthly)}</td><td>${share(r)}</td></tr>`)
  .join('\n')}
        </tbody>
      </table>
      </div>
      <p class="help">Nicht berücksichtigt: Kirchensteuer, Kinderfreibeträge, andere Steuerklassen, Zusatzbeitrag der Krankenkasse über dem Durchschnitt und Freibeträge. Orientierungswerte, keine Steuerberatung.</p>`;

const faq = [
  ['Wie viel Netto bleibt von 3.000 € brutto in Deutschland?',
   `In Steuerklasse 1 ohne Kinder und ohne Kirchensteuer bleiben 2026 rund ${eur(r3.netMonthly)} netto pro Monat. Die Abzüge betragen rund ${share(r3)}, davon etwa ${eur(r3.svMonthly)} Sozialabgaben und ${eur(r3.taxMonthly)} Lohnsteuer.`],
  ['Welche Steuerklasse gilt für mich?',
   'Klasse 1 gilt für Singles, Klasse 2 für Alleinerziehende. Verheiratete Paare wählen 3/5 oder 4/4, Klasse 6 gilt für Zweitjobs. Die Tabelle rechnet mit Steuerklasse 1, für andere Klassen nutze den <a href="/de/finanzen/gehaltsrechner.html">Gehaltsrechner</a>.'],
  ['Warum weicht mein Netto von der Tabelle ab?',
   'Die Tabelle rechnet ohne Kirchensteuer, Kinderfreibeträge und Freibeträge. Auch eine andere Steuerklasse, der individuelle Zusatzbeitrag deiner Krankenkasse oder Sonderzahlungen verändern das Ergebnis. Für deinen Fall nutze den <a href="/de/finanzen/gehaltsrechner.html">Gehaltsrechner</a>.'],
];
const strip = (t) => t.replace(/<[^>]+>/g, '');
const faqHtml = `<h2>Häufige Fragen zu Brutto und Netto</h2>
${faq.map(([q, an]) => `      <details class="hub-faq"><summary>${q}</summary><p>${an}</p></details>`).join('\n')}`;
const faqLd = `<script type="application/ld+json">
  ${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, an]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(an) } })) }, null, 2).replace(/\n/g, '\n  ')}
  </script>`;

const hubPath = file('de/finanzen/brutto-netto/index.html');
let s = readFileSync(hubPath, 'utf8');
const put = (name, body) => {
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  assert.ok(re.test(s), `Marker ${name} fehlt`);
  s = s.replace(re, (_, x, y) => `${x}\n      ${body}\n      ${y}`);
};
put('NETTO-TABELLE', table + '\n      ' + faqHtml);
put('NETTO-FAQ-LD', faqLd);
writeFileSync(hubPath, s);
console.log('DE-Hub-Tabelle geschrieben:', rows.length, 'Zeilen');
