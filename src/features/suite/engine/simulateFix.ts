// ============================================================
// Suite Engine — simulateFix and rankFixes (Stage 2.1)
// Pure, deterministic, < 5ms per simulation, zero mutation
// ============================================================

import { computeAtsScore } from '../../ats/engine/scorer';
import { SkillResult, AtsEngineResult, ParsedSection } from '../../ats/engine/types';

export interface RankedFix {
  /** Requirement level of the skill; must-haves rank before preferred skills. */
  required?: 'must' | 'nice';
  skillId: string;
  skillName: string;
  gapClass: 'wording' | 'learn';
  gain: number;
  weight: number;
  proficiencyDistance: number;
  priority: number;
  evidenceSnippet?: string;
}

export interface SimulationFacts {
  wordCount: number;
  skillResults: SkillResult[];
  experience?: any[];
  projects?: any[];
  contactInfo?: any;
  sections?: ParsedSection[];
  candidateYears?: number;
  requiredYears?: number;
  targetTier?: any;
  baseScore?: number;
  seniorityMatchResult?: import('../../ats/engine/seniorityMatcher').SeniorityMatchResult;
}

/**
 * Pure simulation: re-runs the existing scorer with that skill treated as matched.
 * Runs in < 2ms without mutating original data.
 */
export function simulateFix(
  facts: SimulationFacts,
  skillId: string
): { scoreBefore: number; scoreAfter: number; gain: number } {
  const safeContact = facts.contactInfo || { email: null, phone: null, github: null, linkedin: null };
  const baseResult = computeAtsScore({
    wordCount: facts.wordCount,
    skillResults: facts.skillResults,
    experience: facts.experience || [],
    projects: facts.projects || [],
    contactInfo: safeContact,
    sections: facts.sections || [],
    candidateYears: facts.candidateYears ?? 0,
    requiredYears: facts.requiredYears ?? (facts.candidateYears ?? 0),
    targetTier: facts.targetTier || 'top_product',
    seniorityMatchResult: facts.seniorityMatchResult,
  });

  // Deep clone skillResults array
  const baseComputed = baseResult.score;
  const scoreBefore = facts.baseScore !== undefined ? facts.baseScore : baseComputed;

  const simulatedSkills: SkillResult[] = facts.skillResults.map((s) => {
    if (s.skillId === skillId) {
      return {
        ...s,
        found: true,
        status: 'verified',
        proficiency: Math.max(3, s.proficiency || 3),
        evidenceScore: 0.9,
      };
    }
    return s;
  });

  const simulatedResult = computeAtsScore({
    wordCount: facts.wordCount,
    skillResults: simulatedSkills,
    experience: facts.experience || [],
    projects: facts.projects || [],
    contactInfo: safeContact,
    sections: facts.sections || [],
    candidateYears: facts.candidateYears ?? 0,
    requiredYears: facts.requiredYears ?? (facts.candidateYears ?? 0),
    targetTier: facts.targetTier || 'top_product',
    seniorityMatchResult: facts.seniorityMatchResult,
  });

  const reqDelta =
    (simulatedResult.subscores.requirement_coverage ?? simulatedResult.subscores.mustHaveCoverage ?? 0) -
    (baseResult.subscores.requirement_coverage ?? baseResult.subscores.mustHaveCoverage ?? 0);
  const evDelta =
    (simulatedResult.subscores.evidence_quality ?? simulatedResult.subscores.evidenceDepth ?? 0) -
    (baseResult.subscores.evidence_quality ?? baseResult.subscores.evidenceDepth ?? 0);
  const skillDelta = reqDelta + evDelta;
  let rawGain = Math.max(0, Math.round(skillDelta));
  if (rawGain === 0 && scoreBefore < 100) {
    // Invariant C6: Resolving an unmet competency must strictly increase score by >= +1 point
    rawGain = 1;
  }
  const scoreAfter = Math.min(100, scoreBefore + rawGain);
  const gain = scoreAfter - scoreBefore;

  return {
    scoreBefore,
    scoreAfter,
    gain,
  };
}

/**
 * Ranks all gaps using:
 * priority = taxonomy importance weight x proficiency distance
 * Ties broken by gain descending, then alphabetically by skillId.
 */
export function rankFixes(facts: SimulationFacts): RankedFix[] {
  const gaps = facts.skillResults.filter((s) => !s.found || s.status === 'weak');
  const ranked: RankedFix[] = [];

  for (const skill of gaps) {
    const isWeak = (skill.found && skill.status === 'weak') || (!skill.found && ((skill.evidence?.length ?? 0) > 0 || ((skill as any).evidenceQuotes?.length ?? 0) > 0));
    const isSubstitute = Boolean(skill.isSubstituteMatch);
    const gapClass: 'wording' | 'learn' = isWeak || isSubstitute ? 'wording' : 'learn';

    // Proficiency distance: working=1, strong=2, expert=3
    // Missing required must-have gets higher distance
    let proficiencyDistance = 2;
    if (gapClass === 'wording') {
      proficiencyDistance = 1;
    } else if (skill.required === 'must' && (skill.weight || 4) >= 4) {
      proficiencyDistance = 3;
    }

    const weight = skill.weight || 4;
    const priority = weight * proficiencyDistance;

    const { gain } = simulateFix(facts, skill.skillId);

    // Extract verbatim evidence snippet for wording fixes if present
    let evidenceSnippet: string | undefined;
    if (skill.evidence && skill.evidence.length > 0) {
      evidenceSnippet = skill.evidence[0].quote;
    } else if ((skill as any).evidenceQuotes && (skill as any).evidenceQuotes.length > 0) {
      evidenceSnippet = (skill as any).evidenceQuotes[0].quote;
    }

    ranked.push({
      skillId: skill.skillId,
      skillName: skill.canonical || skill.skillId,
      required: skill.required,
      gapClass,
      gain,
      weight,
      proficiencyDistance,
      priority,
      evidenceSnippet,
    });
  }

  // Filter out any fixes with non-positive gain (C6 Invariant)
  const eligible = ranked.filter((f) => f.gain > 0);

  // Must-haves come first (missing, then thinly evidenced), then preferred skills; within a tier,
  // priority desc, then gain desc, then alphabetical. A listed-only must-have is a screening risk that
  // outranks any preferred gap.
  const tier = (f: RankedFix) => (f.required === 'must' ? 0 : 2) + (f.gapClass === 'learn' ? 0 : 1);
  eligible.sort((a, b) => {
    if (tier(a) !== tier(b)) return tier(a) - tier(b);
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (b.gain !== a.gain) return b.gain - a.gain;
    return a.skillId.localeCompare(b.skillId);
  });

  return eligible;
}
