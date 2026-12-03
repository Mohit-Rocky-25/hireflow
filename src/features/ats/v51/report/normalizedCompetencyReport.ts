// ============================================================
// HireFlow V5.1 — Module 9: Candidate Identity & NormalizedCompetencyReport
// Enforces strict 5-identity separation (document_id, parsed_candidate_identity,
// candidate_profile_id, evaluation_id, session_user_id), referential integrity,
// and deterministic serialization of the authoritative NormalizedCompetencyReport.
// ============================================================

import {
  CandidateCompetencyReport,
  CanonicalJdLedger,
  ClaimIntegrityReport,
  DomainEvidenceReport,
  EvidenceAllocationReport,
  MetricLedgerRecord,
  NormalizedCompetencyItem,
  NormalizedCompetencyReport,
  NormalizedCompetencyReportSchema,
  RequirementEvaluationReport,
  ResumeFactLedger,
  ScoringGateDecision,
  SourceDocumentRecord,
  V51ShadowScoreResult,
} from '../types';
import { IntegrityControllerResult } from '../integrity/integrityController';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';
import { computeDeterministicHash } from '../source/sourceDocumentLedger';
import { METRIC_INTELLIGENCE_VERSION } from '../metrics/metricOutcomeLedger';
import { DOMAIN_ORCHESTRATOR_VERSION } from '../adapters/domainEvidenceAdapters';
import { REQUIREMENT_EVALUATOR_VERSION } from '../jd/requirementEvaluator';
import { ALLOCATION_POLICY_VERSION } from '../allocation/evidenceAllocationEngine';
import { CLAIM_INTEGRITY_VERSION } from '../integrity/claimIntegrityEngine';

export const NORMALIZED_REPORT_SCHEMA_VERSION = 'v5.1.9-normalized-report';

export interface BuildNormalizedReportInput {
  evaluationId: string;
  jdSource: SourceDocumentRecord;
  resumeSource: SourceDocumentRecord;
  jdLedger: CanonicalJdLedger;
  resumeLedger: ResumeFactLedger;
  claimIntegrity: ClaimIntegrityReport;
  metricLedger: readonly MetricLedgerRecord[];
  domainEvidence: DomainEvidenceReport;
  competencyReport: CandidateCompetencyReport;
  requirementEvaluation: RequirementEvaluationReport;
  evidenceAllocation: EvidenceAllocationReport;
  integrityResult: IntegrityControllerResult;
  scoringGate: ScoringGateDecision;
  shadowScore: V51ShadowScoreResult;
  kb: KnowledgeGovernanceRegistry;
  candidateProfileId?: string | null;
  candidateProfileDisplayName?: string | null;
  sessionUserId?: string | null;
}

export function buildNormalizedCompetencyReport(
  input: BuildNormalizedReportInput
): NormalizedCompetencyReport {
  const candidateId = input.resumeLedger.candidate_id;
  const evaluationId = input.evaluationId;

  // Strict 5-identity separation:
  // 1. document_id (resumeSource.documentId)
  // 2. parsed_candidate_identity (extracted from resume, never overrides selected profile)
  // 3. candidate_profile_id (authoritative explicit profile binding only, else null)
  // 4. evaluation_id (immutable evaluation run/snapshot ID)
  // 5. session_user_id (authenticated session user, never replaces candidate identity)
  const candidateProfileId =
    input.candidateProfileId && input.candidateProfileId.trim().length > 0
      ? input.candidateProfileId.trim()
      : input.resumeLedger.candidate_profile_id ?? null;

  const sessionUserId =
    input.sessionUserId && input.sessionUserId.trim().length > 0
      ? input.sessionUserId.trim()
      : null;

  const rawParsedName = input.resumeLedger.candidate_name?.trim() || '';
  const lowerParsed = rawParsedName.toLowerCase();
  const parsedName =
    rawParsedName.length > 0 &&
    lowerParsed !== 'unknown_candidate' &&
    lowerParsed !== 'unknown candidate' &&
    lowerParsed !== 'redacted'
      ? rawParsedName
      : null;

  const identityConflicts = [...input.resumeLedger.identity_conflicts];
  if (
    candidateProfileId &&
    input.candidateProfileDisplayName &&
    parsedName &&
    input.candidateProfileDisplayName.trim().toLowerCase() !== parsedName.toLowerCase()
  ) {
    identityConflicts.push(
      `Selected profile display name ("${input.candidateProfileDisplayName.trim()}") differs from parsed resume name ("${parsedName}").`
    );
  }

  const hasProfileMismatchConflict = Boolean(
    candidateProfileId &&
      input.candidateProfileDisplayName &&
      parsedName &&
      input.candidateProfileDisplayName.trim().toLowerCase() !== parsedName.toLowerCase()
  );

  const identityResolutionStatus = hasProfileMismatchConflict
    ? 'AMBIGUOUS'
    : !parsedName
      ? 'REDACTED_OR_MISSING'
      : identityConflicts.length > 0
        ? 'AMBIGUOUS'
        : input.resumeLedger.identity_resolution_status || 'RESOLVED';

  // Referential integrity sets within this candidate & evaluation snapshot
  const validEvidenceIds = new Set(
    input.resumeLedger.evidence.filter(e => e.candidate_id === candidateId).map(e => e.evidence_id)
  );
  const validWorkUnitIds = new Set(
    (input.resumeLedger.work_units || []).filter(w => w.candidate_id === candidateId).map(w => w.work_unit_id)
  );
  const validMetricIds = new Set(
    input.metricLedger.filter(m => m.candidate_id === candidateId).map(m => m.metric_id)
  );
  const validSignalIds = new Set(
    input.domainEvidence.signals.filter(s => s.candidate_id === candidateId).map(s => s.signal_id)
  );
  const validAllocationIds = new Set(
    input.evidenceAllocation.allocations
      .filter(a => a.candidate_id === candidateId && a.evaluation_id === evaluationId)
      .map(a => a.allocation_id)
  );

  // Validate foreign references in CompetencyAssessments & RequirementAssessments
  for (const a of input.competencyReport.assessments) {
    if (a.candidate_id !== candidateId) {
      throw new Error(`Cross-candidate competency assessment rejected: expected "${candidateId}", got "${a.candidate_id}".`);
    }
    for (const eid of a.supporting_evidence_ids) {
      if (!validEvidenceIds.has(eid)) {
        throw new Error(`Broken supporting_evidence_id "${eid}" in competency assessment for "${a.canonical_skill_id}".`);
      }
    }
    for (const sid of a.supporting_domain_signal_ids) {
      if (!validSignalIds.has(sid)) {
        throw new Error(`Broken supporting_domain_signal_id "${sid}" in competency assessment for "${a.canonical_skill_id}".`);
      }
    }
  }

  for (const r of input.requirementEvaluation.assessments) {
    if (r.candidate_id !== candidateId) {
      throw new Error(`Cross-candidate requirement assessment rejected: expected "${candidateId}", got "${r.candidate_id}".`);
    }
    for (const eid of r.evidence_references) {
      if (!validEvidenceIds.has(eid)) {
        throw new Error(`Broken evidence_reference "${eid}" in requirement assessment "${r.requirement_id}".`);
      }
    }
  }

  const profileVersions: Record<string, string> = {};
  const competencyInventory: NormalizedCompetencyItem[] = input.competencyReport.assessments.map(a => {
    if (a.proficiency_profile_id && a.proficiency_profile_version) {
      profileVersions[a.proficiency_profile_id] = a.proficiency_profile_version;
    }
    const skillMeta = input.kb.getCanonicalSkillById(a.canonical_skill_id);
    const evIdSet = new Set(a.supporting_evidence_ids);
    const metricRefs = input.metricLedger
      .filter(m => m.candidate_id === candidateId && evIdSet.has(m.source_evidence_id) && validMetricIds.has(m.metric_id))
      .map(m => m.metric_id);

    return {
      canonical_skill_id: a.canonical_skill_id,
      canonical_name: skillMeta?.canonical || a.canonical_skill_id,
      domain: skillMeta?.domain || 'unknown',
      skill_family: skillMeta?.skillFamily || 'unknown',
      assessment_state: a.assessment_state,
      assessed_tier_id: a.assessed_tier_id,
      profile_available: a.assessment_state !== 'PROFILE_UNAVAILABLE',
      supported_facets: a.facet_assessments.filter(f => f.satisfied).map(f => f.facet_id),
      satisfied_anchors: a.satisfied_anchors.map(x => x.anchor_id),
      missing_anchors: a.missing_anchors.map(x => x.anchor_id),
      conflicted_anchors: a.conflicted_anchors.map(x => x.anchor_id),
      limitations: a.limitations,
      evidence_references: a.supporting_evidence_ids.filter(id => validEvidenceIds.has(id)),
      work_unit_references: a.work_unit_references.filter(id => validWorkUnitIds.has(id)),
      metric_references: metricRefs,
      domain_signal_references: a.supporting_domain_signal_ids.filter(id => validSignalIds.has(id)),
      credibility_separation: a.credibility_separation,
    };
  });

  const missingReqs = input.requirementEvaluation.assessments
    .filter(r => r.outcome === 'NOT_DEMONSTRATED' || r.outcome === 'CONFLICTED')
    .map(r => r.requirement_id);
  const unresolvedReqs = input.requirementEvaluation.assessments
    .filter(r => r.outcome === 'UNRESOLVED')
    .map(r => r.requirement_id);

  const unresolvedEvIds = input.resumeLedger.evidence
    .filter(e => e.quote_validity === 'UNVERIFIED')
    .map(e => e.evidence_id);

  const integrityStatus: 'CLEAN' | 'WARNINGS' | 'BLOCKED' = !input.scoringGate.authorized
    ? 'BLOCKED'
    : input.integrityResult.discrepancies.length > 0 || identityConflicts.length > 0
      ? 'WARNINGS'
      : 'CLEAN';

  const snapshotHash = computeDeterministicHash(
    `${evaluationId}|${input.resumeSource.documentHash}|${input.jdSource.documentHash}|${candidateProfileId || 'null'}|${input.kb.getVersion()}`
  );

  return NormalizedCompetencyReportSchema.parse({
    report_id: `report_${snapshotHash}`,
    schema_version: NORMALIZED_REPORT_SCHEMA_VERSION,
    document_id: input.resumeSource.documentId,
    parsed_candidate_identity: {
      candidate_name: parsedName,
      resolution_status: identityResolutionStatus,
      conflicts: identityConflicts,
    },
    candidate_profile_id: candidateProfileId,
    evaluation_id: evaluationId,
    session_user_id: sessionUserId,
    snapshot_hash: snapshotHash,
    provenance: {
      jd_document_id: input.jdSource.documentId,
      jd_hash: input.jdSource.documentHash,
      resume_hash: input.resumeSource.documentHash,
      kb_version: input.kb.getVersion(),
      proficiency_profile_versions: profileVersions,
      metric_intelligence_version: METRIC_INTELLIGENCE_VERSION,
      domain_adapter_version: DOMAIN_ORCHESTRATOR_VERSION,
      requirement_evaluator_version: REQUIREMENT_EVALUATOR_VERSION,
      allocation_policy_version: ALLOCATION_POLICY_VERSION,
      claim_integrity_version: CLAIM_INTEGRITY_VERSION,
    },
    competency_inventory: competencyInventory,
    jd_evaluation: {
      jd_document_id: input.jdLedger.jd_document_id,
      requirement_assessments: input.requirementEvaluation.assessments,
      boolean_group_results: input.evidenceAllocation.requirement_aggregations,
      allocation_references: Array.from(validAllocationIds),
      missing_requirements: missingReqs,
      unresolved_requirements: unresolvedReqs,
    },
    integrity_and_confidence: {
      evaluation_integrity_status: integrityStatus,
      confidence_classification: input.shadowScore.evaluation_confidence,
      parsing_limitations: input.resumeSource.extractionDiagnostics?.reason_codes || [],
      unresolved_evidence_ids: unresolvedEvIds,
      identity_resolution_status: identityResolutionStatus,
      identity_conflicts: identityConflicts,
      evaluation_warnings: input.integrityResult.discrepancies.map(
        d => `${d.detector_id}: ${d.actual_state}`
      ),
    },
    experimental_scoring: {
      designation: 'HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED',
      model_a_score: input.shadowScore.model_a.final_score,
      model_b_score: input.shadowScore.model_b.final_score,
      score_trace_count: input.shadowScore.score_trace.length,
      trace_reconciled: input.evidenceAllocation.diagnostics.trace_reconciled,
    },
  });
}

export function serializeNormalizedReportDeterministic(
  report: NormalizedCompetencyReport
): string {
  const sortKeys = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sortKeys);
    if (val && typeof val === 'object') {
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(val as Record<string, unknown>).sort()) {
        sorted[k] = sortKeys((val as Record<string, unknown>)[k]);
      }
      return sorted;
    }
    return val;
  };
  return JSON.stringify(sortKeys(report));
}
