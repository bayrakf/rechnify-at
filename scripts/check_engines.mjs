// Regression check for the shared net-pay engines.
// Run: node scripts/check_engines.mjs   — fails loudly if a value drifts.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const inputs = {
  grossMonthly: { valueAsNumber: 36000 }, salaryMode: { value: 'jahr' }, simulatePartTime: { checked: true },
  hoursCurrent: { valueAsNumber: 40 }, hoursTarget: { valueAsNumber: 20 }, partTimeResultBox: {},
  result: { classList: { add: name => assert.equal(name, 'hidden') } },
};
const [estimate, salary] = new Function('document', readFileSync(new URL('../assets/js/de-engine.js', import.meta.url), 'utf8')
  + '; return [estimatePayDE, calculateSalaryDE];')({ getElementById: id => inputs[id] });
const de = g => estimate(g, '1', false, '2026');
const at = new Function(readFileSync(new URL('../assets/js/at-engine.js', import.meta.url), 'utf8') + '; return calcTaxes;')();

const near = (x, y, msg) => assert.ok(Math.abs(x - y) < 0.01, `${msg}: ${x.toFixed(2)} != ${y}`);
// DE 2026, Steuerklasse 1, kinderlos: Minijob, Uebergangsbereich, regulär
near(de(500).netMonthly, 482.00, 'DE 500 Minijob');
near(de(1500).svMonthly, 279.31, 'DE 1500 SV Uebergangsbereich');
near(de(1500).netMonthly, 1207.27, 'DE 1500 netto');
near(de(1999.99).agSvMonthly, de(2000).agSvMonthly, 'DE AG-SV stetig an 2000');
near(de(3000).netMonthly, 2054.42, 'DE 3000 netto');
// DE 2027, vorläufiger Lohnsteuertarif 2026 und neue SV-Grenzen
near(estimate(633).netMonthly, 610.21, 'DE 2027 Minijobgrenze');
near(estimate(1500).svMonthly, 275.89, 'DE 2027 Midijob SV');
near(estimate(1500).netMonthly, 1210.11, 'DE 2027 Midijob netto');
near(estimate(9000).svMonthly, 1648.91, 'DE 2027 beide Beitragsgrenzen');
near(estimate(1999.99).agSvMonthly, estimate(2000).agSvMonthly, 'DE 2027 AG-SV stetig an 2000');
near(salary().netMonthly, 1210.11, 'DE 2027 Jahresbrutto 36000 bei halber Arbeitszeit');
inputs.hoursTarget.valueAsNumber = 0;
assert.equal(salary(), null, 'Keine Berechnung bei ungültigen Stunden');
inputs.hoursTarget.valueAsNumber = 42;
assert.equal(salary().grossMonthly, 3150);
assert.match(inputs.partTimeResultBox.textContent, /\+\d/, 'Aufstockung erhöht das Netto');
// AT 2026, 14 Gehälter (Geringfuegigkeit, AV-Staffel, regulär)
near(at(500, true, '2026').netMonthly, 500.00, 'AT 500 geringfuegig');
near(at(2000, true, '2026').netMonthly, 1627.26, 'AT 2000 netto');
near(at(3000, true, '2026').netMonthly, 2174.08, 'AT 3000 netto');
near(at(5000, true, '2026').netMonthly, 3216.37, 'AT 5000 netto');
// AT 2027, bestehendes Dienstverhaeltnis (Standard der Rechner)
near(at(2000, true).netMonthly, 1625.38, 'AT 2027 2000 netto');
near(at(3000, true).netMonthly, 2184.36, 'AT 2027 3000 netto');
near(at(3500, true).netMonthly, 2471.11, 'AT 2027 3500 netto');
near(at(5000, true).netMonthly, 3233.53, 'AT 2027 5000 netto');
near(at(3636.4, true).netMonthly, 2549.34, 'AT 2027 Beispiel Lehrergehalt');
assert.ok(at(2400, true, '2027-neu').netMonthly < at(2400, true).netMonthly, 'AT 2027 AV bei Neueintritt');
console.log('ok');
