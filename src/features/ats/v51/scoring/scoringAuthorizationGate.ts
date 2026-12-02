// ============================================================
// HireFlow V5.1 P0 — Phase 10: Scoring Authorization Gate
// Consumes authorized records only, blocks critical JD corruption,
// excludes noncritical unresolved records with warnings, and preserves
// existing 40/25/20/15 pillar weights.
// ============================================================

import {
  CanonicalJdLedger,
  CentralMatchingLedger,
  ScoringGateDecision,
  ScoringGateDecisionSchema,
  ScoringIntegrityRecord,
} from '../types';
import { IntegrityControllerResult } from '../integrity/integrityController';

export const PRESERVED_PILLAR_WEIGHTS = {
  hardSkills: 0.4 as const,
  evidenceQuality: 0.25 as const,
  fresherReadiness: 0.2 as const,
  formatSafety: 0.15 as const,
};

/**
 * Evaluates whether an evaluation is authorized to enter final scoring,
 * producing an auditable ScoringIntegrityRecord for every JD requirement.
 */
export function authorizeScoringInputs(params: {
  evaluationId: string;
  jdLedger: CanonicalJdLedger;
  matchingLedger: CentralMatchingLedger;
  integrityResult: IntegrityControllerResult;
}): ScoringGateDecision {
  const { evaluationId, jdLedger, matchingLedger, integrityResult } = params;
  const blockedReasons: string[] = [];
  const warnings: string[] = [];
  const authorizedReqIds: string[] = [];
  const excludedReqIds: string[] = [];
  const records: ScoringIntegrityRecord[] = [];

  if (integrityResult.criticalBlocked) {
    for (const d of integrityResult.discrepancies) {
      if (d.scoring_impact === 'BLOCK_SCORING') {
        blockedReasons.push(`[${d.detector_id}] ${d.actual_state}`);
      }
    }
  }

  for (const d of integrityResult.discrepancies) {
    if (d.scoring_impact !== 'BLOCK_SCORING' && d.scoring_impact !== 'NONE') {
      warnings.push(`[${d.detector_id}] ${d.actual_state}`);
    }
  }

  const matchByReqId = new Map(matchingLedger.records.map(m => [m.requirement_id, m]));

  for (const req of jdLedger.requirements) {
    const match = matchByReqId.get(req.requirement_id);
    const exclusionReasons: string[] = [];
    const adjustments: ScoringIntegrityRecord['adjustments'] = [];
    const deductions: ScoringIntegrityRecord['deductions'] = [];

    if (integrityResult.criticalBlocked) {
      exclusionReasons.push('Evaluation blocked by critical integrity discrepancy.');
      excludedReqIds.push(req.requirement_id);
      records.push({
        requirement_id: req.requirement_id,
        parent_group: req.parent_requirement_id || req.group_id,
        candidate_evidence_ids: match?.evidence_id ? [match.evidence_id] : [],
        requirement_weight: req.requirement_priority === 'MANDATORY' ? 4 : 2,
        raw_contribution: 0,
        adjustments,
        deductions,
        exclusion_reasons: exclusionReasons,
        final_reconciliation: 'BLOCKED',
      });
      continue;
    }

    if (req.validation_status === 'REJECTED') {
      exclusionReasons.push('Requirement rejected by Stage C source validation.');
    } else if (req.validation_status === 'AMBIGUOUS' || req.logical_operator === 'UNRESOLVED') {
      exclusionReasons.push('Ambiguous compound expression; excluded without candidate penalty.');
      warnings.push(`Excluded ambiguous requirement ${req.requirement_id}: "${req.raw_skill_phrase}"`);
    } else if (req.validation_status === 'NEEDS_REVIEW' || req.validation_status === 'INCOMPLETE') {
      exclusionReasons.push(`Unreviewed requirement (${req.validation_status}); cannot be authorized for scoring.`);
      warnings.push(`Excluded unreviewed requirement ${req.requirement_id}: "${req.raw_skill_phrase}"`);
    } else if (req.parent_requirement_id !== null && !req.scoreable) {
      exclusionReasons.push(`Child of PARENT_CHILD group (${req.parent_requirement_id}); scored via parent aggregate.`);
    } else if (!req.scoreable) {
      exclusionReasons.push(`Non-scoreable requirement category: ${req.requirement_category}.`);
    } else if (!match || match.scoring_eligibility !== 'ELIGIBLE') {
      exclusionReasons.push(`Match not scoring-eligible (${match?.scoring_eligibility || 'NO_MATCH_RECORD'}).`);
    }

    if (exclusionReasons.length > 0) {
      excludedReqIds.push(req.requirement_id);
      records.push({
        requirement_id: req.requirement_id,
        parent_group: req.parent_requirement_id || req.group_id,
        candidate_evidence_ids: match?.evidence_id ? [match.evidence_id] : [],
        requirement_weight: 0,
        raw_contribution: 0,
        adjustments,
        deductions,
        exclusion_reasons: exclusionReasons,
        final_reconciliation: 'EXCLUDED',
      });
      continue;
    }

    // Authorized requirement (including legitimate NOT_DEMONSTRATED gaps!)
    const baseWeight = req.requirement_priority === 'MANDATORY' ? 4 : 2;
    const rawContribution = Number((baseWeight * (match?.evidence_quality ?? 0)).toFixed(3));

    if (match?.match_status === 'PARTIALLY_SATISFIED') {
      adjustments.push({
        label: 'Partial / Assisted Evidence Multiplier',
        delta: Number((rawContribution - baseWeight).toFixed(3)),
        reason: match.decision_reason,
      });
    } else if (match?.match_status === 'NOT_DEMONSTRATED') {
      deductions.push({
        label: 'Legitimate Candidate Gap',
        delta: -baseWeight,
        reason: 'Valid JD requirement has no supporting resume evidence.',
      });
    }

    authorizedReqIds.push(req.requirement_id);
    records.push({
      requirement_id: req.requirement_id,
      parent_group: req.parent_requirement_id || req.group_id,
      candidate_evidence_ids: match?.evidence_id ? [match.evidence_id] : [],
      requirement_weight: baseWeight,
      raw_contribution: rawContribution,
      adjustments,
      deductions,
      exclusion_reasons: [],
      final_reconciliation: 'AUTHORIZED',
    });
  }

  return ScoringGateDecisionSchema.parse({
    evaluation_id: evaluationId,
    authorized: !integrityResult.criticalBlocked,
    blocked_reasons: blockedReasons,
    warnings,
    authorized_requirement_ids: authorizedReqIds,
    excluded_requirement_ids: excludedReqIds,
    records,
    preserved_pillar_weights: PRESERVED_PILLAR_WEIGHTS,
  });
}
