// ============================================================
// ATS Resume Roaster V6 — a draft for one weak line (owner request, 24 Dec 2026).
// The draft is the person's own words, with filler taken out and a blank for each missing part, at most three.
// Lines with a number in software, data and business work follow Google's X-Y-Z order (what, measured by, by doing);
// every other line follows did, how, for whom, checked, result. Questions use the line's own words.
// Nothing is added that the person did not write: only blanks, and the joining words that hold them.
// ============================================================

import type { FieldProof } from '../../../config/fieldProof';
import type { BulletProof } from './bulletProof';
import { HIDES_ACTION, PEOPLE, PLAIN_RESULT, type DraftPart, type DraftSlot, type LineDraft } from './joinAnswer';

export const MAX_BLANKS = 3;

/** Words that say nothing a recruiter can check. Taking them out keeps every fact. */
const FILLER: ReadonlyArray<RegExp> = [
  /\b(?:successfully|effectively|efficiently|actively|diligently|sincerely)\s+/gi,
  /\s*\bwith\s+(?:great|good|excellent|strong)\s+team\s?work\b/gi,
  /\s*\b(?:using|with)\s+(?:the\s+)?(?:latest|modern|new|various|advanced|cutting[\s-]edge)\s+(?:technolog(?:y|ies)|tools|tech)\b/gi,
  /\s*\bwith\s+(?:many|various|several|lots\s+of|a\s+lot\s+of)\s+(?:features|functionalities|functions)\b/gi,
  /\s*\band\s+(?:other|related|misc\w*)\s+(?:tasks|works?|duties|activities)(?:\s+(?:assigned|given)\s+(?:by|to)\s+[^,.;]+)?/gi,
  /,?\s*\betc\.?(?=\s|$)/gi,
  /\b(?:various|different|several|multiple|numerous)\s+/gi,
];
export function withoutFiller(line: string): string {
  let t = line.trim().replace(/^[\s\-*•▪●◦·>–]+/, '');
  for (const f of FILLER) t = t.replace(f, ' ');
  t = t.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/[.;,\s]+$/, '').trim();
  return t.split(/\s+/).length >= 2 ? t : line.trim().replace(/[.;\s]+$/, '');
}

const STOP = /^(?:using|with|on|in|for|at|by|to|of|through|via|from|and|or|as|under|during|into|across|within|while|which|that|so)$/i;
const DET = /^(?:the|a|an|our|my|their|its|this|that|these|those|some|all|each|every)\s+/i;
const OPENER = /^(?:[a-z]+ly\s+)?[A-Za-z][a-z]+(?:ed|t)?\b\s*/;
const MAX_OBJECT_WORDS = 4;
const VERB_THEN_THING = /^[a-z]+\s+(?:the|a|an|our|my|their|its|this|that|these|those|some|all|each|every)\s+/;
/** "backend development", "deployment": an activity, not a thing you can build or test. */
const ACTIVITY = /(?:ment|ing|ion|ance|ence|ysis)$/i;

/** "Worked on APIs using Node.js" -> "APIs"; "Improved performance by 40%" -> "performance". */
export function objectOf(text: string, verbGone: boolean): string {
  let rest = (verbGone ? text : text.replace(OPENER, '')).replace(/^to\s+/i, '');
  // "fill the hourly production board": a verb, then the thing.
  if (VERB_THEN_THING.test(rest)) rest = rest.replace(/^[a-z]+\s+/i, '');
  rest = rest.replace(DET, '');
  const words: string[] = [];
  for (const w of rest.split(/\s+/)) {
    const bare = w.replace(/[,;:.]+$/, '');
    if (!bare || STOP.test(bare) || /\d/.test(bare)) break;
    words.push(bare);
    if (w !== bare || words.length >= MAX_OBJECT_WORDS) break;
  }
  const obj = words.join(' ');
  return /^[a-z]/i.test(obj) && !/^(?:it|them|work|works|things?|stuff|tasks?|project\s+work)$/i.test(obj) ? obj : '';
}
const theOf = (obj: string) => (/^[A-Z]{2,}|^[A-Z][a-z]+[A-Z]/.test(obj) ? `the ${obj}` : `the ${obj.charAt(0).toLowerCase()}${obj.slice(1)}`);

/** "How did you test it?" -> "How did you test the APIs?" The field's question, about this line's own thing. */
export function aboutThis(ask: string, obj: string): string {
  if (!obj || ACTIVITY.test(obj) || /\bdo\s+(?:it|them)\b/i.test(ask)) return ask;
  return ask.replace(/\b(it|them)\b(?=(?:\s+(?:now|with|on|for|to|in|first|before|after|was\s+right|were\s+right|worked|was\s+being\s+followed))?\s*[?,])/, theOf(obj));
}

const STRONG_NUMBER = /~?\d[\d.,]*\s?(?:%|percent|per\s+cent|x\b|times\b)/i;
const NUMBER = /\b(?:by|to|of|from)?\s*~?\d[\d.,]*\s?(?:%|percent|per\s+cent|x\b|times\b|k\b|lakh|crore)?/i;
/** Work that is usually told as a result, a measure and a method. */
const XYZ_SECTORS = new Set(['software', 'data', 'security', 'infrastructure', 'business', 'sales_marketing', 'finance']);
const WHICH: Record<string, string> = {
  software: 'which page, API or query',
  data: 'which report, model or dataset',
  security: 'which system or alert',
  infrastructure: 'which server or service',
  business: 'which product, team or process',
  sales_marketing: 'which campaign, product or region',
  finance: 'which account, report or client',
  mechanical: 'which machine, line or part',
  automation: 'which machine, line or part',
  aerospace: 'which part, rig or test',
  construction: 'which site, structure or activity',
  architecture: 'which building or drawing set',
  electrical: 'which panel, feeder or machine',
  electronics: 'which board, circuit or test',
  process_industry: 'which unit, batch or product',
  life_science: 'which assay, sample or batch',
  healthcare: 'which ward, test or patients',
  education: 'which class or students',
  agriculture: 'which crop, plot or farmers',
  hospitality: 'which outlet, shift or guests',
  trades: 'which job, machine or site',
  design_media: 'which design, page or campaign',
};
const WHICH_HINT: Record<string, string> = {
  software: 'the order search API',
  data: 'the weekly sales forecast',
  security: 'the login alert rules',
  infrastructure: 'the build server',
  business: 'returns at the Pune store',
  sales_marketing: 'the Diwali email campaign',
  finance: 'the vendor payments report',
  mechanical: 'the gearbox housing line',
  automation: 'the bottle filling line',
  construction: 'the third-floor slab',
  electrical: 'the main LT panel',
  electronics: 'the motor driver board',
  process_industry: 'the evaporator section',
  healthcare: 'the dialysis unit',
  education: 'my Class 9 maths section',
};
const CHANGED_HINT: Record<string, string> = {
  software: 'adding an index to the orders query',
  data: 'removing duplicate rows before training',
  security: 'tuning the rule that fired on test traffic',
  infrastructure: 'moving the build cache to a shared disk',
  business: 'calling the oldest pending orders first',
  sales_marketing: 'sending the offer to past buyers only',
  finance: 'matching the bank lines to invoices each week',
};
const MEASURED_HINT: Record<string, string> = {
  software: 'average page load, before and after, over a week',
  data: 'accuracy on 2,000 held-back rows',
  sales_marketing: 'orders per week, before and after',
  business: 'orders handled per day, before and after',
  finance: 'days taken to close the month',
};

/** A thing measured that does not say which page, line or product it was. */
const VAGUE_MEASURE = /^(?:the\s+)?(?:overall\s+)?(?:performance|efficiency|productivity|speed|quality|accuracy|output|sales|revenue|engagement|results?|growth|process|operations?|response\s+time|load\s+time)$/i;
const MEASURE_WORD = /\b(?:performance|speed|accuracy|efficiency|quality|response|load|latency|throughput|uptime|time)\b/i;
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const LABEL: Record<DraftPart, string> = {
  did: 'what you did yourself',
  how: 'the tool or method',
  scope: 'for whom, or how much',
  check: 'how you checked it',
  outcome: 'what changed after',
};
/** The order a reader expects to hear them in. */
const NATURAL: readonly DraftPart[] = ['how', 'scope', 'check', 'outcome'];
const JOINS_DIRECTLY = /^(?:using|for|on|in|with|at|through|under|by|to)$/;

/** The topic up to where it turns into detail: "the die maintenance team", not "the die maintenance team on a deep". */
const shortTopic = (t: string) => {
  const out: string[] = [];
  for (const w of t.split(/\s+/)) {
    const bare = w.replace(/[,;:.]+$/, '');
    if (out.length >= 2 && (STOP.test(bare) || out.length >= 6)) break;
    out.push(bare);
    if (w !== bare) break;
  }
  return out.join(' ');
};
/** "..., found critical clearing time 0.22 s", "and solved one span by hand": the person's action comes later in the line. */
const LATER_ACTION = /\b(?:found|got|solved|built|made|wrote|ran|drew|fixed|tested|measured|checked|designed|prepared|calculated|compared|cut|took|repaired|replaced|traced|logged|counted|marked)\b/i;
/** "A senior is using the array", "Students look at it daily": someone else is doing something, so it is a result. */
const OWN_SUBJECT = /^(?:a|an|the|my|one|two|three|\w+s)\s+(?:[\w-]+\s+){0,4}(?:is|are|was|were|look|looks|take|takes|use|uses)\b/i;
/** Past about 18 words a line reads better with the blanks as a sentence of their own. */
const LONG_LINE = 18;
const NEAR_WORDS = /^(?:(?:an?\s+)?(?:extensive|good|hands[\s-]on|practical|basic|first[\s-]hand|industrial|industry)\s+)?(?:exposure|knowledge|experience|understanding|insights?|overview)\s+(?:to|of|in|into|on)\s+/i;
/** A line that opens on a verb after "Learned to", "Helped": the action is named, if softly. */
const STARTS_WITH_VERB = /^(?:to\s+)?[a-z]+\s+(?:the|a|an|our|my|their|its|this|that|these|those|some|all|each|every|how)\b/;
/** Only for words every line uses ("Crash rate", "Doctors"); a project's own name keeps its capital. */
const lowerTopic = (t: string) => (/^(?:[A-Z][a-z]+)(?=[\s,]|$)/.test(t) && (PLAIN_RESULT.test(t) || PEOPLE.test(t) || /^(?:The|A|An|My|Our)\b/.test(t)) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

export interface DraftInput {
  line: string;
  /** The line as the rewrite starts from it: own words, perhaps reordered. */
  base: string;
  proof: BulletProof;
  field: FieldProof;
  /** Parts to ask about, most useful first. */
  order: readonly DraftPart[];
  /** The resume's own kind of work, used when the line alone does not say: decides X-Y-Z and the "which" blank only. */
  sectorHint?: string;
  /** The line opens with the tools it was made in: "Kotlin and Jetpack Compose; tourists pick a time". */
  opensWithTools?: 'only' | 'then more';
}

/** Builds the draft, or nothing when the line has nothing to add. */
export function draftFor({ base, proof, field, order, sectorHint, opensWithTools }: DraftInput): LineDraft {
  const clean = withoutFiller(base);
  const slots: DraftSlot[] = [];
  const parts: Array<string | number> = [];
  const add = (s: DraftSlot) => (slots.push(s), slots.length - 1);
  const sector = field.id === 'any' && sectorHint ? sectorHint : field.sector;
  const xyz = XYZ_SECTORS.has(sector);

  // 1. The action. A line that only says it was near the work gets a blank for what the person did.
  let body = clean;
  let verbGone = false;
  const hides = HIDES_ACTION.exec(clean);
  if (!proof.shown.includes('did')) {
    // "Gained exposure to the assembly line": the opener and "exposure to" both only say the person was near.
    const raw = (hides ? clean.slice(hides[0].length).trim() : clean).replace(NEAR_WORDS, '');
    const withWhom = Boolean(hides && /\bwith$/i.test(hides[0].trim()));
    const topic = raw.replace(/^\s*(?:the|a|an|in|on|with|of|for|to)\s+/i, '').trim();
    if (topic.length > 2 && !OWN_SUBJECT.test(raw) && !/^to\s/i.test(raw) && !STARTS_WITH_VERB.test(raw) && !LATER_ACTION.test(raw)) {
      const resultFirst = !hides && PLAIN_RESULT.test(topic);
      const people = !withWhom && PEOPLE.test(topic);
      body = opensWithTools === 'only' ? ` with ${topic}` : resultFirst ? `; ${lowerTopic(topic)}` : withWhom ? ` with ${raw.replace(/^with\s+/i, '')}` : ` ${people ? lowerTopic(topic) : topic}`;
      verbGone = true;
      parts.push(
        add({ part: 'did', ask: opensWithTools || /^[A-Z]\w+s\s+[a-z]+\s+(?:with|in|on|through|using|for)\b/.test(topic) ? 'What did you do yourself here?' : `What did you do yourself in ${theOrNot(shortTopic(topic))}?`, lead: '', label: LABEL.did, hint: field.did, fallback: hides ? hides[0].trim() : '', ...(people ? { tail: ' with' } : {}) })
      );
    }
  }
  let obj = objectOf(verbGone ? body.trim() : clean, verbGone);

  // 2. A number with nothing behind it: what it measures, how it was measured, and what was done to get it.
  if (proof.bareNumber) {
    const numMatch = STRONG_NUMBER.exec(body) ?? NUMBER.exec(body);
    const num = numMatch?.[0].trim().replace(/^(?:by|to|of|from)\s+/i, '') ?? '';
    // "Achieved 99.99% reliability": the thing measured comes after the number.
    if (!obj && numMatch) obj = objectOf(body.slice(numMatch.index + numMatch[0].length).trim(), true);
    const at = body.search(/\s(?:by|to)\s+~?\d/i);
    const which: DraftSlot = { part: 'scope', ask: `${upper(WHICH[sector] ?? 'which part of the work')} ${num ? `does the ${num} refer to` : 'was it'}?`, lead: MEASURE_WORD.test(obj) && at >= 0 ? 'of' : 'for', label: WHICH[sector] ?? 'which part of the work', hint: WHICH_HINT[sector] ?? field.parts.scope.hint };
    // "99.99% reliability", "30% fuel economy" already say what was measured; "performance by 40%" does not.
    if (!VAGUE_MEASURE.test(obj) && obj) parts.push(body);
    else if (at >= 0) parts.push(body.slice(0, at), ' ', add(which), body.slice(at));
    else parts.push(body, ' ', add(which));
    const measured = xyz
      ? { ask: `What did you measure to get ${num || 'this number'}, and compared with what?`, lead: 'measured by', label: 'what you measured, before and after', hint: MEASURED_HINT[sector] ?? field.parts.check.hint }
      : { ask: `Where does ${num || 'this number'} come from? ${aboutThis(field.parts.check.ask, obj)}`, lead: field.parts.check.lead, label: LABEL.check, hint: field.parts.check.hint };
    parts.push(', ', add({ part: 'check', ...measured }));
    if (slots.length < MAX_BLANKS && !proof.shown.includes('how'))
      parts.push(', ', add({ part: 'how', ask: `What did you change to get ${num || 'this'}?`, lead: 'by', label: 'what you changed', hint: CHANGED_HINT[sector] ?? field.did }));
    return { parts, slots };
  }

  // 3. Any other weak line: a blank for each missing part, the most useful first, told in the usual order.
  parts.push(body);
  const room = MAX_BLANKS - slots.length;
  // "Used by the NSS unit": the unit is not what was made, so the question says "it".
  const unsure = !!opensWithTools || /^\w+(?:ed|en)\s+by\b/i.test(clean) || (verbGone && /^\w+s\s+[a-z]+\s+(?:with|in|on|through|using|for)\b/i.test(body.trim()));
  const pick = order.filter((p) => p !== 'did' && proof.missing.includes(p)).slice(0, room);
  const long = body.split(/\s+/).length > LONG_LINE || /[;:]/.test(body.replace(/^;\s*/, ''));
  for (const [i, p] of NATURAL.filter((x) => pick.includes(x as DraftPart)).entries()) {
    const f = field.parts[p as Exclude<DraftPart, 'did'>];
    parts.push(long && i === 0 ? '. ' : JOINS_DIRECTLY.test(f.lead) ? ' ' : ', ', add({ part: p, ask: aboutThis(f.ask, unsure ? '' : obj), lead: f.lead, label: LABEL[p], hint: f.hint }));
  }
  return { parts, slots };
}

function theOrNot(t: string): string {
  return /^(?:the|a|an|my|our|their|this|that)\b/i.test(t) || /^[A-Z][a-z]/.test(t) ? lowerTopic(t) : `the ${t}`;
}
