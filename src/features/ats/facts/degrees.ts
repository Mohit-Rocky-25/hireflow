// ============================================================
// Degrees, read the same way on both sides: which kind, and at which level.
// ============================================================

import type { DegreeAsk, DegreeFact, DegreeLevel } from './types';

interface Family { family: string; level: DegreeLevel; re: RegExp; capitals?: RegExp }

/** Named kinds. "be" and "me" are words before they are degrees, so those two need their dots or capitals. */
const FAMILIES: readonly Family[] = [
  { family: 'PhD', level: 'phd', re: /\bph\.?\s?d\b|\bdoctorate\s+(?:in|of|degree)\b/i },
  { family: 'M.Tech/M.E.', level: 'master', re: /\bm\.?\s?tech\b|(?<![\w.@/])m\.\s?e\b\.?|\bmaster\s+(?:of|in)\s+(?:engineering|technology)\b/i, capitals: /(?<![\w.@/])M\.?E\.?(?=\s*(?:[(,/]|in\b|$))/ },
  { family: 'MCA', level: 'master', re: /\bm\.?\s?c\.?\s?a\b\.?|\bmasters?\s+(?:of|in)\s+computer\s+applications?\b/i },
  { family: 'M.Sc', level: 'master', re: /\bm\.?\s?sc\b|\bmasters?\s+(?:of|in)\s+science\b|\bM\.?S\.?(?=\s+in\b)/i },
  { family: 'MBA', level: 'master', re: /\bm\.?\s?b\.?\s?a\b\.?|\bpgdm\b|\bmasters?\s+(?:of|in)\s+business\s+administration\b/i },
  { family: 'M.Com', level: 'master', re: /\bm\.?\s?com\b(?!\s*[/@])/i },
  { family: 'B.Tech/B.E.', level: 'bachelor', re: /\bb\.?\s?tech\b|(?<![\w.@/])b\.\s?e\b\.?|\bbachelors?\s+(?:of|in)\s+(?:engineering|technology)\b|\bengineering\s+(?:degree|graduates?)\b/i, capitals: /(?<![\w.@/])B\.?E\.?(?=\s*(?:[-(,/:]|in\b|(?:[Cc]omputer|COMPUTER|IT|ECE|EEE|CSE|[Mm]echanical|[Cc]ivil|[Ee]lectrical|[Ee]lectronics|[Ii]nformation|[Tt]echnology)|$))/ },
  { family: 'BCA', level: 'bachelor', re: /\bb\.?\s?c\.?\s?a\b\.?|\bbachelors?\s+(?:of|in)\s+computer\s+applications?\b/i },
  { family: 'B.Sc', level: 'bachelor', re: /\bb\.?\s?sc\b|\bbachelors?\s+(?:of|in)\s+(?:computer\s+)?science\b|\bB\.?C\.?S\.?\b(?=\s+comput)/i },
  { family: 'B.Com', level: 'bachelor', re: /\bb\.?\s?com\b(?!\s*[/@])/i },
  { family: 'BBA', level: 'bachelor', re: /\bb\.?\s?b\.?\s?a\b\.?/i },
  { family: 'BA', level: 'bachelor', re: /\bB\.?A\.?(?=\s*(?:,|in\b|\(|$))|\bbachelors?\s+of\s+arts\b/ },
  { family: 'Diploma', level: 'diploma', re: /\bdiploma\b|\bpolytechnic\b|\bI\.?T\.?I\.?\b/i },
];
/** A level with no kind: "Bachelor's degree", "Any Graduate", "post graduate". */
const LEVELS: ReadonlyArray<{ level: DegreeLevel; re: RegExp }> = [
  { level: 'master', re: /\bmaster[\u2019']?s\s*(?:degree|\/|or\b|in\b)|\bpost[\s-]?graduat(?:e|ion)\b/i },
  { level: 'bachelor', re: /\bbachelor[\u2019']?s?\b|\bany\s+(?:graduate|degree)\b|(?<!post[\s-]?)\b(?:under)?graduat(?:e|es|ion)\b(?!\s+(?:hire|programme?|trainee|scheme|to\b))|\b(?:university|college|four[\s-]year)\s+degree\b|\bdegree\s+in\b/i },
];

export const LEVEL_RANK: Record<DegreeLevel, number> = { diploma: 1, bachelor: 2, master: 3, phd: 4 };

/** Where the kind is named in the text, or -1. */
function placeOf(f: Family, text: string): number {
  const at = text.search(f.re);
  return at >= 0 || !f.capitals ? at : text.search(f.capitals);
}

export function familiesIn(text: string): Array<{ family: string; level: DegreeLevel }> {
  return FAMILIES.filter((f) => placeOf(f, text) >= 0).map(({ family, level }) => ({ family, level }));
}

// ---------------- the resume ----------------

/** Where a degree is said: a year, a place that gives one, or a mark. A line without any of them only uses the word. */
const SCHOOL = /\b(?:universit(?:y|ies)|college|institute|institution|school|academy|vidyapeeth|iit|nit|iiit|bits|board|cgpa|sgpa|percent(?:age)?|aggregate|first\s+class|distinction|passed|graduated|completed|qualified|pursuing|(?:19|20)\d{2})\b|\d\s*%/i;
const DEGREE_FIRST = 60;

/** The degrees of a resume. `education` marks lines that stand in its Education part. */
export function resumeDegrees(lines: ReadonlyArray<{ line: string; education: boolean }>): DegreeFact[] {
  const out: DegreeFact[] = [];
  const add = (level: DegreeLevel, family: string | null, quote: string, sure: DegreeFact['sure']) => {
    if (!out.some((d) => d.level === level && d.family === family)) out.push({ level, family, quote, sure, by: 'rules' });
  };
  lines.forEach(({ line, education }, i) => {
    const found = familiesIn(line);
    const near = SCHOOL.test(line) || SCHOOL.test(lines[i + 1]?.line ?? '') || SCHOOL.test(lines[i - 1]?.line ?? '');
    for (const f of found) {
      // "Trained 40 B.Tech students": the word is there and the degree is somebody else's.
      const at = placeOf(FAMILIES.find((x) => x.family === f.family)!, line);
      if (!education && !(near && at <= DEGREE_FIRST) && !/\b(?:qualification|degree|education)\b/i.test(line)) continue;
      if (/\bb\.?\s?tech\s+students?\b|\bstudents?\s+of\b/i.test(line) && !education) continue;
      add(f.level, f.family, line, education || SCHOOL.test(line) ? 'clear' : 'likely');
    }
    if (found.length === 0 && (education || (near && line.length < 140))) {
      const l = LEVELS.find((x) => x.re.test(line));
      if (l) add(l.level, null, line, education ? 'clear' : 'likely');
    }
  });
  return out.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
}

// ---------------- the post ----------------

const DEGREE_CUE = /\b(?:degree|graduat\w*|qualifications?|education|diploma|bachelor\w*|master[\u2019']?s|UG|PG)\b/i;
const NOT_ASKED = /\bnot\s+required\b/i;
const WISH = /\b(?:preferred|preferabl[ey]|nice\s+to\s+have|a\s+plus|desirable|added\s+advantage|good\s+to\s+have|ideally)\b/i;
const NO_CONDITION = /\b(?:high\s+degree|degrees?\s+of\s+(?!engineering|technology|science|computer)|graduate\s+(?:to|into)|or\s+equivalent\s+(?:practical\s+)?experience)\b/i;
const MAX_ASK = 400;
/** "UG: B.Tech/B.E. - Computers PG: MCA - Computers Doctorate: ...": how Indian job boards print it. */
const BOARD_DEGREE = /\b(UG|PG)\s*:\s*([\s\S]*?)(?=\s*(?:\bUG\s*:|\bPG\s*:|\bDoctorate\s*:|\bPlease\s+refer\b|\bCompany\s+Profile\b|\n(?!\s*[-\u2022]\s*(?:any|computers?|electronics|electrical|information|specialization)\b)|$))/gi;

export function degreeAsked(post: string, work: string): DegreeAsk | null {
  const board = [...post.matchAll(BOARD_DEGREE)].filter((m) => m[2].trim() !== '');
  if (board.length > 0) {
    const open = board.filter((m) => !NOT_ASKED.test(m[2]));
    const quote = board.map((m) => m[0].replace(/\s+/g, ' ').trim()).join(' ').slice(0, MAX_ASK);
    const ug = open.find((m) => m[1].toUpperCase() === 'UG');
    if (!ug || /\bany\s+graduate\b/i.test(ug[2]) || (familiesIn(ug[2]).length === 0 && /\bany\s+specialization\b/i.test(ug[2]))) {
      // "UG: Any Graduate" (or "Graduation Not Required") takes every degree, whatever the PG field says.
      return ug ? { any: 'bachelor', families: [], preferred: false, quote, sure: 'clear', by: 'rules' } : null;
    }
    const families = open.flatMap((m) => familiesIn(m[2]));
    if (families.length > 0) return { any: null, families, preferred: false, quote, sure: 'clear', by: 'rules' };
  }
  const lines = work.split('\n').map((l) => l.trim()).filter(Boolean);
  const sentences = lines.flatMap((l) => (l.length > MAX_ASK ? l.split(/(?<=[a-z0-9)][.;])\s+/) : [l])).filter((l) => l.length <= MAX_ASK && !NO_CONDITION.test(l));
  const naming = sentences.find((l) => familiesIn(l).length > 0 && (DEGREE_CUE.test(l) || l.length < 160));
  const line = naming ?? sentences.slice(1).find((l) => LEVELS.some((x) => x.re.test(l)));
  if (!line) return null;
  const families = familiesIn(line);
  const level = LEVELS.filter((x) => x.re.test(line)).sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level])[0]?.level ?? null;
  // "Bachelor's degree (B.Tech / BCA) or any other": the level said beside the names keeps the ask open.
  const open = level !== null && (families.length === 0 || /\b(?:any|equivalent|related|similar|other|etc)\b/i.test(line));
  return { any: open ? level : null, families, preferred: WISH.test(line), quote: line, sure: 'clear', by: 'rules' };
}

export type DegreeVerdict = { status: 'pass' | 'check' | 'fail'; degree: DegreeFact | null; note: string };

/** Compares kinds, not only levels: a BCA is a bachelor's degree and is not the B.Tech a post names. */
export function compareDegree(ask: DegreeAsk, have: readonly DegreeFact[]): DegreeVerdict {
  const top = have[0] ?? null;
  if (!top) return { status: 'check', degree: null, note: 'Your degree was not found; state it in Education.' };
  if (ask.any && LEVEL_RANK[top.level] >= LEVEL_RANK[ask.any]) return { status: 'pass', degree: top, note: '' };
  const same = have.find((d) => d.family !== null && ask.families.some((f) => f.family === d.family));
  if (same) return { status: 'pass', degree: same, note: '' };
  const names = [...new Set(ask.families.map((f) => f.family))].join(' or ');
  const lowest = Math.min(...ask.families.map((f) => LEVEL_RANK[f.level]), ask.any ? LEVEL_RANK[ask.any] : 9);
  if (LEVEL_RANK[top.level] < lowest) return { status: ask.preferred ? 'check' : 'fail', degree: top, note: names ? `The post names ${names}.` : '' };
  return { status: 'check', degree: top, note: top.family && names ? `The post names ${names}; yours is ${top.family}. Some employers accept it, so ask before you rely on it.` : names ? `The post names ${names}. Write the full name of your degree.` : '' };
}
