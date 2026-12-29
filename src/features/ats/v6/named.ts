// ============================================================
// ATS Resume Roaster V6 — the evidence level of one skill on a computer science post (owner decision, 26 Dec 2026).
// One rule: a skill counts when the resume names it, and where it is named decides the level.
//   job or internship line -> work · project line -> project · a list -> listed · "learning X" -> learning
//   "no experience with X" -> contradicted · never named -> missing
// Nothing is guessed from a description. A line that looks like the skill becomes advice ("if you used X here,
// name it") and earns nothing. Every level above missing carries the exact resume line.
// ============================================================

import { provenBy, USED_THROUGH } from '../../../config/impliedSkills';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { SHOWN_BY } from '../knowledge/taxonomy/engineeringPack';
import { askedName, namesOf } from './askedNames';
import { bestClueLine, CLUES_WHEN_UNNAMED } from './clues';
import { usedThoughOnlyListed } from './corroborate';
import { isNotUsageOf, levelOfMention, LEVEL_RANK, sentencesOf, type DirectMention, type LevelResult } from './levels';
import { saysWhatWasDone } from './lineContext';
import { clip } from '../../../lib/clip';
import type { EvidenceLevel } from './types';

/** Says the person has not done it. Being on the way to learn it is a different thing. */
const DENIED =
  /\b(?:no|never|not|haven['’]?t|hasn['’]?t|didn['’]?t|don['’]?t|without|yet\s+to|only\s+read|unfamiliar|lack(?:s|ing)?)\b/i;
const LEARNING =
  /\b(?:(?:currently|now|still|just|started|start(?:ing)?|want(?:s|ing)?\s+to|like\s+to|plan(?:s|ning)?\s+to)\s+(?:to\s+)?(?:learn(?:ing)?|stud(?:y|ying)|explor(?:e|ing))|(?:learning|studying|exploring|upskilling\s+in|picking\s+up)\b(?!\s*(?:platform|management|app|portal|system|path\s+for|website|centre|center))|in\s+progress|ongoing\s+course|beginner\s+in)/i;
const ONLY_SEEN = /\b(?:only\s+(?:read|seen|heard|watched)|(?:read|seen|heard)\s+(?:only|about\s+(?:it|them)\s+only))\b/i;
/** "I have not used Docker yet, planning to learn it": the plain statement wins over the plan. */
const NOT_USED = /\b(?:not|never|haven['’]?t|didn['’]?t)\s+(?:yet\s+)?(?:used|worked)\b|\bno\s+(?:\w+\s+)?experience\b/i;
const WANTS = /\b(?:eager|keen|excited|want|wants|would\s+like|like|hope|plan|planning)\s+to\s+(?:learn|study|explore)\b/i;
/**
 * "I would like to work with Node.js", "Looking for a React developer position": what the person hopes for, not what they
 * have done. Each pattern covers the words that carry the hope, so a skill outside them still counts.
 */
const HOPES: readonly RegExp[] = [
  /\b(?:would\s+(?:like|love)|['\u2019]d\s+(?:like|love)|hop(?:e|ing)|wish(?:ing)?|eager|keen|excited|(?<!not\s)want(?:ing)?|plan(?:ning)?)\s+to\s+(?:work|use|try|get|gain|switch|move|become|start|grow|improve)\b(?:[^.;]|\.(?=\S))*/gi,
  /(?<!\b(?:had|got|gave|given|have|the|with|this)\s+(?:me\s+)?(?:an?\s+|the\s+)?)\bopportunit(?:y|ies)\s+to\s+(?:work|use|learn|try)\b(?:[^.;]|\.(?=\S))*/gi,
  /\b(?:looking\s+for|seeking|searching\s+for|apply(?:ing)?\s+(?:to|for))\b(?:[^.;,]|\.(?=\S))*?\b(?:position|role|job|opportunit(?:y|ies)|internship|vacancy|opening)s?\b/gi,
  /\b(?:interested\s+in|open\s+to)\s+(?:working|roles?|jobs?|positions?|opportunit(?:y|ies))\b(?:[^.;]|\.(?=\S))*/gi,
];
/** "Eager to use my Python skills" says the skill is there. */
const HAS_IT = /\bmy\b(?:[^.;]|\.(?=\S)){0,60}\b(?:skills?|experience|knowledge|expertise|background)\b|\b(?:utili[sz]e|leverage)\b/i;
const onlyHopedFor = (sentence: string, ids: ReadonlySet<string>): boolean => {
  if (HAS_IT.test(sentence)) return false;
  const rest = HOPES.reduce((t, re) => t.replace(re, ' '), sentence);
  return rest !== sentence && namesOf(rest, ids).length === 0;
};

/** A heading or label whose skills are all still being learned: "LEARNING", "Learning now: Kubernetes", "Want to learn". */
export const LEARNING_LABEL =
  /^(?:(?:currently|now|also|presently)\s+)?(?:learning|studying|exploring|upskilling|(?:want|wish|plan(?:ning)?|like)\s+to\s+learn|to\s+learn|skills?\s+(?:i\s+am\s+)?(?:learning|in\s+progress))(?:\s+(?:now|currently|goals?|next))?\s*(?::|$)/i;

/** "Full Stack Python training at Naresh Tech (ongoing) - Django, React". */
const ONGOING_COURSE = /\b(?:courses?|trainings?|certifications?|bootcamp|classes)\b[^.;]{0,80}\(?\b(?:ongoing|in\s+progress|pursuing|not\s+(?:yet\s+)?(?:finished|completed?))\b|\b(?:pursuing|ongoing)\s+(?:\w+\s+){0,4}(?:course|training|certification|bootcamp)\b/i;

/** "Microsoft PL-300 Power BI Data Analyst - preparing, exam planned for March": not passed yet. */
const EXAM_AHEAD = /[-–—(:,]\s*(?:currently\s+)?preparing\b|\bpreparing\s+for\b[^.;]{0,60}\b(?:exam|certif\w+)\b|\bexam\s+(?:is\s+)?(?:not\s+(?:yet\s+)?(?:taken|given|done|written|attempted)|pending|yet\s+to|planned|scheduled|booked|due|in\s+\w+)\b/i;

const ATTENDED = /\b(?:attended|participated\s+in|undergone|underwent|completed)\b[^.;]{0,60}\b(?:workshop|seminar|webinar|training|course|session|boot\s?camp|programme?)\b/i;

type Stance = 'claims' | 'learning' | 'denied';

/** "Flutter (one course, not used at work)": known, only not on a job. */
const NOT_AT_WORK = /\b(?:not|never)\s+(?:yet\s+)?used\s+(?:it\s+)?(?:(?:at|in)\s+(?:my\s+)?work|on\s+the\s+job|in\s+a\s+job|professionally|in\s+production)\b/i;

export function stanceOf(ids: ReadonlySet<string>, m: DirectMention): Stance {
  if (m.learning) return 'learning';
  if (NOT_AT_WORK.test(m.line)) return 'claims';
  if (ONGOING_COURSE.test(m.line) || EXAM_AHEAD.test(m.line)) return 'learning';
  // "Learning Kafka and Docker from YouTube" opens with it, so it speaks for everything on the line.
  const opens = /^(?:currently\s+|now\s+|also\s+)?(?:learning|studying|exploring)\s+(?!to\b|platform|management)/i.test(m.line);
  if (opens) return 'learning';
  // Only the sentences that name the skill speak for it.
  const own = sentencesOf(m.line).filter((t) => namesOf(t, ids).length > 0);
  if (own.length > 0 && own.every((t) => ONLY_SEEN.test(t) || (NOT_USED.test(t) && isNotUsageOf(ids, t)))) return 'denied';
  if (own.length > 0 && own.every((t) => WANTS.test(t) || onlyHopedFor(t, ids))) return 'learning';
  if (!isNotUsageOf(ids, m.line)) return 'claims';
  const sentence = m.line.split(/(?<=[a-z0-9)][.;!?])\s+/i).find((t) => DENIED.test(t));
  if (sentence) return 'denied';
  // "Attended a one-day workshop on Java" says neither that it was used nor that it was not.
  return LEARNING.test(m.line) || ATTENDED.test(m.line) ? 'learning' : 'denied';
}

/** A virtual internship or a course is practice, whatever heading it stands under; real project work is the better proof. */
const COURSE_PROOF = 0.5;

interface Named {
  mention: DirectMention;
  level: EvidenceLevel;
  /** The skill the line really names, when it is not the asked one: PyTorch for Python. */
  via?: string;
}

const better = (a: Named, b: Named | null): boolean => {
  if (!b) return true;
  const step = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
  if (step !== 0) return step > 0;
  const proof = (a.mention.proof ?? 1) - (b.mention.proof ?? 1);
  if (proof !== 0) return proof > 0;
  const depth = (a.mention.depth ?? 0) - (b.mention.depth ?? 0);
  // Of two equal lines, the one that tells what was done is the better proof to show ("ASHA RAO (.Net Developer)" is not).
  return depth > 0 || (depth === 0 && saysWhatWasDone(a.mention.line) && !saysWhatWasDone(b.mention.line));
};

/**
 * @param ids the skill, or every option of an either/or ask
 * @param index resume lines by the skill they name (indexResumeMentions)
 * @param slips lines that name the skill with a spelling slip ("Kuberenetes")
 * @param doneLines every work and project line, for advice only
 */
export function namedLevel(
  ids: readonly string[],
  label: string,
  index: ReadonlyMap<string, DirectMention[]>,
  doneLines: DirectMention[],
  slips: ReadonlyArray<{ written: string; name: string; line: string; section: string }> = []
): LevelResult {
  let best: Named | null = null;
  const take = (id: string, m: DirectMention, asTool: boolean) => {
    const stance = stanceOf(new Set([id]), m);
    const level: EvidenceLevel = stance === 'learning' ? 'learning' : stance === 'denied' ? 'contradicted' : m.courseTitle || NOT_AT_WORK.test(m.line) ? 'listed' : m.proof !== undefined && m.proof <= COURSE_PROOF && levelOfMention(m) === 'work' ? 'project' : levelOfMention(m);
    if (asTool && (level === 'learning' || level === 'contradicted')) return;
    const found: Named = { mention: m, level, ...(ids.includes(id) ? {} : { via: id }) };
    if (better(found, best)) best = found;
  };
  for (const id of ids) {
    // The skill itself, then names that hold it: MySQL is SQL, Django is Python (24 Dec 2026).
    for (const m of index.get(id) ?? []) take(id, m, false);
    for (const child of provenBy(id)) for (const m of index.get(child) ?? []) if (stanceOf(new Set([child]), m) === 'claims') take(child, m, false);
    // Naming a tool names what the tool is for: JUnit is unit testing, at the level JUnit itself is shown.
    for (const child of [...(USED_THROUGH[id] ?? []), ...(SHOWN_BY.get(id) ?? [])]) for (const m of index.get(child) ?? []) take(child, m, true);
  }
  const top = best as Named | null;
  if (top && top.level !== 'contradicted') {
    return {
      level: top.level,
      quote: top.mention.line,
      source: 'rules',
      unsure: false,
      advice: top.level === 'listed' ? nameItHere(ids, index, doneLines, true) : [],
      ...throughAnother(top, ids, label),
      ...(top.level === 'project' && top.mention.depth !== undefined ? { projectDepth: top.mention.depth } : {}),
    };
  }
  const slip = [...slips].sort((a, b) => LEVEL_RANK[levelOfMention(b)] - LEVEL_RANK[levelOfMention(a)])[0];
  if (slip) {
    return {
      level: levelOfMention(slip),
      quote: slip.line,
      source: 'rules',
      unsure: true,
      advice: [{ kind: 'implied', text: `Your resume says "${slip.written}". Correct it to ${slip.name}, or an employer's search for ${slip.name} will miss you.` }],
    };
  }
  if (top) return { level: 'contradicted', quote: top.mention.line, source: 'rules', unsure: false, advice: [] };
  return { level: 'missing', quote: null, source: 'rules', unsure: false, advice: nameItHere(ids, index, doneLines, false, label) };
}

/** "Built a classifier with PyTorch" counts for Python, and a reader who looks for the word Python does not find it there. */
function throughAnother(top: Named, ids: readonly string[], label: string): { through?: string } {
  const via = top.via && (SKILL_BY_ID.get(top.via)?.canonical ?? askedName(top.via)?.label);
  if (!via || namesOf(top.mention.line, new Set(ids)).length > 0 || top.mention.line.toLowerCase().includes(label.toLowerCase())) return {};
  return { through: via };
}

const short = (t: string) => clip(t, 110);

/** A line that reads like the skill without naming it: said as advice, never counted. */
function nameItHere(ids: readonly string[], index: ReadonlyMap<string, DirectMention[]>, doneLines: DirectMention[], listed: boolean, label?: string): LevelResult['advice'] {
  const shown = listed ? usedThoughOnlyListed(ids, index) : null;
  const told = shown ? shown.mention : listed ? null : bestClueLine(ids, doneLines, CLUES_WHEN_UNNAMED);
  if (!told || (!shown && isNotUsageOf(new Set(ids), told.line))) return [];
  const name = shown ? (SKILL_BY_ID.get(shown.id)?.canonical ?? askedName(shown.id)?.label) : label;
  return name ? [{ kind: 'implied', text: `If you used ${name} here, name it in the line: "${short(told.line)}"` }] : [];
}
