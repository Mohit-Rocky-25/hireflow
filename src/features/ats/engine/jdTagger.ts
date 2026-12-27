// ============================================================
// ATS Resume Roaster — job-post tagger (V6)
// Turns the line-by-line JD specification into the tags the V6 report uses:
// eligibility, required, preferred, duties, context. Tags come only from the post's own
// structure (its headings and cue words), so a person can check every one.
// ============================================================

import type { JdAnalysis } from './types';
import { classifyJdHeader, scanSkillMentions } from './jdSpecification';

export type ReqTag = 'eligibility' | 'required' | 'preferred' | 'duties' | 'context';
export type LineTag = ReqTag | 'title' | 'skip';

export interface TaggedLine {
  text: string;
  tag: LineTag;
  skillIds: string[];
  /** The line sat under a recognised heading (not guessed). */
  fromHeading: boolean;
  /** The post section the line sits in, as read from its headings. */
  section?: string;
  /** The person added this ask in the confirm box: it is a requirement whatever it says. */
  added?: true;
}

type SpecLine = NonNullable<JdAnalysis['specification']>[number];

/**
 * A Required-section line that says it is only a plus ("Knowledge of Python will be a big plus",
 * "Kafka is an advantage"). Found by the evaluation of 25 Dec 2026: such lines were scored as must-haves.
 */
export const PLUS_LINE_REGEX =
  /\b(?:(?:is|are|will\s+be|would\s+be|be)\s+(?:a\s+|an\s+)?(?:big\s+|huge\s+|great\s+|strong\s+|definite\s+|nice\s+|real\s+)?(?:plus|advantage|bonus)|an?\s+(?:added\s+|additional\s+)?advantage|nice[\s-]*to[\s-]*have|good[\s-]*to[\s-]*have|(?:is\s+)?(?:desirable|preferable)|bonus\s+points?)\b/i;

/** Says outright that the person has to have it. "Mandatory training" and "as required" say nothing about skills. */
const MUST_LINE_REGEX =
  /\b(?:is|are)\s+(?:a\s+)?(?:must|mandatory|compulsory)\b|\b(?:is|are)\s+a\s+must\b|\bmust[\s-]have\b|\b(?:candidate|you|applicants?)\s+must\s+(?:have|know|be\s+(?:proficient|strong|good|hands))\b|\((?:mandatory|must)\)|\bmandatory\s+skills?\b|\bhands[\s-]*on\s+(?:experience\s+)?(?:in|with)\b[^.]*\b(?:mandatory|must|required)\b/i;

/** Hard conditions a screener checks before reading further (years, degree, CGPA, batch, ...). */
export const ELIGIBILITY_LINE_REGEX =
  /\b(?:\d+\s*\+?\s*(?:-|to|–)?\s*\d*\s*(?:years?|yrs?)\b|cgpa|gpa|percentage|\d{2}\s*%\s*(?:aggregate|throughout|in)|backlogs?|arrears?|(?<!\b(?:spring|micro|sql|aws|azure|windows)[\s-])batch(?!\s*(?:files?|jobs?|process\w*|scripts?|scripting|apex|data|pipelines?|loads?|inference))|pass[\s-]*outs?|graduat(?:ing|ion)\s+(?:year|in)|b\.\s?tech|btech|b\.\s?e\.|m\.\s?tech|mtech|mca\b|bca\b|b\.\s?sc|m\.\s?sc|bachelor|master'?s|degree|relocat|work\s+authori[sz]ation|authori[sz]ed\s+to\s+work|visa|notice\s+period|licen[cs]e)/i;

const DEGREE_LINE_REGEX =
  /^[\s\-*•▪●]*(?:an?\s+)?(?:bachelor|master|b\.\s?tech|btech|b\.\s?e\.|m\.\s?tech|mtech|mca|bca|b\.\s?sc|m\.\s?sc|degree|graduate\s+degree|undergraduate\s+degree)\b/i;

const SECTION_TO_TAG: Record<SpecLine['section'], LineTag> = {
  title: 'title',
  context: 'context',
  responsibilities: 'duties',
  requirements: 'required',
  nice: 'preferred',
  skip: 'skip',
  // A post with no headings: every skill line is treated as required (reported under Limits).
  unknown: 'required',
};

export function tagJdLines(specification: JdAnalysis['specification']): TaggedLine[] {
  let headingSeen = false;
  return (specification ?? []).map((line) => {
    if (classifyJdHeader(line.text)) headingSeen = true;
    let tag = SECTION_TO_TAG[line.section] ?? 'required';
    const contentTag = tag === 'required' || tag === 'preferred' || tag === 'duties';
    // A degree line ("Bachelor's degree in Computer Science, Information Security or a related field")
    // names fields of study, not skills to show.
    const isDegreeLine = DEGREE_LINE_REGEX.test(line.text);
    if (contentTag && (isDegreeLine || (line.mappedSkillIds.length === 0 && ELIGIBILITY_LINE_REGEX.test(line.text)))) {
      tag = 'eligibility';
    } else if (tag === 'required' && PLUS_LINE_REGEX.test(line.text) && !/\b(?:must|required|mandatory|essential)\b/i.test(line.text) && PLUS_LINE_REGEX.test(line.text.split(/;/)[0])) {
      // "Clear English communication; Telugu is a plus": the plus covers only its own clause, not the line.
      // A line that also says "must" ("Must have Java; Kotlin is a plus") keeps its must-have.
      tag = 'preferred';
    } else if (tag === 'duties' && line.mappedSkillIds.length > 0 && MUST_LINE_REGEX.test(line.text)) {
      // "Hands on in SAS, SQL is mandatory" is a must-have, whichever heading it stands under.
      tag = 'required';
    }
    return {
      text: line.text,
      tag,
      skillIds: tag === 'eligibility' && isDegreeLine ? [] : [...line.mappedSkillIds],
      fromHeading: headingSeen || line.section === 'title' || line.section === 'context' || line.section === 'skip',
      section: line.section,
    };
  });
}

/** True when the post separates its requirements with at least one recognised heading. */
export function jdHasSections(specification: JdAnalysis['specification']): boolean {
  return (specification ?? []).some((l) => classifyJdHeader(l.text) !== null);
}

/** "Node.js (NestJS preferred)": the bracket is a plus, the skill before it is still a must. */
const PLUS_BRACKET = /\([^()]*\b(?:preferred|preferable|desirable|a\s+plus|an\s+advantage|nice\s+to\s+have|good\s+to\s+have|optional)\b[^()]*\)/gi;
function onlyInPlusBracket(ids: ReadonlySet<string>, line: string, names: readonly RegExp[] = []): boolean {
  const brackets = [...line.matchAll(PLUS_BRACKET)].map((m) => [m.index!, m.index! + m[0].length]);
  if (brackets.length === 0) return false;
  const read = scanSkillMentions(line).filter((m) => ids.has(m.skill.id));
  const at = read.length > 0 ? read : names.flatMap((re) => [...line.matchAll(new RegExp(re.source, 'gi'))].map((m) => ({ start: m.index! + 1, end: m.index! + m[0].length - 1 })));
  return at.length > 0 && at.every((m) => brackets.some(([a, b]) => m.start >= a && m.end <= b));
}

const TAG_PRIORITY: ReqTag[] = ['required', 'preferred', 'duties'];

/**
 * The tag for one requirement (a skill or an OR group): the strongest place the post names it.
 * A skill named under Requirements and again under Responsibilities is Required; named only under
 * Responsibilities it is Duties.
 */
export function tagForSkills(
  skillIds: string[],
  lines: TaggedLine[],
  sourceSentence?: string,
  names: string[] = []
): { tag: ReqTag; jdQuote: string } {
  const ids = new Set(skillIds);
  const nameRes = names
    .filter((n) => n.length >= 2)
    .map((n) => new RegExp(`(?:^|[^a-z0-9])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i'));
  const names_ = (l: TaggedLine) => nameRes.some((re) => re.test(l.text));
  const own = sourceSentence ? lines.find((l) => l.text === sourceSentence || l.text.endsWith(sourceSentence)) : undefined;
  const place = (tag: ReqTag, text: string) => ({ tag: tag === 'required' && onlyInPlusBracket(ids, text, nameRes) ? ('preferred' as const) : tag, jdQuote: text });
  for (const tag of TAG_PRIORITY) {
    if (own && own.tag === tag) return place(tag, own.text);
    // The skill's id on the line, or its exact name written there (the parser may have mapped the
    // line to a neighbouring skill, e.g. "A/B testing and basic statistics").
    const hit = lines.find((l) => l.tag === tag && (l.skillIds.some((id) => ids.has(id)) || names_(l)));
    if (hit) return place(tag, hit.text);
  }
  // Found only on a degree, eligibility or company-context line: not a skill requirement.
  if (own && (own.tag === 'eligibility' || own.tag === 'context')) return { tag: own.tag, jdQuote: own.text };
  return { tag: 'required', jdQuote: sourceSentence ?? '' };
}

/** How much of the post was understood: lines that received a meaningful tag. */
export function jdCoverage(lines: TaggedLine[]): { linesRead: number; linesTagged: number } {
  const content = lines.filter((l) => l.tag !== 'title' && l.tag !== 'skip');
  const tagged = content.filter((l) => l.fromHeading || l.skillIds.length > 0 || l.tag === 'eligibility');
  return { linesRead: content.length, linesTagged: tagged.length };
}
