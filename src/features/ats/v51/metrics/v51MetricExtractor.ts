// ============================================================
// HireFlow V5.1 — Independent Deterministic Metric Span Extractor (Issue C)
// Replaces V5 legacy extractMetricsFromText dependency inside V5.1.
// Recognizes direct measurements, baseline->result pairs, percentages,
// percentage points, throughput/rates, p50/p95/p99 percentiles, currencies,
// and data sizes while preserving exact spans and avoiding false positives
// on dates, version numbers, or tenure durations.
// ============================================================

export interface V51ExtractedMetricSpan {
  sourceQuote: string;
  sourceStart: number;
  sourceEnd: number;
  value: number | undefined;
  unit: string;
  metricCategory: string;
  timeframe: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  attribution: string;
  baselineRaw: string | null;
  resultRaw: string | null;
  percentile: string | null;
  impactCredit: number;
}

const NON_METRIC_CONTEXT_REGEX =
  /\b(?:20\d{2}|19\d{2}|v\d+\.\d+|python\s+\d|java\s+\d|react\s+\d|node\s+\d|\d+\+?\s*(?:years?|yrs?|months?|mos?)\s+(?:of\s+)?experience)\b/i;

const ACTION_INCREASE_POSITIVE = /\b(?:improved|increased|boosted|grew|scaled|achieved|processed|handled|served|saved|delivered|built|optimized|cut)\b/i;
const ACTION_DECREASE_POSITIVE = /\b(?:reduced|cut|lowered|decreased|eliminated|minimized)\b/i;
const NEGATIVE_OUTCOME_TARGET = /\b(?:latency|response\s+time|cost|spend|cpu|memory|error\s+rate|downtime|mttr|bugs?|failures?|incidents?)\b/i;

function parseNumericToken(rawNum: string, suffix?: string): number | undefined {
  const cleaned = rawNum.replace(/,/g, '').trim();
  const base = parseFloat(cleaned);
  if (!Number.isFinite(base)) return undefined;
  const s = (suffix || '').toLowerCase();
  if (s === 'k' || s === 'thousand') return base * 1_000;
  if (s === 'm' || s === 'million') return base * 1_000_000;
  if (s === 'b' || s === 'billion') return base * 1_000_000_000;
  return base;
}

function inferTimeframe(quote: string): string {
  const lower = quote.toLowerCase();
  if (/\b(?:per\s+second|\/s\b|\/sec\b|rps|qps|tps)\b/.test(lower)) return 'per_second';
  if (/\b(?:per\s+minute|\/min\b|rpm)\b/.test(lower)) return 'per_minute';
  if (/\b(?:per\s+hour|\/hr\b|hourly)\b/.test(lower)) return 'per_hour';
  if (/\b(?:daily|per\s+day|\/day\b)\b/.test(lower)) return 'daily';
  if (/\b(?:weekly|per\s+week)\b/.test(lower)) return 'weekly';
  if (/\b(?:monthly|per\s+month)\b/.test(lower)) return 'monthly';
  if (/\b(?:annually|per\s+year|yearly)\b/.test(lower)) return 'annual';
  return 'unspecified';
}

function inferPolarity(quote: string, isNegated: boolean): 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' {
  if (isNegated) return 'NEGATIVE';
  const lower = quote.toLowerCase();
  if (/\b(?:degraded|worsened|increased\s+latency|increased\s+error)\b/.test(lower)) return 'NEGATIVE';
  if (ACTION_DECREASE_POSITIVE.test(lower) && NEGATIVE_OUTCOME_TARGET.test(lower)) return 'POSITIVE';
  if (ACTION_INCREASE_POSITIVE.test(lower)) return 'POSITIVE';
  return 'NEUTRAL';
}

function inferCategory(quote: string, unit: string): string {
  const lower = `${quote} ${unit}`.toLowerCase();
  if (/latency|response\s+time|p50|p95|p99|throughput|rps|qps|rpm|tps|req\/|ms\b/.test(lower)) return 'LATENCY';
  if (/uptime|sla|availability|mttr|error\s+rate/.test(lower)) return 'RELIABILITY';
  if (/cost|cpu|memory|saved|usd|inr|eur|gbp|\$|₹|€|£/.test(lower)) return 'EFFICIENCY';
  if (/records?|users?|requests?|rows?|items?|kb|mb|gb|tb|kib|mib|gib|tib/.test(lower)) return 'SCALE';
  if (/coverage|accuracy|precision|recall|f1/.test(lower)) return 'QUALITY';
  if (/revenue|conversion|retention|adoption/.test(lower)) return 'OUTCOME';
  return 'OUTCOME';
}

export function extractV51MetricSpans(
  quote: string,
  options: { isNegated?: boolean; defaultAttribution?: string } = {}
): V51ExtractedMetricSpan[] {
  const trimmed = quote.trim();
  if (!trimmed) return [];

  const spans: V51ExtractedMetricSpan[] = [];
  const usedRanges: Array<[number, number]> = [];
  const overlaps = (s: number, e: number) =>
    usedRanges.some(([us, ue]) => Math.max(s, us) < Math.min(e, ue));

  const pctMatch = trimmed.match(/\b(p50|p95|p99)\b/i);
  const percentile = pctMatch ? pctMatch[1].toLowerCase() : null;
  const timeframe = inferTimeframe(trimmed);
  const polarity = inferPolarity(trimmed, Boolean(options.isNegated));
  const attribution = options.defaultAttribution || 'UNKNOWN';

  // 1. Baseline -> Result pattern ("from 400 ms to 120 ms", "from $100 to INR 5000")
  const fromToRegex =
    /\bfrom\s+([\$₹€£]?\s*\d+(?:,\d{3})*(?:\.\d+)?)\s*(k(?![a-z])|m(?![a-z])|b(?![a-z]))?\s*(%|pp|ms|s|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|kb|mb|gb|tb|kib|mib|gib|tib|req\/s|req\/min|rps|qps|rpm|usd|inr|eur|gbp)?\s+to\s+([\$₹€£]?\s*\d+(?:,\d{3})*(?:\.\d+)?)\s*(k(?![a-z])|m(?![a-z])|b(?![a-z]))?\s*(%|pp|ms|s|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|kb|mb|gb|tb|kib|mib|gib|tib|req\/s|req\/min|rps|qps|rpm|usd|inr|eur|gbp)?/gi;

  let m: RegExpExecArray | null;
  while ((m = fromToRegex.exec(trimmed)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    usedRanges.push([start, end]);
    const resNum = parseNumericToken(m[4].replace(/[\$₹€£]/g, ''), m[5]);
    const unit = (m[6] || m[3] || (m[4].match(/[\$₹€£]/)?.[0] ?? '') || 'count').trim();
    spans.push({
      sourceQuote: m[0],
      sourceStart: start,
      sourceEnd: end,
      value: resNum,
      unit,
      metricCategory: inferCategory(trimmed, unit),
      timeframe,
      polarity,
      attribution,
      baselineRaw: `${m[1].trim()}${m[2] || ''}${m[3] ? ' ' + m[3] : ''}`.trim(),
      resultRaw: `${m[4].trim()}${m[5] || ''}${m[6] ? ' ' + m[6] : ''}`.trim(),
      percentile,
      impactCredit: 1,
    });
  }

  // 2. Percentages & Percentage Points ("40%", "33.3%", "5 percentage points", "5 pp")
  const pctRegex = /~?(\d+(?:\.\d+)?)\s*(%|pp\b|percentage\s+points?\b|percent\b)/gi;
  while ((m = pctRegex.exec(trimmed)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (overlaps(start, end)) {
      // If a baseline->result already exists AND there's an explicit derived % outside that span, we still keep only 1 metric record per claim when baseline->result covers it, UNLESS it's a derived % mismatch check handled on the baseline->result record!
      continue;
    }
    if (spans.length > 0 && spans[0].baselineRaw !== null) {
      // Already captured baseline->result on this sentence; calculation check evaluates the stated % against baseline->result
      usedRanges.push([start, end]);
      continue;
    }
    usedRanges.push([start, end]);
    const rawUnit = m[2].toLowerCase();
    const unit = rawUnit.startsWith('pp') || rawUnit.startsWith('percentage point') ? 'pp' : '%';
    spans.push({
      sourceQuote: m[0],
      sourceStart: start,
      sourceEnd: end,
      value: parseFloat(m[1]),
      unit,
      metricCategory: inferCategory(trimmed, unit),
      timeframe,
      polarity,
      attribution,
      baselineRaw: null,
      resultRaw: null,
      percentile,
      impactCredit: 1,
    });
  }

  // 3. Currency amounts ("$100", "USD 5000", "INR 50000", "₹50k")
  const currRegex = /(?:([\$₹€£])\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k|m|b)?|\b(USD|INR|EUR|GBP)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k|m|b)?)/gi;
  while ((m = currRegex.exec(trimmed)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (overlaps(start, end)) continue;
    usedRanges.push([start, end]);
    const unit = (m[1] || m[4] || 'USD').toUpperCase();
    const val = parseNumericToken(m[2] || m[5], m[3] || m[6]);
    spans.push({
      sourceQuote: m[0],
      sourceStart: start,
      sourceEnd: end,
      value: val,
      unit,
      metricCategory: 'EFFICIENCY',
      timeframe,
      polarity,
      attribution,
      baselineRaw: null,
      resultRaw: null,
      percentile,
      impactCredit: 1,
    });
  }

  // 4. Direct measurements with units / throughput / data sizes / counts
  const directRegex =
    /\b(\d+(?:,\d{3})*(?:\.\d+)?)\s*((?:k|m|b|million|thousand|billion)(?![a-z]))?\s*(ms|milliseconds?|s|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|days?|kib|mib|gib|tib|kb|mb|gb|tb|req\/s|req\/min|req\/hr|requests?\s+per\s+(?:sec|second|min|minute|hour)|rps|qps|tps|rpm|hz|khz|mhz|ghz|x|times|records|users|requests|rows|items|transactions|events)\b/gi;
  while ((m = directRegex.exec(trimmed)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (overlaps(start, end)) continue;
    const localWindow = trimmed.slice(Math.max(0, start - 8), Math.min(trimmed.length, end + 4));
    if (NON_METRIC_CONTEXT_REGEX.test(localWindow)) continue;
    usedRanges.push([start, end]);
    const val = parseNumericToken(m[1], m[2]);
    const unit = m[3].trim();
    spans.push({
      sourceQuote: m[0],
      sourceStart: start,
      sourceEnd: end,
      value: val,
      unit,
      metricCategory: inferCategory(trimmed, unit),
      timeframe,
      polarity,
      attribution,
      baselineRaw: null,
      resultRaw: null,
      percentile,
      impactCredit: 1,
    });
  }

  return spans;
}
