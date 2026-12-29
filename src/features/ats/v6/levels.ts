// ============================================================
// ATS Resume Roaster V6 — evidence level for one V5 skill result.
// work > project > listed > missing; contradicted when the only mentions say the skill was not
// used, is being learned, or is planned. Implied and substitute matches never raise a level:
// they become advice rows instead. Exceptions, all in src/config/impliedSkills.ts: a resume that names MySQL
// names SQL (D1, 15 Dec 2026), Django is Python (WRITTEN_IN, 24 Dec 2026), and a tool the resume lists is
// shown by a line of work normally done with it (SHOWN_WITH, and the person is asked to confirm).
// ============================================================

import type { SkillResult, EvidenceQuote } from '../engine/types';
import { analyzeStatement } from '../engine/statementExtractor';
import type { EvidenceLevel, RequirementAdvice } from './types';
import { scanSkillMentions } from '../engine/jdSpecification';
import { namesOf } from './askedNames';
import { isOnlyEverydayUse } from '../engine/everydayWords';
import { provenBy } from '../../../config/impliedSkills';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { hasRiskyRule } from '../engine/riskyMeaning';
import { AI_PIPELINE } from '../../../config/aiPipeline';

// ---- AI evidence lock ----------------------------------------------------------------------
// An AI reading may only point at evidence; it never decides what a line means. A line the AI
// quotes counts for a skill only when the engine itself finds that skill named in the line (its
// name or alias, an OR alternative, or a child such as MySQL for SQL), the line is really in the
// resume, and the quote is long enough to locate. Everything else is dropped and turned into
// advice, so an AI guess can never raise the Fit score.

const normForQuote = (t: string) => t.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();

/** Skill ids a quote may back up for this result. */
function acceptableIds(sr: SkillResult): Set<string> {
  const ids = new Set<string>([sr.skillId, ...(sr.orAlternatives ?? [])]);
  for (const id of [...ids]) for (const child of provenBy(id)) ids.add(child);
  return ids;
}

/** True when the engine finds one of the skill's names in the AI quote and the quote is in the resume. */
export function aiQuoteIsLocked(sr: SkillResult, quote: string, resumeLines: ReadonlySet<string> | null): boolean {
  const q = normForQuote(quote);
  if (q.length < AI_PIPELINE.minQuoteChars || q.split(' ').length < AI_PIPELINE.minQuoteWords) return false;
  if (resumeLines && ![...resumeLines].some((line) => line.includes(q))) return false;
  const ids = acceptableIds(sr);
  return scanSkillMentions(quote, undefined, { keepBrandTails: true }).some((m) => ids.has(m.skill.id));
}

/** Normalised resume lines for the lock's "is it really in the resume" check. */
export function resumeLinesFor(sectionsText: string[]): Set<string> {
  return new Set(sectionsText.flatMap((t) => t.split(/\r?\n/)).map((l) => normForQuote(normLine(l))).filter((l) => l.length > 0));
}

const WORK_SECTIONS = new Set(['experience', 'internship', 'internships', 'work', 'employment']);
const PROJECT_SECTIONS = new Set(['projects', 'project', 'achievements', 'research', 'publications']);
export const LEVEL_RANK: Record<EvidenceLevel, number> = { work: 5, project: 4, listed: 3, learning: 2, missing: 1, contradicted: 0 };
const RANK = LEVEL_RANK;

/**
 * A line that only names tools ("Project 2: Used Kubernetes, AWS, Redis and Spring Boot.") shows no
 * use, wherever it sits: it counts as listed. A project title with its stack ("Campus Marketplace |
 * React, Node.js") or a stack label ("Tech stack: React") keeps its section's level.
 */
const BARE_LIST_FILLER = new Set(['used', 'using', 'use', 'with', 'and', 'or', 'for', 'in', 'on', 'the', 'a', 'an', 'of', 'projects', 'project', 'my', 'etc']);
export const BARE_LIST_MIN_SKILLS = 3;
/**
 * "Built application using Java, Python, SQL, Docker, React, PostgreSQL, Spring Boot": this many tools and
 * nothing said about what was built is a list too. Shorter lines keep the benefit of the doubt.
 */
const TOOL_DUMP_MIN_SKILLS = 7;
const TOOL_DUMP_FILLER = new Set(['built', 'build', 'developed', 'created', 'made', 'worked', 'application', 'applications', 'app', 'apps', 'software', 'various', 'technologies', 'tools']);

export function isBareSkillList(line: string, spans: Array<{ start: number; end: number }>): boolean {
  if (spans.length < BARE_LIST_MIN_SKILLS) return false;
  let rest = '';
  let at = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.start >= at) rest += ' ' + line.slice(at, s.start);
    at = Math.max(at, s.end);
  }
  rest += ' ' + line.slice(at);
  const words = rest
    .replace(/^\s*project\s*\d+\s*[:.)-]/i, ' ')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((w) => w.length > 0 && !/^\d+$/.test(w));
  const dump = spans.length >= TOOL_DUMP_MIN_SKILLS;
  return words.every((w) => BARE_LIST_FILLER.has(w) || (dump && TOOL_DUMP_FILLER.has(w)));
}

export interface LevelResult {
  level: EvidenceLevel;
  quote: string | null;
  source: 'rules' | 'ai_verified';
  unsure: boolean;
  advice: RequirementAdvice[];
  projectDepth?: number;
  /** The skill the line really names, when that one counts for the asked skill (PyTorch for Python). */
  through?: string;
}

export function levelOfSection(section: string): EvidenceLevel {
  const sec = (section || '').toLowerCase();
  if (WORK_SECTIONS.has(sec)) return 'work';
  if (PROJECT_SECTIONS.has(sec)) return 'project';
  return 'listed';
}

// "Power BI learning path | In progress", "no professional Power BI deployment yet".
const LEARNING_LINE_REGEX =
  /\b(?:learning\s+(?:path|track|course|journey)|currently\s+(?:learning|studying)|no\s+(?:professional|hands[\s-]?on|practical|production|real[\s-]world)\b|not\s+yet\b|now\s+learning|learning\s+now|unfamiliar\s+with|(?:do|does|did)?\s*not\s+know(?:n|s)?\b|(?:trying|started)\s+to\s+learn|\bread\b[^.]{0,24}\bbut\b[^.]{0,24}\bnot\b|\b(?:school|theory)\s+topics?\b|know\s+only\s+(?:the\s+)?names?|only\s+(?:the\s+)?names?\s+known|(?:never|not|haven['’]t|didn['’]t)\s+(?:used|worked\s+with|handled|built|deployed|tried)\b|yet\s+to\s+(?:learn|use|work))/i;

const NOT_USAGE = new Map<string, boolean>();
const NOT_USAGE_MAX = 4000;

/** Asked of the same line once per skill it names, so the answer is kept. */
export function isNotUsage(quote: string): boolean {
  let known = NOT_USAGE.get(quote);
  if (known === undefined) {
    known = readsAsNotUsage(quote);
    if (NOT_USAGE.size >= NOT_USAGE_MAX) NOT_USAGE.clear();
    NOT_USAGE.set(quote, known);
  }
  return known;
}

function readsAsNotUsage(quote: string): boolean {
  if (LEARNING_LINE_REGEX.test(quote)) return true;
  const st = analyzeStatement(quote as never);
  return st.isNegated || st.negationSentiment === 'LEARNING' || st.negationSentiment === 'ASPIRATIONAL';
}

/** "Replaced batch files with Kafka events": the old way is gone, but Kafka is what was used. */
const REPLACED_WITH = /\breplac(?:ed|ing)\b.+?\s(?:with|by)\s+(.+)$/i;

/** Like isNotUsage, for one skill: the new side of "Replaced X with Y" is real use of Y. */
export function isNotUsageOf(skillIds: ReadonlySet<string>, line: string): boolean {
  // "Python, Pandas, SQL (learning)": the bracket speaks about SQL alone.
  if (/\((?:currently\s+)?(?:learning|in\s+progress)\)/i.test(line)) {
    const mine = namesOf(line, skillIds);
    if (mine.length > 0 && mine.every((m) => /^\s*\((?:currently\s+)?(?:learning|in\s+progress)\)/i.test(line.slice(m.end)))) return true;
    line = line.replace(/\((?:currently\s+)?(?:learning|in\s+progress)\)/gi, '');
  }
  if (!isNotUsage(line)) return false;
  // "Know HTML, PHP. Learning Java.": each sentence speaks for the skills it names.
  const sentences = sentencesOf(line);
  const about = sentences.map((t) => ({ t, at: mentionsIn(t, skillIds) })).filter((x) => x.at.length > 0);
  if (about.length > 0) return about.every(({ t, at }) => notUsageHere(t, at, skillIds));
  return notUsageHere(line, mentionsIn(line, skillIds), skillIds);
}

const mentionsIn = namesOf;

const SHORT_SENTENCE_WORDS = 4;
/** Sentences of a line; "Not used." and other short ones that name no skill belong to what comes before them. */
export function sentencesOf(line: string): string[] {
  const out: string[] = [];
  for (const t of line.split(/(?<=[a-z0-9)"'][.!?])\s+(?=\S)/i)) {
    if (out.length > 0 && t.split(/\s+/).length <= SHORT_SENTENCE_WORDS && scanSkillMentions(t, undefined, { keepBrandTails: true }).length === 0) out[out.length - 1] += ` ${t}`;
    else out.push(t);
  }
  return out;
}

/** "Removed 2 unused packages", "Assessed slow queries in PostgreSQL": the verb is about something else, not the skill. */
const OTHER_THING =
  /\b(?:remov(?:ed|ing)|replac(?:ed|ing)|stopp(?:ed|ing)|dropp(?:ed|ing)|decommission(?:ed|ing)|deprecat(?:ed|ing)|retir(?:ed|ing)|sunset|phased\s+out|(?:migrat|mov|transition|switch)(?:ed|ing)\s+away\s+from|evaluat(?:ed|ing)|assess(?:ed|ing)|consider(?:ed|ing)|investigat(?:ed|ing)|trial(?:ed|ing)|pilot(?:ed|ing)|review(?:ed|ing)|examin(?:ed|ing))\b/gi;
/** Words between such a verb and the skill that make the skill the place or the tool of the work: "slow queries in PostgreSQL". */
const TOOL_OF_IT = /\S\s+(?:in|with|using|via|by)\s+(?:the\s+|a\s+|our\s+)?$|\band\s+(?:then\s+)?(?:[a-z]+ed|built|rebuilt|wrote|rewrote|made|set\s+up|ran)\b/i;
const MOVED_TO = /\bto\s+(?:the\s+|a\s+)?$/i;
/** "Experience in creating test documentation" makes papers, "taught Python in workshops" gives them: neither is learning. */
const MAKES_PAPERS = /\b((?:creat|writ|prepar|maintain|develop|produc|updat|author|manag)\w*\s+(?:[\w-]+\s+){0,3})(?:documentation|docs|videos?|tutorials?|courses?|workshops?)\b/gi;
const TEACHES = /\b(?:taught|teaching|mentored|delivered|conducted|hosted|organi[sz]ed|led)\b/i;
const REACH = 24;
function notUsageHere(text: string, at: Array<{ start: number; end: number }>, skillIds: ReadonlySet<string>): boolean {
  if (!isNotUsage(text)) return false;
  if (at.length > 0) {
    const cleared = text
      .replace(OTHER_THING, (w, i: number) => {
        const about = at.filter((m) => m.start >= i && m.start - (i + w.length) <= REACH);
        const besides = (m: { start: number }) => {
          const between = text.slice(i + w.length, m.start);
          return TOOL_OF_IT.test(between) || (/away/i.test(w) && MOVED_TO.test(between));
        };
        return about.every(besides) ? 'changed' : w;
      })
      .replace(MAKES_PAPERS, '$1papers')
      .replace(/\b(?:workshops?|courses?|seminars?|webinars?|tutorials?)\b/gi, (w) => (TEACHES.test(text) ? 'sessions' : w))
      .replace(/\bunused\b/gi, 'extra')
      .replace(/\bnot\s+(?:used|seen|included)\s+in\s+(?:the\s+)?(?:training|train\s+set)\b/gi, 'held out');
    if (!isNotUsage(cleared)) return false;
    // "Excel pivot, small SQL, Python course half done": in a list, the last words speak for the last item.
    const items = text.split(/,\s+/);
    if (items.length >= 3 && !isNotUsage(items[0]) && !/[:]/.test(items[0])) {
      const mine = items.filter((t) => mentionsIn(t, skillIds).length > 0);
      if (mine.length > 0 && mine.some((t) => !isNotUsage(t))) return false;
    }
  }
  return !usedInReplacement(text, skillIds);
}

function usedInReplacement(line: string, skillIds: ReadonlySet<string>): boolean {
  const newSide = REPLACED_WITH.exec(line)?.[1];
  if (!newSide || isNotUsage(newSide)) return false;
  return namesOf(newSide, skillIds).length > 0;
}

const IMPLIED_METHODS = new Set(['ONTOLOGY_RELATIONSHIP', 'INFERRED']);
const TRANSFERABLE_METHODS = new Set(['TRANSFERABLE']);

/** A line of the resume that names the skill (or an alias) directly, with its section. */
export interface DirectMention {
  section: string;
  line: string;
  /** The line only names tools (isBareSkillList): it counts as listed in any section. */
  bareList?: boolean;
  /** Project lines: how much real work the project shows, 0 to 4 (substance.ts). */
  depth?: number;
  /** The line or project makes big claims and shows nothing behind them: it counts as listed. */
  claimOnly?: boolean;
  /** Most credit this kind of experience can earn: a course line never stands in for a real project. */
  proof?: number;
  /** Someone else did it, or the candidate only watched: it counts as listed. */
  byOthers?: boolean;
  /** Problems solved on LeetCode or a contest site: practice, so it counts as listed. */
  practice?: boolean;
  /** "45 days training in Core Java": the title of a course, with nothing said about what was done. */
  courseTitle?: boolean;
  /** The line stands under "Learning" or "Want to learn". */
  learning?: boolean;
}

export function levelOfMention(m: Pick<DirectMention, 'section' | 'bareList' | 'claimOnly' | 'byOthers' | 'practice'>): EvidenceLevel {
  return m.practice || m.bareList || m.claimOnly || m.byOthers ? 'listed' : levelOfSection(m.section);
}

function normLine(text: string): string {
  return text.replace(/^[\s\-*•▪●◦]+/, '').trim();
}

/** "Fluent in English" quoted as evidence of Fluent: the name is there, the skill is not. */
function isOnlyEverydayName(skillId: string, line: string): boolean {
  const lower = line.toLowerCase();
  const names = [SKILL_BY_ID.get(skillId)?.canonical ?? '', ...(SKILL_BY_ID.get(skillId)?.aliases ?? [])].map((n) => n.toLowerCase());
  const written = names.filter((n) => n && new RegExp(`(?<![a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(lower));
  if (written.length === 0) return false;
  // "HAL ticket" and "Class X at GPS Hanamkonda" hold the letters, not the skill. An unclear name was already
  // settled by the whole resume (indexResumeMentions), so it is not evidence by itself either.
  // "Apex triggers" is read as Salesforce development, and it holds the name Apex.
  return !scanSkillMentions(line, undefined, { keepBrandTails: true }).some(
    (m) => !m.uncertain && (m.skill.id === skillId || written.some((n) => (m.alias.length > n.length || !hasRiskyRule(skillId, n)) && m.alias.toLowerCase().split(/[^a-z0-9+#.]+/).includes(n)))
  );
}

/**
 * The V5 matcher goes by names alone: it reads AWS into "IAM engineer" and SOAP services into "soap making". When
 * the line reader, which looks at the words around a name, finds none of the skill in the line, the quote falls.
 */
function readsAsSomethingElse(sr: SkillResult, q: EvidenceQuote): boolean {
  const method = sr.matchResult?.matchMethod ?? null;
  if (q.sourceType === 'AI_READ' || q.isSubstitute || !q.quote || (method && IMPLIED_METHODS.has(method))) return false;
  const ids = acceptableIds(sr);
  const found = scanSkillMentions(q.quote, undefined, { keepBrandTails: true });
  if (q.quote.length > ONE_LINE_CHARS || found.some((m) => ids.has(m.skill.id))) return false;
  // "Apex triggers" is read as Salesforce development, and it still names Apex.
  const names = [sr.canonical, ...(SKILL_BY_ID.get(sr.skillId)?.aliases ?? [])].map((n) => n.toLowerCase());
  return !found.some((m) => names.some((n) => m.alias.length > n.length && m.alias.toLowerCase().split(/[^a-z0-9+#.]+/).includes(n)));
}
const ONE_LINE_CHARS = 400;

export function levelForSkill(
  sr: SkillResult,
  mentions: DirectMention[] = [],
  bareLines: ReadonlySet<string> = new Set(),
  resumeLines: ReadonlySet<string> | null = null
): LevelResult {
  const levelOfQuote = (q: EvidenceQuote): EvidenceLevel => (bareLines.has(normLine(q.quote)) ? 'listed' : levelOfSection(q.section));
  const advice: RequirementAdvice[] = [];
  // "React quickly to issues" and "Apex Auto Parts" are not evidence of React or Apex.
  const realUses = sr.evidence.filter((q) => !isOnlyEverydayUse(sr.skillId, q.quote) && !isOnlyEverydayName(sr.skillId, q.quote) && !readsAsSomethingElse(sr, q));
  if (realUses.length < sr.evidence.length) sr = { ...sr, evidence: realUses, status: realUses.length ? sr.status : 'missing' };
  // AI evidence lock: drop AI-read quotes the engine cannot tie to this skill.
  const aiQuotes = sr.evidence.filter((q) => q.sourceType === 'AI_READ');
  const lockedOut = aiQuotes.filter((q) => !aiQuoteIsLocked(sr, q.quote, resumeLines));
  if (lockedOut.length > 0) {
    sr = { ...sr, evidence: sr.evidence.filter((q) => !lockedOut.includes(q)) };
    if (sr.evidence.length === 0 && sr.status !== 'missing') sr = { ...sr, status: 'missing' };
    advice.push({
      kind: 'implied',
      text: `The AI reading suggested "${lockedOut[0].quote.slice(0, 90)}" shows ${sr.canonical}, but that line does not name it, so it was not counted. Name ${sr.canonical} in the bullet where you used it.`,
    });
  }
  const ids = acceptableIds(sr);
  const method = sr.matchResult?.matchMethod ?? null;
  const isGroup = (sr.orAlternatives?.length ?? 0) > 0;
  // An OR group's own alternatives satisfy it ("PostgreSQL or MySQL"); only real substitutes don't.
  const substitute = !isGroup && (sr.isSubstituteMatch === true || (method !== null && TRANSFERABLE_METHODS.has(method)));

  // The resume names the skill itself: that line decides, whatever the V5 matcher attached.
  const named = mentions.filter((m) => !isNotUsageOf(ids, m.line));
  const namedBest = named.reduce<DirectMention | null>(
    (best, m) => {
      const step = best ? RANK[levelOfMention(m)] - RANK[levelOfMention(best)] : 1;
      const proof = (m.proof ?? 1) - (best?.proof ?? 1);
      return step > 0 || (step === 0 && (proof > 0 || (proof === 0 && (m.depth ?? 0) > (best!.depth ?? 0)))) ? m : best;
    },
    null
  );

  const directQuotes = isGroup ? sr.evidence : sr.evidence.filter((q) => !q.isSubstitute);
  // A tool the resume names itself is never a substitute: "k8s" at work must not hide "docker" in Skills.
  if (namedBest) {
    // The V5 matcher also knows longer names ("Apex triggers" for Apex). Its quote counts when it is one line
    // of the resume: it can glue neighbouring lines together and then place them wrongly.
    const fromV5 = directQuotes.filter(
      (q) => !isNotUsageOf(ids, q.quote) && q.sourceType !== 'AI_READ' && !(method && IMPLIED_METHODS.has(method)) && (!resumeLines || resumeLines.has(normForQuote(normLine(q.quote))))
    );
    const v5Best = fromV5.reduce<EvidenceQuote | null>((b, q) => (!b || RANK[levelOfQuote(q)] > RANK[levelOfQuote(b)] ? q : b), null);
    if (!v5Best || RANK[levelOfMention(namedBest)] >= RANK[levelOfQuote(v5Best)]) {
      const level = levelOfMention(namedBest);
      if (level === 'listed' && namedBest.claimOnly) {
        advice.push({ kind: 'implied', text: `Your ${sr.canonical} line makes a big claim but does not show how it was reached. Say what you built, how you checked it and what you measured.` });
      }
      return { level, quote: namedBest.line, source: 'rules', unsure: false, advice, ...(level === 'project' && namedBest.depth !== undefined ? { projectDepth: namedBest.depth } : {}) };
    }
  }

  // Substitutes never satisfy: "you used MySQL; say how it maps to PostgreSQL".
  if (substitute) {
    const via = sr.substituteSkillName || sr.evidence.find((q) => q.isSubstitute)?.substituteFor || 'a related tool';
    advice.push({ kind: 'transferable', text: `You used ${via}. Say in a bullet how it carries over to ${sr.canonical}.` });
  }

  // Implied by another skill: advice only.
  const impliedOnly = method !== null && IMPLIED_METHODS.has(method) && directQuotes.every((q) => q.sourceType !== 'AI_READ');
  if (impliedOnly && sr.status !== 'missing') {
    advice.push({
      kind: 'implied',
      text: `Your resume suggests ${sr.canonical} but never names it. Name it in the bullet where you used it.`,
    });
    return { level: 'missing', quote: null, source: 'rules', unsure: true, advice };
  }

  if (sr.status === 'missing' || directQuotes.length === 0 || substitute) {
    const contradicted =
      sr.matchResult?.status === 'CONTRADICTED' ||
      (sr.evidence.length > 0 && sr.evidence.every((q) => isNotUsageOf(ids, q.quote)));
    return {
      level: contradicted ? 'contradicted' : 'missing',
      quote: contradicted ? sr.evidence[0]?.quote ?? null : null,
      source: 'rules',
      unsure: substitute,
      advice,
    };
  }

  const usable = directQuotes.filter((q) => !isNotUsageOf(ids, q.quote));
  if (usable.length === 0) {
    return { level: 'contradicted', quote: directQuotes[0].quote, source: 'rules', unsure: false, advice };
  }

  let best = usable[0];
  for (const q of usable) if (RANK[levelOfQuote(q)] > RANK[levelOfQuote(best)]) best = q;
  const level = levelOfQuote(best);
  const ai = best.sourceType === 'AI_READ';
  const status = sr.matchResult?.status;
  const unsure =
    ai ||
    method === 'SEMANTIC' ||
    status === 'AMBIGUOUS' ||
    status === 'PARTIALLY_SATISFIED' ||
    status === 'RELATED_BUT_NOT_EQUIVALENT';

  return { level, quote: best.quote, source: ai ? 'ai_verified' : 'rules', unsure, advice };
}

/** One level step for the score range. */
export function stepLevel(level: EvidenceLevel, dir: 1 | -1): EvidenceLevel {
  const order: EvidenceLevel[] = ['missing', 'listed', 'project', 'work'];
  if (level === 'contradicted') return dir === 1 ? 'listed' : 'contradicted';
  if (level === 'learning') return dir === 1 ? 'listed' : 'missing';
  const i = order.indexOf(level);
  return order[Math.max(0, Math.min(order.length - 1, i + dir))];
}
