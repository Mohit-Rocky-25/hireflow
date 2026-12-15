// ============================================================
// ATS Resume Roaster — Context-Aware Competency Matcher (Phase 06)
// Four-decision architecture: Relevance, Technical Relationship,
// Evidence Context, and Requirement Satisfaction with strict non-equivalence.
// ============================================================

import {
  areNonEquivalent,
  isPermissibleAlternative,
  resolveCompetency,
  ONTOLOGY_BY_ID,
  CompetencyNode,
} from '../knowledge/ontology';
import { ALL_TAXONOMY_SKILLS } from '../knowledge/taxonomy';
import {
  CandidateContribution,
  CandidateEvidenceRecord,
  NegationSentiment,
  StructuredCandidateProfile,
} from './evidenceModel';
import { CitationLedger, ValidatedCitation } from './citationModel';
import {
  JdRequirement,
  MatchMethod,
  RequirementMatchResult,
  RequirementMatchStatus,
} from './types';
import {
  LogicalExpression,
  parseLogicalRequirement,
  evaluateLogicalExpression,
} from './logicalExpression';
import { IMPLIES_MAP, SKILL_BY_ID } from '../knowledge/taxonomy';
import { SINGLE_PARENT_IMPLICATIONS, LISTED_SKILL_CORROBORATION } from '../../../config/impliedSkills';
import compositeInferenceRules from '../knowledge/compositeInferenceRules.json';

interface CompositeRuleAtom {
  id: string;
  label: string;
  competencyIds: string[];
  textPatterns: string[];
  excludeInMonitoringOrTestingContext?: boolean;
}

interface CompositeInferenceRule {
  targetCompetencyId: string;
  targetCanonical: string;
  targetAliases?: string[];
  minIndependentAtoms: number;
  allowedAdjacentWindow?: number;
  requireSharedHeadNounPhrase?: boolean;
  validSections: string[];
  confidence: number;
  requireProductionWhenJdDemands?: boolean;
  atoms: CompositeRuleAtom[];
}

const COMPOSITE_RULES = compositeInferenceRules as CompositeInferenceRule[];

const MONITORING_OR_TESTING_STMT_REGEX =
  /^\s*(?:monitored|observed|tracked|audited|tested|validated|verified|checked|evaluated|assessed|measured|alerted|implemented\s+(?:[^.?!;]{0,45}\s+)?(?:monitoring|observability|alerting|telemetry|evaluation(?:\s+gates)?|unit\s+tests?|integration\s+tests?|e2e\s+tests?|test\s+suites?|qa\s+checks)|wrote\s+(?:tests?|unit\s+tests?|integration\s+tests?)|added\s+(?:monitoring|alerts?|tests?))\b/i;

const NON_DEPLOYMENT_CLAUSE_REGEX =
  /\b(?:before\s+rollout|prior\s+to\s+rollout|post[- ]?deploy\s+monitoring|monitor(?:ing)?\s+(?:deployments?|rollouts?)|test(?:ing|s)?\s+(?:deployments?|rollouts?|release)|evaluation\s+gates\s+before\s+rollout)\b/i;

const EVALUATION_PHRASE_IN_STMT_REGEX =
  /\b(?:evaluated|considered|assessed|explored|benchmarked\s+alternatives|reviewed\s+options|compared\s+tools)\b/i;

const HEAD_NOUN_PHRASE_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'using', 'from', 'into', 'over', 'during', 'across',
  'normal', 'production', 'operations', 'average', 'measured', 'high', 'traffic',
  'basic', 'various', 'multiple', 'several', 'new', 'existing', 'internal', 'external',
  'reliability', 'performance', 'system', 'systems', 'service', 'services',
]);

const HEAD_NOUN_TAIL_WORDS = new Set([
  'processing', 'handling', 'delivery', 'streaming', 'ingestion', 'routing',
  'replication', 'partitioning', 'indexing', 'caching', 'deployment', 'serving',
  'pipeline', 'pipelines', 'workflow', 'workflows', 'queue', 'queues',
  'worker', 'workers', 'broker', 'brokers', 'cluster', 'clusters', 'gateway',
  'ledger', 'posting', 'eviction', 'settlement', 'checkout', 'payment', 'payments',
  'webhooks', 'webhook', 'migration', 'storage', 'replication', 'messaging',
]);

function extractHeadNounPhrases(text: string): Set<string> {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const phrases = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    const w1 = tokens[i];
    const w2 = tokens[i + 1];
    if (w1.length < 4 || w2.length < 4) continue;
    if (HEAD_NOUN_PHRASE_STOPWORDS.has(w1)) continue;
    if (!HEAD_NOUN_TAIL_WORDS.has(w2)) continue;
    phrases.add(`${w1} ${w2}`);
  }
  return phrases;
}

function sharesHeadNounPhrase(textA: string, textB: string): boolean {
  const a = extractHeadNounPhrases(textA);
  if (a.size === 0) return false;
  const b = extractHeadNounPhrases(textB);
  for (const p of a) {
    if (b.has(p)) return true;
  }
  return false;
}

function evaluateCompositeInferenceRule(
  reqId: string,
  canonical: string,
  req: JdRequirement,
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger,
  options?: { requiredYears?: number }
): RequirementMatchResult | null {
  const rule = COMPOSITE_RULES.find(
    (r) =>
      r.targetCompetencyId === reqId ||
      r.targetCanonical.toLowerCase() === canonical.toLowerCase() ||
      (r.targetAliases || []).some((a) => a.toLowerCase() === reqId.toLowerCase() || a.toLowerCase() === canonical.toLowerCase())
  );
  if (!rule) return null;

  const reqContextText = `${req.canonical || ''} ${req.sourceSentence || ''}`;
  const reqDemandsProduction =
    /\b(?:production|prod\b|enterprise|live\s+traffic|high[- ]scale)\b/i.test(reqContextText) ||
    Boolean(options?.requiredYears && options.requiredYears >= 3);

  const isValidCompositeRecord = (e: CandidateEvidenceRecord): boolean => {
    if (!rule.validSections.includes(e.sourceSection)) return false;
    if (
      e.sourceType === 'SKILLS_SECTION' ||
      e.sourceType === 'COURSEWORK' ||
      e.sourceType === 'CERTIFICATION' ||
      e.environmentMaturity === 'COURSEWORK_ENVIRONMENT'
    ) {
      return false;
    }
    if (e.isNegated || e.negationSentiment !== 'POSITIVE_USAGE') return false;
    if (
      e.candidateContribution !== 'DIRECT_IMPLEMENTATION' &&
      e.candidateContribution !== 'ARCHITECTURE_DESIGN' &&
      e.candidateContribution !== 'OPERATIONAL_RESPONSIBILITY' &&
      e.candidateContribution !== 'ASSISTED_ACTIVITY'
    ) {
      return false;
    }
    if (EVALUATION_PHRASE_IN_STMT_REGEX.test(e.originalText)) {
      return false;
    }
    if (/\b(?:while|as)\s+they\s+/i.test(e.originalText)) {
      return false;
    }
    if (
      /\b(?:learning\s+exercise|for\s+learning|tutorial|coursework|homework|assignment|udemy|coursera|edx|bootcamp|workshop)\b/i.test(
        e.originalText
      )
    ) {
      return false;
    }
    if (
      rule.requireProductionWhenJdDemands &&
      reqDemandsProduction &&
      e.sourceType === 'ACADEMIC_PROJECT'
    ) {
      return false;
    }
    return true;
  };

  // Group all section records (before filtering) by entry so adjacency checks true sequential position
  const recordsByEntry = new Map<string, CandidateEvidenceRecord[]>();
  for (const rec of profile.allEvidenceRecords) {
    if (!rule.validSections.includes(rec.sourceSection)) continue;
    if (rec.sourceType === 'SKILLS_SECTION') continue;
    const scopeKey = rec.entryId || `${rec.sourceSection}::${rec.sourceType}`;
    const list = recordsByEntry.get(scopeKey);
    if (list) list.push(rec);
    else recordsByEntry.set(scopeKey, [rec]);
  }

  const compiledAtoms = rule.atoms.map((atom) => ({
    atom,
    regexes: atom.textPatterns.map((p) => new RegExp(p, 'i')),
  }));

  const recordMatchesAtom = (rec: CandidateEvidenceRecord, entry: (typeof compiledAtoms)[number]): boolean => {
    if (entry.atom.excludeInMonitoringOrTestingContext) {
      if (MONITORING_OR_TESTING_STMT_REGEX.test(rec.originalText) || NON_DEPLOYMENT_CLAUSE_REGEX.test(rec.originalText)) {
        return false;
      }
    }
    return (
      entry.atom.competencyIds.some((cid) => rec.competencyIds.includes(cid)) ||
      entry.regexes.some((rx) => rx.test(rec.originalText))
    );
  };

  const windowSize = Math.max(0, rule.allowedAdjacentWindow ?? 0);

  let matchedAtomLabels: string[] = [];
  const matchedRecordIds = new Set<string>();
  const matchedRecords: CandidateEvidenceRecord[] = [];

  for (const entryRecords of recordsByEntry.values()) {
    for (let i = 0; i < entryRecords.length; i++) {
      const windowSlice = entryRecords.slice(i, i + 1 + windowSize);
      if (windowSlice.length === 0 || !isValidCompositeRecord(windowSlice[0])) continue;

      const validWindowSlice = windowSlice.filter((rec) => {
        if (!isValidCompositeRecord(rec)) return false;
        if (windowSlice.length > 1 && rule.requireSharedHeadNounPhrase) {
          if (MONITORING_OR_TESTING_STMT_REGEX.test(rec.originalText)) return false;
        }
        return true;
      });
      if (validWindowSlice.length === 0) continue;

      // Try single-statement match first; only use adjacent statement if declared + shares head noun phrase
      const singleAtoms: string[] = [];
      for (const compiled of compiledAtoms) {
        if (recordMatchesAtom(windowSlice[0], compiled)) {
          singleAtoms.push(compiled.atom.label);
        }
      }
      if (singleAtoms.length >= rule.minIndependentAtoms) {
        if (matchedAtomLabels.length === 0) matchedAtomLabels = singleAtoms;
        if (!matchedRecordIds.has(windowSlice[0].id)) {
          matchedRecordIds.add(windowSlice[0].id);
          matchedRecords.push(windowSlice[0]);
        }
        continue;
      }

      if (windowSize >= 1 && validWindowSlice.length >= 2) {
        const pair = [validWindowSlice[0], validWindowSlice[1]];
        if (pair.some((r) => r.candidateContribution === 'ASSISTED_ACTIVITY' && r.sourceType !== 'INTERNSHIP')) {
          continue;
        }
        if (rule.requireSharedHeadNounPhrase && !sharesHeadNounPhrase(pair[0].originalText, pair[1].originalText)) {
          continue;
        }
        const pairAtoms: string[] = [];
        const pairRecs: CandidateEvidenceRecord[] = [];
        const pairRecIdSet = new Set<string>();
        for (const compiled of compiledAtoms) {
          const hits = pair.filter((rec) => recordMatchesAtom(rec, compiled));
          if (hits.length > 0) {
            pairAtoms.push(compiled.atom.label);
            for (const h of hits) {
              if (!pairRecIdSet.has(h.id)) {
                pairRecIdSet.add(h.id);
                pairRecs.push(h);
              }
            }
          }
        }
        if (pairAtoms.length >= rule.minIndependentAtoms && pairRecs.length > 0) {
          if (matchedAtomLabels.length === 0) matchedAtomLabels = pairAtoms;
          for (const r of pairRecs) {
            if (!matchedRecordIds.has(r.id)) {
              matchedRecordIds.add(r.id);
              matchedRecords.push(r);
            }
          }
        }
      }
    }
  }

  if (matchedAtomLabels.length < rule.minIndependentAtoms || matchedRecords.length === 0) {
    return null;
  }

  const citationIds = ledger
    ? ledger.citations
        .filter((c) => Boolean(c.evidenceId && matchedRecordIds.has(c.evidenceId)) && c.claimSupport !== 'CONTRADICTED')
        .map((c) => c.id)
    : [];

  const allAssistedOnly = matchedRecords.every(
    (r) => r.candidateContribution === 'ASSISTED_ACTIVITY' && r.sourceType !== 'INTERNSHIP'
  );
  const effectiveConfidence = allAssistedOnly ? Math.min(rule.confidence, 0.7) : rule.confidence;
  const limitations = [
    `Inferred from ${matchedAtomLabels.length} independent evidence atoms (${matchedAtomLabels.join(', ')}) rather than an explicit "${canonical}" keyword.`,
    ...(allAssistedOnly
      ? ['Demonstrated in an assisted or supporting capacity rather than independent direct ownership.']
      : []),
  ];

  return {
    requirementId: reqId,
    canonical,
    status: 'PARTIALLY_SATISFIED',
    matchMethod: 'INFERRED',
    evidenceIds: matchedRecords.map((r) => r.id),
    citationIds,
    competencyIds: Array.from(new Set([reqId, ...matchedRecords.flatMap((r) => r.competencyIds)])),
    evidenceContexts: matchedRecords.map((r) => `${r.sourceType}::${r.environmentMaturity}`),
    limitations,
    explanation: `Inferred "${canonical}" (confidence ${Math.round(effectiveConfidence * 100)}%) from ${matchedAtomLabels.join(' + ')} in ${matchedRecords.map((r) => r.sourceSection).join(', ')}.`,
    confidence: effectiveConfidence,
  };
}

/**
 * Contextual configuration options for requirement matching.
 */
const PRODUCTION_SIGNAL_REGEX =
  /\b(?:production|prod\b|live\s+(?:traffic|users|customers)|in\s+prod|deployed|launched|shipped|customers?|users?|merchants?|requests?\s+(?:per|\/)|rps|qps|tps|uptime|on-?call|incidents?|sla)\b/i;

export interface CompetencyMatchOptions {
  scanId?: string;
  documentId?: string;
  seniorityLevel?: string;
  requiredYears?: number;
}

function getEffectivePolarity(
  ev: CandidateEvidenceRecord,
  targetIds: string[]
): {
  isNegated: boolean;
  negationSentiment: NegationSentiment;
  candidateContribution: CandidateContribution;
} {
  if (ev.competencySentiments) {
    for (const id of targetIds) {
      const specific = ev.competencySentiments[id];
      if (specific) {
        return {
          isNegated: specific.isNegated,
          negationSentiment: specific.negationSentiment,
          candidateContribution: specific.candidateContribution || ev.candidateContribution,
        };
      }
    }
  }
  return {
    isNegated: ev.isNegated,
    negationSentiment: ev.negationSentiment,
    candidateContribution: ev.candidateContribution,
  };
}

function isNegativePolarity(pol: { isNegated: boolean; negationSentiment: NegationSentiment }): boolean {
  return (
    pol.isNegated ||
    pol.negationSentiment === 'MIGRATED_AWAY' ||
    pol.negationSentiment === 'NEGATED_USAGE'
  );
}

function isSubstantivePositiveSource(
  ev: CandidateEvidenceRecord,
  contribution: CandidateContribution
): boolean {
  return (
    ev.sourceType !== 'SKILLS_SECTION' &&
    ev.sourceType !== 'COURSEWORK' &&
    contribution !== 'FAMILIARITY_ONLY'
  );
}

function resolveCanonicalName(skillId: string, fallback?: string): string {
  const ont = ONTOLOGY_BY_ID.get(skillId);
  if (ont) return ont.canonical;
  const tax = SKILL_BY_ID.get(skillId);
  if (tax) return tax.canonical;
  return fallback || skillId;
}

function buildAmbiguousResult(req: JdRequirement): RequirementMatchResult {
  const reason =
    req.parseError ||
    req.logicalExpression?.parseError ||
    'Requirement expression is malformed or ambiguous and could not be resolved.';
  return {
    requirementId: req.skillId,
    canonical: req.canonical,
    status: 'AMBIGUOUS',
    matchMethod: null,
    evidenceIds: [],
    citationIds: [],
    competencyIds: [],
    evidenceContexts: [],
    limitations: [reason],
    explanation: reason,
    confidence: 0,
  };
}

function evaluateOrAlternativesForReq(
  req: JdRequirement,
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger,
  options?: CompetencyMatchOptions
): RequirementMatchResult | null {
  if (!req.orAlternatives || req.orAlternatives.length === 0) return null;

  let bestAlt: RequirementMatchResult | null = null;
  const rankStatus = (s: RequirementMatchStatus): number =>
    s === 'SATISFIED'
      ? 4
      : s === 'PARTIALLY_SATISFIED'
        ? 3
        : s === 'CONTRADICTED'
          ? 2
          : s === 'RELATED_BUT_NOT_EQUIVALENT'
            ? 1
            : 0;

  for (const altId of req.orAlternatives) {
    if (altId === req.skillId) continue;
    const altName = resolveCanonicalName(altId);
    const altRes = evaluateSingleCompetency(
      { ...req, skillId: altId, canonical: altName, orAlternatives: undefined, logicalExpression: undefined },
      profile,
      ledger,
      options
    );
    if (!bestAlt || rankStatus(altRes.status) > rankStatus(bestAlt.status)) {
      bestAlt = altRes;
    }
    if (altRes.status === 'SATISFIED') break;
  }

  if (bestAlt && (bestAlt.status === 'SATISFIED' || bestAlt.status === 'PARTIALLY_SATISFIED')) {
    const altName = resolveCanonicalName(bestAlt.requirementId, bestAlt.canonical);
    return {
      requirementId: req.skillId,
      canonical: req.canonical,
      status: bestAlt.status,
      matchMethod: 'ALTERNATIVE',
      evidenceIds: bestAlt.evidenceIds,
      citationIds: bestAlt.citationIds,
      competencyIds:
        bestAlt.competencyIds.length > 0 ? bestAlt.competencyIds : [bestAlt.requirementId],
      evidenceContexts: bestAlt.evidenceContexts,
      limitations: bestAlt.limitations,
      explanation:
        bestAlt.status === 'SATISFIED'
          ? `Requirement satisfied via alternative: candidate demonstrated experience with "${altName}".`
          : `Requirement partially satisfied via alternative "${altName}": ${bestAlt.explanation}`,
      confidence: bestAlt.confidence,
    };
  }

  if (bestAlt && bestAlt.status === 'CONTRADICTED') {
    return {
      ...bestAlt,
      requirementId: req.skillId,
      canonical: req.canonical,
    };
  }

  return null;
}

/**
 * A skill the candidate lists is backed up by hands-on work that uses it without naming it: Java listed
 * plus a Spring Boot service built at work, or REST listed plus Spring Boot endpoints. Only called when
 * the skill is already on the resume. Reported as inferred (never verified), citing the bullet itself.
 */
function evaluateCorroboratedListedSkill(
  reqId: string,
  canonical: string,
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger
): RequirementMatchResult | null {
  const rule = LISTED_SKILL_CORROBORATION[reqId];
  const childIds = new Set<string>(rule?.children || []);
  for (const [childId, implied] of IMPLIES_MAP.entries()) {
    if (implied.includes(reqId)) childIds.add(childId);
  }
  childIds.delete(reqId);
  if (childIds.size === 0) return null;
  const records = profile.allEvidenceRecords.filter(
    (e) =>
      e.sourceType !== 'SKILLS_SECTION' &&
      e.competencyIds.some((c) => childIds.has(c)) &&
      (!rule?.withWords || rule.withWords.test(e.originalText || '')) &&
      !isNegativePolarity(getEffectivePolarity(e, e.competencyIds.filter((c) => childIds.has(c)))) &&
      (e.candidateContribution === 'DIRECT_IMPLEMENTATION' ||
        e.candidateContribution === 'ARCHITECTURE_DESIGN' ||
        e.candidateContribution === 'OPERATIONAL_RESPONSIBILITY' ||
        e.candidateContribution === 'OWNERSHIP')
  );
  if (records.length === 0) return null;
  const childId = records[0].competencyIds.find((c) => childIds.has(c)) || '';
  const childName = resolveCanonicalName(childId, childId);
  const ids = new Set(records.map((r) => r.id));
  return {
    requirementId: reqId,
    canonical,
    status: 'PARTIALLY_SATISFIED',
    matchMethod: 'INFERRED',
    evidenceIds: records.map((r) => r.id),
    citationIds: ledger ? ledger.citations.filter((c) => c.evidenceId && ids.has(c.evidenceId) && c.claimSupport !== 'CONTRADICTED').map((c) => c.id) : [],
    competencyIds: Array.from(new Set([reqId, ...records.flatMap((r) => r.competencyIds)])),
    evidenceContexts: records.map((r) => `${r.sourceType}::${r.environmentMaturity}`),
    limitations: [`You list "${canonical}", and your ${childName} work backs it up, but no bullet names "${canonical}" directly.`],
    explanation: `Listed in your skills and backed up by hands-on ${childName} work.`,
    confidence: 0.7,
  };
}

/**
 * Evaluates a single target competency requirement against candidate evidence and citations.
 * Implements Decisions A, B, C, and D.
 */
/**
 * One-hop implication from demonstrated work: a FastAPI service built in a job shows Python, Embedded C
 * drivers show C. Only a child skill with real, positive, non-skills-list evidence counts; the result is
 * reported as inferred (never verified) and cites the child's own bullet.
 */
function evaluateImpliedByDemonstratedChild(
  reqId: string,
  canonical: string,
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger
): RequirementMatchResult | null {
  const childIds = new Set<string>();
  for (const [childId, implied] of IMPLIES_MAP.entries()) {
    if (implied.includes(reqId) && SINGLE_PARENT_IMPLICATIONS.has(childId)) childIds.add(childId);
  }
  if (childIds.size === 0) return null;
  const records = profile.allEvidenceRecords.filter(
    (e) =>
      e.sourceType !== 'SKILLS_SECTION' &&
      e.competencyIds.some((c) => childIds.has(c)) &&
      !isNegativePolarity(getEffectivePolarity(e, e.competencyIds.filter((c) => childIds.has(c)))) &&
      (e.candidateContribution === 'DIRECT_IMPLEMENTATION' ||
        e.candidateContribution === 'ARCHITECTURE_DESIGN' ||
        e.candidateContribution === 'OPERATIONAL_RESPONSIBILITY' ||
        e.candidateContribution === 'OWNERSHIP')
  );
  if (records.length === 0) return null;
  const childId = records[0].competencyIds.find((c) => childIds.has(c)) || '';
  const childName = resolveCanonicalName(childId, childId);
  const ids = new Set(records.map((r) => r.id));
  return {
    requirementId: reqId,
    canonical,
    status: 'PARTIALLY_SATISFIED',
    matchMethod: 'INFERRED',
    evidenceIds: records.map((r) => r.id),
    citationIds: ledger ? ledger.citations.filter((c) => c.evidenceId && ids.has(c.evidenceId) && c.claimSupport !== 'CONTRADICTED').map((c) => c.id) : [],
    competencyIds: Array.from(new Set([reqId, ...records.flatMap((r) => r.competencyIds)])),
    evidenceContexts: records.map((r) => `${r.sourceType}::${r.environmentMaturity}`),
    limitations: [`Inferred from hands-on ${childName} work; "${canonical}" is not named in that bullet.`],
    explanation: `Implied by demonstrated ${childName} work.`,
    confidence: 0.7,
  };
}

export function evaluateSingleCompetency(
  req: JdRequirement,
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger,
  options?: CompetencyMatchOptions
): RequirementMatchResult {
  if (req.unresolved || req.logicalExpression?.operator === 'UNRESOLVED') {
    return buildAmbiguousResult(req);
  }

  const reqId = req.skillId;
  const canonical = req.canonical;
  const targetNode = resolveCompetency(reqId) || resolveCompetency(canonical);
  const targetIds = Array.from(new Set([reqId, ...(targetNode ? [targetNode.id] : [])]));

  const matchedEvidence: CandidateEvidenceRecord[] = [];
  const limitations: string[] = [];
  let matchMethod: MatchMethod | null = null;
  let status: RequirementMatchStatus = 'NOT_DEMONSTRATED';
  let explanation = '';
  let confidence = 0.0;

  const matchesTargetRecord = (e: CandidateEvidenceRecord): boolean =>
    e.competencyIds.includes(reqId) || (targetNode ? e.competencyIds.includes(targetNode.id) : false);

  // 1. Check if candidate explicitly mentions the target competency with NEGATION or MIGRATION AWAY
  const explicitNegation = profile.allEvidenceRecords.find(e => {
    if (!matchesTargetRecord(e)) return false;
    return isNegativePolarity(getEffectivePolarity(e, targetIds));
  });
  if (explicitNegation) {
    // Only genuine positive implementation (not SKILLS_SECTION / COURSEWORK / FAMILIARITY_ONLY) can override explicit negation
    const hasSubstantivePositive = profile.allEvidenceRecords.some(e => {
      if (!matchesTargetRecord(e)) return false;
      const pol = getEffectivePolarity(e, targetIds);
      return (
        !isNegativePolarity(pol) &&
        (pol.negationSentiment === 'POSITIVE_USAGE' || pol.negationSentiment === 'EVALUATION_ONLY') &&
        isSubstantivePositiveSource(e, pol.candidateContribution)
      );
    });
    if (!hasSubstantivePositive) {
      return {
        requirementId: reqId,
        canonical,
        status: 'CONTRADICTED',
        matchMethod: 'SEMANTIC',
        evidenceIds: [explicitNegation.id],
        citationIds: [],
        competencyIds: [reqId],
        evidenceContexts: [`${explicitNegation.sourceType}::${explicitNegation.environmentMaturity}`],
        limitations: [
          `Candidate statement indicates negative usage or migration away: "${explicitNegation.originalText}".`,
        ],
        explanation: `Candidate explicitly evaluated or migrated away from "${canonical}", which does not satisfy active competency expectations.`,
        confidence: 0.95,
      };
    }
  }

  // 2. Next, check if candidate demonstrated a technology that triggers a non-equivalence guard against target
  // E.g. Docker does NOT prove Kubernetes; RabbitMQ does NOT prove Kafka;
  // Snowflake partitioning / single-node tuning does NOT prove database sharding.
  const allowedAltSet = new Set(req.orAlternatives || []);
  for (const ev of profile.allEvidenceRecords) {
    for (const compId of ev.competencyIds) {
      if (allowedAltSet.has(compId)) continue;
      // A negated / learning-only mention ("No Kubernetes work") never "demonstrates" the related technology
      if (isNegativePolarity(getEffectivePolarity(ev, [compId]))) continue;
      if (areNonEquivalent(compId, reqId) || (targetNode && areNonEquivalent(compId, targetNode.id))) {
        // Candidate demonstrates a non-equivalent technology
        // Check if candidate ALSO demonstrates the actual required technology positively
        const hasActualTarget = profile.allEvidenceRecords.some(e => {
          if (!matchesTargetRecord(e)) return false;
          const pol = getEffectivePolarity(e, targetIds);
          return !isNegativePolarity(pol);
        });
        if (!hasActualTarget) {
          // If the requirement allows OR alternatives, evaluate them BEFORE returning RELATED_BUT_NOT_EQUIVALENT
          const altOutcome = evaluateOrAlternativesForReq(req, profile, ledger, options);
          if (altOutcome) {
            return altOutcome;
          }
          const compNode = ONTOLOGY_BY_ID.get(compId);
          const compName = compNode ? compNode.canonical : compId;
          return {
            requirementId: reqId,
            canonical,
            status: 'RELATED_BUT_NOT_EQUIVALENT',
            matchMethod: 'ONTOLOGY_RELATIONSHIP',
            evidenceIds: [ev.id],
            citationIds: [],
            competencyIds: [compId],
            evidenceContexts: [`${ev.sourceType}::${ev.environmentMaturity}`],
            limitations: [
              `Non-equivalence guard: "${compName}" does NOT prove or substitute for "${canonical}".`,
            ],
            explanation: `Candidate demonstrates "${compName}", but "${compName}" is non-equivalent to required "${canonical}".`,
            confidence: 0.95,
          };
        }
      }
    }
  }

  // 2. Gather all citations and evidence records matching this requirement or its canonical aliases
  const targetAliases = new Set<string>();
  targetAliases.add(reqId.toLowerCase());
  targetAliases.add(canonical.toLowerCase());
  if (targetNode) {
    targetAliases.add(targetNode.canonical.toLowerCase());
    for (const a of targetNode.aliases) {
      targetAliases.add(a.toLowerCase());
    }
  }

  // Find all evidence records in profile that reference this competency
  const candidateEvRecords = profile.allEvidenceRecords.filter(ev => {
    // Direct ID match
    if (ev.competencyIds.includes(reqId)) return true;
    if (targetNode && ev.competencyIds.includes(targetNode.id)) return true;
    // Terminology match
    if (ev.matchedTerminology.some(t => targetAliases.has(t.toLowerCase()))) return true;
    // Relationship match (e.g. github_actions implements ci_cd, great_expectations implements data_quality)
    if (
      ev.competencyIds.some(srcId => {
        // If srcId is non-equivalent to target, DO NOT treat it as a supporting relationship!
        if (areNonEquivalent(srcId, reqId) || (targetNode && areNonEquivalent(srcId, targetNode.id))) {
          return false;
        }
        const srcNode = ONTOLOGY_BY_ID.get(srcId);
        return (
          srcNode &&
          srcNode.relationships.some(
            rel =>
              (rel.type === 'IMPLEMENTS' ||
                rel.type === 'SUPPORTS' ||
                rel.type === 'PART_OF' ||
                rel.type === 'CHILD_OF') &&
              (rel.targetId === reqId || (targetNode && rel.targetId === targetNode.id))
          )
        );
      })
    ) {
      return true;
    }
    return false;
  });

  // Pull citations from ledger if available
  const citationsForComp = ledger
    ? (ledger.citationsByCompetency[reqId] ||
       (targetNode ? ledger.citationsByCompetency[targetNode.id] : []) ||
       [])
    : [];

  // ============================================================
  // DECISION B — Non-Equivalence Guards (Strict Negative Boundaries)
  // Check if candidate has evidence of a related but NON-EQUIVALENT technology
  // E.g. Docker does NOT prove Kubernetes; RabbitMQ does NOT prove Kafka;
  // Snowflake partitioning does NOT prove database sharding.
  // ============================================================
  if (candidateEvRecords.length === 0) {
    // Check if the requirement allows an ALTERNATIVE that the candidate DOES have BEFORE non-equivalence fallback
    const altOutcome = evaluateOrAlternativesForReq(req, profile, ledger, options);
    if (altOutcome) {
      return altOutcome;
    }

    // Check if candidate demonstrated a technology that triggers a non-equivalence guard against target
    for (const ev of profile.allEvidenceRecords) {
      for (const compId of ev.competencyIds) {
        if (isNegativePolarity(getEffectivePolarity(ev, [compId]))) continue;
        if (areNonEquivalent(compId, reqId) || (targetNode && areNonEquivalent(compId, targetNode.id))) {
          const compNode = ONTOLOGY_BY_ID.get(compId);
          const compName = compNode ? compNode.canonical : compId;
          return {
            requirementId: reqId,
            canonical,
            status: 'RELATED_BUT_NOT_EQUIVALENT',
            matchMethod: 'ONTOLOGY_RELATIONSHIP',
            evidenceIds: [ev.id],
            citationIds: [],
            competencyIds: [compId],
            evidenceContexts: [`${ev.sourceType}::${ev.environmentMaturity}`],
            limitations: [
              `Non-equivalence guard: "${compName}" does NOT prove or substitute for "${canonical}".`,
            ],
            explanation: `Candidate demonstrates "${compName}", but "${compName}" is non-equivalent to required "${canonical}".`,
            confidence: 0.95,
          };
        }
      }
    }

    const compositeMatch = evaluateCompositeInferenceRule(reqId, canonical, req, profile, ledger, options);
    if (compositeMatch) {
      return compositeMatch;
    }
    const impliedMatch = evaluateImpliedByDemonstratedChild(reqId, canonical, profile, ledger);
    if (impliedMatch) {
      return impliedMatch;
    }

    // No evidence found anywhere
    return {
      requirementId: reqId,
      canonical,
      status: 'NOT_DEMONSTRATED',
      matchMethod: null,
      evidenceIds: [],
      citationIds: [],
      competencyIds: [],
      evidenceContexts: [],
      limitations: [`No qualifying evidence found in resume for "${canonical}".`],
      explanation: `No verified evidence was found for "${canonical}" in the resume.`,
      confidence: 0.95,
    };
  }

  // ============================================================
  // DECISION A & C — Check Contradiction / Negation / Migration
  // ============================================================
  const hasContradiction = candidateEvRecords.some(e =>
    isNegativePolarity(getEffectivePolarity(e, targetIds))
  );

  // Filter down to positive usage records (respecting per-competency polarity)
  const positiveEvRecords = candidateEvRecords.filter(e => {
    const pol = getEffectivePolarity(e, targetIds);
    return (
      !isNegativePolarity(pol) &&
      (pol.negationSentiment === 'POSITIVE_USAGE' || pol.negationSentiment === 'EVALUATION_ONLY')
    );
  });

  const hasSubstantivePositiveInCandidates = positiveEvRecords.some(e =>
    isSubstantivePositiveSource(e, getEffectivePolarity(e, targetIds).candidateContribution)
  );

  if (hasContradiction && !hasSubstantivePositiveInCandidates) {
    const negEv = candidateEvRecords.find(e => isNegativePolarity(getEffectivePolarity(e, targetIds)))!;
    return {
      requirementId: reqId,
      canonical,
      status: 'CONTRADICTED',
      matchMethod: 'SEMANTIC',
      evidenceIds: [negEv.id],
      citationIds: [],
      competencyIds: [reqId],
      evidenceContexts: [`${negEv.sourceType}::${negEv.environmentMaturity}`],
      limitations: [`Candidate statement indicates negative usage or migration away: "${negEv.originalText}".`],
      explanation: `Candidate explicitly evaluated or migrated away from "${canonical}", which does not satisfy active competency expectations.`,
      confidence: 0.95,
    };
  }

  const hasOnlySkillsSectionPositive =
    positiveEvRecords.length > 0 && positiveEvRecords.every(e => e.sourceType === 'SKILLS_SECTION');
  const hasLearningOnly = candidateEvRecords.some(
    e => getEffectivePolarity(e, targetIds).negationSentiment === 'LEARNING'
  );
  const hasAspirationalOnly = candidateEvRecords.some(
    e => getEffectivePolarity(e, targetIds).negationSentiment === 'ASPIRATIONAL'
  );

  if (positiveEvRecords.length === 0 || (hasOnlySkillsSectionPositive && (hasLearningOnly || hasAspirationalOnly))) {
    if (hasLearningOnly) {
      return {
        requirementId: reqId,
        canonical,
        status: 'NOT_DEMONSTRATED',
        matchMethod: 'SEMANTIC',
        evidenceIds: [],
        citationIds: [],
        competencyIds: [],
        evidenceContexts: [],
        limitations: [
          `Learning / familiarity only for "${canonical}"; does not establish professional proficiency.`,
        ],
        explanation: `Candidate is currently learning "${canonical}" (learning/familiarity only), which is not proof of professional proficiency.`,
        confidence: 0.9,
      };
    }
    if (hasAspirationalOnly) {
      return {
        requirementId: reqId,
        canonical,
        status: 'NOT_DEMONSTRATED',
        matchMethod: 'SEMANTIC',
        evidenceIds: [],
        citationIds: [],
        competencyIds: [],
        evidenceContexts: [],
        limitations: [
          `Aspirational / future intention stated for "${canonical}" with no demonstrated implementation.`,
        ],
        explanation: `Candidate statement expresses future/aspirational intent for "${canonical}" without demonstrated implementation.`,
        confidence: 0.9,
      };
    }
    return {
      requirementId: reqId,
      canonical,
      status: 'NOT_DEMONSTRATED',
      matchMethod: null,
      evidenceIds: [],
      citationIds: [],
      competencyIds: [],
      evidenceContexts: [],
      limitations: [`Only negative or non-applicable mentions found for "${canonical}".`],
      explanation: `Candidate statement does not establish active positive implementation of "${canonical}".`,
      confidence: 0.9,
    };
  }

  // Determine Match Method: EXACT, ALIAS, ONTOLOGY_RELATIONSHIP, or SEMANTIC
  const hasExactTerm = positiveEvRecords.some(e =>
    e.matchedTerminology.some(t => t.toLowerCase() === canonical.toLowerCase() || t.toLowerCase() === reqId.toLowerCase())
  );
  // Ontology aliases and the taxonomy's own aliases for the same skill both name it directly.
  const taxonomyAliases = SKILL_BY_ID.get(reqId)?.aliases ?? [];
  const directAliases = [...(targetNode?.aliases ?? []), ...taxonomyAliases].map(a => a.toLowerCase());
  const hasAlias = positiveEvRecords.some(e =>
    e.matchedTerminology.some(t => directAliases.includes(t.toLowerCase()))
  );
  const hasSupportingRel = positiveEvRecords.some(e =>
    e.competencyIds.some(srcId => {
      const srcNode = ONTOLOGY_BY_ID.get(srcId);
      return (
        srcNode &&
        srcNode.relationships.some(
          rel =>
            (rel.type === 'IMPLEMENTS' || rel.type === 'SUPPORTS') &&
            (rel.targetId === reqId || (targetNode && rel.targetId === targetNode.id))
        )
      );
    })
  );

  if (hasExactTerm) {
    matchMethod = 'EXACT';
  } else if (hasAlias) {
    matchMethod = 'ALIAS';
  } else if (hasSupportingRel) {
    matchMethod = 'ONTOLOGY_RELATIONSHIP';
  } else {
    matchMethod = 'SEMANTIC';
  }

  // ============================================================
  // DECISION C & D — Evidence Context & Requirement Satisfaction
  // Separate Production, Internship, Personal Project, Assisted, Familiarity, Coursework, Skills-list
  // ============================================================
  const familiarityRecords = positiveEvRecords.filter(
    e => getEffectivePolarity(e, targetIds).candidateContribution === 'FAMILIARITY_ONLY'
  );
  const genericAssertionRecords = positiveEvRecords.filter(
    e =>
      e.sourceType !== 'SKILLS_SECTION' &&
      e.sourceType !== 'COURSEWORK' &&
      e.sourceType !== 'CERTIFICATION' &&
      getEffectivePolarity(e, targetIds).candidateContribution === 'GENERIC_ASSERTION'
  );
  const assistedRecords = positiveEvRecords.filter(
    e =>
      e.sourceType !== 'INTERNSHIP' &&
      getEffectivePolarity(e, targetIds).candidateContribution === 'ASSISTED_ACTIVITY'
  );
  const directRecords = positiveEvRecords.filter(e => {
    const contrib = getEffectivePolarity(e, targetIds).candidateContribution;
    if (contrib === 'FAMILIARITY_ONLY' || contrib === 'GENERIC_ASSERTION') return false;
    if (contrib === 'ASSISTED_ACTIVITY' && e.sourceType !== 'INTERNSHIP') return false;
    return true;
  });

  const prodRecords = directRecords.filter(
    e => e.sourceType === 'PROFESSIONAL_EXPERIENCE'
  );
  const internRecords = directRecords.filter(
    e => e.sourceType === 'INTERNSHIP'
  );
  const PROJECT_SOURCE_TYPES = new Set<string>([
    'PERSONAL_PROJECT',
    'ACADEMIC_PROJECT',
    'HACKATHON',
    'OPEN_SOURCE',
    'CLIENT_PROJECT',
    'FREELANCE_PROJECT',
    'RESEARCH_PROJECT',
  ]);
  const projectRecords = directRecords.filter(
    e => PROJECT_SOURCE_TYPES.has(e.sourceType)
  );
  const directOtherRecords = directRecords.filter(
    e =>
      e.sourceType !== 'PROFESSIONAL_EXPERIENCE' &&
      e.sourceType !== 'INTERNSHIP' &&
      !PROJECT_SOURCE_TYPES.has(e.sourceType) &&
      e.sourceType !== 'COURSEWORK' &&
      e.sourceType !== 'CERTIFICATION' &&
      e.sourceType !== 'SKILLS_SECTION'
  );
  const courseworkRecords = positiveEvRecords.filter(
    e => e.sourceType === 'COURSEWORK'
  );
  const certRecords = positiveEvRecords.filter(
    e => e.sourceType === 'CERTIFICATION'
  );
  const skillsOnlyRecords = positiveEvRecords.filter(
    e => e.sourceType === 'SKILLS_SECTION'
  );
  const expFamiliarityRecords = familiarityRecords.filter(
    e =>
      e.sourceType !== 'SKILLS_SECTION' &&
      e.sourceType !== 'COURSEWORK' &&
      e.sourceType !== 'CERTIFICATION'
  );

  // Separate priority (must/nice) from explicit production/seniority context requirements
  const reqContextText = `${req.canonical || ''} ${req.sourceSentence || ''} ${(req as { sourceQuote?: string }).sourceQuote || ''}`;
  const explicitlyRequiresProduction = /\b(?:production|prod\b|enterprise|live\s+traffic|high[- ]scale\s+production|operating\s+production)\b/i.test(
    reqContextText
  );
  const isSeniorRequirement = Boolean(options?.requiredYears && options.requiredYears >= 3);
  const requiresProduction = explicitlyRequiresProduction || isSeniorRequirement;

  if (prodRecords.length > 0) {
    status = 'SATISFIED';
    confidence = 0.95;
    matchedEvidence.push(...prodRecords);
    const hasMetrics = prodRecords.some(e => e.hasMetric);
    const employers = Array.from(
      new Set(
        prodRecords
          .map(r => {
            const role = r.entryId ? (profile.employment || []).find((e: { id?: string }) => e.id === r.entryId) : undefined;
            return role ? (role as { company?: string; employerName?: string }).employerName || (role as { company?: string }).company : undefined;
          })
          .filter((e): e is string => Boolean(e && e.trim()))
      )
    );
    const productionStated = prodRecords.some(r => PRODUCTION_SIGNAL_REGEX.test(r.originalText));
    explanation = `Demonstrated in professional work${employers.length > 0 ? ` at ${employers.join(', ')}` : ''}${
      hasMetrics ? ' with a quantified result' : ''
    }.`;
    if (requiresProduction && !productionStated) {
      limitations.push('The JD asks for production use; the resume does not state that this work ran in production.');
    }
  } else if (internRecords.length > 0) {
    matchedEvidence.push(...internRecords);
    if (isSeniorRequirement) {
      status = 'PARTIALLY_SATISFIED';
      confidence = 0.8;
      limitations.push('Demonstrated during student internship; may not satisfy senior autonomous engineering requirements.');
      explanation = `Demonstrated during internship at ${internRecords.map(r => r.sourceSection).join(', ')}; partial credit for senior-level requirement.`;
    } else {
      status = 'SATISFIED';
      confidence = 0.85;
      explanation = `Demonstrated in professional internship environment.`;
    }
  } else if (projectRecords.length > 0) {
    matchedEvidence.push(...projectRecords);
    const mentionTok = canonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const idTok = reqId.replace(/_/g, '[\\s_-]?').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const explicitRx = new RegExp(`(?:^|[^a-z0-9])${mentionTok}(?:$|[^a-z0-9])|(?:^|[^a-z0-9])${idTok}(?:$|[^a-z0-9])`, 'i');
    const extraExplicit = positiveEvRecords.filter(
      e =>
        e.sourceType !== 'SKILLS_SECTION' &&
        !projectRecords.some(p => p.id === e.id) &&
        explicitRx.test(e.originalText)
    );
    if (extraExplicit.length > 0) {
      matchedEvidence.push(...extraExplicit);
    }
    const hasProductionProject = projectRecords.some(p => p.environmentMaturity === 'PRODUCTION');
    const originLabel =
      projectRecords[0].sourceType === 'PERSONAL_PROJECT' && projectRecords[0].environmentMaturity === 'PROTOTYPE'
        ? 'personal prototype'
        : projectRecords[0].sourceType.replace(/_/g, ' ').toLowerCase();
    if (requiresProduction && !hasProductionProject) {
      status = 'PARTIALLY_SATISFIED';
      confidence = 0.75;
      limitations.push(
        `Demonstrated in ${originLabel}; requirement explicitly expects production/senior experience.`
      );
      explanation = `Demonstrated in ${originLabel} (${projectRecords.map(p => p.originalText.slice(0, 40)).join('; ')}...). Does not establish enterprise production operations.`;
    } else {
      status = 'SATISFIED';
      confidence = 0.85;
      explanation = `Demonstrated through ${originLabel} implementation.`;
    }
  } else if (directOtherRecords.length > 0) {
    matchedEvidence.push(...directOtherRecords);
    if (requiresProduction) {
      status = 'PARTIALLY_SATISFIED';
      confidence = 0.75;
      limitations.push('Demonstrated in project/unspecified context; requirement explicitly expects production experience.');
      explanation = `Demonstrated through direct implementation; does not establish enterprise production operations.`;
    } else {
      status = 'SATISFIED';
      confidence = 0.82;
      explanation = `Demonstrated through direct technical implementation.`;
    }
  } else if (assistedRecords.length > 0) {
    matchedEvidence.push(...assistedRecords);
    status = 'PARTIALLY_SATISFIED';
    confidence = 0.7;
    limitations.push('Demonstrated in an assisted or supporting capacity rather than independent direct ownership.');
    explanation = `Demonstrated in an assisted or supporting capacity rather than independent direct ownership.`;
  } else if (genericAssertionRecords.length > 0) {
    matchedEvidence.push(...genericAssertionRecords);
    status = 'PARTIALLY_SATISFIED';
    confidence = 0.58;
    limitations.push('Generic usage assertion ("used"/"worked with") without specific implementation activity or measured outcome.');
    explanation = `Candidate asserts generic usage of "${canonical}" without detailing specific implementation activity.`;
  } else if (expFamiliarityRecords.length > 0) {
    if (requiresProduction) {
      // Familiarity-only ("familiar with", "exposure to", "basic understanding") cannot satisfy
      // a senior/production requirement. Return NOT_DEMONSTRATED so the skill is not credited.
      status = 'NOT_DEMONSTRATED';
      confidence = 0.85;
      limitations.push('Familiarity-only phrasing (e.g. "familiar with", "exposure to") does not establish professional implementation; production/senior experience required.');
      explanation = `Only familiarity-level exposure found for "${canonical}"; does not satisfy the production or senior-level requirement.`;
    } else {
      matchedEvidence.push(...expFamiliarityRecords);
      status = 'PARTIALLY_SATISFIED';
      confidence = 0.55;
      limitations.push('Exposure or familiarity phrasing without hands-on engineering implementation.');
      explanation = `Exposure or familiarity phrasing only; lacks verified hands-on engineering implementation.`;
    }
  } else if (courseworkRecords.length > 0) {
    matchedEvidence.push(...courseworkRecords);
    status = 'PARTIALLY_SATISFIED';
    confidence = 0.6;
    limitations.push('Demonstrated in academic coursework; lacks professional production implementation.');
    explanation = `Listed under academic coursework only; lacks verified professional production implementation.`;
  } else if (certRecords.length > 0) {
    matchedEvidence.push(...certRecords);
    status = 'PARTIALLY_SATISFIED';
    confidence = 0.65;
    limitations.push('Listed as certification without verified production implementation.');
    explanation = `Listed under certifications only; lacks verified production implementation.`;
  } else if (skillsOnlyRecords.length > 0) {
    // Check A: If only skills-list records matched directly, check composite inference rules
    // against experience/project bullets before downgrading to WEAK (SKILLS_LIST_ONLY).
    const compositeMatch = evaluateCompositeInferenceRule(reqId, canonical, req, profile, ledger, options);
    if (compositeMatch) {
      return compositeMatch;
    }
    const impliedMatch = evaluateImpliedByDemonstratedChild(reqId, canonical, profile, ledger);
    if (impliedMatch) {
      return impliedMatch;
    }
    const corroborated = evaluateCorroboratedListedSkill(reqId, canonical, profile, ledger);
    if (corroborated) {
      return corroborated;
    }
    matchedEvidence.push(...skillsOnlyRecords);
    status = 'PARTIALLY_SATISFIED';
    confidence = 0.5;
    limitations.push('Listed in skills inventory without contextual deliverables or engineering metrics.');
    explanation = `Listed in skills section only without contextual deliverables or implementation statements.`;
  }

  // Gather citation IDs (filtering out citations belonging to negated/contradicted claims)
  const matchedEvIds = new Set(matchedEvidence.map(e => e.id));
  const relevantCitations = citationsForComp.filter(
    c => c.claimSupport !== 'CONTRADICTED' && (!c.evidenceId || matchedEvIds.has(c.evidenceId))
  );
  const citationIds = (relevantCitations.length > 0 ? relevantCitations : citationsForComp.filter(c => c.claimSupport !== 'CONTRADICTED')).map(c => c.id);

  return {
    requirementId: reqId,
    canonical,
    status,
    matchMethod,
    evidenceIds: matchedEvidence.map(e => e.id),
    citationIds,
    competencyIds: Array.from(new Set([reqId, ...matchedEvidence.flatMap(e => e.competencyIds)])),
    evidenceContexts: matchedEvidence.map(e => `${e.sourceType}::${e.environmentMaturity}`),
    limitations,
    explanation,
    confidence,
  };
}

/**
 * Context-aware competency matcher evaluating compound requirements,
 * logical expressions, and four-decision evidence verification.
 */
export function matchRequirementsWithContext(
  requiredSkills: JdRequirement[],
  profile: StructuredCandidateProfile,
  ledger?: CitationLedger,
  options?: CompetencyMatchOptions
): RequirementMatchResult[] {
  const results: RequirementMatchResult[] = [];
  const standaloneSkillIds = new Set(
    requiredSkills.filter(r => !r.orGroupId && !r.skillId.startsWith('or_')).map(r => r.skillId)
  );

  for (const req of requiredSkills) {
    if (req.unresolved || req.logicalExpression?.operator === 'UNRESOLVED') {
      results.push(buildAmbiguousResult(req));
      continue;
    }

    // Consume pre-parsed logicalExpression directly; construct OR AST from orAlternatives if needed;
    // only fall back to reparsing req.canonical when no structured AST is present.
    let compoundAst: LogicalExpression | null = null;
    if (req.logicalExpression) {
      compoundAst = req.logicalExpression;
    } else if (req.orAlternatives && req.orAlternatives.length > 0) {
      const leafIds = Array.from(
        new Set(req.skillId.startsWith('or_') ? req.orAlternatives : [req.skillId, ...req.orAlternatives])
      );
      if (leafIds.length > 1) {
        compoundAst = {
          operator: 'OR',
          operands: leafIds.map(id => ({
            operator: 'LEAF' as const,
            skillId: id,
            canonical: resolveCanonicalName(id),
          })),
        };
      }
    } else if (/\bAND\b|\bOR\b|\/|\(|\)/i.test(req.canonical)) {
      compoundAst = parseLogicalRequirement(req.canonical);
    }

    if (compoundAst && (compoundAst.operator === 'UNRESOLVED' || compoundAst.unresolved)) {
      results.push(buildAmbiguousResult({ ...req, logicalExpression: compoundAst, unresolved: true }));
      continue;
    }

    if (compoundAst && (compoundAst.operator === 'AND' || compoundAst.operator === 'OR')) {
      const branchMatches: RequirementMatchResult[] = [];

      const compoundEval = evaluateLogicalExpression(compoundAst, (skillId, branchCanonical) => {
        const resolvedCanonical = branchCanonical || resolveCanonicalName(skillId);
        const dummyReq: JdRequirement = {
          skillId,
          canonical: resolvedCanonical,
          category: req.category,
          required: req.required,
          weight: req.weight,
        };
        const singleRes = evaluateSingleCompetency(dummyReq, profile, ledger, options);
        branchMatches.push(singleRes);
        return {
          satisfied: singleRes.status === 'SATISFIED',
          status: singleRes.status,
          reason: singleRes.explanation,
          matchedTechnology: singleRes.competencyIds[0] || singleRes.canonical,
          evidenceQuotes: profile.allEvidenceRecords
            .filter(e => singleRes.evidenceIds.includes(e.id))
            .sort((a, b) => {
              const tok = resolvedCanonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const rx = new RegExp(`(?:^|[^a-z0-9])${tok}(?:$|[^a-z0-9])`, 'i');
              const expDiff = (rx.test(b.originalText) ? 1 : 0) - (rx.test(a.originalText) ? 1 : 0);
              if (expDiff !== 0) return expDiff;
              return a.competencyIds.length - b.competencyIds.length;
            })
            .map(e => e.originalText),
        };
      });

      let finalStatus: RequirementMatchStatus = compoundEval.status;
      if (finalStatus === 'NOT_DEMONSTRATED') {
        if (branchMatches.some(b => b.status === 'AMBIGUOUS')) {
          finalStatus = 'AMBIGUOUS';
        } else if (branchMatches.some(b => b.status === 'CONTRADICTED')) {
          finalStatus = 'CONTRADICTED';
        } else if (
          compoundAst.operator === 'OR' &&
          branchMatches.some(b => b.status === 'RELATED_BUT_NOT_EQUIVALENT')
        ) {
          finalStatus = 'RELATED_BUT_NOT_EQUIVALENT';
        }
      } else if (
        compoundAst.operator === 'AND' &&
        finalStatus === 'PARTIALLY_SATISFIED' &&
        branchMatches.some(b => b.status === 'AMBIGUOUS') &&
        !branchMatches.some(b => b.status === 'SATISFIED' || b.status === 'PARTIALLY_SATISFIED')
      ) {
        finalStatus = 'AMBIGUOUS';
      }

      let supportingBranches: RequirementMatchResult[] = [];
      let matchMethod: MatchMethod | null = null;

      if (compoundAst.operator === 'OR' && (finalStatus === 'SATISFIED' || finalStatus === 'PARTIALLY_SATISFIED')) {
        const pool = branchMatches.filter(b => b.status === finalStatus);
        let chosen = pool[0];
        if (pool.length > 1) {
          if (req.skillId.startsWith('or_')) {
            // For colliding OR-groups (e.g. Mandatory Docker + Preferred Docker OR Kubernetes),
            // prefer the non-colliding satisfied alternative when both are demonstrated.
            chosen = pool.find(b => !standaloneSkillIds.has(b.requirementId)) || pool[0];
          } else {
            chosen = pool.find(b => b.requirementId === req.skillId) || pool[0];
          }
        }
        if (chosen) {
          supportingBranches = [chosen];
          matchMethod =
            chosen.requirementId !== req.skillId ? 'ALTERNATIVE' : (chosen.matchMethod || 'EXACT');
        }
      } else if (compoundAst.operator === 'AND' && (finalStatus === 'SATISFIED' || finalStatus === 'PARTIALLY_SATISFIED')) {
        supportingBranches = branchMatches.filter(
          b => b.status === 'SATISFIED' || b.status === 'PARTIALLY_SATISFIED'
        );
        matchMethod = supportingBranches.some(b => b.matchMethod === 'ALTERNATIVE')
          ? 'ALTERNATIVE'
          : (supportingBranches[0]?.matchMethod || 'EXACT');
      } else if (finalStatus === 'CONTRADICTED') {
        supportingBranches = branchMatches.filter(b => b.status === 'CONTRADICTED');
        matchMethod = 'SEMANTIC';
      } else if (finalStatus === 'RELATED_BUT_NOT_EQUIVALENT') {
        supportingBranches = branchMatches.filter(b => b.status === 'RELATED_BUT_NOT_EQUIVALENT');
        matchMethod = 'ONTOLOGY_RELATIONSHIP';
      }

      const evidenceIds = Array.from(new Set(supportingBranches.flatMap(b => b.evidenceIds)));
      const citationIds = Array.from(new Set(supportingBranches.flatMap(b => b.citationIds)));
      const competencyIds = Array.from(
        new Set(
          supportingBranches.flatMap(b =>
            b.competencyIds.length > 0 ? b.competencyIds : [b.requirementId]
          )
        )
      );
      const evidenceContexts = Array.from(new Set(supportingBranches.flatMap(b => b.evidenceContexts)));
      const limitations = Array.from(new Set(supportingBranches.flatMap(b => b.limitations)));

      if (finalStatus === 'PARTIALLY_SATISFIED' && limitations.length === 0) {
        limitations.push('One or more branches of compound requirement were not fully met.');
      } else if (finalStatus === 'AMBIGUOUS' && limitations.length === 0) {
        limitations.push('Compound requirement contains unresolved or ambiguous branches.');
      }

      const explanation =
        finalStatus === 'CONTRADICTED' && supportingBranches[0]
          ? supportingBranches[0].explanation
          : finalStatus === 'RELATED_BUT_NOT_EQUIVALENT' && supportingBranches[0]
            ? supportingBranches[0].explanation
            : compoundEval.explanation;

      results.push({
        requirementId: req.skillId,
        canonical: req.canonical,
        status: finalStatus,
        matchMethod,
        evidenceIds,
        citationIds,
        competencyIds,
        evidenceContexts,
        limitations,
        explanation,
        confidence: finalStatus === 'SATISFIED' ? 0.9 : finalStatus === 'PARTIALLY_SATISFIED' ? 0.75 : 0.9,
        branchResults: compoundEval.branches,
      });
      continue;
    }

    // Standard single requirement evaluation
    const singleResult = evaluateSingleCompetency(req, profile, ledger, options);
    results.push(singleResult);
  }

  return results;
}
