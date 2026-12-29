// ============================================================
// ATS Resume Roaster V6 — jobs, trainee posts, internships, training, courses and visits.
// The heading a student happens to write ("Training", "Field work", "Articleship") never decides what a line is
// worth: what was done, where, and what it was called does. Weights live in src/config/experienceRules.ts.
// ============================================================

import { clip } from '../../../lib/clip';
import { EXPERIENCE_NAME, type ExperienceType } from '../../../config/experienceRules';
import type { ParsedSection } from '../engine/types';
import { readLength, readSpan, type Span } from './experienceDates';
import { DEGREE, JOB_TITLE, saysWhatWasDone, type ReadLine } from './lineContext';

const VISIT = /\b(?:industrial|industry|plant|factory|site|field|educational)\s+(?:visits?|tours?|trips?)\b/i;
/** A course sold as an internship, or a class: something was practised, nobody was served. */
const COURSE =
  /\b(?:virtual\s+(?:internship|experience)|(?:job|work)\s+simulation|forage|online\s+(?:course|training|internship\s+program)|certification\s+(?:course|program\w*|training)|(?:certificate|crash|short[\s-]term|add[\s-]on|value[\s-]added)\s+course|bootcamp|webinar|seminar|workshops?\s+on|coursera|udemy|tryhackme|hack\s?the\s?box|letsdefend|microsoft\s+learn|learning\s+path|edx|nptel|swayam|great\s+learning|simplilearn|upgrad|internshala\s+training|cadd\s+cent(?:re|er)|cad\s+cent(?:re|er)|niit|aptech|naresh\s+i\s*technologies|besant|training\s+(?:institute|cent(?:re|er)|academy)|coaching|academy|skill\s+development\s+(?:course|program\w*)|soft[\s-]skills?\s+training|aicte|edunet|smartinternz|oasis\s+infobyte|codsoft|codealpha|prodigy\s+infotech)\b/i;
const ARTICLES = /\barticle(?:d|ship)\b/i;
const APPRENTICE = /\bapprentic(?:e|es|eship|eships)\b/i;
const CLINICAL = /\b(?:clinical|hospital|ward|bedside)\s+(?:training|posting|postings|rotation|rotations|internship|experience\s+as\s+(?:a\s+)?student|practice)\b|\b(?:compulsory|rotatory|rotating)\s+(?:\w+\s+)?internship\b|\bhouse\s+(?:surgeon|officer|job)\b/i;
const TEACHING = /\b(?:teaching\s+practice|practice\s+teaching|school\s+internship|student\s+teach(?:er|ing)|b\.?\s?ed\.?\s+internship)\b/i;
const INTERN = /\b(?:interns?|internships?|co-?op|project\s+trainee|summer\s+(?:trainee|associate|analyst|intern\w*)|winter\s+intern\w*|student\s+trainee)\b/i;
const TRAINEE = /\b(?:trainees?|traineeship|probation(?:ary|er)?)\b|\b(?:GET|DET|PGET|JET)\b/;
const TRAINEE_ANY = new RegExp(TRAINEE.source.split('|\\b(?:GET')[0], 'i');
const PRACTICAL_TRAINING =
  /\b(?:industrial|industry|in[\s-]?plant|implant|vocational|practical|field|site|on[\s-]?site|on[\s-]the[\s-]job|summer|winter|plant|shop[\s-]?floor|workshop|technical|professional)\s+(?:training|exposure)\b|\btraining\s+(?:at|with|in\s+(?:the\s+)?[A-Z])|\bunder(?:went|gone|going)\b[^.]{0,40}\btraining\b/i;
const TRAINING = /\btrainings?\b/i;
/** Words of a class: with them, even lines of real practice are still practice. */
const LESSON = /\b(?:courses?|institute|syllabus|certificates?|tutorials?|online\s+class\w*|training\s+batch)\b/i;
const WORKPLACE = /\b(?:plant|factory|substation|sub[\s-]station|power\s+(?:station|house|plant)|site|refinery|mill|mine|depot|workshop|shop\s?floor|yard|hospital|clinic|pharmacy|laborator(?:y|ies)|unit|works|corporation|limited|ltd|pvt|industries|constructions?|railways?|department|office|transco|genco|discom|bhel|ntpc|bsnl|ongc|hal|drdo|isro|nccl?|l\s?&\s?t|larsen|tata|firm|company|dealership|garage|farm|dairy|hotel|bank)\b/i;

/** What an entry is, from its own words first and the heading above it second. */
export function typeOfExperience(text: string, heading = ''): ExperienceType {
  const own = text.slice(0, 600);
  const head = own.split('\n').slice(0, 4).join('\n');
  const done = own.split('\n').filter((l) => saysWhatWasDone(l)).length;
  if (/\bvirtual\b/i.test(heading)) return 'course';
  if (VISIT.test(head) && !INTERN.test(head) && !JOB_TITLE.test(head.replace(VISIT, ''))) return 'visit';
  if (COURSE.test(head) && !/\b(?:trainer|instructor|faculty|teacher|lecturer|tutor|manager|counsell?or)\b/i.test(head)) return 'course';
  if (ARTICLES.test(head)) return 'articleship';
  if (APPRENTICE.test(head)) return 'apprenticeship';
  if (CLINICAL.test(head)) return 'clinical_training';
  if (TEACHING.test(head)) return 'teaching_practice';
  if (INTERN.test(head)) return 'internship';
  if (TRAINEE.test(head) || TRAINEE_ANY.test(head)) return 'trainee';
  if (PRACTICAL_TRAINING.test(head)) return 'industrial_training';
  if (TRAINING.test(head)) return WORKPLACE.test(head) || (done >= 2 && !LESSON.test(own)) ? 'industrial_training' : 'course';
  // The entry does not say; a job title with a place and dates under "Training" is still training of some kind.
  if (VISIT.test(heading)) return 'visit';
  if (ARTICLES.test(heading)) return 'articleship';
  if (CLINICAL.test(heading)) return 'clinical_training';
  if (TEACHING.test(heading)) return 'teaching_practice';
  const mixed = /\b(?:experience|employment|work\s+history|career|(?<!on[\s-]the[\s-])jobs?)\b/i.test(heading);
  if (!mixed) {
    if (APPRENTICE.test(heading)) return 'apprenticeship';
    if (INTERN.test(heading)) return 'internship';
    if (TRAINEE_ANY.test(heading)) return 'trainee';
    if (PRACTICAL_TRAINING.test(heading) || /\bexposure\b/i.test(heading)) return 'industrial_training';
    if (TRAINING.test(heading)) return WORKPLACE.test(own) || (done > 0 && JOB_TITLE.test(head)) || (done >= 2 && !LESSON.test(own)) ? 'industrial_training' : 'course';
  }
  return 'job';
}

// ---------------- headings ----------------

/** Headings that open work of some kind, whatever the section splitter made of them. */
const WORK_HEADING =
  /^(?:(?:my|key|other|relevant|professional|technical|previous|current|additional)\s+)*(?:(?:summer|winter|industrial|industry|in[\s-]?plant|implant|vocational|practical|field|site|on[\s-]?site|on[\s-]the[\s-]job|plant|shop[\s-]?floor|hospital|clinical|virtual|corporate|academic|engineering|construction|job|work(?:ing)?|teaching|project|compulsory|rotatory|rotating|graduate|student)\s+)*(?:internships?(?:\s+(?:projects?|details?))?|trainings?(?:\s+(?:undergone|details?|attended))?|traineeships?|experiential\s+learning|(?:engineer\s+)?trainees?|apprentice(?:ship)?s?(?:\s+training)?|articleship|articled\s+(?:training|clerkship)|exposure|experiences?|field\s?work|postings?|rotations?|teaching\s+practice|practice\s+teaching|work\s+profile|job\s+profile|(?:professional|career|work)\s+journey|visits?|employment(?:\s+\w+)?)$/i;
const JOINED = /\s*(?:&|\/|\band\b|,|\+)\s*/i;
/** "Training & Certifications" holds both; each entry is read by itself. */
const LEARNING_WORD = /^(?:trainings?|certifications?|certificates?|courses?|workshops?|seminars?|(?:professional|technical|online|additional|other|soft[\s-]skills?)\s+(?:trainings?|courses?)|visits?|projects?|education|academics?|skills?|achievements?|activities)$/i;

export type HeadingKind = 'work' | 'mixed' | null;
export function headingKind(raw: string): HeadingKind {
  const label = raw.replace(/^[#*\-\u2022\s\d.)]+/, '').replace(/[\s:=_*\-]+$/, '').replace(/\(.*\)$/, '').trim();
  if (!label || label.length > 60 || /[.;@]/.test(label)) return null;
  const parts = label.split(JOINED).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0 || parts.length > 4) return null;
  const work = parts.filter((p) => WORK_HEADING.test(p) && !LEARNING_WORD.test(p));
  const learning = parts.filter((p) => LEARNING_WORD.test(p));
  if (work.length + learning.length < parts.length) return null;
  if (work.length === parts.length) return VISIT.test(label) ? 'mixed' : 'work';
  if (work.length > 0) return 'mixed';
  return parts.some((p) => /training/i.test(p)) ? 'mixed' : null;
}

const BULLET = /^\s*(?:[-*\u2022\u25aa\u25cf\u25e6\u00b7>\u2013]|\(?\d{1,2}[.)])\s+/;
const strip = (l: string) => l.replace(/^[\s\-*\u2022\u25aa\u25cf\u25e6\u00b7>\u2013]+/, '').replace(/^\(?\d{1,2}[.)]\s+/, '').trim();
const TYPE_WORD = new RegExp([VISIT, INTERN, APPRENTICE, ARTICLES, TRAINING, COURSE, CLINICAL, TEACHING].map((r) => r.source).join('|'), 'i');
const ITEM_VERB = /^(?:completed|undergone|underwent|did|done|attended|pursued|took|participated|visited|successfully\s+completed|worked|served|joined)\b/i;
/** "Undergone 45 days industrial training at NCC on site supervision": a whole entry in one line. */
const isOneLiner = (line: string, bullet = false) => (bullet || ITEM_VERB.test(line) || saysWhatWasDone(line)) && line.split(/\s+/).length >= 5 && TYPE_WORD.test(line) && (ITEM_VERB.test(line) || readLength(line) !== null || WORKPLACE.test(line));
const isHeader = (raw: string, line: string) => !BULLET.test(raw) && line.length < 140 && !saysWhatWasDone(line);

const MAX_LINE = 600;
/** Splits raw lines into entries: a header after some body opens the next one. */
function splitEntries(rawLines: string[]): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  let body = false;
  let dated = false;
  for (const raw of rawLines) {
    const line = strip(raw).slice(0, MAX_LINE);
    if (!line) continue;
    const one = isOneLiner(line, BULLET.test(raw));
    const header = isHeader(raw, line);
    const span = (header || one) && readSpan(line, new Date()) !== null;
    if (cur.length > 0 && ((one && (body || BULLET.test(raw))) || (header && !one && (body || (span && dated))))) {
      out.push(cur);
      cur = [];
      body = false;
      dated = false;
    }
    cur.push(raw);
    if (one || !header) body = true;
    dated ||= span;
  }
  if (cur.length > 0) out.push(cur);
  return out;
}

const make = (sec: ParsedSection, type: string, title: string, lines: string[]): ParsedSection => ({ ...sec, type, rawTitle: title, content: lines.join('\n') });

/**
 * The same sections with experience where it belongs. "Training" and "Internship & Training" are split entry by
 * entry; "Site training" or "Articleship" inside another section opens its own.
 */
export function withExperienceSections(sections: ParsedSection[]): ParsedSection[] {
  const out: ParsedSection[] = [];
  for (const sec of sections) {
    if (sec.type === 'experience' || sec.type === 'skills') { out.push(sec); continue; }
    // Headings the splitter left inside the section above.
    const parts: Array<{ title: string; kind: HeadingKind; lines: string[]; own: boolean }> = [{ title: sec.rawTitle, kind: headingKind(sec.rawTitle), lines: [], own: true }];
    const rawLines = (sec.content || '').split(/\r?\n/);
    rawLines.forEach((raw, i) => {
      const next = rawLines.slice(i + 1).find((l) => l.trim());
      const kind = !BULLET.test(raw) && raw.trim().length <= 60 && !/\d/.test(raw) && next && sec.type !== 'projects' ? headingKind(raw) : null;
      if (kind) parts.push({ title: raw.trim().replace(/[:\s]+$/, ''), kind, lines: [], own: false });
      else parts[parts.length - 1].lines.push(raw);
    });
    for (const p of parts) {
      if (!p.kind) { out.push(make(sec, sec.type, p.title, p.lines)); continue; }
      const rest = p.own ? sec.type : 'certifications';
      if (p.kind === 'work') { out.push(make(sec, 'experience', p.title, p.lines)); continue; }
      let last: ParsedSection | null = null;
      for (const entry of splitEntries(p.lines)) {
        const kind = typeOfExperience(entry.map(strip).join('\n'), p.title);
        const project = /\bprojects?\b/i.test(p.title) && kind === 'job';
        const degree = DEGREE.test(strip(entry[0])) && !TYPE_WORD.test(entry[0]) && !JOB_TITLE.test(entry[0]);
        const type = degree ? (rest === 'unknown' ? 'education' : rest) : kind === 'course' || kind === 'visit' ? (rest === 'unknown' ? 'certifications' : rest) : project ? 'projects' : 'experience';
        if (last && last.type === type) last.content += `\n${entry.join('\n')}`;
        else out.push((last = make(sec, type, p.title, entry)));
      }
    }
  }
  return out;
}

// ---------------- entries ----------------

export interface ExperienceEntry {
  type: ExperienceType;
  /** The line that names it, for the report. */
  title: string;
  span: Span | null;
  /** One more part of a job whose dates are given elsewhere. */
  sameJob?: true;
  /** Everything written under it. */
  text: string;
}

export interface ExperienceReading {
  entries: ExperienceEntry[];
  /** What kind of experience each line belongs to. */
  typeOfLine: Map<string, ExperienceType>;
}

/** Groups the lines that were read as work into entries, and says what each one is. */
/** "Data analyst with 3 years of experience" above the jobs is their total, not one more job. */
const TOTAL_OF_ALL = /\b\d{1,2}(?:\.\d)?\s*\+?\s*(?:years?|yrs?|months?)\b[^.\n]{0,40}\bexperience\b/i;

/** A period said anywhere under a job: "Stock Management System, December 2017 - Till Date", or "Duration: 5 months" of its projects. */
const LASTED = /^(?:project\s+)?(?:duration|period|tenure)\s*[:\-\u2013]/i;
function spanInside(lines: readonly string[], asOf: Date): Span | null {
  let first: number | null = null;
  let last: number | null = null;
  let slack = 0;
  let loose = 0;
  for (const l of lines) {
    if (l.length > 220 || DEGREE.test(l)) continue;
    const s = readSpan(l, asOf);
    if (!s) continue;
    if (s.start !== null && s.end !== null) {
      first = first === null ? s.start : Math.min(first, s.start);
      last = last === null ? s.end : Math.max(last, s.end);
      slack = Math.max(slack, s.slack);
    } else if (LASTED.test(l)) loose += s.months;
  }
  if (first !== null && last !== null) return { start: first, end: last, months: last - first + 1, slack };
  return loose > 0 ? { start: null, end: null, months: loose, slack: 0 } : null;
}

/** An event, a prize or a course that ended up between jobs. Its missing dates are nobody's missing years. */
const NOT_A_JOB = /^(?:\d+[.)]\s*)?(?:participat|attend|complet|secur|won\b|win\b|organi[sz]ed\b|treasurer|volunteer|member\b|received|awarded|certif|project\s+idea|brought|strengths?|hobb|declaration|languages?\b|personal)/i;
export const readsAsJob = (e: Pick<ExperienceEntry, 'title' | 'text'>): boolean => !NOT_A_JOB.test(e.title) && (JOB_TITLE.test(e.title) || TYPE_WORD.test(e.title) || EMPLOYER.test(e.text.split('\n').slice(0, 4).join('\n')));
const EMPLOYER = /\b(?:pvt|private\s+limited|ltd|limited|inc|llp|technologies|solutions|systems|infotech|consulting|services|company|corporation|bank|hospital|university)\b/i;

export function readExperience(lines: readonly ReadLine[], asOf: Date): ExperienceReading {
  const entries: ExperienceEntry[] = [];
  const typeOfLine = new Map<string, ExperienceType>();
  let run: ReadLine[] = [];
  const close = () => {
    if (run.length === 0) return;
    const heading = run[0].heading ?? '';
    const raws = run.map((l) => (l.bullet ? `- ${l.line}` : l.line));
    let at = 0;
    for (const entry of splitEntries(raws)) {
      const own = run.slice(at, at + entry.length).map((l) => l.line);
      at += entry.length;
      const text = own.join('\n');
      const type = typeOfExperience(text, heading);
      // Dates sit in the header; "Worked as site engineer at X from June 2022 to Dec 2024" is a sentence of its own.
      const heads = entry.filter((raw, i) => isHeader(raw, own[i]) || isOneLiner(own[i], BULLET.test(raw))).map(strip);
      const told = own.find((l) => l.length < MAX_LINE && /\bwork(?:ed|ing)\s+(?:as|at|in|for|with)\b/i.test(l) && readSpan(l, asOf));
      const span = readSpan(heads.join(' | '), asOf) ?? (told ? readSpan(told, asOf) : null) ?? spanInside(own, asOf);
      // The short line that names the job, before a sentence that only mentions one ("Working as a developer in the field of ...").
      const names = own.filter((l) => JOB_TITLE.test(l) || TYPE_WORD.test(l));
      const title = names.find((l) => l.split(/\s+/).length <= 10 && !saysWhatWasDone(l)) ?? own.find((l) => EMPLOYER.test(l) && l.split(/\s+/).length <= 10) ?? names[0] ?? own[0];
      entries.push({ type, title: clip(title.replace(/^(?:company|employer|organi[sz]ation)\s*[:\-\u2013]\s*/i, ''), 110), span, text });
      for (const l of own) if (!typeOfLine.has(l)) typeOfLine.set(l, type);
    }
    run = [];
  };
  let prev: ReadLine | null = null;
  for (const l of lines) {
    if (l.kind === 'work' && l.section !== 'experience' && TOTAL_OF_ALL.test(l.line)) continue;
    if (l.kind === 'work') {
      if (prev && (prev.sec !== l.sec || prev.kind !== 'work') && !(prev.sec === l.sec && run.length > 0 && prev.kind === 'listed')) close();
      run.push(l);
    } else if (l.section === 'certifications' && l.kind === 'project') {
      typeOfLine.set(l.line, VISIT.test(l.line) || VISIT.test(l.heading ?? '') ? 'visit' : 'course');
    }
    prev = l;
  }
  close();
  settleDates(entries, lines, asOf);
  return { entries, typeOfLine };
}

const EMPLOYER_NAME = /([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4})\s+(?:pvt|private|ltd|limited|inc|llp)\b/i;
const employerIn = (text: string) => EMPLOYER_NAME.exec(text)?.[1].toLowerCase().replace(/[^a-z0-9]+/g, '') ?? null;

/**
 * Some exports name an employer several times ("company - X", once per project) and give the period once, sometimes in
 * another part of the page. One period per employer is all a resume owes the reader.
 */
function settleDates(entries: ExperienceEntry[], lines: readonly ReadLine[], asOf: Date): void {
  const dated = new Set(entries.filter((e) => e.span).map((e) => employerIn(e.text)).filter(Boolean));
  const jobs = entries.filter((e) => !e.span && readsAsJob(e));
  if (jobs.length > 0 && !entries.some((e) => e.span && e.type === 'job')) {
    // "Pune. August 2017 to till date" away from its job: still running, so it can only be the present one.
    const open = lines.find((l) => l.section !== 'education' && l.kind !== 'project' && !DEGREE.test(l.line) && l.line.length < 160 && STILL_THERE.test(l.line) && readSpan(l.line, asOf)?.start != null);
    if (open) {
      jobs[0].span = readSpan(open.line, asOf);
      const name = employerIn(jobs[0].text);
      if (name) dated.add(name);
    }
  }
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    const name = employerIn(e.text);
    // "Role: Java Developer" with no employer of its own is a field of the job around it.
    const field = !name && /^(?:role|position|designation|project)\b/i.test(e.title) && entries.some((o) => o.span && o.type === 'job');
    if (!e.span && ((name && dated.has(name)) || field)) e.sameJob = true;
  }
}
const STILL_THERE = /\b(?:present|till\s?(?:date|now)|to\s?date|current(?:ly)?|ongoing)\b/i;

export const nameOf = (type: ExperienceType) => EXPERIENCE_NAME[type];
