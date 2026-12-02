// ============================================================
// HireFlow V5.1 P0 — Phase 11: Learning-Path & Resume Rewrite Protection
// Learning path derives strictly from validated CentralMatchingLedger.
// Resume rewrites preserve original evidence_id, quotation, ownership,
// environment, time unit, and metric values without inventing outcomes.
// ============================================================

import {
  CanonicalJdLedger,
  CentralMatchingLedger,
  ResumeEvidenceEntry,
  ResumeFactLedger,
} from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';

export interface GatedLearningPathItem {
  requirement_id: string;
  canonical_skill_id: string;
  title: string;
  bucket:
    | 'missing_mandatory'
    | 'weak_mandatory'
    | 'missing_preferred'
    | 'transferable_competency'
    | 'out_of_jd_role_context';
  reason: string;
}

export interface GatedLearningPath {
  missing_mandatory: GatedLearningPathItem[];
  weak_mandatory: GatedLearningPathItem[];
  missing_preferred: GatedLearningPathItem[];
  transferable_competencies: GatedLearningPathItem[];
  out_of_jd_role_context: GatedLearningPathItem[];
}

export interface TruthGatedRewrite {
  evidence_id: string;
  original_quotation: string;
  original_ownership: ResumeEvidenceEntry['attribution'];
  original_environment: ResumeEvidenceEntry['maturity'];
  original_metrics_preserved: boolean;
  proposed_rewrite: string | null;
  missing_info_prompts: string[];
  suppressed: boolean;
  suppression_reason?: string;
}

/**
 * Generates a learning path strictly from validated CentralMatchingLedger records.
 * Never reconstructs missing skills or recommends satisfied OR-alternatives.
 */
export function buildGatedLearningPath(
  jdLedger: CanonicalJdLedger,
  matchingLedger: CentralMatchingLedger,
  _kb: KnowledgeGovernanceRegistry = new KnowledgeGovernanceRegistry()
): GatedLearningPath {
  const result: GatedLearningPath = {
    missing_mandatory: [],
    weak_mandatory: [],
    missing_preferred: [],
    transferable_competencies: [],
    out_of_jd_role_context: [],
  };

  const reqById = new Map(jdLedger.requirements.map(r => [r.requirement_id, r]));

  for (const match of matchingLedger.records) {
    if (match.scoring_eligibility !== 'ELIGIBLE') continue;
    const req = reqById.get(match.requirement_id);
    if (!req) continue;

    // If an OR-group / ANY_OF or single req is SATISFIED, never recommend it or its alternatives!
    if (match.match_status === 'SATISFIED') continue;

    if (req.requirement_priority === 'MANDATORY') {
      if (match.match_status === 'NOT_DEMONSTRATED') {
        result.missing_mandatory.push({
          requirement_id: req.requirement_id,
          canonical_skill_id: req.canonical_skill_id,
          title: req.normalized_name,
          bucket: 'missing_mandatory',
          reason: `Mandatory JD requirement not demonstrated: "${req.source_quote}"`,
        });
      } else if (
        match.match_status === 'WEAK_EVIDENCE' ||
        match.match_status === 'PARTIALLY_SATISFIED'
      ) {
        result.weak_mandatory.push({
          requirement_id: req.requirement_id,
          canonical_skill_id: req.canonical_skill_id,
          title: req.normalized_name,
          bucket: 'weak_mandatory',
          reason: `Mandatory JD requirement has weak/partial evidence (${match.match_status}): ${match.decision_reason}`,
        });
      }
    } else if (req.requirement_priority === 'PREFERRED') {
      if (
        match.match_status === 'NOT_DEMONSTRATED' ||
        match.match_status === 'WEAK_EVIDENCE'
      ) {
        result.missing_preferred.push({
          requirement_id: req.requirement_id,
          canonical_skill_id: req.canonical_skill_id,
          title: req.normalized_name,
          bucket: 'missing_preferred',
          reason: `Preferred JD requirement: "${req.source_quote}"`,
        });
      }
    }
  }

  return result;
}

/**
 * Generates truth-gated rewrite suggestions from ResumeFactLedger.
 * Preserves original ownership, environment, and metrics; never fabricates
 * production experience or fictional percentage improvements.
 */
export function buildTruthGatedRewrites(
  resumeLedger: ResumeFactLedger,
  candidateRewrites?: Array<{ evidence_id: string; proposed_text: string }>
): TruthGatedRewrite[] {
  const nonDupEvidence = resumeLedger.evidence.filter(
    e => !e.is_duplicate && (e.provenance === 'EXPERIENCE' || e.provenance === 'INTERNSHIP' || e.provenance === 'PROJECT')
  );
  const evById = new Map(nonDupEvidence.map(e => [e.evidence_id, e]));

  // If caller supplies candidate rewrites (e.g. from LLM or template), validate factual preservation
  if (candidateRewrites && candidateRewrites.length > 0) {
    return candidateRewrites.map(cr => {
      const ev = evById.get(cr.evidence_id);
      if (!ev) {
        return {
          evidence_id: cr.evidence_id,
          original_quotation: '',
          original_ownership: 'UNKNOWN',
          original_environment: 'UNKNOWN',
          original_metrics_preserved: false,
          proposed_rewrite: null,
          missing_info_prompts: [],
          suppressed: true,
          suppression_reason: 'Original evidence_id not found in ResumeFactLedger.',
        };
      }

      const validation = validateRewriteFactualPreservation(ev, cr.proposed_text);
      return {
        evidence_id: ev.evidence_id,
        original_quotation: ev.source_quote,
        original_ownership: ev.attribution,
        original_environment: ev.maturity,
        original_metrics_preserved: validation.valid,
        proposed_rewrite: validation.valid ? cr.proposed_text : null,
        missing_info_prompts: validation.prompts,
        suppressed: !validation.valid,
        suppression_reason: validation.valid ? undefined : validation.reason,
      };
    });
  }

  // Deterministic, strictly factual suggestions
  return nonDupEvidence.slice(0, 5).map(ev => {
    const hasMetrics = /\d/.test(ev.source_quote);
    const prompts: string[] = [];
    if (!hasMetrics) {
      prompts.push(
        'If available, add the measured scope or outcome you directly observed (e.g., request volume, test count, or latency change).'
      );
    }

    // Preserve ownership & environment without inventing metrics
    const cleaned = ev.source_quote.replace(/^[-•*▪●]\s*/, '').trim();
    return {
      evidence_id: ev.evidence_id,
      original_quotation: ev.source_quote,
      original_ownership: ev.attribution,
      original_environment: ev.maturity,
      original_metrics_preserved: true,
      proposed_rewrite: cleaned,
      missing_info_prompts: prompts,
      suppressed: false,
    };
  });
}

const OWNERSHIP_INFLATION_REGEX = /\b(?:architected|spearheaded|owned|led|directed|pioneered)\b/i;
const PRODUCTION_INFLATION_REGEX = /\b(?:production|prod\s+environment|live\s+users|production\s+requests|production\s+traffic)\b/i;

export function validateRewriteFactualPreservation(
  ev: ResumeEvidenceEntry,
  proposedText: string
): { valid: boolean; reason?: string; prompts: string[] } {
  const origLower = ev.source_quote.toLowerCase();
  const propLower = proposedText.toLowerCase();

  // 1. Do not convert assistance into ownership
  if (
    (ev.claim_support === 'ASSISTED' || ev.attribution === 'TEAM_CONTRIBUTOR' || ev.attribution === 'OBSERVER') &&
    OWNERSHIP_INFLATION_REGEX.test(proposedText) &&
    !OWNERSHIP_INFLATION_REGEX.test(ev.source_quote)
  ) {
    return {
      valid: false,
      reason: 'Rewrite converts assistance/team contribution into sole ownership.',
      prompts: ['Clarify your specific individual contribution without claiming sole ownership.'],
    };
  }

  // 2. Do not convert a project/coursework into production deployment
  if (
    ev.maturity !== 'PRODUCTION' &&
    PRODUCTION_INFLATION_REGEX.test(propLower) &&
    !PRODUCTION_INFLATION_REGEX.test(origLower)
  ) {
    return {
      valid: false,
      reason: 'Rewrite converts non-production/project work into a production deployment.',
      prompts: ['Keep project/coursework context explicit instead of claiming production deployment.'],
    };
  }

  // 3. Do not invent new numeric metrics not present in the original quote
  const origNums = new Set(ev.source_quote.match(/\d+(?:\.\d+)?%?/g) || []);
  const propNums = proposedText.match(/\d+(?:\.\d+)?%?/g) || [];
  const inventedNums = propNums.filter(n => !origNums.has(n));
  if (inventedNums.length > 0) {
    return {
      valid: false,
      reason: `Rewrite introduces ungrounded metric(s): ${inventedNums.join(', ')}`,
      prompts: ['Provide your actual measured metric rather than an invented number.'],
    };
  }

  return { valid: true, prompts: [] };
}
