// ============================================================
// ATS Resume Roaster V6 — what each resume line is.
// Headings alone cannot say this: a third of plain student resumes have none, others write "What I did
// at Nagpal Cycle Parts" or put a project under Education. Each line is read in its place: under a job,
// under a project, or as a plain list. Sections the resume names clearly keep their meaning.
// ============================================================

import { PRODUCT_COMPANIES } from '../../../config/productCompanies';
import { scanSkillMentions } from '../engine/jdSpecification';
import type { ParsedSection } from '../engine/types';

export type LineKind = 'work' | 'project' | 'listed';

export interface ReadLine {
  line: string;
  /** The section it was found in. */
  section: string;
  kind: LineKind;
  /** Project lines only: the lines of one project share a number. */
  block?: number;
  /** The heading above it, which part of the resume it is in, and whether it was written as a bullet. */
  heading?: string;
  sec?: number;
  bullet?: boolean;
  /** Part of the "Environment: ..." of a job or a project, also when it wraps: its tools were used there. */
  stack?: boolean;
  /** The line only says who the employer was ("Oracle - Bengaluru"): the company, not its product. */
  employer?: boolean;
}

const WORK_TYPES = new Set(['experience', 'internship', 'internships', 'work', 'employment']);
const PROJECT_TYPES = new Set(['projects', 'project', 'achievements', 'research', 'publications']);

export function kindOfSection(section: string): LineKind {
  const s = (section || '').toLowerCase();
  return WORK_TYPES.has(s) ? 'work' : PROJECT_TYPES.has(s) ? 'project' : 'listed';
}

const LABEL_END = String.raw`(?=\s*(?:[:|]|\s[-\u2013\u2014]\s|$|\(|\d+\s*[:.)-]))`;
/** "Tools: ...", "Skills", "Subjects done: ...", "Hobby: ...": what follows is a list, not work. */
const LIST_LABEL = new RegExp(
  String.raw`^(?:(?:my|key|other|extra|basic|technical|computer|software|programming|known|main|paper|course\s+and)\s+){0,3}(?:skills?(?:\s+(?:list|set))?|tools?|softwares?|languages?|technolog(?:y|ies)|computer|technical|stack|subjects?(?:\s+(?:done|studied|liked))?|interests?|hobb(?:y|ies)|certificates?(?:\s+and\s+\w+)?|certifications?|courses?|coursework|licen[cs]es?|activit(?:y|ies)|sports?|clubs?|extra|other(?:\s+(?:things?|information))?|additional|personal|declaration|strengths?|education|stud(?:y|ies)|qualifications?|(?:things|tools|software)\s+i\s+(?:can\s+)?(?:use|know)|(?:what|why|how)\s+i\s+(?!did|made|built|do\b|have\s+(?:done|built|made))[^:|]{0,40}|career\s+(?:aim|goal|objective)|objective|aim|looking\s+for|applying\s+for|notes?\s+(?:for|to)\s+[^:|]{0,24})` + LABEL_END,
  'i'
);
/** "Final year project:", "Mini project - ...", "Sem 5 mini project:", "M.Tech thesis", "What I built at college". */
const PROJECT_LABEL = new RegExp(
  String.raw`^(?:(?:my|main|mini|major|minor|small|side|own|self|personal|practice|course|college|academic|training|degree|diploma|summer|group|team|lab|semester|final|last|third|second|first|previous|other|[1-8](?:st|nd|rd|th)|year|sem(?:ester)?\s*\d|b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|m\.?\s?tech|m\.?\s?sc|m\.?\s?e\.?|mca|bca|polytechnic)[\s-]+){0,5}(?:projects?(?:\s+(?:work|for\s+\w+|in\s+\w+(?:\s+\w+)?|of\s+\w+(?:\s+\w+)?))?|thesis|dissertation|own\s+work(?:\s+[^:|]{0,24})?|(?:what|things|stuff)\s+i(?:'ve|\s+have)?\s+(?:built|made)(?:\s+[^:|]{0,24})?)` + LABEL_END,
  'i'
);
const YEAR_LABEL = /^(?:final|last|third|second|first|pre[\s-]?final|[1-8](?:st|nd|rd|th))[\s-](?:year|sem(?:ester)?)\s*[:|-]\s*\S/i;
/** "Internship | Metro rail depot", "Industrial training:", "Present job", "What I did at ...". */
const WORK_LABEL = new RegExp(
  String.raw`^(?:(?:my|present|current|previous|earlier|last|first|summer|winter|industrial|implant|in[\s-]?plant|vocational|field|site|practical|paid|part[\s-]?time|other|\d+[\s-](?:weeks?|months?))[\s-]+){0,3}(?:internships?|training|traineeship|apprentice(?:ship)?|jobs?(?:\s+before)?|work(?:ing)?(?:\s+experience)?|experience|employment|freelanc(?:e|ing)|before\s+this|earlier|what\s+i\s+(?:did|do|have\s+done)(?:\s+(?:at|in|for)\s+[^:|]{0,60})?|where\s+i\s+work(?:ed)?)` + LABEL_END,
  'i'
);

export const JOB_TITLE =
  /\b(?:engineer|developer|programmer|analyst|manager|consultant|administrator|architect|designer|draughtsman|draftsman|scientist|chemist|tester|intern|trainee|apprentice|associate|assistant|executive|officer|lead(?:er)?|specialist|technician|mechanic|fitter|welder|electrician|machinist|turner|operator|supervisor|foreman|surveyor|inspector|planner|coordinator|clerk|researcher|fellow|teacher|tutor|helper|contractor|in[\s-]charge|guide|driver|derrickman|roustabout|welder|coder|freelancer|support)\b/i;
const SPAN_OF_TIME =
  /(?:\b(?:19|20)\d{2}|'\d{2})\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:[-\u2013\u2014]|to|till)\s*(?:[a-z]{3,9}\.?\s*)?(?:(?:19|20)\d{2}|'\d{2}|present|current|now|date|today|ongoing)\b|\b(?:since|from)\s+(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2}\b|\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s*\+?\s*(?:years?|yrs?|months?|weeks?)\b/i;
const DATED_SPAN = /\b(?:19|20)\d{2}\b[^,;]{0,20}\b(?:to|till|present|now|current|(?:19|20)\d{2})\b/i;
/** "project php school site, ...", "Snow road status app, Flutter. Net was off for 9 days...": a project told in one line. */
const PROJECT_IN_A_LINE = /^(?:(?:my\s+|own\s+)?project\s+\w|(?:[\w'&-]+\s+){1,5}(?:app|website|site|project|model|robot|bot|game|dashboard|predictor)\b(?=\s*[,.:]|\s+(?:for|with|to|of|in|on|using)\b))/i;
/** "Research intern, IIT Kharagpur, summer 2025: wrote a simulator": an internship told in one line. */
const INTERN_IN_A_LINE = /^(?:[\w-]+\s+){0,3}(?:intern|trainee|apprentice)\b,[^:]{3,80}\b(?:19|20)\d{2}\b\s*[:.]\s+\S/i;
export const DEGREE =
  /\b(?:b\.?\s?tech|b\.?\s?e\b|m\.?\s?tech|bachelor|master\s+of|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|b\.?\s?com|diploma|cgpa|sgpa|hsc|ssc|class\s+(?:10|12|x|xii)|10th|12th|percent(?:age)?\s+in|(?:state|central|cbse|icse|secondary|intermediate|hsc|ssc)\s+board|board\s+(?:exams?|of\s+(?:secondary|intermediate|technical|school)))\b/i;
/** Wants, plans and introductions say nothing about what was done. */
const NOT_DONE =
  /^(?:looking|seeking|searching|want|wanting|hoping|interested|passionate|ready|willing|open|available|objective|to\s+(?:work|get|obtain|join|become|secure))\b|\b(?:seeking|looking\s+for|i\s+(?:want|wish|hope|like\s+to|would\s+like|am\s+(?:looking|seeking|ready|interested|passionate)|can\s+(?:independently\s+|also\s+)?(?:build|handle|work|design|develop|implement|set|join|do|read|manage|lead)))\b|\b(?:member|secretary|president|volunteer)\s+of\b|\buser\s+group\b|\bweak\s+points?\b/i;

const PLAIN_VERBS =
  'built|made|wrote|drew|ran|found|led|took|kept|set|cut|gave|did|got|put|cast|taught|sent|held|broke|brought|chose|grew|swept|shot|bent|read|went|saw|sold|bought|fed|laid|won|wound|spun';
const NOT_VERBS = 'oriented|embedded|advanced|applied|based|certified|limited|distributed|integrated|automated|unmanned|reinforced|prestressed|need|speed|feed|seed|shed|weed|related|united|interested|experienced|skilled|dedicated|motivated|detailed|hundred|coloured|finned|armoured|indeed|breed|exceed|proceed|succeed|expected|required|preferred|aided';
export const PAST_ACTION = new RegExp(String.raw`\b(?:(?!(?:${NOT_VERBS})\b)[a-z]{2,}ed|${PLAIN_VERBS})\b`, 'i');
const PRESENT_ACTION =
  /^(?:own|run|write|make|check|test|prepare|maintain|design|draw|program|read|take|do|keep|handle|update|install|repair|operate|calibrate|measure|inspect|monitor|build|review|plan|lead|link|release|set|train|teach|support|prove|issue|track|log|sample|tune|debug|develop|deploy|manage|daily|weekly)\b/i;
const FIRST_PERSON = /\b(?:i|we)\s+(?:also\s+|now\s+|then\s+|only\s+|first\s+|mostly\s+|am\s+|have\s+|had\s+|was\s+)?[a-z]{2,}/i;
/** Exam results, awards and finished courses are written with verbs too. */
const RESULT_LINE = /^(?:completed|finished|passed|scored|secured|ranked|qualified|awarded|certified|graduated|attended|participated|selected|cleared|won|elected)\b/i;
const MIN_ACTION_WORDS = 5;

/** The line says something was done: "Traced a panel drawing", "I check fit up of nozzle and shell". */
export function saysWhatWasDone(line: string): boolean {
  if (line.split(/\s+/).length < MIN_ACTION_WORDS || NOT_DONE.test(line) || RESULT_LINE.test(line)) return false;
  return PAST_ACTION.test(line) || PRESENT_ACTION.test(line) || FIRST_PERSON.test(line);
}

/** "I know C, Python", "Knows MS Excel", "Embedded C | 90%": a claim to know, not a use. */
const KNOWS = /^i(?:['\u2019]m|\s+am)\s+trained\s+(?:in|on)\b|^(?:i\s+)?(?:also\s+)?(?:knows?|can\s+use|familiar\s+with|good\s+(?:at|in|with)|aware\s+of)\b/i;
const RATING = /^[|\s]*[^|]{2,30}[|:\s-]+\d{1,3}\s?%\s*\|?$/;
/** "I take measurement every 15 day": a routine is a job, whatever stands above it. */
const ROUTINE = /\b(?:every|each)\s+(?:\w+\s+)?(?:day|week|month|shift|morning|evening|night|hour|batch)\b|\b(?:daily|weekly|monthly)\b|\bcompany\s+project\b/i;
/** "Lab analyst 4 years in pharma QC", even on the line that also gives the degree. */
const TITLE_WITH_TIME = new RegExp(String.raw`${JOB_TITLE.source.slice(0, -2)}s?\b[^.\n]{0,45}?\b\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?|months?|weeks?)\b|\b(?:worked|working)\s+(?:for\s+)?\d+\s+(?:years?|months?|weeks?)\b|\b\d+\s+(?:years?|months?)\s+(?:as|in)\s+an?\b`, 'i');
/** "Hospital maintenance, 8 years.", "Milk testing at a dairy co-operative, 1 year.": a job told by what it was. */
const WORK_WITH_TIME = /^[A-Z][^.;:|]{5,80},\s*(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s*\+?\s*(?:years?|yrs?|months?|weeks?)\s*(?:[.,;(]|$)/i;
const STUDY = /\b(?:course|class(?:es)?|certificat\w*|coaching|project|thesis|dissertation|student|seminar|workshop\s+on)\b/i;
const ORGANISATION = /\b(?:company|firm|plant|factory|unit|works|workshop|mill|yard|depot|laboratory|lab|hospital|services|industries|agency|shop)\b/i;
const MONTHS_SPAN = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(?:\d{4})?\s*(?:[-\u2013\u2014]|to|till)\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|present|now)\b/i;

/** "Kharcha, expense tracker (React, Redux Toolkit, Firebase)", "Seat map, bus booking | Vue, Node.js": a name, then what it was built with. */
const NAME_THEN_TOOLS = /^([^(|\u2013\u2014]{3,90}?)\s*(?:\(|\||\s[-\u2013\u2014]\s)\s*(.+)$/;
const MOST_NAME_PIECES = 3;

/** "Alumni directory with search, HTML, CSS, PHP": what was made comes first, then its tools. */
function namesTheProject(line: string): boolean {
  const [, name, tools] = NAME_THEN_TOOLS.exec(line) ?? [];
  if (name && !/:/.test(name) && name.split(',').length <= MOST_NAME_PIECES && scanSkillMentions(name.split(',')[0]).length === 0 && scanSkillMentions(tools).length >= 2) return true;
  const first = line.replace(/^[\s>•●▪*\-–\d.)]+/, '').split(/[,|]/)[0].trim();
  return first.split(/\s+/).length >= 3 && !/:/.test(first) && scanSkillMentions(first).length === 0;
}

/** "MATLAB, Proteus, Excel" or "ARM | RTOS | CAN": short pieces and no verb. */
function looksLikeList(line: string): boolean {
  // "Installation and administration of Windows Server, DNS, DHCP, Linux" is work written as a noun.
  if (/\b(?:installation|configuration|administration|maintenance|testing|development|implementation|support|commissioning|calibration|preparation|operation)\s+(?:of|for)\b|^(?:working|worked|using|hands[\s-]on)\b/i.test(line)) return false;
  const body = line.replace(/^[^:|]{1,30}[:|]/, '').replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  const parts = body.split(/[,|;/*\u2022]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 2 && body.split(/\s+/).length <= 5) return true;
  if (parts.length < 3) return false;
  const words = body.split(/\s+/).length;
  return words / parts.length <= 3 && !FIRST_PERSON.test(body);
}

/** An all-capitals line of its own opens a new part of the page. */
const isShortHeading = (raw: string, line: string) =>
  line.length <= 60 && line.split(/\s+/).length <= 9 && !/[.,;]$/.test(line) && !/^\s*[-*\u2022]/.test(raw) && /^[A-Z][A-Z0-9\s&/'(),.:-]+$/.test(line);

const COMPANY_LINE = /^[A-Z][^:;]{2,70}\b(?:pvt|private\s+limited|ltd|limited|inc|llp)\b/i;
const PLACE_OF_WORK = /\b(?:weeks?|months?|plant|factory|substation|site|workshop|depot|company|industry|training|works?|mill|refinery|laborator(?:y|ies))\b/i;

/** Inside a job, "Project: Billing portal" is part of that job; only a student's own project is not. */
const STUDENT_PROJECT = /^(?:my\s+)?(?:final|college|academic|course|degree|diploma|mini|semester|sem\b|b\.?\s?(?:tech|e|sc)\b|m\.?\s?(?:tech|e|sc)\b|mca|bca|thesis|dissertation|personal|practice|own)/i;

/** Bullets of Word and of Indian resume templates too: arrows, ticks, diamonds and the symbol font's own codes. */
const BULLET_MARKS = /^[\s\-*\u2022\u25aa\u25ab\u25cf\u25cb\u25e6\u00b7\u25a0\u25a1\u25b6\u25b8\u25ba\u25c6\u25c7\u2605\u2606\u2713\u2714\u2756\u2794\u279c\u27a2\u27a4\uf000-\uf0ff+>#^~.]+(?=[^\s])/;

/** "Good knowledge of Core Java", "Extensive experience in Selenium" outside a job: a claim, with nothing said about where. Years make it more. */
const CLAIMS =
  /^(?:i\s+)?(?:(?:have|having|has|possess(?:es|ing)?|with|good|strong|sound|extensive(?:ly)?|excellent|proven|hands[\s-]?on|in[\s-]?depth|basic|working|practical|vast|rich|thorough|comprehensive|solid|fair|great|deep|technical)\s+){1,4}(?:knowledge|expertise|experience|exposure|understanding|command|proficiency|familiarity|skills?)\s+(?:in|of|on|with|about|over|using)\b/i;
const YEARS_SAID = /\b\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?|months?)\b/i;

/** Under a project or a job, "Tools: Java" is its stack; "Interests: ..." and "Software: ..." are the resume's own lists. */
const STACK_LABEL = /^(?:(?:my|key|used|development|working|operating|technical|project|hardware\s*(?:\/|and|&)\s*software|software)\s+)?(?:tools?|technolog(?:y|ies)|(?:tech(?:nology)?\s+)?stack|environment|languages?|frameworks?|databases?|(?:front|back)[\s-]?end)\b|^(?:project\s+specific\s+skills?|(?:skills?|software|technical\s+skills?)\s+used|used\s+skills?)\b/i;
/** The label alone on its line, its tools below: "Technology/Tools used". */
const STACK_HEAD = /^(?:(?:development|technical|project|key)\s+)?(?:(?:tools?|technolog(?:y|ies)|environment|languages?|platforms?|frameworks?|software)(?:\s*(?:\/|&|and|,)\s*(?:tools?|technolog(?:y|ies)|environment|languages?|platforms?|frameworks?|software))*|tech(?:nology)?\s+stack|skills?\s+used)(?:\s+(?:used|worked\s+on|involved))?\s*:?\s*-?$/i;
const RUNS_ON = /(?:,|&|\/|\band)\s*$/i;
/** Lines that open a job or its description again, after a list of skills in the middle of it. */
const JOB_GOES_ON = /^(?:roles?\s*(?:and|&|\/)\s*responsibilit(?:y|ies)|(?:key\s+)?responsibilit(?:y|ies)|(?:project\s+)?description|project\s*(?:name|title|details|profile|\d+)|client|role|duration|designation|organi[sz]ation|company)\b/i;
/** "Experience in Oracle Database, SQL queries, SQL*Plus" as a bullet of a job says what the job used. */
const JOB_EXPERIENCE = /^(?:(?:good|strong|vast|extensive|hands[\s-]?on)\s+)?experience\s+(?:in|with|on|of|using)\b/i;

const EMPLOYERS = new RegExp(`^(?:${PRODUCT_COMPANIES.map((n) => n.replace(/ /g, '\\s?')).join('|')})\\b`, 'i');
const AFTER_EMPLOYER = /^\s*(?:$|[-\u2013\u2014,|(:]|(?:india|corporation|corp|inc|ltd|limited|pvt|private|labs?|technologies|solutions|systems|software|consulting|financial|global|r\s?&\s?d|idc|gsc)\b)/i;
const MAX_EMPLOYER_WORDS = 10;

function namesTheEmployer(line: string, before: ReadLine | undefined, after: ReadLine | undefined): boolean {
  const name = EMPLOYERS.exec(line)?.[0];
  if (!name || line.split(/\s+/).length > MAX_EMPLOYER_WORDS || !AFTER_EMPLOYER.test(line.slice(name.length)) || saysWhatWasDone(line)) return false;
  // "Oracle, MySQL, Linux" is a list of tools.
  if (/^\s*[,|/]/.test(line.slice(name.length)) && scanSkillMentions(line.slice(name.length)).length > 0) return false;
  const dated = (t: string) => MONTHS_SPAN.test(t) || SPAN_OF_TIME.test(t) || DATED_SPAN.test(t);
  const title = (l: ReadLine | undefined) => !!l && l.line.split(/\s+/).length <= 9 && JOB_TITLE.test(l.line) && !/[.;]$/.test(l.line);
  return dated(line) || (!!after && after.line.split(/\s+/).length <= 9 && dated(after.line)) || title(before) || (title(after) && !!before && dated(before.line));
}


/** Two thousand words with no line break: longer than any resume, so the rest is not read over and over. */
const MAX_LINE = 12_000;

const LINES = new WeakMap<ParsedSection[], ReadLine[]>();
/** The same sections are asked for by several steps of one report. */
export function readResumeLines(sections: ParsedSection[]): ReadLine[] {
  let known = LINES.get(sections);
  if (!known) LINES.set(sections, (known = readLines(sections)));
  return known;
}

function readLines(sections: ParsedSection[]): ReadLine[] {
  const out: ReadLine[] = [];
  let looseWork = false;
  sections.forEach((sec, secIndex) => {
    const named = kindOfSection(sec.type);
    const trusted = WORK_TYPES.has(sec.type) || PROJECT_TYPES.has(sec.type);
    const isSkills = sec.type === 'skills';
    const isSummary = sec.type === 'summary';
    const loose = sec.type === 'header' || sec.type === 'unknown';
    let now: LineKind = named;
    /** What the block so far has been about, in a section that does not say. */
    let run: LineKind = 'listed';
    /** Inside the tools of a job or a project that go on over the next line. */
    let stack = false;
    let headed = false;
    const holdsJobs = WORK_TYPES.has(sec.type) || sec.type === 'projects' || sec.type === 'project';
    for (const raw of (sec.content || '').split(/\r?\n/)) {
      const numbered = /^\s*(?:\(?\d{1,2}[.)]|[-*\u2022\u25aa\u25cf\u25e6\u00b7\u25ba\u25b6\u2756\u2794\u27a2\u27a4\u2713\u2714\u25a0\u25a1\u25c6\u25c7\uf0a7\uf0b7\uf0d8\uf0fc])\s/.test(raw);
      const line = raw.replace(BULLET_MARKS, '').trim().slice(0, MAX_LINE);
      if (line.length < 2) continue;
      const push = (kind: LineKind, more: Partial<ReadLine> = {}) => out.push({ line, section: sec.type, kind, heading: sec.rawTitle, sec: secIndex, ...(numbered ? { bullet: true } : {}), ...more });
      const alone = !/[:|]\s*\S/.test(line);

      if (holdsJobs) {
        if (now === 'listed' && (JOB_GOES_ON.test(line) || ((MONTHS_SPAN.test(line) || DATED_SPAN.test(line)) && !DEGREE.test(line)))) now = named;
        if (now !== 'listed') {
          if (STACK_HEAD.test(line)) { stack = headed = true; push(now); continue; }
          if (stack && (!numbered || headed) && !JOB_GOES_ON.test(line) && !LIST_LABEL.test(line) && (looksLikeList(line) || line.split(/\s+/).length <= 3) && !JOB_TITLE.test(line)) {
            // Under a heading every bullet is one more tool; a wrapped line ends where its commas do.
            stack = headed ? numbered || RUNS_ON.test(line) : RUNS_ON.test(line);
            headed &&= stack;
            push(now, { stack: true });
            continue;
          }
          headed = false;
          stack = STACK_LABEL.test(line) && RUNS_ON.test(line);
          if (named === 'work' && JOB_EXPERIENCE.test(line)) { push(now); continue; }
        }
      }

      if (KNOWS.test(line) || (RATING.test(line) && !PAST_ACTION.test(line))) { push('listed'); continue; }
      if (LIST_LABEL.test(line)) {
        if (trusted && !alone) { push(STACK_LABEL.test(line) ? now : 'listed'); continue; }
        // "Hobby: pen plotter with stepper motors, first it lost steps, slower start fixed it".
        if (!alone && !isSkills && !looksLikeList(line) && saysWhatWasDone(line.replace(/^[^:|]*[:|]\s*/, ''))) { push('project'); continue; }
        if (alone) now = 'listed';
        run = 'listed';
        push('listed');
        continue;
      }
      if (alone && /^outside\s+(?:of\s+)?(?:work|office)$/i.test(line)) { now = 'project'; push('listed'); continue; }
      if (PROJECT_LABEL.test(line) || (!trusted && YEAR_LABEL.test(line))) {
        if (named === 'work' && !STUDENT_PROJECT.test(line)) { push(now); continue; }
        now = 'project';
        push('project');
        continue;
      }
      if (WORK_LABEL.test(line)) {
        // "Internship: Flutter Intern in ..." under Projects is still an internship, for that line only.
        if (sec.type === 'projects' && !alone) { push(/^(?:\w+\s+)?internship/i.test(line) ? 'work' : now); continue; }
        now = 'work';
        looseWork ||= loose;
        push('work');
        continue;
      }
      // A job written under Projects: "Design services company, Mangaluru, June to July 2026".
      if (sec.type === 'projects' && line.length < 110 && (MONTHS_SPAN.test(line) || TITLE_WITH_TIME.test(line)) && (ORGANISATION.test(line) || JOB_TITLE.test(line)) && !/\bprojects?\b/i.test(line)) {
        now = MONTHS_SPAN.test(line) && !saysWhatWasDone(line) ? 'work' : now;
        push('work');
        continue;
      }
      // Tools listed under a job or a project with nothing said about them are still only a list.
      if (trusted) { push(!STACK_LABEL.test(line) && !/^[A-Z][^|:,]{2,60}\s*[|:]/.test(line) && looksLikeList(line) && line.replace(/(\d),(?=\d{2,3}\b)/g, '$1').split(/[,|]/).length >= 4 && !(JOB_TITLE.test(line) && (SPAN_OF_TIME.test(line) || MONTHS_SPAN.test(line))) && !saysWhatWasDone(line) && !namesTheProject(line) ? 'listed' : now); continue; }

      // "Cloud Support Engineer" and, under it, "Zenith Infotech, Nagpur, Sept 2024 till now".
      const titleAbove = out.length > 0 && out[out.length - 1].sec === secIndex && out[out.length - 1].line.split(/\s+/).length <= 7 && JOB_TITLE.test(out[out.length - 1].line);
      const student = /\bstudent\b|\bfresher\b/i.test(line);
      const jobLine =
        !isSkills && !isSummary && !NOT_DONE.test(line) && !student &&
        ((TITLE_WITH_TIME.test(line) && !/\bcourse\b/i.test(line)) || (WORK_WITH_TIME.test(line) && !STUDY.test(line.split('.')[0]) && !DEGREE.test(line)) || (JOB_TITLE.test(line) && SPAN_OF_TIME.test(line) && !DEGREE.test(line)) || (ORGANISATION.test(line) && MONTHS_SPAN.test(line)) || (loose && titleAbove && line.length < 110 && (MONTHS_SPAN.test(line) || DATED_SPAN.test(line)) && !DEGREE.test(line)));
      // "Security engineer, hotel booking company, Panaji, 2022 to present" under a summary opens that job.
      const jobInSummary = isSummary && line.length < 130 && line.split(',').length >= 3 && JOB_TITLE.test(line.split(',')[0]) && DATED_SPAN.test(line) && !NOT_DONE.test(line);
      if (jobLine || jobInSummary || INTERN_IN_A_LINE.test(line)) {
        now = 'work';
        looseWork ||= loose;
        push('work');
        continue;
      }
      if (loose && !student && !NOT_DONE.test(line) && line.split(/\s+/).length >= 9 && PROJECT_IN_A_LINE.test(line)) {
        run = 'project';
        push('project');
        continue;
      }
      if (isShortHeading(raw, line)) {
        now = named;
        run = 'listed';
        push('listed');
        continue;
      }
      // A company under a job title opens that job, even where the export put it under Skills or Additional information.
      if (titleAbove && !/[,:;|]/.test(out[out.length - 1].line) && COMPANY_LINE.test(line) && line.split(/\s+/).length <= 10 && !student) {
        now = 'work';
        push('work');
        continue;
      }
      if (CLAIMS.test(line) && !YEARS_SAID.test(line) && now !== 'work') { push('listed'); continue; }
      if (DEGREE.test(line) && !saysWhatWasDone(line.replace(/^[^,:]*[,:]/, ''))) { push('listed'); continue; }
      if (now === 'work' && /^technolog(?:y|ies)\s+used\b/i.test(line)) { push(now); continue; }
      if (NOT_DONE.test(line) || looksLikeList(line)) { push('listed'); continue; }
      if (ROUTINE.test(line) && !isSkills && saysWhatWasDone(line)) { run = 'work'; push('work'); continue; }
      if (now !== 'listed') { push(now); continue; }
      if (isSkills) { push('listed'); continue; }
      const done = isSummary || sec.type === 'header' ? PAST_ACTION.test(line) && saysWhatWasDone(line) : saysWhatWasDone(line);
      if (done) {
        run = (loose && looseWork) || (PLACE_OF_WORK.test(line) && SPAN_OF_TIME.test(line)) ? 'work' : 'project';
        push(run);
        continue;
      }
      // "1. Tank level network. Three LoRa nodes on our street, pressure sensors, deep sleep at 21 uA."
      const words = line.split(/\s+/).length;
      if (loose && numbered && words >= 10) run = looseWork ? 'work' : 'project';
      push(words >= 5 ? run : 'listed');
    }
  });
  out.forEach((l, i) => {
    const beside = (o: ReadLine | undefined) => (o && o.sec === l.sec ? o : undefined);
    if (l.kind === 'work' && namesTheEmployer(l.line, beside(out[i - 1]), beside(out[i + 1]))) l.employer = true;
  });
  return numberProjects(out);
}

const MAX_TITLE_WORDS = 14;

/** Groups project lines: a short line that reports nothing done, after lines that do, opens the next project. */
function numberProjects(lines: ReadLine[]): ReadLine[] {
  let block = 0;
  let prev: ReadLine | null = null;
  let reported = false;
  let reportedByBullet = false;
  for (const l of lines) {
    if (l.kind === 'project') {
      // "- Made charts" under a project's own bullets is one more line of it, not the next project.
      const title = l.line.split(/\s+/).length <= MAX_TITLE_WORDS && !saysWhatWasDone(l.line) && !(l.bullet && l.section === 'projects' && prev?.kind === 'project' && reportedByBullet);
      if (!prev || prev.kind !== 'project' || prev.section !== l.section || PROJECT_LABEL.test(l.line) || (title && reported)) {
        block++;
        reported = false;
        reportedByBullet = false;
      }
      if (!title) {
        reported = true;
        reportedByBullet ||= Boolean(l.bullet);
      }
      l.block = block;
    }
    prev = l;
  }
  return lines;
}

/** Each project of the resume with all its lines. */
export function projectTexts(lines: ReadLine[]): Map<number, string> {
  const out = new Map<number, string>();
  for (const l of lines) if (l.block !== undefined) out.set(l.block, out.has(l.block) ? `${out.get(l.block)}\n${l.line}` : l.line);
  return out;
}
