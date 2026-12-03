// ============================================================
// HireFlow V5.1 — Module 4: Metric Intelligence & Outcome Ledger
// Consolidated, JD-independent metric normalization, unit-dimension
// compatibility, baseline/result arithmetic verification, 3-stage
// semantic identity, candidate contribution attribution, and Module 3
// discrepancy integration.
// ============================================================

import { extractV51MetricSpans } from './v51MetricExtractor';
import {
  CanonicalJdLedger,
  ClaimIntegrityReport,
  MetricCalculationStatus,
  MetricContributionClaim,
  MetricDimension,
  MetricLedgerRecord,
  MetricLedgerRecordSchema,
  MetricMeasurementKind,
  MetricSemanticIdentityStatus,
  MetricType,
  MetricUnitCompatibilityStatus,
  ResumeFactLedger,
} from '../types';

export const METRIC_INTELLIGENCE_VERSION = 'v5.1.4-metric-intelligence';

const DECIMAL_SCALE = 1_000_000;

function toScaledInt(val: number): number {
  return Math.round(val * DECIMAL_SCALE);
}

/**
 * Decimal-safe comparison using scaled integers rather than raw floating-point equality.
 */
export function decimalValuesMatch(a: number, b: number, toleranceRatio = 0.02): boolean {
  const sa = toScaledInt(a);
  const sb = toScaledInt(b);
  if (sa === sb) return true;
  const maxAbs = Math.max(1, Math.abs(sa), Math.abs(sb));
  return Math.abs(sa - sb) / maxAbs <= toleranceRatio;
}

function mapMetricCategory(cat: string, quote: string): MetricType {
  const lower = `${cat} ${quote}`.toLowerCase();
  if (/latency|response\s+time|throughput|qps|rps|rpm|tps|req\/s|requests?\s+per\s+(?:sec|second|min|minute)|p99|p95|ms\b/.test(lower)) {
    return 'PERFORMANCE';
  }
  if (/uptime|sla|availability|mttr|error\s+rate/.test(lower)) return 'RELIABILITY';
  if (/cost|cpu|memory|efficiency|saved|usd|inr|eur|gbp|\$|₹|€|£/.test(lower)) return 'EFFICIENCY';
  if (/users?|requests?|records?|rows?|kb|mb|gb|tb|kib|mib|gib|tib|scale/.test(lower)) return 'SCALE';
  if (/coverage|accuracy|precision|recall|f1/.test(lower)) return 'QUALITY';
  if (/revenue|conversion|retention|adoption/.test(lower)) return 'OUTCOME';
  return 'SCOPE';
}

const TIME_SCALE: Record<string, number> = {
  ms: 1,
  millisecond: 1,
  milliseconds: 1,
  s: 1_000,
  sec: 1_000,
  secs: 1_000,
  second: 1_000,
  seconds: 1_000,
  m: 60_000,
  min: 60_000,
  mins: 60_000,
  minute: 60_000,
  minutes: 60_000,
  h: 3_600_000,
  hr: 3_600_000,
  hrs: 3_600_000,
  hour: 3_600_000,
  hours: 3_600_000,
  day: 86_400_000,
  days: 86_400_000,
};

const DATA_DEC_SCALE: Record<string, number> = {
  b: 1,
  byte: 1,
  bytes: 1,
  kb: 1_000,
  mb: 1_000_000,
  gb: 1_000_000_000,
  tb: 1_000_000_000_000,
};

const DATA_BIN_SCALE: Record<string, number> = {
  kib: 1_024,
  mib: 1_048_576,
  gib: 1_073_741_824,
  tib: 1_099_511_627_776,
};

const FREQ_SCALE: Record<string, number> = {
  hz: 1,
  khz: 1_000,
  mhz: 1_000_000,
  ghz: 1_000_000_000,
};

function parseUnitAndDimension(
  rawUnit: string | undefined,
  quote: string
): { unit: string; canonicalUnit: string; dimension: MetricDimension; scaleFactor: number } {
  const lowerQuote = quote.toLowerCase();
  const unit = (rawUnit || 'count').trim().toLowerCase();

  // Percentage points must stay distinct from percentages
  if (unit === 'pp' || /percentage\s+points?|percentage-points?|\bpp\b/.test(lowerQuote) && unit === '%') {
    return { unit: 'pp', canonicalUnit: 'pp', dimension: 'PERCENTAGE_POINT', scaleFactor: 1 };
  }
  if (unit === '%' || unit === 'percent' || unit === 'percentage') {
    return { unit: '%', canonicalUnit: '%', dimension: 'PERCENTAGE', scaleFactor: 1 };
  }

  // Binary vs decimal data sizes (never conflate GB and GiB)
  if (unit in DATA_BIN_SCALE) {
    return { unit, canonicalUnit: 'bytes_bin', dimension: 'DATA_SIZE_BINARY', scaleFactor: DATA_BIN_SCALE[unit] };
  }
  if (unit in DATA_DEC_SCALE) {
    return { unit, canonicalUnit: 'bytes_dec', dimension: 'DATA_SIZE_DECIMAL', scaleFactor: DATA_DEC_SCALE[unit] };
  }

  // Throughput rates
  if (
    unit === 'req/s' || unit === 'requests/sec' || unit === 'requests/s' ||
    unit === 'requests/second' || unit === 'rps' || unit === 'qps' || unit === 'tps' ||
    /requests?\s+per\s+second/.test(lowerQuote)
  ) {
    return { unit: unit || 'req/s', canonicalUnit: 'req/s', dimension: 'THROUGHPUT_TIME', scaleFactor: 1 };
  }
  if (
    unit === 'req/min' || unit === 'requests/min' || unit === 'requests/minute' ||
    unit === 'rpm' || /requests?\s+per\s+minute/.test(lowerQuote)
  ) {
    return { unit: unit || 'req/min', canonicalUnit: 'req/s', dimension: 'THROUGHPUT_TIME', scaleFactor: 1 / 60 };
  }
  if (
    unit === 'req/hr' || unit === 'requests/hr' || unit === 'requests/hour' ||
    unit === 'rph' || /requests?\s+per\s+hour/.test(lowerQuote)
  ) {
    return { unit: unit || 'req/hr', canonicalUnit: 'req/s', dimension: 'THROUGHPUT_TIME', scaleFactor: 1 / 3600 };
  }

  // Time
  if (unit in TIME_SCALE) {
    return { unit, canonicalUnit: 'ms', dimension: 'TIME', scaleFactor: TIME_SCALE[unit] };
  }

  // Frequency
  if (unit in FREQ_SCALE) {
    return { unit, canonicalUnit: 'hz', dimension: 'FREQUENCY', scaleFactor: FREQ_SCALE[unit] };
  }

  // Ratio
  if (unit === 'x' || unit === 'times') {
    return { unit, canonicalUnit: 'x', dimension: 'RATIO', scaleFactor: 1 };
  }

  // Currency (never convert across currencies)
  if (unit === 'usd' || unit === '$' || /\busd\b|\$\s*\d/.test(lowerQuote)) {
    return { unit: 'USD', canonicalUnit: 'currency:USD', dimension: 'CURRENCY', scaleFactor: 1 };
  }
  if (unit === 'inr' || unit === '₹' || unit === 'rs' || /\binr\b|₹\s*\d/.test(lowerQuote)) {
    return { unit: 'INR', canonicalUnit: 'currency:INR', dimension: 'CURRENCY', scaleFactor: 1 };
  }
  if (unit === 'eur' || unit === '€' || /\beur\b|€\s*\d/.test(lowerQuote)) {
    return { unit: 'EUR', canonicalUnit: 'currency:EUR', dimension: 'CURRENCY', scaleFactor: 1 };
  }
  if (unit === 'gbp' || unit === '£' || /\bgbp\b|£\s*\d/.test(lowerQuote)) {
    return { unit: 'GBP', canonicalUnit: 'currency:GBP', dimension: 'CURRENCY', scaleFactor: 1 };
  }

  // Count / scale
  if (
    unit === 'count' || unit === 'records' || unit === 'users' || unit === 'requests' ||
    unit === 'rows' || unit === 'items' || unit === 'transactions' || unit === 'events'
  ) {
    return { unit, canonicalUnit: 'count', dimension: 'COUNT', scaleFactor: 1 };
  }

  return { unit, canonicalUnit: unit, dimension: 'UNKNOWN', scaleFactor: 1 };
}

export function canonicalizeMetricValueAndUnit(
  rawValue: number | undefined,
  rawUnit: string | undefined,
  quote: string
): { canonicalValue: number | null; canonicalUnit: string; dimension: MetricDimension } {
  let val = typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : null;
  if (val === null) {
    const numMatch = quote.match(/(\d+(?:\.\d+)?)\s*(k|m|b|million|thousand|billion)?/i);
    if (numMatch) {
      val = parseFloat(numMatch[1]);
      const suffix = (numMatch[2] || '').toLowerCase();
      if (suffix === 'k' || suffix === 'thousand') val *= 1_000;
      else if (suffix === 'm' || suffix === 'million') val *= 1_000_000;
      else if (suffix === 'b' || suffix === 'billion') val *= 1_000_000_000;
    }
  }

  const parsed = parseUnitAndDimension(rawUnit, quote);
  const scaled = val !== null ? Number((val * parsed.scaleFactor).toFixed(6)) : null;
  return {
    canonicalValue: scaled,
    canonicalUnit: parsed.canonicalUnit,
    dimension: parsed.dimension,
  };
}

interface ParsedFromTo {
  baselineRaw: string;
  baselineNum: number;
  baselineUnit: string;
  resultRaw: string;
  resultNum: number;
  resultUnit: string;
}

function parseFromToValues(quote: string): ParsedFromTo | null {
  const match = quote.match(
    /\bfrom\s+([\$₹€£]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z%\/]+)?\s+to\s+([\$₹€£]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z%\/]+)?/i
  );
  if (!match) return null;

  const parseCurrencyAndNum = (raw: string, unitGroup?: string) => {
    const trimmed = raw.trim();
    const symMatch = trimmed.match(/^([\$₹€£])\s*(\d+(?:\.\d+)?)$/);
    if (symMatch) {
      return { num: parseFloat(symMatch[2]), unit: unitGroup || symMatch[1] };
    }
    return { num: parseFloat(trimmed), unit: unitGroup || '' };
  };

  const b = parseCurrencyAndNum(match[1], match[2]);
  const r = parseCurrencyAndNum(match[3], match[4]);
  if (!Number.isFinite(b.num) || !Number.isFinite(r.num)) return null;

  return {
    baselineRaw: `${match[1].trim()}${match[2] ? match[2] : ''}`,
    baselineNum: b.num,
    baselineUnit: b.unit || r.unit || 'count',
    resultRaw: `${match[3].trim()}${match[4] ? match[4] : ''}`,
    resultNum: r.num,
    resultUnit: r.unit || b.unit || 'count',
  };
}

function evaluateMetricCalculation(
  quote: string,
  claimedPctValue: number | null,
  isPctMetric: boolean
): {
  measurementKind: MetricMeasurementKind;
  calculationStatus: MetricCalculationStatus;
  unitCompatibility: MetricUnitCompatibilityStatus;
  baseline: string | null;
  result: string | null;
  baselineNumeric: number | null;
  resultNumeric: number | null;
  computedAbsoluteDelta: number | null;
  computedRelativePct: number | null;
  derivedCalculation: string | null;
  limitations: string[];
} {
  const fromTo = parseFromToValues(quote);
  const pctMatch = quote.match(/(\d+(?:\.\d+)?)\s*%/);
  const limitations: string[] = [];

  if (!fromTo) {
    if (isPctMetric || pctMatch) {
      limitations.push('Baseline omitted; percentage reported without independent arithmetic verification.');
      return {
        measurementKind: 'REPORTED_PERCENTAGE',
        calculationStatus: 'NOT_COMPUTABLE',
        unitCompatibility: 'NOT_APPLICABLE',
        baseline: null,
        result: null,
        baselineNumeric: null,
        resultNumeric: null,
        computedAbsoluteDelta: null,
        computedRelativePct: null,
        derivedCalculation: pctMatch ? `${pctMatch[1]}%` : null,
        limitations,
      };
    }

    limitations.push('Self-reported direct measurement without external baseline.');
    return {
      measurementKind: 'DIRECT_MEASUREMENT',
      calculationStatus: 'NOT_APPLICABLE',
      unitCompatibility: 'NOT_APPLICABLE',
      baseline: null,
      result: null,
      baselineNumeric: null,
      resultNumeric: null,
      computedAbsoluteDelta: null,
      computedRelativePct: null,
      derivedCalculation: null,
      limitations,
    };
  }

  const normBase = canonicalizeMetricValueAndUnit(fromTo.baselineNum, fromTo.baselineUnit, fromTo.baselineRaw);
  const normRes = canonicalizeMetricValueAndUnit(fromTo.resultNum, fromTo.resultUnit, fromTo.resultRaw);

  // Dimensional compatibility check (e.g., ms vs MB, USD vs INR, GB vs GiB)
  if (
    normBase.canonicalUnit !== normRes.canonicalUnit ||
    normBase.dimension !== normRes.dimension
  ) {
    limitations.push(`Incompatible units between baseline (${fromTo.baselineRaw}) and result (${fromTo.resultRaw}).`);
    return {
      measurementKind: 'INCONSISTENT_DERIVATION',
      calculationStatus: 'UNIT_INCOMPATIBLE',
      unitCompatibility: 'INCOMPATIBLE',
      baseline: fromTo.baselineRaw,
      result: fromTo.resultRaw,
      baselineNumeric: normBase.canonicalValue,
      resultNumeric: normRes.canonicalValue,
      computedAbsoluteDelta: null,
      computedRelativePct: null,
      derivedCalculation: 'unit_incompatible',
      limitations,
    };
  }

  const bVal = normBase.canonicalValue ?? fromTo.baselineNum;
  const rVal = normRes.canonicalValue ?? fromTo.resultNum;
  const absDelta = Number((rVal - bVal).toFixed(6));
  if (bVal === 0) {
    limitations.push('Baseline is zero; relative percentage change is undefined.');
    return {
      measurementKind: 'BASELINE_RESULT',
      calculationStatus: 'INSUFFICIENT_SOURCE_DATA',
      unitCompatibility: 'COMPATIBLE',
      baseline: fromTo.baselineRaw,
      result: fromTo.resultRaw,
      baselineNumeric: bVal,
      resultNumeric: rVal,
      computedAbsoluteDelta: absDelta,
      computedRelativePct: null,
      derivedCalculation: `delta=${absDelta}`,
      limitations,
    };
  }

  const actualPctChange = Number(((Math.abs(absDelta) / Math.abs(bVal)) * 100).toFixed(2));
  if (pctMatch || (isPctMetric && claimedPctValue !== null)) {
    const claimedPct = pctMatch ? parseFloat(pctMatch[1]) : (claimedPctValue as number);
    const consistent = Math.abs(claimedPct - actualPctChange) <= 10;
    if (!consistent) {
      limitations.push(`Claimed ${claimedPct}% contradicts derived ~${actualPctChange}% from ${fromTo.baselineRaw} to ${fromTo.resultRaw}.`);
      return {
        measurementKind: 'INCONSISTENT_DERIVATION',
        calculationStatus: 'INCONSISTENT_ARITHMETIC',
        unitCompatibility: 'COMPATIBLE',
        baseline: fromTo.baselineRaw,
        result: fromTo.resultRaw,
        baselineNumeric: bVal,
        resultNumeric: rVal,
        computedAbsoluteDelta: absDelta,
        computedRelativePct: actualPctChange,
        derivedCalculation: `${claimedPct}% (expected ~${Math.round(actualPctChange)}%)`,
        limitations,
      };
    }
    return {
      measurementKind: 'BASELINE_RESULT',
      calculationStatus: 'VERIFIED_ARITHMETICALLY',
      unitCompatibility: 'COMPATIBLE',
      baseline: fromTo.baselineRaw,
      result: fromTo.resultRaw,
      baselineNumeric: bVal,
      resultNumeric: rVal,
      computedAbsoluteDelta: absDelta,
      computedRelativePct: actualPctChange,
      derivedCalculation: `${claimedPct}% (verified ~${actualPctChange}%)`,
      limitations,
    };
  }

  return {
    measurementKind: 'BASELINE_RESULT',
    calculationStatus: 'VERIFIED_ARITHMETICALLY',
    unitCompatibility: 'COMPATIBLE',
    baseline: fromTo.baselineRaw,
    result: fromTo.resultRaw,
    baselineNumeric: bVal,
    resultNumeric: rVal,
    computedAbsoluteDelta: absDelta,
    computedRelativePct: actualPctChange,
    derivedCalculation: `delta=${absDelta} (${actualPctChange}%)`,
    limitations,
  };
}

function classifyCandidateContribution(
  quote: string,
  evAttribution: string
): {
  claim: MetricContributionClaim;
  context: 'INDIVIDUAL' | 'TEAM' | 'MIXED' | 'UNKNOWN';
  ownershipStatus: 'SOLE_OR_DIRECT' | 'SHARED_OR_ASSISTED' | 'TEAM_OUTCOME' | 'UNKNOWN';
} {
  const lower = quote.toLowerCase();
  if (/\b(?:observed|monitored|tracked|witnessed)\b/.test(lower) && !/\b(?:built|implemented|designed|reduced|improved|optimized|developed)\b/.test(lower)) {
    return { claim: 'OBSERVATION', context: 'UNKNOWN', ownershipStatus: 'UNKNOWN' };
  }
  if (/\b(?:managed|coordinated|oversaw|led\s+the\s+team|project\s+management)\b/.test(lower) && !/\b(?:implemented|coded|built|architected)\b/.test(lower)) {
    return { claim: 'PROJECT_MANAGEMENT', context: 'TEAM', ownershipStatus: 'SHARED_OR_ASSISTED' };
  }
  if (/\b(?:our\s+team|the\s+team|we\s+reduced|we\s+improved|team\s+achieved|collectively)\b/.test(lower)) {
    if (/\b(?:i\s+|my\s+|contributed\s+to|helped|assisted|part\s+of)\b/.test(lower)) {
      return { claim: 'INDIVIDUAL_CONTRIBUTION_TO_TEAM', context: 'MIXED', ownershipStatus: 'SHARED_OR_ASSISTED' };
    }
    return { claim: 'TEAM_LEVEL_OUTCOME', context: 'TEAM', ownershipStatus: 'TEAM_OUTCOME' };
  }
  if (evAttribution === 'ASSISTED' || /\b(?:assisted|helped|supported|collaborated|paired)\b/.test(lower)) {
    return { claim: 'INDIVIDUAL_CONTRIBUTION_TO_TEAM', context: 'MIXED', ownershipStatus: 'SHARED_OR_ASSISTED' };
  }
  if (evAttribution === 'DIRECT_OWNERSHIP' || /\b(?:built|designed|implemented|developed|architected|reduced|improved|optimized|processed|cut|saved)\b/.test(lower)) {
    return { claim: 'INDIVIDUAL_IMPLEMENTATION', context: 'INDIVIDUAL', ownershipStatus: 'SOLE_OR_DIRECT' };
  }
  return { claim: 'UNKNOWN', context: 'UNKNOWN', ownershipStatus: 'UNKNOWN' };
}

function extractMetricSemantics(
  quote: string,
  metricType: MetricType
): {
  outcomeKind: string | null;
  measuredProperty: string | null;
  systemScope: string | null;
  populationScope: string | null;
  denominator: string | null;
  directionality: 'INCREASE' | 'DECREASE' | 'NEUTRAL' | 'UNKNOWN';
} {
  const lower = quote.toLowerCase();

  let outcomeKind: string | null = null;
  let measuredProperty: string | null = null;
  if (/latency|response\s+time|p95|p99/.test(lower)) {
    outcomeKind = 'latency';
    measuredProperty = 'latency';
  } else if (/throughput|qps|rps|rpm|requests?\s+per/.test(lower)) {
    outcomeKind = 'throughput';
    measuredProperty = 'throughput';
  } else if (/cache\s+hit/.test(lower)) {
    outcomeKind = 'cache_hit_rate';
    measuredProperty = 'cache hit rate';
  } else if (/error\s+rate|mttr|uptime|availability/.test(lower)) {
    outcomeKind = 'reliability';
    measuredProperty = 'reliability';
  } else if (/cost|spend|cpu|memory/.test(lower)) {
    outcomeKind = 'cost_or_resource';
    measuredProperty = 'resource usage';
  } else if (/records?|rows?|events?|transactions?|users?/.test(lower)) {
    outcomeKind = 'volume';
    measuredProperty = 'volume';
  } else if (/coverage/.test(lower)) {
    outcomeKind = 'coverage';
    measuredProperty = 'coverage';
  } else if (/revenue|conversion|retention/.test(lower)) {
    outcomeKind = 'business_outcome';
    measuredProperty = 'business outcome';
  } else {
    outcomeKind = metricType.toLowerCase();
  }

  let systemScope: string | null = null;
  const scopeMatch = lower.match(
    /\b(?:in|on|for|across)\s+(?:the\s+)?([a-z0-9\-]+(?:\s+[a-z0-9\-]+){0,2}\s+(?:service|api|gateway|endpoint|worker|pipeline|database|cache|engine|portal|app|system))\b/
  );
  if (scopeMatch) {
    systemScope = scopeMatch[1].trim();
  }

  let denominator: string | null = null;
  let populationScope: string | null = null;
  if (/\bper[- ]request\b|\/req\b|\/request\b/.test(lower)) {
    denominator = 'request';
    populationScope = 'per_request';
  } else if (/\bper[- ]user\b|\/user\b/.test(lower)) {
    denominator = 'user';
    populationScope = 'per_user';
  } else if (/\b(?:per[- ]day|daily)\b/.test(lower)) {
    denominator = 'day';
    populationScope = 'daily';
  } else if (/\b(?:per[- ]month|monthly)\b/.test(lower)) {
    denominator = 'month';
    populationScope = 'monthly';
  } else if (/\b(?:per[- ]second|\/s\b|\/sec\b)\b/.test(lower)) {
    denominator = 'second';
    populationScope = 'per_second';
  } else if (/\b(?:per[- ]minute|\/min\b)\b/.test(lower)) {
    denominator = 'minute';
    populationScope = 'per_minute';
  }

  let directionality: 'INCREASE' | 'DECREASE' | 'NEUTRAL' | 'UNKNOWN' = 'UNKNOWN';
  if (/\b(?:reduced|cut|lowered|decreased|saved|faster)\b/.test(lower)) {
    directionality = 'DECREASE';
  } else if (/\b(?:increased|improved|boosted|grew|scaled|raised|higher)\b/.test(lower)) {
    directionality = 'INCREASE';
  } else if (/\b(?:processed|handled|served|maintained|achieved)\b/.test(lower)) {
    directionality = 'NEUTRAL';
  }

  return { outcomeKind, measuredProperty, systemScope, populationScope, denominator, directionality };
}

const STOP_AND_VERB_TOKENS = new Set([
  'the', 'and', 'for', 'with', 'via', 'using', 'from', 'into', 'across', 'over', 'under',
  'within', 'around', 'nearly', 'approx', 'approximately', 'about', 'per', 'each',
  'reduced', 'reduce', 'reducing', 'improved', 'improve', 'improving', 'increased', 'increase', 'increasing',
  'decreased', 'decrease', 'decreasing', 'achieved', 'achieve', 'achieving', 'delivered', 'deliver',
  'built', 'designed', 'implemented', 'optimized', 'optimize', 'optimizing', 'saved', 'save', 'saving',
  'handled', 'handle', 'handling', 'processed', 'process', 'processing', 'served', 'serve', 'serving',
  'cut', 'boosted', 'boost', 'grew', 'grow', 'lowered', 'lower', 'maintained', 'maintain', 'by', 'to', 'of', 'in', 'on', 'at', 'as', 'an', 'a',
]);

export function extractMetricTimeframeKey(timeframe: string | undefined, quote: string): string {
  const base = (timeframe || 'unspecified').toLowerCase();
  const periodMatches = quote.toLowerCase().match(/\b(?:q[1-4]|20\d{2}|h[12])\b/g) || [];
  const uniquePeriods = Array.from(new Set(periodMatches)).sort();
  return uniquePeriods.length > 0 ? `${base}|${uniquePeriods.join(',')}` : base;
}

export function extractMeasurementContext(quote: string): string {
  const cleaned = quote
    .toLowerCase()
    .replace(/~?\d+(?:\.\d+)?\s*(?:%|pp|ms|s|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|days?|k|m|b|x|rps|qps|tps|rpm|kb|mb|gb|tb|kib|mib|gib|tib)?/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ');
  const tokens = Array.from(
    new Set(
      cleaned
        .split(/\s+/)
        .map(t => t.trim())
        .filter(t => t.length >= 2 && !STOP_AND_VERB_TOKENS.has(t))
    )
  ).sort();
  return tokens.join(' ');
}

function contextsOverlap(ctxA: string, ctxB: string): boolean {
  if (ctxA === ctxB) return true;
  const setA = new Set(ctxA.split(' ').filter(Boolean));
  const setB = new Set(ctxB.split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return ctxA === ctxB;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const minSize = Math.min(setA.size, setB.size);
  const unionSize = setA.size + setB.size - intersection;
  return intersection / unionSize >= 0.6 || (minSize >= 2 && intersection / minSize >= 0.75);
}

/**
 * 3-stage semantic identity comparison:
 * Stage 1: grouping compatibility (metric_type, canonical_unit, unit_dimension, timeframe, population_scope, denominator, work_unit_id).
 * Stage 2: semantic context & value comparison (decimal-safe).
 * Stage 3: duplicate disposition without deleting either source claim.
 */
export function areMetricsSemanticallyDuplicate(
  a: Pick<
    MetricLedgerRecord,
    | 'metric_type'
    | 'canonical_unit'
    | 'unit_dimension'
    | 'canonical_value'
    | 'timeframe'
    | 'context_signature'
    | 'work_unit_id'
    | 'baseline'
    | 'result'
    | 'original_value'
    | 'population_scope'
    | 'denominator'
    | 'system_scope'
  >,
  b: Pick<
    MetricLedgerRecord,
    | 'metric_type'
    | 'canonical_unit'
    | 'unit_dimension'
    | 'canonical_value'
    | 'timeframe'
    | 'context_signature'
    | 'work_unit_id'
    | 'baseline'
    | 'result'
    | 'original_value'
    | 'population_scope'
    | 'denominator'
    | 'system_scope'
  >
): boolean {
  if (a.metric_type !== b.metric_type) return false;
  if ((a.canonical_unit || '') !== (b.canonical_unit || '')) return false;
  if (a.unit_dimension && b.unit_dimension && a.unit_dimension !== b.unit_dimension) return false;
  if ((a.timeframe || 'unspecified') !== (b.timeframe || 'unspecified')) return false;
  if ((a.denominator || null) !== (b.denominator || null)) return false;
  if ((a.population_scope || null) !== (b.population_scope || null)) return false;

  // Different concrete work units never merge
  if (a.work_unit_id && b.work_unit_id && a.work_unit_id !== b.work_unit_id) {
    return false;
  }

  // Different explicit system scopes never merge
  if (a.system_scope && b.system_scope && a.system_scope !== b.system_scope) {
    return false;
  }

  // Different measurement contexts never merge
  if (!contextsOverlap(a.context_signature || '', b.context_signature || '')) {
    return false;
  }

  const valA = a.canonical_value;
  const valB = b.canonical_value;
  if (typeof valA === 'number' && typeof valB === 'number') {
    return decimalValuesMatch(valA, valB, 0.02);
  }

  return (
    a.original_value.trim().toLowerCase() === b.original_value.trim().toLowerCase() &&
    (a.baseline ?? '') === (b.baseline ?? '') &&
    (a.result ?? '') === (b.result ?? '')
  );
}

function classifySemanticDisposition(
  candidate: MetricLedgerRecord,
  pool: readonly MetricLedgerRecord[]
): { match: MetricLedgerRecord | null; status: MetricSemanticIdentityStatus } {
  if (!candidate.context_signature || candidate.context_signature.trim().length === 0) {
    return { match: null, status: 'INSUFFICIENT_CONTEXT' };
  }

  const exact = pool.find(
    acc =>
      areMetricsSemanticallyDuplicate(candidate, acc) &&
      candidate.original_quote.trim().toLowerCase() === acc.original_quote.trim().toLowerCase()
  );
  if (exact) {
    return { match: exact, status: 'EXACT_DUPLICATE' };
  }

  const semantic = pool.find(acc => areMetricsSemanticallyDuplicate(candidate, acc));
  if (semantic) {
    return { match: semantic, status: 'SEMANTIC_DUPLICATE' };
  }

  const related = pool.find(
    acc =>
      acc.metric_type === candidate.metric_type &&
      ((acc.work_unit_id && candidate.work_unit_id && acc.work_unit_id === candidate.work_unit_id) ||
        (acc.canonical_value !== null &&
          acc.canonical_value !== undefined &&
          candidate.canonical_value !== null &&
          candidate.canonical_value !== undefined &&
          decimalValuesMatch(acc.canonical_value, candidate.canonical_value, 0.001)))
  );
  if (related) {
    return { match: null, status: 'RELATED_NOT_DUPLICATE' };
  }

  return { match: null, status: 'INDEPENDENT' };
}

export interface BuildMetricOutcomeLedgerOptions {
  evaluationId?: string;
  documentId?: string | null;
  claimIntegrity?: ClaimIntegrityReport;
}

/**
 * Builds the JD-independent Metric & Outcome Ledger from ResumeFactLedger evidence.
 * Accepts either options or a legacy CanonicalJdLedger (ignored for canonical metric construction).
 */
export function buildMetricOutcomeLedger(
  resumeLedger: ResumeFactLedger,
  optionsOrJdLedger?: BuildMetricOutcomeLedgerOptions | CanonicalJdLedger | null
): MetricLedgerRecord[] {
  const options: BuildMetricOutcomeLedgerOptions =
    optionsOrJdLedger && 'requirements' in optionsOrJdLedger
      ? {}
      : (optionsOrJdLedger as BuildMetricOutcomeLedgerOptions) || {};

  const provenanceOrder = (prov: string) =>
    prov === 'EXPERIENCE' || prov === 'INTERNSHIP' || prov === 'PROJECT' ? 0 : 1;

  const summaryDurationFactIds = new Set(
    resumeLedger.facts.filter(f => f.fact_type === 'SUMMARY_DURATION_CLAIM').map(f => f.fact_id)
  );

  // Deterministic order: work-unit evidence before summary/achievement so order never changes credit
  const nonDupEvidence = resumeLedger.evidence
    .filter(e => !e.is_duplicate && !summaryDurationFactIds.has(e.fact_id))
    .slice()
    .sort((a, b) => {
      const pDiff = provenanceOrder(a.provenance) - provenanceOrder(b.provenance);
      if (pDiff !== 0) return pDiff;
      return a.evidence_id.localeCompare(b.evidence_id);
    });

  const workUnitFactIds = new Set(
    resumeLedger.facts
      .filter(
        f =>
          f.fact_type === 'PROFESSIONAL_EMPLOYMENT' ||
          f.fact_type === 'INTERNSHIP' ||
          f.fact_type === 'CONTRACT' ||
          f.fact_type === 'APPRENTICESHIP' ||
          f.fact_type === 'PERSONAL_PROJECT' ||
          f.fact_type === 'ACADEMIC_PROJECT'
      )
      .map(f => f.fact_id)
  );

  const discrepancyByEvId = new Map<string, string[]>();
  if (options.claimIntegrity) {
    for (const f of options.claimIntegrity.discrepancies) {
      if (
        f.classification === 'CALCULATION_INCONSISTENCY' ||
        f.classification === 'METRIC_INCONSISTENCY'
      ) {
        for (const eid of f.conflicting_evidence_ids) {
          const list = discrepancyByEvId.get(eid) || [];
          list.push(f.discrepancy_id);
          discrepancyByEvId.set(eid, list);
        }
      }
    }
  }

  const records: MetricLedgerRecord[] = [];
  const acceptedRecords: MetricLedgerRecord[] = [];
  const rejectedNonDupRecords: MetricLedgerRecord[] = [];
  let metricCounter = 0;

  for (const ev of nonDupEvidence) {
    const extracted = extractV51MetricSpans(ev.source_quote, {
      isNegated: ev.claim_support === 'NEGATED',
      defaultAttribution: ev.attribution,
    });

    const isWorkUnit =
      (ev.provenance === 'EXPERIENCE' || ev.provenance === 'INTERNSHIP' || ev.provenance === 'PROJECT') &&
      workUnitFactIds.has(ev.fact_id);
    const workUnitId = isWorkUnit ? ev.fact_id : null;

    for (const m of extracted) {
      const metricId = `metric_${++metricCounter}`;
      const mappedType = mapMetricCategory(m.metricCategory, ev.source_quote);
      const { canonicalValue, canonicalUnit, dimension } = canonicalizeMetricValueAndUnit(
        m.value,
        m.unit,
        ev.source_quote
      );
      const timeframeKey = extractMetricTimeframeKey(m.timeframe, ev.source_quote);
      const contextSig = extractMeasurementContext(ev.source_quote);
      const isPct = dimension === 'PERCENTAGE';

      const calcEval = evaluateMetricCalculation(
        ev.source_quote,
        typeof m.value === 'number' ? m.value : null,
        isPct
      );
      const contrib = classifyCandidateContribution(ev.source_quote, ev.attribution);
      const semantics = extractMetricSemantics(ev.source_quote, mappedType);

      const discrepancyRefs = discrepancyByEvId.get(ev.evidence_id) || [];
      const isRejected =
        calcEval.calculationStatus === 'INCONSISTENT_ARITHMETIC' ||
        calcEval.calculationStatus === 'UNIT_INCOMPATIBLE';
      const validationStatus: MetricLedgerRecord['validation_status'] = isRejected
        ? 'REJECTED'
        : calcEval.calculationStatus === 'NOT_COMPUTABLE'
          ? 'NEEDS_REVIEW'
          : 'VALIDATED';

      const polarity: MetricLedgerRecord['polarity'] =
        ev.claim_support === 'NEGATED' || m.polarity === 'NEGATIVE'
          ? 'NEGATIVE'
          : m.polarity === 'POSITIVE'
            ? 'POSITIVE'
            : 'NEUTRAL';

      const draftRecord = MetricLedgerRecordSchema.parse({
        metric_id: metricId,
        candidate_id: resumeLedger.candidate_id,
        evaluation_id: options.evaluationId || resumeLedger.evaluation_id,
        document_id: options.documentId ?? resumeLedger.resume_document_id ?? null,
        source_fact_id: ev.fact_id,
        source_evidence_id: ev.evidence_id,
        work_unit_id: workUnitId,
        source_location: ev.source_location ?? null,
        schema_version: METRIC_INTELLIGENCE_VERSION,
        metric_type: mappedType,
        metric_concept: semantics.outcomeKind,
        outcome_kind: semantics.outcomeKind,
        measured_subject: ev.canonical_skill_ids[0] ?? null,
        measured_property: semantics.measuredProperty,
        system_scope: semantics.systemScope,
        population_scope: semantics.populationScope,
        denominator: semantics.denominator,
        geo_or_org_scope: null,
        measurement_kind: calcEval.measurementKind,
        original_quote: ev.source_quote,
        original_value: m.sourceQuote,
        original_numeric_repr: typeof m.value === 'number' ? String(m.value) : null,
        parsed_numeric_value: typeof m.value === 'number' ? m.value : null,
        unit: m.unit || 'count',
        unit_dimension: dimension,
        canonical_value: canonicalValue,
        canonical_unit: canonicalUnit,
        timeframe: timeframeKey,
        measurement_window: timeframeKey === 'unspecified' ? null : timeframeKey,
        directionality: semantics.directionality,
        context_signature: contextSig,
        baseline: calcEval.baseline ?? m.baselineRaw ?? null,
        result: calcEval.result ?? m.resultRaw ?? null,
        target: null,
        baseline_numeric: calcEval.baselineNumeric,
        result_numeric: calcEval.resultNumeric,
        computed_absolute_delta: calcEval.computedAbsoluteDelta,
        computed_relative_pct: calcEval.computedRelativePct,
        derived_calculation: calcEval.derivedCalculation ?? null,
        attribution: m.attribution || ev.attribution,
        candidate_contribution_claim: contrib.claim,
        individual_or_team_context: contrib.context,
        ownership_status: contrib.ownershipStatus,
        source_verification_status: 'CANDIDATE_SELF_REPORTED',
        polarity,
        maturity: ev.maturity,
        environment: ev.maturity === 'PRODUCTION' ? 'production' : 'non_production',
        calculation_status: calcEval.calculationStatus,
        unit_compatibility_status: calcEval.unitCompatibility,
        semantic_identity_status: 'INDEPENDENT',
        duplicate_reference: null,
        discrepancy_references: discrepancyRefs,
        evidence_limitations: calcEval.limitations,
        canonical_skill_ids: [...ev.canonical_skill_ids],
        validation_status: validationStatus,
        related_requirement_ids: [],
        scoring_contribution: isRejected ? 0 : (m.impactCredit ?? 1),
      });

      const pool = isRejected ? [...acceptedRecords, ...rejectedNonDupRecords] : acceptedRecords;
      const semanticDisp = classifySemanticDisposition(draftRecord, pool);
      const dupRef = semanticDisp.match ? semanticDisp.match.metric_id : null;

      const finalRecord: MetricLedgerRecord = {
        ...draftRecord,
        semantic_identity_status: semanticDisp.status,
        duplicate_reference: dupRef,
        scoring_contribution: dupRef || isRejected ? 0 : (m.impactCredit ?? 1),
      };

      if (!dupRef) {
        if (isRejected) {
          rejectedNonDupRecords.push(finalRecord);
        } else {
          acceptedRecords.push(finalRecord);
        }
      }
      records.push(finalRecord);
    }
  }

  return records;
}
