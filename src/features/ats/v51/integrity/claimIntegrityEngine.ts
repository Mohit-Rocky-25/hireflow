// ============================================================
// HireFlow V5.1 — Module 3: Claim Intelligence, Scoped Discrepancy
// Detection & Centralized Evidence Disposition Engine
//
// Four-Layer Separation:
//   Layer A: Source Claim (immutable ResumeFact / ResumeEvidenceEntry)
//   Layer B: Claim Interpretation (polarity, modality, temporal & scope)
//   Layer C: Discrepancy Finding (scoped, indexed, JD-independent)
//   Layer D: Evidence Disposition (authoritative credit eligibility)
// ============================================================

import {
  CanonicalWorkUnit,
  ClaimDiscrepancyFinding,
  ClaimIntegrityReport,
  ClaimIntegrityReportSchema,
  ClaimInterpretation,
  ClaimModality,
  ClaimPolarity,
  EvidenceDispositionRecord,
  FindingResolutionState,
  ResolutionHistoryEntry,
  ResolutionRejection,
  ResumeEvidenceEntry,
  ResumeFactLedger,
  UnresolvedComparisonDiagnostic,
} from '../types';
import { computeDeterministicHash } from '../source/sourceDocumentLedger';

export const CLAIM_INTEGRITY_VERSION = 'v5.1.2-claim-integrity';

export interface DiscrepancyResolutionOverride {
  discrepancy_id: string;
  resolution_state: FindingResolutionState;
  resolution_reference: string;
  candidate_id?: string;
  snapshot_ref?: string;
  actor?: string | null;
  supporting_evidence_ids?: string[];
  superseded_by_id?: string;
  event_order?: number;
}

const LEARNING_MODALITY_RE =
  /\b(?:currently\s+learning|learning\s+(?:to|about)?|studying|exploring|upskilling\s+in|taking\s+a\s+course\s+(?:in|on)|training\s+in)\b/i;
const PLANNED_MODALITY_RE =
  /\b(?:planning\s+to\s+(?:learn|adopt|build|use)|will\s+learn|aiming\s+to\s+learn|intending\s+to\s+learn|roadmap\s+to\s+learn)\b/i;
const ASPIRATIONAL_MODALITY_RE =
  /\b(?:interested\s+in\s+learning|keen\s+to\s+learn|looking\s+forward\s+to\s+learning|passionate\s+about\s+learning)\b/i;
const NEGATIVE_CLAIM_RE =
  /\b(?:never\s+used|did\s+not\s+use|didn't\s+use|no\s+experience\s+(?:with|in)|without\s+(?:using|any)|not\s+used|never\s+touched|had\s+no\s+[a-z0-9+#.\s]+\s+experience)\b/i;
const SOLE_OWNERSHIP_RE =
  /\b(?:solely\s+(?:built|architected|developed|owned|created|designed)|single-handedly|exclusively\s+owned)\b/i;
const OBSERVER_ONLY_RE =
  /\b(?:only\s+observed|shadowed\s+only|did\s+not\s+implement|never\s+contributed\s+code|merely\s+watched|passive\s+observer)\b/i;

function extractInlineYears(text: string): { start: number | null; end: number | null; explicit: boolean } {
  const range = text.match(/\b(19\d{2}|20\d{2})\s*[-–—to]+\s*(19\d{2}|20\d{2}|present|current)\b/i);
  if (range) {
    const start = parseInt(range[1], 10);
    const end = /present|current/i.test(range[2]) ? 2026 : parseInt(range[2], 10);
    return { start, end, explicit: true };
  }
  const single = text.match(/\b(?:in|during|since|from)\s+(19\d{2}|20\d{2})\b/i);
  if (single) {
    const y = parseInt(single[1], 10);
    return { start: y, end: y, explicit: true };
  }
  return { start: null, end: null, explicit: false };
}

function extractDurationMonthsClaim(text: string): number | null {
  const yr = text.match(/\b(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,4}(?:experience|exp|working)\b/i);
  if (yr) return Math.round(parseFloat(yr[1]) * 12);
  const mo = text.match(/\b(\d+)\s*\+?\s*(?:months?|mos?)\s+(?:of\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,4}(?:experience|exp)\b/i);
  if (mo) return parseInt(mo[1], 10);
  return null;
}

function extractOutcomeKind(text: string): string {
  const lower = text.toLowerCase();
  if (/latency|response\s+time|p95|p99/.test(lower)) return 'latency';
  if (/throughput|qps|rps|requests\/(?:sec|min|minute|s)/.test(lower)) return 'throughput';
  if (/cost|spend|memory|cpu|footprint/.test(lower)) return 'efficiency';
  if (/uptime|availability|sla|error\s+rate|crash/.test(lower)) return 'reliability';
  if (/revenue|conversion|retention|sales/.test(lower)) return 'business_outcome';
  return 'unspecified';
}

function extractDeliverableScope(text: string): string | null {
  const m = text.toLowerCase().match(
    /\b(consumers?|producers?|pipelines?|gateways?|webhooks?|reconciliations?|dashboards?|clusters?|schemas?|modules?|endpoints?|services?|apis?|payments?|checkout|reporting|auth(?:entication)?|billing|orders?|search|notifications?)\b/i
  );
  if (!m) return null;
  return m[1].replace(/s$/, '');
}

function extractPopulationScope(text: string): string | null {
  const m = text.toLowerCase().match(
    /\b(enterprise\s+(?:users?|clients?|customers?)|free[\s-]?tier\s+users?|mobile\s+users?|internal\s+(?:users?|teams?)|student\s+users?|active\s+users?)\b/i
  );
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

function extractDenominatorScope(text: string): string | null {
  const m = text.toLowerCase().match(
    /\b(?:per\s+(?:request|user|day|second|minute|query|transaction)|across\s+\d[\d,]*[kmb]?\s+[a-z]+)\b/i
  );
  return m ? m[0].replace(/\s+/g, ' ').trim() : null;
}

interface ExtendedMetricMeta {
  system_scope: string | null;
  population_scope: string | null;
  denominator: string | null;
}

function extractSimpleMetricSignature(text: string): (NonNullable<ClaimInterpretation['metric_signature']> & ExtendedMetricMeta) | null {
  const pct = text.match(/(\d+(?:\.\d+)?)\s*%/);
  const fromTo = text.match(/\bfrom\s+(\d+(?:\.\d+)?)\s*(?:ms|s|%|x)?\s+to\s+(\d+(?:\.\d+)?)\s*(?:ms|s|%|x)?/i);
  const tf = text.match(/\b(q[1-4]\s*20\d{2}|20\d{2})\b/i);
  if (!pct && !fromTo) return null;
  return {
    value: pct ? parseFloat(pct[1]) : parseFloat(fromTo![2]),
    unit: pct ? '%' : 'value',
    outcome_kind: extractOutcomeKind(text),
    baseline: fromTo ? fromTo[1] : null,
    result: fromTo ? fromTo[2] : null,
    timeframe: tf ? tf[1].toLowerCase() : null,
    system_scope: extractDeliverableScope(text),
    population_scope: extractPopulationScope(text),
    denominator: extractDenominatorScope(text),
  };
}

function verifyDerivedMath(quote: string): { valid: boolean; claimedPct: number; actualPct: number; baseline: string; result: string } | null {
  const fromTo = quote.match(/\bfrom\s+(\d+(?:\.\d+)?)\s*(?:ms|s|%|x)?\s+to\s+(\d+(?:\.\d+)?)\s*(?:ms|s|%|x)?/i);
  const pct = quote.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!fromTo || !pct) return null;
  const baselineVal = parseFloat(fromTo[1]);
  const resultVal = parseFloat(fromTo[2]);
  if (baselineVal === 0) return null;
  const claimedPct = parseFloat(pct[1]);
  const actualPct = Math.abs((resultVal - baselineVal) / baselineVal) * 100;
  return {
    valid: Math.abs(claimedPct - actualPct) <= 10,
    claimedPct,
    actualPct: Math.round(actualPct),
    baseline: fromTo[1],
    result: fromTo[2],
  };
}

function temporalScopesCompatible(
  a: ClaimInterpretation['temporal_scope'],
  b: ClaimInterpretation['temporal_scope']
): boolean {
  if (!a.is_explicit || !b.is_explicit) return false;
  if (a.start_year === null || b.start_year === null) return false;
  const aEnd = a.end_year ?? a.start_year;
  const bEnd = b.end_year ?? b.start_year;
  return a.start_year <= bEnd && b.start_year <= aEnd;
}

// ------------------------------------------------------------
// Layer B: Claim Interpretation
// ------------------------------------------------------------

export function buildClaimInterpretations(resumeLedger: ResumeFactLedger): ClaimInterpretation[] {
  const workUnitById = new Map<string, CanonicalWorkUnit>(
    (resumeLedger.work_units || []).map(w => [w.work_unit_id, w])
  );
  const factById = new Map(resumeLedger.facts.map(f => [f.fact_id, f]));
  const interpretations: ClaimInterpretation[] = [];

  for (const ev of resumeLedger.evidence) {
    const quote = ev.raw_claim || ev.source_quote;
    const wu = ev.work_unit_id ? workUnitById.get(ev.work_unit_id) : undefined;
    const fact = factById.get(ev.fact_id);

    let polarity: ClaimPolarity = 'POSITIVE';
    if (ev.claim_support === 'NEGATED' || NEGATIVE_CLAIM_RE.test(quote)) {
      polarity = 'NEGATIVE';
    } else if (!quote.trim()) {
      polarity = 'UNKNOWN';
    }

    let modality: ClaimModality = 'ASSERTED';
    if (PLANNED_MODALITY_RE.test(quote)) {
      modality = 'PLANNED';
    } else if (ASPIRATIONAL_MODALITY_RE.test(quote)) {
      modality = 'ASPIRATIONAL';
    } else if (LEARNING_MODALITY_RE.test(quote)) {
      modality = 'LEARNING';
    } else if (wu && !wu.is_current && wu.end_year !== null && wu.end_year < 2026) {
      modality = 'HISTORICAL';
    }

    const inlineTemp = extractInlineYears(quote);
    const temporalScope = inlineTemp.explicit
      ? {
          start_year: inlineTemp.start,
          end_year: inlineTemp.end,
          is_current: false,
          raw_date: quote.match(/\b(19\d{2}|20\d{2})\b/)?.[0] || null,
          is_explicit: true,
        }
      : wu && (wu.start_year !== null || wu.end_year !== null)
        ? {
            start_year: wu.start_year,
            end_year: wu.end_year,
            is_current: wu.is_current,
            raw_date: wu.date_range,
            is_explicit: true,
          }
        : {
            start_year: null,
            end_year: null,
            is_current: false,
            raw_date: fact?.date_range ?? null,
            is_explicit: false,
          };

    const durMonths = extractDurationMonthsClaim(quote);
    const metricSig = extractSimpleMetricSignature(quote);
    const predicate: ClaimInterpretation['predicate'] =
      modality === 'LEARNING' || modality === 'PLANNED' || modality === 'ASPIRATIONAL'
        ? 'LEARNING_OR_PLANNED'
        : durMonths !== null && ev.canonical_skill_ids.length > 0
          ? 'DURATION_CLAIM'
          : metricSig !== null
            ? 'OUTCOME_METRIC'
            : SOLE_OWNERSHIP_RE.test(quote) || OBSERVER_ONLY_RE.test(quote)
              ? 'OWNERSHIP_CLAIM'
              : ev.canonical_skill_ids.length > 0
                ? 'SKILL_USAGE'
                : 'UNRESOLVED';

    const normalizationStatus: ClaimInterpretation['normalization_status'] =
      predicate === 'UNRESOLVED' && ev.canonical_skill_ids.length === 0
        ? 'UNRESOLVED'
        : /\b(?:it|they|this|that)\b/i.test(quote) && ev.canonical_skill_ids.length === 0
          ? 'AMBIGUOUS'
          : 'NORMALIZED';

    interpretations.push({
      interpretation_id: `interp_${ev.evidence_id}`,
      evidence_id: ev.evidence_id,
      fact_id: ev.fact_id,
      work_unit_id: ev.work_unit_id ?? null,
      candidate_id: resumeLedger.candidate_id,
      document_id: resumeLedger.resume_document_id,
      subject_skill_ids: [...ev.canonical_skill_ids],
      predicate,
      polarity,
      modality,
      temporal_scope: temporalScope,
      duration_months_claimed: durMonths,
      ownership_scope: ev.attribution,
      metric_signature: metricSig,
      normalization_status: normalizationStatus,
    });
  }

  return interpretations;
}

// ------------------------------------------------------------
// Layer C: Scoped, Indexed Discrepancy Detection
// ------------------------------------------------------------

export function detectClaimDiscrepancies(
  resumeLedger: ResumeFactLedger,
  interpretations: readonly ClaimInterpretation[],
  options?: {
    evaluationId?: string;
    resolutions?: readonly DiscrepancyResolutionOverride[];
  }
): {
  findings: ClaimDiscrepancyFinding[];
  unresolvedDiagnostics: UnresolvedComparisonDiagnostic[];
  rejectedResolutions: ResolutionRejection[];
  comparisonGroupCount: number;
  comparisonsPerformed: number;
  suppressedDuplicates: number;
} {
  const evalId = options?.evaluationId || resumeLedger.evaluation_id || `eval_${resumeLedger.resume_hash}`;
  const evById = new Map<string, ResumeEvidenceEntry>(
    resumeLedger.evidence.map(e => [e.evidence_id, e])
  );
  const findings: ClaimDiscrepancyFinding[] = [];
  const unresolvedMap = new Map<string, UnresolvedComparisonDiagnostic>();
  const rejectedResolutions: ResolutionRejection[] = [];
  const seenFindingKeys = new Set<string>();
  let suppressedDuplicates = 0;
  let comparisonsPerformed = 0;

  const recordUnresolvedDiagnostic = (params: {
    kind: UnresolvedComparisonDiagnostic['comparison_kind'];
    workUnitId: string | null;
    subjectKey: string;
    evidenceIds: string[];
    missingDimensions: string[];
    explanation: string;
  }) => {
    const aggKey = `${params.kind}::${params.workUnitId || 'none'}::${params.subjectKey}`;
    const existing = unresolvedMap.get(aggKey);
    if (existing) {
      existing.occurrence_count += 1;
      for (const id of params.evidenceIds) {
        if (!existing.evidence_ids.includes(id)) existing.evidence_ids.push(id);
      }
      return;
    }
    unresolvedMap.set(aggKey, {
      diagnostic_id: `unres_${computeDeterministicHash(aggKey)}`,
      comparison_kind: params.kind,
      work_unit_id: params.workUnitId,
      subject_key: params.subjectKey,
      evidence_ids: [...params.evidenceIds],
      missing_dimensions: params.missingDimensions,
      occurrence_count: 1,
      explanation: params.explanation,
    });
  };

  const pushFinding = (f: Omit<ClaimDiscrepancyFinding, 'discrepancy_id' | 'resolution_history'>) => {
    const dedupSig = `${f.classification}|${[...f.conflicting_evidence_ids].sort().join(',')}|${[...f.affected_canonical_skill_ids].sort().join(',')}`;
    if (seenFindingKeys.has(dedupSig)) {
      suppressedDuplicates++;
      return;
    }
    seenFindingKeys.add(dedupSig);
    const id = `disc_${computeDeterministicHash(`${f.candidate_id}|${dedupSig}`)}`;
    findings.push({
      ...f,
      discrepancy_id: id,
      resolution_history: [],
    });
  };

  // 1. Index by (candidate_id, skill_id) for scoped positive vs negative comparison
  const skillGroups = new Map<string, ClaimInterpretation[]>();
  for (const interp of interpretations) {
    if (interp.modality === 'LEARNING' || interp.modality === 'PLANNED' || interp.modality === 'ASPIRATIONAL') {
      continue; // Learning/planned statements never conflict with later or separate demonstrations
    }
    for (const skillId of interp.subject_skill_ids) {
      const key = `${interp.candidate_id}::${skillId}`;
      const list = skillGroups.get(key) || [];
      list.push(interp);
      skillGroups.set(key, list);
    }
  }

  for (const [groupKey, group] of skillGroups.entries()) {
    const skillId = groupKey.split('::')[1];
    const positives = group.filter(g => g.polarity === 'POSITIVE');
    const negatives = group.filter(g => g.polarity === 'NEGATIVE');
    if (positives.length === 0 || negatives.length === 0) continue;

    for (const pos of positives) {
      for (const neg of negatives) {
        comparisonsPerformed++;
        const sameWorkUnit =
          pos.work_unit_id !== null &&
          neg.work_unit_id !== null &&
          pos.work_unit_id === neg.work_unit_id;
        const compatTime = temporalScopesCompatible(pos.temporal_scope, neg.temporal_scope);

        if (!sameWorkUnit && !compatTime) {
          // Disjoint periods (e.g. no Python in 2022 vs built Python in 2025) or missing scope -> NOT a contradiction
          continue;
        }

        const posEv = evById.get(pos.evidence_id);
        const negEv = evById.get(neg.evidence_id);
        if (!posEv || !negEv) continue;

        pushFinding({
          candidate_id: resumeLedger.candidate_id,
          evaluation_id: evalId,
          affected_document_ids: [resumeLedger.resume_document_id],
          conflicting_fact_ids: Array.from(new Set([pos.fact_id, neg.fact_id])),
          conflicting_evidence_ids: [pos.evidence_id, neg.evidence_id],
          affected_work_unit_ids: Array.from(
            new Set([pos.work_unit_id, neg.work_unit_id].filter((x): x is string => Boolean(x)))
          ),
          affected_canonical_skill_ids: [skillId],
          affected_competency_facets: [skillId],
          classification: 'EXPLICIT_CLAIM_CONFLICT',
          certainty: 'DETERMINISTIC',
          resolution_state: 'OPEN',
          conflicting_quotations: [posEv.source_quote, negEv.source_quote],
          source_locations: [posEv.source_location, negEv.source_location],
          normalized_comparison_values: {
            skill_id: skillId,
            positive_polarity: pos.polarity,
            negative_polarity: neg.polarity,
          },
          comparison_dimensions: ['candidate_id', 'canonical_skill_id', sameWorkUnit ? 'work_unit_id' : 'temporal_scope', 'polarity'],
          detection_rule: 'EXPLICIT_POS_VS_NEG_SAME_SCOPE',
          rule_version: CLAIM_INTEGRITY_VERSION,
          explanation: `Incompatible positive and negative claims for "${skillId}" within compatible scope.`,
          affected_disposition: 'DISPUTED_WITHHOLD_CREDIT',
          resolution_reference: null,
        });
      }
    }
  }

  // 2. Index by work_unit_id for ownership & metric conflicts within the same work unit
  const workUnitGroups = new Map<string, ClaimInterpretation[]>();
  for (const interp of interpretations) {
    if (!interp.work_unit_id) continue;
    const list = workUnitGroups.get(interp.work_unit_id) || [];
    list.push(interp);
    workUnitGroups.set(interp.work_unit_id, list);
  }

  for (const [wuId, group] of workUnitGroups.entries()) {
    // 2a. Ownership conflict within the exact same work unit (requires compatible deliverable & temporal scope)
    const soleClaims = group.filter(g => {
      const ev = evById.get(g.evidence_id);
      return ev && SOLE_OWNERSHIP_RE.test(ev.source_quote);
    });
    const observerClaims = group.filter(g => {
      const ev = evById.get(g.evidence_id);
      return ev && OBSERVER_ONLY_RE.test(ev.source_quote);
    });
    for (const s of soleClaims) {
      for (const o of observerClaims) {
        comparisonsPerformed++;
        const sharedSkills = s.subject_skill_ids.filter(id => o.subject_skill_ids.includes(id));
        if (sharedSkills.length === 0) continue;
        const sEv = evById.get(s.evidence_id)!;
        const oEv = evById.get(o.evidence_id)!;

        // Check explicit temporal sub-period compatibility if inline years exist on both
        const sInline = extractInlineYears(sEv.source_quote);
        const oInline = extractInlineYears(oEv.source_quote);
        if (sInline.explicit && oInline.explicit && !temporalScopesCompatible(s.temporal_scope, o.temporal_scope)) {
          continue; // Legitimate responsibility change across different periods
        }

        const sDeliv = extractDeliverableScope(sEv.source_quote);
        const oDeliv = extractDeliverableScope(oEv.source_quote);
        if (sDeliv && oDeliv && sDeliv !== oDeliv) {
          continue; // Explicitly different deliverables/components inside same work unit (e.g. consumer vs producer)
        }

        const isSameDeliverable = Boolean(sDeliv && oDeliv && sDeliv === oDeliv);
        if (!isSameDeliverable) {
          recordUnresolvedDiagnostic({
            kind: 'OWNERSHIP_MISSING_DELIVERABLE',
            workUnitId: wuId,
            subjectKey: sharedSkills.join(','),
            evidenceIds: [s.evidence_id, o.evidence_id],
            missingDimensions: ['deliverable_scope'],
            explanation: `Ownership wording in work unit "${wuId}" lacks explicit shared deliverable reference; kept as unresolved diagnostic.`,
          });
          continue;
        }

        pushFinding({
          candidate_id: resumeLedger.candidate_id,
          evaluation_id: evalId,
          affected_document_ids: [resumeLedger.resume_document_id],
          conflicting_fact_ids: Array.from(new Set([s.fact_id, o.fact_id])),
          conflicting_evidence_ids: [s.evidence_id, o.evidence_id],
          affected_work_unit_ids: [wuId],
          affected_canonical_skill_ids: sharedSkills,
          affected_competency_facets: sharedSkills,
          classification: 'OWNERSHIP_OR_CONTRIBUTION_INCONSISTENCY',
          certainty: 'DETERMINISTIC',
          resolution_state: 'OPEN',
          conflicting_quotations: [sEv.source_quote, oEv.source_quote],
          source_locations: [sEv.source_location, oEv.source_location],
          normalized_comparison_values: {
            work_unit_id: wuId,
            deliverable: sDeliv || '',
            claim_a_ownership: s.ownership_scope,
            claim_b_ownership: o.ownership_scope,
          },
          comparison_dimensions: ['work_unit_id', 'canonical_skill_id', 'deliverable_scope', 'temporal_scope', 'ownership_scope'],
          detection_rule: 'OWNERSHIP_SOLE_VS_OBSERVER_SAME_DELIVERABLE',
          rule_version: CLAIM_INTEGRITY_VERSION,
          explanation: `Incompatible ownership claims for deliverable "${sDeliv}" inside work unit "${wuId}".`,
          affected_disposition: 'DISPUTED_WITHHOLD_CREDIT',
          resolution_reference: null,
        });
      }
    }

    // 2b. Scoped metric sub-grouping: only compare metrics that share (outcome_kind, unit, system_scope, timeframe)
    const scopedMetricGroups = new Map<string, Array<{ interp: ClaimInterpretation; ev: ResumeEvidenceEntry; sig: NonNullable<ReturnType<typeof extractSimpleMetricSignature>> }>>();
    const missingScopeByOutcome = new Map<string, string[]>();

    for (const mc of group) {
      if (mc.metric_signature === null) continue;
      const ev = evById.get(mc.evidence_id);
      if (!ev) continue;
      const sig = extractSimpleMetricSignature(ev.source_quote);
      if (!sig || sig.outcome_kind === 'unspecified') continue;

      if (!sig.system_scope || !sig.timeframe) {
        const list = missingScopeByOutcome.get(sig.outcome_kind) || [];
        list.push(mc.evidence_id);
        missingScopeByOutcome.set(sig.outcome_kind, list);
        continue;
      }

      const scopeKey = `${sig.outcome_kind}::${sig.unit}::${sig.system_scope}::${sig.timeframe}`;
      const bucket = scopedMetricGroups.get(scopeKey) || [];
      bucket.push({ interp: mc, ev, sig });
      scopedMetricGroups.set(scopeKey, bucket);
    }

    // Aggregate missing-scope metrics as UnresolvedComparisonDiagnostic (never O(N^2) discrepancy findings)
    for (const [outcomeKind, evIds] of missingScopeByOutcome.entries()) {
      if (evIds.length >= 2) {
        comparisonsPerformed += evIds.length - 1;
        recordUnresolvedDiagnostic({
          kind: 'METRIC_MISSING_SCOPE',
          workUnitId: wuId,
          subjectKey: outcomeKind,
          evidenceIds: evIds,
          missingDimensions: ['system_scope', 'timeframe'],
          explanation: `${evIds.length} ${outcomeKind} measurements in work unit "${wuId}" lack shared endpoint/system and timeframe scope for comparison.`,
        });
      }
    }

    for (const bucket of scopedMetricGroups.values()) {
      if (bucket.length < 2) continue;
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          comparisonsPerformed++;
          const a = bucket[i];
          const b = bucket[j];
          if (a.sig.value === b.sig.value) continue;
          if (a.sig.population_scope && b.sig.population_scope && a.sig.population_scope !== b.sig.population_scope) continue;
          if (a.sig.baseline && b.sig.baseline && a.sig.baseline !== b.sig.baseline) continue;
          if (a.sig.denominator && b.sig.denominator && a.sig.denominator !== b.sig.denominator) continue;

          pushFinding({
            candidate_id: resumeLedger.candidate_id,
            evaluation_id: evalId,
            affected_document_ids: [resumeLedger.resume_document_id],
            conflicting_fact_ids: Array.from(new Set([a.interp.fact_id, b.interp.fact_id])),
            conflicting_evidence_ids: [a.interp.evidence_id, b.interp.evidence_id],
            affected_work_unit_ids: [wuId],
            affected_canonical_skill_ids: Array.from(new Set([...a.interp.subject_skill_ids, ...b.interp.subject_skill_ids])),
            affected_competency_facets: [],
            classification: 'METRIC_INCONSISTENCY',
            certainty: 'DETERMINISTIC',
            resolution_state: 'OPEN',
            conflicting_quotations: [a.ev.source_quote, b.ev.source_quote],
            source_locations: [a.ev.source_location, b.ev.source_location],
            normalized_comparison_values: {
              value_a: `${a.sig.value}${a.sig.unit}`,
              value_b: `${b.sig.value}${b.sig.unit}`,
              system_scope: a.sig.system_scope || '',
              timeframe: a.sig.timeframe || '',
            },
            comparison_dimensions: ['work_unit_id', 'outcome_kind', 'unit', 'system_scope', 'timeframe', 'population', 'baseline'],
            detection_rule: 'METRIC_CONFLICT_SAME_MEASUREMENT_SCOPE',
            rule_version: CLAIM_INTEGRITY_VERSION,
            explanation: `Conflicting ${a.sig.outcome_kind} measurements (${a.sig.value}${a.sig.unit} vs ${b.sig.value}${b.sig.unit}) for ${a.sig.system_scope} in ${a.sig.timeframe}.`,
            affected_disposition: 'DISPUTED_WITHHOLD_CREDIT',
            resolution_reference: null,
          });
        }
      }
    }
  }

  // 3. Derived calculation inconsistencies (scoped strictly to the affected metric claim)
  for (const interp of interpretations) {
    const ev = evById.get(interp.evidence_id);
    if (!ev) continue;
    const mathCheck = verifyDerivedMath(ev.source_quote);
    if (mathCheck && !mathCheck.valid) {
      comparisonsPerformed++;
      pushFinding({
        candidate_id: resumeLedger.candidate_id,
        evaluation_id: evalId,
        affected_document_ids: [resumeLedger.resume_document_id],
        conflicting_fact_ids: [interp.fact_id],
        conflicting_evidence_ids: [interp.evidence_id],
        affected_work_unit_ids: interp.work_unit_id ? [interp.work_unit_id] : [],
        affected_canonical_skill_ids: [],
        affected_competency_facets: [],
        classification: 'CALCULATION_INCONSISTENCY',
        certainty: 'DETERMINISTIC',
        resolution_state: 'OPEN',
        conflicting_quotations: [ev.source_quote],
        source_locations: [ev.source_location],
        normalized_comparison_values: {
          claimed_pct: `${mathCheck.claimedPct}%`,
          computed_pct: `${mathCheck.actualPct}%`,
          baseline: mathCheck.baseline,
          result: mathCheck.result,
        },
        comparison_dimensions: ['baseline', 'result', 'claimed_percentage'],
        detection_rule: 'DERIVED_PERCENTAGE_MISMATCH',
        rule_version: CLAIM_INTEGRITY_VERSION,
        explanation: `Claimed ${mathCheck.claimedPct}% change does not reconcile with baseline ${mathCheck.baseline} to ${mathCheck.result} (~${mathCheck.actualPct}%).`,
        affected_disposition: 'ELIGIBLE_WITH_WARNING',
        resolution_reference: null,
      });
    }
  }

  // 4. Uncorroborated skill duration claims (NEVER a deterministic contradiction; preserves valid evidence)
  const durationClaims = interpretations.filter(i => i.duration_months_claimed !== null && i.subject_skill_ids.length > 0);
  const documentedMonthsBySkill = new Map<string, number>();
  const factById = new Map(resumeLedger.facts.map(f => [f.fact_id, f]));
  for (const ev of resumeLedger.evidence) {
    if (ev.is_duplicate || ev.provenance === 'SKILLS_LIST' || ev.provenance === 'SUMMARY') continue;
    const f = factById.get(ev.fact_id);
    const months = f?.duration_months ?? 0;
    if (months <= 0) continue;
    for (const sId of ev.canonical_skill_ids) {
      documentedMonthsBySkill.set(sId, Math.max(documentedMonthsBySkill.get(sId) || 0, months));
    }
  }
  for (const dc of durationClaims) {
    for (const skillId of dc.subject_skill_ids) {
      comparisonsPerformed++;
      const docMonths = documentedMonthsBySkill.get(skillId) || 0;
      if (dc.duration_months_claimed! > docMonths) {
        const ev = evById.get(dc.evidence_id)!;
        pushFinding({
          candidate_id: resumeLedger.candidate_id,
          evaluation_id: evalId,
          affected_document_ids: [resumeLedger.resume_document_id],
          conflicting_fact_ids: [dc.fact_id],
          conflicting_evidence_ids: [dc.evidence_id],
          affected_work_unit_ids: dc.work_unit_id ? [dc.work_unit_id] : [],
          affected_canonical_skill_ids: [skillId],
          affected_competency_facets: [skillId],
          classification: 'DURATION_CLAIM_UNCORROBORATED',
          certainty: 'POTENTIAL',
          resolution_state: 'OPEN',
          conflicting_quotations: [ev.source_quote],
          source_locations: [ev.source_location],
          normalized_comparison_values: {
            claimed_months: String(dc.duration_months_claimed),
            documented_months: String(docMonths),
          },
          comparison_dimensions: ['canonical_skill_id', 'duration_months'],
          detection_rule: 'DURATION_CLAIM_EXCEEDS_DOCUMENTED_HISTORY',
          rule_version: CLAIM_INTEGRITY_VERSION,
          explanation: `Duration claim (${dc.duration_months_claimed} months) for "${skillId}" is not fully corroborated by documented entries (${docMonths} months); resume history may be partial.`,
          affected_disposition: 'ELIGIBLE_WITH_WARNING',
          resolution_reference: null,
        });
      }
    }
  }

  // 5. Governed Discrepancy Resolution Lifecycle Validation & History
  if (options?.resolutions && options.resolutions.length > 0) {
    const findingById = new Map(findings.map(f => [f.discrepancy_id, f]));
    const seenSimultaneousStates = new Map<string, Set<FindingResolutionState>>();
    const sortedOverrides = [...options.resolutions].sort(
      (a, b) => (a.event_order ?? 0) - (b.event_order ?? 0)
    );

    for (let idx = 0; idx < sortedOverrides.length; idx++) {
      const ov = sortedOverrides[idx];
      const target = findingById.get(ov.discrepancy_id);
      if (!target) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: `Nonexistent discrepancy_id "${ov.discrepancy_id}".`,
        });
        continue;
      }
      if (ov.candidate_id && ov.candidate_id !== target.candidate_id) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: `Cross-candidate override rejected: expected "${target.candidate_id}", got "${ov.candidate_id}".`,
        });
        continue;
      }
      if (!ov.resolution_reference || !ov.resolution_reference.trim()) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: 'Resolution reason/reference is required.',
        });
        continue;
      }
      if (ov.supporting_evidence_ids?.some(eid => !evById.has(eid))) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: 'Invalid supporting_evidence_ids reference.',
        });
        continue;
      }
      if (ov.resolution_state === 'SUPERSEDED' && !ov.superseded_by_id) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: 'SUPERSEDED transition requires superseded_by_id.',
        });
        continue;
      }

      // Detect conflicting simultaneous overrides at the same event_order
      const simKey = `${ov.discrepancy_id}::${ov.event_order ?? 0}`;
      const simSet = seenSimultaneousStates.get(simKey) || new Set<FindingResolutionState>();
      if (simSet.size > 0 && !simSet.has(ov.resolution_state)) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: ov.resolution_state,
          reason: `Conflicting simultaneous override for "${ov.discrepancy_id}" at event_order ${ov.event_order ?? 0}.`,
        });
        continue;
      }
      simSet.add(ov.resolution_state);
      seenSimultaneousStates.set(simKey, simSet);

      // Valid transition matrix:
      // OPEN -> RESOLVED | DISMISSED | SUPERSEDED
      // RESOLVED | DISMISSED -> OPEN (reopen)
      const fromState = target.resolution_state;
      const toState = ov.resolution_state;
      const validTransition =
        (fromState === 'OPEN' && (toState === 'RESOLVED' || toState === 'DISMISSED' || toState === 'SUPERSEDED')) ||
        ((fromState === 'RESOLVED' || fromState === 'DISMISSED') && toState === 'OPEN');

      if (!validTransition) {
        rejectedResolutions.push({
          discrepancy_id: ov.discrepancy_id,
          attempted_state: toState,
          reason: `Invalid state transition ${fromState} -> ${toState}.`,
        });
        continue;
      }

      const histEntry: ResolutionHistoryEntry = {
        from_state: fromState,
        to_state: toState,
        reason: ov.resolution_reference.trim(),
        actor: ov.actor ?? null,
        supporting_evidence_ids: ov.supporting_evidence_ids ? [...ov.supporting_evidence_ids] : [],
        superseded_by_id: ov.superseded_by_id ?? null,
        snapshot_ref: ov.snapshot_ref ?? null,
        event_order: ov.event_order ?? idx,
      };
      target.resolution_history = [...(target.resolution_history || []), histEntry];
      target.resolution_state = toState;
      target.resolution_reference = ov.resolution_reference.trim();
    }
  }

  return {
    findings,
    unresolvedDiagnostics: Array.from(unresolvedMap.values()),
    rejectedResolutions,
    comparisonGroupCount: skillGroups.size + workUnitGroups.size,
    comparisonsPerformed,
    suppressedDuplicates,
  };
}

// ------------------------------------------------------------
// Layer D: Centralized Evidence Disposition Policy
// ------------------------------------------------------------

export function computeEvidenceDispositions(
  resumeLedger: ResumeFactLedger,
  interpretations: readonly ClaimInterpretation[],
  findings: readonly ClaimDiscrepancyFinding[]
): EvidenceDispositionRecord[] {
  const interpByEvId = new Map(interpretations.map(i => [i.evidence_id, i]));
  const findingsByEvId = new Map<string, ClaimDiscrepancyFinding[]>();
  for (const f of findings) {
    for (const evId of f.conflicting_evidence_ids) {
      const list = findingsByEvId.get(evId) || [];
      list.push(f);
      findingsByEvId.set(evId, list);
    }
  }

  return resumeLedger.evidence.map(ev => {
    const interp = interpByEvId.get(ev.evidence_id);
    const linkedFindings = findingsByEvId.get(ev.evidence_id) || [];
    const activeOpenFindings = linkedFindings.filter(f => f.resolution_state === 'OPEN');

    if (interp && (interp.modality === 'LEARNING' || interp.modality === 'PLANNED' || interp.modality === 'ASPIRATIONAL')) {
      return {
        evidence_id: ev.evidence_id,
        work_unit_id: ev.work_unit_id ?? null,
        disposition: 'NON_DEMONSTRATED_MODALITY',
        eligible_for_positive_credit: false,
        derived_claim_support_projection: 'LISTED_ONLY',
        discrepancy_ids: activeOpenFindings.map(f => f.discrepancy_id),
        explanation: `Claim expresses ${interp.modality} modality, not demonstrated implementation.`,
      };
    }

    if (ev.claim_support === 'NEGATED' || interp?.polarity === 'NEGATIVE') {
      return {
        evidence_id: ev.evidence_id,
        work_unit_id: ev.work_unit_id ?? null,
        disposition: 'NEGATED',
        eligible_for_positive_credit: false,
        derived_claim_support_projection: 'NEGATED',
        discrepancy_ids: activeOpenFindings.map(f => f.discrepancy_id),
        explanation: 'Explicit negative claim; excluded from positive credit.',
      };
    }

    const blockingConflicts = activeOpenFindings.filter(
      f => f.certainty === 'DETERMINISTIC' && f.affected_disposition === 'DISPUTED_WITHHOLD_CREDIT'
    );
    if (blockingConflicts.length > 0) {
      return {
        evidence_id: ev.evidence_id,
        work_unit_id: ev.work_unit_id ?? null,
        disposition: 'DISPUTED_WITHHOLD_CREDIT',
        eligible_for_positive_credit: false,
        derived_claim_support_projection: 'CONTRADICTED',
        discrepancy_ids: blockingConflicts.map(f => f.discrepancy_id),
        explanation: blockingConflicts.map(f => f.explanation).join(' '),
      };
    }

    const warningFindings = activeOpenFindings.filter(
      f => f.affected_disposition === 'ELIGIBLE_WITH_WARNING'
    );
    const baseProjection: EvidenceDispositionRecord['derived_claim_support_projection'] =
      ev.claim_support === 'CONTRADICTED' ? 'DEMONSTRATED' : ev.claim_support;

    if (warningFindings.length > 0) {
      return {
        evidence_id: ev.evidence_id,
        work_unit_id: ev.work_unit_id ?? null,
        disposition: 'ELIGIBLE_WITH_WARNING',
        eligible_for_positive_credit: true,
        derived_claim_support_projection: baseProjection,
        discrepancy_ids: warningFindings.map(f => f.discrepancy_id),
        explanation: warningFindings.map(f => f.explanation).join(' '),
      };
    }

    return {
      evidence_id: ev.evidence_id,
      work_unit_id: ev.work_unit_id ?? null,
      disposition: 'ELIGIBLE',
      eligible_for_positive_credit: true,
      derived_claim_support_projection: baseProjection,
      discrepancy_ids: [],
      explanation: 'No active blocking discrepancies.',
    };
  });
}

export function runClaimIntegrityAnalysis(
  resumeLedger: ResumeFactLedger,
  options?: {
    evaluationId?: string;
    resolutions?: readonly DiscrepancyResolutionOverride[];
  }
): ClaimIntegrityReport {
  const t0 = performance.now();
  const evalId = options?.evaluationId || resumeLedger.evaluation_id || `eval_${resumeLedger.resume_hash}`;
  const interpretations = buildClaimInterpretations(resumeLedger);
  const {
    findings,
    unresolvedDiagnostics,
    rejectedResolutions,
    comparisonGroupCount,
    comparisonsPerformed,
    suppressedDuplicates,
  } = detectClaimDiscrepancies(resumeLedger, interpretations, {
    evaluationId: evalId,
    resolutions: options?.resolutions,
  });
  const dispositions = computeEvidenceDispositions(resumeLedger, interpretations, findings);

  const byClass: Record<string, number> = {};
  const byCert: Record<string, number> = {};
  for (const f of findings) {
    byClass[f.classification] = (byClass[f.classification] || 0) + 1;
    byCert[f.certainty] = (byCert[f.certainty] || 0) + 1;
  }
  const t1 = performance.now();

  return ClaimIntegrityReportSchema.parse({
    rule_version: CLAIM_INTEGRITY_VERSION,
    evaluation_id: evalId,
    candidate_id: resumeLedger.candidate_id,
    interpretations,
    discrepancies: findings,
    dispositions,
    unresolved_diagnostics: unresolvedDiagnostics,
    rejected_resolutions: rejectedResolutions,
    diagnostics: {
      source_fact_count: resumeLedger.facts.length,
      interpreted_claim_count: interpretations.length,
      comparison_group_count: comparisonGroupCount,
      comparisons_performed: comparisonsPerformed,
      unresolved_comparison_count: unresolvedDiagnostics.reduce((s, d) => s + d.occurrence_count, 0),
      findings_by_classification: byClass,
      findings_by_certainty: byCert,
      suppressed_duplicate_findings: suppressedDuplicates,
      execution_time_ms: Number((t1 - t0).toFixed(3)),
    },
  });
}
