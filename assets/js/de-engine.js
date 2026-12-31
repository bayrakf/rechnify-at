function est2026(x) {
  x = Math.floor(x);
  if (x <= 12348) return 0;
  if (x <= 17799) {
    const y = (x - 12348) / 10000;
    return Math.floor((914.51 * y + 1400) * y);
  }
  if (x <= 69878) {
    const z = (x - 17799) / 10000;
    return Math.floor((173.10 * z + 2397) * z + 1034.87);
  }
  if (x <= 277825) {
    return Math.floor(0.42 * x - 11135.63);
  }
  return Math.floor(0.45 * x - 19470.38);
}

// Deutschland: BMF-Schreiben vom 04.12.2026 zur Übergangsregelung ab Januar 2027.
// Nach dem endgültigen Programmablaufplan 2027 Tarif und Vorsorgepauschale prüfen.
function estimatePayDE(grossMonthly, taxClass = '1', churchTaxInput = false, year = '2027') {
  const is2027 = year === '2027';

  grossMonthly = Math.max(0, grossMonthly || 0);
  const grossYearly = grossMonthly * 12;

  // Beitragsbemessungsgrenzen: 2026 (5.812,50 / 8.450) vs. 2027 beschlossen (6.375 / 8.850)
  const kvCap = is2027 ? 6375.00 : 5812.50;
  const rvCap = is2027 ? 8850.00 : 8450.00;
  const miniLimit = is2027 ? 633 : 603;
  const span = 2000 - miniLimit;
  const kvBase = Math.min(grossMonthly, kvCap);
  const rvBase = Math.min(grossMonthly, rvCap);
  // Uebergangsbereich (Midijob bis 2.000 EUR): reduzierte AN-Bemessung, § 20 Abs. 2a SGB IV
  const anBase = grossMonthly > miniLimit && grossMonthly < 2000 ? (grossMonthly - miniLimit) * 2000 / span : grossMonthly;
  const kvAn = Math.min(anBase, kvCap), rvAn = Math.min(anBase, rvCap);
  // Minijob (603 bzw. 633 EUR): AN nur 3,6 % RV-Aufstockung, Lohnsteuer pauschal durch AG
  const mini = grossMonthly > 0 && grossMonthly <= miniLimit;

  // AN-Sozialabgaben (Standardmodell, kinderlos, außerhalb Sachsens):
  // KV: 14,6% + 2,9% durchschn. Zusatzbeitrag (AN: 7,3% + 1,45% = 8,75%)
  // PV: 3,6% + 0,6% Kinderlosenzuschlag ab 23 J. (AN: 1,8% + 0,6% = 2,40%)
  // RV: 18,6% (AN: 9,30%)
  // AV: 2,6% (AN: 1,30%)
  const kv = mini ? 0 : kvAn * 0.0875;
  const pv = mini ? 0 : kvAn * 0.0240;
  const rv = mini ? grossMonthly * 0.036 : rvAn * 0.0930;
  const av = mini ? 0 : rvAn * 0.0130;
  const svMonthly = kv + pv + rv + av;

  // Zu versteuerndes Einkommen (zvE) ermitteln
  // Vorsorgepauschale 2026 (§ 39b Abs. 2 S. 5 Nr. 3 EStG): RV voll, KV (ermaessigt 14,0% + Zusatz) + PV,
  // AV nur soweit KV+PV+AV 1.900 € nicht uebersteigen
  const kvPv = (kvAn * 0.0845 + pv) * 12;
  const vsp = (rv * 12) + kvPv + Math.max(0, Math.min(av * 12, 1900 - kvPv));
  const anp = 1230; // Arbeitnehmer-Pauschbetrag (Werbungskosten)
  const sap = taxClass === '3' ? 72 : 36; // Sonderausgaben-Pauschbetrag

  const zve = Math.max(0, Math.floor(grossYearly - anp - sap - vsp));

  // Einkommensteuer nach Steuerklasse (§ 32a EStG 2026)
  let taxYearly = 0;
  if (taxClass === '3') {
    taxYearly = 2 * est2026(zve / 2);
  } else if (taxClass === '5') {
    taxYearly = Math.floor(est2026(zve + 12348) * 1.32);
  } else {
    taxYearly = est2026(zve);
  }

  // Solidaritätszuschlag (Freigrenze 20.350 € bei Kl. 1/4, 40.700 € bei Kl. 3)
  const soliThreshold = taxClass === '3' ? 40700 : 20350;
  let soliYearly = 0;
  if (taxYearly > soliThreshold) {
    soliYearly = Math.min(taxYearly * 0.055, (taxYearly - soliThreshold) * 0.119);
  }

  const taxMonthly = mini ? 0 : Math.round((taxYearly + soliYearly) / 12 * 100) / 100;
  const churchTaxMonthly = churchTaxInput && !mini ? Math.round(taxYearly * 0.09 / 12 * 100) / 100 : 0;

  const netMonthly = grossMonthly - svMonthly - taxMonthly - churchTaxMonthly;
  const deductions = svMonthly + taxMonthly + churchTaxMonthly;

  // Arbeitgeber-Kosten (AG-Anteil ca. 21% zzgl. Umlagen)
  const agKv = kvBase * 0.0875;
  const agPv = kvBase * 0.0180;
  const agRv = rvBase * 0.0930;
  const agAv = rvBase * 0.0130;
  const agUmlagen = grossMonthly * 0.0120;
  // AG: Minijob pauschal 13 % KV + 15 % RV + 2 % Steuer; Uebergangsbereich: 42,3 % auf Gesamt-BE (Faktor F = 28 / 42,3) minus AN-Anteil
  const F = 28 / 42.3;
  const agSvMonthly = agUmlagen + (mini ? grossMonthly * 0.30
    : grossMonthly > miniLimit && grossMonthly < 2000 ? 0.423 * (F * miniLimit + (2000 / span - miniLimit / span * F) * (grossMonthly - miniLimit)) - 0.2115 * anBase
    : agKv + agPv + agRv + agAv);
  const agCostMonthly = grossMonthly + agSvMonthly;
  const agCostYear = agCostMonthly * 12;

  return { netMonthly, deductions, taxMonthly, churchTaxMonthly, svMonthly, grossMonthly, agSvMonthly, agCostMonthly, agCostYear };
}

function calcTaxesDE(grossMonthly) {
  const taxClass = document.getElementById('taxClass')?.value || '1';
  const churchTax = document.getElementById('churchTax')?.value === 'ja';
  const year = document.getElementById('taxYear')?.value || '2027';
  return estimatePayDE(grossMonthly, taxClass, churchTax, year);
}

// Monats- und Jahresgehalt sowie die Gehaltsbeispiele nutzen denselben Stundenvergleich.
function calculateSalaryDE() {
  const input = id => document.getElementById(id);
  const gross = input('grossMonthly').valueAsNumber;
  const base = input('salaryMode')?.value === 'jahr' ? gross / 12 : gross;
  const partTime = input('simulatePartTime').checked;
  const before = input('hoursCurrent').valueAsNumber;
  const after = input('hoursTarget').valueAsNumber;
  if (!(base > 0) || (partTime && !(before >= 1 && before <= 60 && after >= 1 && after <= 60))) {
    input('result').classList.add('hidden');
    return null;
  }

  const target = partTime ? Math.round(base * after / before * 100) / 100 : base;
  const result = calcTaxesDE(target);
  const summary = input('partTimeResultBox');
  summary.textContent = '';
  if (partTime) {
    const delta = result.netMonthly - calcTaxesDE(base).netMonthly;
    const currency = {style: 'currency', currency: 'EUR'};
    const diff = delta.toLocaleString('de-DE', {...currency, signDisplay: 'exceptZero'});
    summary.textContent = `Bei ${after} statt ${before} Wochenstunden beträgt dein neues Brutto ${target.toLocaleString('de-DE', currency)}. Netto-Differenz pro Monat: ${diff}.`;
  }
  return result;
}
