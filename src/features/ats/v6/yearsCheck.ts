// ============================================================
// ATS Resume Roaster V6 — the years a post asks for against the years a resume shows.
// A gap is a fact to show beside the score. It decides the grade only when it is large, certain and firm:
// less than half of what is asked, no unread dates, and no "freshers can apply" or "preferred".
// ============================================================

import { LARGE_GAP_SHARE, LARGE_GAP_YEARS, SMALL_GAP_YEARS, TRAINING_TYPES, YEARS_SHARE, type ExperienceType } from '../../../config/experienceRules';
import { statedYears, type EligibilityCheck } from '../engine/eligibilityExtractor';
import { nameOf, readsAsJob, type ExperienceEntry } from './experience';
import type { YearsReading } from './yearsAsk';

/** Ends the headline when dates are missing, so the first fix can say so. */
export const ADD_DATES = 'add your dates';

export interface YearsPart { type: ExperienceType; years: number; counted: number }

export interface YearsResult {
  asked: number;
  askedMax: number | null;
  /** Years counted towards the ask, and the most the resume could mean if every doubt went its way. */
  shown: number;
  possible: number;
  parts: YearsPart[];
  /** Entries whose dates are missing or cannot be read. */
  undated: string[];
  fresherRole: boolean;
  /** The summary's own total, when it and the dates do not agree. */
  saysInstead?: { said: string; dated: number };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
export const sayYears = (y: number): string => say(y);
const say = (y: number): string => {
  if (y > 0 && y < 0.95) {
    const m = Math.max(1, Math.round(y * 12));
    return `${m} month${m === 1 ? '' : 's'}`;
  }
  const r = round1(y);
  return `${r} year${r === 1 ? '' : 's'}`;
};

/** Months of each kind, never counting one calendar month twice. */
function countMonths(entries: readonly ExperienceEntry[], share: (t: ExperienceType) => number): number {
  const best = new Map<number, number>();
  let loose = 0;
  for (const e of entries) {
    if (!e.span) continue;
    const s = share(e.type);
    if (s === 0) continue;
    if (e.span.start === null || e.span.end === null) loose += e.span.months * s;
    else for (let m = e.span.start; m <= e.span.end; m++) best.set(m, Math.max(best.get(m) ?? 0, s));
  }
  return [...best.values()].reduce((a, b) => a + b, 0) + loose;
}

/** "2 years and 6 months of experience", "3 years of professional experience". A field between them ("3 years of Java experience") counts something else, and "2+" may be any more. */
const OWN_TOTAL = /\b(\d{1,2}(?:\.\d)?)\s*(?:years?|yrs?)(?:\s*(?:,|and|&)?\s*(\d{1,2})\s*months?)?\s+of\s+(?:(?:total|overall|professional|work|working|industry|hands-on|full-time)\s+){0,2}experience\b/i;
const TOTALS_APART = 0.75;
function totalApart(resumeText: string, dated: readonly number[]): YearsResult['saysInstead'] {
  const m = OWN_TOTAL.exec(resumeText);
  if (!m) return undefined;
  const said = Number(m[1]) + Number(m[2] ?? 0) / 12;
  // With and without internships: either way of counting is fair.
  return dated.every((d) => d > 0 && Math.abs(said - d) >= TOTALS_APART) ? { said: m[0].replace(/\s+of\b.*$/i, ''), dated: dated[0] } : undefined;
}

const needsDates = (e: ExperienceEntry) => !e.span && !e.sameJob && readsAsJob(e) && YEARS_SHARE[e.type].otherRole > 0;

export function measureYears(entries: readonly ExperienceEntry[], reading: YearsReading, resumeText: string): YearsResult | null {
  const { ask } = reading;
  const fresherRole = reading.fresherRole || reading.internshipsCount;
  const key = fresherRole ? 'fresherRole' : 'otherRole';
  const share = (t: ExperienceType) => (reading.trainingExcluded && TRAINING_TYPES.has(t) ? 0 : t === 'internship' && reading.internshipsCount ? 1 : YEARS_SHARE[t][key]);
  const months = countMonths(entries, share);
  const slack = entries.reduce((n, e) => n + (e.span && share(e.type) > 0 ? e.span.slack : 0), 0);
  const possibleMonths = countMonths(entries, (t) => Math.max(share(t), TRAINING_TYPES.has(t) && !reading.trainingExcluded ? 1 : 0)) + slack;
  const stated = reading.trainingExcluded ? 0 : statedYears(resumeText);
  const kinds = [...new Set(entries.map((e) => e.type))];
  const parts = kinds
    .map((type) => {
      const own = entries.filter((e) => e.type === type);
      return { type, years: round1(countMonths(own, () => 1) / 12), counted: round1(countMonths(own, share) / 12) };
    })
    .filter((p) => entries.some((e) => e.type === p.type && e.span));
  const undated = entries.filter(needsDates).map((e) => e.title);
  const saysInstead = undated.length === 0 ? totalApart(resumeText, [countMonths(entries, () => 1) / 12, countMonths(entries, (t) => (TRAINING_TYPES.has(t) || t === 'internship' ? 0 : 1)) / 12]) : undefined;
  return {
    asked: ask?.min ?? 0,
    askedMax: ask?.max ?? null,
    shown: Math.max(months / 12, stated),
    possible: Math.max(possibleMonths / 12, stated),
    parts,
    undated,
    fresherRole,
    ...(saysInstead ? { saysInstead } : {}),
  };
}

const words = (t: string) => new Set((t.toLowerCase().match(/[a-z+#.]{3,}/g) ?? []).map((w) => w.slice(0, 6)));
const GENERAL = new Set(['experi', 'field', 'work', 'projec', 'indust', 'relate', 'releva', 'simila', 'and', 'the', 'with', 'for', 'compan', 'role', 'roles', 'engine', 'system', 'large', 'any', 'other']);

/** The post wants the years in one field, and the resume's own work or job title is in it. */
export function workedIn(field: string, entries: readonly ExperienceEntry[], jobTitle: string): boolean {
  const want = [...words(field)].filter((w) => !GENERAL.has(w));
  if (want.length === 0) return true;
  const have = words(entries.filter((e) => YEARS_SHARE[e.type].otherRole > 0).map((e) => e.text).join('\n'));
  if (want.some((w) => have.has(w))) return true;
  // The same job title says the same field: a lab technician's years are laboratory years.
  const titles = words(entries.map((e) => e.title).join('\n'));
  return [...words(jobTitle)].some((w) => !GENERAL.has(w) && titles.has(w));
}

/** The gap against the post, and a word when the summary and the dates tell two stories. */
export function yearsCheck(...args: Parameters<typeof againstPost>): EligibilityCheck | null {
  const row = againstPost(...args);
  const said = args[0]?.saysInstead;
  return row && said ? { ...row, status: row.status === 'pass' ? 'check' : row.status, note: `${row.note} Your resume says ${said.said}, but its dates add up to about ${say(said.dated)}: make the two agree.` } : row;
}

function againstPost(result: YearsResult | null, reading: YearsReading, entries: readonly ExperienceEntry[], requiredShownAtWork: number, jobTitle = ''): EligibilityCheck | null {
  const ask = reading.ask;
  if (!result || !ask || ask.min <= 0) return null;
  const need = ask.min;
  const have = result.shown;
  const base = { kind: 'years' as const, jdQuote: ask.quote, resumeQuote: null };
  const extra = result.parts.filter((p) => p.counted < p.years && p.years > 0);
  const listed = result.parts.filter((p) => p.counted > 0).map((p) => `${nameOf(p.type)} ${say(p.counted)}`);
  const made = listed.length > 1 ? ` (${listed.join(', ')})` : listed.length === 1 && result.parts.find((p) => p.counted > 0)!.type !== 'job' ? ` (${nameOf(result.parts.find((p) => p.counted > 0)!.type)})` : '';
  const also = extra.length > 0
    ? ` Your ${extra.map((p) => `${say(p.years)} of ${nameOf(p.type)}`).join(' and ')} ${reading.trainingExcluded ? 'is left out, because the post says so' : 'counts as proof of skill and only partly, or not at all, as years'}.`
    : '';
  const headline = `Post asks ${say(need)}, resume shows ${have > 0 ? say(have) : 'none yet'}`;

  if (have + SMALL_GAP_YEARS >= need) {
    const trained = result.parts.filter((p) => TRAINING_TYPES.has(p.type) && p.type !== 'internship').reduce((n, p) => n + p.counted, 0);
    if (reading.government && trained > 0 && have - trained < need) {
      return { ...base, status: 'check', headline, note: `${say(trained)} of your ${say(have)} is trainee or apprentice time. Government adverts often leave that out, so check this advert's rule before you apply.` };
    }
    if (ask.field && requiredShownAtWork < 0.5 && !workedIn(ask.field, entries, jobTitle)) {
      return { ...base, status: 'check', headline, note: `You show ${say(have)} of experience${made}. The post wants it in ${ask.field}: say in one line how much of yours was in that.` };
    }
    return { ...base, status: 'pass', headline, note: `The post asks for ${say(need)}; your resume shows about ${say(have)}${made}.` };
  }

  if (result.undated.length > 0) {
    return { ...base, status: 'check', headline: `Post asks ${say(need)}; ${ADD_DATES}`, note: `HireFlow could not read the dates of "${result.undated[0]}". Write the month and year it started and ended, so the ${say(need)} can be counted.` };
  }
  const large = need - result.possible >= LARGE_GAP_YEARS && result.possible < need * LARGE_GAP_SHARE;
  const firm = large && !ask.preferred;
  return {
    ...base,
    status: firm ? 'fail' : 'check',
    headline,
    note: `The post asks for ${say(need)}; your resume shows ${have > 0 ? `about ${say(have)}${made}` : 'no dated work yet'}.${also}${firm ? '' : ask.preferred ? ' It is preferred, not required.' : ' The gap does not change your score.'}`,
  };
}
