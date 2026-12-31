// Schreibt die festen Ergebnistabellen (zwischen <!-- TABELLE:START --> und <!-- TABELLE:END -->)
// für Familienbonus, Teilzeit, Stundenlohn und Lehrergehalt aus assets/js/at-engine.js.
// Nach jeder Aenderung der AT-Steuerwerte neu ausfuehren: node scripts/build_content_tables.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const YEAR = 2027, PREV = 2026;
const file = (p) => new URL(`../${p}`, import.meta.url);
const at = new Function(readFileSync(file('assets/js/at-engine.js'), 'utf8') + '; return calcTaxes;')();

const num = (n, d = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n, d = 0) => `${num(n, d)} €`;
const pct = (n) => `${num(n, 1)} %`;

const table = (head, rows) => `<div style="overflow-x:auto;margin:12px 0;">
        <table style="width:100%;border-collapse:collapse;font-size:0.92rem;">
          <thead><tr>${head.map((h, i) => `<th scope="col" style="padding:8px 6px;text-align:${i ? 'right' : 'left'};border-bottom:2px solid var(--border);">${h}</th>`).join('')}</tr></thead>
          <tbody>
${rows.map((r) => `            <tr>${r.map((c, i) => (i
    ? `<td style="padding:8px 6px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--border);">${c}</td>`
    : `<th scope="row" style="padding:8px 6px;text-align:left;white-space:nowrap;border-bottom:1px solid var(--border);">${c}</th>`)).join('')}</tr>`).join('\n')}
          </tbody>
        </table>
        </div>`;

function write(path, html) {
  const re = /(<!-- TABELLE:START -->)[\s\S]*?(<!-- TABELLE:END -->)/;
  const s = readFileSync(file(path), 'utf8');
  assert.ok(re.test(s), `${path}: Marker TABELLE fehlt`);
  const updated = s.replace(re, (_, a, b) => `${a}\n      ${html}\n      ${b}`);
  if (s === updated) return;
  writeFileSync(file(path), updated);
  console.log('geschrieben:', path);
}

// ── Familienbonus ────────────────────────────────────────────
{
  const BONUS = 166.68; // je Kind unter 18 und Monat (§ 33 Abs. 3a Z 1 EStG)
  const gross = [1800, 2000, 2200, 2500, 3000, 3500, 4000, 5000];
  const net = (g, share) => {
    const r = at(g, true);
    return eur(r.netMonthly + Math.min(r.taxMonthly, BONUS * share));
  };
  const rows = gross.map((g) => [eur(g), net(g, 0), net(g, 1), net(g, 0.5), net(g, 0.75), net(g, 2)]);
  const r3 = at(3000, true);
  write('finanzen/familienbonus-rechner.html', `<h2>Familienbonus Plus ${YEAR}: Netto pro Monat mit Kind</h2>
      <p>So viel bleibt ${YEAR} netto am Lohnzettel, wenn dein Arbeitgeber den Familienbonus monatlich berücksichtigt. Beispiel: Bei <strong>3.000 € brutto</strong> sind es ohne Kind ${eur(r3.netMonthly)} und mit dem vollen Bonus für ein Kind <strong>${eur(r3.netMonthly + Math.min(r3.taxMonthly, BONUS))}</strong>.</p>
      ${table(['Brutto', 'ohne Bonus', '1 Kind 100 %', '1 Kind 50 %', '1 Kind 75 %', '2 Kinder 100 %'], rows)}
      <p class="help">Netto pro Monat (12×, ohne 13./14. Gehalt) für Angestellte und Arbeiter in einem bestehenden Dienstverhältnis, Kinder unter 18 Jahren, ohne Pendlerpauschale. Der Bonus wirkt höchstens bis zur Höhe deiner Lohnsteuer. Beim Steuerausgleich kann das Ergebnis bei kleinen Einkommen abweichen. Orientierungswerte, keine Steuerberatung.</p>`);
}

const basis = 'Berechnet mit dem <a href="https://www.ris.bka.gv.at/Dokumente/BgblAuth/BGBLA_2026_II_260/BGBLA_2026_II_260.pdfsig">Lohnsteuertarif 2027</a> und den <a href="https://www.sozialversicherung.gv.at/cdscontent/?contentid=10007.912177">SV-Richtwerten</a> für einen bestehenden Job.';
// ── Teilzeit ─────────────────────────────────────────────────
{
  const FULL = 38.5;
  const gross25 = Math.round(3500 * 25 / FULL * 100) / 100;
  const salaries = [2500, 3000, 3500, 4000, 5000];
  const hours = [15, 20, 25, 30, 32, FULL];
  const rows = hours.map((h) => [
    h === FULL ? `${num(h, 1)} h (Vollzeit)` : `${h} h`,
    ...salaries.map((g) => eur(at(Math.round(g * h / FULL * 100) / 100, true).netMonthly)),
  ]);
  const full = at(3500, true), part = at(2800, true);
  const gross40 = 3200, to30 = (gross40 / 40) * 30, a = at(gross40, true), b = at(to30, true);
  const old = at(2800, true, String(PREV));
  write('arbeitszeit/teilzeitrechner.html', `<h2>Teilzeit-Netto ${YEAR} nach Stunden</h2>
      <p>Wie viel netto pro Monat bleibt bei 15, 20, 25, 30 oder 32 Wochenstunden? Die Spalten zeigen dein <strong>Vollzeit-Brutto bei 38,5 Stunden</strong>.</p>
      ${table(['Wochenstunden', ...salaries.map((g) => `${eur(g)} brutto`)], rows)}
      <p class="help">Netto pro regulärem Monat. Das 13. und 14. Gehalt kommen dazu. ${basis} Familienbonus Plus und Pendlerpauschale sind nicht eingerechnet.</p>

      <h2>Von 40 auf 30 Stunden: ein Beispiel</h2>
      <p>Wer bei ${eur(gross40)} brutto von 40 auf 30 Stunden reduziert, verdient ${eur(to30)} brutto. Netto sinkt der Monatsbezug ${YEAR} von <strong>${eur(a.netMonthly)}</strong> auf <strong>${eur(b.netMonthly)}</strong>, also um ${pct((1 - b.netMonthly / a.netMonthly) * 100)} bei 25 % weniger Arbeitszeit.</p>

      <h2>Lohnt sich Teilzeit?</h2>
      <p>Das neue Brutto ergibt sich aus bisherigem Monatsbrutto × neuen Wochenstunden ÷ bisherigen Wochenstunden. Bei 3.500 € und 38,5 Stunden sind das für 25 Stunden ${eur(gross25, 2)} brutto und rund ${eur(at(gross25, true).netMonthly)} netto. Wie stark sich das Netto ändert, hängt von der Steuerstufe und den Sozialversicherungsbeiträgen ab.</p>

      <h3>Beispiel: von 100 % auf 80 %</h3>
      <p>Bei 3.500 € brutto im Monat (Vollzeit) bleiben ${YEAR} rund <strong>${eur(full.netMonthly, 2)} netto</strong>. Reduzierst du auf 80 % (2.800 € brutto), sind es <strong>${eur(part.netMonthly, 2)} netto</strong> (${PREV}: ${eur(old.netMonthly, 2)}). Das Brutto sinkt um 20 %, das Netto nur um <strong>${pct((1 - part.netMonthly / full.netMonthly) * 100)}</strong>. Aufs Jahr gerechnet, inklusive 13. und 14. Gehalt, sinkt dein Netto von ${eur(full.totalNetYear)} auf ${eur(part.totalNetYear)} (−${pct((1 - part.totalNetYear / full.totalNetYear) * 100)}). Bei gleich langen Arbeitstagen kannst du zum Beispiel von fünf auf vier Tage wechseln.</p>`);
}

// ── Stundenlohn ──────────────────────────────────────────────
{
  const month = (h) => (h * 52) / 12;
  const hoursRows = [10, 15, 20, 25, 30, 32, 35, 38.5, 40].map((h) => [
    `${num(h, h % 1 ? 1 : 0)} h`, `${num(month(h), 1)} h`, `${num(h * 52)} h`,
  ]);
  const rateRows = [12, 13, 14, 15, 16, 18, 20, 22, 25, 30].map((r) => {
    const g = r * month(38.5), c = at(g, true);
    return [eur(r, 2), eur(g), eur(c.netMonthly), eur(r * month(30)), eur(r * month(20))];
  });
  const salaryRows = [2000, 2200, 2500, 2800, 3000, 3500, 4000, 4500, 5000].map((g) => [
    eur(g), eur(g / month(38.5), 2), eur(g / month(40), 2), eur(g / month(30), 2),
  ]);
  write('arbeitszeit/stundenlohn-rechner.html', `<h2>Wie viele Stunden hat ein Monat?</h2>
      <p>Bei 38,5 Wochenstunden sind es im Schnitt <strong>${num(month(38.5), 1)} Stunden pro Monat</strong>, bei 40 Stunden ${num(month(40), 1)}, bei 30 Stunden ${num(month(30), 1)}. Gerechnet wird mit Wochenstunden × 52 ÷ 12.</p>
      ${table(['Wochenstunden', 'Stunden pro Monat', 'Stunden pro Jahr'], hoursRows)}

      <h2>Stundenlohn in Monatsgehalt umrechnen (${YEAR})</h2>
      ${table(['Stundenlohn brutto', 'Brutto/Monat (38,5 h)', 'Netto/Monat (38,5 h)', 'Brutto/Monat (30 h)', 'Brutto/Monat (20 h)'], rateRows)}
      <p class="help">Netto eines regulären Monats bei 14 Gehältern. ${basis}</p>

      <h2>Monatsgehalt in Stundenlohn umrechnen</h2>
      <p>Bei 3.000 € brutto und 38,5 Wochenstunden sind es ${eur(3000 / month(38.5), 2)} pro Stunde ohne Sonderzahlungen. Mit zwei zusätzlichen Monatsgehältern steigt der Jahresdurchschnitt auf ${eur(3000 * 14 / (38.5 * 52), 2)} pro Stunde. Die Tabelle zeigt den Grundlohn ohne Sonderzahlungen.</p>
      ${table(['Brutto/Monat', 'Stundenlohn (38,5 h)', 'Stundenlohn (40 h)', 'Stundenlohn (30 h)'], salaryRows)}`);
}

// § 46 VBG / § 18 LVG, pädagogischer Dienst, 01.07.2026 bis 31.07.2027.
{
  const pd = [3636.4, 4138.2, 4641.2, 5144.3, 5647.6, 6150.9, 6461.6];
  const monthly = g => eur(at(g, true).netMonthly, 2);
  assert.equal(monthly(pd[0]), '2.549,34 €');
  write('finanzen/gehalt/lehrer-gehalt-netto.html', `<h2>Volksschullehrer in Österreich: Wie viel bleibt netto?</h2>
      <p>Bei Vollzeit in Stufe 1 sind es von Jänner bis Juli 2027 <strong>${eur(pd[0], 2)} brutto</strong> und im Standardmodell etwa <strong>${monthly(pd[0])} netto</strong> pro regulärem Monat. Bei 75 % Beschäftigung sind es ${eur(pd[0] * .75, 2)} brutto und rund ${monthly(pd[0] * .75)} netto.</p>
      <h3>Lehrergehalt 2027 nach Stufe (Schema pd)</h3>
      ${table(['Stufe', 'Brutto/Monat', 'Netto ca.'], pd.map((g,i) => [i+1, eur(g,2), monthly(g)]))}
      <p class="help">Ohne Zulagen, Pendlerpauschale und Familienbonus. Die Nettobeträge sind ASVG-Schätzungen für einen bestehenden Job, keine individuelle Abrechnung nach Dienstrecht.</p>`);
}
