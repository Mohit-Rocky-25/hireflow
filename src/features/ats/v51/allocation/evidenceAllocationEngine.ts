// ============================================================
// HireFlow V5.1 — Module 8: Evidence Allocation & ScoreTrace Integrity
// Allocates source-grounded ResumeEvidenceEntries, MetricRecords, and
// DomainEvidenceSignals to RequirementAssessments with controlled
// cross-facet reuse, duplicate prevention, ownership boundaries, and
// full ScoreTrace reconciliation.
// ============================================================

import {
  CandidateCompetencyReport,
  CanonicalJdLedger,
  CentralMatchingLedger,
  ClaimIntegrityReport,
  DomainEvidenceReport,
  EvidenceAllocation,
  EvidenceAllocationDecision,
  EvidenceAllocationReport,
  EvidenceAllocationReportSchema,
  MetricLedgerRecord,
  RequirementAggregationNode,
  RequirementEvaluationOutcome,
  RequirementEvaluationReport,
  ResumeEvidenceEntry,
  ResumeFactLedger,
  ScoreTraceContributionRecord,
  V51ShadowScoreResult,
} from '../types';

export const ALLOCATION_POLICY_VERSION = 'v5.1.8-evidence-allocation';

export interface PreScoringAllocationInput {
  jdLedger: CanonicalJdLedger;
  resumeLedger: ResumeFactLedger;
  claimIntegrity: ClaimIntegrityReport;
  metricLedger: readonly MetricLedgerRecord[];
  domainEvidence: DomainEvidenceReport;
  competencyReport: CandidateCompetencyReport;
  requirementEvaluation: RequirementEvaluationReport;
  matchingLedger: CentralMatchingLedger;
  evaluationId?: string;
}

export interface PreScoringAllocationPlan {
  candidate_id: string;
  evaluation_id: string;
  jd_document_id: string;
  allocations: EvidenceAllocation[];
  requirement_aggregations: RequirementAggregationNode[];
  reused_evidence_count: number;
  duplicate_prevented_count: number;
  dedup_decisions: string[];
  start_time_ms: number;
}

export interface AllocateEvidenceInput extends PreScoringAllocationInput {
  shadowScore: V51ShadowScoreResult;
}

export function buildPreScoringAllocationPlan(
  input: PreScoringAllocationInput
): PreScoringAllocationPlan {
  const start = performance.now();
  const evaluationId = input.evaluationId || input.requirementEvaluation.evaluation_id;
  const candidateId = input.resumeLedger.candidate_id;

  const evById = new Map<string, ResumeEvidenceEntry>(
    input.resumeLedger.evidence.map(e => [e.evidence_id, e])
  );
  const dispositionByEvId = new Map(
    input.claimIntegrity.dispositions.map(d => [d.evidence_id, d])
  );
  const summaryDurationFactIds = new Set(
    input.resumeLedger.facts.filter(f => f.fact_type === 'SUMMARY_DURATION_CLAIM').map(f => f.fact_id)
  );
  const metricsByEvId = new Map<string, MetricLedgerRecord[]>();
  for (const m of input.metricLedger) {
    if (m.candidate_id !== candidateId) continue;
    const list = metricsByEvId.get(m.source_evidence_id) || [];
    list.push(m);
    metricsByEvId.set(m.source_evidence_id, list);
  }
  const signalsByEvId = new Map<string, string[]>();
  for (const s of input.domainEvidence.signals) {
    if (s.candidate_id !== candidateId) continue;
    for (const eid of s.source_evidence_ids) {
      const list = signalsByEvId.get(eid) || [];
      list.push(s.signal_id);
      signalsByEvId.set(eid, list);
    }
  }
  const reqById = new Map(input.jdLedger.requirements.map(r => [r.requirement_id, r]));

  const allocations: EvidenceAllocation[] = [];
  const seenAllocationKeys = new Set<string>();
  const evidenceUsageCounts = new Map<string, number>();
  let allocCounter = 0;
  let duplicatePreventedCount = 0;

  for (const reqAssess of input.requirementEvaluation.assessments) {
    if (reqAssess.candidate_id !== candidateId) continue;
    const req = reqById.get(reqAssess.requirement_id);
    if (!req) continue;

    if (reqAssess.outcome === 'NOT_APPLICABLE' || reqAssess.outcome === 'UNRESOLVED') {
      continue;
    }

    for (const leaf of reqAssess.leaf_outcomes) {
      const skillId = leaf.canonical_skill_id;
      if (!skillId) continue;

      const candidateEvIds = new Set<string>([
        ...leaf.evidence_references,
        ...leaf.conflict_references,
      ]);

      // Also inspect any non-duplicate resume evidence directly referencing this skill that wasn't already listed
      for (const ev of input.resumeLedger.evidence) {
        if (ev.canonical_skill_ids.includes(skillId)) {
          candidateEvIds.add(ev.evidence_id);
        }
      }

      for (const evId of Array.from(candidateEvIds).sort()) {
        const ev = evById.get(evId);
        if (!ev || ev.candidate_id !== candidateId) continue;

        const facet = `${skillId}::${reqAssess.requirement_classification}`;
        const dedupKey = `${reqAssess.requirement_id}|${leaf.leaf_id}|${evId}|${skillId}|${facet}`;
        if (seenAllocationKeys.has(dedupKey)) {
          duplicatePreventedCount++;
          continue;
        }
        seenAllocationKeys.add(dedupKey);

        const disp = dispositionByEvId.get(evId);
        const evMetrics = metricsByEvId.get(evId) || [];
        const validMetric = evMetrics.find(
          m => m.validation_status === 'VALIDATED' && m.duplicate_reference === null
        );
        const dupMetric = evMetrics.find(m => m.duplicate_reference !== null);
        const rejMetric = evMetrics.find(m => m.validation_status === 'REJECTED');
        const sigIds = signalsByEvId.get(evId) || [];

        let decision: EvidenceAllocationDecision = 'ALLOCATED';
        let contribType: EvidenceAllocation['contribution_type'] = 'DIRECT_SKILL_EVIDENCE';
        let dupRel: string | null = null;
        let exclusionReason: string | null = null;
        let reason = `Evidence ${evId} directly supports "${skillId}" for requirement ${reqAssess.requirement_id}.`;

        if (ev.is_duplicate) {
          decision = 'EXCLUDED_DUPLICATE';
          contribType = 'EXCLUDED';
          dupRel = ev.duplicate_of_evidence_id || 'duplicate_evidence';
          exclusionReason = 'Duplicate evidence block/quote suppressed to prevent double-counting.';
          reason = exclusionReason;
          duplicatePreventedCount++;
        } else if (disp && disp.disposition === 'DISPUTED_WITHHOLD_CREDIT') {
          decision = 'EXCLUDED_DISPUTED';
          contribType = 'EXCLUDED';
          exclusionReason = disp.explanation;
          reason = `Withheld due to active contradiction: ${disp.explanation}`;
        } else if (disp && (disp.disposition === 'NEGATED' || disp.disposition === 'NON_DEMONSTRATED_MODALITY')) {
          decision = 'EXCLUDED_NON_DEMONSTRATED';
          contribType = 'EXCLUDED';
          exclusionReason = disp.explanation;
          reason = exclusionReason;
        } else if (ev.provenance === 'SKILLS_LIST' || summaryDurationFactIds.has(ev.fact_id)) {
          decision = 'LIMITED_CONTRIBUTION';
          contribType = 'LIMITED_CONTEXT';
          reason = 'Skills-list or summary-duration claim; limited to claimed-only support.';
        } else if (
          /\b(?:our\s+team|the\s+team|we\s+reduced|we\s+built|we\s+deployed|team\s+achieved)\b/i.test(ev.source_quote) &&
          !/\b(?:i\s+implemented|i\s+built|my\s+module|my\s+pr|individually)\b/i.test(ev.source_quote)
        ) {
          decision = 'LIMITED_CONTRIBUTION';
          contribType = 'LIMITED_CONTEXT';
          reason = 'Team-level outcome; restricted from sole individual ownership credit.';
        } else if (disp && disp.disposition === 'ELIGIBLE_WITH_WARNING') {
          decision = 'ALLOCATED_WITH_WARNING';
          if (rejMetric) {
            reason = `Technical implementation allocated with warning; invalid metric ${rejMetric.metric_id} excluded.`;
          } else {
            reason = `Allocated with integrity warning: ${disp.explanation}`;
          }
        } else if (dupMetric && !validMetric) {
          dupRel = dupMetric.duplicate_reference;
          duplicatePreventedCount++;
          reason = `Technical evidence allocated; duplicate metric ${dupMetric.metric_id} (of ${dupMetric.duplicate_reference}) suppressed from metric credit.`;
        }

        const prevCount = evidenceUsageCounts.get(evId) || 0;
        const isReused =
          decision === 'ALLOCATED' ||
          decision === 'ALLOCATED_WITH_WARNING' ||
          decision === 'LIMITED_CONTRIBUTION'
            ? prevCount > 0
            : false;

        if (
          decision === 'ALLOCATED' ||
          decision === 'ALLOCATED_WITH_WARNING' ||
          decision === 'LIMITED_CONTRIBUTION'
        ) {
          evidenceUsageCounts.set(evId, prevCount + 1);
          if (isReused && contribType === 'DIRECT_SKILL_EVIDENCE') {
            contribType = 'FACET_REUSE';
            reason = `Controlled facet reuse of ${evId} for distinct competency "${skillId}".`;
          }
        }

        allocations.push({
          allocation_id: `alloc_${++allocCounter}`,
          candidate_id: candidateId,
          evaluation_id: evaluationId,
          source_evidence_id: evId,
          work_unit_id: ev.work_unit_id ?? null,
          canonical_skill_id: skillId,
          competency_facet: facet,
          requirement_id: reqAssess.requirement_id,
          requirement_leaf_id: leaf.leaf_id,
          metric_reference: validMetric ? validMetric.metric_id : null,
          domain_signal_reference: sigIds[0] ?? null,
          allocation_decision: decision,
          contribution_type: contribType,
          is_reused_across_facets: isReused,
          duplicate_relationship: dupRel,
          exclusion_reason: exclusionReason,
          discrepancy_references: disp?.discrepancy_ids || [],
          reason,
          provenance: `${ALLOCATION_POLICY_VERSION}::${req.requirement_id}`,
        });
      }
    }
  }

  // Requirement Aggregation (preserving Module 7 Boolean outcomes without mutation)
  const requirementAggregations: RequirementAggregationNode[] =
    input.requirementEvaluation.assessments.map(ra => {
      const childOutcomes: Record<string, RequirementEvaluationOutcome> = {};
      const satisfiedChildIds: string[] = [];
      const unsatisfiedChildIds: string[] = [];
      const unresolvedChildIds: string[] = [];

      for (const leaf of ra.leaf_outcomes) {
        childOutcomes[leaf.leaf_id] = leaf.outcome;
        if (leaf.outcome === 'SATISFIED') satisfiedChildIds.push(leaf.leaf_id);
        else if (leaf.outcome === 'UNRESOLVED') unresolvedChildIds.push(leaf.leaf_id);
        else unsatisfiedChildIds.push(leaf.leaf_id);
      }

      const reqAllocs = allocations.filter(a => a.requirement_id === ra.requirement_id);
      const allocatedEvIds = Array.from(
        new Set(
          reqAllocs
            .filter(
              a =>
                a.allocation_decision === 'ALLOCATED' ||
                a.allocation_decision === 'ALLOCATED_WITH_WARNING' ||
                a.allocation_decision === 'LIMITED_CONTRIBUTION'
            )
            .map(a => a.source_evidence_id)
        )
      );
      const exclusions = reqAllocs
        .filter(a => a.exclusion_reason !== null)
        .map(a => `${a.source_evidence_id}: ${a.exclusion_reason}`);

      return {
        requirement_id: ra.requirement_id,
        group_operator: ra.logical_operator,
        group_result: ra.outcome,
        satisfied_child_ids: satisfiedChildIds,
        unsatisfied_child_ids: unsatisfiedChildIds,
        unresolved_child_ids: unresolvedChildIds,
        child_outcomes: childOutcomes,
        allocated_evidence_ids: allocatedEvIds,
        exclusions,
      };
    });

  const dedupDecisions = input.metricLedger
    .filter(m => m.duplicate_reference !== null)
    .map(m => `${m.metric_id}->dup_of:${m.duplicate_reference}`);

  return {
    candidate_id: candidateId,
    evaluation_id: evaluationId,
    jd_document_id: input.jdLedger.jd_document_id,
    allocations,
    requirement_aggregations: requirementAggregations,
    reused_evidence_count: Array.from(evidenceUsageCounts.values()).filter(c => c > 1).length,
    duplicate_prevented_count: duplicatePreventedCount,
    dedup_decisions: dedupDecisions,
    start_time_ms: start,
  };
}

export function reconcileAllocationWithScoreTrace(
  plan: PreScoringAllocationPlan,
  shadowScore: V51ShadowScoreResult
): EvidenceAllocationReport {
  const { allocations, requirement_aggregations: requirementAggregations } = plan;

  // ScoreTrace Reconciliation against V51ShadowScoreResult
  const scoreTraceContributions: ScoreTraceContributionRecord[] = [];
  const unTracedDimensions: string[] = [];
  const allocsByReqId = new Map<string, EvidenceAllocation[]>();
  for (const a of allocations) {
    const list = allocsByReqId.get(a.requirement_id) || [];
    list.push(a);
    allocsByReqId.set(a.requirement_id, list);
  }

  for (const traceItem of shadowScore.score_trace) {
    const reqAllocs = traceItem.requirement_id ? allocsByReqId.get(traceItem.requirement_id) || [] : [];
    const activeAllocs = reqAllocs.filter(
      a =>
        a.allocation_decision === 'ALLOCATED' ||
        a.allocation_decision === 'ALLOCATED_WITH_WARNING' ||
        a.allocation_decision === 'LIMITED_CONTRIBUTION'
    );
    const excludedAllocs = reqAllocs.filter(a => a.exclusion_reason !== null);

    const hasTrace =
      traceItem.requirement_id === null ||
      reqAllocs.length > 0 ||
      Boolean(traceItem.evidence_id);

    if (!hasTrace) {
      unTracedDimensions.push(`${traceItem.pillar_id}:${traceItem.requirement_id}`);
    }

    scoreTraceContributions.push({
      model: 'BOTH',
      score_dimension: traceItem.pillar_id,
      requirement_id: traceItem.requirement_id,
      allocated_ids: activeAllocs.map(a => a.allocation_id),
      metric_references: activeAllocs
        .map(a => a.metric_reference)
        .filter((x): x is string => Boolean(x)),
      domain_signal_references: activeAllocs
        .map(a => a.domain_signal_reference)
        .filter((x): x is string => Boolean(x)),
      excluded_references: excludedAllocs.map(a => a.source_evidence_id),
      deduplication_decisions: plan.dedup_decisions,
      reconciled: hasTrace,
      policy_version: ALLOCATION_POLICY_VERSION,
    });
  }

  const allocatedCount = allocations.filter(
    a =>
      a.allocation_decision === 'ALLOCATED' ||
      a.allocation_decision === 'ALLOCATED_WITH_WARNING' ||
      a.allocation_decision === 'LIMITED_CONTRIBUTION'
  ).length;
  const excludedCount = allocations.filter(a => a.exclusion_reason !== null).length;

  return EvidenceAllocationReportSchema.parse({
    policy_version: ALLOCATION_POLICY_VERSION,
    candidate_id: plan.candidate_id,
    evaluation_id: plan.evaluation_id,
    jd_document_id: plan.jd_document_id,
    allocations,
    requirement_aggregations: requirementAggregations,
    score_trace_contributions: scoreTraceContributions,
    diagnostics: {
      total_allocations: allocations.length,
      allocated_count: allocatedCount,
      reused_evidence_count: plan.reused_evidence_count,
      excluded_count: excludedCount,
      duplicate_prevented_count: plan.duplicate_prevented_count,
      trace_reconciled: unTracedDimensions.length === 0,
      un_traced_dimensions: unTracedDimensions,
      execution_time_ms: Number((performance.now() - plan.start_time_ms).toFixed(3)),
    },
  });
}

export function allocateEvidenceAndReconcileTrace(
  input: AllocateEvidenceInput
): EvidenceAllocationReport {
  const plan = buildPreScoringAllocationPlan(input);
  return reconcileAllocationWithScoreTrace(plan, input.shadowScore);
}
