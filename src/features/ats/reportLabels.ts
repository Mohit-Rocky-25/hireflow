// Shared wording for report labels used by the UI and every export (PDF, DOCX, Markdown).

/**
 * Quote validity alone. The engine's validationStatus folds claim support into it: AMBIGUOUS,
 * CONTEXT_MISMATCH and UNSUPPORTED_CLAIM are only assigned after the quote matched exactly, so the
 * quote itself is VERIFIED_EXACT and the judgement belongs in the Claim Support column.
 */
export function quoteValidityLabel(validationStatus: string | undefined): string {
  if (!validationStatus) return 'VERIFIED_EXACT';
  return ['AMBIGUOUS', 'CONTEXT_MISMATCH', 'UNSUPPORTED_CLAIM'].includes(validationStatus)
    ? 'VERIFIED_EXACT'
    : validationStatus;
}

/** Qualitative label for a fix-first item. Exports never print simulated score gains. */
export function fixGapLabel(type: string | undefined): string {
  if (type === 'missing_must_have') return 'Must-have gap';
  if (type === 'missing_preferred') return 'Preferred gap';
  if (type === 'weak_evidence') return 'Evidence gap';
  if (type === 'weak_bullet') return 'Wording fix';
  return 'Quality fix';
}
