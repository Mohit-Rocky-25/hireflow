// ============================================================
// Four questions in place of one average (owner approval, 29 Dec 2026; beside the V6 score until it is measured):
//   1. Is it the right kind of job?   2. Are the main skills shown?   3. Is there enough experience?   4. What is missing?
// The AI supplies quoted facts; everything here is plain arithmetic on them, so the same facts always give the same answer.
// ============================================================

import type { MatchReading, PastJob, Shown, SkillReading } from '../../../lib/ai/matchContract';
import type { DegreeVerdict } from '../facts/degrees';
import { readLength, readSpan } from '../v6/experienceDates';
import { MATCH_RULES as R } from './rules';

export type MatchLevel = 'strong' | 'good' | 'partial' | 'weak' | 'unclear';
export type ExperienceAnswer = 'met' | 'short' | 'far_short' | 'unknown' | 'not_asked';

export interface MatchDecision {
  level: MatchLevel;
  kind: MatchReading['kind'];
  mainShare: number | null;
  mustShare: number | null;
  experience: { answer: ExperienceAnswer; askedYears: number | null; shownYears: number | null; undated: string[] };
  /** Main skills first; what the post asks for and the resume does not show. */
  missing: SkillReading[];
  /** What held the answer down, in order. */
  because: Array<'kind' | 'main_skills' | 'must_skills' | 'experience' | 'degree' | 'dates'>;
}

const ORDER: readonly MatchLevel[] = ['weak', 'partial', 'good', 'strong'];
const lower = (a: MatchLevel, b: MatchLevel): MatchLevel => (ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b);
const credit = (s: Shown): number => R.credit[s];
const share = (skills: readonly SkillReading[]): number | null => (skills.length === 0 ? null : skills.reduce((n, s) => n + credit(s.shown), 0) / skills.length);

/** The least the post accepts: "2.5 - 6 years" is 2.5, "18 months" is 1.5. */
export function yearsAskedIn(quote: string | null): number | null {
  if (!quote) return null;
  const range = /(\d{1,2}(?:\.\d+)?)\s*\+?\s*(?:-|\u2013|to|and)\s*\d{1,2}(?:\.\d+)?\s*\+?\s*(years?|yrs?|months?)/i.exec(quote);
  if (range) return /^m/i.test(range[2]) ? Number(range[1]) / 12 : Number(range[1]);
  const months = readLength(quote);
  return months === null ? null : months / 12;
}

function yearsOf(jobs: readonly PastJob[], asOf: Date): { years: number; undated: string[] } {
  const seen = new Map<number, number>();
  let loose = 0;
  const undated: string[] = [];
  for (const j of jobs) {
    const span = j.dateQuote ? readSpan(j.dateQuote, asOf) : null;
    const part = R.yearShare[j.kind];
    if (!span) undated.push([j.title, j.company].filter(Boolean).join(', ') || j.quote);
    else if (span.start === null || span.end === null) loose += span.months * part;
    else for (let m = span.start; m <= span.end; m++) seen.set(m, Math.max(seen.get(m) ?? 0, part));
  }
  return { years: ([...seen.values()].reduce((a, b) => a + b, 0) + loose) / 12, undated };
}

/** `mayHoldMore`: a job without dates may hold the rest of the years, so the answer is not known. */
export function compareYears({ asked, shown, mayHoldMore }: { asked: number | null; shown: number; mayHoldMore: boolean }): ExperienceAnswer {
  if (!asked) return 'not_asked';
  if (shown + R.yearsSlack >= asked) return 'met';
  if (mayHoldMore) return 'unknown';
  return shown < asked * R.farShortShare && asked - shown >= R.farShortYears ? 'far_short' : 'short';
}

function experienceOf(r: MatchReading, asOf: Date): MatchDecision['experience'] {
  const askedYears = yearsAskedIn(r.yearsAsked);
  const { years, undated } = yearsOf(r.jobs.filter((j) => j.relevant), asOf);
  const said = r.yearsSaid ? (readLength(r.yearsSaid) ?? 0) / 12 : 0;
  const shown = Math.max(years, said);
  const known = shown > 0 || undated.length === 0;
  const shownYears = known ? Math.round(shown * 10) / 10 : null;
  const answer = compareYears({ asked: r.freshersWelcome ? null : askedYears, shown, mayHoldMore: undated.length > 0 });
  return { answer, askedYears, shownYears, undated };
}

export function decideMatch(r: MatchReading, options: { asOf: Date; degree?: DegreeVerdict['status'] | null }): MatchDecision {
  return answerFrom({ kind: r.kind, skills: r.skills, experience: experienceOf(r, options.asOf), degree: options.degree });
}

export interface MatchFacts { kind: MatchReading['kind']; skills: readonly SkillReading[]; experience: MatchDecision['experience']; degree?: DegreeVerdict['status'] | null; /** False when the post's title names no skill, so which ones are main is a guess. */ sureOfMain?: boolean }

/** The four answers, whoever read the two documents: the AI (matchContract.ts) or the rules alone (withoutAi.ts). */
export function answerFrom(r: MatchFacts): MatchDecision {
  const main = r.skills.filter((s) => s.need === 'main');
  const mainShare = share(main);
  const mustShare = share(r.skills.filter((s) => s.need !== 'nice'));
  const { experience } = r;
  const missing = [...r.skills].filter((s) => s.shown === 'missing').sort((a, b) => R.needOrder[a.need] - R.needOrder[b.need]);
  const facts = { kind: r.kind, mainShare, mustShare, experience, missing };
  if (mainShare === null || mustShare === null) return { ...facts, level: 'unclear', because: [] };

  let level: MatchLevel = 'strong';
  const because: MatchDecision['because'] = [];
  const hold = (to: MatchLevel, why: MatchDecision['because'][number]) => {
    if (lower(level, to) !== level) because.push(why);
    level = lower(level, to);
  };
  // A guess at the main skills can lower the answer, and cannot rule the person out on its own.
  hold(mainShare >= R.main.strong ? 'strong' : mainShare >= R.main.good ? 'good' : mainShare >= R.main.partial || (r.sureOfMain === false && r.kind === 'same') ? 'partial' : 'weak', 'main_skills');
  hold(mustShare >= R.must.strong ? 'strong' : mustShare >= R.must.good ? 'good' : 'partial', 'must_skills');
  if (r.kind === 'different') hold('weak', 'kind');
  else if (r.kind !== 'same') hold('partial', 'kind');
  if (experience.answer === 'far_short') hold('weak', 'experience');
  else if (experience.answer === 'short') hold('partial', 'experience');
  else if (experience.answer === 'unknown') hold('good', 'dates');
  if (r.degree === 'fail') hold('weak', 'degree');
  return { ...facts, level, because };
}
