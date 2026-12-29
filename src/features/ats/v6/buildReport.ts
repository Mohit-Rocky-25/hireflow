// ============================================================
// ATS Resume Roaster V6 — report builder.
// Pure function over the V5 evidence result: no scoring numbers live anywhere else.
// ============================================================

import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import type { ApplicationGuidance, AtsEngineResult, BulletAnalysis, JdAnalysis, ParsedSection, SkillResult } from '../engine/types';
import { tagJdLines, jdCoverage, jdHasSections } from '../engine/jdTagger';
import { extractEligibility, type EligibilityCheck } from '../engine/eligibilityExtractor';
import { coverRows, orderLearningByTag, reconcileLearning } from './learning';
import { V6_PARAMS, type V6Params } from './params';
import { buildRequirementRows, doneLinesOf, indexResumeMentions, PLACE_OF, resumeSkillProfile, THROUGH_REST } from './requirements';
import { withExperienceSections, readExperience } from './experience';
import { readYearsAsk } from './yearsAsk';
import { ADD_DATES, measureYears, workedIn, yearsCheck } from './yearsCheck';
import { countedListedRows, countLevels, fitFromLevels, fitWithRange, gradeFor, listedAllowanceFor, paramsForRole, type ListedCap } from './score';
import { SKILL_CARDS } from '../knowledge/cards';
import { stepLevel } from './levels';
import { addedLines, withConfirmed, withoutRemoved, type ConfirmedAsk } from './confirmBox';
import { isBusinessWord, isCsPost, isCsSkill, isPackageJob, hasTechTitle } from './csPost';
import { scanSkillMentions } from '../engine/jdSpecification';
import { readOnPost, titleAsk, wideCsNames, withAskedNames, isAskedName } from './askedNames';
import { employerNamesIn, findUnrecognizedTerms, uncheckedAsks, unreadRequiredItems, unreadShare, withAiQuotes, type UnrecognizedTerm } from './unrecognized';
import { skillLine } from './skillLine';
import { renamed } from './postNames';
import { rewriteWeakLines } from './rewrites';
import { firstLook } from './firstLook';
import { readPostTerms } from './postTerms';
import { workBullets, aboutPerson, headingsOf, onlyNearWork } from './bulletProof';
import { kindOfSection, projectTexts, readResumeLines } from './lineContext';
import { readFacts, readPost } from '../facts';
import { jobsWithAi } from '../facts/withAi';
import { qualityChecks, qualityScore } from './quality';
import { readableSections } from './spelling';
import { applyAiReading, type AiReadingInput } from './aiRows';
import { applyCsAiReading } from './csAi';
import { openQuestions, settleAnswers, type UseAnswers } from './questions';
import { copiedResumeLines, withoutCopiedEvidence } from './copiedLines';
import { quoteAppearsIn, type AiExtraction } from '../../../lib/ai/extractionContract';
import { COURSE_AS_PROJECT_DEPTH, NEAR_WORK_CREDIT, PROOF_CREDIT, SMALL_GAP_YEARS, type ExperienceType } from '../../../config/experienceRules';
import type { FixFirstItemV6, QualityCheck, RequirementRow, RoasterReportV6, ScoredTag } from './types';

export interface BuildReportInput {
  resumeText: string;
  jdText: string;
  jd: JdAnalysis;
  skillResults: SkillResult[];
  sections: ParsedSection[];
  bullets: BulletAnalysis[];
  learning: AtsEngineResult['learningPath'];
  audit: Pick<AtsEngineResult['audit'], 'contactInfo' | 'missingStandardSections' | 'wordCount' | 'metricsRatio'>;
  parseQuality: AtsEngineResult['parseQuality'];
  isFresher: boolean;
  candidateYears: number;
  requiredYears?: number;
  /** Yes / No answers to the report's questions, by question key. */
  answers?: UseAnswers;
  usedAi: boolean;
  /** Today, for jobs that are still running. */
  today?: Date;
  /** The checked AI reading, when there is one: see aiRows.ts for what it may change. */
  aiExtraction?: AiExtraction | null;
  /** The evidence layer's read-quality verdict; "Insufficient evidence to evaluate" is kept as is. */
  evidenceGuidance?: ApplicationGuidance;
  /** Experimental or unsupported domains never get "Ready to apply". */
  domainTier?: 'supported' | 'experimental' | 'unsupported' | string;
  /** What the person kept, moved, removed or added in the confirm box (confirmBox.ts). */
  confirmed?: readonly ConfirmedAsk[];
  params?: V6Params;
}

/** Application guidance from the V6 grade. Readiness needs Required items in the post and a supported domain. */
export function guidanceFromGrade(
  grade: RoasterReportV6['fit']['grade'],
  notEligible: boolean,
  hasRequired: boolean,
  evidenceGuidance?: ApplicationGuidance,
  domainTier?: string,
  /** A Required skill HireFlow cannot score is not in the resume, or the years fall short: never "Ready to apply". */
  unknownRequiredMissing = false
): ApplicationGuidance {
  if (evidenceGuidance === 'Insufficient evidence to evaluate') return evidenceGuidance;
  if (notEligible) return 'Significant gaps to address';
  const capped = !hasRequired || domainTier === 'experimental' || domainTier === 'unsupported' || unknownRequiredMissing;
  if (grade === 'A') return capped ? 'Apply after high-priority fixes' : 'Ready to apply';
  if (grade === 'B') return 'Apply after high-priority fixes';
  return 'Significant gaps to address';
}

/** Every word of the shorter one is in the longer one: "Site supervision" and "site supervision work". */
function sameWords(a: string, b: string): boolean {
  const of = (t: string) => new Set((t.toLowerCase().match(/[a-z+#.]{3,}/g) ?? []).map((w) => w.slice(0, 6)));
  const [x, y] = [of(a), of(b)];
  const [small, big] = x.size <= y.size ? [x, y] : [y, x];
  return small.size > 0 && [...small].every((w) => big.has(w));
}

const MAX_FIX_FIRST = 3;
const names = (rows: Array<{ label: string }>) => (rows.length > 1 ? `${rows.slice(0, -1).map((r) => r.label).join(', ')} and ${rows[rows.length - 1].label}` : rows[0]?.label ?? '');

export function orderFixFirst(
  rows: RequirementRow[],
  eligibility: EligibilityCheck[],
  checks: QualityCheck[],
  jdKind: 'mass_campus' | 'standard' = 'standard'
): FixFirstItemV6[] {
  const out: FixFirstItemV6[] = [];
  const add = (i: FixFirstItemV6) => {
    if (out.length < MAX_FIX_FIRST) out.push(i);
  };
  // 0. Campus posts screen on eligibility first: a failed cut-off comes before any skill.
  if (jdKind === 'mass_campus') {
    for (const c of eligibility.filter((e) => e.status === 'fail')) {
      const said = c.resumeQuote ? `Your resume says "${c.resumeQuote}"` : 'Your resume does not meet it';
      add({ rule: 'eligibility_check', text: `${said}; the post requires "${c.jdQuote}". Check this before you apply.` });
    }
  }
  // 1. Eligibility the resume can state.
  for (const c of eligibility.filter((e) => e.status === 'check' && (e.kind !== 'years' || e.headline?.endsWith(ADD_DATES)) && e.kind !== 'backlogs')) {
    add({ rule: 'eligibility_check', text: c.note || `State your ${c.kind.replace('_', ' ')} clearly; the post asks for it.` });
  }
  const required = rows.filter((r) => r.tag === 'required' && !r.notScored);
  // 2. Required items the resume shows but never names (implied / transferable advice).
  for (const r of required.filter((r) => (r.level === 'missing' || r.level === 'listed') && r.advice.length > 0)) {
    add({ rule: 'name_it', text: r.advice[0].text, rowId: r.id });
  }
  // 3. Required items only listed. One item names them all, so the same advice is not repeated per skill.
  const listedOnly = required.filter((r) => r.level === 'listed' && r.advice.length === 0);
  // "Only listed. Add one work or project bullet that shows where you used X" is the same advice for every X.
  const generic = (x: (typeof listedOnly)[number]) => !x.fix || /^Only listed\. Add one work or project bullet that shows where you used /.test(x.fix);
  const throughRest = listedOnly.filter((x) => x.fix?.startsWith(THROUGH_REST));
  if (throughRest.length > 0) add({ rule: 'use_it', text: `Name ${names(throughRest)} in your REST API line. The line shows ${throughRest.length === 1 ? 'it' : 'them'} already, but a search for the word finds nothing, so ${throughRest.length === 1 ? 'it counts' : 'they count'} as listed until then.`, rowId: throughRest[0].id });
  for (const r of listedOnly.filter((x) => !generic(x) && !throughRest.includes(x))) add({ rule: 'use_it', text: r.fix!, rowId: r.id });
  const plainListed = listedOnly.filter(generic);
  if (plainListed.length === 1) add({ rule: 'use_it', text: `Add a bullet that uses ${plainListed[0].label}.`, rowId: plainListed[0].id });
  else if (plainListed.length > 1) add({ rule: 'use_it', text: `Add a work or project bullet that uses each of these: ${names(plainListed)}.`, rowId: plainListed[0].id });
  // 3a. Required items on a line that never says what the person did.
  const near = required.filter((r) => r.nearWork);
  if (near.length > 0) add({ rule: 'use_it', text: `Your line about ${names(near)} does not say what you did. Start it with your own part and ${near.length === 1 ? 'it counts' : 'they count'} in full.`, rowId: near[0].id });
  // 3b. Required items still being learned: one small project turns them into proof.
  const learningNow = required.filter((r) => r.level === 'learning');
  if (learningNow.length > 0) add({ rule: 'build_it', text: `You are learning ${names(learningNow)}. Finish one small project that uses ${learningNow.length === 1 ? 'it' : 'them'} and add that line.`, rowId: learningNow[0].id });
  // 4. Missing Required items: say where to show it, or to build a small project that uses it.
  const missing = required.filter((r) => (r.level === 'missing' || r.level === 'contradicted') && r.advice.length === 0);
  if (missing.length === 1) add({ rule: 'build_it', text: `${missing[0].label} was not found in your resume. If you have used it, add a bullet that shows where; if not, plan a small project that uses it.`, rowId: missing[0].id });
  else if (missing.length > 1) add({ rule: 'build_it', text: `Not found in your resume: ${names(missing)}. For each one you have used, add a bullet that shows where; for the rest, plan a small project that uses them.`, rowId: missing[0].id });
  // 5. The weakest quality check.
  // "1 of 1 project shows real work" is good news, not a thing to fix first.
  const weakest = [...checks].filter((c) => c.score < GOOD_CHECK && !(c.id === 'project_substance' && c.examples.length === 0)).sort((a, b) => a.score - b.score)[0];
  if (weakest) add({ rule: 'quality', text: `${weakest.label}: ${weakest.detail}` });
  // Boilerplate is the cheapest fix a fresher can make: always say what to cut.
  const boiler = checks.find((c) => c.id === 'boilerplate' && c.score < 1);
  if (boiler && boiler !== weakest) add({ rule: 'quality', text: boiler.detail });
  return out;
}

const GOOD_CHECK = 0.8;

function listTerms(terms: UnrecognizedTerm[], max = 5): string {
  const names = terms.slice(0, max).map((t) => t.term);
  const more = terms.length - names.length;
  return more > 0 ? `${names.join(', ')} and ${more} more` : names.join(', ');
}

function unrecognizedLimit(terms: UnrecognizedTerm[]): string {
  const one = terms.length === 1;
  const absent = terms.filter((t) => !t.inResume).length;
  const head = `This post asks for ${one ? 'a skill' : `${terms.length} skills`} HireFlow cannot score yet: ${listTerms(terms)}.`;
  if (absent === 0) {
    return `${head} ${one ? 'Your resume names it, but it is' : 'Your resume names each of them, but they are'} not part of the score.`;
  }
  if (absent === terms.length) {
    return `${head} ${one ? 'It is not' : 'None of them is'} in your resume, so the low end of the range counts ${one ? 'it' : 'them'} as missing.`;
  }
  return `${head} ${absent} of them ${absent === 1 ? 'is' : 'are'} not in your resume, so the low end of the range counts ${absent === 1 ? 'it' : 'them'} as missing.`;
}

const MIN_QUOTED_REQUIRED = 3;
const LONG_POST_WORDS = 90;
const FEW_ROWS = 6;
const NAMED_ENOUGH = 0.4;

function namesOnlyMiss(rows: RequirementRow[]): boolean {
  const main = rows.filter((r) => r.tag === 'required').length > 0 ? rows.filter((r) => r.tag === 'required') : rows;
  const professional = main.filter((r) => r.skillIds.some((id) => PROFESSIONAL_SKILL_IDS.has(id)));
  if (main.length === 0 || professional.length * 2 < main.length) return false;
  return main.filter((r) => r.level !== 'missing' && r.level !== 'contradicted').length < main.length * NAMED_ENOUGH;
}
const MIN_ROWS_LONG_POST = 3;

/** The AI judged most of what it read in the post, and quoted this resume at least once. */
function aiReadBoth(ai: AiExtraction | null | undefined, sections: ParsedSection[]): boolean {
  if (!ai) return false;
  const text = sections.map((s) => s.content || '').join('\n');
  const quotes = [...ai.resumeSkills, ...ai.matches].filter((s) => s.resumeQuote && quoteAppearsIn(s.resumeQuote, text)).length;
  return ai.jdRequirements.length >= 3 && ai.matches.length >= ai.jdRequirements.length * 0.7 && quotes >= 1;
}

const MIN_NAMED_TECH = 2;

/** Why the Fit score is not shown, or null when it can be. */
export function withholdReason(x: {
  evidenceGuidance?: ApplicationGuidance;
  domainTier?: string;
  rowCount: number;
  requiredRowCount: number;
  unknownRequired: UnrecognizedTerm[];
  /** Required rows backed by a quoted work or project line. */
  quotedRequired?: number;
  /** The AI read this resume and post well enough to judge them. */
  aiReadBoth?: boolean;
  /** A CS post and a resume that each name enough CS skills: names are all this reading needs. */
  namedBoth?: boolean;
  computerScience?: boolean;
  /** The title says it is a software or IT job. */
  techTitle?: boolean;
  /** Mostly non-technical requirements, and few of them found by name. */
  namesOnlyMiss?: boolean;
  /** Short Required lines the rules could not read. */
  unreadShare?: { unread: string[]; total: number };
  /** Rows that count in Fit, and how long the post is. */
  scoredRowCount?: number;
  postWords?: number;
  /** Required lines that name something HireFlow does not know. */
  unreadRequired?: string[];
}): string | null {
  // "Big Data architect", then a form to fill in: a tech job whose post names nothing to look for.
  if (x.techTitle && !x.aiReadBoth && x.requiredRowCount < 3 && (x.scoredRowCount ?? x.rowCount) < MIN_NAMED_TECH) {
    return `Not scored: this job names ${(x.scoredRowCount ?? x.rowCount) === 0 ? 'no tools or skills' : 'only one tool or skill'}, which is too little to judge a match fairly. If the company's full job post lists more, check your resume against that.`;
  }
  if (x.domainTier === 'unsupported' && !x.computerScience && x.requiredRowCount < 3) {
    return x.rowCount === 0
      ? 'Not scored: HireFlow does not yet model this kind of job, and it found no skills in this post that it can score.'
      : 'Not scored: HireFlow does not yet model this kind of job, and the few skills it found are not enough for a fair score.';
  }
  // Unusual headings or paragraphs instead of bullets make a resume look hard to read, but when three or
  // more Required skills are backed by its own work or project lines, it plainly was read.
  const plainlyRead = x.namedBoth === true || (x.aiReadBoth === true && x.requiredRowCount >= MIN_QUOTED_REQUIRED) || x.domainTier !== 'unsupported' && ((x.quotedRequired ?? 0) >= MIN_QUOTED_REQUIRED ||
    ((x.quotedRequired ?? 0) >= 2 && (x.quotedRequired ?? 0) * 2 >= x.requiredRowCount));
  if (x.evidenceGuidance === 'Insufficient evidence to evaluate' && !plainlyRead) {
    return 'Not scored: HireFlow could not read enough of this post or resume to score the match honestly.';
  }
  if (x.rowCount === 0) return 'Not scored: HireFlow found no skills in this post that it can score.';
  // Half of the post's own requirement lines unread: a score from the other half would mislead.
  const share = x.unreadShare;
  if (!x.aiReadBoth && share && (x.scoredRowCount ?? 0) < FEW_ROWS && share.unread.length >= 2 && share.unread.length * 2 >= share.total) {
    return `Not scored: HireFlow's own rules could read only ${share.total - share.unread.length} of the ${share.total} requirements this post lists (not ${share.unread.slice(0, 3).join('; ')}). Check it again with AI reading to score this job.`;
  }
  // Nursing, teaching, site work: the rules match names, and people in these jobs describe what they did
  // instead. A near-zero from names alone would be a verdict on the wording, not on the person.
  if (!x.aiReadBoth && x.namesOnlyMiss) {
    if (x.computerScience) return 'Not scored: this post asks mostly for people and management skills, which few resumes name word for word. Check it again with AI reading for a fair score.';
    return "Not scored: this kind of work is usually described in a person's own words, and HireFlow's rules match only names. Check it again with AI reading for a fair score.";
  }
  // One skill read out of a full-length post is not a match score, however well the resume shows it.
  if ((x.postWords ?? 0) >= LONG_POST_WORDS && (x.scoredRowCount ?? MIN_ROWS_LONG_POST) < MIN_ROWS_LONG_POST) {
    return `Not scored: HireFlow could read only ${x.scoredRowCount === 1 ? 'one skill' : `${x.scoredRowCount} skills`} in this long post, which is too little for a fair score. Check it again with AI reading, or paste the part that lists the requirements.`;
  }
  // A grade built from "Excel" alone would mislead someone applying for an HR job.
  const unread = x.unreadRequired ?? [];
  if (unread.length >= 2 && x.requiredRowCount < 3 && (x.scoredRowCount ?? 0) < FEW_ROWS && unread.length >= x.requiredRowCount) {
    return `Not scored: HireFlow does not know most of what this post requires yet (${unread.slice(0, 5).join(', ')}), so a score would cover only the smaller part it can read.`;
  }
  if (x.unknownRequired.length >= 3 && x.unknownRequired.length > x.requiredRowCount) {
    return `Not scored: most of what this post requires (${listTerms(x.unknownRequired)}) is not in HireFlow's skill list yet, so a score would cover only the smaller part it can read.`;
  }
  return null;
}

function summaryLine(rows: RequirementRow[]): string {
  const req = rows.filter((r) => r.tag === 'required');
  if (req.length === 0) return 'The post states no skill requirements HireFlow could read.';
  const shown = req.filter((r) => r.level === 'work' || r.level === 'project' || r.level === 'listed').length;
  const held = req.filter((r) => r.held).length;
  const inWork = req.filter((r) => !r.held && (r.level === 'work' || r.level === 'project')).length;
  const listed = req.filter((r) => r.level === 'listed').length;
  const learning = req.filter((r) => r.level === 'learning').length;
  const missing = req.length - shown - learning;
  return `Shows ${shown} of ${req.length} Required items, ${inWork} in work or projects${held ? `, ${held} ${held === 1 ? 'certificate' : 'certificates'} held` : ''}; ${listed} only listed, ${learning ? `${learning} still being learned, ` : ''}${missing} not found.`;
}

/** Says which kind of experience backs each row, and holds its credit to what that kind can show. */
function markExperience(rows: RequirementRow[], typeOfLine: ReadonlyMap<string, ExperienceType>, fresherRole: boolean): void {
  for (const r of rows) {
    if (r.held || !r.resumeQuote || (r.level !== 'work' && r.level !== 'project')) continue;
    if (onlyNearWork(r.resumeQuote)) {
      r.nearWork = true;
      r.creditCap = NEAR_WORK_CREDIT;
      r.fix ??= `This line names ${r.label} and not what you did with it, so it earns part of the points. Start it with what you did yourself.`;
    }
    const type = typeOfLine.get(r.resumeQuote);
    if (!type || type === 'job') continue;
    if (type === 'course' && r.level === 'project' && (r.projectDepth ?? 0) >= COURSE_AS_PROJECT_DEPTH) continue;
    r.experience = type;
    const cap = PROOF_CREDIT[type][fresherRole ? 'fresherRole' : 'otherRole'];
    if (cap < 1) r.creditCap = Math.min(cap, r.creditCap ?? 1);
  }
}

/** Example lines in the field's own terms, never "faster by [X%]". The same item object appears in more than one list. */
function withOwnLines(l: AtsEngineResult['learningPath'], rows: readonly RequirementRow[], computerScience: boolean): AtsEngineResult['learningPath'] {
  const rowName = (id: string) => (computerScience ? rows.find((r) => r.skillIds.length === 1 && r.skillIds[0] === id)?.label : undefined);
  const known = new Map<unknown, (typeof l.items)[number]>();
  const own = (i: (typeof l.items)[number]) => {
    if (!known.has(i)) {
      const item = renamed(i, i.canonical, rowName(i.skillId) ?? i.canonical);
      known.set(i, { ...item, exampleBullet: SKILL_CARDS.get(i.skillId)?.line ?? skillLine(item.canonical, computerScience) });
    }
    return known.get(i)!;
  };
  return { ...l, items: l.items.map(own), byStage: { foundation: l.byStage.foundation.map(own), core: l.byStage.core.map(own), differentiators: l.byStage.differentiators.map(own) } };
}

export function buildRoasterReportV6(given: BuildReportInput): RoasterReportV6 {
  const raw = { ...given, sections: withExperienceSections(readableSections(given.sections ?? [])) };
  // Lines copied from the post into the resume are not evidence of anything.
  const copied = copiedResumeLines(raw.sections ?? [], raw.jdText);
  const own = copied.length > 0 ? { ...raw, ...withoutCopiedEvidence(raw.sections, raw.skillResults, copied) } : raw;
  const postLines = tagJdLines(own.jd.specification);
  const title = titleAsk(own.jdText, postLines);
  const plainLines = [...postLines, ...(title ? [title.line] : []), ...addedLines(own.confirmed ?? [])];
  const askedIds = [...own.skillResults.flatMap((r) => [r.skillId, ...(r.orAlternatives ?? [])]), ...(title?.ids ?? [])];
  const packageJob = isPackageJob(own.jd.roleTitle ?? '');
  const computerScience = isCsPost(askedIds, own.jd.roleTitle ?? '', wideCsNames(plainLines, packageJob));
  // A CS post may name any tool there is: the names the skill list does not hold get their rows here.
  const asked = computerScience ? withAskedNames(own.skillResults, plainLines, employerNamesIn(plainLines, false)) : { results: own.skillResults, lines: plainLines, ids: [], covered: new Map() };
  const input = { ...own, skillResults: asked.results };
  const lines = asked.lines;
  const bodyLines = title ? lines.filter((l) => l.section !== 'title' || l.tag !== 'required') : lines;
  const yearsReading = readYearsAsk(readPost(input.jdText).work, lines);
  const fresherRole = yearsReading.fresherRole;
  const roleParams = paramsForRole(input.params ?? V6_PARAMS, fresherRole);
  const resumeLines = readResumeLines(input.sections ?? []);
  const today = input.today ?? new Date();
  const ruleExperience = readExperience(resumeLines, today);
  const experience = { ...ruleExperience, entries: jobsWithAi(ruleExperience.entries, input.aiExtraction?.facts, today) };
  const facts = readFacts({ postText: input.jdText, resumeLines, entries: experience.entries, ai: input.aiExtraction?.facts });
  const mentionIndex = indexResumeMentions(input.sections ?? [], asked.ids);
  const profile = resumeSkillProfile(
    mentionIndex,
    input.skillResults.some((r) => PROFESSIONAL_SKILL_IDS.has(r.skillId))
  );
  // Thirty skills listed and none of them used anywhere: naming more of them must not add up to a score.
  const stuffed = profile.evidenced === 0 && profile.listedOnly >= roleParams.stuffedListMin;
  const p: V6Params = stuffed ? { ...roleParams, thetaPastCap: 0 } : roleParams;
  const allowance = listedAllowanceFor(profile.evidenced, p, profile.listedOnly);
  const allRows = buildRequirementRows(input.skillResults, input.jd, lines, input.sections, computerScience ? { ...asked, packageJob } : null);
  const ruleRows = own.confirmed ? withConfirmed(allRows, own.confirmed) : allRows;
  const readAi = (x: AiReadingInput) =>
    computerScience
      ? applyCsAiReading({ ...x, index: mentionIndex, doneLines: doneLinesOf(mentionIndex), resumeLines: resumeLines.map((l) => ({ line: l.line, section: l.kind === kindOfSection(l.section) ? l.section : PLACE_OF[l.kind] })) })
      : applyAiReading(x);
  const read = input.aiExtraction
    ? readAi({ rows: ruleRows, reading: input.aiExtraction, lines, sections: input.sections, jd: input.jd, jdText: input.jdText, resumeText: input.resumeText })
    : ruleRows;
  const settled = settleAnswers(own.confirmed ? withoutRemoved(read, allRows, ruleRows) : read, input.answers);
  // "2+ years of experience in site supervision" is answered by those years, so it is not asked a second time as a skill.
  const { ask } = yearsReading;
  const jobTitle = input.jdText.split(/\r?\n/).find((l) => l.trim()) ?? '';
  // Only the field itself is answered by its years. "3+ years in Java, Spring Boot and Kafka" asks for three named skills,
  // and years at work say nothing about any of them (27 Dec 2026: every missing one on such a line used to vanish).
  // "Industrial automation" is read as one skill with another label; a list of names is no field.
  const inField = ask?.field ? [...new Set(scanSkillMentions(ask.field).map((m) => m.skill.id))] : [];
  const isTheField = (r: RequirementRow) => !r.skillIds.some(isCsSkill) && !r.skillIds.some(isAskedName) && (sameWords(r.label, ask!.field!) || (inField.length === 1 && r.skillIds.includes(inField[0])));
  const rows = ask?.field && !computerScience && workedIn(ask.field, experience.entries, jobTitle)
    ? settled.filter((r) => !((r.level === 'missing' || r.level === 'listed') && r.jdQuote.includes(ask.quote.slice(0, 80)) && isTheField(r)))
    : settled;
  markExperience(rows, experience.typeOfLine, fresherRole);
  const years = measureYears(experience.entries, yearsReading, input.resumeText);
  const requiredRows = rows.filter((r) => r.tag === 'required' && !r.notScored);
  const atWork = requiredRows.filter((r) => r.level === 'work').length / Math.max(1, requiredRows.length);
  const yearsRow = yearsCheck(years, yearsReading, experience.entries, atWork, jobTitle);
  const yearsShort = yearsRow?.status === 'check' && !ask?.preferred && (years?.shown ?? 0) + SMALL_GAP_YEARS < (years?.asked ?? 0);
  const eligibility = [...(yearsRow ? [yearsRow] : []), ...extractEligibility({ jdText: facts.post.work, resumeText: input.resumeText, degrees: { asked: facts.post.degree, held: facts.resume.degrees } })];
  const notEligible = eligibility.some((e) => e.status === 'fail');
  const scoredRows = rows.filter((r) => !r.notScored);
  const fitRange = { ...(fitWithRange(scoredRows, p, allowance) ?? { value: 0, low: 0, high: 0 }) };
  // Listed rows past the allowance earn only a small part: say so on the row.
  const counted = countedListedRows(scoredRows, allowance, p);
  let uncounted = 0;
  scoredRows.forEach((r, i) => {
    if (r.level !== 'listed' || counted.has(i)) return;
    uncounted++;
    r.listedUncounted = true;
    r.fix = `Only listed, and past the ${allowance} listed-only skill${allowance === 1 ? '' : 's'} that count${allowance === 1 ? 's' : ''} in full for this resume, so ${stuffed ? 'it earns nothing yet' : 'it earns a small part'}. Add one work or project bullet that shows where you used ${r.label}.`;
  });
  const listedCap: ListedCap = { evidenced: profile.evidenced, listedOnly: profile.listedOnly, allowance, uncounted };
  const unrecognized = findUnrecognizedTerms(bodyLines, rows, input.resumeText, computerScience ? readOnPost(lines) : undefined);
  const unknownRequired = unrecognized.filter((u) => u.tag === 'required');
  const unknownRequiredMissing = unknownRequired.some((u) => !u.inResume);
  const requiredRowCount = scoredRows.filter((r) => r.tag === 'required').length;
  // The Fit score itself counts only skills HireFlow can read. Its low end also counts every skill it
  // cannot score: missing when the resume never names it, listed when it does.
  if (unrecognized.length > 0 && rows.length > 0) {
    const low = fitFromLevels(
      [
        ...scoredRows.map((r) => ({ tag: r.tag, projectDepth: r.projectDepth, creditCap: r.creditCap, level: r.unsure ? stepLevel(r.level, -1) : r.level })),
        ...unrecognized.map((u) => ({ tag: u.tag, level: u.inResume ? ('listed' as const) : ('missing' as const) })),
      ],
      p,
      allowance
    );
    if (low !== null) fitRange.low = Math.min(fitRange.low, low);
  }
  const workLines = workBullets(resumeLines).map((l) => l.line);
  const checks = qualityChecks({
    contactInfo: input.audit.contactInfo,
    // A site training or an internship under its own heading is the experience section.
    missingStandardSections: input.audit.missingStandardSections.filter((s) => !(/experience/i.test(s) && resumeLines.some((l) => l.kind === 'work' || l.kind === 'project'))),
    bullets: input.bullets,
    wordCount: input.audit.wordCount,
    parseQuality: input.parseQuality,
    isFresher: (years?.shown ?? 0) <= 1,
    workLines,
    projects: [...projectTexts(resumeLines.filter((l) => l.section !== 'achievements' && l.section !== 'certifications')).values()],
    rows: scoredRows,
    resumeText: input.resumeText,
  });
  const coverage = jdCoverage(bodyLines);
  const unsectioned = !jdHasSections(input.jd.specification);

  const limits: string[] = [];
  if (!p.calibrated) limits.push('Provisional score: its values have not yet been checked against human screeners.');
  if (listedCap.uncounted > 0) {
    limits.push(
      `Your resume names ${listedCap.listedOnly} skills only in lists and shows ${listedCap.evidenced} in work or project lines, ` +
        (allowance === p.stuffedListAllowance
          ? `so only one listed-only skill counts in full here until a bullet shows some of them. `
          : `so only ${allowance} listed-only skills count in full here (${p.listedAllowanceBase}, plus ${p.listedAllowancePerEvidenced} for each skill a bullet shows). `) +
        `${listedCap.uncounted} more ${stuffed ? 'count once a bullet shows where you used them' : 'earn a small part until a bullet shows where you used them'}.`
    );
  }
  if (!computerScience && input.skillResults.length > 0) limits.push('This does not read as a computer science post. HireFlow is built for computer science jobs, so treat this score as a rough guide.');
  const outsideCs = computerScience ? [...new Set(input.skillResults.filter((r) => ![r.skillId, ...(r.orAlternatives ?? [])].some((id) => isCsSkill(id) || (PROFESSIONAL_SKILL_IDS.has(id) && !(packageJob && isBusinessWord(id))))).map((r) => r.canonical))] : [];
  if (outsideCs.length > 0) limits.push(`The post also names ${outsideCs.slice(0, 5).join(', ')}, outside computer science, so ${outsideCs.length === 1 ? 'it is' : 'they are'} not scored.`);
  if (unsectioned) limits.push('The post has no section headings, so every skill in it is treated as Required.');
  if (coverage.linesRead > 0 && coverage.linesTagged / coverage.linesRead < 0.8) {
    limits.push('HireFlow understood less than 80% of the post, so the score range may be wider than shown.');
  }
  const questions = openQuestions(rows);
  if (questions.length > 0) limits.push(`${questions.length === 1 ? 'One line shows a skill' : `${questions.length} lines show skills`} without naming it. HireFlow counts what the ${questions.length === 1 ? 'line says' : 'lines say'} and asks you to confirm; the low end of the range is the score without ${questions.length === 1 ? 'it' : 'them'}.`);
  const aiRowCount = rows.filter((r) => r.aiRequirement).length;
  if (aiRowCount > 0) {
    limits.push(`${aiRowCount} ${aiRowCount === 1 ? 'requirement was' : 'requirements were'} read by AI, because HireFlow's own skill list has no entry for ${aiRowCount === 1 ? 'it' : 'them'}. Every quoted line was checked against your resume.`);
  }
  if (copied.length > 0) {
    limits.push(`${copied.length} ${copied.length === 1 ? 'line in your resume repeats' : 'lines in your resume repeat'} the job post almost word for word, so ${copied.length === 1 ? 'it is' : 'they are'} not counted. Write what you did in your own words.`);
  }
  if (rows.filter((r) => r.tag === 'required').length === 0) limits.push('No Required skills were found in the post.');
  if (unrecognized.length > 0) limits.push(unrecognizedLimit(unrecognized));

  limits.push('Real screening is done by people; this report shows what your resume makes easy or hard for them to see.');

  const grade = gradeFor(fitRange.value, notEligible, p);
  const hasRequired = rows.some((r) => r.tag === 'required');
  const withheldReason = withholdReason({
    evidenceGuidance: input.evidenceGuidance,
    domainTier: input.domainTier,
    rowCount: rows.length,
    requiredRowCount,
    unknownRequired,
    unreadRequired: unreadRequiredItems(bodyLines, rows),
    unreadShare: unreadShare(bodyLines, rows),
    namesOnlyMiss: namesOnlyMiss(scoredRows),
    scoredRowCount: scoredRows.length,
    postWords: input.jdText.split(/\s+/).filter(Boolean).length,
    namedBoth: computerScience && requiredRowCount >= MIN_QUOTED_REQUIRED && [...mentionIndex.keys()].filter(isCsSkill).length >= MIN_QUOTED_REQUIRED,
    computerScience,
    techTitle: hasTechTitle(own.jd.roleTitle ?? ''),
    aiReadBoth: aiReadBoth(input.aiExtraction, input.sections),
    quotedRequired: scoredRows.filter((r) => r.tag === 'required' && r.resumeQuote && (r.level === 'work' || r.level === 'project')).length,
  });
  const withheld = withheldReason !== null;
  if (!withheld && input.domainTier === 'unsupported') {
    limits.splice(limits.length - 1, 0, aiRowCount > 0
      ? 'HireFlow does not yet model this kind of job, so much of this score rests on the AI reading; the role may ask for more.'
      : 'HireFlow does not yet model this kind of job, so it scores only the technical skills it found; the role may ask for more.');
  }
  return {
    modelVersion: p.modelVersion,
    calibrated: p.calibrated,
    fit: { ...fitRange, grade, notEligible, withheld, withheldReason },
    guidance: withheld
      ? 'Insufficient evidence to evaluate'
      : guidanceFromGrade(grade, notEligible, hasRequired, undefined, input.domainTier, unknownRequiredMissing || yearsShort),
    quality: qualityScore(checks),
    counts: countLevels(scoredRows),
    eligibility,
    fresherRole,
    experience: years,
    requirements: rows,
    qualityChecks: checks,
    fixFirst: orderFixFirst(rows, eligibility, checks, input.jd.jdKind ?? 'standard'),
    jdKind: input.jd.jdKind ?? 'standard',
    summary: withheld ? withheldReason : summaryLine(scoredRows),
    learning: { ...withOwnLines(orderLearningByTag(reconcileLearning(coverRows(input.learning, rows, [...own.skillResults, ...asked.results], input.jd.roleTitle), rows), rows), rows, computerScience), rewrites: rewriteWeakLines(workLines, { computerScience, jdText: input.jdText, skillResults: input.skillResults, headings: () => headingsOf(resumeLines), about: () => aboutPerson(resumeLines), resumeText: input.resumeText }) },
    readMode: input.usedAi ? 'rules_plus_ai' : 'rules',
    jdCoverage: coverage,
    jdUnsectioned: unsectioned,
    unrecognized,
    uncheckedAsks: withAiQuotes(uncheckedAsks(bodyLines, rows, input.resumeText ?? ''), input.aiExtraction),
    listedCap,
    ...(copied.length > 0 ? { copiedLines: copied } : {}),
    questions,
    limits,
    firstLook: firstLook(resumeLines),
    computerScience,
    postTerms: readPostTerms(input.jdText, input.resumeText ?? ''),
  };
}

export const SCORED_TAGS: ScoredTag[] = ['required', 'preferred', 'duties'];

/** TalentLens readiness for a V6 scan: status and score come from the V6 grade and Fit score. */
export function readinessFromV6(
  base: import('../engine/types').TalentLensReadiness,
  v6: RoasterReportV6
): import('../engine/types').TalentLensReadiness {
  if (base.overallStatus === 'Insufficient evidence') {
    return { ...base, bestFitRoles: base.bestFitRoles.map((r) => ({ ...r, score: v6.fit.value })) };
  }
  if (v6.fit.withheld) {
    return {
      ...base,
      overallStatus: 'Insufficient evidence',
      bestFitRoles: base.bestFitRoles.map((r) => ({ ...r, fitStatus: 'Not scored for this post', score: v6.fit.value })),
    };
  }
  const byGrade = {
    A: 'Strong fit',
    B: 'Developing fit',
    C: 'Potential fit with evidence gaps',
    D: 'Low current fit',
  } as const;
  const status = byGrade[v6.fit.grade];
  const req = v6.requirements.filter((r) => r.tag === 'required');
  const shown = req.filter((r) => r.level === 'work' || r.level === 'project' || r.level === 'listed').length;
  return {
    ...base,
    overallStatus: status,
    bestFitRoles: base.bestFitRoles.map((r) => ({
      ...r,
      fitStatus: `${status} · Grade ${v6.fit.grade} · Required shown ${shown}/${req.length}`,
      score: v6.fit.value,
    })),
    missingCompetencies: v6.requirements
      .filter((r) => r.tag === 'required' && (r.level === 'missing' || r.level === 'learning' || r.level === 'contradicted'))
      .map((r) => r.label)
      .slice(0, 4),
    threeNextActions: v6.fixFirst.map((f) => f.text).slice(0, 3),
  };
}
