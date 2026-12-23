// Reads a job post and a resume for the suggestion engine: skills, words, industry and career stage.
// Pure functions: no clock (the year is passed in), no randomness, no network.
import { SKILL_BY_ID } from '../ats/knowledge/taxonomy';
import { NAMED_BY_CHILD } from '../../config/impliedSkills';
import { idsIn } from '../suite/skillQuery';
import { INDUSTRIES, SAME_SKILL } from './params';

export const canon = (id: string): string => SAME_SKILL[id] ?? id;

/** Skill ids named in short entries ("React", "SQL (MySQL)"), one entry at a time. */
export function skillsOf(entries: ReadonlyArray<string | undefined | null>): Set<string> {
  const out = new Set<string>();
  // "Architectural design" is about buildings (Revit certificates) and "Snowflake-style IDs" are not the warehouse.
  for (const e of entries) if (e) for (const id of idsIn(e.replace(/architectural design|snowflake-style/gi, ' '))) out.add(canon(id));
  return out;
}

export const skillName = (id: string): string => SKILL_BY_ID.get(id)?.canonical ?? id.replace(/_/g, ' ');
export const skillKind = (id: string): string => SKILL_BY_ID.get(id)?.category ?? 'default';

/** Naming MySQL is naming SQL: ids that satisfy a wanted id. */
const SATISFIES = new Map<string, Set<string>>();
for (const [parent, children] of Object.entries(NAMED_BY_CHILD)) {
  const key = canon(parent);
  const set = SATISFIES.get(key) ?? new Set<string>();
  for (const c of children) set.add(canon(c));
  SATISFIES.set(key, set);
}
SATISFIES.set('statistical_analysis', new Set([...(SATISFIES.get('statistical_analysis') ?? []), 'a_b_testing']));
export const covers = (have: ReadonlySet<string>, want: string): boolean => {
  if (have.has(want)) return true;
  for (const c of SATISFIES.get(want) ?? []) if (have.has(c)) return true;
  return false;
};

const STOP = new Set(
  ('the and for with you your our are will this that from have has was were been being their they them into over under about across other others such also more most any all can may must should would could who what when where how which while than then there here its it is be of to in on at by an or as if we us not no yes per via etc ' +
    'work working works team teams job role roles position company companies business experience experienced years year strong good great excellent ability able skill skills knowledge understanding familiarity proficiency required requirements preferred qualifications responsibilities responsible including include includes ensure support help using use used user users new best high well based need needs want looking join opportunity opportunities candidate candidates people employee employees benefits degree bachelor master computer science engineering engineer engineers developer developers software senior junior lead manager develop developing development build building built design designing implement implementing maintain maintaining create creating deliver delivering drive driving manage managing write writing make making technical technology technologies solution solutions system systems application applications service services product products project projects tool tools environment process processes across within multiple various key part full time day one two three real world end plus small large first clear simple shows show without between every each step steps data code run runs running test tests testing').split(' '),
);
const stem = (w: string) => w.replace(/(?:ies)$/, 'y').replace(/(?:ing|ed|es|s)$/, (m, i: number) => (i > 3 ? '' : m));

export function wordsOf(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z0-9+#]{2,}/g) ?? []).filter((w) => !STOP.has(w)).map(stem).filter((w) => w.length > 2 && !STOP.has(w));
}

const NOT_THE_WORK = /^(?:benefits?|perks?|what we offer|why join|compensation|equal (?:employment )?opportunity|diversity|how to apply|our (?:values|culture)|about (?:us|the company)|who we are|disclaimer|privacy|accommodations?)\b/i;
const NOT_THE_WORK_LINE = /\b(?:equal opportunity|regardless of (?:race|gender)|health insurance|paid (?:time off|leave)|provident fund|dental|parental leave|reasonable accommodation|background check|sexual orientation|gender identity)\b/i;

/** The part of a post that is about the work: benefits, legal text and "about us" are left out. */
export function workText(jobText: string): string {
  const out: string[] = [];
  let skipping = false;
  for (const raw of jobText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { skipping = false; continue; }
    const heading = line.length < 60 && !/[.!]$/.test(line);
    if (heading && NOT_THE_WORK.test(line.replace(/^[^a-z]+/i, ''))) { skipping = true; continue; }
    if (heading && /:$/.test(line)) skipping = false;
    if (skipping || NOT_THE_WORK_LINE.test(line)) continue;
    out.push(line);
  }
  return out.join('\n');
}

/** `about` is what is already known of the employer ("Fintech, payments"): one match there is enough. */
export function industryOf(text: string, about = ''): (typeof INDUSTRIES)[number] | null {
  const known = about && INDUSTRIES.find((i) => (about.match(i.re) ?? []).length > 0);
  if (known) return known;
  let best: (typeof INDUSTRIES)[number] | null = null;
  let most = 2; // one or two passing mentions are not an industry
  for (const i of INDUSTRIES) {
    const n = (text.match(i.re) ?? []).length;
    if (n > most) { most = n; best = i; }
  }
  return best;
}

export type CareerStage = 'student' | 'early' | 'experienced';

/** Paid work with dates, internships left out. The post's own year count is never used here. */
export function careerStage(resumeText: string, thisYear: number): CareerStage {
  const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?,?\\s*';
  const RANGE = new RegExp(`(?:${MONTH})?((?:19|20)\\d{2})\\s*(?:-|–|—|to)\\s*(?:(?:${MONTH})?((?:19|20)\\d{2})|(present|current|now|till date|ongoing))`, 'i');
  const lines = resumeText.split(/\r?\n/);
  let years = 0;
  lines.forEach((line, i) => {
    const m = RANGE.exec(line);
    if (!m) return;
    const near = `${lines[i - 1] ?? ''} ${line}`;
    if (/\b(?:intern(?:ship)?|trainee|b\.?\s?tech|b\.?\s?e\b|b\.?\s?sc|bca|mca|m\.?\s?tech|m\.?\s?sc|mba|bachelor|master|diploma|degree|school|college|university|institute|cgpa|gpa|class (?:x|1))/i.test(near)) return;
    years += Math.max(0, (m[2] ? Number(m[2]) : thisYear) - Number(m[1])) || 0.5;
  });
  if (years >= 3) return 'experienced';
  return years >= 1 ? 'early' : 'student';
}

/** Small stable number from text, used only to choose between equally good suggestions. */
export function stableNumber(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
