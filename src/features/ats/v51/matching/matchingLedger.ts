// ============================================================
// HireFlow V5.1 P0 — Phase 7: Central JD-to-Resume Matching Ledger
// Every candidate match references a valid canonical JD requirement_id
// and a valid non-duplicate resume evidence_id.
// ============================================================

import {
  CanonicalJdLedger,
  CanonicalJdRequirement,
  CentralMatchingLedger,
  CentralMatchingLedgerSchema,
  ClaimIntegrityReport,
  EvidenceDispositionRecord,
  MatchOutcome,
  MatchingLedgerRecord,
  ResumeEvidenceEntry,
  ResumeFactLedger,
} from '../types';
import { runClaimIntegrityAnalysis } from '../integrity/claimIntegrityEngine';
import {
  getDefaultKnowledgeGovernanceRegistry,
  KnowledgeGovernanceRegistry,
} from '../knowledge/knowledgeGovernance';
import { evaluateRequirementLogic, LeafEvaluationMap } from '../jd/requirementLogicEngine';

export const MATCHING_LEDGER_VERSION = 'v5.1.0-matching-ledger';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scoreEvidenceEntry(
  ev: ResumeEvidenceEntry,
  disposition?: EvidenceDispositionRecord,
  isSummaryDurationOnly = false
): {
  status: MatchOutcome;
  quality: number;
} {
  if (disposition && !disposition.eligible_for_positive_credit) {
    return { status: 'NOT_DEMONSTRATED', quality: 0 };
  }
  if (isSummaryDurationOnly) {
    return { status: 'NOT_DEMONSTRATED', quality: 0 };
  }
  if (ev.claim_support === 'NEGATED' || ev.claim_support === 'CONTRADICTED') {
    return { status: 'NOT_DEMONSTRATED', quality: 0 };
  }
  if (ev.claim_support === 'LISTED_ONLY') {
    return { status: 'WEAK_EVIDENCE', quality: 0.3 };
  }
  if (ev.claim_support === 'ASSISTED' || ev.attribution === 'OBSERVER') {
    return { status: 'PARTIALLY_SATISFIED', quality: 0.55 };
  }
  if (ev.maturity === 'PRODUCTION' && ev.attribution === 'DIRECT_OWNER') {
    return { status: 'SATISFIED', quality: 1.0 };
  }
  return { status: 'SATISFIED', quality: 0.85 };
}

function findBestEvidenceForSkill(
  skillId: string,
  rawPhrase: string,
  nonDupEvidence: ResumeEvidenceEntry[],
  kb: KnowledgeGovernanceRegistry,
  allowedAlternatives: string[] = [],
  dispositionByEvId?: ReadonlyMap<string, EvidenceDispositionRecord>,
  summaryDurationFactIds?: ReadonlySet<string>
): {
  evidence: ResumeEvidenceEntry | null;
  status: MatchOutcome;
  quality: number;
  relationship: MatchingLedgerRecord['relationship_type'];
  reason: string;
} {
  let best: {
    evidence: ResumeEvidenceEntry;
    status: MatchOutcome;
    quality: number;
    relationship: MatchingLedgerRecord['relationship_type'];
    reason: string;
  } | null = null;

  const phraseRegex = rawPhrase
    ? new RegExp(`(?<![A-Za-z0-9+#.])${escapeRegex(rawPhrase)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i')
    : null;

  const canonicalEntry = !skillId.startsWith('provisional_')
    ? kb.getCanonicalSkillById(skillId)
    : undefined;
  const packAliasRegexes =
    canonicalEntry && canonicalEntry.sources.some(s => s.startsWith('pack:') || s.startsWith('config_pack:') || s.startsWith('promoted:'))
      ? Array.from(new Set([canonicalEntry.canonical, ...canonicalEntry.aliases]))
          .filter(Boolean)
          .map(term => ({
            term,
            regex: new RegExp(`(?<![A-Za-z0-9+#.])${escapeRegex(term)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i'),
          }))
      : [];

  for (const ev of nonDupEvidence) {
    const disposition = dispositionByEvId?.get(ev.evidence_id);
    if (disposition && !disposition.eligible_for_positive_credit) continue;
    if (summaryDurationFactIds?.has(ev.fact_id)) continue;
    if (ev.claim_support === 'NEGATED' || ev.claim_support === 'CONTRADICTED') continue;

    // 1. Direct skillId match, provisional phrase match, or governed pack alias match
    const directIdMatch = ev.canonical_skill_ids.includes(skillId);
    const provisionalPhraseMatch =
      skillId.startsWith('provisional_') &&
      phraseRegex !== null &&
      phraseRegex.test(ev.source_quote);
    const governedPackMatch =
      !directIdMatch &&
      packAliasRegexes.some(
        ({ term, regex }) =>
          regex.test(ev.source_quote) && kb.isAliasMatchValidInContext(term, ev.source_quote, skillId)
      );

    if (directIdMatch || provisionalPhraseMatch || governedPackMatch) {
      const scored = scoreEvidenceEntry(ev, disposition);
      if (!best || scored.quality > best.quality) {
        best = {
          evidence: ev,
          status: scored.status,
          quality: scored.quality,
          relationship: 'DIRECT_MATCH',
          reason: directIdMatch
            ? `Direct canonical match for "${skillId}" in ${ev.provenance}.`
            : `Exact phrase match for provisional concept "${rawPhrase}" in ${ev.provenance}.`,
        };
      }
      continue;
    }

    // 2. Check governed KB substitution (only TRUE_EQUIVALENT or EXPLICIT_ALTERNATIVE)
    for (const candSkillId of ev.canonical_skill_ids) {
      const sub = kb.canSubstitute(skillId, candSkillId, allowedAlternatives);
      if (sub.allowed) {
        const scored = scoreEvidenceEntry(ev, disposition);
        const adjustedQuality = sub.relationship === 'TRUE_EQUIVALENT' ? scored.quality * 0.95 : scored.quality;
        if (!best || adjustedQuality > best.quality) {
          best = {
            evidence: ev,
            status: scored.status,
            quality: adjustedQuality,
            relationship: sub.relationship,
            reason: sub.reason,
          };
        }
      }
    }
  }

  if (best) return best;

  return {
    evidence: null,
    status: 'NOT_DEMONSTRATED',
    quality: 0,
    relationship: 'NONE',
    reason: `No valid resume evidence found for "${rawPhrase || skillId}".`,
  };
}

function buildLeafMapForRequirement(
  req: CanonicalJdRequirement,
  nonDupEvidence: ResumeEvidenceEntry[],
  kb: KnowledgeGovernanceRegistry,
  dispositionByEvId?: ReadonlyMap<string, EvidenceDispositionRecord>,
  summaryDurationFactIds?: ReadonlySet<string>
): { leafMap: LeafEvaluationMap; bestEvidence: ResumeEvidenceEntry | null; bestRel: MatchingLedgerRecord['relationship_type']; reason: string } {
  const leafMap: LeafEvaluationMap = {};
  let bestEvidence: ResumeEvidenceEntry | null = null;
  let bestQuality = -1;
  let bestRel: MatchingLedgerRecord['relationship_type'] = 'NONE';
  let bestReason = `No evidence found for "${req.normalized_name}".`;

  const ast = req.logic_ast;
  if (!ast || !ast.children || ast.children.length === 0) {
    const res = findBestEvidenceForSkill(req.canonical_skill_id, req.raw_skill_phrase, nonDupEvidence, kb, [], dispositionByEvId, summaryDurationFactIds);
    leafMap[req.requirement_id] = { status: res.status, evidenceQuality: res.quality };
    return {
      leafMap,
      bestEvidence: res.evidence,
      bestRel: res.relationship,
      reason: res.reason,
    };
  }

  function visitNode(node: NonNullable<CanonicalJdRequirement['logic_ast']>, inAnyOf: boolean, siblingSkillIds: string[]): void {
    const children = node.children || [];
    if (node.operator === 'LEAF' || children.length === 0) {
      const cSkillId = node.canonicalSkillId || node.nodeId;
      const cPhrase = node.rawPhrase || node.normalizedName || cSkillId;
      const allowedAlts = inAnyOf ? siblingSkillIds : [];
      const res = findBestEvidenceForSkill(cSkillId, cPhrase, nonDupEvidence, kb, allowedAlts, dispositionByEvId, summaryDurationFactIds);
      const key = node.requirementId || node.canonicalSkillId || node.nodeId;
      leafMap[key] = { status: res.status, evidenceQuality: res.quality };
      if (res.evidence && res.quality > bestQuality) {
        bestQuality = res.quality;
        bestEvidence = res.evidence;
        bestRel = res.relationship;
        bestReason = res.reason;
      }
      return;
    }

    const childSkillIds = children.map(c => c.canonicalSkillId).filter((id): id is string => Boolean(id));
    for (const child of children) {
      visitNode(child, node.operator === 'ANY_OF', childSkillIds);
    }
  }

  const topSkillIds = ast.children.map(c => c.canonicalSkillId).filter((id): id is string => Boolean(id));
  for (const child of ast.children) {
    visitNode(child, ast.operator === 'ANY_OF', topSkillIds);
  }

  return { leafMap, bestEvidence, bestRel, reason: bestReason };
}

/**
 * Builds the CentralMatchingLedger linking validated CanonicalJdRequirements
 * to non-duplicate ResumeEvidenceEntries.
 */
export function buildCentralMatchingLedger(
  jdLedger: CanonicalJdLedger,
  resumeLedger: ResumeFactLedger,
  kb: KnowledgeGovernanceRegistry = getDefaultKnowledgeGovernanceRegistry(),
  claimIntegrity?: ClaimIntegrityReport
): CentralMatchingLedger {
  const resolvedIntegrity = claimIntegrity || runClaimIntegrityAnalysis(resumeLedger);
  const dispositionByEvId = new Map(resolvedIntegrity.dispositions.map(d => [d.evidence_id, d]));
  const summaryDurationFactIds = new Set(
    resumeLedger.facts.filter(f => f.fact_type === 'SUMMARY_DURATION_CLAIM').map(f => f.fact_id)
  );
  const nonDupEvidence = resumeLedger.evidence.filter(e => !e.is_duplicate);
  const records: MatchingLedgerRecord[] = [];
  let matchCounter = 0;

  for (const req of jdLedger.requirements) {
    const matchId = `match_${++matchCounter}`;

    if (req.validation_status === 'REJECTED') {
      records.push({
        match_id: matchId,
        candidate_id: resumeLedger.candidate_id,
        requirement_id: req.requirement_id,
        evidence_id: null,
        canonical_skill_id: req.canonical_skill_id,
        relationship_type: 'NONE',
        match_status: 'REJECTED_REQUIREMENT',
        evidence_quality: 0,
        provenance: 'NONE',
        maturity: 'UNKNOWN',
        attribution: 'UNKNOWN',
        confidence: 1.0,
        group_id: req.group_id,
        scoring_eligibility: 'EXCLUDED_INVALID_REQ',
        decision_reason: 'Requirement rejected during JD validation; excluded from scoring.',
      });
      continue;
    }

    if (req.validation_status === 'AMBIGUOUS' || req.logical_operator === 'UNRESOLVED') {
      records.push({
        match_id: matchId,
        candidate_id: resumeLedger.candidate_id,
        requirement_id: req.requirement_id,
        evidence_id: null,
        canonical_skill_id: req.canonical_skill_id,
        relationship_type: 'NONE',
        match_status: 'AMBIGUOUS',
        evidence_quality: 0,
        provenance: 'NONE',
        maturity: 'UNKNOWN',
        attribution: 'UNKNOWN',
        confidence: 0.5,
        group_id: req.group_id,
        scoring_eligibility: 'EXCLUDED_AMBIGUOUS',
        decision_reason: 'Ambiguous compound requirement; preserved unresolved without penalty.',
      });
      continue;
    }

    if (req.validation_status === 'NEEDS_REVIEW' || req.validation_status === 'INCOMPLETE') {
      const probe = findBestEvidenceForSkill(
        req.canonical_skill_id,
        req.raw_skill_phrase,
        nonDupEvidence,
        kb,
        [],
        dispositionByEvId,
        summaryDurationFactIds
      );
      records.push({
        match_id: matchId,
        candidate_id: resumeLedger.candidate_id,
        requirement_id: req.requirement_id,
        evidence_id: probe.evidence?.evidence_id || null,
        canonical_skill_id: req.canonical_skill_id,
        relationship_type: probe.relationship,
        match_status: probe.status,
        evidence_quality: Number(probe.quality.toFixed(3)),
        provenance: probe.evidence?.provenance || 'NONE',
        maturity: probe.evidence?.maturity || 'UNKNOWN',
        attribution: probe.evidence?.attribution || 'UNKNOWN',
        confidence: req.confidence,
        group_id: req.group_id,
        scoring_eligibility: 'EXCLUDED_NON_SCOREABLE',
        decision_reason: `Requirement status ${req.validation_status} (provisional/unreviewed); excluded from scoring until validated.`,
      });
      continue;
    }

    if (!req.scoreable) {
      // Child of a PARENT_CHILD group: evaluate for transparency & partial coverage, but mark EXCLUDED_NON_SCOREABLE so parent carries the single score weight
      if (req.parent_requirement_id !== null && req.requirement_category === 'SKILL') {
        const childProbe = findBestEvidenceForSkill(
          req.canonical_skill_id,
          req.raw_skill_phrase,
          nonDupEvidence,
          kb,
          [],
          dispositionByEvId,
          summaryDurationFactIds
        );
        records.push({
          match_id: matchId,
          candidate_id: resumeLedger.candidate_id,
          requirement_id: req.requirement_id,
          evidence_id: childProbe.evidence?.evidence_id || null,
          canonical_skill_id: req.canonical_skill_id,
          relationship_type: childProbe.relationship,
          match_status: childProbe.status,
          evidence_quality: Number(childProbe.quality.toFixed(3)),
          provenance: childProbe.evidence?.provenance || 'NONE',
          maturity: childProbe.evidence?.maturity || 'UNKNOWN',
          attribution: childProbe.evidence?.attribution || 'UNKNOWN',
          confidence: req.confidence,
          group_id: req.group_id,
          scoring_eligibility: 'EXCLUDED_NON_SCOREABLE',
          decision_reason: `Child of PARENT_CHILD group (${req.parent_requirement_id}); scored via parent aggregate.`,
        });
        continue;
      }

      records.push({
        match_id: matchId,
        candidate_id: resumeLedger.candidate_id,
        requirement_id: req.requirement_id,
        evidence_id: null,
        canonical_skill_id: req.canonical_skill_id,
        relationship_type: 'NONE',
        match_status: 'NOT_APPLICABLE',
        evidence_quality: 0,
        provenance: 'NONE',
        maturity: 'UNKNOWN',
        attribution: 'UNKNOWN',
        confidence: 1.0,
        group_id: req.group_id,
        scoring_eligibility: 'EXCLUDED_NON_SCOREABLE',
        decision_reason: `Non-scoreable category (${req.requirement_category}).`,
      });
      continue;
    }

    // Scoreable requirement (LEAF, ANY_OF, AT_LEAST_N, PARENT_CHILD, ALL_OF)
    if (req.logic_ast && req.logic_ast.children && req.logic_ast.children.length > 0) {
      const { leafMap, bestEvidence, bestRel, reason } = buildLeafMapForRequirement(
        req,
        nonDupEvidence,
        kb,
        dispositionByEvId,
        summaryDurationFactIds
      );
      const groupEval = evaluateRequirementLogic(req.logic_ast, leafMap);

      records.push({
        match_id: matchId,
        candidate_id: resumeLedger.candidate_id,
        requirement_id: req.requirement_id,
        evidence_id: bestEvidence?.evidence_id || null,
        canonical_skill_id: req.canonical_skill_id,
        relationship_type: bestRel,
        match_status: groupEval.status,
        evidence_quality: Number(groupEval.scoreCreditRatio.toFixed(3)),
        provenance: bestEvidence?.provenance || 'NONE',
        maturity: bestEvidence?.maturity || 'UNKNOWN',
        attribution: bestEvidence?.attribution || 'UNKNOWN',
        confidence: req.confidence,
        group_id: req.group_id,
        scoring_eligibility: 'ELIGIBLE',
        decision_reason:
          groupEval.status === 'SATISFIED'
            ? `Group (${req.logical_operator}) satisfied (${groupEval.satisfiedCount}/${groupEval.requiredCount}): ${reason}`
            : `Group (${req.logical_operator}) status ${groupEval.status} (${groupEval.satisfiedCount}/${groupEval.requiredCount}): ${reason}`,
      });
      continue;
    }

    const single = findBestEvidenceForSkill(
      req.canonical_skill_id,
      req.raw_skill_phrase,
      nonDupEvidence,
      kb,
      [],
      dispositionByEvId,
      summaryDurationFactIds
    );
    records.push({
      match_id: matchId,
      candidate_id: resumeLedger.candidate_id,
      requirement_id: req.requirement_id,
      evidence_id: single.evidence?.evidence_id || null,
      canonical_skill_id: req.canonical_skill_id,
      relationship_type: single.relationship,
      match_status: single.status,
      evidence_quality: Number(single.quality.toFixed(3)),
      provenance: single.evidence?.provenance || 'NONE',
      maturity: single.evidence?.maturity || 'UNKNOWN',
      attribution: single.evidence?.attribution || 'UNKNOWN',
      confidence: req.confidence,
      group_id: req.group_id,
      scoring_eligibility: 'ELIGIBLE',
      decision_reason: single.reason,
    });
  }

  return CentralMatchingLedgerSchema.parse({
    ledger_id: `match_ledger_${jdLedger.jd_hash}_${resumeLedger.resume_hash}`,
    jd_ledger_id: jdLedger.ledger_id,
    resume_ledger_id: resumeLedger.ledger_id,
    records,
    version: MATCHING_LEDGER_VERSION,
  });
}
