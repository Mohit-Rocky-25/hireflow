// ============================================================
// ATS Resume Roaster V6 — the years of experience a post asks of the candidate.
// "A construction company with 25 years of experience" speaks about the company, "Fresher or 1 year" asks for
// nothing, and "excluding training period" is a rule of its own. Each number is read with the words before it.
// ============================================================

import { FRESHER_ROLE_MAX_YEARS } from '../../../config/experienceRules';
import { isNonRequirementYearsLine } from '../engine/seniorityMatcher';

export interface YearsAsk {
  /** Smallest number of years that meets the post; 0 when freshers may apply. */
  min: number;
  max: number | null;
  quote: string;
  /** "in site supervision", "Java": the work the years should be in, in the post's words. */
  field: string | null;
  /** Nice to have, never a condition. */
  preferred: boolean;
}

export interface YearsReading {
  ask: YearsAsk | null;
  /** For people starting out: freshers named, at most a year asked, or no years asked and no senior title. */
  fresherRole: boolean;
  openToFreshers: boolean;
  /** The post says internships count. */
  internshipsCount: boolean;
  /** The post says training, apprenticeship or internships do not count. */
  trainingExcluded: boolean;
  /** A public-sector post, where training periods are often left out by the advert's own rules. */
  government: boolean;
}

const WORDS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUM = String.raw`(?:\d{1,2}(?:\.\d{1,2})?|zero|one|two|three|four|five|six|seven|eight|nine|ten)`;
const toNumber = (t: string): number => WORDS[t.toLowerCase()] ?? parseFloat(t);

const SPAN = new RegExp(
  String.raw`(?<![\d.])(${NUM})\s*(?:\(\s*\w{1,6}\s*\)\s*)?(?:\+|plus)?\s*(?:(?:years?|yrs?|months?)\s*)?(?:(?:[-\u2013\u2014]|\bto\b|\bor\b)\s*(${NUM})\s*(?:\+)?\s*)?\+?\s*-?(years?|yrs?|months?)\b\.?['\u2019]?`,
  'gi'
);

/** Words that make the number the company's own age or record. */
const COMPANY = /\b(?:we\s+(?:are|have|bring|offer|carry)|we['\u2019](?:re|ve)|our\s+(?:\w+\s+)?(?:team|company|firm|founders?|leadership|clients?|group|organi[sz]ation|engineers|experts?|people|promoters?|directors?)|(?:the|a|an)\s+(?:[\w-]+\s+){0,5}(?:company|firm|group|organi[sz]ation|manufacturer|builders?|developer\s+group|hospital|school|college|institute|brand|studio|consultancy|consultants|business|start-?up|leader|producer|exporter|supplier|agency|bank|trust)|(?:pvt|private|ltd|limited|llp|inc|industries|enterprises|constructions?|infra(?:structure)?|technologies|solutions|group)\.?\s+(?:is|has|was|brings?|have)|legacy|heritage|established|founded|incorporated|since\s+(?:19|20)\d{2}|collective(?:ly)?|combined|track\s+record|(?:backed|built|led)\s+(?:by|on|over))\b/gi;
/** Words that make it a condition for the candidate. */
const ASKED = /\b(?:require[sd]?|requirements?|required|must|should|need(?:s|ed)?|seek(?:s|ing)?|looking\s+for|hiring|wants?|wanted|candidates?|applicants?|you(?:r|['\u2019]?(?:ll|ve|re))?|minimum|min\.?|at\s*least|atleast|eligib\w+|qualifications?|graduates?|degree|diploma|freshers?|engineers?|developers?|analysts?|managers?|executives?|teachers?|nurses?|pharmacists?|accountants?|supervisors?|technicians?|designers?|architects?|operators?|officers?|associates?|consultants?|specialists?|someone|person|professionals?|exp(?:erience)?\s*(?:required|needed|level|range)?\s*[:\u2013-]|b\.?\s?tech|b\.?\s?e|mbbs|mba)\b/gi;
/** "with over 30 years of experience in infrastructure, we build roads". */
const COMPANY_AFTER = /^[^.;]{0,90}\b(?:we\s+(?:are|have|build|offer|provide|deliver|serve|make|design|help|specialise|specialize)|our\s+(?:company|team|clients?|group)|the\s+company|is\s+(?:a|one\s+of)\b)/i;
const COMPANY_TAIL = /^\s*(?:old\b|of\s+(?:legacy|heritage|history|excellence|existence|operations?|trust|presence|service)\b|in\s+(?:the\s+)?(?:business|market)\b|track\s+record|legacy|young\b)/i;
const SENTENCE_END = /(?<!\b(?:pvt|ltd|inc|co|no|yrs?|exp|min|sr|jr))[.!?;]\s/gi;
/** "Experience: 4 - 6 Years": a field of the post, whoever it spoke about before. */
const LABELLED = /\bexp(?:erience|\.)?\s*(?:required|needed|range|level)?\s*[:\u2013-]+\s*$/i;
const STUDIED_AT = /\bfrom\s+(?:an?\s+|the\s+|any\s+)?(?:[\w-]+\s+){0,4}?(?:school|college|institut\w+|universit\w+)(?:\s*(?:or|\/|,|and)\s*(?:school|college|institut\w+|universit\w+))*/gi;
const MOST_ASKED_YEARS = 14;

const EXPERIENCE_NEAR = /\b(?:exp(?:erience)?|exposure|background|tenure|worked|working|hands[\s-]?on)\b/i;
/** "8+ yrs in software development", "4+ years building web apps". */
const YEARS_DOING = /\d\s*\+?\s*(?:years?|yrs?)\s+(?:in|as|(?:building|developing|designing|working|maintaining|managing|running|leading|teaching|nursing|selling|handling))\b/i;
/** "Quality Engineer (1-3 yrs).", "needs a systems engineer, 2 to 6 years.": a range closing a phrase is an ask. */
const RANGE_ALONE = /[,(\u2013\u2014-]\s*$/;
const ENDS_HERE = /^\s*(?:[).;,]|$|[A-Z])/;
/** "One to three years, or strong own projects", "or a thesis with validation". */
const OTHER_PROOF = /\byears?\b[^.;]{0,40}\bor\s+(?:(?:a|an|one|two|strong|good|own|real|equivalent|relevant|published|validated)\s+)*(?:projects?|thesis|apps?|portfolio|open[\s-]source|internships?|research)\b/i;
const BARE_ASK = /^(?:[-*\u2022]\s*)?(?:(?:work|total|relevant|required|minimum|min)\s+)*(?:exp(?:erience)?|years?)?\s*(?:required|needed|level)?\s*[:\u2013-]?\s*(?:minimum\s+|min\.?\s+|at\s*least\s+)?[\d.]+\s*\+?\s*(?:(?:-|\u2013|to)\s*[\d.]+\s*\+?\s*)?(?:years?|yrs?)\.?\s*(?:\(.*\))?$/i;

const FRESHER = /\bfreshers?\b|\brecent\s+(?:graduates?|pass\s?outs?)\b|\bnew\s+grad(?:uate)?s?\b|\bfresh\s+(?:[\w.]+\s+)?(?:graduates?|post\s?graduates?|engineers?|pass\s?outs?|diploma)\b|\bno\s+(?:prior\s+|previous\s+|work\s+)?experience\s+(?:is\s+)?(?:needed|required|necessary)\b|\bexperience\s+(?:is\s+)?not\s+(?:needed|required|necessary|mandatory|compulsory)\b/i;
const NOT_FRESHERS = /\b(?:not\s+(?:for|open\s+to|suitable\s+for)\s+freshers?|no\s+freshers?|freshers?\s+(?:(?:please\s+)?(?:excuse|do\s+not|don['\u2019]?t|need\s+not|should\s+not|cannot|can\s?not|are\s+not|will\s+not|not)))\b/i;
const FRESHER_TITLE = /\b(?:fresher|trainee|intern(?:ship)?|entry[\s-]level|campus|graduate\s+(?:engineer|apprentice|program(?:me)?)|apprentice|junior|walk[\s-]?in\s+for\s+freshers?|class\s+of\s+20\d{2}|20\d{2}\s+(?:batch|pass\s?outs?|graduates?))\b/i;
/** A post that names no years is read as open to people starting out, unless its title says otherwise. */
const SENIOR_TITLE = /\b(?:senior|sr\.?|lead|principal|staff\s+(?:engineer|software)|head|chief|director|manager|vice\s+president|vp|expert|specialist\s+(?:ii|iii|iv)|(?:engineer|developer|analyst)\s+(?:ii|iii|iv|[234]))\b/i;
const INTERNSHIPS_COUNT = /\b(?:including|incl\.?|counting|or|and\/or|\/)\s*(?:relevant\s+)?internships?\b|\binternships?\s+(?:\w+\s+){0,3}(?:count|counts|counted|considered|included|accepted|or\s+(?:\d|one|two|work|experience|project))|\binternship\s+experience\b/i;
const TRAINING_EXCLUDED = /\b(?:training|trainee|apprentice(?:ship)?|internships?|teaching|articleship|probation)\b[^.;]{0,80}\b(?:not\s+(?:be\s+)?(?:count\w*|consider\w*|treat\w*|includ\w*)|excluded|will\s+not)\b|\b(?:excluding|exclusive\s+of|other\s+than|apart\s+from)\s+(?:the\s+)?(?:any\s+)?(?:training|internships?|apprentice\w*|trainee|articleship|probation)\b/i;
const FULL_TIME_ONLY = /\b(?:post[\s-]?qualification|full[\s-]?time)\s+(?:work(?:ing)?\s+|professional\s+|relevant\s+|industry\s+)*experience\b/i;
const GOVERNMENT = /\b(?:public\s+sector|government\s+of\s+(?:india|\w+)|govt\.?|ministry\s+of|advt\.?\s*no|advertisement\s+no|p\.?s\.?u\.?s?\b|cpse|maharatna|navratna|miniratna|powergrid|power\s+grid\s+corporation|ntpc|ongc|bhel|gail|iocl|hpcl|bpcl|sail|nhpc|npcil|isro|drdo|barc|hal|bel|nhai|cpwd|pwd|aai|railways?|rrb|ssc|upsc|psc)\b/;
const GOVERNMENT_TEXT = /\b(?:public\s+sector\s+(?:undertaking|company)|government\s+of\s+(?:india|[A-Z]\w+)|ministry\s+of|advertisement\s+no|recruitment\s+(?:advertisement|notification))\b/i;
const PREFERRED = /\b(?:preferred|preferable|preferably|nice\s+to\s+have|a\s+plus|desirable|desired|ideally|good\s+to\s+have|added\s+advantage|an?\s+advantage|bonus)\b/i;

function lastMatchEnd(re: RegExp, text: string): number {
  let at = -1;
  for (const m of text.matchAll(re)) at = m.index! + m[0].length;
  return at;
}

/** The number is about the employer: "We are a firm with 25 years", "Our team brings 15+ years". */
function isAboutCompany(before: string, after: string, years: number): boolean {
  if (COMPANY_TAIL.test(after)) return true;
  // The sentence the number stands in decides. A degree "from a reputed college" is the candidate's own.
  const told = before.replace(STUDIED_AT, (t) => ' '.repeat(t.length));
  const own = told.slice(Math.max(0, lastMatchEnd(SENTENCE_END, told)));
  const settled = LABELLED.test(own) || lastMatchEnd(COMPANY, own) !== lastMatchEnd(ASKED, own);
  const where = settled ? own : told;
  const company = lastMatchEnd(COMPANY, where);
  const asked = LABELLED.test(own) ? where.length : lastMatchEnd(ASKED, where);
  if (company > asked) return true;
  if (asked === -1 && COMPANY_AFTER.test(after)) return true;
  // Nobody asks a candidate for 25 years without saying "minimum" or "required".
  return years > MOST_ASKED_YEARS && !/\b(?:minimum|min\.?|at\s*least|require[sd]?|must)\b/i.test(before);
}

const FIELD_AFTER = /^\s*(?:of\s+)?(?:[\w-]+\s+){0,4}?(?:exp(?:erience)?|exposure|background)\s+(?:in|with|on|as|using|of|at|within)\s+(?:an?\s+|the\s+)?([^.;()\n]{3,90})/i;
const FIELD_BEFORE_WORD = /^\s*(?:of\s+)?((?:[\w+#./&-]+\s+){1,5})(?:exp(?:erience)?|exposure|background)\b/i;
const FIELD_DIRECT = /^\s*(?:in|as|with)\s+(?:an?\s+|the\s+)?([^.;()\n]{3,90})/i;
const PLAIN_WORDS = /^(?:of|relevant|professional|work(?:ing)?|total|overall|industry|industrial|hands[\s-]?on|practical|prior|proven|solid|strong|full|time|full-time|similar|related|post|qualification|post-qualification|minimum|good|progressive|field|domain|same|role|roles|position|the|a|an|in|or|and|job|corporate|commercial|demonstrated|equivalent|this|area|capacity|core|any|background|every|relevant\/similar)$/i;

function fieldOf(after: string): string | null {
  const raw = FIELD_AFTER.exec(after)?.[1] ?? FIELD_BEFORE_WORD.exec(after)?.[1] ?? FIELD_DIRECT.exec(after)?.[1] ?? '';
  const text = (/^(?:at\s+least|from|\d|one|any)\b/i.test(raw) ? '' : raw).replace(/\s+(?:is|are|will|would|required|preferred|needed|desirable|mandatory|along|who|which)\b.*$/i, '').replace(/[,\s:-]+$/, '').trim();
  return text && text.split(/\s+/).some((w) => !PLAIN_WORDS.test(w.replace(/[,]/g, ''))) ? text : null;
}

const LONG_LINE = 160;
/** A post written as one paragraph is quoted by the sentence that gives the number. */
function sentenceAt(line: string, at: number): string {
  let from = 0;
  for (const m of line.matchAll(/[.!?;]\s+(?=[A-Z0-9])/g)) {
    if (m.index! >= at) return line.slice(from, m.index! + 1).trim();
    from = m.index! + m[0].length;
  }
  return line.slice(from).trim();
}

export interface AskLine { text: string; tag?: string }

export function readYearsAsk(jdText: string, tagged: readonly AskLine[] = []): YearsReading {
  const lines = jdText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tagOf = new Map(tagged.map((t) => [t.text.replace(/^[\s\-*\u2022]+/, '').trim(), t.tag]));
  const asks: YearsAsk[] = [];
  let openToFreshers = false;
  let zeroStart = false;
  for (const line of lines) {
    const fresherHere = FRESHER.test(line) && !NOT_FRESHERS.test(line);
    openToFreshers ||= fresherHere;
    for (const m of line.matchAll(SPAN)) {
      const months = /^m/i.test(m[3]);
      const a = toNumber(m[1]) / (months ? 12 : 1);
      const b = m[2] ? toNumber(m[2]) / (months ? 12 : 1) : null;
      const before = line.slice(0, m.index);
      const after = line.slice(m.index! + m[0].length);
      const rangeAlone = Boolean(m[2]) && !months && RANGE_ALONE.test(before) && ENDS_HERE.test(after) && !isNonRequirementYearsLine(line.slice(Math.max(0, m.index! - 40), m.index!));
      if (!rangeAlone && !EXPERIENCE_NEAR.test(line) && !BARE_ASK.test(line) && !(YEARS_DOING.test(line) && !isNonRequirementYearsLine(line))) continue;
      // A bond, a warranty or a degree's length on a line that also says "experience" stays out.
      if (!rangeAlone && !/^\s*(?:of\s+)?(?:[\w+#./&,-]+\s+){0,6}(?:exp|experience|exposure|background)\b/i.test(after) && !/\bexp(?:erience)?\b[^.;]{0,40}$/i.test(before) && !BARE_ASK.test(line) && (isNonRequirementYearsLine(line) || !/^\s*(?:in|as|with|post|full|building|developing|designing|working|maintaining|managing|running|leading|teaching|nursing|selling|handling)\b/i.test(after))) continue;
      if (/\b(?:course|degree|programme?|bachelor\w*|diploma|bond|agreement|warranty)\s*(?:of|\(|:)?\s*$/i.test(before)) continue;
      if (isAboutCompany(before, after, a)) continue;
      const upTo = /\b(?:up\s*to|upto|less\s+than|under|below|maximum|max\.?|within)\s*(?:of\s+)?$/i.test(before);
      const low = upTo ? 0 : a;
      if (low === 0) { zeroStart = true; continue; }
      const alternative = fresherHere || OTHER_PROOF.test(line.slice(m.index!)) || (INTERNSHIPS_COUNT.test(line) && /\binternships?\s+or\b/i.test(line));
      const whole = line.replace(/^[\s\-*\u2022]+/, '');
      const quote = whole.length > LONG_LINE ? sentenceAt(line, m.index!) : whole;
      // "Immediate joiners are preferred" further down the same paragraph says nothing about the years.
      const beside = line.slice(Math.max(0, m.index! - 70), m.index! + m[0].length + 90).split(/(?<=[a-z0-9)])[.;]\s/).find((t) => t.includes(m[0].trim())) ?? quote;
      const preferred = PREFERRED.test(quote.length > LONG_LINE ? beside : quote) || tagOf.get(whole) === 'preferred';
      asks.push({ min: alternative ? 0 : low, max: b, quote, field: fieldOf(after), preferred });
    }
  }
  const firm = asks.filter((x) => !x.preferred);
  const pool = firm.length > 0 ? firm : asks;
  // The overall ask, not "1+ year with Kafka": the widest one, and among equals the one with no field.
  const ask = [...pool].sort((x, y) => y.min - x.min || Number(Boolean(x.field)) - Number(Boolean(y.field)))[0] ?? null;
  const head = lines.slice(0, 3).join(' ');
  const senior = SENIOR_TITLE.test(lines.slice(0, 2).join(' ')) && !FRESHER_TITLE.test(lines[0] ?? '');
  const open = openToFreshers || zeroStart || asks.some((x) => x.min === 0);
  return {
    ask: ask && (ask.min === 0 || (open && firm.length <= 1)) ? { ...ask, min: 0 } : ask,
    openToFreshers: open,
    fresherRole: open || (ask ? ask.min <= FRESHER_ROLE_MAX_YEARS : !senior),
    internshipsCount: INTERNSHIPS_COUNT.test(jdText),
    trainingExcluded: TRAINING_EXCLUDED.test(jdText) || lines.some((l) => FULL_TIME_ONLY.test(l) && /\d/.test(l)),
    government: GOVERNMENT_TEXT.test(jdText) || GOVERNMENT.test(head),
  };
}
