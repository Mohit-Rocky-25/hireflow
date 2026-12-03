// ============================================================
// HireFlow V5.1 P0 — Unified Orchestrator
// Chains Phases 1–12 in strict dependency order:
// SourceDocumentLedger -> CanonicalJdLedger -> Stage C Validation ->
// ResumeFactLedger -> CentralMatchingLedger -> MetricOutcomeLedger ->
// EvaluationIntegrityController -> ScoringAuthorizationGate ->
// GatedLearningPath & TruthGatedRewrites -> EvaluationVersionPin.
// ============================================================

export * from './types';
export * from './source/sourceDocumentLedger';
export * from './jd/requirementLogicEngine';
export * from './jd/canonicalJdLedger';
export * from './jd/jdValidationLedger';
export * from './jd/requirementEvaluator';
export * from './knowledge/knowledgeGovernance';
export * from './knowledge/knowledgePackLoader';
export * from './knowledge/domainKnowledgePacks';
export * from './knowledge/relationshipPolicy';
export * from './resume/resumeFactLedger';
export * from './matching/matchingLedger';
export * from './metrics/v51MetricExtractor';
export * from './metrics/metricOutcomeLedger';
export * from './adapters/domainEvidenceAdapters';
export * from './proficiency/proficiencyProfiles';
export * from './proficiency/proficiencyEvaluationEngine';
export * from './allocation/evidenceAllocationEngine';
export * from './report/normalizedCompetencyReport';
export * from './integrity/integrityController';
export * from './integrity/claimIntegrityEngine';
export * from './scoring/scoringAuthorizationGate';
export * from './scoring/v51ShadowScorer';
export * from './recommendations/gatedRecommendations';
export * from './versioning/evaluationSnapshot';

import {
  CandidateCompetencyReport,
  CanonicalJdLedger,
  CentralMatchingLedger,
  ClaimIntegrityReport,
  DomainEvidenceReport,
  EvidenceAllocationReport,
  EvaluationVersionPin,
  JdValidationReport,
  MetricLedgerRecord,
  NormalizedCompetencyReport,
  RequirementEvaluationReport,
  ResumeFactLedger,
  ScoringGateDecision,
  SourceDocumentRecord,
  V51ShadowScoreResult,
} from './types';
import { ingestSourceDocument } from './source/sourceDocumentLedger';
import { buildCanonicalJdLedger } from './jd/canonicalJdLedger';
import { SelectiveJdReviewFn, validateCanonicalJdLedger } from './jd/jdValidationLedger';
import {
  getDefaultKnowledgeGovernanceRegistry,
  KnowledgeGovernanceRegistry,
} from './knowledge/knowledgeGovernance';
import { buildResumeFactLedger } from './resume/resumeFactLedger';
import { buildCentralMatchingLedger } from './matching/matchingLedger';
import { buildMetricOutcomeLedger } from './metrics/metricOutcomeLedger';
import { runDomainEvidenceOrchestrator } from './adapters/domainEvidenceAdapters';
import { evaluateCandidateCompetencies } from './proficiency/proficiencyEvaluationEngine';
import { evaluateRequirementsAgainstCompetencies } from './jd/requirementEvaluator';
import {
  buildPreScoringAllocationPlan,
  reconcileAllocationWithScoreTrace,
} from './allocation/evidenceAllocationEngine';
import { buildNormalizedCompetencyReport } from './report/normalizedCompetencyReport';
import {
  EvaluationIntegrityController,
  IntegrityControllerResult,
} from './integrity/integrityController';
import {
  DiscrepancyResolutionOverride,
  runClaimIntegrityAnalysis,
} from './integrity/claimIntegrityEngine';
import { authorizeScoringInputs } from './scoring/scoringAuthorizationGate';
import { computeV51ShadowScore } from './scoring/v51ShadowScorer';
import {
  buildGatedLearningPath,
  buildTruthGatedRewrites,
  GatedLearningPath,
  TruthGatedRewrite,
} from './recommendations/gatedRecommendations';
import {
  buildEvaluationVersionPin,
  JdSnapshotStore,
} from './versioning/evaluationSnapshot';

export interface V51EvaluationInput {
  jdText: string;
  resumeText: string;
  jdFileName?: string;
  resumeFileName?: string;
  evaluationId?: string;
  candidateId?: string;
  candidateProfileId?: string | null;
  candidateProfileDisplayName?: string | null;
  sessionUserId?: string | null;
  kb?: KnowledgeGovernanceRegistry;
  jdSnapshotStore?: JdSnapshotStore;
  selectiveJdReview?: SelectiveJdReviewFn;
  reportStatusesByReqId?: Record<string, string>;
  learningPathReqIds?: string[];
  previousJdSnapshotHash?: { jdHash: string; ledgerId: string; reqIds: string[] };
  candidateRewrites?: Array<{ evidence_id: string; proposed_text: string }>;
  discrepancyResolutions?: readonly DiscrepancyResolutionOverride[];
}

export interface V51EvaluationResult {
  evaluationId: string;
  versionPin: EvaluationVersionPin;
  jdSource: SourceDocumentRecord;
  resumeSource: SourceDocumentRecord;
  jdLedger: CanonicalJdLedger;
  jdCacheHit: boolean;
  jdValidation: JdValidationReport;
  resumeLedger: ResumeFactLedger;
  claimIntegrity: ClaimIntegrityReport;
  matchingLedger: CentralMatchingLedger;
  metricLedger: MetricLedgerRecord[];
  domainEvidence: DomainEvidenceReport;
  competencyAssessment: CandidateCompetencyReport;
  requirementEvaluation: RequirementEvaluationReport;
  evidenceAllocation: EvidenceAllocationReport;
  normalizedReport: NormalizedCompetencyReport;
  integrityResult: IntegrityControllerResult;
  scoringGate: ScoringGateDecision;
  shadowScore: V51ShadowScoreResult;
  learningPath: GatedLearningPath;
  rewrites: TruthGatedRewrite[];
}

export function runV51Evaluation(input: V51EvaluationInput): V51EvaluationResult {
  const kb = input.kb || getDefaultKnowledgeGovernanceRegistry();
  const jdSource = ingestSourceDocument(input.jdText, {
    documentKind: 'jd',
    fileName: input.jdFileName,
  });
  const resumeSource = ingestSourceDocument(input.resumeText, {
    documentKind: 'resume',
    fileName: input.resumeFileName,
  });

  const evaluationId =
    input.evaluationId || `eval_${jdSource.documentHash}_${resumeSource.documentHash}`;

  const versionPin = buildEvaluationVersionPin({
    evaluationId,
    jdSource,
    resumeSource,
    kbVersion: kb.getVersion(),
  });

  // Candidate-independent JD extraction + caching
  let rawJdLedger: CanonicalJdLedger;
  let jdCacheHit = false;
  if (input.jdSnapshotStore) {
    const cached = input.jdSnapshotStore.getOrBuild(jdSource, kb.getVersion(), () =>
      buildCanonicalJdLedger(jdSource, kb)
    );
    rawJdLedger = cached.ledger;
    jdCacheHit = cached.cacheHit;
  } else {
    rawJdLedger = buildCanonicalJdLedger(jdSource, kb);
  }

  // Stage C deterministic JD validation
  const { validatedLedger: jdLedger, report: jdValidation } = validateCanonicalJdLedger(
    jdSource,
    rawJdLedger,
    input.selectiveJdReview
  );

  // Independent Resume Fact & Evidence Ledger (JD-independent, governed by unified KB)
  const resumeLedger = buildResumeFactLedger(resumeSource, {
    candidateId: input.candidateId,
    candidateProfileId: input.candidateProfileId ?? null,
    evaluationId,
    kb,
  });

  // Module 3: JD-Independent Claim Intelligence, Scoped Discrepancy Detection & Evidence Disposition
  const claimIntegrity = runClaimIntegrityAnalysis(resumeLedger, {
    evaluationId,
    resolutions: input.discrepancyResolutions,
  });

  // Central Matching Ledger (consumes centralized EvidenceDisposition policy)
  const matchingLedger = buildCentralMatchingLedger(jdLedger, resumeLedger, kb, claimIntegrity);

  // Metric & Outcome Ledger (Module 4: JD-independent)
  const metricLedger = buildMetricOutcomeLedger(resumeLedger, {
    evaluationId,
    documentId: resumeSource.documentId,
    claimIntegrity,
  });

  // Domain Evidence Adapters (Module 5: JD-independent)
  const domainEvidence = runDomainEvidenceOrchestrator({
    resumeLedger,
    kb,
    claimIntegrity,
    evaluationId,
  });

  // Multidimensional Proficiency Evaluation (Module 6: JD-independent, shadow-only)
  const competencyAssessment = evaluateCandidateCompetencies({
    resumeLedger,
    claimIntegrity,
    metricLedger,
    domainEvidence,
    kb,
    evaluationId,
  });

  // Module 7: Requirement-to-Competency Evaluation
  const requirementEvaluation = evaluateRequirementsAgainstCompetencies({
    jdLedger,
    competencyReport: competencyAssessment,
    resumeLedger,
    claimIntegrity,
    kb,
    evaluationId,
  });

  // Active Evaluation Integrity Controller
  const controller = new EvaluationIntegrityController();
  const integrityResult = controller.runReconciliation({
    evaluationId,
    jdSource,
    resumeSource,
    jdLedger,
    jdValidation,
    resumeLedger,
    matchingLedger,
    metricLedger,
    kb,
    claimIntegrity,
    reportStatusesByReqId: input.reportStatusesByReqId,
    learningPathReqIds: input.learningPathReqIds,
    previousJdSnapshotHash: input.previousJdSnapshotHash,
  });

  // Scoring Authorization Gate
  const scoringGate = authorizeScoringInputs({
    evaluationId,
    jdLedger,
    matchingLedger,
    integrityResult,
  });

  // Module 8 (Phase 1): Pre-scoring authoritative evidence allocation plan
  const preScoringAllocationPlan = buildPreScoringAllocationPlan({
    jdLedger,
    resumeLedger,
    claimIntegrity,
    metricLedger,
    domainEvidence,
    competencyReport: competencyAssessment,
    requirementEvaluation,
    matchingLedger,
    evaluationId,
  });

  // Shadow Scorer (Model A & Model B, strictly shadow-only)
  const shadowScore = computeV51ShadowScore({
    jdSource,
    resumeSource,
    jdLedger,
    matchingLedger,
    resumeLedger,
    metricLedger,
    integrityResult,
    scoringGate,
    claimIntegrity,
    preScoringAllocationPlan,
  });

  // Module 8 (Phase 2): Reconcile pre-scoring allocation plan with ScoreTrace
  const evidenceAllocation = reconcileAllocationWithScoreTrace(
    preScoringAllocationPlan,
    shadowScore
  );

  // Learning Path & Truth-Gated Rewrites
  const learningPath = buildGatedLearningPath(jdLedger, matchingLedger, kb);
  const rewrites = buildTruthGatedRewrites(resumeLedger, input.candidateRewrites);

  // Module 9: Authoritative NormalizedCompetencyReport
  const normalizedReport = buildNormalizedCompetencyReport({
    evaluationId,
    jdSource,
    resumeSource,
    jdLedger,
    resumeLedger,
    claimIntegrity,
    metricLedger,
    domainEvidence,
    competencyReport: competencyAssessment,
    requirementEvaluation,
    evidenceAllocation,
    integrityResult,
    scoringGate,
    shadowScore,
    kb,
    candidateProfileId: input.candidateProfileId ?? null,
    candidateProfileDisplayName: input.candidateProfileDisplayName ?? null,
    sessionUserId: input.sessionUserId ?? null,
  });

  return {
    evaluationId,
    versionPin,
    jdSource,
    resumeSource,
    jdLedger,
    jdCacheHit,
    jdValidation,
    resumeLedger,
    claimIntegrity,
    matchingLedger,
    metricLedger,
    domainEvidence,
    competencyAssessment,
    requirementEvaluation,
    evidenceAllocation,
    normalizedReport,
    integrityResult,
    scoringGate,
    shadowScore,
    learningPath,
    rewrites,
  };
}
