// ============================================================
// Statutory values the Offer Evaluator uses directly (checked 17 Dec 2026).
//
// EPF wage ceiling: raised from ₹15,000 to ₹25,000 a month by Notification
// S.O. 5109(E) under the Code on Social Security, 2020, effective 17 Sep 2026
// (Cabinet decision, PIB release of 16 Sep 2026; pmindia.gov.in news update
// "Cabinet approves enhancement of EPFO wage ceiling from Rs.15,000 to
// Rs.25,000 per month"). The ledger rule in facts/rules.generated.ts still holds
// the old ₹15,000 until the Pathways data is rebuilt from fetched pages.
// ============================================================

export const EPF_RATE = 0.12;
export const EPF_WAGE_CEILING_MONTHLY = 25_000;
export const EPF_WAGE_CEILING_EFFECTIVE = '2026-09-17';
export const EPF_WAGE_CEILING_SOURCE =
  'https://www.pmindia.gov.in/en/latest-news/cabinet-approves-enhancement-of-epfo-wage-ceiling-from-rs-15000-to-rs-25000-per-month/';

/** Employer (and employee) EPF a month when contributions are capped at the statutory ceiling. */
export const EPF_MONTHLY_CAP = Math.round(EPF_WAGE_CEILING_MONTHLY * EPF_RATE); // ₹3,000
