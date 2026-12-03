// ============================================================
// HireFlow V5.1 — Module 6: Multidimensional Proficiency Evaluation Engine
// Evaluates candidate competency from eligible EvidenceRecords,
// ClaimIntegrity dispositions, MetricOutcomeLedger, and DomainEvidenceSignals
// using declarative family-specific ProficiencyAnchorProfiles.
// Completely JD-independent and shadow-only.
// ============================================================

import {
  AnchorEvaluationResult,
  AnchorRuleNode,
  AnchorUnsatisfiedReason,
  CandidateCompetencyAssessment,
  CandidateCompetencyAssessmentSchema,
  CandidateCompetencyReport,
  CandidateCompetencyReportSchema,
  ClaimIntegrityReport,
  CompetencyAssessmentState,
  DomainEvidenceReport,
  DomainEvidenceSignal,
  MetricLedgerRecord,
  ResumeEvidenceEntry,
  ResumeFactLedger,
} from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';
import { resolveProficiencyProfileForSkill } from './proficiencyProfiles';

export const PROFICIENCY_POLICY_VERSION = 'v5.1.6-proficiency-anchors';
export const CALIBRATION_LABEL = 'HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED' as const;

interface RuleEvaluationContext {
  eligibleEvidence: readonly ResumeEvidenceEntry[];
  excludedEvidence: ReadonlyArray<{ evidence_id: string; reason: string }>;
  hasContradictedEvidence: boolean;
  eligibleSignals: readonly DomainEvidenceSignal[];
  verifiedMetrics: readonly MetricLedgerRecord[];
  summaryDurationFactIds: ReadonlySet<string>;
}

interface RuleEvalOutcome {
  satisfied: boolean;
  reason: AnchorUnsatisfiedReason | null;
  evidenceIds: string[];
  signalIds: string[];
}

function evaluateAnchorRule(
  node: AnchorRuleNode,
  ctx: RuleEvaluationContext,
  candidatePool?: readonly ResumeEvidenceEntry[]
): RuleEvalOutcome {
  const pool = candidatePool ?? ctx.eligibleEvidence;

  switch (node.op) {
    case 'CONTEXT_CONDITION': {
      const excluded = new Set(node.excluded_provenances);
      const filtered = pool.filter(e => {
        if (excluded.has(e.provenance)) return false;
        if (excluded.has('SUMMARY_DURATION_CLAIM') && ctx.summaryDurationFactIds.has(e.fact_id)) {
          return false;
        }
        return true;
      });
      if (filtered.length === 0) {
        return {
          satisfied: false,
          reason: ctx.hasContradictedEvidence ? 'CONFLICTED' : 'INSUFFICIENT_CONTEXT',
          evidenceIds: [],
          signalIds: [],
        };
      }
      return {
        satisfied: true,
        reason: null,
        evidenceIds: filtered.map(e => e.evidence_id),
        signalIds: [],
      };
    }

    case 'SOURCE_OWNERSHIP_CONDITION': {
      if (node.required_ownership === 'SHARED_OR_ASSISTED_ALLOWED') {
        const filtered = pool.filter(e => e.attribution !== 'OBSERVER');
        if (filtered.length === 0) {
          return {
            satisfied: false,
            reason: ctx.hasContradictedEvidence ? 'CONFLICTED' : 'INSUFFICIENT_CONTEXT',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: filtered.map(e => e.evidence_id),
          signalIds: [],
        };
      }
      // SOLE_OR_DIRECT: requires DIRECT_OWNER and not team-only wording
      const direct = pool.filter(e => {
        if (e.attribution !== 'DIRECT_OWNER') return false;
        const lower = e.source_quote.toLowerCase();
        if (/\b(?:our\s+team|the\s+team|we\s+reduced|we\s+built|team\s+achieved)\b/.test(lower)) {
          return false;
        }
        return true;
      });
      if (direct.length === 0) {
        return {
          satisfied: false,
          reason: pool.length > 0 ? 'INSUFFICIENT_CONTEXT' : ctx.hasContradictedEvidence ? 'CONFLICTED' : 'NOT_EVIDENCED',
          evidenceIds: [],
          signalIds: [],
        };
      }
      return {
        satisfied: true,
        reason: null,
        evidenceIds: direct.map(e => e.evidence_id),
        signalIds: [],
      };
    }

    case 'SIGNAL_PRESENT': {
      if (node.check === 'DEMONSTRATED_EVIDENCE') {
        const demo = pool.filter(
          e =>
            e.provenance !== 'SKILLS_LIST' &&
            !ctx.summaryDurationFactIds.has(e.fact_id) &&
            (e.claim_support === 'DEMONSTRATED' || e.claim_support === 'ASSISTED')
        );
        if (demo.length === 0) {
          return {
            satisfied: false,
            reason: ctx.hasContradictedEvidence ? 'CONFLICTED' : 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: demo.map(e => e.evidence_id),
          signalIds: [],
        };
      }

      if (node.check === 'FACET_INDICATORS') {
        const indicators = node.facet_indicators || [];
        const matched = pool.filter(e => {
          if (e.provenance === 'SKILLS_LIST' || ctx.summaryDurationFactIds.has(e.fact_id)) return false;
          const lower = e.source_quote.toLowerCase();
          return indicators.some(ind => lower.includes(ind.toLowerCase()));
        });
        if (matched.length === 0) {
          return {
            satisfied: false,
            reason: ctx.hasContradictedEvidence ? 'CONFLICTED' : 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: matched.map(e => e.evidence_id),
          signalIds: [],
        };
      }

      if (node.check === 'DOMAIN_SIGNAL_KIND') {
        const targetKinds = new Set(node.signal_kinds || []);
        const allowedEvIds = new Set(pool.map(e => e.evidence_id));
        const matchedSigs = ctx.eligibleSignals.filter(
          s =>
            targetKinds.has(s.signal_kind) &&
            s.source_evidence_ids.some(eid => allowedEvIds.has(eid))
        );
        if (matchedSigs.length === 0) {
          return {
            satisfied: false,
            reason: ctx.hasContradictedEvidence ? 'CONFLICTED' : 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: Array.from(new Set(matchedSigs.flatMap(s => s.source_evidence_ids))),
          signalIds: matchedSigs.map(s => s.signal_id),
        };
      }

      if (node.check === 'VERIFIED_METRIC') {
        const allowedEvIds = new Set(pool.map(e => e.evidence_id));
        const matchedMetrics = ctx.verifiedMetrics.filter(m => allowedEvIds.has(m.source_evidence_id));
        if (matchedMetrics.length === 0) {
          return {
            satisfied: false,
            reason: 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: Array.from(new Set(matchedMetrics.map(m => m.source_evidence_id))),
          signalIds: [],
        };
      }

      if (node.check === 'MULTIPLE_WORK_UNITS') {
        const minWu = node.min_work_units ?? 2;
        const distinctWus = new Set(
          pool
            .filter(e => e.work_unit_id && e.provenance !== 'SKILLS_LIST' && !ctx.summaryDurationFactIds.has(e.fact_id))
            .map(e => e.work_unit_id as string)
        );
        if (distinctWus.size < minWu) {
          return {
            satisfied: false,
            reason: distinctWus.size > 0 ? 'INSUFFICIENT_CONTEXT' : 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        return {
          satisfied: true,
          reason: null,
          evidenceIds: pool.filter(e => e.work_unit_id && distinctWus.has(e.work_unit_id)).map(e => e.evidence_id),
          signalIds: [],
        };
      }

      return { satisfied: false, reason: 'NOT_APPLICABLE', evidenceIds: [], signalIds: [] };
    }

    case 'ALL_OF': {
      let scopedPool = pool;
      const evIds = new Set<string>();
      const sigIds = new Set<string>();

      for (const child of node.children) {
        const res = evaluateAnchorRule(child, ctx, scopedPool);
        if (!res.satisfied) {
          return {
            satisfied: false,
            reason: res.reason ?? 'NOT_EVIDENCED',
            evidenceIds: [],
            signalIds: [],
          };
        }
        if (res.evidenceIds.length > 0 && (child.op === 'CONTEXT_CONDITION' || child.op === 'SOURCE_OWNERSHIP_CONDITION')) {
          const allowed = new Set(res.evidenceIds);
          scopedPool = scopedPool.filter(e => allowed.has(e.evidence_id));
        }
        res.evidenceIds.forEach(id => evIds.add(id));
        res.signalIds.forEach(id => sigIds.add(id));
      }

      return {
        satisfied: true,
        reason: null,
        evidenceIds: Array.from(evIds),
        signalIds: Array.from(sigIds),
      };
    }

    case 'ANY_OF': {
      let lastReason: AnchorUnsatisfiedReason = 'NOT_EVIDENCED';
      for (const child of node.children) {
        const res = evaluateAnchorRule(child, ctx, pool);
        if (res.satisfied) {
          return res;
        }
        if (res.reason) lastReason = res.reason;
      }
      return { satisfied: false, reason: lastReason, evidenceIds: [], signalIds: [] };
    }
  }
}

export interface EvaluateCompetenciesInput {
  resumeLedger: ResumeFactLedger;
  claimIntegrity: ClaimIntegrityReport;
  metricLedger: readonly MetricLedgerRecord[];
  domainEvidence: DomainEvidenceReport;
  kb: KnowledgeGovernanceRegistry;
  evaluationId?: string;
}

/**
 * Evaluates candidate competency per canonical skill using declarative
 * family-specific ProficiencyAnchorProfiles. 100% JD-independent.
 */
export function evaluateCandidateCompetencies(
  input: EvaluateCompetenciesInput
): CandidateCompetencyReport {
  const start = performance.now();
  const evaluationId =
    input.evaluationId || input.resumeLedger.evaluation_id || `eval_${input.resumeLedger.resume_hash}`;

  const summaryDurationFactIds = new Set(
    input.resumeLedger.facts.filter(f => f.fact_type === 'SUMMARY_DURATION_CLAIM').map(f => f.fact_id)
  );
  const dispositionByEvId = new Map(
    input.claimIntegrity.dispositions.map(d => [d.evidence_id, d])
  );
  const workUnitById = new Map(
    (input.resumeLedger.work_units || []).map(w => [w.work_unit_id, w])
  );

  // Collect all canonical skills referenced in evidence or domain signals (no parent/child inheritance)
  const referencedSkillIds = new Set<string>();
  for (const ev of input.resumeLedger.evidence) {
    for (const sid of ev.canonical_skill_ids) {
      referencedSkillIds.add(sid);
    }
  }
  for (const sig of input.domainEvidence.signals) {
    for (const sid of sig.canonical_skill_ids) {
      referencedSkillIds.add(sid);
    }
  }

  const assessments: CandidateCompetencyAssessment[] = [];
  const profileCoverageGaps: Array<{ canonical_skill_id: string; skill_family: string; reason: string }> = [];
  let totalFacetsEvaluated = 0;
  let totalAnchorsEvaluated = 0;

  for (const skillId of Array.from(referencedSkillIds).sort()) {
    const resolved = resolveProficiencyProfileForSkill(skillId, input.kb);

    const skillEvidence = input.resumeLedger.evidence.filter(
      e => !e.is_duplicate && e.canonical_skill_ids.includes(skillId)
    );
    const skillSignals = input.domainEvidence.signals.filter(s =>
      s.canonical_skill_ids.includes(skillId)
    );

    const eligibleEvidence: ResumeEvidenceEntry[] = [];
    const excludedEvidence: Array<{ evidence_id: string; reason: string }> = [];
    let hasContradictedEvidence = false;
    let hasActiveWarning = false;

    for (const ev of skillEvidence) {
      const disp = dispositionByEvId.get(ev.evidence_id);
      if (disp && !disp.eligible_for_positive_credit) {
        if (disp.disposition === 'DISPUTED_WITHHOLD_CREDIT') hasContradictedEvidence = true;
        excludedEvidence.push({ evidence_id: ev.evidence_id, reason: disp.explanation });
        continue;
      }
      if (disp && disp.disposition === 'ELIGIBLE_WITH_WARNING') {
        hasActiveWarning = true;
      }
      if (ev.claim_support === 'NEGATED') {
        excludedEvidence.push({ evidence_id: ev.evidence_id, reason: 'Negated claim.' });
        continue;
      }
      eligibleEvidence.push(ev);
    }

    const eligibleEvIdSet = new Set(eligibleEvidence.map(e => e.evidence_id));
    const eligibleSignals = skillSignals.filter(s =>
      s.source_evidence_ids.some(eid => eligibleEvIdSet.has(eid))
    );
    const verifiedMetrics = input.metricLedger.filter(
      m =>
        m.validation_status === 'VALIDATED' &&
        m.duplicate_reference === null &&
        eligibleEvIdSet.has(m.source_evidence_id)
    );

    const workUnitRefs = Array.from(
      new Set(
        eligibleEvidence
          .filter(e => e.work_unit_id && e.provenance !== 'SKILLS_LIST' && !summaryDurationFactIds.has(e.fact_id))
          .map(e => e.work_unit_id as string)
      )
    );
    const contextCoverage = Array.from(
      new Set(
        workUnitRefs
          .map(wuid => workUnitById.get(wuid)?.context_type)
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      )
    );

    // Credibility & ownership separation
    const directCount = eligibleEvidence.filter(
      e =>
        e.attribution === 'DIRECT_OWNER' &&
        e.provenance !== 'SKILLS_LIST' &&
        !summaryDurationFactIds.has(e.fact_id) &&
        !/\b(?:our\s+team|the\s+team|we\s+reduced|we\s+built|team\s+achieved)\b/i.test(e.source_quote)
    ).length;
    const sharedCount = eligibleEvidence.filter(
      e => e.attribution === 'TEAM_CONTRIBUTOR' && e.provenance !== 'SKILLS_LIST'
    ).length;

    const ownershipLevel: CandidateCompetencyAssessment['credibility_separation']['ownership_level'] =
      directCount > 0
        ? 'SOLE_OR_DIRECT'
        : sharedCount > 0
          ? 'SHARED_OR_ASSISTED'
          : eligibleEvidence.some(e => e.provenance !== 'SKILLS_LIST')
            ? 'TEAM_ONLY'
            : 'NONE';

    const evidenceCredibility: CandidateCompetencyAssessment['credibility_separation']['evidence_credibility'] =
      hasContradictedEvidence && eligibleEvidence.length === 0
        ? 'DISPUTED'
        : hasContradictedEvidence
          ? 'MIXED'
          : eligibleEvidence.some(e => e.provenance !== 'SKILLS_LIST' && !summaryDurationFactIds.has(e.fact_id))
            ? 'SUPPORTED'
            : 'UNSUPPORTED';

    const contradictionStatus: CandidateCompetencyAssessment['credibility_separation']['contradiction_status'] =
      hasContradictedEvidence
        ? 'ACTIVE_CONFLICT'
        : hasActiveWarning
          ? 'RESOLVED_WARNING'
          : 'NONE';

    if (!resolved.profile) {
      const gapReason = resolved.gapReason || 'Profile unavailable.';
      profileCoverageGaps.push({
        canonical_skill_id: skillId,
        skill_family: resolved.skillFamily,
        reason: gapReason,
      });
      assessments.push(
        CandidateCompetencyAssessmentSchema.parse({
          candidate_id: input.resumeLedger.candidate_id,
          evaluation_id: evaluationId,
          canonical_skill_id: skillId,
          proficiency_profile_id: null,
          proficiency_profile_version: null,
          assessment_state: 'PROFILE_UNAVAILABLE',
          assessed_tier_id: null,
          calibration_status: CALIBRATION_LABEL,
          facet_assessments: [],
          satisfied_anchors: [],
          missing_anchors: [],
          conflicted_anchors: [],
          supporting_evidence_ids: eligibleEvidence.map(e => e.evidence_id),
          supporting_domain_signal_ids: eligibleSignals.map(s => s.signal_id),
          excluded_evidence: excludedEvidence,
          work_unit_references: workUnitRefs,
          context_coverage: contextCoverage,
          credibility_separation: {
            evidence_credibility: evidenceCredibility,
            ownership_level: ownershipLevel,
            source_verification: 'CANDIDATE_SELF_REPORTED',
            contradiction_status: contradictionStatus,
            assessment_completeness: 'MINIMAL',
          },
          limitations: [gapReason],
          assessment_policy_version: PROFICIENCY_POLICY_VERSION,
        })
      );
      continue;
    }

    const profile = resolved.profile;
    const ruleCtx: RuleEvaluationContext = {
      eligibleEvidence,
      excludedEvidence,
      hasContradictedEvidence,
      eligibleSignals,
      verifiedMetrics,
      summaryDurationFactIds,
    };

    const anchorResults: AnchorEvaluationResult[] = [];
    for (const anchor of profile.anchors) {
      totalAnchorsEvaluated++;
      const res = evaluateAnchorRule(anchor.rule, ruleCtx);
      anchorResults.push({
        anchor_id: anchor.anchor_id,
        facet_id: anchor.facet_id,
        satisfied: res.satisfied,
        unsatisfied_reason: res.reason,
        supporting_evidence_ids: res.evidenceIds,
        supporting_signal_ids: res.signalIds,
      });
    }

    const satisfiedAnchors = anchorResults.filter(a => a.satisfied);
    const missingAnchors = anchorResults.filter(a => !a.satisfied && a.unsatisfied_reason !== 'CONFLICTED');
    const conflictedAnchors = anchorResults.filter(a => !a.satisfied && a.unsatisfied_reason === 'CONFLICTED');
    const satisfiedAnchorIdSet = new Set(satisfiedAnchors.map(a => a.anchor_id));

    // Determine highest satisfied tier from profile's ordered tiers
    const sortedTiers = profile.tiers.slice().sort((a, b) => a.rank - b.rank);
    let highestTier: string | null = null;
    for (const tier of sortedTiers) {
      if (tier.required_anchor_ids.every(reqId => satisfiedAnchorIdSet.has(reqId))) {
        highestTier = tier.tier_id;
      }
    }

    const hasOnlyClaimedOrDuration =
      eligibleEvidence.length > 0 &&
      eligibleEvidence.every(
        e => e.provenance === 'SKILLS_LIST' || summaryDurationFactIds.has(e.fact_id)
      ) &&
      eligibleSignals.length === 0;

    let assessmentState: CompetencyAssessmentState;
    if (hasContradictedEvidence && satisfiedAnchors.length === 0) {
      assessmentState = 'CONFLICTED_ASSESSMENT';
      highestTier = null;
    } else if (hasOnlyClaimedOrDuration) {
      assessmentState = 'CLAIMED_ONLY';
      highestTier = null;
    } else if (highestTier !== null) {
      assessmentState = 'ASSESSED';
    } else if (eligibleEvidence.length > 0 || eligibleSignals.length > 0) {
      assessmentState = 'INSUFFICIENT_EVIDENCE';
    } else {
      assessmentState = 'NOT_ASSESSED';
    }

    const facetAssessments = profile.supported_facets.map(facetId => {
      totalFacetsEvaluated++;
      const matchingAnchors = anchorResults.filter(a => a.facet_id === facetId);
      const sat = matchingAnchors.filter(a => a.satisfied);
      if (sat.length > 0) {
        return {
          facet_id: facetId,
          satisfied: true,
          status_reason: null,
          supporting_evidence_ids: Array.from(new Set(sat.flatMap(a => a.supporting_evidence_ids))),
        };
      }
      return {
        facet_id: facetId,
        satisfied: false,
        status_reason: (matchingAnchors[0]?.unsatisfied_reason ?? 'NOT_EVIDENCED') as AnchorUnsatisfiedReason,
        supporting_evidence_ids: [],
      };
    });

    const limitations = [...profile.limitations];
    if (assessmentState === 'CLAIMED_ONLY') {
      limitations.push('Claimed in skills list or summary duration only; no demonstrated work-unit implementation.');
    }
    if (hasContradictedEvidence) {
      limitations.push('Conflicted evidence excluded from positive competency credit.');
    }

    const assessmentCompleteness: CandidateCompetencyAssessment['credibility_separation']['assessment_completeness'] =
      satisfiedAnchors.length === profile.anchors.length
        ? 'COMPLETE'
        : satisfiedAnchors.length > 0
          ? 'PARTIAL'
          : 'MINIMAL';

    assessments.push(
      CandidateCompetencyAssessmentSchema.parse({
        candidate_id: input.resumeLedger.candidate_id,
        evaluation_id: evaluationId,
        canonical_skill_id: skillId,
        proficiency_profile_id: profile.profile_id,
        proficiency_profile_version: profile.version,
        assessment_state: assessmentState,
        assessed_tier_id: highestTier,
        calibration_status: CALIBRATION_LABEL,
        facet_assessments: facetAssessments,
        satisfied_anchors: satisfiedAnchors,
        missing_anchors: missingAnchors,
        conflicted_anchors: conflictedAnchors,
        supporting_evidence_ids: Array.from(new Set(satisfiedAnchors.flatMap(a => a.supporting_evidence_ids))),
        supporting_domain_signal_ids: Array.from(new Set(satisfiedAnchors.flatMap(a => a.supporting_signal_ids))),
        excluded_evidence: excludedEvidence,
        work_unit_references: workUnitRefs,
        context_coverage: contextCoverage,
        credibility_separation: {
          evidence_credibility: evidenceCredibility,
          ownership_level: ownershipLevel,
          source_verification: 'CANDIDATE_SELF_REPORTED',
          contradiction_status: contradictionStatus,
          assessment_completeness: assessmentCompleteness,
        },
        limitations,
        assessment_policy_version: PROFICIENCY_POLICY_VERSION,
      })
    );
  }

  return CandidateCompetencyReportSchema.parse({
    policy_version: PROFICIENCY_POLICY_VERSION,
    calibration_status: CALIBRATION_LABEL,
    candidate_id: input.resumeLedger.candidate_id,
    evaluation_id: evaluationId,
    assessments,
    profile_coverage_gaps: profileCoverageGaps,
    diagnostics: {
      skills_evaluated: assessments.length,
      facets_evaluated: totalFacetsEvaluated,
      anchors_evaluated: totalAnchorsEvaluated,
      execution_time_ms: Number((performance.now() - start).toFixed(3)),
    },
  });
}
