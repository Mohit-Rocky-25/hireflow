// ============================================================
// Pathways data status (owner decision, 17 Dec 2026).
//
// The 3 statutory rule sets were created by a seed script (scripts/pathways/seed-govt-rules.mjs) that
// wrote its own "official page" text instead of fetching real pages, so the UI must not call them
// verified. The 20 campus programs made the same way were removed on 23 Dec 2026: no figure of theirs
// was ever confirmed.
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

/** Income tax, EPF and labour rules used by the Offer Evaluator. */
export const STATUTORY_RULES_VERIFIED = false;

export const STATUTORY_RULES_NOTE =
  'Most new-regime income-tax figures are confirmed on incometax.gov.in (look for the Confirmed tag). The EPF and gratuity figures could not be checked automatically because those government sites block automated checks. Treat the result as an estimate and confirm with a tax professional or your employer’s HR.';

/** Whether a piece of evidence has been verified: the fact itself was confirmed live, or its whole data set was. */
export function isEvidenceVerified(subjectId: string | undefined, rowId?: string): boolean {
  if (confirmationFor(rowId)?.status === 'confirmed') return true;
  return !!subjectId?.startsWith('govt-') && STATUTORY_RULES_VERIFIED;
}
