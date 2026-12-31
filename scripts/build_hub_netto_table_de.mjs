// DE-Pendant zu build_hub_netto_table.mjs: schreibt Tabelle, FAQ und Beispiele der deutschen Betragsseiten
// aus der DE-Referenz-Engine (assets/js/de-engine.js, Steuerklasse 1, kinderlos, ohne Kirchensteuer).
// Nach Aenderung der DE-Werte neu ausfuehren: node scripts/build_hub_netto_table_de.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const file = (p) => new URL(`../${p}`, import.meta.url);
const de = new Function(readFileSync(file('assets/js/de-engine.js'), 'utf8') + '; return estimatePayDE;')();

const AMOUNTS = [1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000, 9500, 10000];
const eur = (n) => Math.round(n).toLocaleString('de-DE') + ' €';
const pct = (n) => n.toFixed(1).replace('.', ',') + ' %';
const rows = AMOUNTS.map((g) => ({ g, r: de(g) }));
const r3 = rows.find((x) => x.g === 3000).r;
assert.ok(Math.abs(r3.netMonthly - 2054.42) < 0.01, 'Engine drift: DE 3000 netto');
const share = (r) => pct((r.deductions / r.grossMonthly) * 100);

const table = `<h2>Netto pro Monat nach Bruttogehalt</h2>
      <p>Die Tabelle gilt für Steuerklasse 1 ohne Kinder und ohne Kirchensteuer. Sie berücksichtigt die Sozialversicherungsgrenzen 2027. Die Lohnsteuer inklusive Soli ist nach dem Tarif 2026 geschätzt (<a href="https://www.bundesfinanzministerium.de/Content/DE/Downloads/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/2026-12-04-berechnung-ermittlung-LSt-ab-Januar-2027.html">Übergangsregelung des BMF</a>). Wähle einen Bruttobetrag für die Aufschlüsselung.</p>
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
   `In Steuerklasse 1 ohne Kinder und ohne Kirchensteuer bleiben im Modell 2027 rund ${eur(r3.netMonthly)} netto pro Monat. Die Abzüge betragen rund ${share(r3)}, davon etwa ${eur(r3.svMonthly)} Sozialabgaben und ${eur(r3.taxMonthly)} Lohnsteuer.`],
  ['Welche Steuerklasse gilt für mich?',
   'Klasse 1 gilt für Singles, Klasse 2 für Alleinerziehende. Verheiratete Paare wählen 3/5 oder 4/4, Klasse 6 gilt für Zweitjobs. Die Tabelle rechnet mit Steuerklasse 1, für andere Klassen nutze den <a href="/assets/js/de-engine.js">Gehaltsrechner</a>.'],
  ['Warum weicht mein Netto von der Tabelle ab?',
   'Die Tabelle rechnet ohne Kirchensteuer, Kinderfreibeträge und Freibeträge. Auch eine andere Steuerklasse, der individuelle Zusatzbeitrag deiner Krankenkasse oder Sonderzahlungen verändern das Ergebnis. Für deinen Fall nutze den <a href="/assets/js/de-engine.js">Gehaltsrechner</a>.'],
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

// Dieselben Modellwerte im Suchergebnis, beim Einstieg und in der Beispielrechnung.
const directory = 'de/finanzen/brutto-netto';
for (const name of readdirSync(file(directory))) {
  const match = name.match(/^(\d+)-brutto-in-netto\.html$/);
  if (!match) continue;
  const page = file(directory + '/' + name);
  const html = readFileSync(page, 'utf8');
  const g = Number(match[1]), r = de(g);
  assert.ok(html.includes(`id="grossMonthly" value="${g}"`), name);
  const intro = `${eur(g)} brutto ergeben 2027 etwa ${eur(r.netMonthly)} netto pro Monat in Steuerklasse 1, kinderlos und ohne Kirchensteuer. Die Lohnsteuer ist vorläufig.`;
  const updated = html
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g, (_, tag) => tag + intro + '"')
    .replace(/(<h1[^>]*>).*?<\/h1>\s*<p>.*?<\/p>/, (_, tag) => `${tag}${eur(g)} brutto – wie viel bleibt netto in Deutschland?</h1>\n          <p>${intro}</p>`)
    .replace(/<li><strong>Sozialversicherung:<\/strong>.*?<\/li>/, `<li><strong>Sozialversicherung:</strong> 2027 ca. ${eur(r.svMonthly)} pro Monat (Modell für Kinderlose ab 23 Jahren außerhalb Sachsens).</li>`);
  assert.equal(updated.split(intro).length, 4, name);
  if (html !== updated) writeFileSync(page, updated);
}
