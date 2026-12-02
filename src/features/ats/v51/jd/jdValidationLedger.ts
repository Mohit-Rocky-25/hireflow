// ============================================================
// HireFlow V5.1 P0 — Phase 5: Independent JD Validation Ledger
// Stage A (Primary) -> Stage B (Selective Review) -> Stage C (Deterministic Source Gate)
// Deterministic source validation is the final authority; majority voting is never used.
// ============================================================

import {
  CanonicalJdLedger,
  JdValidationReport,
  JdValidationReportSchema,
  SourceDocumentRecord,
  ValidationStatus,
} from '../types';

export type SelectiveJdReviewFn = (
  jdSource: SourceDocumentRecord,
  ledger: CanonicalJdLedger
) => { additionalMissingClauses?: string[]; flaggedPriorityConflicts?: string[] };

/**
 * Runs deterministic Stage C source validation on a CanonicalJdLedger.
 * Rejects any requirement whose source_quote is not grounded in the original JD
 * or violates KB_SUGGESTION / responsibility-conversion invariants.
 */
export function validateCanonicalJdLedger(
  jdSource: SourceDocumentRecord,
  ledger: CanonicalJdLedger,
  selectiveReview?: SelectiveJdReviewFn
): { validatedLedger: CanonicalJdLedger; report: JdValidationReport } {
  const unsupportedAdditions: string[] = [];
  const priorityConflicts: string[] = [];
  const booleanConflicts: string[] = [];
  const unmappedTerminology: string[] = [];
  const duplicateRequirements: string[] = [];
  const missingRequirements: string[] = [];

  const seenReqIds = new Set<string>();
  const seenScoreableSkills = new Set<string>();
  const normalizedSource = jdSource.extractedText;
  const maxChar = normalizedSource.length;

  const hasUnresolvedOrAmbiguous = ledger.requirements.some(
    r => r.validation_status === 'AMBIGUOUS' || r.logical_operator === 'UNRESOLVED'
  );

  let stageBInvoked = false;
  if (hasUnresolvedOrAmbiguous && selectiveReview) {
    stageBInvoked = true;
    const review = selectiveReview(jdSource, ledger);
    if (review.additionalMissingClauses) {
      missingRequirements.push(...review.additionalMissingClauses);
    }
    if (review.flaggedPriorityConflicts) {
      priorityConflicts.push(...review.flaggedPriorityConflicts);
    }
  }

  const updatedRequirements = ledger.requirements.map(req => {
    const cloned = { ...req };

    // 1. Duplicate ID check
    if (seenReqIds.has(cloned.requirement_id)) {
      duplicateRequirements.push(cloned.requirement_id);
      cloned.validation_status = 'REJECTED';
      cloned.scoreable = false;
      return cloned;
    }
    seenReqIds.add(cloned.requirement_id);

    // 2. Exact source quotation check
    const quoteInSource =
      cloned.source_quote.length > 0 && normalizedSource.includes(cloned.source_quote);
    if (!quoteInSource) {
      unsupportedAdditions.push(
        `${cloned.requirement_id}: source_quote not found verbatim in JD ("${cloned.source_quote}")`
      );
      cloned.validation_status = 'REJECTED';
      cloned.scoreable = false;
      return cloned;
    }

    // 3. Valid source location bounds
    const loc = cloned.source_location;
    if (
      loc.documentId !== jdSource.documentId ||
      loc.charStart < 0 ||
      loc.charEnd > maxChar ||
      loc.charStart > loc.charEnd ||
      loc.lineStart < 1 ||
      loc.lineEnd < loc.lineStart
    ) {
      unsupportedAdditions.push(`${cloned.requirement_id}: invalid source_location span`);
      cloned.validation_status = 'REJECTED';
      cloned.scoreable = false;
      return cloned;
    }

    // 4. KB_SUGGESTION must never independently become scoreable
    if (cloned.derivation_type === 'KB_SUGGESTION' && cloned.scoreable) {
      unsupportedAdditions.push(`${cloned.requirement_id}: KB_SUGGESTION cannot be scoreable`);
      cloned.validation_status = 'REJECTED';
      cloned.scoreable = false;
      return cloned;
    }

    // 5. Responsibilities / contextual info must never be mandatory scoreable skills
    if (
      (cloned.requirement_category === 'RESPONSIBILITY' ||
        cloned.requirement_category === 'DELIVERABLE' ||
        cloned.requirement_category === 'CONTEXTUAL_INFORMATION' ||
        cloned.requirement_category === 'WORK_CONDITION') &&
      (cloned.requirement_priority === 'MANDATORY' || cloned.scoreable)
    ) {
      priorityConflicts.push(
        `${cloned.requirement_id}: non-skill category ${cloned.requirement_category} cannot be MANDATORY/scoreable`
      );
      cloned.validation_status = 'REJECTED';
      cloned.scoreable = false;
      return cloned;
    }

    // 6. Boolean / unresolved check
    if (cloned.logical_operator === 'UNRESOLVED' || cloned.validation_status === 'AMBIGUOUS') {
      booleanConflicts.push(`${cloned.requirement_id}: ${cloned.raw_skill_phrase}`);
      cloned.scoreable = false;
    }

    // 7. Duplicate scoreable skill check
    if (cloned.scoreable && cloned.requirement_category === 'SKILL') {
      if (seenScoreableSkills.has(cloned.canonical_skill_id)) {
        duplicateRequirements.push(`${cloned.requirement_id} (${cloned.canonical_skill_id})`);
        cloned.validation_status = 'REJECTED';
        cloned.scoreable = false;
        return cloned;
      }
      seenScoreableSkills.add(cloned.canonical_skill_id);
    }

    // 8. Track unmapped provisional terminology
    if (cloned.is_provisional_concept) {
      unmappedTerminology.push(cloned.raw_skill_phrase);
    }

    return cloned;
  });

  const validatedCount = updatedRequirements.filter(r => r.validation_status === 'VALIDATED').length;
  const stageCPassed =
    unsupportedAdditions.length === 0 &&
    priorityConflicts.length === 0 &&
    duplicateRequirements.length === 0;

  let overallStatus: ValidationStatus = 'VALIDATED';
  if (!stageCPassed) {
    overallStatus = 'REJECTED';
  } else if (booleanConflicts.length > 0) {
    overallStatus = 'AMBIGUOUS';
  } else if (unmappedTerminology.length > 0) {
    overallStatus = 'NEEDS_REVIEW';
  }

  const report: JdValidationReport = JdValidationReportSchema.parse({
    jd_document_id: jdSource.documentId,
    jd_hash: jdSource.documentHash,
    explicit_source_clauses: jdSource.paragraphLocations.length,
    extracted_clauses: updatedRequirements.length,
    validated_requirements: validatedCount,
    missing_requirements: missingRequirements,
    unsupported_additions: unsupportedAdditions,
    priority_conflicts: priorityConflicts,
    boolean_conflicts: booleanConflicts,
    unmapped_terminology: unmappedTerminology,
    duplicate_requirements: duplicateRequirements,
    stage_a_complete: true,
    stage_b_review_invoked: stageBInvoked,
    stage_c_passed: stageCPassed,
    overall_status: overallStatus,
  });

  return {
    validatedLedger: {
      ...ledger,
      requirements: updatedRequirements,
    },
    report,
  };
}
