// ============================================================
// Pathways data status (owner decision, 17 Dec 2026).
//
// The 20 campus programs and the 3 statutory rule sets were created by seed
// scripts (scripts/pathways/seed-*.mjs) that wrote their own "official page"
// text and fetch-log entries instead of fetching real pages. Their figures were
// never confirmed on an official page, so the UI must not call them verified or
// show their snippets as quotes.
//
// Flip a flag to true only when that data has been rebuilt from pages that were
// actually fetched (real fetch log, cached text from the live page).
//
// Individual facts can be confirmed before that: scripts/pathways/confirm-facts.ts fetches
// the official pages live and writes facts/confirmations.generated.json. A fact listed there
// as "confirmed" shows the page's own quote. "differs" goes to the review report only.
// ============================================================

import confirmationsFile from './facts/confirmations.generated.json';

export interface FactConfirmation {
  status: 'confirmed' | 'differs' | 'not_stated' | 'page_unavailable' | 'skipped';
  url?: string;
  quote?: string;
  pageValue?: string;
  checkedOn: string;
}

const CONFIRMATIONS = (confirmationsFile as { rows: Record<string, FactConfirmation> }).rows;

/** What the latest live check found for one fact, if it was checked. */
export function confirmationFor(rowId: string | undefined): FactConfirmation | undefined {
  return rowId ? CONFIRMATIONS[rowId] : undefined;
}

/** Campus program facts: cutoffs, backlogs, gaps, stages, bonds, stipends. */
export const CAMPUS_FACTS_VERIFIED = false;

/** Income tax, EPF and labour rules used by the Offer Evaluator. */
export const STATUTORY_RULES_VERIFIED = false;

export const CAMPUS_FACTS_NOTE =
  'These campus figures have not been confirmed on the companies’ own pages yet. Check with your placement cell or the company’s campus notice before you rely on a cutoff, stipend or bond.';

export const STATUTORY_RULES_NOTE =
  'Most new-regime income-tax figures are confirmed on incometax.gov.in (look for the Confirmed tag). The EPF and gratuity figures could not be checked automatically because those government sites block automated checks. Treat the result as an estimate and confirm with a tax professional or your employer’s HR.';

/** Whether a piece of evidence has been verified: the fact itself was confirmed live, or its whole data set was. */
export function isEvidenceVerified(subjectId: string | undefined, rowId?: string): boolean {
  if (confirmationFor(rowId)?.status === 'confirmed') return true;
  if (subjectId?.startsWith('govt-')) return STATUTORY_RULES_VERIFIED;
  return CAMPUS_FACTS_VERIFIED;
}
