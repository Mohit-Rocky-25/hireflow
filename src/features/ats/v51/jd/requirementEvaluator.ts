// ============================================================
// HireFlow V5.1 — Module 7: Requirement-to-Competency Evaluator
// Evaluates CanonicalJdRequirements and nested RequirementLogicAST
// against CandidateCompetencyAssessments (Module 6), ResumeFactLedger
// work-unit durations (Module 2), and ClaimIntegrity (Module 3).
// ============================================================

import {
  CandidateCompetencyAssessment,
  CandidateCompetencyReport,
  CanonicalJdLedger,
  CanonicalJdRequirement,
  CanonicalWorkUnit,
  ClaimIntegrityReport,
  RequirementAssessment,
  RequirementAssessmentSchema,
  RequirementEvaluationOutcome,
  RequirementEvaluationReport,
  RequirementEvaluationReportSchema,
  RequirementLeafOutcome,
  RequirementLogicNode,
  ResumeFactLedger,
} from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';
import { evaluateRequirementLogic, LeafEvaluationMap } from './requirementLogicEngine';

export const REQUIREMENT_EVALUATOR_VERSION = 'v5.1.7-req-eval';

const TIER_RANK: Record<string, number> = {
  FOUNDATIONAL: 1,
  APPLIED: 2,
  ADVANCED: 3,
};

const EXPECTED_MIN_TIER_RANK: Record<string, number> = {
  FAMILIARITY: 1,
  PRACTICAL_IMPLEMENTATION: 1,
  INDEPENDENT_DEVELOPMENT: 2,
  ADVANCED_ARCHITECTURAL: 3,
};

type DurationStatus =
  | 'KNOWN_DURATION'
  | 'MINIMUM_DOCUMENTED_DURATION'
  | 'UNKNOWN_DURATION'
  | 'PARTIALLY_DATED'
  | 'INSUFFICIENT_TEMPORAL_EVIDENCE'
  | 'OVERLAPPING_PERIOD';

interface DurationEvaluationResult {
  documented_months: number | null;
  duration_status: DurationStatus;
  has_qualifying_work: boolean;
}

function computeNonOverlappingSkillMonths(
  skillId: string,
  requiredContext: string,
  resumeLedger: ResumeFactLedger
): DurationEvaluationResult {
  const workUnits = resumeLedger.work_units || [];
  const wuById = new Map<string, CanonicalWorkUnit>(workUnits.map(w => [w.work_unit_id, w]));
  const factById = new Map(resumeLedger.facts.map(f => [f.fact_id, f]));

  const allowedContexts = new Set<string>();
  if (requiredContext === 'PROFESSIONAL') {
    allowedContexts.add('EMPLOYMENT');
    allowedContexts.add('CONTRACT');
  } else if (requiredContext === 'INTERNSHIP') {
    allowedContexts.add('INTERNSHIP');
  } else if (requiredContext === 'PERSONAL_PROJECT') {
    allowedContexts.add('PERSONAL_PROJECT');
  } else if (requiredContext === 'ACADEMIC') {
    allowedContexts.add('ACADEMIC_PROJECT');
  } else if (requiredContext === 'FREELANCE') {
    allowedContexts.add('FREELANCING');
  } else {
    allowedContexts.add('EMPLOYMENT');
    allowedContexts.add('CONTRACT');
    allowedContexts.add('INTERNSHIP');
    allowedContexts.add('FREELANCING');
  }

  // Only count work units where the skill is actually evidenced (never unrelated employment dates!)
  const qualifyingWorkUnitIds = new Set<string>();
  for (const ev of resumeLedger.evidence) {
    if (ev.is_duplicate || ev.provenance === 'SKILLS_LIST' || !ev.work_unit_id) continue;
    if (!ev.canonical_skill_ids.includes(skillId)) continue;
    if (ev.claim_support !== 'DEMONSTRATED' && ev.claim_support !== 'ASSISTED') continue;
    const wu = wuById.get(ev.work_unit_id);
    if (!wu || !allowedContexts.has(wu.context_type)) continue;
    qualifyingWorkUnitIds.add(wu.work_unit_id);
  }

  // Merge overlapping date intervals when date_range exists, else sum conservative durations
  const intervals: Array<[number, number]> = [];
  let undatedMonths = 0;
  let undatedUnitCount = 0;

  for (const wuid of qualifyingWorkUnitIds) {
    const wu = wuById.get(wuid);
    const fact = wu ? factById.get(wu.fact_id) : undefined;
    if (!wu || !fact) continue;
    if (fact.date_range) {
      const rangeMatch = fact.date_range.match(/(\d{4}(?:-\d{2})?)\s*[-–to]+\s*(\d{4}(?:-\d{2})?|present|current)/i);
      if (rangeMatch) {
        const parseYm = (d: string, isEnd: boolean) => {
          if (/present|current/i.test(d)) return 2026 * 12 + 11;
          const ym = d.match(/^(\d{4})-(\d{2})$/);
          if (ym) return parseInt(ym[1], 10) * 12 + (parseInt(ym[2], 10) - 1);
          const y = d.match(/^(\d{4})$/);
          if (y) return parseInt(y[1], 10) * 12 + (isEnd ? 11 : 0);
          return null;
        };
        const s = parseYm(rangeMatch[1], false);
        const e = parseYm(rangeMatch[2], true);
        if (s !== null && e !== null && e >= s) {
          intervals.push([s, e + 1]);
          continue;
        }
      }
    }
    if (typeof fact.duration_months === 'number' && fact.duration_months > 0) {
      undatedMonths += fact.duration_months;
    } else {
      undatedUnitCount++;
    }
  }

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  let hadOverlap = false;
  for (const [s, e] of intervals) {
    if (merged.length === 0 || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      hadOverlap = true;
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }

  const intervalMonths = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
  const totalKnown = intervalMonths + undatedMonths;
  const hasQualifyingWork = qualifyingWorkUnitIds.size > 0;

  if (!hasQualifyingWork) {
    return { documented_months: 0, duration_status: 'INSUFFICIENT_TEMPORAL_EVIDENCE', has_qualifying_work: false };
  }
  if (totalKnown === 0 && undatedUnitCount > 0) {
    return { documented_months: null, duration_status: 'UNKNOWN_DURATION', has_qualifying_work: true };
  }
  if (totalKnown > 0 && undatedUnitCount > 0) {
    return { documented_months: totalKnown, duration_status: 'PARTIALLY_DATED', has_qualifying_work: true };
  }
  if (hadOverlap) {
    return { documented_months: totalKnown, duration_status: 'OVERLAPPING_PERIOD', has_qualifying_work: true };
  }
  return { documented_months: totalKnown, duration_status: 'KNOWN_DURATION', has_qualifying_work: true };
}

function evaluateSingleLeaf(
  leafId: string,
  skillId: string | null,
  rawPhrase: string,
  req: CanonicalJdRequirement,
  compBySkill: ReadonlyMap<string, CandidateCompetencyAssessment>,
  resumeLedger: ResumeFactLedger,
  _kb: KnowledgeGovernanceRegistry
): RequirementLeafOutcome {
  if (!skillId || skillId.startsWith('provisional_') || skillId.startsWith('context_')) {
    return {
      leaf_id: leafId,
      canonical_skill_id: skillId,
      raw_phrase: rawPhrase,
      outcome: skillId?.startsWith('context_') ? 'NOT_APPLICABLE' : 'UNRESOLVED',
      candidate_competency_ref: null,
      evidence_references: [],
      supporting_anchors: [],
      missing_anchors: [],
      conflict_references: [],
      explanation: skillId?.startsWith('context_')
        ? 'Informational/contextual clause; not a scored skill requirement.'
        : `Unresolved provisional concept "${rawPhrase}"; preserved without penalty.`,
    };
  }

  const comp = compBySkill.get(skillId);
  if (!comp) {
    return {
      leaf_id: leafId,
      canonical_skill_id: skillId,
      raw_phrase: rawPhrase,
      outcome: 'NOT_DEMONSTRATED',
      candidate_competency_ref: null,
      evidence_references: [],
      supporting_anchors: [],
      missing_anchors: [],
      conflict_references: [],
      explanation: `No candidate evidence or competency assessment found for "${skillId}".`,
    };
  }

  const compRef = `${comp.candidate_id}::${comp.evaluation_id}::${comp.canonical_skill_id}`;
  const conflictRefs = comp.excluded_evidence.map(e => e.evidence_id);

  if (comp.assessment_state === 'CONFLICTED_ASSESSMENT') {
    return {
      leaf_id: leafId,
      canonical_skill_id: skillId,
      raw_phrase: rawPhrase,
      outcome: 'CONFLICTED',
      candidate_competency_ref: compRef,
      evidence_references: comp.supporting_evidence_ids,
      supporting_anchors: comp.satisfied_anchors.map(a => a.anchor_id),
      missing_anchors: comp.missing_anchors.map(a => a.anchor_id),
      conflict_references: conflictRefs,
      explanation: `Candidate evidence for "${skillId}" is conflicted and withheld from positive credit.`,
    };
  }

  if (comp.assessment_state === 'CLAIMED_ONLY' || comp.assessment_state === 'INSUFFICIENT_EVIDENCE') {
    return {
      leaf_id: leafId,
      canonical_skill_id: skillId,
      raw_phrase: rawPhrase,
      outcome: 'PARTIALLY_SATISFIED',
      candidate_competency_ref: compRef,
      evidence_references: comp.supporting_evidence_ids,
      supporting_anchors: comp.satisfied_anchors.map(a => a.anchor_id),
      missing_anchors: comp.missing_anchors.map(a => a.anchor_id),
      conflict_references: conflictRefs,
      explanation: `"${skillId}" is only claimed in skills list or summary without sufficient work-unit demonstration.`,
    };
  }

  if (comp.assessment_state === 'PROFILE_UNAVAILABLE') {
    const hasEv = comp.supporting_evidence_ids.length > 0;
    return {
      leaf_id: leafId,
      canonical_skill_id: skillId,
      raw_phrase: rawPhrase,
      outcome: hasEv ? 'PARTIALLY_SATISFIED' : 'UNRESOLVED',
      candidate_competency_ref: compRef,
      evidence_references: comp.supporting_evidence_ids,
      supporting_anchors: [],
      missing_anchors: [],
      conflict_references: conflictRefs,
      explanation: `Proficiency profile unavailable for "${skillId}"; cannot establish full tier satisfaction.`,
    };
  }

  // ASSESSED
  let outcome: RequirementEvaluationOutcome = 'SATISFIED';
  const reasons: string[] = [`Competency "${skillId}" assessed at tier ${comp.assessed_tier_id || 'NONE'}.`];

  if (req.required_proficiency_expectation) {
    const expectedRank = EXPECTED_MIN_TIER_RANK[req.required_proficiency_expectation] ?? 1;
    const actualRank = comp.assessed_tier_id ? (TIER_RANK[comp.assessed_tier_id] ?? 0) : 0;
    if (actualRank < expectedRank) {
      outcome = 'PARTIALLY_SATISFIED';
      reasons.push(
        `JD requires ${req.required_proficiency_expectation}, but candidate achieved ${comp.assessed_tier_id || 'NONE'}.`
      );
    }
  }

  if (req.duration_requirement && (!req.duration_requirement.skill_id || req.duration_requirement.skill_id === skillId)) {
    const durEval = computeNonOverlappingSkillMonths(
      skillId,
      req.duration_requirement.context,
      resumeLedger
    );
    if (durEval.documented_months === null) {
      outcome = 'PARTIALLY_SATISFIED';
      reasons.push(
        `Requires ${req.duration_requirement.duration_months} months (${req.duration_requirement.context}); qualifying work exists but dates are missing (${durEval.duration_status}).`
      );
    } else if (durEval.documented_months < req.duration_requirement.duration_months) {
      outcome = durEval.has_qualifying_work ? 'PARTIALLY_SATISFIED' : 'NOT_DEMONSTRATED';
      reasons.push(
        `Requires ${req.duration_requirement.duration_months} months (${req.duration_requirement.context}); documented ${durEval.documented_months} months (${durEval.duration_status}).`
      );
    }
  }

  return {
    leaf_id: leafId,
    canonical_skill_id: skillId,
    raw_phrase: rawPhrase,
    outcome,
    candidate_competency_ref: compRef,
    evidence_references: comp.supporting_evidence_ids,
    supporting_anchors: comp.satisfied_anchors.map(a => a.anchor_id),
    missing_anchors: comp.missing_anchors.map(a => a.anchor_id),
    conflict_references: conflictRefs,
    explanation: reasons.join(' '),
  };
}

function outcomeToMatchStatus(outcome: RequirementEvaluationOutcome): 'SATISFIED' | 'PARTIALLY_SATISFIED' | 'NOT_DEMONSTRATED' | 'AMBIGUOUS' | 'NOT_APPLICABLE' {
  if (outcome === 'SATISFIED') return 'SATISFIED';
  if (outcome === 'PARTIALLY_SATISFIED') return 'PARTIALLY_SATISFIED';
  if (outcome === 'UNRESOLVED') return 'AMBIGUOUS';
  if (outcome === 'NOT_APPLICABLE') return 'NOT_APPLICABLE';
  return 'NOT_DEMONSTRATED';
}

export interface EvaluateRequirementsInput {
  jdLedger: CanonicalJdLedger;
  competencyReport: CandidateCompetencyReport;
  resumeLedger: ResumeFactLedger;
  claimIntegrity: ClaimIntegrityReport;
  kb: KnowledgeGovernanceRegistry;
  evaluationId?: string;
}

export function evaluateRequirementsAgainstCompetencies(
  input: EvaluateRequirementsInput
): RequirementEvaluationReport {
  const start = performance.now();
  const evaluationId = input.evaluationId || input.competencyReport.evaluation_id;
  const compBySkill = new Map(
    input.competencyReport.assessments.map(a => [a.canonical_skill_id, a])
  );

  const assessments: RequirementAssessment[] = [];

  for (const req of input.jdLedger.requirements) {
    const classification = req.requirement_classification || (req.requirement_priority === 'PREFERRED' ? 'EXPLICIT_PREFERRED' : req.requirement_priority === 'INFORMATIONAL' ? 'INFORMATIONAL' : 'EXPLICIT_MANDATORY');

    if (req.validation_status === 'AMBIGUOUS' || req.logical_operator === 'UNRESOLVED') {
      assessments.push(
        RequirementAssessmentSchema.parse({
          requirement_id: req.requirement_id,
          jd_document_id: req.jd_document_id,
          evaluation_id: evaluationId,
          candidate_id: input.resumeLedger.candidate_id,
          canonical_skill_id: req.canonical_skill_id,
          requirement_classification: 'UNRESOLVED',
          logical_operator: req.logical_operator,
          outcome: 'UNRESOLVED',
          resolution_status: req.validation_status,
          candidate_competency_ref: null,
          evidence_references: [],
          supporting_anchors: [],
          missing_anchors: [],
          conflict_references: [],
          duration_check: null,
          proficiency_check: null,
          leaf_outcomes: [],
          explanation: req.logic_ast?.unresolvedReason || 'Ambiguous or unresolved requirement preserved without penalty.',
        })
      );
      continue;
    }

    if (
      req.requirement_category === 'CONTEXTUAL_INFORMATION' ||
      req.requirement_category === 'WORK_CONDITION' ||
      classification === 'INFORMATIONAL'
    ) {
      assessments.push(
        RequirementAssessmentSchema.parse({
          requirement_id: req.requirement_id,
          jd_document_id: req.jd_document_id,
          evaluation_id: evaluationId,
          candidate_id: input.resumeLedger.candidate_id,
          canonical_skill_id: req.canonical_skill_id,
          requirement_classification: 'INFORMATIONAL',
          logical_operator: req.logical_operator,
          outcome: 'NOT_APPLICABLE',
          resolution_status: req.validation_status,
          candidate_competency_ref: null,
          evidence_references: [],
          supporting_anchors: [],
          missing_anchors: [],
          conflict_references: [],
          duration_check: null,
          proficiency_check: null,
          leaf_outcomes: [],
          explanation: 'Informational/contextual JD clause; not evaluated as a skill requirement.',
        })
      );
      continue;
    }

    const leafOutcomes: RequirementLeafOutcome[] = [];
    const leafMap: LeafEvaluationMap = {};

    const collectAndEvalLeaves = (node: RequirementLogicNode): void => {
      if (node.operator === 'LEAF' || !node.children || node.children.length === 0) {
        const key = node.requirementId || node.canonicalSkillId || node.nodeId;
        const leafOut = evaluateSingleLeaf(
          key,
          node.canonicalSkillId || (node.operator === 'LEAF' ? req.canonical_skill_id : null),
          node.rawPhrase || node.normalizedName || req.raw_skill_phrase,
          req,
          compBySkill,
          input.resumeLedger,
          input.kb
        );
        leafOutcomes.push(leafOut);
        leafMap[key] = {
          status: outcomeToMatchStatus(leafOut.outcome),
          evidenceQuality:
            leafOut.outcome === 'SATISFIED'
              ? 1
              : leafOut.outcome === 'PARTIALLY_SATISFIED'
                ? 0.5
                : 0,
        };
        return;
      }
      for (const ch of node.children) {
        collectAndEvalLeaves(ch);
      }
    };

    if (req.logic_ast) {
      collectAndEvalLeaves(req.logic_ast);
    } else {
      const leafOut = evaluateSingleLeaf(
        req.requirement_id,
        req.canonical_skill_id,
        req.raw_skill_phrase,
        req,
        compBySkill,
        input.resumeLedger,
        input.kb
      );
      leafOutcomes.push(leafOut);
      leafMap[req.requirement_id] = {
        status: outcomeToMatchStatus(leafOut.outcome),
        evidenceQuality: leafOut.outcome === 'SATISFIED' ? 1 : leafOut.outcome === 'PARTIALLY_SATISFIED' ? 0.5 : 0,
      };
    }

    let overallOutcome: RequirementEvaluationOutcome;
    if (req.logic_ast && req.logic_ast.operator !== 'LEAF') {
      const groupEval = evaluateRequirementLogic(req.logic_ast, leafMap);
      if (groupEval.status === 'SATISFIED') overallOutcome = 'SATISFIED';
      else if (groupEval.status === 'PARTIALLY_SATISFIED' || groupEval.status === 'WEAK_EVIDENCE') {
        overallOutcome = 'PARTIALLY_SATISFIED';
      } else if (groupEval.status === 'AMBIGUOUS') overallOutcome = 'UNRESOLVED';
      else if (groupEval.status === 'NOT_APPLICABLE') overallOutcome = 'NOT_APPLICABLE';
      else if (leafOutcomes.every(l => l.outcome === 'CONFLICTED')) overallOutcome = 'CONFLICTED';
      else overallOutcome = 'NOT_DEMONSTRATED';
    } else {
      overallOutcome = leafOutcomes[0]?.outcome ?? 'NOT_DEMONSTRATED';
    }

    // Duration & proficiency diagnostics on single-skill leaf
    const primaryComp = compBySkill.get(req.canonical_skill_id);
    const durationCheck =
      req.duration_requirement && req.duration_requirement.skill_id
        ? (() => {
            const durEval = computeNonOverlappingSkillMonths(
              req.duration_requirement.skill_id,
              req.duration_requirement.context,
              input.resumeLedger
            );
            const satisfied =
              durEval.documented_months !== null &&
              durEval.documented_months >= req.duration_requirement.duration_months;
            return {
              required_months: req.duration_requirement.duration_months,
              required_context: req.duration_requirement.context,
              documented_months: durEval.documented_months,
              duration_status: durEval.duration_status,
              satisfied,
              reason:
                durEval.documented_months === null
                  ? `Qualifying work exists without dates (${durEval.duration_status}); cannot verify ${req.duration_requirement.duration_months} months without manufacturing dates.`
                  : satisfied
                    ? `Documented ${durEval.documented_months} months (${durEval.duration_status}) meets required ${req.duration_requirement.duration_months} months.`
                    : `Documented ${durEval.documented_months} months (${durEval.duration_status}) is below required ${req.duration_requirement.duration_months} months (${req.duration_requirement.context}).`,
            };
          })()
        : null;

    const proficiencyCheck = req.required_proficiency_expectation
      ? {
          expected_level: req.required_proficiency_expectation,
          assessed_tier_id: primaryComp?.assessed_tier_id ?? null,
          satisfied:
            primaryComp?.assessed_tier_id !== null &&
            primaryComp?.assessed_tier_id !== undefined &&
            (TIER_RANK[primaryComp.assessed_tier_id] ?? 0) >=
              (EXPECTED_MIN_TIER_RANK[req.required_proficiency_expectation] ?? 1),
          reason: primaryComp
            ? `Expected ${req.required_proficiency_expectation}; assessed tier is ${primaryComp.assessed_tier_id || 'NONE'}.`
            : `Expected ${req.required_proficiency_expectation}; no competency assessment available.`,
        }
      : null;

    assessments.push(
      RequirementAssessmentSchema.parse({
        requirement_id: req.requirement_id,
        jd_document_id: req.jd_document_id,
        evaluation_id: evaluationId,
        candidate_id: input.resumeLedger.candidate_id,
        canonical_skill_id: req.canonical_skill_id,
        requirement_classification: classification,
        logical_operator: req.logical_operator,
        outcome: overallOutcome,
        resolution_status: req.validation_status,
        candidate_competency_ref: leafOutcomes.find(l => l.candidate_competency_ref)?.candidate_competency_ref ?? null,
        evidence_references: Array.from(new Set(leafOutcomes.flatMap(l => l.evidence_references))),
        supporting_anchors: Array.from(new Set(leafOutcomes.flatMap(l => l.supporting_anchors))),
        missing_anchors: Array.from(new Set(leafOutcomes.flatMap(l => l.missing_anchors))),
        conflict_references: Array.from(new Set(leafOutcomes.flatMap(l => l.conflict_references))),
        duration_check: durationCheck,
        proficiency_check: proficiencyCheck,
        leaf_outcomes: leafOutcomes,
        explanation: leafOutcomes.map(l => l.explanation).join(' | ') || 'Evaluated.',
      })
    );
  }

  return RequirementEvaluationReportSchema.parse({
    policy_version: REQUIREMENT_EVALUATOR_VERSION,
    jd_document_id: input.jdLedger.jd_document_id,
    evaluation_id: evaluationId,
    candidate_id: input.resumeLedger.candidate_id,
    assessments,
    diagnostics: {
      total_requirements: assessments.length,
      satisfied_count: assessments.filter(a => a.outcome === 'SATISFIED').length,
      partially_satisfied_count: assessments.filter(a => a.outcome === 'PARTIALLY_SATISFIED').length,
      not_demonstrated_count: assessments.filter(a => a.outcome === 'NOT_DEMONSTRATED').length,
      conflicted_count: assessments.filter(a => a.outcome === 'CONFLICTED').length,
      unresolved_count: assessments.filter(a => a.outcome === 'UNRESOLVED').length,
      execution_time_ms: Number((performance.now() - start).toFixed(3)),
    },
  });
}
