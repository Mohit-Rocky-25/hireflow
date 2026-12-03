// ============================================================
// HireFlow V5.1 P0 — Phase 9: Active Evaluation Integrity Controller
// Registers all ledgers, tracks versions, runs all 4 discrepancy detector
// families, routes deterministic/manual reconciliation, and preserves
// an immutable audit trail.
// ============================================================

import {
  CanonicalJdLedger,
  CentralMatchingLedger,
  ClaimIntegrityReport,
  DiscrepancyDetectorFamily,
  DiscrepancyRecord,
  DiscrepancyRecordSchema,
  DiscrepancySeverity,
  JdValidationReport,
  MetricLedgerRecord,
  ResumeFactLedger,
  SourceDocumentRecord,
} from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';

export interface IntegrityAuditTrailEntry {
  timestamp: string;
  event: string;
  ledgerId: string;
  details: string;
}

export interface IntegrityCheckInput {
  evaluationId: string;
  jdSource: SourceDocumentRecord;
  resumeSource: SourceDocumentRecord;
  jdLedger: CanonicalJdLedger;
  jdValidation: JdValidationReport;
  resumeLedger: ResumeFactLedger;
  matchingLedger: CentralMatchingLedger;
  metricLedger: MetricLedgerRecord[];
  kb: KnowledgeGovernanceRegistry;
  claimIntegrity?: ClaimIntegrityReport;
  reportStatusesByReqId?: Record<string, string>; // Optional cross-check against final report
  learningPathReqIds?: string[]; // Optional cross-check against learning path
  previousJdSnapshotHash?: { jdHash: string; ledgerId: string; reqIds: string[] };
}

export interface IntegrityControllerResult {
  evaluationId: string;
  discrepancies: DiscrepancyRecord[];
  criticalBlocked: boolean;
  auditTrail: IntegrityAuditTrailEntry[];
  registeredLedgers: Record<string, string>;
}

export class EvaluationIntegrityController {
  private discrepancies: DiscrepancyRecord[] = [];
  private auditTrail: IntegrityAuditTrailEntry[] = [];
  private counter = 0;

  private recordAudit(event: string, ledgerId: string, details: string): void {
    this.auditTrail.push({
      timestamp: '1970-01-01T00:00:00.000Z',
      event,
      ledgerId,
      details,
    });
  }

  private addDiscrepancy(params: {
    evaluationId: string;
    detectorId: string;
    family: DiscrepancyDetectorFamily;
    severity: DiscrepancySeverity;
    type: string;
    sourceLedgerId: string;
    conflictingLedgerIds: string[];
    affectedRecordIds: string[];
    expected: string;
    actual: string;
    evidence: string;
    scoringImpact: DiscrepancyRecord['scoring_impact'];
    resolutionStatus?: DiscrepancyRecord['resolution_status'];
    resolutionAction?: string;
  }): void {
    const id = `disc_${++this.counter}`;
    const status =
      params.resolutionStatus ||
      (params.severity === 'CRITICAL'
        ? 'BLOCKED'
        : params.scoringImpact === 'EXCLUDE_RECORD'
          ? 'RESOLVED_DETERMINISTIC'
          : 'OPEN');

    this.discrepancies.push(
      DiscrepancyRecordSchema.parse({
        discrepancy_id: id,
        evaluation_id: params.evaluationId,
        detector_id: params.detectorId,
        detector_family: params.family,
        severity: params.severity,
        discrepancy_type: params.type,
        source_ledger_id: params.sourceLedgerId,
        conflicting_ledger_ids: params.conflictingLedgerIds,
        affected_record_ids: params.affectedRecordIds,
        expected_invariant: params.expected,
        actual_state: params.actual,
        supporting_evidence: params.evidence,
        resolution_status: status,
        resolution_action:
          params.resolutionAction ||
          (status === 'BLOCKED'
            ? 'Blocked downstream scoring until critical invariant is restored.'
            : 'Excluded affected record or flagged for audit.'),
        scoring_impact: params.scoringImpact,
        created_at: '1970-01-01T00:00:00.000Z',
        resolved_at: status === 'RESOLVED_DETERMINISTIC' ? '1970-01-01T00:00:00.000Z' : null,
      })
    );
  }

  runReconciliation(input: IntegrityCheckInput): IntegrityControllerResult {
    this.discrepancies = [];
    this.auditTrail = [];
    this.counter = 0;

    const registeredLedgers: Record<string, string> = {
      jdSource: `${input.jdSource.documentId}@${input.jdSource.parserVersion}`,
      resumeSource: `${input.resumeSource.documentId}@${input.resumeSource.parserVersion}`,
      jdLedger: `${input.jdLedger.ledger_id}@${input.jdLedger.version}`,
      resumeLedger: `${input.resumeLedger.ledger_id}@${input.resumeLedger.version}`,
      matchingLedger: `${input.matchingLedger.ledger_id}@${input.matchingLedger.version}`,
      kb: input.kb.getVersion(),
    };

    this.recordAudit('REGISTER_LEDGERS', input.evaluationId, JSON.stringify(registeredLedgers));

    // ========================================================
    // 1. JD SOURCE DETECTORS
    // ========================================================
    if (input.jdLedger.jd_hash !== input.jdSource.documentHash) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'JD_VERSION_MISMATCH',
        family: 'JD_SOURCE',
        severity: 'CRITICAL',
        type: 'JD Version / Hash Mismatch',
        sourceLedgerId: input.jdLedger.ledger_id,
        conflictingLedgerIds: [input.jdSource.documentId],
        affectedRecordIds: [input.jdLedger.ledger_id],
        expected: `jd_hash === ${input.jdSource.documentHash}`,
        actual: `jd_hash === ${input.jdLedger.jd_hash}`,
        evidence: 'Stale JD cache or cross-document hash mismatch detected.',
        scoringImpact: 'BLOCK_SCORING',
      });
    }

    for (const unsupported of input.jdValidation.unsupported_additions) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'UNSUPPORTED_REQUIREMENT',
        family: 'JD_SOURCE',
        severity: 'CRITICAL',
        type: 'Unsupported Requirement / KB Injection',
        sourceLedgerId: input.jdLedger.ledger_id,
        conflictingLedgerIds: [input.jdSource.documentId],
        affectedRecordIds: [unsupported.split(':')[0] || 'unknown'],
        expected: 'Every scoreable requirement must quote the original JD verbatim.',
        actual: unsupported,
        evidence: unsupported,
        scoringImpact: 'BLOCK_SCORING',
      });
    }

    for (const pConflict of input.jdValidation.priority_conflicts) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'PRIORITY_DRIFT',
        family: 'JD_SOURCE',
        severity: 'HIGH',
        type: 'Priority Drift / Responsibility Conversion',
        sourceLedgerId: input.jdLedger.ledger_id,
        conflictingLedgerIds: [input.jdSource.documentId],
        affectedRecordIds: [pConflict.split(':')[0] || 'unknown'],
        expected: 'Responsibilities and contextual sections must not be mandatory scoreable skills.',
        actual: pConflict,
        evidence: pConflict,
        scoringImpact: 'EXCLUDE_RECORD',
      });
    }

    for (const dup of input.jdValidation.duplicate_requirements) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'REQUIREMENT_DUPLICATION',
        family: 'JD_SOURCE',
        severity: 'MEDIUM',
        type: 'Requirement Duplication',
        sourceLedgerId: input.jdLedger.ledger_id,
        conflictingLedgerIds: [],
        affectedRecordIds: [dup],
        expected: 'Unique scoreable requirements per canonical skill.',
        actual: dup,
        evidence: dup,
        scoringImpact: 'EXCLUDE_RECORD',
      });
    }

    for (const boolConflict of input.jdValidation.boolean_conflicts) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'BOOLEAN_LOGIC_MISMATCH',
        family: 'JD_SOURCE',
        severity: 'MEDIUM',
        type: 'Ambiguous Compound Boolean Expression',
        sourceLedgerId: input.jdLedger.ledger_id,
        conflictingLedgerIds: [],
        affectedRecordIds: [boolConflict.split(':')[0] || 'unknown'],
        expected: 'Unambiguous grouping for compound AND/OR expressions.',
        actual: boolConflict,
        evidence: boolConflict,
        scoringImpact: 'EXCLUDE_RECORD',
      });
    }

    // ========================================================
    // 2. KNOWLEDGE BASE DETECTORS
    // ========================================================
    for (const rec of input.kb.getRecords()) {
      if (rec.relationship_type === 'ROLE_TYPICAL' && input.jdLedger.requirements.some(
        r => r.derivation_type === 'KB_SUGGESTION' && r.scoreable && r.canonical_skill_id === rec.canonical_skill_id
      )) {
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: 'KB_ROLE_SCOPE_CONFLICT',
          family: 'KNOWLEDGE_BASE',
          severity: 'CRITICAL',
          type: 'KB Role Scope Conflict / Requirement Injection',
          sourceLedgerId: input.jdLedger.ledger_id,
          conflictingLedgerIds: [rec.knowledge_id],
          affectedRecordIds: [rec.canonical_skill_id],
          expected: 'ROLE_TYPICAL KB records must never create scoreable JD requirements.',
          actual: `Scoreable KB_SUGGESTION found for ${rec.canonical_skill_id}`,
          evidence: rec.knowledge_id,
          scoringImpact: 'BLOCK_SCORING',
        });
      }
    }

    // ========================================================
    // 3. RESUME DETECTORS
    // ========================================================
    if (input.resumeLedger.duplicate_block_ids.length > 0) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'DUPLICATE_RESUME_BLOCKS',
        family: 'RESUME',
        severity: 'MEDIUM',
        type: 'Duplicate Sections / Bullets Detected',
        sourceLedgerId: input.resumeLedger.ledger_id,
        conflictingLedgerIds: [],
        affectedRecordIds: input.resumeLedger.duplicate_block_ids,
        expected: 'Unique source blocks without duplicated pasted sections.',
        actual: `${input.resumeLedger.duplicate_block_ids.length} duplicate block(s) suppressed.`,
        evidence: input.resumeLedger.duplicate_block_ids.join(', '),
        scoringImpact: 'EXCLUDE_RECORD',
      });
    }

    for (const idConflict of input.resumeLedger.identity_conflicts) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'CANDIDATE_IDENTITY_CONFLICT',
        family: 'RESUME',
        severity: 'LOW',
        type: 'Candidate Identity Conflict',
        sourceLedgerId: input.resumeLedger.ledger_id,
        conflictingLedgerIds: [],
        affectedRecordIds: [input.resumeLedger.candidate_id],
        expected: 'Explicit candidate identity extracted from resume header.',
        actual: idConflict,
        evidence: idConflict,
        scoringImpact: 'FLAG_ONLY',
      });
    }

    for (const flag of [
      ...input.resumeLedger.experience_summary.overlapping_date_flags,
      ...input.resumeLedger.experience_summary.inconsistent_duration_flags,
    ]) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'DATE_INCONSISTENCY',
        family: 'RESUME',
        severity: 'MEDIUM',
        type: 'Date / Duration Inconsistency',
        sourceLedgerId: input.resumeLedger.ledger_id,
        conflictingLedgerIds: [],
        affectedRecordIds: [input.resumeLedger.candidate_id],
        expected: 'Consistent non-overlapping employment date ranges.',
        actual: flag,
        evidence: flag,
        scoringImpact: 'FLAG_ONLY',
      });
    }

    if (input.claimIntegrity) {
      for (const finding of input.claimIntegrity.discrepancies) {
        if (finding.resolution_state !== 'OPEN') continue;
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: finding.detection_rule,
          family: 'RESUME',
          severity: finding.certainty === 'DETERMINISTIC' ? 'HIGH' : finding.certainty === 'POTENTIAL' ? 'MEDIUM' : 'LOW',
          type: finding.classification,
          sourceLedgerId: input.resumeLedger.ledger_id,
          conflictingLedgerIds: [],
          affectedRecordIds: finding.conflicting_evidence_ids,
          expected: 'Consistent source-grounded claims without incompatible assertions.',
          actual: finding.explanation,
          evidence: finding.conflicting_quotations.join(' | '),
          scoringImpact: finding.affected_disposition === 'DISPUTED_WITHHOLD_CREDIT' ? 'EXCLUDE_RECORD' : 'FLAG_ONLY',
        });
      }
    }

    const rejectedMetrics = input.metricLedger.filter(m => m.validation_status === 'REJECTED');
    if (rejectedMetrics.length > 0) {
      this.addDiscrepancy({
        evaluationId: input.evaluationId,
        detectorId: 'UNSUPPORTED_METRIC_CALCULATION',
        family: 'RESUME',
        severity: 'MEDIUM',
        type: 'Unsupported Derived Metric / Non-Outcome Number',
        sourceLedgerId: 'metric_ledger',
        conflictingLedgerIds: [input.resumeLedger.ledger_id],
        affectedRecordIds: rejectedMetrics.map(m => m.metric_id),
        expected: 'All derived percentages and metrics must reconcile with baseline/result.',
        actual: `${rejectedMetrics.length} metric(s) rejected from scoring contribution.`,
        evidence: rejectedMetrics.map(m => `${m.metric_id}: ${m.original_quote}`).join(' | '),
        scoringImpact: 'EXCLUDE_RECORD',
      });
    }

    // ========================================================
    // 4. CROSS-LEDGER DETECTORS
    // ========================================================
    const validReqIds = new Set(input.jdLedger.requirements.map(r => r.requirement_id));
    const validEvIds = new Set(input.resumeLedger.evidence.map(e => e.evidence_id));

    for (const match of input.matchingLedger.records) {
      if (!validReqIds.has(match.requirement_id)) {
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: 'INVALID_REQUIREMENT_REFERENCE',
          family: 'CROSS_LEDGER',
          severity: 'CRITICAL',
          type: 'Invalid Requirement Reference',
          sourceLedgerId: input.matchingLedger.ledger_id,
          conflictingLedgerIds: [input.jdLedger.ledger_id],
          affectedRecordIds: [match.match_id, match.requirement_id],
          expected: 'Every match record must reference a valid CanonicalJdRequirement.',
          actual: `Missing requirement_id "${match.requirement_id}"`,
          evidence: match.match_id,
          scoringImpact: 'BLOCK_SCORING',
        });
      }

      if (match.evidence_id && !validEvIds.has(match.evidence_id)) {
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: 'CITATION_MISMATCH',
          family: 'CROSS_LEDGER',
          severity: 'CRITICAL',
          type: 'Evidence Reference Missing From Resume Ledger',
          sourceLedgerId: input.matchingLedger.ledger_id,
          conflictingLedgerIds: [input.resumeLedger.ledger_id],
          affectedRecordIds: [match.match_id, match.evidence_id],
          expected: 'Every credited evidence_id must exist in ResumeFactLedger.',
          actual: `Missing evidence_id "${match.evidence_id}"`,
          evidence: match.match_id,
          scoringImpact: 'BLOCK_SCORING',
        });
      }

      if (match.match_status === 'REJECTED_REQUIREMENT' && match.scoring_eligibility === 'ELIGIBLE') {
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: 'SCORE_USES_REJECTED_REQUIREMENT',
          family: 'CROSS_LEDGER',
          severity: 'CRITICAL',
          type: 'Score Uses Rejected Requirement',
          sourceLedgerId: input.matchingLedger.ledger_id,
          conflictingLedgerIds: [input.jdLedger.ledger_id],
          affectedRecordIds: [match.match_id, match.requirement_id],
          expected: 'Rejected requirements must never be scoring-eligible.',
          actual: `Match ${match.match_id} is ELIGIBLE for rejected requirement ${match.requirement_id}.`,
          evidence: match.decision_reason,
          scoringImpact: 'BLOCK_SCORING',
        });
      }
    }

    // Report status vs Match ledger contradiction detector (Test P)
    if (input.reportStatusesByReqId) {
      for (const match of input.matchingLedger.records) {
        const repStatus = input.reportStatusesByReqId[match.requirement_id];
        if (repStatus && repStatus !== match.match_status) {
          this.addDiscrepancy({
            evaluationId: input.evaluationId,
            detectorId: 'REPORT_STATUS_DIFFERS_FROM_MATCH_LEDGER',
            family: 'CROSS_LEDGER',
            severity: 'CRITICAL',
            type: 'Report Status Differs From Match Ledger',
            sourceLedgerId: 'report_generator',
            conflictingLedgerIds: [input.matchingLedger.ledger_id],
            affectedRecordIds: [match.requirement_id],
            expected: `Report status === ${match.match_status}`,
            actual: `Report status === ${repStatus}`,
            evidence: `Requirement ${match.requirement_id}: match ledger has ${match.match_status}, report has ${repStatus}`,
            scoringImpact: 'BLOCK_SCORING',
          });
        }
      }
    }

    // Learning path uses invalid gap detector
    if (input.learningPathReqIds) {
      const eligibleGapReqIds = new Set(
        input.matchingLedger.records
          .filter(
            r =>
              r.scoring_eligibility === 'ELIGIBLE' &&
              (r.match_status === 'NOT_DEMONSTRATED' ||
                r.match_status === 'WEAK_EVIDENCE' ||
                r.match_status === 'PARTIALLY_SATISFIED')
          )
          .map(r => r.requirement_id)
      );
      for (const lpReqId of input.learningPathReqIds) {
        if (!eligibleGapReqIds.has(lpReqId)) {
          this.addDiscrepancy({
            evaluationId: input.evaluationId,
            detectorId: 'LEARNING_PATH_USES_INVALID_GAP',
            family: 'CROSS_LEDGER',
            severity: 'HIGH',
            type: 'Learning Path Uses Invalid or Satisfied Gap',
            sourceLedgerId: 'learning_path',
            conflictingLedgerIds: [input.matchingLedger.ledger_id],
            affectedRecordIds: [lpReqId],
            expected: 'Learning path gaps must derive strictly from eligible unsatisfied/weak matches.',
            actual: `Learning path references non-gap requirement ${lpReqId}`,
            evidence: lpReqId,
            scoringImpact: 'EXCLUDE_RECORD',
          });
        }
      }
    }

    // Same JD generates different requirement snapshots detector
    if (
      input.previousJdSnapshotHash &&
      input.previousJdSnapshotHash.jdHash === input.jdSource.documentHash
    ) {
      const currIds = input.jdLedger.requirements.map(r => r.canonical_skill_id).sort().join('|');
      const prevIds = [...input.previousJdSnapshotHash.reqIds].sort().join('|');
      if (currIds !== prevIds) {
        this.addDiscrepancy({
          evaluationId: input.evaluationId,
          detectorId: 'SAME_JD_DIFFERENT_SNAPSHOT',
          family: 'CROSS_LEDGER',
          severity: 'CRITICAL',
          type: 'Same JD Generates Different Requirement Snapshots',
          sourceLedgerId: input.jdLedger.ledger_id,
          conflictingLedgerIds: [input.previousJdSnapshotHash.ledgerId],
          affectedRecordIds: [input.jdLedger.ledger_id],
          expected: 'Identical JD hash must produce identical canonical requirement snapshots.',
          actual: `Mismatch between ${prevIds} and ${currIds}`,
          evidence: `JD hash ${input.jdSource.documentHash}`,
          scoringImpact: 'BLOCK_SCORING',
        });
      }
    }

    const criticalBlocked = this.discrepancies.some(
      d => d.severity === 'CRITICAL' && d.scoring_impact === 'BLOCK_SCORING'
    );

    this.recordAudit(
      criticalBlocked ? 'SCORING_BLOCKED' : 'RECONCILIATION_PASSED',
      input.evaluationId,
      `Discrepancies: ${this.discrepancies.length}, criticalBlocked=${criticalBlocked}`
    );

    return {
      evaluationId: input.evaluationId,
      discrepancies: this.discrepancies,
      criticalBlocked,
      auditTrail: this.auditTrail,
      registeredLedgers,
    };
  }
}
