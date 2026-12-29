// ============================================================
// ATS Resume Roaster — eligibility checks (V6)
// The hard conditions a job post states (years, degree, branch, CGPA, backlogs, batch,
// location, work authorisation), each compared with what the resume states:
//   pass  = the resume states it and meets it
//   fail  = the resume states it and does not meet it
//   check = the post asks for it but the resume does not say, or it needs a person's judgement
// A condition the post does not state is never shown.
// ============================================================

import { compareDegree } from '../facts/degrees';
import type { DegreeAsk, DegreeFact } from '../facts/types';

export type EligibilityKind =
  | 'years'
  | 'degree'
  | 'branch'
  | 'cgpa'
  | 'backlogs'
  | 'batch'
  | 'location'
  | 'work_auth';

export interface EligibilityCheck {
  kind: EligibilityKind;
  jdQuote: string;
  status: 'pass' | 'check' | 'fail';
  resumeQuote: string | null;
  note: string;
  /** The comparison in a few words, for the chip beside the score. */
  headline?: string;
}

export interface EligibilityInput {
  /** The degrees both sides state (facts/degrees.ts). With them the raw text is not searched again. */
  degrees?: { asked: DegreeAsk | null; held: readonly DegreeFact[] };
  jdText: string;
  resumeText: string;
  /** Minimum years the post asks for (from the JD analysis), if any. */
  requiredYears?: number;
  /** Professional years the engine counted on the resume. */
  candidateYears?: number;
}

/**
 * "be" and "me" are English words before they are degrees: only "B.E.", "BE" and "M.E.", "ME" are kept,
 * so "What you'll be doing" is never read as an engineering degree.
 */
// Everyday words that look like a degree: "be"/"me" (B.E./M.E.), and, found by the live re-test of
// 25 Dec 2026, the month "March" (M.Arch), "bed" (B.Ed) and "med" (M.Ed). Written with a dot they still count.
const maskEverydayDegrees = (l: string) => l.replace(/\b(?:be|Be|me|Me)\b(?!\.\s?[a-z]?\b\.)/g, '__').replace(/\b(?:march|bed|med)\b/gi, '__');

const lines = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const findLine = (all: string[], re: RegExp) => all.find((l) => re.test(l)) ?? null;

// ---------------- degree ----------------
type DegreeLevel = 'diploma' | 'bachelor' | 'master' | 'phd';
const DEGREE_PATTERNS: Array<{ re: RegExp; level: DegreeLevel; label: string }> = [
  { re: /\bph\.?\s?d\b|\bdoctorate\b/i, level: 'phd', label: 'PhD' },
  { re: /\bm\.?\s?tech\b|\bm\.?\s?e\.?(?=[\s,(/]|$)|\bmca\b|\bm\.?\s?sc\b|\bmba\b|\bmaster[’']?s\b|\bmaster\s+(?:of|degree|in)\b|\bms\s+in\b|\bpost[\s-]?graduat|\bm\.?\s?(?:pharm(?:acy)?|arch|des|com|phil|p\.?t|p\.?h|ed)\b(?!\s*[:@])|\bllm\b|\bpgdm\b|\bpharm\.?\s?d\b/i, level: 'master', label: 'Master’s' },
  { re: /\bb\.?\s?tech\b|\bb\.?\s?e\.?(?=[\s,(/]|$)|\bbca\b|\bb\.?\s?sc\b|\bb\.?\s?com\b|\bbba\b|\bbachelor'?s?\b|\bgraduat(?:e|ion)\b|\bundergraduate\b|\bbs\s+in\b|\bengineering\s+degree\b|\bb\.?\s?(?:pharm(?:acy)?|arch|des|ed|hm|h\.?m\.?c\.?t|voc|p\.?t|p\.?ed|plan|stat|f\.?a|s\.?w)\b(?!\s*[:@])|\bmbbs\b|\bbds\b|\bbams\b|\bbhms\b|\bllb\b|\bb\.?a\.?\s+ll\.?b\b|\bbmlt\b|\bb\.?a\.?(?=\s*(?:,|in\b|\(|\/))/i, level: 'bachelor', label: 'Bachelor’s' },
  { re: /\bdiploma\b|\bi\.?t\.?i\.?(?=[\s,(/]|$)|\bpolytechnic\b|\bdmlt\b|\bgnm\b|\banm\b|\bd\.?\s?pharm(?:acy)?\b|\bd\.?\s?(?:el\.?\s?)?ed\b/i, level: 'diploma', label: 'Diploma' },
];
/** "Degree" and "graduate" used in another sense, or as an equal-opportunity or company sentence. */
const NOT_A_DEGREE_LINE = /\b(?:high\s+degree|degrees?\s+of|graduate\s+(?:to|into)|or\s+equivalent\s+(?:practical\s+)?experience\s+preferred)\b/i;
const MAX_DEGREE_LINE = 400;
/** "M.Tech preferred" and "8+ CGPA is a plus" are wishes: missing one is never a failed condition. */
const ONLY_A_WISH = /\b(?:preferred|preferable|preferably|nice\s+to\s+have|a\s+plus|desirable|desired|added\s+advantage|an?\s+advantage|good\s+to\s+have|ideally)\b/i;
const softly = <T extends string>(status: T, line: string): T | 'check' => (status === 'fail' && ONLY_A_WISH.test(line) ? 'check' : status);
const LEVEL_RANK: Record<DegreeLevel, number> = { diploma: 1, bachelor: 2, master: 3, phd: 4 };
const JD_DEGREE_CUE = /\b(?:degree|b\.?\s?tech|b\.?\s?e\b|bca|mca|m\.?\s?tech|bachelor|master[’']?s\b|master\s+(?:of|degree|in)\b|graduat|diploma|ph\.?\s?d|(?:b|m|d)\.?\s?pharm(?:acy)?|(?:b|m)\.?\s?(?:arch|des|ed)\b|mbbs|bds|llb|llm|gnm|dmlt|bmlt|i\.?t\.?i\b|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|mba)/i;

function highestDegree(text: string): { level: DegreeLevel; line: string } | null {
  let best: { level: DegreeLevel; line: string } | null = null;
  for (const l of lines(text)) {
    for (const d of DEGREE_PATTERNS) {
      if (d.re.test(maskEverydayDegrees(l)) && (!best || LEVEL_RANK[d.level] > LEVEL_RANK[best.level])) best = { level: d.level, line: l };
    }
  }
  return best;
}
function lowestAcceptedDegree(jdLine: string): DegreeLevel | null {
  // "B.Tech / M.Tech" or "Bachelor's or Master's" accepts the lower one.
  let lowest: DegreeLevel | null = null;
  for (const d of DEGREE_PATTERNS) {
    if (d.re.test(maskEverydayDegrees(jdLine)) && (!lowest || LEVEL_RANK[d.level] < LEVEL_RANK[lowest])) lowest = d.level;
  }
  return lowest;
}

// ---------------- branch ----------------
const BRANCHES: Array<{ id: string; re: RegExp }> = [
  { id: 'cse', re: /\bcse\b|\bcomputer\s+science\b|\bcomputer\s+engineering\b|\bcs\b(?!\s*go)/i },
  { id: 'it', re: /\binformation\s+technology\b|\b(?:b\.?\s?tech|be|b\.?e\.?)\s*(?:\(|in\s+|-\s*)?it\b|\bit\s+(?:branch|engineering)\b|\bcse\s*\/\s*it\b/i },
  { id: 'ece', re: /\bece\b|\belectronics\s+(?:and|&)\s+communication/i },
  { id: 'eee', re: /\beee\b|\belectrical\s+(?:and|&)\s+electronics/i },
  { id: 'ee', re: /\belectrical\s+engineering\b/i },
  { id: 'mech', re: /\bmechanical\b/i },
  { id: 'civil', re: /\bcivil\s+engineering\b/i },
  { id: 'chemical', re: /\bchemical\s+engineering\b/i },
  { id: 'biotech', re: /\bbio[\s-]?technology\b|\bbioprocess\b/i },
  { id: 'biomedical', re: /\bbio[\s-]?medical\b/i },
  { id: 'instrumentation', re: /\binstrumentation\b|\bE&I\b|\bEIE\b|\bICE\b/ },
  { id: 'production', re: /\b(?:production|industrial|manufacturing)\s+(?:and\s+(?:production|industrial)\s+)?engineering\b/i },
  { id: 'metallurgy', re: /\bmetallurg\w*\b|\bmaterials?\s+(?:science|engineering)\b/i },
  { id: 'aerospace', re: /\baero(?:space|nautical)\b/i },
  { id: 'automobile', re: /\bautomo(?:bile|tive)\s+engineering\b/i },
  { id: 'mining', re: /\bmining\s+engineering\b/i },
  { id: 'petroleum', re: /\bpetroleum\b/i },
  { id: 'textile', re: /\btextile\b/i },
  { id: 'agri', re: /\bagricultur\w*\s+engineering\b/i },
  { id: 'architecture', re: /\bb\.?\s?arch\b|\barchitecture\s+(?:degree|graduate)/i },
  { id: 'ai_ds', re: /\b(?:ai\s*(?:&|and)\s*(?:ds|ml)|data\s+science|artificial\s+intelligence)\b/i },
];
const BRANCH_CUE = /\b(?:branch|stream|cse|ece|eee|computer\s+science|information\s+technology|electronics|mechanical|civil)\b/i;
const branchesIn = (t: string) => BRANCHES.filter((b) => b.re.test(t)).map((b) => b.id);

// ---------------- CGPA / percentage ----------------
const JD_CGPA_RE =
  /(?:cgpa|gpa|cpi)\s*(?:of|:|>=|≥|above|minimum|min\.?|at\s+least)?\s*(\d{1,2}(?:\.\d{1,2})?)|(\d{1,2}(?:\.\d{1,2})?)\s*(?:\+|or\s+above|and\s+above)?\s*(?:cgpa|gpa|cpi)\b/i;
const JD_PERCENT_RE = /(\d{2}(?:\.\d+)?)\s*%\s*(?:or\s+above\s*)?(?:aggregate|throughout|in\s+(?:10th|12th|graduation|all)|marks|and\s+above|or\s+above)/i;
const RESUME_CGPA_RE =
  /(?:cgpa|gpa|cpi|sgpa)\s*[:\-–]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*10)?|(\d{1,2}(?:\.\d{1,2})?)\s*\/\s*10\b|(\d{1,2}(?:\.\d{1,2})?)\s*(?:cgpa|gpa|cpi)\b/i;
const RESUME_PERCENT_RE = /(\d{2}(?:\.\d+)?)\s*%/;

// ---------------- batch ----------------
const JD_BATCH_RE =
  /\b(?:(20\d{2})(?:\s*(?:\/|,|&|and|or|-)\s*(20\d{2}))*\s*(?:batch|pass[\s-]*outs?|graduates?)|(?:batch|graduating|graduation(?:\s+year)?|pass[\s-]*out(?:\s+year)?)\s*(?:of|in|:|year)?\s*(20\d{2}(?:\s*(?:\/|,|&|and|or|-)\s*20\d{2})*))/i;

function batchYears(jdLine: string): number[] {
  return Array.from(new Set((jdLine.match(/20\d{2}/g) || []).map(Number)));
}
function resumeGradYear(resumeText: string): { year: number; line: string } | null {
  const all = lines(resumeText);
  const eduStart = all.findIndex((l) => /^(?:education|academic|qualifications?)\b/i.test(l));
  const scope = eduStart >= 0 ? all.slice(eduStart, eduStart + 12) : all;
  for (const l of scope) {
    if (!DEGREE_PATTERNS.some((d) => d.level !== 'diploma' && d.re.test(l)) && !/expected|graduat|batch|20\d{2}\s*[-–]\s*(?:20\d{2}|present)/i.test(l)) {
      continue;
    }
    const years = (l.match(/20\d{2}/g) || []).map(Number);
    if (years.length > 0) return { year: Math.max(...years), line: l };
  }
  return null;
}

// ---------------- main ----------------
export function extractEligibility(input: EligibilityInput): EligibilityCheck[] {
  const jd = lines(input.jdText);
  const resumeText = input.resumeText;
  const out: EligibilityCheck[] = [];

  // Years
  if (input.requiredYears && input.requiredYears > 0) {
    const jdQuote = findLine(jd, /\d+\s*\+?\s*(?:(?:-|to|–)\s*\d+\s*)?(?:years?|yrs?)/i) ?? `${input.requiredYears}+ years`;
    const have = Math.max(input.candidateYears ?? 0, statedYears(resumeText));
    const gap = input.requiredYears - have;
    // A resume whose dates could not be read, or a preferred number of years, is never a failed condition.
    const unsure = (have === 0 && workWithoutDates(resumeText)) || /\bpreferred\b|\bnice\s+to\s+have\b|\ba\s+plus\b/i.test(jdQuote);
    const status = gap <= 0 ? 'pass' : gap < 1 || unsure ? 'check' : 'fail';
    out.push({
      kind: 'years',
      jdQuote,
      status,
      resumeQuote: null,
      note:
        status === 'pass'
          ? `About ${have.toFixed(1)} years counted; the post asks for ${input.requiredYears}.`
          : `About ${have.toFixed(1)} years counted; the post asks for ${input.requiredYears}. Internships may or may not count.`,
    });
  }

  // Degree
  // The line that names a degree ("B.Tech / B.Sc / B.Com in any discipline") wins over one that only says
  // "graduate", such as the job title "Data Analyst - Graduate Hire (2026 batch)".
  const degreeLines = jd.filter((l) => JD_DEGREE_CUE.test(maskEverydayDegrees(l)) && !NOT_A_DEGREE_LINE.test(l) && l.length <= MAX_DEGREE_LINE);
  const namesDegree = (l: string) => DEGREE_PATTERNS.some((d) => d.re.test(maskEverydayDegrees(l).replace(/\b(?:graduat(?:e|ion)|undergraduate)\b/gi, '__')));
  const degreeLine = degreeLines.find(namesDegree) ?? degreeLines.find((l) => l !== jd[0]) ?? degreeLines[0] ?? null;
  const accepted = degreeLine ? lowestAcceptedDegree(degreeLine) : null;
  if (input.degrees) {
    const { asked, held } = input.degrees;
    if (asked) {
      const v = compareDegree(asked, held);
      out.push({ kind: 'degree', jdQuote: asked.quote, status: v.status, resumeQuote: v.degree?.quote ?? null, note: v.note });
    }
  } else if (degreeLine && accepted) {
    const have = highestDegree(resumeText);
    const status = !have ? 'check' : LEVEL_RANK[have.level] >= LEVEL_RANK[accepted] ? 'pass' : 'fail';
    out.push({
      kind: 'degree',
      jdQuote: degreeLine,
      status: softly(status, degreeLine),
      resumeQuote: have?.line ?? null,
      note: !have ? 'Your degree was not found; state it in Education.' : '',
    });
  }

  // Branch (only when the post names branches)
  const branchLine = findLine(jd, BRANCH_CUE) && jd.find((l) => BRANCH_CUE.test(l) && (JD_DEGREE_CUE.test(l) || /\b(?:branch|stream)\b/i.test(l))) || null;
  const wanted = branchLine ? branchesIn(branchLine) : [];
  if (branchLine && wanted.length > 0) {
    const eduLine = lines(resumeText).find((l) => DEGREE_PATTERNS.some((d) => d.re.test(l)) && branchesIn(l).length > 0) ?? null;
    const have = eduLine ? branchesIn(eduLine) : [];
    const status = have.length === 0 ? 'check' : have.some((b) => wanted.includes(b)) ? 'pass' : 'check';
    out.push({
      kind: 'branch',
      jdQuote: branchLine,
      status,
      resumeQuote: eduLine,
      note: status === 'check' && have.length > 0 ? 'Your branch is not in the list; allied branches are sometimes accepted.' : '',
    });
  }

  // CGPA or percentage
  const cgpaLine = findLine(jd, JD_CGPA_RE);
  if (cgpaLine) {
    const m = cgpaLine.match(JD_CGPA_RE)!;
    const min = Number(m[1] ?? m[2]);
    const rLine = lines(resumeText).find((l) => RESUME_CGPA_RE.test(l)) ?? null;
    const rm = rLine?.match(RESUME_CGPA_RE);
    const have = rm ? Number(rm[1] ?? rm[2] ?? rm[3]) : null;
    const valid = have !== null && have > 0 && have <= 10 && min > 0 && min <= 10;
    // "3.4 / 4" and "7.0" are on different scales.
    const outOfFour = Boolean(rLine && /\/\s*4(?:\.0+)?\b/.test(rLine)) && (have ?? 9) <= 4;
    const onTen = outOfFour && min > 4 ? have! * 2.5 : have;
    out.push({
      kind: 'cgpa',
      jdQuote: cgpaLine,
      status: softly(!valid ? 'check' : onTen! >= min ? 'pass' : 'fail', cgpaLine),
      resumeQuote: rLine,
      note: !valid ? 'Your CGPA was not found; add it to Education.' : '',
    });
  } else {
    const pctLine = findLine(jd, JD_PERCENT_RE);
    if (pctLine) {
      const min = Number(pctLine.match(JD_PERCENT_RE)![1]);
      const rLine = lines(resumeText).find((l) => RESUME_PERCENT_RE.test(l) && /(?:10th|12th|ssc|hsc|class|grade|percentage|marks|aggregate|b\.?\s?tech|degree)/i.test(l)) ?? null;
      const have = rLine ? Number(rLine.match(RESUME_PERCENT_RE)![1]) : null;
      out.push({
        kind: 'cgpa',
        jdQuote: pctLine,
        status: softly(have === null ? 'check' : have >= min ? 'pass' : 'fail', pctLine),
        resumeQuote: rLine,
        note: have === null ? 'Your percentage was not found; add it to Education.' : '',
      });
    }
  }

  // Backlogs
  const backlogLine = findLine(jd, /\b(?:no|zero|without)\s+(?:active\s+|standing\s+|current\s+)?(?:backlogs?|arrears?)\b/i);
  if (backlogLine) {
    const rLine = lines(resumeText).find((l) => /backlogs?|arrears?/i.test(l)) ?? null;
    const status = backlogStatus(rLine);
    out.push({
      kind: 'backlogs',
      jdQuote: backlogLine,
      status,
      resumeQuote: rLine,
      note: status === 'check' ? 'The post asks for no active backlogs; your resume does not say.' : '',
    });
  }

  // Batch / graduation year
  const batchLine = findLine(jd, JD_BATCH_RE);
  if (batchLine) {
    const years = batchYears(batchLine);
    const grad = resumeGradYear(resumeText);
    const status = years.length === 0 || !grad ? 'check' : years.includes(grad.year) ? 'pass' : 'fail';
    out.push({
      kind: 'batch',
      jdQuote: batchLine,
      status,
      resumeQuote: grad?.line ?? null,
      note: !grad ? 'Your graduation year was not found; add it to Education.' : '',
    });
  }

  // Location: only a stated constraint, never the office city alone
  const locLine = findLine(jd, /\b(?:must|should)\s+(?:be\s+)?(?:based|located|residing)\s+in\b|\bwilling(?:ness)?\s+to\s+relocate\b|\brelocation\s+(?:is\s+)?(?:required|mandatory)\b/i);
  if (locLine) {
    const rLine = lines(resumeText).find((l) => /\b(?:willing\s+to\s+relocate|open\s+to\s+relocat)/i.test(l)) ?? null;
    out.push({ kind: 'location', jdQuote: locLine, status: rLine ? 'pass' : 'check', resumeQuote: rLine, note: rLine ? '' : 'State your city or that you can relocate.' });
  }

  // Work authorisation
  const authLine = findLine(jd, /\b(?:authori[sz]ed|eligible|legally\s+allowed)\s+to\s+work\b|\bwork\s+(?:authori[sz]ation|permit)\b|\bvisa\s+sponsorship\b/i);
  if (authLine) {
    const rLine = lines(resumeText).find((l) => /\b(?:citizen|authori[sz]ed\s+to\s+work|work\s+permit|permanent\s+resident)\b/i.test(l)) ?? null;
    out.push({ kind: 'work_auth', jdQuote: authLine, status: rLine ? 'pass' : 'check', resumeQuote: rLine, note: rLine ? '' : 'Be ready to confirm your work authorisation.' });
  }

  return out;
}

/** A work history whose dates cannot be read: zero years counted then says nothing about the person. */
function workWithoutDates(resumeText: string): boolean {
  const hasWork = /^\s*(?:work|professional|employment|company|career)?\s*(?:experience|history|details)\b/im.test(resumeText);
  const hasRange = /(?:19|20)\d{2}\s*(?:-|–|—|to|till)\s*(?:[a-z]+\.?\s*)?(?:(?:19|20)\d{2}|present|date|now|current)/i.test(resumeText);
  return hasWork && !hasRange;
}

/** Years the resume states itself: "8+ years of experience", "PYTHON- Exprience - 31 months". */
export function statedYears(resumeText: string): number {
  let best = 0;
  for (const m of resumeText.matchAll(/\b(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\b(?=[^.\n]{0,40}\b(?:experience|exp|in|as|of)\b)/gi)) best = Math.max(best, Number(m[1]));
  for (const m of resumeText.matchAll(/\bexp(?:e?rience)\s*[-:]\s*(\d{1,3})\s*months?\b/gi)) best = Math.max(best, Number(m[1]) / 12);
  return best <= 45 ? best : 0;
}

const BACKLOG_WORD = '(?:backlogs?|arrears?)';
const COUNT_WORD = '(?:[1-9]\\d*|one|two|three|four|five|six|seven|eight|nine|ten|several|some|few)';
const BACKLOG_NONE = new RegExp(
  `\\b(?:no|zero|nil|none|0)\\s+(?:active\\s+|standing\\s+|current\\s+|pending\\s+)?${BACKLOG_WORD}\\b|\\b${BACKLOG_WORD}\\s*[:\\-–]\\s*(?:nil|none|no|zero|0)\\b`,
  'i'
);
const BACKLOG_SOME = new RegExp(
  `\\b${COUNT_WORD}\\s+(?:active\\s+|standing\\s+|current\\s+|pending\\s+)?${BACKLOG_WORD}\\b|\\b${BACKLOG_WORD}\\s*[:\\-–]\\s*[1-9]\\d*\\b|\\bnot\\s+(?:yet\\s+)?cleared\\b`,
  'i'
);

/** Backlog line on the resume: none stated (pass), some stated (fail), else check. */
export function backlogStatus(line: string | null): 'pass' | 'fail' | 'check' {
  if (!line) return 'check';
  if (BACKLOG_NONE.test(line)) return 'pass';
  if (BACKLOG_SOME.test(line)) return 'fail';
  return 'check';
}
