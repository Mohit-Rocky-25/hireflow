// ============================================================
// ATS Resume Roaster V6 — skills the post asks for that HireFlow cannot score.
// The skill list is finite, so a post can name tools it does not know (SOQL, Visualforce, BAPI).
// Those are never scored, but they must not silently vanish either: a Fit score built only from the
// skills HireFlow knows would read higher than the post deserves. This finds them conservatively
// (only words shaped like tool names: acronyms, internal capitals, digits, ".js", "C++", "C#") on
// Required and Preferred lines, so the report can name them, widen its range and, when they are
// most of what the post asks for, withhold the score.
// ============================================================

import type { AiExtraction } from '../../../lib/ai/extractionContract';
import { resolveSkillCandidates, SKILL_BY_ID } from '../knowledge/taxonomy';
import { ORDINARY_WORDS } from '../../../config/ordinaryWords';
import { isNoToolName, isPostClutter } from '../../../config/postClutter';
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
    'facts', 'dimensions', 'cl', 'cls', 'pr', 'prs', 'cpu', 'gpu', 'ram', 'devops', 'devsecops', 'mssp', 'msp', 'noc', 'pc', 'pcs', 'os', 'ui', 'ux',
    'us', 'usa', 'uk', 'eu', 'uae', 'apac', 'emea', 'india', 'it', 'hr', 'ceo', 'cto', 'cfo', 'coo', 'cio', 'vp', 'svp', 'avp',
    'mba', 'be', 'bs', 'ba', 'ms', 'ma', 'me', 'phd', 'pg', 'ug', 'cgpa', 'gpa', 'sgpa', 'cpi', 'or', 'and', 'not', 'to', 'in',
    'on', 'of', 'at', 'an', 'as', 'jd', 'eod', 'ctc', 'lpa', 'inr', 'usd', 'wfh', 'wfo', 'ist', 'pst', 'est', 'gmt', 'utc',
    'na', 'tbd', 'etc', 'faq', 'poc', 'sme', 'smb', 'smbs', 'mnc', 'mncs', 'b2b', 'b2c', 'd2c', 'kpi', 'kpis', 'okr', 'okrs',
    'sla', 'slas', 'sop', 'sops', 'roi', 'yoe', 'fte', 'pto', 'nda', 'eeo', 'eoe', 'ada', 'dei', 'lgbtq', 'ii', 'iii', 'iv',
    'vi', 'sr', 'jr', 'mr', 'mrs', 'dr', 'id', 'ok', 'am', 'pm', 'asap', 'tech', 'btech', 'mtech', 'mca', 'bca', 'bsc',
    'msc', 'bcom', 'mcom', 'cs', 'cse', 'ece', 'eee', 'ee', 'iit', 'nit', 'iiit', 'iits', 'nits', 'ssc', 'hsc', 'cbse', 'icse',
    'ats', 'ai', 'ui', 'ux', 'qa', 'sde', 'swe', 'sdet', 'fe', 'be', 'llc', 'inc', 'ltd', 'pvt', 'plc', 'p2p', 'o2c', 'co', 'hq', 'ny',
    'nyc', 'sf', 'la', 'ca', 'tx', 'wa', 'pdf', 'doc', 'url', 'www', 'com', 'saas', 'paas', 'iaas', 'fintech', 'edtech', 'fmcg', 'bfsi', 'nbfc', 'agritech', 'martech', 'proptech', 'q-commerce',
    'healthtech', 'linkedin', 'youtube', 'whatsapp', 'iphone', 'ipad', 'ecommerce', 'mcdonalds', 'mckinsey', 'covid',
    'esop', 'esops', 'gst', 'tds', 'pf', 'pan', 'gdpr' /* GDPR is a regulation; handled as compliance elsewhere */,
  ]
);

/** Number-bearing tokens that are not tool names (years, counts, shifts, levels, quarters, switch models). */
const NUMERIC_NOISE = /^(?:\d+|\d+(?:x\d+)?|\d+[kKmM]|\d+(?:st|nd|rd|th)|\d+(?:yrs?|years?|lpa|hrs?|days?|months?|weeks?|am|pm)|[qQhHlLpP]\d|[pP]\d+|19\d\d|20\d\d|24x7|\d{3,4}(?:gmt|ist|utc|est|hrs?)|\d{2,4}x{1,2}|b2b|b2c|d2c|covid-?19)$/i;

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

const isShouted = (w: string | undefined): boolean => Boolean(w) && /^[A-Z]{2,}$/.test(w!) && ORDINARY_WORDS.has(w!.toLowerCase());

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
export function employerNamesIn(lines: TaggedLine[], afterWith = true): Set<string> {
  const out = new Set<string>();
  for (const l of lines) {
    // "Experience with Quillon" names a tool as often as "a career with Quillon" names a company: the caller decides.
    const text = afterWith ? l.text : l.text.replace(/\bwith\b/g, '-');
    for (const m of text.matchAll(/\b(?:At|at|join|Join|About|with)\s+([A-Z][A-Za-z0-9&]+)\b(?=\s*(?:,|we\b|you\b|is\b|as\b|and\b|$))|\b([A-Z][A-Za-z0-9&]+)\s+(?:is\s+(?:a|an|the|one|looking|seeking|leading|widely|committed)|offers|runs|operates|builds|provides|serves|has\s+(?:over|more|been|a|\d)|was\s+founded|pride)\b/g)) out.add((m[1] ?? m[2]).toLowerCase());
  }
  return out;
}

/**
 * Tool-shaped words on Required and Preferred lines that no taxonomy skill (and no confirmed custom
 * requirement) covers. Conservative by design: plain English words are never reported.
 */
export function findUnrecognizedTerms(lines: TaggedLine[], rows: RequirementRow[], resumeText: string, readOn: (line: TaggedLine) => ReadonlyArray<{ start: number; end: number }> = () => []): UnrecognizedTerm[] {
  const out = new Map<string, UnrecognizedTerm>();
  const employerNames = employerNamesIn(lines);
  const rowLabels = ` ${rows.map((r) => r.label).join(' | ').toLowerCase()} `;
  for (const line of lines) {
    if (line.tag !== 'required' && line.tag !== 'preferred') continue;
    const aliases = lineAliasText(line, rows);
    // "GL" of an Oracle post is read as Oracle General Ledger, whose name does not hold it.
    const read = readOn(line);
    const text = read.reduce((t, s) => t.slice(0, s.start) + ' '.repeat(s.end - s.start) + t.slice(s.end), line.text);
    const words = [...text.matchAll(TOKEN)].map((m) => m[0]);
    for (let i = 0; i < words.length; i++) {
      const token = words[i];
      const lower = token.toLowerCase();
      if (!looksLikeToolName(token) || NOT_SKILLS.has(lower) || isNoToolName(token)) continue;
      // "PLEASE REFER YOUR FRIENDS": plain words in capitals, one after another.
      if (isShouted(token) && (isShouted(words[i - 1]) || isShouted(words[i + 1]))) continue;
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

const bareLine = (t: string): string => t.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6]+/, '').replace(/[.;,]+$/, '').trim();

/** How many of the short Required lines under a heading the rules could not read at all. */
export function unreadShare(lines: TaggedLine[], rows: RequirementRow[]): { unread: string[]; total: number } {
  const read = new Set(rows.map((r) => bareLine(r.jdQuote)));
  const short = lines
    .filter((l) => l.tag === 'required' && l.fromHeading && !classifyJdHeader(l.text))
    .map((l) => ({ l, text: bareLine(l.text) }))
    .filter(({ text }) => text.length > 2 && text.split(/\s+/).length <= MAX_SHORT_LINE_WORDS && !SOFT_REQUIREMENT.test(text) && !isPostClutter(text));
  return { unread: short.filter(({ l, text }) => l.skillIds.length === 0 && !read.has(text)).map(({ text }) => text), total: short.length };
}

/**
 * Required lines that name one thing HireFlow does not know ("Recruitment", "Payroll processing").
 * Long sentences, headings, soft skills and lines it did read are left out.
 */
export function unreadRequiredItems(lines: TaggedLine[], rows: RequirementRow[]): string[] {
  const read = new Set(rows.map((r) => bareLine(r.jdQuote)));
  return lines
    .filter((l) => l.tag === 'required' && l.skillIds.length === 0 && !read.has(bareLine(l.text)) && !classifyJdHeader(l.text))
    .map((l) => l.text.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6]+/, '').replace(/[.;,]+$/, '').trim())
    .filter((t) => t.length > 2 && t.split(/\s+/).length <= MAX_NAMED_SKILL_WORDS && !SOFT_REQUIREMENT.test(t) && !isPostClutter(t));
}

/** A Required or Preferred line of the post that HireFlow could not turn into a skill row. */
export interface UncheckedAsk {
  /** The post's line, with its bullet and end punctuation removed. */
  text: string;
  tag: 'required' | 'preferred';
  /** A trait an interview judges (communication, ownership): no resume line proves it. */
  soft: boolean;
  /** The resume line that shares the most specific words with the ask, or null. A hint, never scored. */
  resumeQuote: string | null;
}

const MAX_UNCHECKED = 15;
const MIN_ASK_WORDS = 2;
const MAX_ASK_WORDS = 40;
/** Words that say nothing about what is asked, so a shared one is no sign the resume shows it. */
const ASK_FILLER = new Set(
  'about ability able also basic being both build building candidate clear deep develop developing development familiar familiarity good great have having hands high highly ideally including knowledge level more must need nice plus preferred proven related relevant required skill skills solid strong team their them these this understand understanding using very well what will with within work working would year years your experience experienced excellent advantage advanced other such least minimum demonstrated domain field industry area areas'.split(' ')
);

/** How an ask opens when the post has no heading to say so: "Experience in", "Knowledge of", "3+ years". */
const ASK_SHAPE =
  /^(?:\d+\s*\+?\s*(?:-|to|–)?\s*\d*\s*(?:years?|yrs?)|(?:proven\s+|previous\s+|prior\s+|commercial\s+|practical\s+|hands[\s-]*on\s+)?(?:experience|expertise|background)|knowledge|understanding|familiar\w*|proficien\w*|ability|able\s+to|strong|good|solid|excellent|deep|working\s+knowledge|basic|degree|bachelor|master|must|should|you\s+(?:have|are|know|can)|have\s+|be\s+(?:familiar|able|comfortable|fluent)|fluent|english|certif\w*)\b/i;
/** Words that make a line a term of the job, a benefit or a note to applicants, not an ask. */
const NOT_ASK =
  /\b(?:remote(?:ly)?|wfh|work\s+from|office|salary|compensation|contract|full[\s-]*time|part[\s-]*time|insurance|vacation|holidays?|paid|sick\s+leave|send\s+(?:your|us|me)|apply|welcome\s+to|we\s+(?:are|offer|provide|will|have)|our\s+(?:team|company|client)|the\s+project\s+(?:is|operates)|millions\s+of|from\s+anywhere|in\s+an\s+atmosphere)\b/i;

function askWords(text: string): string[] {
  // Words of four letters or more; shorter tool names (SQL, AWS) count through the tool check.
  return (text.toLowerCase().match(/[a-z][a-z0-9+#.]{3,}/g) ?? []).filter((w) => !ASK_FILLER.has(w));
}

/** The resume line sharing the most specific words with the ask: two or more words, or one tool-shaped name. */
function closestResumeLine(ask: string, resumeLines: string[]): string | null {
  const want = new Set(askWords(ask));
  const tools = new Set([...ask.matchAll(TOKEN)].map((m) => m[0]).filter((t) => looksLikeToolName(t) && !NOT_SKILLS.has(t.toLowerCase())).map((t) => t.toLowerCase()));
  if (want.size === 0) return null;
  let best: { line: string; score: number } | null = null;
  for (const line of resumeLines) {
    const have = new Set(askWords(line));
    let shared = 0;
    let toolHit = false;
    for (const w of want) if (have.has(w)) { shared++; if (tools.has(w)) toolHit = true; }
    for (const t of tools) if (!want.has(t) && appearsInText(t, line)) toolHit = true;
    // Two shared words, one tool name, or the one specific word of a short ask ("chatbots").
    if (shared < Math.min(2, want.size) && !toolHit) continue;
    if (!best || shared > best.score) best = { line, score: shared };
  }
  return best?.line ?? null;
}

/**
 * Every Required or Preferred line the rules read no skill from: domain experience ("payments"),
 * tools HireFlow does not know, traits. They are not scored, but the person sees each ask and the
 * resume line that may answer it, instead of the ask quietly dropping out of the report.
 */
export function uncheckedAsks(lines: TaggedLine[], rows: RequirementRow[], resumeText: string): UncheckedAsk[] {
  const read = new Set(rows.map((r) => r.jdQuote));
  const resumeLines = resumeText.split(/\r?\n/).map((l) => l.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6]+/, '').trim()).filter((l) => l.length > 3);
  const out: UncheckedAsk[] = [];
  const seen = new Set<string>();
  for (const l of lines) {
    if (l.tag !== 'required' && l.tag !== 'preferred') continue;
    if (l.skillIds.length > 0 || read.has(l.text) || classifyJdHeader(l.text)) continue;
    const text = l.text.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6\u2014\u2013]+/, '').replace(/[.;,:]+$/, '').trim();
    const words = text.split(/\s+/).length;
    // A heading-like stub ("Requirements", "Nice to have") or a whole paragraph is not one ask.
    if (words < MIN_ASK_WORDS || words > MAX_ASK_WORDS || /:[\s*_]*$/.test(l.text.trim())) continue;
    // Under a requirements or nice-to-have heading every line is an ask; elsewhere only a line shaped like one.
    const underAskHeading = l.fromHeading && (l.section === 'requirements' || l.section === 'nice');
    if (NOT_ASK.test(text) || (!underAskHeading && !ASK_SHAPE.test(text))) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const soft = SOFT_REQUIREMENT.test(text) && askWords(text).length <= 4;
    out.push({ text, tag: l.tag, soft, resumeQuote: soft ? null : closestResumeLine(text, resumeLines) });
    if (out.length >= MAX_UNCHECKED) break;
  }
  return out;
}

const SAME_ASK_SHARE = 0.6;
/** Whether two texts ask for the same thing: most of the telling words of the shorter one stand in the other. */
export function sameAsk(a: string, b: string): boolean {
  const [x, y] = [new Set(askWords(a)), new Set(askWords(b))];
  const [small, big] = x.size <= y.size ? [x, y] : [y, x];
  if (small.size === 0) return false;
  let shared = 0;
  for (const w of small) if (big.has(w)) shared++;
  return shared / small.size >= SAME_ASK_SHARE && (small.size > 1 || big.size <= 2);
}

/**
 * The AI reading often finds the line that answers such an ask, and its quotes are already checked against the resume.
 * Without this, one part of the report said "Not found" and another quoted the line (reports of 27 Dec 2026).
 */
export function withAiQuotes(asks: UncheckedAsk[], reading: AiExtraction | null | undefined): UncheckedAsk[] {
  if (!reading) return asks;
  const quoteOf = new Map(reading.jdRequirements.map((r) => [r.requirement.toLowerCase(), r.jdQuote]));
  return asks.map((a) => {
    if (a.resumeQuote) return a;
    const m = reading.matches.find((x) => x.status !== 'missing' && x.resumeQuote && (sameAsk(a.text, x.requirement) || sameAsk(a.text, quoteOf.get(x.requirement.toLowerCase()) ?? '')));
    return m ? { ...a, resumeQuote: m.resumeQuote } : a;
  });
}
