// ============================================================
// ATS Resume Roaster V6 — rewrites that belong to the person and the field (owner decision, 24 Dec 2026).
// 1. A clear line is left alone. 2. A weak one is reworded with the person's own words and nothing else.
// 3. One question, the one that field would ask, and the answer is joined to the line as given.
// No percentage is ever suggested, and nothing is added that the person did not write.
// ============================================================

import type { AskPart } from '../../../config/fieldProof';
import { buildStructuredRewrite } from '../engine/bulletRewriter';
import type { SkillResult, WeakBulletRewrite } from '../engine/types';
import { isAboutPerson, isBare, NAMES_NONE, readBullet, type BulletProof } from './bulletProof';
import { fieldReader } from './fieldOfLine';
import { DID_LEAD, HIDES_ACTION, PLAIN_RESULT, RESULT_LEAD, draftChanges, fillDraft, withAnswer, type DraftPart } from './joinAnswer';
import { draftFor } from './lineDraft';
import { scanSkillMentions } from '../engine/jdSpecification';
import { isCsSkill } from './csPost';

/** As many lines as one AI request rewrites (REWRITE_LIMITS.lines). Half of real Indian resumes have more than six weak lines. */
export const MAX_REWRITES = 10;
const NEEDS_WORK = 0.6;

/** A course, a job heading, or the middle of a story: nothing there to reword or ask about. */
const COURSE = /\b(?:certificat\w+|certified|nptel|coursera|udemy|webinars?|(?:online|zoom|crash|short)\s+course|coursework)\b/i;
const STORY = /^(?:he|she|it|they|this|that|these|those|there|when|while|if|because|since|as|so|but|now|then|later|still|nobody|somebody|people|everyone|one\s+(?:of|day|time|person|operator)|no\s|none\b|a\s+(?:thing|complaint)|(?:my\s+)?(?:guide|senior|boss|sir)\s+(?:said|told|asked)|i\s+(?:have\s+never|still|never|thought|think|asked)|before|after\s+(?:this|that|one)|in\s+(?:my|our|the\s+present|first)\b|both|first\s+(?:day|month|week)|we\s+(?:did\s+not|didn't|thought|think)|the\s+(?:others?|result|reason|problem))\b|\?\s*$/i;
const JOB_HEADING = /^(?:[\w/&().+-]+\s+){0,4}(?:engineer|developer|analyst|officer|executive|manager|technician|assistant|supervisor|intern|trainee|apprentice|operator|designer|teacher|nurse)\b[^.]{0,80}\b(?:\d+\s+(?:months?|weeks?|years?)|(?:19|20)\d\d)\b/i;
/** Two sentences or more tell a story; a numbered title names a project. Neither is one line to reword. */
const SENTENCES = /\w{2}[.!?]\s+[A-Z][a-z]*\s+\w+\s+\w+/;
const NUMBERED_TITLE = /^\d{1,2}[.)]\s/;
const nothingToAsk = (line: string, p: BulletProof): boolean =>
  isAboutPerson(line) || SENTENCES.test(line) || NUMBERED_TITLE.test(line) || (!p.bareNumber && (STORY.test(line) || JOB_HEADING.test(line) || (COURSE.test(line) && !/\b(?:built|made|designed|developed|taught|wrote|prepared)\b/i.test(line))));

/** "Hostel mess app: React front end, Node.js API, PostgreSQL. 300 students book meals": a project named, then what it is,
 * how it was built and what came of it. Three parts shown besides the action is clear enough to leave alone. */
/** "Maharatna energy company, 6 weeks: ...": an internship's heading with its length, not a line of work. */
const ENTRY_WITH_LENGTH = /^[^:;]{3,60},\s*\d+\s*(?:weeks?|months?|years?)\b/i;
const NAMED_PROJECT = /^[A-Z][^:.;]{2,40}:\s+\S/;
const CLEAR_ENOUGH = 3;
/** "shows 9 kg less a day", "down from 19 to 4": a result with its own numbers. */
const MEASURED_CHANGE = /\b\d[\d.,]*\s*[a-z%]*\s+(?:less|more|fewer|faster|slower|lower|higher)\b|\b(?:from|down\s+(?:from|to)|up\s+(?:from|to))\s+\d/i;
const namedAndShown = (line: string, p: BulletProof): boolean =>
  NAMED_PROJECT.test(line) && !p.bareNumber && p.shown.filter((x) => x !== 'did').length + (MEASURED_CHANGE.test(line) && !p.shown.includes('outcome') ? 1 : 0) >= CLEAR_ENOUGH;

/** What to ask first: a check or a result says most, then size, then method. A bare few words first need their size. */
function partToAsk(p: BulletProof, line: string): AskPart {
  const order: AskPart[] = isBare(line) ? ['scope', 'how', 'check', 'outcome'] : p.shown.includes('how') ? ['check', 'outcome', 'scope', 'how'] : ['how', 'check', 'scope', 'outcome'];
  return order.find((x) => p.missing.includes(x)) ?? 'outcome';
}

/** Kept in its own small file so a page can join an answer without loading the engine. */
export { withAnswer };
const tidy = (t: string) => t.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();

const NAME: Record<AskPart, string> = {
  how: 'the tool or method',
  scope: 'the size, place or people',
  check: 'how you checked it',
  outcome: 'what came of it',
};

function whatIsWrong(line: string, p: BulletProof, part: AskPart): string[] {
  const out: string[] = [];
  if (p.bareNumber) out.push('The number stands alone: it does not say what was measured or against what. Say that, or leave the number out.');
  const none = p.clear || p.bareNumber ? null : NAMES_NONE.exec(line)?.[0];
  if (none) out.push(`It says "${none}" and names none of them.`);
  if (HIDES_ACTION.test(line)) out.push('It says you were near the work, not what you did in it.');
  else if (!p.bareNumber && !p.shown.includes('did')) out.push('It names the topic, not what you did.');
  else if (!p.bareNumber && !none) out.push(`It does not say ${NAME[part]}.`);
  return out;
}

const NO_BLANKS = /\s*\[using which tool\?[^\]]*\]/i;

/** "Worked with a senior analyst to tune 8 rules": the action is their own word, so it can open the line. */
function opensWithOwnVerb(line: string, text: string): boolean {
  const own = /\bto\s+([a-z]{3,})\b/i.exec(line)?.[1].toLowerCase().replace(/[ey]$/, '');
  return Boolean(own) && !text.includes('[') && text.toLowerCase().startsWith(own!);
}

const stem = (w: string) => w.toLowerCase().replace(/(?:ied|ying|ies|ing|ed|es|[eys])$/, '').replace(/([b-df-hj-np-tv-z])\1$/, '$1');
function opensInTheirWords(line: string, text: string): boolean {
  const first = /^[A-Za-z]+/.exec(text)?.[0];
  return !first || (line.match(/[A-Za-z]+/g) ?? []).some((w) => stem(w) === stem(first));
}

/** The same line with its pronoun and filler gone. A line that hides the action stays as it is unless it names the verb itself. */
function reworded(line: string, skillResults: SkillResult[]): { text: string; swaps: WeakBulletRewrite['keywordSwaps'] } {
  if (HIDES_ACTION.test(line)) {
    const s = buildStructuredRewrite(line, { hasMetric: true, skillResults });
    const text = tidy(s.structuredRewrite.replace(NO_BLANKS, ''));
    return opensWithOwnVerb(line, text) ? { text, swaps: s.keywordSwaps } : { text: tidy(line), swaps: [] };
  }
  const s = buildStructuredRewrite(line, { hasMetric: true, skillResults });
  const text = tidy(s.structuredRewrite.replace(NO_BLANKS, ''));
  // "Handled frontend tasks" is not "Built frontend tasks": the first verb stays theirs.
  return /\[|^Contributed\b/.test(text) || !opensInTheirWords(line, text) ? { text: tidy(line), swaps: s.keywordSwaps } : { text, swaps: s.keywordSwaps };
}

/** The title and tools above a line, without contact lines and "Responsibilities:". */
const NOT_A_TITLE = /https?:|www\.|@|\bemail\s+me\b|^\W*(?:my\s+role|(?:key\s+)?(?:roles?\s*(?:&|and|\/)\s*)?responsibilit\w+)\W*$/i;
function withTitle(heading: string | undefined): { heading?: string } {
  const title = (heading ?? '').split('\n').map((l) => l.trim()).filter((l) => l && !NOT_A_TITLE.test(l)).join('\n').slice(0, 400);
  return title ? { heading: title } : {};
}

const once = <T>(make: () => T): (() => T) => {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
};

/**
 * The line tells what the product is, or is a field of a form: "Synopsis: ...", "This project is used to ...", "Status: Completed".
 * Blanks around it make no sentence a person would write, so it gets no draft. The check "Lines that say what you did" names it.
 */
const ABOUT_THE_PRODUCT =
  /^(?:(?:project\s+)?(?:synopsis|abstract|description|summary|overview|objective|purpose|aim|scope|status|duration|period|team\s*size|position|role|title|name|domain|client|platform|language\s+of\s+implementation|(?:technolog(?:y|ies)|tools?|languages?|databases?|software|hardware|frameworks?|environment|operating\s+systems?)(?:\s+(?:used|details?))?)\s*[:\-\u2013])|^(?:this|the|it|our)\s+(?:[\w-]+\s+){0,3}(?:project|system|website|web\s?site|application|app|software|portal|tool|product|module|purpose|aim|objective)s?\s+(?:is|was|are|has|have|will|can|allows?|provides?|helps?|offers?|aims?|consists?|contains?|includes?|deals?|enables?|of)\b/i;

export interface RewriteContext {
  jdText: string;
  /** The post is a computer science post. */
  computerScience?: boolean;
  skillResults: SkillResult[];
  /** The job or project heading each line sits under. */
  headings?: () => ReadonlyMap<string, string>;
  resumeText?: string;
  /** The headline, degrees and headings, which say what the person does. */
  about?: () => string;
}

/** Whether a line opens with a technology, and whether that is all it says before its first pause. */
function toolsFirst(line: string): 'only' | 'then more' | undefined {
  const found = scanSkillMentions(line).filter((m) => isCsSkill(m.skill.id));
  if (!found.some((m) => m.start === 0)) return undefined;
  const pause = /[;.:]|,\s+(?=[a-z])|$/.exec(line)!.index;
  let rest = line.slice(0, pause);
  for (const m of [...found].sort((a, b) => b.start - a.start)) if (m.end <= pause) rest = rest.slice(0, m.start) + rest.slice(m.end);
  return /[a-z]/i.test(rest.replace(/\b(?:and|with|plus|using)\b/gi, '')) ? 'then more' : 'only';
}

export function rewriteWeakLines(lines: readonly string[], context: RewriteContext): WeakBulletRewrite[] {
  // Read only when some line is weak.
  const headings = once(() => context.headings?.());
  const reader = once(() => fieldReader({ resume: context.resumeText ?? lines.join('\n'), about: context.about?.(), role: context.jdText.split(/\r?\n/).slice(0, 2).join('\n'), software: context.computerScience }));
  // The resume's own kind of work, from its headline and headings, for lines that do not say.
  const sector = once(() => {
    const f = reader()(context.about?.() ?? '');
    return f.id === 'any' ? undefined : f.sector;
  });
  const seen = new Set<string>();
  // The person's name opens the resume; a line that starts with it is the headline, not work.
  const name = (context.resumeText ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,3}\b/.test(l))?.match(/^[A-Za-z][A-Za-z.'-]+\s+[A-Za-z][A-Za-z.'-]+/)?.[0].toLowerCase();
  const isHeadline = (line: string) => Boolean(name && name.length > 4 && line.toLowerCase().startsWith(name) && /^[^,|:]+[,|:]/.test(line));
  return lines
    .map((line) => ({ line: line.trim(), proof: readBullet(line) }))
    .filter(({ line, proof }) => {
      if (seen.has(line.toLowerCase()) || nothingToAsk(line, proof) || isHeadline(line) || ABOUT_THE_PRODUCT.test(line) || ENTRY_WITH_LENGTH.test(line) || namedAndShown(line, proof)) return false;
      seen.add(line.toLowerCase());
      return proof.bareNumber || proof.score < NEEDS_WORK || (!proof.clear && isBare(line)) || (HIDES_ACTION.test(line) && !HIDES_ACTION.test(reworded(line, context.skillResults).text)) || (!proof.clear && (HIDES_ACTION.test(line) || !proof.shown.includes('did')));
    })
    .sort((a, b) => a.proof.score - b.proof.score)
    .slice(0, MAX_REWRITES)
    .map(({ line, proof: first }) => {
      const { text, swaps } = reworded(line, context.skillResults);
      // What is left to ask is judged on the line as it will read.
      const proof = HIDES_ACTION.test(line) && !HIDES_ACTION.test(text) ? readBullet(text) : first;
      const field = reader()(line, headings()?.get(line));
      const part: AskPart = proof.bareNumber ? 'check' : partToAsk(proof, text);
      const order: DraftPart[] = [part, ...(isBare(line) ? ['scope', 'how', 'check', 'outcome'] : proof.shown.includes('how') ? ['check', 'outcome', 'scope', 'how'] : ['how', 'check', 'scope', 'outcome'])] as DraftPart[];
      const draft = draftFor({ line, base: text, proof, field, order, sectorHint: sector(), opensWithTools: context.computerScience ? toolsFirst(text) : undefined });
      const issues = whatIsWrong(line, proof, part);
      const first0 = draft.slots[0];
      const ask = first0 ?? (proof.bareNumber
        ? { ...field.parts.check, ask: `Where does this number come from? ${field.parts.check.ask}` }
        : !proof.shown.includes('did')
          ? { ask: 'What did you do yourself here? Start with a verb.', lead: proof.shown.includes('outcome') && !HIDES_ACTION.test(line) ? RESULT_LEAD : DID_LEAD, hint: field.did }
          : field.parts[part]);
      const own = fillDraft(draft);
      return {
        originalBullet: line,
        ...withTitle(headings()?.get(line)),
        score: Math.round(first.score * 100),
        weakness: issues[0],
        templateRewrite: own,
        structuredRewrite: own,
        suggestedVerb: '',
        placeholders: draft.slots.map((x) => x.label),
        issues,
        keywordSwaps: swaps,
        toolHints: [],
        ...(proof.clear || !ask ? {} : { question: ask.ask, questionLead: first0 ? (first0.part === 'did' ? (PLAIN_RESULT.test(own) && !HIDES_ACTION.test(line) ? RESULT_LEAD : DID_LEAD) : first0.lead) : ask.lead, questionHint: ask.hint }),
        field: field.id,
        draft,
      };
    })
    // A "new line" that says what the old one said is no help (owner report, 24 Dec 2026).
    .filter((rw) => draftChanges(rw.originalBullet, rw.draft));
}
