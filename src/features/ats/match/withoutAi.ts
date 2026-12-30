// ============================================================
// The four questions answered by rules alone, for a scan where the AI has not read the documents. It uses what the V6
// report already found, each with its line, and asks different things of it than the average does:
//   - the job title says which skills the job cannot be done without, so a long list of side tools cannot hide them;
//   - too few years is an answer of its own and not a note beside a high score.
// Beside the V6 score, which it never changes.
// ============================================================

import type { Shown, SkillReading } from '../../../lib/ai/matchContract';
import { scanSkillMentions } from '../engine/jdSpecification';
import type { RequirementRow, RoasterReportV6 } from '../v6/types';
import { answerFrom, compareYears, type MatchDecision } from './decide';
import { MATCH_RULES } from './rules';
import { compareKinds, type KindAnswer } from './kindOfWork';

const LEVEL: Record<RequirementRow['level'], Shown> = { work: 'work', project: 'project', listed: 'listed', learning: 'listed', missing: 'missing', contradicted: 'missing' };
/** With no skill in the title, the ones the post keeps coming back to. */
const MOST_MAIN = 5;
const flat = (t: string) => ` ${t.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim()} `;
const has = (text: string, name: string) => { const n = flat(name); return n.trim().length > 0 && flat(text).includes(n); };
const count = (text: string, name: string) => { const n = flat(name).trim(); return n ? flat(text).split(` ${n} `).length - 1 : 0; };

/** The place and the company in a title are not skills: "Java Developer at Oracle, Pune". */
const ownWords = (title: string) => title.replace(/_+/g, ' ').replace(/\b(sr|jr)\.(?=\w)/gi, '$1. ').replace(/\s(?:at|@|for|with)\s+[A-Z].*$/, '');
export const titleOf = (post: string) => (post.split(/\r?\n/).find((l) => l.trim()) ?? '').trim();

const names = (r: RequirementRow) => [r.label, ...(r.options ?? []), ...Object.values(r.optionNames ?? {})];

function skillsOf(report: RoasterReportV6, title: string, post: string, resume: string): { skills: SkillReading[]; sureOfMain: boolean } {
  const rows = report.requirements.filter((r) => !r.notScored);
  const titleIds = new Set(scanSkillMentions(ownWords(title)).filter((m) => !m.uncertain).map((m) => m.skill.id));
  const inTitle = (r: RequirementRow) => r.skillIds.some((id) => titleIds.has(id)) || names(r).some((n) => has(ownWords(title), n));
  let main = new Set(rows.filter(inTitle));
  // A skill the title names and no row covers is still what the job is about.
  const covered = new Set(rows.flatMap((r) => r.skillIds));
  const shownIds = new Set(scanSkillMentions(resume).filter((m) => !m.uncertain).map((m) => m.skill.id));
  const extra = [...titleIds].filter((id) => !covered.has(id)).map((id): SkillReading => {
    const skill = scanSkillMentions(ownWords(title)).find((m) => m.skill.id === id)!.skill;
    return { name: skill.canonical, need: 'main', postQuote: title, shown: shownIds.has(id) ? 'listed' : 'missing', resumeQuote: null };
  });
  const sureOfMain = main.size + extra.length > 0;
  if (!sureOfMain) {
    const asked = rows.filter((r) => r.tag !== 'preferred').map((r) => ({ r, n: Math.max(...names(r).map((x) => count(post, x)), 0) }));
    const often = asked.filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, MOST_MAIN);
    main = new Set((often.length > 0 ? often : asked.filter((x) => x.r.tag === 'required')).map((x) => x.r));
    if (main.size === 0) main = new Set(asked.map((x) => x.r));
  }
  const skills = [
    ...extra,
    ...rows.map((r): SkillReading => ({ name: r.options ? r.options.join(' / ') : r.label, need: main.has(r) ? 'main' : r.tag === 'preferred' ? 'nice' : 'must', postQuote: r.jdQuote, shown: LEVEL[r.level], resumeQuote: r.resumeQuote })),
  ];
  return { skills, sureOfMain };
}

const MAX_TITLE = 160;
/** Lines that read as somebody's job: "Java Developer - Acme", "Working as a Linux Administrator". */
const JOB_LINE = /\b(?:engineer|developer|programmer|administrator|admin|analyst|consultant|architect|manager|lead|tester|testing|dba|specialist|executive|officer|designer|intern|trainee|scientist|support|associate|technician|trainer)s?\b/i;
function titlesIn(resume: string): string[] {
  const out: string[] = [];
  for (const line of resume.split(/\r?\n|(?<=[a-z)])\s+(?=[-\u2022\u2756\u27a2]\s)|\s{3,}/)) {
    const t = line.trim();
    if (!t) continue;
    if (t.length <= MAX_TITLE) { if (JOB_LINE.test(t)) out.push(t); continue; }
    // A resume that lost its line breaks: a few words around each job word.
    for (const m of t.matchAll(new RegExp(`(?:[\\w./+#&-]+\\s+){0,4}${JOB_LINE.source}`, 'gi'))) out.push(m[0]);
  }
  return out;
}

export interface RuleMatch extends MatchDecision { kindOfWork: KindAnswer }

export function matchWithoutAi(report: RoasterReportV6, resumeText: string, postText: string): RuleMatch {
  const title = titleOf(postText);
  const kindOfWork = compareKinds(title, titlesIn(resumeText), resumeText);
  const y = report.experience ?? null;
  const asked = y && !y.fresherRole && y.asked > 0 ? y.asked : null;
  const shown = y?.shown ?? 0;
  const mayHoldMore = !!y && asked !== null && (y.possible + 0.5 >= asked || (shown === 0 && y.undated.length > 0));
  const known = shown > 0 || !y || y.undated.length === 0;
  const experience: MatchDecision['experience'] = { answer: compareYears({ asked, shown, mayHoldMore }), askedYears: asked, shownYears: known ? Math.round(shown * 10) / 10 : null, undated: y?.undated ?? [] };
  const degree = report.eligibility.some((e) => e.kind === 'degree' && e.status === 'fail') ? 'fail' : null;
  const read = skillsOf(report, title, postText, resumeText);
  const mainSkills = read.skills.filter((s) => s.need === 'main');
  const doesTheWork = mainSkills.length > 0 && mainSkills.reduce((n, s) => n + MATCH_RULES.credit[s.shown], 0) / mainSkills.length >= MATCH_RULES.doesTheWork;
  // Titles are a hint: whoever shows the main skills does neighbouring work at least, whatever the job was called.
  const kind = kindOfWork.answer === 'unknown' ? 'same' : kindOfWork.answer === 'different' && doesTheWork ? 'close' : kindOfWork.answer;
  // Only a job known to be the same kind of work makes up for main skills that were guessed.
  const sureOfMain = read.sureOfMain || kindOfWork.answer !== 'same';
  return { ...answerFrom({ kind, skills: read.skills, sureOfMain, experience, degree }), kindOfWork };
}
