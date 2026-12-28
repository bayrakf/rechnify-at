/* AT Netto-Engine (Angestellte/Arbeiter) – einzige Quelle für alle AT-Rechner.
   Werte 2026 und 2027 (BGBl. II 260/2026, HBGL/AV laut ÖGK).
   Nach Änderungen: node scripts/check_engines.mjs, dann die build_*-Skripte. */
/* Amtliche Quellen:
    - SV-Werte + AV-Staffelung: sozialversicherung.gv.at (2027: vorläufig laut ÖGK)
    - Tarifstufen / VAB: § 33 EStG, BGBl. II 260/2026
    - Sonderzahlungen: § 67 EStG (Freibetrag 620, Freigrenze 2026: 2.615, 2027: 2.675) */
const AT2026 = {
  bbgMonthly: 6930,      // Hoechstbeitragsgrundlage monatlich
  vabYearly: 496,       // Verkehrsabsetzbetrag
  szFreibetrag: 620,       // Paragraf 67 Abs 1 Freibetrag
  szFreigrenze: 2615,      // Paragraf 67 Abs 1 Freigrenze (Bagatellgrenze) 2026
  // Versichertenanteile ohne Arbeitslosenversicherung:
  svLaufendBase: 0.1512,   // KV 3,87 + PV 10,25 + AK 0,50 + WF 0,50
  svSonderBase: 0.1412,   // KV 3,87 + PV 10,25 (AK + WF entfallen bei SZ)
  // Progressiver Tarif: [Obergrenze, Satz]
  brackets: [
    [13539, 0.00],
    [21992, 0.20],
    [36458, 0.30],
    [70365, 0.40],
    [104859, 0.48],
    [1000000, 0.50],
    [Infinity, 0.55]
  ],
  // Feste Saetze fuer sonstige Bezuege innerhalb des Jahressechstels
  szBrackets: [
    [24380, 0.06],
    [25000, 0.27],
    [33333, 0.3575]
  ]
};

const AT2027 = {
  bbgMonthly: 7410,      // Hoechstbeitragsgrundlage 2027 (inkl. Sonderanhebung)
  vabYearly: 508,        // Verkehrsabsetzbetrag 2027
  szFreibetrag: 620,
  szFreigrenze: 2675,    // BGBl. II 260/2026
  svLaufendBase: 0.1512,
  svSonderBase: 0.1412,
  brackets: [
    [13846, 0.00],
    [22491, 0.20],
    [37285, 0.30],
    [71960, 0.40],
    [107236, 0.48],
    [1000000, 0.50],
    [Infinity, 0.55]
  ],
  szBrackets: AT2026.szBrackets
};

/* Versichertenanteil am AV-Beitrag ist bei geringem Einkommen gestaffelt.
   2027 greift die neue schrittweise Abschaffung (Bestand vs. Neueintritt). */
function avRate(monthlyBase, yearMode = '2027-bestand') {
  if (yearMode === '2027-neu') {
    if (monthlyBase <= 2327) return 0.0100;
    if (monthlyBase <= 2539) return 0.0200;
    return 0.0295;
  }
  if (yearMode === '2027-bestand') {
    if (monthlyBase <= 2327) return 0.0050;
    if (monthlyBase <= 2539) return 0.0150;
    if (monthlyBase <= 2751) return 0.0250;
    return 0.0295;
  }
  if (monthlyBase <= 2225) return 0.0000;
  if (monthlyBase <= 2427) return 0.0100;
  if (monthlyBase <= 2630) return 0.0200;
  return 0.0295;
}

/* Progressive Steuer auf ein Jahreseinkommen */
function tariffTax(taxableYearly, C = AT2026) {
  if (taxableYearly <= 0) return 0;
  let tax = 0, lower = 0;
  for (const [upper, rate] of C.brackets) {
    if (taxableYearly <= lower) break;
    const slice = Math.min(taxableYearly, upper) - lower;
    if (slice > 0) tax += slice * rate;
    lower = upper;
  }
  return tax;
}

function calcTaxes(grossMonthly, hasSonder, yearMode = '2027-bestand') {
  const C = (yearMode === '2027-bestand' || yearMode === '2027-neu') ? AT2027 : AT2026;
  grossMonthly = Math.max(0, grossMonthly || 0);

  const av = avRate(grossMonthly, yearMode);
  const isGf = grossMonthly <= 551.10;
  const svRateLaufend = isGf ? 0 : (C.svLaufendBase + av);
  const svRateSonder = isGf ? 0 : (C.svSonderBase + av);

  // ── Laufende Bezuege ────────────────────────────────────────
  const svBase = Math.min(grossMonthly, C.bbgMonthly);
  const svMonthly = svBase * svRateLaufend;

  // § 16 Abs. 3 EStG: Pauschbetrag für Werbungskosten 132 € jährlich
  const taxBaseYearly = Math.max(0, (grossMonthly - svMonthly) * 12 - 132);
  let taxMonthly = (tariffTax(taxBaseYearly, C) - C.vabYearly) / 12;
  if (taxMonthly < 0) taxMonthly = 0;

  const netMonthly = grossMonthly - svMonthly - taxMonthly;

  // ── Sonderzahlungen (13./14.) ───────────────────────────────
  let grossSonder = 0, svSonder = 0, taxSonder = 0, netSonder = 0;

  if (hasSonder) {
    grossSonder = grossMonthly;
    svSonder = Math.min(grossSonder, C.bbgMonthly) * svRateSonder;

    // Jahressechstel = zwei durchschnittliche Monatsbezuege
    const jahressechstel = grossMonthly * 2;

    // Bagatellregelung: liegt das Jahressechstel unter der Freigrenze,
    // unterbleibt die Besteuerung der sonstigen Bezuege zur Gaenze.
    if (jahressechstel > C.szFreigrenze) {
      let base = (grossSonder - svSonder) * 2 - C.szFreibetrag;
      let taxYear = 0;
      for (const [width, rate] of C.szBrackets) {
        if (base <= 0) break;
        const slice = Math.min(base, width);
        taxYear += slice * rate;
        base -= slice;
      }
      if (base > 0) taxYear += base * 0.50; // Rest nach Tarif (Naeherung)
      taxSonder = Math.max(0, taxYear / 2);
    }

    netSonder = grossSonder - svSonder - taxSonder;
  }

  // ── Jahreswerte ─────────────────────────────────────────────
  const totalGrossYear = (grossMonthly * 12) + (grossSonder * 2);
  const totalSvYear = (svMonthly * 12) + (svSonder * 2);
  const totalTaxYear = (taxMonthly * 12) + (taxSonder * 2);
  const totalNetYear = totalGrossYear - totalSvYear - totalTaxYear;

  // ── Dienstgeberkosten (Naeherung) ───────────────────────────
  const svDgMonthly = Math.min(grossMonthly, C.bbgMonthly) * 0.2103;
  const otherLnkMonthly = grossMonthly * 0.0859;
  const totalLnkMonthly = svDgMonthly + otherLnkMonthly;

  let totalLnkSonder = 0;
  if (hasSonder) {
    const svDgSonder = Math.min(grossMonthly, C.bbgMonthly) * 0.2053;
    totalLnkSonder = (svDgSonder + grossMonthly * 0.0859) * 2;
  }

  const lnkYearly = (totalLnkMonthly * 12) + totalLnkSonder;
  const totalCostYearly = totalGrossYear + lnkYearly;

  return {
    netMonthly, netSonder, svMonthly, taxMonthly, svRateLaufend,
    totalGrossYear, totalSvYear, totalTaxYear, totalNetYear,
    lnkYearly, totalCostYearly
  };
}
