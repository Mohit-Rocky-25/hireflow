// ============================================================
// ATS Resume Roaster V6 — skills the post asks for that HireFlow cannot score.
// The skill list is finite, so a post can name tools it does not know (SOQL, Visualforce, BAPI).
// Those are never scored, but they must not silently vanish either: a Fit score built only from the
// skills HireFlow knows would read higher than the post deserves. This finds them conservatively
// (only words shaped like tool names: acronyms, internal capitals, digits, ".js", "C++", "C#") on
// Required and Preferred lines, so the report can name them, widen its range and, when they are
// most of what the post asks for, withhold the score.
// ============================================================

import { resolveSkillCandidates, SKILL_BY_ID } from '../knowledge/taxonomy';
import type { TaggedLine } from '../engine/jdTagger';
import { classifyJdHeader } from '../engine/jdSpecification';
import type { RequirementRow } from './types';

export interface UnrecognizedTerm {
  /** As written in the post. */
  term: string;
  tag: 'required' | 'preferred';
  /** The post's line, verbatim. */
  jdQuote: string;
  /** The term appears word for word in the resume (so it is probably shown, just not scored). */
  inResume: boolean;
}

const MAX_TERMS = 12;

/** Acronyms and capitalised words in job posts that are not skills. */
export const NOT_SKILLS: ReadonlySet<string> = new Set(
  [
    'us', 'usa', 'uk', 'eu', 'uae', 'apac', 'emea', 'india', 'it', 'hr', 'ceo', 'cto', 'cfo', 'coo', 'cio', 'vp', 'svp', 'avp',
    'mba', 'be', 'bs', 'ba', 'ms', 'ma', 'me', 'phd', 'pg', 'ug', 'cgpa', 'gpa', 'sgpa', 'cpi', 'or', 'and', 'not', 'to', 'in',
    'on', 'of', 'at', 'an', 'as', 'jd', 'eod', 'ctc', 'lpa', 'inr', 'usd', 'wfh', 'wfo', 'ist', 'pst', 'est', 'gmt', 'utc',
    'na', 'tbd', 'etc', 'faq', 'poc', 'sme', 'smb', 'smbs', 'mnc', 'mncs', 'b2b', 'b2c', 'd2c', 'kpi', 'kpis', 'okr', 'okrs',
    'sla', 'slas', 'sop', 'sops', 'roi', 'yoe', 'fte', 'pto', 'nda', 'eeo', 'eoe', 'ada', 'dei', 'lgbtq', 'ii', 'iii', 'iv',
    'vi', 'sr', 'jr', 'mr', 'mrs', 'dr', 'id', 'ok', 'am', 'pm', 'asap', 'tech', 'btech', 'mtech', 'mca', 'bca', 'bsc',
    'msc', 'bcom', 'mcom', 'cs', 'cse', 'ece', 'eee', 'ee', 'iit', 'nit', 'iiit', 'iits', 'nits', 'ssc', 'hsc', 'cbse', 'icse',
    'ats', 'ai', 'ui', 'ux', 'qa', 'sde', 'swe', 'sdet', 'fe', 'be', 'llc', 'inc', 'ltd', 'pvt', 'plc', 'co', 'hq', 'ny',
    'nyc', 'sf', 'la', 'ca', 'tx', 'wa', 'pdf', 'doc', 'url', 'www', 'com', 'saas', 'paas', 'iaas', 'fintech', 'edtech',
    'healthtech', 'linkedin', 'youtube', 'whatsapp', 'iphone', 'ipad', 'ecommerce', 'mcdonalds', 'mckinsey', 'covid',
    'esop', 'esops', 'gst', 'tds', 'pf', 'pan', 'gdpr' /* GDPR is a regulation; handled as compliance elsewhere */,
  ]
);

/** Number-bearing tokens that are not tool names (years, counts, shifts, levels, quarters). */
const NUMERIC_NOISE = /^(?:\d+|\d+(?:x\d+)?|\d+[kKmM]|\d+(?:st|nd|rd|th)|\d+(?:yrs?|years?|lpa|hrs?|days?|months?|weeks?|am|pm)|[qQhHlLpP]\d|[pP]\d+|19\d\d|20\d\d|24x7|b2b|b2c|d2c|covid-?19)$/i;

const TOKEN = /(?<![A-Za-z0-9])(?:[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+|[A-Za-z][A-Za-z0-9]*(?:\+\+|#)|[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]|[A-Za-z])(?![A-Za-z0-9])/g;

export function looksLikeToolName(token: string): boolean {
  if (token.length < 2 || token.length > 24) return false;
  if (NUMERIC_NOISE.test(token)) return false;
  if (/\.[A-Za-z]|\+\+$|#$/.test(token)) return true; // Node.js, ASP.NET, C++, C#
  if (/^[A-Z]{2,7}s?$/.test(token)) return true; // SOQL, HANA, BAPI, CPQ, LWC
  if (/[a-z][A-Z]/.test(token)) return true; // ServiceNow, SmartForms, iOS
  if (/[A-Za-z]/.test(token) && /\d/.test(token) && !/-/.test(token)) return true; // S4HANA, Log4j, ES6
  return false;
}

function isKnown(phrase: string): boolean {
  const p = phrase.trim().toLowerCase();
  if (!p) return true;
  if (resolveSkillCandidates(p).length > 0) return true;
  // Plural of a known skill written with a lower-case s ("APIs", "SDKs"). An all-caps word ending
  // in S ("OOPS") is a name of its own, not a plural.
  if (/s$/.test(phrase.trim()) && resolveSkillCandidates(p.slice(0, -1)).length > 0) return true;
  return false;
}

/** Every alias of the skills a line already maps to, lowercased, for "part of a known name" checks. */
function lineAliasText(line: TaggedLine, rows: RequirementRow[]): string {
  const ids = new Set(line.skillIds);
  for (const r of rows) if (r.jdQuote === line.text) r.skillIds.forEach((id) => ids.add(id));
  const parts: string[] = [];
  for (const id of ids) {
    const s = SKILL_BY_ID.get(id);
    if (s) parts.push(s.canonical, ...(s.aliases || []));
    else parts.push(id.replace(/^custom_/, '').replace(/_/g, ' '));
  }
  return ` ${parts.join(' | ').toLowerCase()} `;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function appearsInText(term: string, text: string): boolean {
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegex(term)}(?![A-Za-z0-9])`, 'i').test(text);
}

/** Names the post uses for the company: "At NVIDIA, we", "IDEMIA is", "join Quizlet". */
function employerNamesIn(lines: TaggedLine[]): Set<string> {
  const out = new Set<string>();
  for (const l of lines) {
    for (const m of l.text.matchAll(/\b(?:At|at|join|Join|About|with)\s+([A-Z][A-Za-z0-9&]+)\b(?=\s*(?:,|we\b|you\b|is\b|as\b|and\b|$))|\b([A-Z][A-Za-z0-9&]+)\s+(?:is\s+(?:a|an|the|one|looking|seeking|leading|widely|committed)|offers|pride)\b/g)) out.add((m[1] ?? m[2]).toLowerCase());
  }
  return out;
}

/**
 * Tool-shaped words on Required and Preferred lines that no taxonomy skill (and no confirmed custom
 * requirement) covers. Conservative by design: plain English words are never reported.
 */
export function findUnrecognizedTerms(lines: TaggedLine[], rows: RequirementRow[], resumeText: string): UnrecognizedTerm[] {
  const out = new Map<string, UnrecognizedTerm>();
  const employerNames = employerNamesIn(lines);
  const rowLabels = ` ${rows.map((r) => r.label).join(' | ').toLowerCase()} `;
  for (const line of lines) {
    if (line.tag !== 'required' && line.tag !== 'preferred') continue;
    const aliases = lineAliasText(line, rows);
    const words = [...line.text.matchAll(TOKEN)].map((m) => m[0]);
    for (let i = 0; i < words.length; i++) {
      const token = words[i];
      const lower = token.toLowerCase();
      if (!looksLikeToolName(token) || NOT_SKILLS.has(lower)) continue;
      // Web addresses, initials ("J.P", "i.e") and the employer's own name are not skills.
      if (/\.(?:com|org|jobs|co\.in)(?:$|[A-Z.])/.test(token) || /^[A-Za-z]\.[A-Za-z]$/.test(token) || employerNames.has(lower)) continue;
      // Part of a name HireFlow already reads on this line ("REST" in "REST APIs", "HANA" in "SAP HANA").
      if (aliases.includes(lower) || rowLabels.includes(lower)) continue;
      const prev = words[i - 1] || '';
      const next = words[i + 1] || '';
      if (isKnown(token) || isKnown(`${prev} ${token}`) || isKnown(`${token} ${next}`)) continue;
      const existing = out.get(lower);
      if (existing) {
        if (existing.tag === 'preferred' && line.tag === 'required') existing.tag = 'required';
        continue;
      }
      out.set(lower, { term: token, tag: line.tag, jdQuote: line.text, inResume: appearsInText(token, resumeText) });
      if (out.size >= MAX_TERMS) return [...out.values()];
    }
  }
  return [...out.values()];
}

export const SOFT_REQUIREMENT =
  /\b(?:communicat\w*|team\w*|collaborat\w*|interpersonal|problem[\s-]*solv\w*|analytical|attitude|self[\s-]*(?:motivated|starter)|willing\w*|passion\w*|curio\w*|organi[sz]\w*|detail|time\s+management|leadership|english|hindi|fluen\w*|learn\w*|deadlines?|pressure|ownership|mindset|laptop|immediate|flexib\w*|adaptab\w*|creativ\w*)\b/i;
const MAX_NAMED_SKILL_WORDS = 5;
const MAX_SHORT_LINE_WORDS = 9;

/** How many of the short Required lines under a heading the rules could not read at all. */
export function unreadShare(lines: TaggedLine[], rows: RequirementRow[]): { unread: string[]; total: number } {
  const read = new Set(rows.map((r) => r.jdQuote));
  const short = lines
    .filter((l) => l.tag === 'required' && l.fromHeading && !classifyJdHeader(l.text))
    .map((l) => ({ l, text: l.text.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6]+/, '').replace(/[.;,]+$/, '').trim() }))
    .filter(({ text }) => text.length > 2 && text.split(/\s+/).length <= MAX_SHORT_LINE_WORDS && !SOFT_REQUIREMENT.test(text));
  return { unread: short.filter(({ l }) => l.skillIds.length === 0 && !read.has(l.text)).map(({ text }) => text), total: short.length };
}

/**
 * Required lines that name one thing HireFlow does not know ("Recruitment", "Payroll processing").
 * Long sentences, headings, soft skills and lines it did read are left out.
 */
export function unreadRequiredItems(lines: TaggedLine[], rows: RequirementRow[]): string[] {
  const read = new Set(rows.map((r) => r.jdQuote));
  return lines
    .filter((l) => l.tag === 'required' && l.skillIds.length === 0 && !read.has(l.text) && !classifyJdHeader(l.text))
    .map((l) => l.text.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6]+/, '').replace(/[.;,]+$/, '').trim())
    .filter((t) => t.length > 2 && t.split(/\s+/).length <= MAX_NAMED_SKILL_WORDS && !SOFT_REQUIREMENT.test(t));
}
