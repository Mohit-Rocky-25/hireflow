// ============================================================
// HireFlow — PII redaction for AI extraction
// Contact details are replaced with placeholders before any text
// leaves the browser, and restored only for on-screen display.
// Pure TypeScript: used by the browser client and the server
// handler (defence in depth), with no Vite or DOM dependencies.
// ============================================================

export type PiiKind = 'NAME' | 'EMAIL' | 'PHONE' | 'URL';

export interface PiiReplacement {
  token: string;
  kind: PiiKind;
  original: string;
}

export interface RedactionResult {
  text: string;
  replacements: PiiReplacement[];
}

/** Matches any placeholder this module can emit, e.g. [NAME], [EMAIL_1], [PHONE_2], [URL_3]. */
export const PII_PLACEHOLDER_PATTERN = /\[(?:NAME|EMAIL_\d+|PHONE_\d+|URL_\d+)\]/g;

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_PATTERN =
  /\b(?:https?:\/\/[^\s|,;)]+|www\.[^\s|,;)]+|(?:[a-z0-9-]+\.)*(?:linkedin\.com|github\.com|gitlab\.com|bitbucket\.org|behance\.net|dribbble\.com|medium\.com|leetcode\.com|kaggle\.com)\/[^\s|,;)]*)/gi;
// 10-15 digits with optional +country code and spaces, dots, dashes or brackets between groups.
const PHONE_PATTERN = /(?<![\w/])(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}(?![\w/])/g;

function digitCount(value: string): number {
  return (value.match(/\d/g) || []).length;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces email addresses, profile and web links, phone numbers and the given names with placeholders.
 * Year ranges ("2020 - 2024") and metrics are left alone: a phone needs 10-15 digits.
 */
export function redactPii(input: string, options?: { names?: Array<string | null | undefined> }): RedactionResult {
  const replacements: PiiReplacement[] = [];
  const counters: Record<Exclude<PiiKind, 'NAME'>, number> = { EMAIL: 0, PHONE: 0, URL: 0 };
  const byOriginal = new Map<string, string>();
  let text = input ?? '';

  const placeholderFor = (kind: Exclude<PiiKind, 'NAME'>, original: string): string => {
    const key = `${kind}:${original}`;
    const existing = byOriginal.get(key);
    if (existing) return existing;
    counters[kind] += 1;
    const token = `[${kind}_${counters[kind]}]`;
    byOriginal.set(key, token);
    replacements.push({ token, kind, original });
    return token;
  };

  text = text.replace(EMAIL_PATTERN, (match) => placeholderFor('EMAIL', match));
  text = text.replace(URL_PATTERN, (match) => placeholderFor('URL', match));
  text = text.replace(PHONE_PATTERN, (match) => {
    const digits = digitCount(match);
    if (digits < 10 || digits > 15) return match;
    // Keep leading/trailing whitespace outside the placeholder so line layout is unchanged.
    const core = match.trim();
    const lead = match.slice(0, match.indexOf(core));
    const trail = match.slice(lead.length + core.length);
    return `${lead}${placeholderFor('PHONE', core)}${trail}`;
  });

  const names = (options?.names || [])
    .map((n) => (n || '').trim())
    .filter((n) => n.length >= 3 && /[A-Za-z]/.test(n));
  for (const name of names) {
    const pattern = new RegExp(`\\b${escapeRegExp(name).replace(/\s+/g, '\\s+')}\\b`, 'gi');
    let matched = false;
    text = text.replace(pattern, (match) => {
      if (!matched) replacements.push({ token: '[NAME]', kind: 'NAME', original: match });
      matched = true;
      return '[NAME]';
    });
  }

  return { text, replacements };
}

/** Puts the original values back into text returned by the AI, for display only. */
export function restorePii(text: string, replacements: PiiReplacement[]): string {
  if (!text) return text;
  const lookup = new Map(replacements.map((r) => [r.token, r.original]));
  return text.replace(PII_PLACEHOLDER_PATTERN, (token) => lookup.get(token) ?? token);
}

/** True when any placeholder survived; used to guard reports and UI against leaked tokens. */
export function containsPiiPlaceholder(text: string): boolean {
  PII_PLACEHOLDER_PATTERN.lastIndex = 0;
  const found = PII_PLACEHOLDER_PATTERN.test(text || '');
  PII_PLACEHOLDER_PATTERN.lastIndex = 0;
  return found;
}
