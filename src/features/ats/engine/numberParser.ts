// ============================================================
// HIREFLOW ATS — Shared Deterministic Written-Number Parser
// Used by metricExtractor, evidenceExtractor, and projectParser
// Zero external dependencies; never guesses ambiguous expressions.
// ============================================================

const UNITS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

export const SCALE_MULTIPLIERS: Record<string, number> = {
  k: 1_000,
  thousand: 1_000,
  m: 1_000_000,
  million: 1_000_000,
  b: 1_000_000_000,
  billion: 1_000_000_000,
  l: 100_000,
  lakh: 100_000,
  lakhs: 100_000,
  cr: 10_000_000,
  crore: 10_000_000,
  crores: 10_000_000,
};

/**
 * Regex fragment matching written cardinal expressions such as:
 * "twenty-five", "ninety-nine", "one hundred", "one hundred and twenty-five",
 * "twenty", "one", etc.
 */
export const WRITTEN_CARDINAL_PATTERN =
  '(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[-\\s]+(?:one|two|three|four|five|six|seven|eight|nine))?)(?:\\s+hundred(?:\\s+(?:and\\s+)?(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[-\\s]+(?:one|two|three|four|five|six|seven|eight|nine))?|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|one|two|three|four|five|six|seven|eight|nine))?)?';

/**
 * Parses a numeric or written-number expression (plus optional scale multiplier word).
 * Returns undefined for ambiguous or non-numeric prose (e.g. "several", "many", "a few").
 */
export function parseNumericExpression(
  rawNum: string,
  rawMultiplier?: string
): number | undefined {
  if (!rawNum || !rawNum.trim()) return undefined;

  const cleaned = rawNum
    .replace(/,/g, '')
    .replace(/[+₹$€£]/g, '')
    .replace(/\b(?:inr|usd|eur|gbp|rs\b\.?)\b\.?/gi, '')
    .trim();

  let base: number | undefined;

  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    if (Number.isFinite(n)) base = n;
  } else {
    base = parseWrittenCardinal(cleaned);
  }

  if (base === undefined || !Number.isFinite(base)) return undefined;

  if (rawMultiplier) {
    const mult = SCALE_MULTIPLIERS[rawMultiplier.trim().toLowerCase()];
    if (mult) return base * mult;
  }

  return base;
}

/**
 * Parses a written English cardinal phrase up to 999,999,999,999.
 * Rejects ambiguous words ("several", "many", "some", "few", "couple").
 */
export function parseWrittenCardinal(raw: string): number | undefined {
  const normalized = raw
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return undefined;

  const tokens = normalized.split(' ').filter((t) => t !== 'and');
  if (tokens.length === 0) return undefined;

  let total = 0;
  let current = 0;
  let sawValidToken = false;

  for (const tok of tokens) {
    if (UNITS[tok] !== undefined) {
      current += UNITS[tok];
      sawValidToken = true;
    } else if (TENS[tok] !== undefined) {
      current += TENS[tok];
      sawValidToken = true;
    } else if (tok === 'hundred') {
      if (current === 0) return undefined; // Bare "hundred" without determiner is ambiguous
      current *= 100;
      sawValidToken = true;
    } else if (SCALE_MULTIPLIERS[tok] !== undefined && tok.length > 2) {
      if (current === 0) return undefined; // Bare "million" without leading number is ambiguous
      total += current * SCALE_MULTIPLIERS[tok];
      current = 0;
      sawValidToken = true;
    } else {
      return undefined;
    }
  }

  if (!sawValidToken) return undefined;
  return total + current;
}
