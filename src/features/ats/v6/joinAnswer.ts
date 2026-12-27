// ============================================================
// ATS Resume Roaster V6 — joins a person's answer to their own line, word for word. No engine import: the report
// page uses this file directly.
// ============================================================

/** Openers that say you were near the work, not what you did in it. */
export const HIDES_ACTION =
  /^(?:(?:i\s+)?(?:was\s+)?(?:responsible\s+for|worked\s+(?:on|with|in|at|under|as\s+part)|work(?:ing)?\s+on|involved\s+in|part\s+of|participat(?:ed|ing)\s+in|engaged\s+in|exposure\s+to|knowledge\s+(?:of|in)|familiar\s+with|understanding\s+of|learn(?:t|ed)\s+(?:about|how)?|gained|got\s+(?:exposure|experience|knowledge)|helped?|helping|assist(?:ed|ing)|support(?:ed|ing)|used|utili[sz]ed|duties\s+includ\w*|hands[\s-]on|associated\s+with|deal(?:t|ing)\s+with|looking\s+after|job\s+(?:was|role))\b|(?:various|different|all|daily|day[\s-]to[\s-]day)\s+\w+\s+(?:work|activities|tasks|operations)\b)/i;

const tidy = (t: string) => t.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
const EVERYDAY_START = /^(?:A|An|The|My|Our|We|I|It|They|By|With|Using|From|Two|Three|Four|Five|Six|About|Around|Hand|Manual|Each|Every|All|Used|Measuring|Checking|Comparing|Testing|Timing|Counting|Before|After|[A-Z][a-z]+ed)\b/;
const lowerFirst = (a: string) => (EVERYDAY_START.test(a) && !/^I\b/.test(a) ? a.charAt(0).toLowerCase() + a.slice(1) : a);
const upperFirst = (a: string) => a.charAt(0).toUpperCase() + a.slice(1);

/** "Assisted doctors in ICU": the topic is who, not what. */
export const PEOPLE = /^(?:the\s+|a\s+|my\s+|our\s+)?(?:senior|junior)?\s*(?:doctors?|nurses?|teachers?|students?|engineers?|customers?|clients?|patients?|team|staff|manager|guide|seniors?|technicians?|farmers?|guests?)\b(?=\s*$|\s+(?:in|on|at|of|for|with|to|during|and)\b)/i;

/** The lead that means "what did you do yourself": the topic stays, and the person's own action follows it. */
export const DID_LEAD = ':';
/** The line opens with the result, so the person's action goes in front of it. */
export const RESULT_LEAD = ';';
export const PLAIN_RESULT = /^(?:(?:Build|Load|Query|Page|Error)(?=s?\s+(?:times?|speeds?|sizes?|rates?|errors?|failures?|fell|dropped|went|came|took|now|on|reduced|cut)\b)|Crash|Response|Sales|Attendance|Downtime|Scrap|Rejection|Waste|Wastage|Yield|Cost|Costs|Time|Output|Complaints|Cycle|Fuel|Power|Pass|Defect|Defects)\b/;

const JOINS_DIRECTLY = /^(?:using|for|on|in|with|following|at|through|under|over|by)$/;
/** "Compared it with the old bill", "reduced the waste": a sentence of their own. "Published test data" is not one. */
const OWN_CHECK = /^(?:checked|tested|compared|measured|matched|verified|counted|weighed|asked|showed|took|made|did|ran|tried|called|visited)\s+(?!by\b)/i;
const OWN_VERB = /^(?:[a-z]{2,}ed|made|wrote|built|drew|cut|found|gave|got|kept|ran|sent|set|took|saw|did|won|sold)\s+(?:the|a|an|my|our|it|them|this|that|all|each|every|two|three|four|five|\d+)\b/i;

/** Joins the person's own answer to their own line. */
export function withAnswer(line: string, lead: string, answer: string): string {
  let a = answer.trim().replace(/^(?:i|we)\s+(?=[a-z])/i, '').replace(/[.;,\s]+$/, '');
  if (!a) return line;
  const base = line.replace(/[.;,:\s]+$/, '');
  if (lead === DID_LEAD) {
    // "Responsible for quantity surveying" + "measured 40 columns" -> "Quantity surveying: measured 40 columns".
    const topic = base.replace(HIDES_ACTION, '').replace(/^\s*(?:the|a|an|in|on|with|of|for|to)\s+/i, '').trim();
    if (PEOPLE.test(topic)) return tidy(`${upperFirst(a)} with ${topic.charAt(0).toLowerCase()}${topic.slice(1)}`);
    const did = /^[A-Z][a-z]+\b/.test(a) ? a.charAt(0).toLowerCase() + a.slice(1) : a;
    return tidy(topic.length > 2 ? `${upperFirst(topic)}: ${did}` : upperFirst(a));
  }
  if (lead === RESULT_LEAD) return tidy(`${upperFirst(a)}; ${PLAIN_RESULT.test(base) ? base.charAt(0).toLowerCase() + base.slice(1) : base}`);
  if (a.toLowerCase().startsWith(`${lead.toLowerCase()} `)) a = a.slice(lead.length + 1);
  const own = a.split(/\s/)[0].toLowerCase();
  if (lead === 'using' && own === 'used') a = a.slice(5);
  // They began with their own verb: "checked it with the drawings", "reduced the waste". Their sentence stands.
  else if (own === lead.split(' ')[0].toLowerCase()) return tidy(`${base}, ${a.charAt(0).toLowerCase()}${a.slice(1)}`);
  else if (OWN_CHECK.test(a) || (OWN_VERB.test(a) && !/\b(?:was|it)$/.test(lead))) return tidy(`${base}, and ${a.charAt(0).toLowerCase()}${a.slice(1)}`);
  const joiner = JOINS_DIRECTLY.test(lead) ? ' ' : ', ';
  return tidy(`${base}${joiner}${lead} ${lowerFirst(a)}`);
}

// ------------------------------------------------------------
// A draft line: the person's own words with a blank for each part the line does not say (owner request, 24 Dec 2026).
// Only the person fills a blank. A blank left empty drops out with its joining words, so nothing is ever invented.
// ------------------------------------------------------------

export type DraftPart = 'did' | 'how' | 'scope' | 'check' | 'outcome';
export interface DraftSlot {
  part: DraftPart;
  /** The question, in the line's own words where it can be. */
  ask: string;
  /** Joins the answer to the line: "using", "for", "measured by". Empty for the opening verb. */
  lead: string;
  /** What goes in the blank, shown as [label] in the draft. */
  label: string;
  /** An example answer from the line's own kind of work, shown only in the empty box. */
  hint: string;
  /** The person's own words the blank replaces, kept when it is left empty ("Worked on"). */
  fallback?: string;
  /** Joining words that go after an answer only ("Checked BP" + " with" + " doctors in ICU"). */
  tail?: string;
}
/** Text pieces and blanks in reading order; a number is an index into `slots`. */
export interface LineDraft {
  parts: Array<string | number>;
  slots: DraftSlot[];
}

const sameStart = (a: string, lead: string) => lead && a.toLowerCase().startsWith(`${lead.toLowerCase()} `);
function cleanJoin(t: string): string {
  return upperFirst(
    t
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.;:])/g, '$1')
      .replace(/([,;])\s*(?=[,;.]|$)/g, '')
      .replace(/^[\s,;:]+/, '')
      .replace(/([.]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
      .trim()
  );
}

/** The draft with the person's answers in it. `blanks: 'show'` keeps [label] for an empty blank; 'drop' removes it. */
export function fillDraft(d: LineDraft, answers: readonly string[] = [], blanks: 'show' | 'drop' = 'drop'): string {
  const filled = d.parts.map((piece): string | null => {
    if (typeof piece === 'string') return piece;
    const slot = d.slots[piece];
    let a = (answers[piece] ?? '').trim().replace(/[.;,\s]+$/, '');
    if (a && slot.part !== 'did') a = a.replace(/^(?:i|we)\s+(?=[a-z])/i, '');
    if (!a) return blanks === 'show' ? `${slot.lead ? `${slot.lead} ` : ''}[${slot.label}]` : slot.fallback || null;
    if (slot.part === 'did') return a.replace(/^(?:i|we)\s+(?=[a-z])/i, '') + (slot.tail ?? '');
    if (sameStart(a, slot.lead)) return a.charAt(0).toLowerCase() + a.slice(1);
    return `${slot.lead ? `${slot.lead} ` : ''}${lowerFirst(a)}`;
  });
  // A blank that drops out takes the joining mark before it (", " or ". ") with it.
  const out: string[] = [];
  filled.forEach((x, i) => {
    if (x !== null) return void out.push(x);
    const prev = out.length - 1;
    if (prev >= 0 && i > 0 && typeof d.parts[i - 1] === 'string' && /^[\s,.;]+$/.test(out[prev])) out.pop();
  });
  return cleanJoin(out.join('').replace(/,\s*,/g, ','));
}

/** True when the draft would say something the original line does not. */
export const draftChanges = (original: string, d: LineDraft): boolean => d.slots.length > 0 || norm(fillDraft(d)) !== norm(original);
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
