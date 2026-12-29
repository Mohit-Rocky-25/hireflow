// ============================================================
// ATS Resume Roaster V6 — what one line of work tells a recruiter (owner decision, 24 Dec 2026).
// A good line shows any three of: what you did, how, its size or place, a check or standard, and what came of it.
// A number is one way to show the last three, never a condition: "Checked bar spacing against the drawings before
// each pour" is a good line, and "Improved efficiency by 30%" with nothing behind it is not.
// ============================================================

import { isActionVerbToken } from '../engine/bulletRewriter';
import { scanSkillMentions } from '../engine/jdSpecification';
import { readSpan } from './experienceDates';
import { HIDES_ACTION, PLAIN_RESULT } from './joinAnswer';
import { PAST_ACTION, saysWhatWasDone, type ReadLine } from './lineContext';
import { readSubstance, showsItsNumber, showsResult, substanceFeatures } from './substance';
import { withoutFiller } from './lineDraft';

export type ProofPart = 'did' | 'how' | 'scope' | 'check' | 'outcome';
export const PROOF_PARTS: readonly ProofPart[] = ['did', 'how', 'scope', 'check', 'outcome'];
/** Any this many of the five make a clear line. */
export const CLEAR_PARTS = 3;

export interface BulletProof {
  shown: ProofPart[];
  missing: ProofPart[];
  /** A percentage or a big claim with nothing that says what was measured or how. */
  bareNumber: boolean;
  clear: boolean;
  /** 0 to 1, for the quality score. */
  score: number;
}

export { HIDES_ACTION };

const STANDARD =
  /\b(?:IS|BS|EN|ASME|ASTM|ISO|IEC|IEEE|API|ACI|AISC|NBC|IRC|MoRTH|SP|IATF|AWS\s+D|ANSI|DIN|JIS|AS|NFPA|ECBC|ASHRAE|SMACNA|JEDEC|IPC|AUTOSAR|MISRA|DO)[\s:-]*[A-Z]?\d[\w.:/-]*|\b(?:HACCP|FSSAI|GMP|cGMP|GLP|USP|ICH|OWASP|WCAG|DGMS|OSHA|NABH|NABL|HIPAA|GDPR|Ind[\s-]?AS|GAAP|KYC|AML|PCI[\s-]DSS|Eurocode|five\s+rights|PEP\s?8)\b|\b(?:as\s+per|according\s+to|against|to)\s+(?:the\s+|our\s+|its\s+|client\s+|approved\s+|structural\s+|site\s+|IS\s+)*(?:drawings?|specifications?|specs?|standards?|codes?|sop|manual|checklist|protocol|schedule|guidelines?|syllabus|design)\b/;
const HOW = /\b(?:using|with\s+(?:a|an|the|my|two|three)?\s*\w+|through|via|by\s+(?:hand|\w+ing)|in\s+(?:[A-Z][\w+#.]+))\b/;
const COUNTED =
  /\b(?:g\s?\+\s?\d+|\d[\d,.]*\s*(?:k|lakh|crore)?\+?\s*(?:[a-z%/-]+)|(?:two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|hundred|first|second)[\s-]+[a-z]+)\b/i;
const FOR_WHOM =
  /\b(?:for|at|in|of|across|to|on)\s+(?:(?:the|a|an|our|my|their|its|both|all|each|every|one|local|old|new|small|large)\s+){0,2}(?:[\w-]+\s+){0,3}(?:teams?|clients?|customers?|users?|students?|class(?:es)?|patients?|wards?|beds?|icu|doctors?|farmers?|villages?|families|shops?|stores?|hostel|school|college|hospital|clinic|office|branch|department|plants?|factory|mill|line|shift|site|yard|substation|blocks?|buildings?|house|villa|floors?|road|bridge|canal|plot|layout|company|startup|company's|members|staff|managers?|dealers?|vendors?|workers?|juniors|operators|engineers|cell|unit|machines?|pumps?|boards?|vehicles?|board|section|month|week|website|app|product|products|project|event|launch|fest)\b/i;
const HOW_OFTEN = /\b(?:every|each|per|before\s+(?:each|every)|daily|weekly|monthly|fortnightly|a\s+(?:day|week|month|shift)|nightly|round\s+the\s+clock|night\s+shift)\b/i;
const CHECKED =
  /\b(?:check(?:ed|ing|s)?|verif(?:ied|y|ying)|validat(?:ed|ing|ion)|compar(?:ed|ing|ison)|tested|testing|inspect(?:ed|ing|ion)|measur(?:ed|ing)|calibrat(?:ed|ing|ion)|audit(?:ed)?|review(?:ed)?|reconcil(?:ed|iation)|cross[\s-]?check(?:ed)?|by\s+hand|matched|within\s+[\d.]+|held[\s-]out|trial\s+run|signed\s+off|approved\s+by|debugged|logged|recorded|monitored)\b/i;
const CAME_OF_IT =
  /\b(?:deliver(?:ed)?|releas(?:ed|e)|went\s+live|live\s+(?:for|at|on|since)|in\s+use|used\s+by|approved|accepted|passed|published|submitted|hand(?:ed)?\s+over|deployed|shipped|commissioned|installed|solved|resolved|fixed|repaired|closed|cleared|won|selected|adopted|so\s+(?:that\s+)?(?:the|it|they|we|i|staff|users|customers|operators)|now\s+\w+|no\s+longer|stopped|cut|saved|reduced|raised|found|caught|completed|finished|filed|trained|taught|recruited|hired|issued|(?:which|that)\s+replaced|replac(?:ed|ing)\s+(?:[\w-]+\s+){0,3}(?:manual|paper|spreadsheets?|phone\s+calls?|registers?))\b/i;
const MADE_SOMETHING =
  /\b(?:prepar|ma[dk]e|wrote|writ|drew|draw|issu|produc|submit|built|build|design|develop|creat|model|plann?|set\s+up|assembl|fabricat|machin|print|cod|draft|compil|updat|revis|correct|simulat|sketch|packed|automat|train)\w*\s+(?:[\w+#.&/-]+\s+){0,6}(?:plans?|drawings?|reports?|schedules?|sheets?|dashboards?|pages?|apps?|applications?|websites?|sites?|tools?|models?|manuals?|records?|registers?|prototypes?|boards?|scripts?|librar(?:y|ies)|packages?|estimates?|boq|layouts?|fixtures?|brackets?|panels?|circuits?|screens?|programs?|programmes?|modules?|features?|apis?|services?|pipelines?|databases?|forms?|charts?|notes?|guides?|checklists?|lesson\s+plans?|posts?|videos?|logos?|icons?|videos?|robots?|machines?|rigs?|parts?|components?|frames?|systems?|units?|tests?|cases?|agents?|environments?|firmware|drivers?|nodes?|blocks?|ribs?|returns|jackets?|menus?|campaigns?|portals?|bots?|games?|houses?|buildings?|bridges?|schools?|roofs?|beams?|footings?)\b/i;

/** "of a small drone", "for a gearbox that failed twice": the line names the thing worked on. */
const NAMED_OBJECT = /\b(?:of|on|for|from|at)\s+(?:(?:a|an|the|our|my|their|two|three)\s+)?(?!(?:various|different|all|many|several|multiple|other|new)\b)[a-z][\w-]+\s+(?!(?:projects?|activit(?:y|ies)|works?|tasks?|things|technologies|tools|skills|concepts?)\b)[a-z][\w-]+/i;
/** "Supported phishing investigations by checking sender domains": the second half says what was done. */
const SUPPORTED_BY_DOING = /\bby\s+(?!improv|optimi|enhanc|leverag|utili|help|assist|support|work|learn|be)[a-z]+ing\s+(?:[\w-]+\s+)?[\w-]+/i;
const VAGUE_MEASURE = /\b(?:accura\w+|efficien\w+|productiv\w+|performance|quality|satisfaction|precision|success|reliab\w+)\b/i;
const SHORT_CLAIM = 16;
const MECHANISM = /\b(?:by|after|through)\s+(?!improv|optimi|enhanc|leverag|utili|implement)[a-z]+ing\s+(?:[\w-]+\s+){1,}[\w-]+/i;
/** "through composite indexing", "using lazy loading": a named way of working. A tool's name alone ("using total station") is not. */
const NAMED_METHOD = /\b(?:through|via|using|with|by)\s+(?!improv|optimi|enhanc|leverag|utili|implement|better|good|effective|machine\s+learning|deep\s+learning)[a-z][\w-]+\s+(?!learning|engineering|programming)[a-z]+ing\b/i;
const VAGUE_MECHANISM = /\b(?:best\s+practices|various|innovative|advanced|cutting|efficient(?:ly)?|modern\s+tech\w*)\b/i;
const PERCENT = /\d\s?(?:%|percent|per\s+cent)/i;
/** Work told in the present, and what the thing built does: "Look after 14 servers", "Reads an email header and checks SPF". */
const PRESENT_WORK =
  /^(?:look\s+after|take\s+care\s+of|set\s+up|carry\s+out|roll\s+out|answer|raise|close|patch|back\s+up|coordinate|reads?|works|stores?|saves|sends?|finds?|lists?|lets|gives|keeps|takes|turns|warns|alerts|filters|sorts|searches|predicts|classifies|converts|calculates|compares|checks|syncs|supports|allows|generates|scans|suggests|recommends|detects|draws|plays|runs|uses)\b(?=(?:\s+\S+){3,})/i;
/** "Schedule 40 pipelines", "Tune the slow queries": a verb in the present, with what it is done to. "Test cases for login" and "Schedule of deliveries" are nouns. */
const VERB_ON_THING = /^([A-Za-z][a-z]{2,})\s+(?:and\s+[a-z]{3,}\s+)?(?:the|a|an|our|all|each|every|new|existing|daily|weekly|monthly|internal|customer|production|\d[\d,.]*|[A-Z][A-Za-z+#.]+\s+(?!and\b)\w+|(?!cases?\b|plans?\b|documents?\b|scripts?\b|reports?\b|engineers?\b|managers?\b|teams?\b|tools?\b|systems?\b|process(?:es)?\b)[a-z]+s)\s+\S/;
const NOUN_FIRST = /^(?:project|product|system|software|support|sales|change|release|report|data|test|design|web|network|service|cloud|security|business|process|quality|access|code|log|process|label|profile|route|trace|update|upgrade)$/i;
const MORE_VERBS = /^(?:schedule|rotate|refresh|publish|clean|load|extract|label|annotate|enforce|trace|profile|restore|archive|sync|merge|refactor|secure|harden|route|mock|simulate|benchmark|measure|forecast|reconcile|log|process|escalate|renew|upgrade|update|guide|resolve|answer|review)$/i;
function doesNow(line: string): boolean {
  const verb = VERB_ON_THING.exec(line)?.[1];
  if (!verb || /(?:ed|ing|s)$/i.test(verb)) return false;
  return (isActionVerbToken(verb) || MORE_VERBS.test(verb)) && (!NOUN_FIRST.test(verb) || /^\S+\s+(?:the|a|an|our|all|each|every|\d)/i.test(line));
}
const KNOWS_ONLY = /^(?:good|basic|strong|sound|working|excellent|thorough)\s+(?:knowledge|understanding|command|skills?)\b/i;
const STARTS_WITH_VERB = /^(?:[a-z]+ly\s+)?([A-Za-z-]+)/;

const BLAND_VERB = /^(?:handled|did|made|managed|maintained|performed|prepared|created|completed|carried\s+out|took\s+care\s+of|looked\s+after|used)\b/i;
const SAYS_NOTHING = /^(?:works?|jobs?|reports?|drawings?|documents?|documentation|activit(?:y|ies)|tasks?|operations?|projects?|coding|programs?|programming|sheets?|files?|things|related|basic|daily|various|different|all|some|the|a|an|and|in|on|with|using|for|of|by)$/;
const ENDS_IN_WORK = /\b(?:works?|jobs?|activities|tasks|operations)$/i;
const BARE_WORDS = 6;
/** "Handled Tally work", "Made reports in Excel": a bland verb, a tool's name and nothing else. "Modelled a house in Revit" is short, not bare. */
export function isBare(raw: string): boolean {
  const line = raw.trim().replace(/[.;,\s]+$/, '');
  const words = line.split(/\s+/);
  if (!BLAND_VERB.test(line) || words.length > BARE_WORDS || /\d/.test(line)) return false;
  if (words.length <= 4 && ENDS_IN_WORK.test(line)) return true;
  // A name with a capital in it is the tool.
  return line.replace(BLAND_VERB, '').trim().split(/\s+/).every((w) => /[A-Z]/.test(w) || SAYS_NOTHING.test(w));
}

/** "Made weekly sales reports", "Wrote a report": a few words that name a kind of paper. */
const PLAIN_VERB = /^(?:made|wrote|gave|did|prepared|created|presented|shared|handled|managed|completed|submitted)\b/i;
const FEW_WORDS = 5;
/** A kind of paper or picture, with no word on what it was about: "did patient counselling on inhalers" is short, and still says it. */
const PLAIN_THING = /\b(?:reports?|charts?|graphs?|presentations?|slides|documents?|documentation|sheets?|notes|projects?|assignments?|tasks?|it)(?:\s+in\s+(?:the\s+)?(?:class|college|office))?$/i;
const saysLittle = (line: string): boolean => {
  const words = line.replace(/[.;,\s]+$/, '').split(/\s+/);
  return PLAIN_VERB.test(line) && PLAIN_THING.test(words.join(' ')) && words.length <= FEW_WORDS && !/\d/.test(line) && !words.slice(1).some((w) => /[A-Z]/.test(w));
};
/** "various UI improvements", "many features using latest technologies": it says there was more than one thing, and names none. */
export const NAMES_NONE = /\b(?:various|many|several|multiple|different|all\s+kinds\s+of)\s+(?:[\w/-]+\s+){0,2}(?:improvements?|features?|tasks?|activit(?:y|ies)|modules?|functionalit(?:y|ies)|things|works?|projects?|technologies|tools|issues|changes|operations)\b|\b(?:latest|modern|new|cutting[\s-]edge)\s+technolog(?:y|ies)\b|\b(?:tasks?|work)\s+(?:as\s+)?(?:assigned|given|allotted)\b/i;

const NEAR_WORK = /^[\s\-*•▪●◦·>–]*(?:i\s+)?(?:(?:was|am|have\s+been|been)\s+)?(?:actively\s+|closely\s+|mainly\s+|also\s+)?(?:responsible\s+for|worked\s+(?:closely\s+)?(?:on|with)|working\s+on|work\s+on|involved\s+(?:in|with)|engaged\s+in|participat(?:ed|ing)\s+in|(?:a\s+)?part\s+of|associated\s+with)\b/i;
/** "Responsible for writing test cases", "Worked on building the login page": what was done comes right after. Being "involved in" it may be anyone's work. */
const THEN_THE_ACT = /\b(?:responsible\s+for|work(?:ed|ing)?\s+on)\s+(?:the\s+)?(?:[a-z]+ly\s+)?(?!ensur|interact|coordinat|participat|assist|help|learn|support|work|involv|understand|gain|train(?:ing)\s+(?:on|in))[a-z]{2,}ing\s+(?!and\b|activit|work\b|team\b)\S+\s+\S+/i;
/** The line puts the person near the work and never says what they did in it. */
export const onlyNearWork = (line: string): boolean => NEAR_WORK.test(line) && !THEN_THE_ACT.test(line) && !readBullet(line).shown.includes('did');

/** "Solved 420 problems on LeetCode", "Codeforces rating 1650": practice that is worth naming, not a project. */
const PRACTICE_SITE = /\b(?:leet\s?code|code\s?forces|code\s?chef|hacker\s?rank|hacker\s?earth|geeks\s?for\s?geeks|gfg|at\s?coder|coding\s?ninjas|inter[vw]iew\s?bit)\b/i;
const BUILT_FOR_IT = /\b(?:built|developed|created|designed|made|wrote|scrap\w+|clone|extension|bot|plugin|dashboard|tracker)\b/i;
export const isCodingPractice = (line: string): boolean => PRACTICE_SITE.test(line) && !BUILT_FOR_IT.test(line);

const READ = new Map<string, BulletProof>();
const READ_MAX = 2000;
const MAX_CHARS = 500;
/** Asked of the same line by the quality checks, the projects and the rewrites, so the answer is kept. */
/** "Troubleshoot firewall incidents", "Solve problems with ...": the act is named, only not in the past tense. */
const BASE_VERB = /^(?:troubleshoot|solve|resolve|analy[sz]e|configure|administer|implement|integrate|automate|migrate|optimi[sz]e|document|investigate|coordinate|supervise|schedule|provide|create|execute|perform|conduct|ensure|identify|verify|validate|generate|publish|escalate|evaluate|improve|reduce|deliver|define|gather|collect|interact|communicate|convert|debug|patch|upgrade|back\s?up|restore|secure|audit|assign|organi[sz]e|estimate|negotiate|present|report|translate|write|code|script)\s+(?!of\b|for\b|and\s+\w+\s+(?:skills?|abilities)\b)[a-z]/i;

export function readBullet(raw: string): BulletProof {
  let known = READ.get(raw);
  if (!known) {
    if (READ.size >= READ_MAX) READ.clear();
    // "with great team work", "using latest technologies": filler says nothing, so it shows nothing (owner report, 24 Dec 2026).
    READ.set(raw, (known = judge(withoutFiller(raw), NAMES_NONE.test(raw))));
  }
  return known;
}

function judge(raw: string, namesNone = false): BulletProof {
  const line = raw.slice(0, MAX_CHARS).replace(/^[\s\-*•▪●◦·>–]+/, '').trim();
  // "Used by 40+ clients" is a plain count, not a big claim.
  const plainly = line.replace(/\b(\d{1,3})\s?\+/g, '$1');
  const f = substanceFeatures(plainly);
  // "Cut false fraud flags by 35% by adding rule versioning" says what was done to get there.
  const says = !VAGUE_MECHANISM.test(line) && (MECHANISM.test(line) || (NAMED_METHOD.test(line) && !VAGUE_MEASURE.test(line)));
  const claims = !says && (f.uplift > 0 || f.extreme > 0 || (PERCENT.test(line) && VAGUE_MEASURE.test(line)));
  const bareNumber = (claims && line.split(/\s+/).length <= SHORT_CLAIM && !showsItsNumber(line) && !showsResult(line)) || (claims && readSubstance(plainly).claimOnly);
  const hidden = HIDES_ACTION.test(line);
  const opener = STARTS_WITH_VERB.exec(line)?.[1] ?? '';
  const shown = new Set<ProofPart>();
  // "Crash rate dropped from 2.1% to 0.4%": a result, with nobody doing anything yet.
  const resultOnly = PLAIN_RESULT.test(line) && !/\b(?:after|by|through)\s+[a-z]+ing\b/i.test(line);
  // "Worked on a team that built X": the action is there, further in.
  if (resultOnly) shown.delete('did');
  else if (!hidden ? !KNOWS_ONLY.test(line) && (saysWhatWasDone(line) || isActionVerbToken(opener) || PAST_ACTION.test(line) || /^(?:rewrote|reset|redrew|rebuilt|undid|overhauled)\b/i.test(line) || PRESENT_WORK.test(line) || BASE_VERB.test(line) || doesNow(line) || /^(?:installation|commissioning|maintenance|calibration|preparation|testing|design|development|configuration|administration)\s+of\b/i.test(line)) : SUPPORTED_BY_DOING.test(line) || /^used\s.+?\bto\s+(?!learn|know|study|understand|get)[a-z]+/i.test(line) || /\b(?:and|then|to|where\s+i|which\s+i)\s+(?:\w+\s+)?(?:built|made|wrote|drew|fixed|designed|tested|prepared|checked|found|cleaned|repaired|modelled|measured|ran|did|planned|build|make|write|draw|fix|design|test|prepare|check|repair|model|measure|run|plan)\b/i.test(line)) shown.add('did');
  if (scanSkillMentions(line, undefined, { keepBrandTails: true }).length > 0 || STANDARD.test(line) || HOW.test(line)) shown.add('how');
  const noPercent = line.replace(/\d[\d.,]*\s?(?:%|percent|per\s+cent)/gi, ' ');
  if (COUNTED.test(noPercent) || FOR_WHOM.test(line) || HOW_OFTEN.test(line) || f.units > 0 || f.realPlace > 0 || (!hidden && NAMED_OBJECT.test(line))) shown.add('scope');
  if (STANDARD.test(line) || CHECKED.test(line)) shown.add('check');
  if (!bareNumber && (showsResult(line) || f.troubleFixed > 0 || f.beforeAfter > 0 || CAME_OF_IT.test(line) || MADE_SOMETHING.test(line))) shown.add('outcome');
  // "Made reports in Excel": a kind of thing, not a thing that was made.
  if (shown.has('outcome') && !shown.has('scope') && isBare(line) && !CAME_OF_IT.test(line)) shown.delete('outcome');
  const parts = PROOF_PARTS.filter((p) => shown.has(p));
  // "Worked on vehicle testing" names three things and still never says what was done.
  // Naming none of the "various" things is fine in a line that goes on to show a check or a result.
  const thin = saysLittle(line) || (namesNone && !shown.has('check') && !/\d/.test(line));
  const clear = !bareNumber && !thin && parts.length >= CLEAR_PARTS && !(hidden && !shown.has('did'));
  return {
    shown: parts,
    missing: PROOF_PARTS.filter((p) => !shown.has(p)),
    bareNumber,
    clear,
    // Two of the five is halfway, unless it is a few bare words or never says what the person did.
    score: bareNumber ? 0.1 : clear ? 1 : parts.length >= 2 ? (thin || isBare(line) || !shown.has('did') ? 0.4 : 0.6) : parts.length === 1 ? 0.25 : 0,
  };
}

const LANGUAGE = /\b(?:english|hindi|telugu|tamil|kannada|malayalam|marathi|bengali|gujarati|punjabi|odia|oriya|urdu|assamese|konkani|maithili|sanskrit|french|german|japanese|spanish)\b/gi;
const ABOUT_PERSON =
  /^(?:hi|hello)\b|^i\s+(?:like|love|enjoy|want|wish|believe|promise|speak|grew\s+up|can\s+(?:travel|join|shift|relocate|swim|speak))\b|^my\s+(?:aim|goal|objective|dream|father|mother|family|hobb\w+|strengths?|weakness|weak\s+area)\b|^(?:career\s+)?objective\b|\b(?:passport|notice\s+period|(?:ready|willing|open)\s+to\s+(?:relocate|shift|travel)|marital\s+status|unmarried|date\s+of\s+birth|expected\s+(?:salary|ctc)|(?:hereby|i)\s+declare|references?\s+(?:will|available|on\s+request))\b|\b(?:hard[\s-]?working|team\s+player|quick\s+learner|self[\s-]motivated|natural\s+leader|perfectionist|go[\s-]getter|result[\s-]oriented|highly\s+(?:skilled|motivated)\s+\w+)\b/i;
/** Languages, hobbies, aims and declarations: about the person, not a piece of work. */
/** "I am a hard worker", but not "I am doing motor connection" or "I am site supervisor, I check levels". */
const I_AM = /^i\s+am\s+(?!(?!searching|looking|seeking|willing)\w+ing\b)/i;
const DOES_WORK = /\bi\s+(?!am\b|can\b|will\b|have\b|like\b|love\b|want\b)[a-z]+\b/i;
export const isAboutPerson = (line: string): boolean => ABOUT_PERSON.test(line) || isLanguageList(line) || (I_AM.test(line) && !DOES_WORK.test(line.slice(2)));
/** "Punjabi and Hindi well, English I write better": little is left once the languages are out. "Hindi to English translation, 40 pages" is work. */
const LANGUAGE_LIST_REST = 8;
function isLanguageList(line: string): boolean {
  if ((line.match(LANGUAGE)?.length ?? 0) < 2 || /\d|translat|taught|teach/i.test(line) || PAST_ACTION.test(line)) return false;
  return (line.replace(LANGUAGE, ' ').match(/[a-z]{2,}/gi)?.length ?? 0) <= LANGUAGE_LIST_REST;
}

const TITLE_OR_STACK = /^[^.]{2,70}\s*[|]\s*[^.]{2,80}$|^(?:tools?|tech(?:nolog(?:y|ies))?(?:\s+(?:stack|used))?|stack|environment|duration|period|role|designation|organi[sz]ation|company|client|location|project|title|team\s+size|guide)\s*[:|-]/i;
const MIN_WORDS = 4;
const MIN_BULLET_WORDS = 3;
/** Enough lines for any resume; a very long document is not read twice over. */
const MAX_LINES = 80;
const CONTACT = /@|\bhttps?:|\bwww\.|linkedin\.com|github\.com\/\w+\s*$|\+?\d[\d\s-]{8,}\d/i;

const LONG_ENOUGH_TO_WRAP = 60;
const ENDS = /[.!?]$/;
/** The row stops mid-phrase, so a capital on the next one ("using / Python and SQL") is not a new employer. */
const RUNS_ON = /(?:[,&/(-]|\b(?:and|or|with|in|using|for|to|of|the|a|an|by|on|from|via|at|into|between|per))$/i;

/** A PDF breaks one bullet over two or three rows. They are one thing the person did, so they are read as one. */
export function joinWrapped(lines: readonly ReadLine[]): ReadLine[] {
  const out: ReadLine[] = [];
  for (const raw of lines) {
    // Joined earlier with the indent still inside it; in a line with no bullet, wide gaps mean table columns.
    const l = raw.bullet && /\s{2,}/.test(raw.line) ? { ...raw, line: raw.line.replace(/\s{2,}/g, ' ') } : raw;
    const last = out[out.length - 1];
    const sameEntry = last && !l.bullet && last.sec === l.sec && last.line.length >= LONG_ENOUGH_TO_WRAP && (last.kind !== 'listed' || Boolean(last.bullet));
    const goesOn = /^[a-z(&]/.test(l.line) || (Boolean(last?.bullet) && (RUNS_ON.test(last.line) || ENDS.test(l.line)));
    const itsOwn = () => TITLE_OR_STACK.test(l.line) || CONTACT.test(l.line) || Boolean(readSpan(l.line, new Date())?.start);
    if (sameEntry && goesOn && !itsOwn() && last.line.length + l.line.length < MAX_CHARS) out[out.length - 1] = { ...last, line: `${last.line} ${l.line}`, kind: last.kind === 'listed' ? l.kind : last.kind };
    else out.push(l);
  }
  return out;
}

/** The lines under jobs and projects that tell of work: not titles, dates, employers or tool lists. */
const WORK_OF = new WeakMap<readonly ReadLine[], ReadLine[]>();
export function workBullets(lines: readonly ReadLine[]): ReadLine[] {
  let known = WORK_OF.get(lines);
  if (!known) WORK_OF.set(lines, (known = findWork(lines)));
  return known;
}

function findWork(lines: readonly ReadLine[]): ReadLine[] {
  return joinWrapped(lines).filter(({ line: full, ...l }) => {
    // The start of a line says what kind it is.
    const line = full.slice(0, MAX_CHARS);
    if (l.kind === 'listed' || l.section === 'achievements' || line.split(/\s+/).length < (l.bullet ? (PAST_ACTION.test(line) || PLAIN_VERB.test(line) ? 2 : MIN_BULLET_WORDS) : MIN_WORDS) || TITLE_OR_STACK.test(line) || isAboutPerson(line)) return false;
    if (CONTACT.test(line) || (l.section === 'header' && !saysWhatWasDone(line)) || /\s{4,}/.test(line)) return false;
    if (l.bullet) return true;
    const header = line.length < 110 && !saysWhatWasDone(line) && !HIDES_ACTION.test(line);
    return !header && !(line.length < 90 && readSpan(line, new Date())?.start);
  }).slice(0, MAX_LINES);
}

/** A heading is short; a longer line above the work is part of the story. */
const HEADING_WORDS = 14;

/** Everything short that is not a work line: headline, degrees, job and project headings. */
export function aboutPerson(lines: readonly ReadLine[]): string {
  const work = new Set(workBullets(lines).map((l) => l.line));
  return joinWrapped(lines).filter((l) => !work.has(l.line) && l.section !== 'skills' && l.line.split(/\s+/).length <= HEADING_WORDS).map((l) => l.line).join('\n');
}

/** The job or project heading each work line sits under: "Site Engineer, Sri Constructions". */
export function headingsOf(lines: readonly ReadLine[]): Map<string, string> {
  const work = new Set(workBullets(lines).map((l) => l.line));
  const out = new Map<string, string>();
  let heading: string[] = [];
  let sec: number | undefined;
  let below = false;
  for (const l of joinWrapped(lines)) {
    if (l.sec !== sec) {
      heading = [];
      sec = l.sec;
      below = false;
    }
    if (work.has(l.line)) {
      if (!out.has(l.line)) out.set(l.line, heading.join('\n'));
      below = true;
    } else if (l.bullet && below) {
      // A bullet too short to be work ("UI fixes") still belongs to the job above it.
      continue;
    } else {
      if (below) heading = [];
      below = false;
      if (l.line.split(/\s+/).length <= HEADING_WORDS) heading.push(l.line);
    }
  }
  return out;
}

/** Lines with a result anyone can see: a before and after, a checked count, something delivered or solved. */
export const showsOutcome = (p: BulletProof): boolean => p.shown.includes('outcome') || (p.shown.includes('check') && p.shown.includes('scope'));
