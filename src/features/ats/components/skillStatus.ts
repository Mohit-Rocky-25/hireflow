// What the Skills tab says about each skill, kept apart from the tab so the downloaded report says the same.
import type { EvidenceQuote, SkillResult } from '../engine/types';
import type { ClaimSupportStatus, ValidatedCitation } from '../engine/citationModel';

export function findMatchingCitation(evidence: EvidenceQuote, citations?: ValidatedCitation[]): ValidatedCitation | undefined {
  if (!citations || citations.length === 0) return undefined;

  const quoteTrimmed = (evidence.quote || '').trim();
  const evidenceId = (evidence as any).evidenceId as string | undefined;

  // 1. Exact or enclosing char offset match with overlapping quotation text
  const byOffsets = citations.find((c) => {
    const cq = (c.originalQuotation || '').trim();
    const hasValidOffsets =
      typeof evidence.charStart === 'number' &&
      typeof evidence.charEnd === 'number' &&
      evidence.charEnd > evidence.charStart &&
      typeof c.charStart === 'number' &&
      typeof c.charEnd === 'number' &&
      c.charEnd > c.charStart;
    if (!hasValidOffsets) return false;
    const offsetsMatch =
      (c.charStart === evidence.charStart && c.charEnd === evidence.charEnd) ||
      (c.charStart <= evidence.charStart && c.charEnd >= evidence.charEnd) ||
      (evidence.charStart <= c.charStart && evidence.charEnd >= c.charEnd);
    if (!offsetsMatch) return false;
    return cq === quoteTrimmed || (quoteTrimmed.length > 0 && cq.includes(quoteTrimmed)) || (cq.length > 0 && quoteTrimmed.includes(cq));
  });
  if (byOffsets) return byOffsets;

  // 2. Evidence ID match
  if (evidenceId) {
    const byId = citations.find((c) => c.evidenceId === evidenceId);
    if (byId) return byId;
  }

  // 3. Direct or substring quotation match
  return citations.find((c) => {
    const cq = (c.originalQuotation || '').trim();
    if (!cq || !quoteTrimmed) return false;
    return cq === quoteTrimmed || cq.includes(quoteTrimmed) || quoteTrimmed.includes(cq);
  });
}

export type ClaimTone = 'good' | 'warn' | 'quiet' | 'bad';

export function claimSupportLabel(status: ClaimSupportStatus): { label: string; tone: ClaimTone } {
  switch (status) {
    case 'DIRECTLY_SUPPORTED':
      return { label: 'Directly supported', tone: 'good' };
    case 'CONTEXTUALLY_SUPPORTED':
      return { label: 'Supported in context', tone: 'good' };
    case 'PARTIALLY_SUPPORTED':
      return { label: 'Partly supported', tone: 'warn' };
    case 'RELATED_ONLY':
      return { label: 'Related only', tone: 'quiet' };
    case 'CONTRADICTED':
      return { label: 'CONTRADICTED', tone: 'bad' };
    case 'AMBIGUOUS':
      return { label: 'AMBIGUOUS', tone: 'warn' };
    case 'NOT_SUPPORTED':
    default:
      return { label: 'Not supported', tone: 'bad' };
  }
}

export function formatMetaToken(value?: string): string | null {
  if (!value || value === 'UNKNOWN') return null;
  return value.replace(/_/g, ' ');
}

export type SkillStatusKey =
  | 'satisfied'
  | 'partial'
  | 'non_equivalent'
  | 'contradicted'
  | 'ambiguous'
  | 'not_demonstrated'
  | 'proven'
  | 'strongly_supported'
  | 'partially_supported'
  | 'claimed_only'
  | 'inferred'
  | 'related'
  | 'missing';

export const SKILL_STATUS_TEXT: Record<SkillStatusKey, string> = {
  satisfied: 'Satisfied',
  partial: 'Partial',
  non_equivalent: '↔ Non-Equivalent',
  contradicted: 'Contradicted',
  ambiguous: 'Ambiguous',
  not_demonstrated: 'Missing',
  proven: 'Demonstrated',
  strongly_supported: 'Supported',
  partially_supported: 'Partial',
  claimed_only: 'Claimed',
  inferred: 'Inferred',
  related: '↔ Related',
  missing: 'Missing',
};

/** The status badge the Skills tab shows for one skill. */
export function skillStatusKey(skill: SkillResult): SkillStatusKey {
  const m = skill.matchResult;
  if (m) {
    switch (m.status) {
      case 'SATISFIED':
        return 'satisfied';
      case 'PARTIALLY_SATISFIED':
        return 'partial';
      case 'RELATED_BUT_NOT_EQUIVALENT':
        return 'non_equivalent';
      case 'CONTRADICTED':
        return 'contradicted';
      case 'AMBIGUOUS':
        return 'ambiguous';
      case 'NOT_DEMONSTRATED':
        return 'not_demonstrated';
    }
  }
  const ev: string =
    (skill as any).evidenceStatus ||
    (skill.status === 'verified'
      ? skill.evidence && skill.evidence.some((e) => e.hasMetric)
        ? 'proven'
        : 'strongly_supported'
      : skill.status === 'weak'
        ? 'claimed_only'
        : (skill as any).isSubstituteMatch
          ? 'related'
          : 'missing');
  return (['proven', 'strongly_supported', 'partially_supported', 'claimed_only', 'inferred', 'related'] as const).includes(ev as never)
    ? (ev as SkillStatusKey)
    : 'missing';
}

/** What the evidence cell says when no line was found. */
export function noEvidenceText(skill: SkillResult): string {
  return skill.matchResult?.status === 'CONTRADICTED'
    ? 'Contradicted or negated in resume context'
    : skill.matchResult?.status === 'RELATED_BUT_NOT_EQUIVALENT'
      ? 'Related technology found, but not equivalent to requirement'
      : 'No text evidence found in resume';
}
