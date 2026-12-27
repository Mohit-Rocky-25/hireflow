// ============================================================
// ATS Resume Roaster V6 — how much real work a line or a project shows.
// "Improved efficiency by 50%" says nothing until the line says what was measured, against what and how.
// "The bearing failed every 5 months; shaft voltage was 4 V; an earthing brush cut it to 0.3 V" says all of it.
// Only signs a reader can point at are used. Nothing here calls a claim false: it says what is not shown.
// ============================================================

import { SUBSTANCE_WEIGHTS } from '../../../config/evidenceSubstance';
import { scanSkillMentions } from '../engine/jdSpecification';

export type SubstancePart = 'purpose' | 'own_work' | 'depth' | 'checking' | 'result';

const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;

const TROUBLE = /\b(?:fail(?:ed|s|ing|ure)?|wrong|broke(?:n)?|crack(?:ed|s|ing)?|leak(?:ed|s|ing|age)?|drift(?:ed|s|ing)?|jamm?(?:ed|s|ing)?|stuck|blocked|block(?:ed|age)|burn(?:t|ed)|crash(?:ed|es|ing)?|reset(?:s|ting)?|noise|noisy|loose|worn|slipp?(?:ed|ing)|bent|overheat(?:ed|ing)?|too\s+(?:high|low|slow|hot|hard|small|big|much|late|weak|thin|soft|long)|stopp(?:ed|ing)|tripp(?:ed|ing)|spoil(?:ed|t|ing)?|lost|losing|missed|missing|mismatch|error\s+(?:was|came|of)|delay(?:ed)?|dead|died|shak(?:e|ing)|vibrat(?:ed|ing|ion)|complain(?:ed|ing|ts?)|bug|problem|mistake|dropp(?:ed|ing)|swing(?:ing)?|oscillat(?:ed|ing))\b/gi;
const CAUSE = /\b(?:because|the\s+(?:real\s+|main\s+)?cause|reason\s+was|caused\s+by|due\s+to|came\s+from|turned\s+out|traced|I\s+found|we\s+found|found\s+(?:that|the|a|it|by|one|two)|noticed|saw\s+that|so\s+(?:I|we|the|it|now|a|that)|since\s+(?:the|I|we|it)|it\s+was)\b/gi;
const FIX = /\b(?:chang(?:ed|ing)|add(?:ed|ing)|mov(?:ed|ing)|replac(?:ed|ing)|fix(?:ed|ing)|correct(?:ed|ing)|rais(?:ed|ing)|lower(?:ed|ing)|reduc(?:ed|ing)|cut|remov(?:ed|ing)|tighten(?:ed)?|solved|rewrote|redrew|re-?made|instead|after\s+(?:that|this|the|a|I|we|moving|adding|changing)|then|now)\b/gi;
const BEFORE_AFTER = /\b(?:from|was|of)\s+(?:about\s+|nearly\s+|around\s+)?[\d.,]+\s*%?\s*(?:[\w/%\u00b0]+\s+){0,5}(?:to|and\s+(?:now|after)|now)\s+(?:(?:about|nearly|around|only|just|under|below|over|less\s+than|more\s+than|roughly)\s+){0,2}[\d.,]+|\bagainst\s+[\d.,]+|\b(?:earlier|before|previously|first)\b[^.]{0,60}\d[^.]{0,80}\b(?:now|after|then|later)\b[^.]{0,30}\d|\bnow\s+(?:it\s+(?:is|takes)\s+)?(?:about\s+)?[\d.,]+|\b(?:fell|came|went|dropped|rose|down|up)\s+(?:down\s+|up\s+)?(?:from\s+[\d.,]+|to\s+[\d.,]+)|\bbrought\s+(?:it|this|them)\s+(?:down\s+)?to\s+[\d.,]+/gi;
const CHECK = /\b(?:compar(?:e|es|ed|ing|ison)|refined\s+the\s+mesh|check(?:ed|ing|s)?|verif(?:ied|y)|validat(?:ed|ion)|tested|test(?:s)?\s+(?:on|with|by|over|of)|measured|counted|weighed|timed|calibrated|cross-?check(?:ed)?|by\s+hand|hand\s+(?:calculation|calc|check)|repeat(?:ed|s)?|each\s+(?:test|run|sample|point|time)|runs?\b|trials?|samples?|within\s+[\d.]+|agree(?:d|s)?|match(?:ed|es|ing)?|against\s+(?:a|the|my|our|its|known)|blind|held[\s-]+(?:back|out)|(?:test|validation|unseen)\s+(?:split|set|data|images)|cross[\s-]?validation|kept\s+(?:aside|apart|out)|never\s+(?:seen|in\s+training)|seen\s+on\s+(?:a\s+|the\s+)?scope|asked\s+(?:him|her|them|the|two|three|five))\b/gi;
const LIMIT = /\b(?:still|not\s+(?:yet|proved|known|sure|tested|solved|useful|enough|worth|done|safe|perfect|good)|does\s+not|do\s+not|did\s+not|could\s+not|cannot|can\s?not|can't|don't|didn't|doesn't|couldn't|is\s+not|was\s+not|are\s+not|were\s+not|only\s+(?:when|if|on|in|for|one|two|\d+)|fails?\s+(?:when|in|on|if|after|at|for)|except|but\b|though|however|smaller\s+than|worse|slower|less\s+than\s+I|no\s+gain|never)\b/gi;
const SPAN = /\b\d+\s+(?:of|out\s+of)\s+(?:the\s+)?\d+\b|\b(?:\d[\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(?:[a-z-]+\s+){0,2}(?:days?|weeks?|months?|nights?|evenings?|shifts?|hours?|years?|seasons?|runs?|trials?|samples?|tests?|cycles?|times|pieces?|boards?|users?|students?|people|persons?|farmers?|houses?|readings?|points?|bars?|cubes?|batches|photos?|images?|frames|orders|records|rows|devices|brackets|joints|plates|shafts|specimens|motors|cells|panels|pumps|gauges|sensors|sites|parts|messages|requests|words|clips|rides?|trips?|games|bills|bottles|rounds?|pairs?|classmates|friends|families)\b/gi;
const REAL_PLACE = /\b(?:my\s+(?:uncle|father|mother|brother|sister|aunt|cousin|friend|neighbou?r|village|house|home|grand\w+|own|teacher|room|street|classmate|guide)|our\s+(?:hostel|college|village|lab|house|street|shop|home|library|canteen|mess|gym|club|team|department|kart|field|school|farm|colony|town|workshop|building)|uncle'?s|father'?s|mother'?s|farmers?|shop(?:keeper)?|canteen|hostel|temple|women'?s\s+group|neighbou?r|near\s+(?:my|our)|village|dairy|clinic|tailor|garage|bakery)\b/gi;
const FIRST = /\b(?:I|my|we|our|me|us)\b/g;
const UNITS = /\b\d[\d,.]*\s?(?:mm|cm|m|km|um|\u00b5m|nm|g|kg|mg|ml|l|litres?|litre|kv|mv|v|ma|ua|\u00b5a|a|w|kw|mw|hz|khz|mhz|ghz|db|dbm|n|kn|nm|mpa|kpa|bar|rpm|ms|us|ns|s|sec(?:onds?)?|min(?:utes?)?|degrees?|c|ppm|ntu|rupees|tonnes?|kwh|uf|nf|pf|ohms?)\b/gi;
const PERCENT = /\b\d[\d.,]*\s?(?:%|percent|per\s+cent)/gi;
const HYPE = /\b(?:revolutionary|spearhead\w*|pioneer\w*|champion(?:ed|ing)|invented|novel|perfect\w*|guaranteeing|military[\s-]grade|flagship|visionary|transform(?:ed|ing|ative)|expertly|disrupt\w+|next[\s-]?gen(?:eration)?|cutting[\s-]edge|state[\s-]of[\s-]the[\s-]art|world[\s-]class|intelligent|ai[\s-](?:powered|based|driven|enabled)|advanced|autonomous|comprehensive|enterprise[\s-]?(?:grade|level)?|premium|expert|innovative|futuristic|holistic|industry\s+4\.0|digital\s+twin|blockchain|self[\s-](?:learning|healing)|breakthrough|unmatched|exceptional|outperform\w*|superior|high[\s-](?:end|fidelity)|full(?:y)?\s+automat\w+|mission[\s-]critical)\b/gi;
const EXTREME = /\b(?:100\s?(?:%|percent)|99(?:\.\d+)?\s?(?:%|percent)|zero[\s-](?:\w+[\s-])?(?:errors?|defects?|failures?|downtime|emission\w*|accidents?|incidents?|loss(?:es)?|leakage|maintenance|latency|energy|waste|preservatives|false)|[2-9]\d{2,}\s?%|\d+x\b|\d+\s+times\s+(?:faster|better|higher|stronger|more)|\d[\d,.]*\s?\+?\s?(?:lakhs?|crores?|million|billion|tb)\b|\d{1,3}(?:,\d{2,3})*,000\s+(?:users|applications|devices|customers|nodes|hectares|people|suppliers|vehicles|homes)|all\s+(?:attacks?|conditions|cases|experiments|speeds)|entire\s+(?:city|plant|district|industrial|state)|better\s+than|(?:doubl|tripl|quadrupl)(?:ed|ing)|\d[\d,]*\s?\+|every\s+condition)(?=\W|$)/gi;
const UPLIFT = /\b(?:improv|increas|reduc|cut|boost|enhanc|sav|slash|optimi[sz]|decreas|lower|achiev|rais|grow|accelerat|minimi[sz]|maximi[sz])\w*\b[^.]{0,70}?\bby\s+(?:up\s+to\s+|over\s+|more\s+than\s+)?\d+\s?(?:%|percent)|\b\d+\s?(?:%|percent)\s+(?:higher|lower|faster|better|less|more|improvement|reduction|increase|saving|efficien\w+)/gi;
/** "2.3 lakh rows", "a public dataset (7,000 customers)": the size of what was worked on, which boasts of nothing. */
const DATA_SIZE = /\b\d[\d,.]*\s*(?:k|lakhs?|crores?|million|billion)?\s?\+?\s*(?:rows?|records|entries|images|photos|reviews|tweets|comments|samples|transactions|data\s?points|documents|articles|sentences)\b|\b(?:data\s?sets?|data|records)\s*\([^)]*\d[^)]*\)/gi;
const TAUGHT = /\b(?:as\s+(?:taught|per\s+the\s+(?:lab|manual|record)|given|shown)|tutorial|youtube|playlist|online\s+kit|kit|lab\s+(?:sheet|manual|record|experiment)|manual|udemy|course\s+(?:project|example)|from\s+(?:the\s+)?internet|record\s+book|downloaded|kaggle)\b/gi;
const REPORTED = /\b(?:is|are|was|were|has\s+been|have\s+been|can\s+be)\s+(?:then\s+|also\s+|successfully\s+)?(?:designed|developed|made|used|created|plotted|displayed|shown|simulated|analy[sz]ed|studied|selected|calculated|implemented|connected|stored|observed|obtained|discussed|assigned|meshed|modelled|modeled|applied|varied|prepared|found\s+(?:to|safe)|given|written|saved|sent|controlled|based)\b/gi;
const VERB = /\b(?!(?:need|speed|feed|embedded|advanced|based|limited)\b)(?:[a-z]{2,}ed|is|are|was|were|has|had|made|built|wrote|drew|ran|found|led|took|kept|set|cut|gave|did|got|put|came|went|fell|works?|runs?|reads?|shows?)\b/i;

export const SUBSTANCE_FEATURES = [
  'words', 'trouble', 'cause', 'fix', 'beforeAfter', 'check', 'limit', 'span', 'realPlace', 'firstPerson', 'units',
  'hype', 'extreme', 'uplift', 'barePercent', 'taught', 'reported', 'toolDensity', 'noVerb', 'troubleFixed', 'checkedResult',
] as const;
export type SubstanceFeature = (typeof SUBSTANCE_FEATURES)[number];

const BARE_USE = /^\s*(?:i\s+)?(?:used|using|worked\s+(?:on|with)|learnt|learned|hands[\s-]on(?:\s+(?:in|with|on))?)\s+(?:\S+\s*){1,4}\.?\s*$/i;
const SHORT_CLAIM_WORDS = 11;
const PROJECT_LINES = 14;
const PROJECT_LINE_CHARS = 600;
const toolCount = (text: string) => new Set(scanSkillMentions(text, undefined, { keepBrandTails: true }).map((m) => m.skill.id)).size;

const cap = (n: number, max: number) => Math.min(n, max) / max;

const FEATURES = new Map<string, Readonly<Record<SubstanceFeature, number>>>();
const FEATURES_MAX = 2000;

/** Several checks of one report ask this of the same line: the answer is kept. */
export function substanceFeatures(text: string): Readonly<Record<SubstanceFeature, number>> {
  let known = FEATURES.get(text);
  if (!known) {
    if (FEATURES.size >= FEATURES_MAX) FEATURES.clear();
    FEATURES.set(text, (known = readFeatures(text)));
  }
  return known;
}

function readFeatures(text: string): Record<SubstanceFeature, number> {
  const words = text.split(/\s+/).filter(Boolean).length;
  const trouble = count(text, TROUBLE);
  const cause = count(text, CAUSE);
  const fix = count(text, FIX);
  const beforeAfter = count(text, BEFORE_AFTER);
  const check = count(text, CHECK);
  const span = count(text, SPAN);
  const percent = count(text, PERCENT);
  const tools = toolCount(text);
  return {
    words: cap(Math.log2(1 + words), 7),
    trouble: cap(trouble, 3),
    cause: cap(cause, 3),
    fix: cap(fix, 3),
    beforeAfter: cap(beforeAfter, 2),
    check: cap(check, 4),
    limit: cap(count(text, LIMIT), 3),
    span: cap(span, 3),
    realPlace: cap(count(text, REAL_PLACE), 2),
    firstPerson: cap(count(text, FIRST), 3),
    units: cap(count(text, UNITS), 4),
    hype: cap(count(text, HYPE), 3),
    extreme: cap(count(text.replace(DATA_SIZE, ' '), EXTREME), 2),
    uplift: cap(count(text, UPLIFT), 2),
    barePercent: percent > 0 && beforeAfter === 0 && check === 0 ? 1 : 0,
    taught: cap(count(text, TAUGHT), 2),
    reported: cap(count(text, REPORTED), 4),
    toolDensity: words > 0 ? Math.min(1, (tools / words) * 5) : 0,
    noVerb: VERB.test(text) || FIRST.test(text) ? 0 : 1,
    troubleFixed: trouble > 0 && fix > 0 ? 1 : 0,
    checkedResult: check > 0 && (beforeAfter > 0 || span > 0) ? 1 : 0,
  };
}

const weigh = (f: Record<SubstanceFeature, number>, w: { bias: number; weights: Partial<Record<SubstanceFeature, number>> }) =>
  SUBSTANCE_FEATURES.reduce((sum, k) => sum + f[k] * (w.weights[k] ?? 0), w.bias);

export interface Substance {
  /** 0 (names and claims only) to 4 (a real problem, own work, checked, with a result). */
  level: number;
  /** Big words or big numbers with nothing that shows how they were reached. */
  claimOnly: boolean;
  /** The first things a reader would still ask. */
  notShown: SubstancePart[];
}

/**
 * A project and its lines. Each line is judged by itself, and the rest of the project can only help it: one
 * boast never takes credit from the lines around it, and adding a line never lowers a project.
 */
export function readProject(text: string): { level: number; claimOnly: (line: string) => boolean } {
  // A real project is a few lines. A page of text with no headings must not be re-read line by line.
  const lines = text.split('\n').slice(0, PROJECT_LINES).map((l) => l.slice(0, PROJECT_LINE_CHARS));
  text = lines.join('\n');
  let level = 0;
  for (let n = 1; n <= lines.length; n++) level = Math.max(level, readSubstance(lines.slice(0, n).join('\n')).level);
  const whole = substanceFeatures(text);
  const shown = whole.beforeAfter > 0 || whole.troubleFixed > 0;
  const claims = new Map(lines.map((l) => [l, readSubstance(l).claimOnly]));
  const says = lines.filter((l, i) => i > 0 || VERB.test(l));
  const onlyClaims = says.length > 0 && says.every((l) => claims.get(l));
  // A title stands or falls with what is written under it.
  const isTitle = (l: string) => l === lines[0] && lines.length > 1 && !VERB.test(l);
  return { level, claimOnly: (l) => !shown && (isTitle(l) ? onlyClaims : claims.get(l.slice(0, PROJECT_LINE_CHARS)) ?? false) };
}

export function readSubstance(text: string): Substance {
  const f = substanceFeatures(text);
  const level = Math.max(0, Math.min(4, weigh(f, SUBSTANCE_WEIGHTS.level)));
  // Marking honest work as an empty claim hurts a student more than missing a boast, so the line must say
  // something big ("zero errors", "world-class", "Improved efficiency by 50%." and no more) before its style counts.
  const bigClaim = f.extreme > 0 || count(text, HYPE) >= 2 || text.split('\n').some((l) => count(l, UPLIFT) > 0 && l.split(/\s+/).length <= SHORT_CLAIM_WORDS);
  const shownSomewhere = f.beforeAfter > 0 || f.troubleFixed > 0;
  // "Used SolidWorks", "Worked on ANSYS": the tool is named and nothing about the work is said.
  const bareUse = text.split('\n').filter((l) => BARE_USE.test(l)).length > 0 && text.split('\n').every((l, i) => BARE_USE.test(l) || (i === 0 && l.split(/\s+/).length <= 6 && !VERB.test(l)));
  const claimOnly = bareUse || (bigClaim && !shownSomewhere && weigh(f, SUBSTANCE_WEIGHTS.claimOnly) > SUBSTANCE_WEIGHTS.claimOnlyCut);
  const notShown: SubstancePart[] = [];
  if (f.checkedResult === 0 && f.check === 0) notShown.push('checking');
  if (f.beforeAfter === 0 && f.units === 0 && f.span === 0) notShown.push('result');
  if (f.trouble === 0 && f.realPlace === 0 && f.cause === 0) notShown.push('purpose');
  if (f.firstPerson === 0 && f.fix === 0) notShown.push('own_work');
  if (f.cause === 0 && f.fix === 0) notShown.push('depth');
  return { level, claimOnly, notShown };
}

/** The line's number says what was measured, against what, or how. Percentages with nothing behind them do not. */
export function showsItsNumber(text: string): boolean {
  const f = substanceFeatures(text);
  if (f.beforeAfter > 0 || f.checkedResult > 0) return true;
  const rest = text.replace(UPLIFT, ' ').replace(PERCENT, ' ').replace(EXTREME, ' ');
  return /\d/.test(rest) && f.extreme < 1;
}

const OTHER_PEOPLE = String.raw`(?:my\s+|our\s+|the\s+|a\s+|an\s+)?(?:friends?|senior\w*|guide|teacher|brother|sister|cousin|technicians?|vendors?|office|sir|others?|someone|agency|consultants?|contractor|supplier|staff|classmates?|partner|another\s+\w+|other\s+\w+)`;
const MADE = String.raw`(?:made|done|processed|designed|written|drawn|set\s+up|setup|tuned|built|prepared|handled|given|run|coded|programmed|modelled|installed)`;
const BY_OTHERS = new RegExp(String.raw`\b${MADE}\b[^.;,]{0,25}\bby\s+${OTHER_PEOPLE}\b|\bsetup\s+was\s+by\b|\b${OTHER_PEOPLE}\s+(?:made|did|wrote|handled|designed|processed|built|drew|coded|programmed)\b`, 'i');
const ONLY_WATCHED = /\bonly\s+(?:observ\w*|watch\w*|saw|seen|see)\b|^\s*(?:i\s+|we\s+|mostly\s+|only\s+)?(?:saw|seen|seeing|watched|watching|observed|observing|followed\s+(?:the\s+|our\s+|my\s+)?(?:senior\w*|technicians?|engineers?|doctors?|sir|guide|staff|team|rounds)|visited|attended)\b|\(\s*(?:seen|viewing|view\s+only|demo|observed|watched)[^)]*\)/i;

/** "Vocational training at an opencast mine, 4 weeks: observed drilling, blasting and loading". */
const WATCHED_LIST = /(?:[:;\u2013-]|\btraining\b[^:]{0,60}?|\bvisit\w*\b[^:]{0,60}?)\s*(?:observ(?:ed|ing)|watch(?:ed|ing)|saw|studied|learn(?:t|ed)\s+about|(?:got\s+|gained\s+)?(?:an?\s+)?(?:exposure|introduction|overview)\s+(?:to|of))\b(?![^:;]*\b(?:did|made|tested|prepared|worked|checked|measured|operated|assisted|helped|repaired|drew|wrote|ran|recorded|logged)\b[^:;]*$)/i;

/** "Board made in KiCad by my friend", "Watched the DCS panel": named at work, but not the candidate's doing. */
export function doneByOthers(line: string, start: number, end: number): boolean {
  if (WATCHED_LIST.test(line.slice(0, start))) return true;
  let from = Math.max(line.lastIndexOf('. ', start), line.lastIndexOf('; ', start), line.lastIndexOf(', ', start)) + 1;
  if (from < 0) from = 0;
  const stops = ['. ', '; ', ', '].map((x) => line.indexOf(x, end)).filter((i) => i >= 0);
  const clause = line.slice(from, stops.length ? Math.min(...stops) : line.length);
  if (/\b(?:with|helped|along\s+with)\s+(?:my|our|the|a)\b/i.test(clause)) return false;
  // "Watched the sessions and made a chat app": the second half is the candidate's own.
  return BY_OTHERS.test(clause) || (ONLY_WATCHED.test(clause) && !/\band\s+(?:then\s+)?(?:made|built|wrote|did|repaired|fixed|tested)\b/i.test(clause.slice(0, Math.max(0, end - from))));
}

/** A before and after, or a count that was checked: a result, whether or not it is a percentage. */
export function showsResult(text: string): boolean {
  if (!/\d/.test(text)) return false;
  const f = substanceFeatures(text);
  return f.beforeAfter > 0 || f.checkedResult > 0;
}

const FAULT_WORDS = /\b(?:uneven|scrap|rework|swapped|dirty|not\s+agree\w*|(?:values|readings|output|yield)\s+(?:were|was)\s+low|[\d.]+\s*mm\s+off)\b/i;
const FOUND_BAD = /\b(?:was|were|is)\s+(?:old|worn|dirty|loose|weak|half\s+empty|bent|bend|clogged|open|fixed\s+to|shared)\b/i;

/** "Bench and tester did not agree by 3 mV; both sites shared one ground line": a fault followed to its cause or cure. */
export function tracesFault(line: string): boolean {
  const trouble = count(line, TROUBLE) > 0 || FAULT_WORDS.test(line);
  return trouble && line.split(/\s+/).length >= 8 && (count(line, CAUSE) > 0 || count(line, FIX) > 0 || FOUND_BAD.test(line));
}
