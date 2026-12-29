// Projects, certificates and open source chosen for one job post and one resume.
//
// What decides a suggestion:
//   1. what the post asks for that the resume does not show yet (Required counts most),
//   2. how close it is to the work the post describes, in the post's own words,
//   3. what this person already knows, and what they have already built,
//   4. their career stage.
// When several fit equally well, the choice differs from person to person (but never changes for the
// same resume and post), so everyone applying to one job is not told to build the same thing.
// Every reason shown is taken from the post, the resume or the catalogue. Nothing here changes a score.
import type { EvidenceLevel, ScoredTag } from '../ats/v6/types';
import { readPost } from '../ats/facts/post';
import { BRIEF_LIST } from '../suite/briefs/briefIndex';
import type { ProjectBrief } from '../suite/briefs/briefCore';
import { ALL_OPPORTUNITIES } from '../suite/credentials/data/opportunitiesData';
import type { OpportunityRecord } from '../suite/credentials/types';
import openSourceData from '../../data/suite/open-source-projects.json';
import briefSteps from '../../data/suite/project-briefs.steps.json';
import { CERTIFICATE_SKILLS, COMMON_SKILLS, FIELD_BY_KIND, LANGUAGE_IDS, PROOF_BY_KIND, ROLE_FIELDS, SAME_KIND, SOFTWARE_KINDS, SUGGEST_PARAMS as P } from './params';
import { WRITTEN_IN } from '../../config/impliedSkills';
import { SKILL_CARDS } from '../ats/knowledge/cards';
import { canon, careerStage, covers, industryOf, skillKind, skillName, skillsOf, stableNumber, wordsOf, workText, type CareerStage } from './jobText';

export interface SuggestNeed {
  label: string;
  skillIds: string[];
  /** A choice ("Jenkins or GitHub Actions"): the post's word for each entry, and the one the resume shows. */
  names?: Record<string, string>;
  shownId?: string;
  tag: ScoredTag;
  level: EvidenceLevel;
  /** The post's own words. */
  quote: string;
  /** A certificate the resume says was passed. */
  held?: boolean;
}

export interface SuggestInput {
  roleTitle: string;
  jobText: string;
  resumeText: string;
  needs: SuggestNeed[];
  /** What is known about the employer, e.g. its industry. */
  about?: string;
  /** For the career stage; the caller passes the year so results can be repeated. */
  year: number;
}

export interface OpenSourceProject {
  id: string; repo: string; name: string; what: string; languages: string[]; skills: string[];
  area: string; url: string; guideUrl: string; lastCommit: string; checkedOn: string;
}

export interface SuggestedProject {
  brief: ProjectBrief;
  reason: string;
  /** Skills the post asks for that the resume does not show yet. */
  proves: string[];
  /** Skills the post asks for that the resume already shows. */
  builds: string[];
  /** Lines of the post this project answers, word for word. */
  answers: Array<{ quote: string; label: string }>;
  /** How to shape the project for this post. */
  shape: string[];
  score: number;
}

export interface SuggestedCertificate { record: OpportunityRecord; reason: string; proves: string[]; namedInPost: boolean; score: number }
export interface SuggestedOpenSource { project: OpenSourceProject; reason: string; proves: string[]; youKnow: string[]; score: number }
export interface SuggestedProgram { record: OpportunityRecord; reason: string }
/** For work the project library does not cover: one sample of work built from the post itself. */
export interface OwnProject { title: string; steps: string[]; /** Set when it comes from a skill card: why this one. */ reason?: string }

export interface Suggestions {
  projects: SuggestedProject[];
  /** The next best projects, for "Show others". */
  moreProjects: SuggestedProject[];
  ownProject: OwnProject | null;
  certificates: SuggestedCertificate[];
  openSource: SuggestedOpenSource[];
  program: SuggestedProgram | null;
  stage: CareerStage;
}

const OPEN_SOURCE = openSourceData as OpenSourceProject[];
const STEPS = briefSteps as Record<string, string[]>;

// ── The catalogue, read once ────────────────────────────────

/** Words like "error budget" or "scheduling" read as office skills in an engineering brief. */
const OFFICE_KINDS = new Set(['business_ops', 'design_ux', 'core_engineering']);

interface BriefFacts { brief: ProjectBrief; core: Set<string>; all: Set<string>; words: Map<string, number>; norm: number; titleWords: Set<string>; languages: string[]; mainLanguages: string[] }

let briefFacts: BriefFacts[] | null = null;
let wordWeight: Map<string, number> = new Map();
let skillRarity: Map<string, number> = new Map();

function tally(words: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of words) m.set(w, (m.get(w) ?? 0) + 1);
  return m;
}

/** The languages a set of skills is written in: Flutter is Dart even when the brief does not say so. */
function languagesIn(ids: ReadonlySet<string>): string[] {
  const out = new Set([...ids].filter((id) => LANGUAGE_IDS.has(id)));
  for (const [language, tools] of Object.entries(WRITTEN_IN)) {
    if (LANGUAGE_IDS.has(language) && !OPTIONAL_LANGUAGES.has(language) && tools.some((t) => ids.has(t))) out.add(language);
  }
  return [...out];
}
/** Every web project touches these, so using them does not make a project off-stack. */
const OPTIONAL_LANGUAGES = new Set(['sql', 'html', 'css']);

/** What the project is written in: the language its title names, or the first one in its tools. */
function mainLanguagesOf(b: ProjectBrief): string[] {
  const own = (xs: string[]) => languagesIn(skillsOf(xs)).filter((l) => !OPTIONAL_LANGUAGES.has(l));
  const titled = own([b.title]);
  if (titled.length > 0) return titled;
  for (const t of b.techStack) {
    const found = own([t]);
    if (found.length > 0) return found;
  }
  return [];
}

function library(): BriefFacts[] {
  if (briefFacts) return briefFacts;
  const fin = (b: ProjectBrief) => b.track === 'fintech-payments';
  const raw = BRIEF_LIST.map((brief) => {
    const clean = (s: Set<string>) => new Set([...s].filter((id) => fin(brief) || !OFFICE_KINDS.has(skillKind(id))));
    // "Hypothesis" in a tech stack is a Python testing library, not statistics.
    const plain = (xs: string[]) => xs.map((x) => x.replace(/\bhypothesis\b(?!\s+test)/gi, 'property-based tests'));
    const core = clean(skillsOf(plain([...brief.techStack, brief.title, brief.domain])));
    const all = clean(new Set([...core, ...skillsOf(plain([...brief.coveredSkills, ...(brief.canonicalSkills ?? [])]))]));
    const text = [brief.title, brief.title, brief.domain, brief.summary, brief.problemStatement, ...brief.coveredSkills, ...brief.techStack, brief.realWorldAnchor?.system, ...(STEPS[brief.id] ?? [])].filter(Boolean).join(' ');
    return { brief, core, all, tf: tally(wordsOf(text)), titleWords: new Set(wordsOf(brief.title)), languages: languagesIn(core), mainLanguages: mainLanguagesOf(brief) };
  });
  const n = raw.length;
  const df = new Map<string, number>();
  const sf = new Map<string, number>();
  for (const b of raw) {
    for (const w of b.tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    for (const s of b.all) sf.set(s, (sf.get(s) ?? 0) + 1);
  }
  wordWeight = new Map([...df].map(([w, d]) => [w, Math.log((n + 1) / (d + 1))]));
  skillRarity = new Map([...sf].map(([s, d]) => [s, Math.log((n + 1) / (d + 1)) / Math.log(n + 1)]));
  briefFacts = raw.map(({ tf, ...b }) => {
    const words = new Map([...tf].map(([w, c]) => [w, (1 + Math.log(c)) * (wordWeight.get(w) ?? 0)]));
    return { ...b, words, norm: Math.hypot(...words.values()) || 1 };
  });
  return briefFacts;
}

// ── The post and the person ─────────────────────────────────

interface Need extends SuggestNeed { ids: string[]; weight: number; words: Set<string> }

interface Reading {
  needs: Need[];
  /** Sum of the biggest needs: full marks for covering them. */
  full: number;
  jobWords: Map<string, number>;
  jobNorm: number;
  jobSkills: Set<string>;
  known: Set<string>;
  shownWords: Set<string>[];
  stage: CareerStage;
  industry: ReturnType<typeof industryOf>;
  person: string;
  role: (typeof ROLE_FIELDS)[number] | null;
}

/** Taught in every computer science degree and asked for in fresher software posts. */
const CS_BASICS = new Set(['dsa', 'oop', 'operating_systems', 'dbms_fundamentals']);
const fieldOf = (title: string) => ROLE_FIELDS.find((f) => f.re.test(title)) ?? null;

/** The field of a job: by its title, or, when the title says little, by the skills the post asks for. */
function fieldFor(title: string, needs: Need[]): Reading['role'] {
  const byTitle = fieldOf(title);
  if (byTitle) return byTitle;
  // "Communication" is asked for everywhere, so it does not count for or against software work.
  const asked = needs.filter((n) => n.ids.length > 0 && !n.ids.every((id) => id === 'communication_skills'));
  const kinds = asked.map((n) => (n.ids.some((id) => CS_BASICS.has(id)) ? 'languages' : n.ids.map(skillKind).find((k) => SOFTWARE_KINDS.has(k))));
  const software = kinds.filter((k): k is string => !!k);
  // Tools alone (SQL, a cloud) also appear in sales and office posts: some programming must be asked for.
  const codes = kinds.some((k) => k === 'languages' || k === 'frontend' || k === 'mobile') || kinds.filter((k) => k === 'backend').length > 1;
  if (software.length < 2 || !codes || software.length < asked.length * 0.6) return null;
  const main = Object.keys(FIELD_BY_KIND).find((k) => software.filter((x) => x === k).length > software.length / 2);
  return fieldOf(main ? FIELD_BY_KIND[main] : 'Software Engineer');
}

const isShown = (l: EvidenceLevel) => l === 'work' || l === 'project';

function read(input: SuggestInput): Reading {
  library();
  const work = workText(readPost(input.jobText).work);
  const titleSkills = skillsOf([input.roleTitle]);
  const needs: Need[] = input.needs.map((r) => {
    const ids = r.skillIds.length ? [...new Set(r.skillIds.map(canon))] : [...skillsOf([r.label])];
    const inTitle = ids.some((id) => titleSkills.has(id));
    const rare = inTitle ? 1 : ids.length ? Math.max(...ids.map((id) => (COMMON_SKILLS.has(id) ? 0.1 : Math.min(0.85, skillRarity.get(id) ?? 0.7)))) : 0.7;
    return { ...r, label: r.label.replace(/ OR /g, ' or '), ids, words: new Set(wordsOf(`${r.label} ${r.quote}`)), weight: P.tag[r.tag] * P.level[r.level] * (0.3 + 0.7 * rare) * (inTitle ? 1.5 : 1) };
  });
  const top = needs.map((n) => n.weight).sort((a, b) => b - a).slice(0, P.needsForFullMarks);
  const tf = tally(wordsOf([input.roleTitle, input.roleTitle, work, ...input.needs.map((n) => `${n.label} ${n.quote}`)].join(' ')));
  const jobWords = new Map([...tf].filter(([w]) => wordWeight.has(w)).map(([w, c]) => [w, (1 + Math.log(c)) * wordWeight.get(w)!]));
  const lines = input.resumeText.split(/\r?\n/).filter((l) => l.trim());
  const notYet = new Set(needs.filter((n) => n.level === 'learning' || n.level === 'contradicted').flatMap((n) => n.ids));
  return {
    needs,
    full: top.reduce((a, b) => a + b, 0) || 1,
    jobWords,
    jobNorm: Math.hypot(...jobWords.values()) || 1,
    jobSkills: new Set([...needs.flatMap((n) => n.ids), ...skillsOf(work.split('\n'))]),
    // Named while being learned is not known yet: "Builds on your Kafka" would be wrong.
    known: new Set([...skillsOf(lines)].filter((id) => !notYet.has(id))),
    shownWords: lines.map((l) => new Set(wordsOf(l))).filter((s) => s.size >= 2),
    // Two years on a building site do not make someone experienced for a Java post.
    stage: input.needs.length > 0 && !input.needs.some((n) => n.level === 'work') ? 'student' : careerStage(input.resumeText, input.year),
    industry: industryOf(`${input.roleTitle}\n${work}`, input.about),
    person: input.resumeText.toLowerCase().replace(/\s+/g, ' ').trim(),
    role: fieldFor(input.roleTitle, needs),
  };
}

const sameKindIn = (have: ReadonlySet<string>, want: string): string | null => {
  const group = SAME_KIND.find((g) => g.ids.includes(want));
  return group?.ids.find((id) => id !== want && have.has(id)) ?? null;
};

/** "Jenkins or GitHub Actions" answered by a GitHub Actions project is about GitHub Actions. */
const nameFor = (need: Need, id: string): string => Object.entries(need.names ?? {}).find(([k]) => k === id || canon(k) === id)?.[1] ?? need.label;

/** The needs a set of skills answers, with full or partial credit. */
function answered(needs: Need[], have: ReadonlySet<string>, titleWords?: ReadonlySet<string>): Array<{ need: Need; credit: number; name: string }> {
  const out: Array<{ need: Need; credit: number; name: string }> = [];
  for (const need of needs) {
    const met = need.ids.find((id) => covers(have, id));
    const near = met ? undefined : need.ids.find((id) => sameKindIn(have, id));
    if (met) out.push({ need, credit: 1, name: nameFor(need, met) });
    else if (near) out.push({ need, credit: P.sameKindCredit, name: nameFor(need, near) });
    // A requirement the taxonomy has no entry for ("rate limiting") still matches a title that says it.
    else if (!need.ids.length && titleWords && wordsOf(need.label).length > 0 && wordsOf(need.label).every((w) => titleWords.has(w))) out.push({ need, credit: 1, name: need.label });
  }
  return out;
}

const clip = (s: string, n = 150) => {
  const t = s.replace(/^[\s\-•*▪●–·]+/, '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`;
};
const uniq = (xs: string[]) => [...new Set(xs)];
const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// ── Projects ────────────────────────────────────────────────

interface Scored { f: BriefFacts; hits: Array<{ need: Need; credit: number; name: string }>; needs: number; job: number; background: number; total: number }

const LEVEL_FIT: Record<CareerStage, Record<string, number>> = {
  student: { beginner: 1, intermediate: 0.8, advanced: 0.3 },
  early: { beginner: 0.6, intermediate: 1, advanced: 0.7 },
  experienced: { beginner: 0.2, intermediate: 0.8, advanced: 1 },
};

function scoreProjects(r: Reading): Scored[] {
  const raw = library().map((f) => {
    let dot = 0;
    for (const [w, v] of r.jobWords) dot += v * (f.words.get(w) ?? 0);
    return { f, sim: dot / (r.jobNorm * f.norm) };
  });
  const best = Math.max(...raw.map((x) => x.sim), 1e-9);
  const closest = [...raw].sort((a, b) => b.sim - a.sim)[Math.min(29, raw.length - 1)].sim;
  const out: Scored[] = [];
  /** Right kind of work, but none of the post's named skills: used only when there is little else. */
  const nearby: Scored[] = [];
  /** More than this student can start on: shown only when nothing else fits the post. */
  const stretch: Scored[] = [];
  for (const { f, sim } of raw) {
    if (sim < (r.role ? P.minSharedWords : P.minSharedWordsOtherFields)) continue;
    // A second need answered by the same ids ("REST APIs", "API design") still counts, but less.
    const hits = answered(r.needs, f.all, f.titleWords).map((h) => ({ ...h, credit: h.credit * (h.need.ids.some((id) => covers(f.core, id)) || !h.need.ids.length || h.credit < 1 ? 1 : 0.7) }));
    const needs = Math.min(1, hits.reduce((s, h) => s + h.need.weight * h.credit, 0) / r.full);
    // Outside the job's own field, sharing only a language or a skill everyone lists says nothing about the work.
    const plain = (id: string) => LANGUAGE_IDS.has(id) || COMMON_SKILLS.has(id) || !covers(f.all, id) && !sameKindIn(f.all, id);
    if (r.role && !r.role.tracks.includes(f.brief.track ?? '') && hits.every((h) => h.need.ids.length > 0 && h.need.ids.every(plain))) continue;
    const sameWork = !!r.role && r.role.tracks.includes(f.brief.track ?? '') && sim >= closest && !f.brief.id.startsWith('cert-');
    if (needs < P.minProjectNeeds && !sameWork) continue;
    const stack = [...f.core].filter((id) => id !== 'docker' && id !== 'docker_compose');
    const knownShare = stack.length ? stack.filter((id) => covers(r.known, id)).length / stack.length : 0;
    // Best when about half is familiar: something to stand on, and something new to show.
    const background = knownShare <= 0.5 ? knownShare * 2 : 1 - (knownShare - 0.5) * 0.6;
    let total = P.project.needs * needs + P.project.jobText * (sim / best) + P.project.role * (r.role ? [1, 0.75, 0.6, 0.6][r.role.tracks.indexOf(f.brief.track ?? '')] ?? 0 : 0.4) + P.project.background * background + P.project.level * LEVEL_FIT[r.stage][f.brief.difficulty];
    if (r.stage === 'student' && f.brief.difficulty === 'advanced') total *= 0.85;
    // Exam practice labs prove less than a project; the exam itself is suggested as a certificate.
    const lab = f.brief.id.startsWith('cert-');
    if (lab) { if (!r.role || r.stage === 'student') continue; total *= 0.5; }
    if (r.industry?.tracks?.includes(f.brief.track ?? '')) total += 0.05;
    // A language that neither the person knows nor the post asks for makes a project unrealistic.
    // Evaluation of 25 Dec 2026: a Go reverse proxy for a Windows admin, Rust and Go builds for a C++ role. When the
    // post names a language, a project must use one of the post's languages. When it names none, a project in a
    // language the person does not know only ranks lower.
    if (f.languages.length) {
      const postLanguages = languagesIn(r.jobSkills).filter((id) => !OPTIONAL_LANGUAGES.has(id));
      if (postLanguages.length > 0) {
        // The post's own languages decide; one the person knows from elsewhere is still off-stack here.
        if (f.mainLanguages.length > 0 && !f.mainLanguages.some((l) => postLanguages.includes(l))) continue;
        // A language the post lists only as a plus ranks below one it requires.
        const required = new Set(r.needs.filter((n) => n.tag === 'required').flatMap((n) => n.ids).filter((id) => LANGUAGE_IDS.has(id)));
        if (required.size && !f.languages.some((l) => required.has(l))) total *= 0.5;
      } else if (!f.languages.some((l) => r.known.has(l))) total *= 0.6;
    }
    // Already on the resume: a project whose title words are nearly all in one resume line.
    const size = f.titleWords.size;
    if (size && r.shownWords.some((line) => [...f.titleWords].filter((w) => line.has(w)).length / size >= 0.6)) total *= 0.45;
    // A first job seeker cannot finish these, and an unfinished project proves nothing (26 Dec 2026).
    if (r.stage === 'student' && f.brief.difficulty === 'advanced') continue;
    // Someone still learning React starts with the card's own small project, not a multi-tenant app in Next.js.
    const tooFar = r.stage === 'student' && f.brief.difficulty === 'intermediate' && knownShare < P.studentKnownShare;
    const near = needs < P.minProjectNeeds || lab;
    if (total >= (!r.role ? P.minProjectScoreOtherFields : near ? P.minNearbyScore : P.minProjectScore)) (tooFar ? stretch : near ? nearby : out).push({ f, hits, needs, job: sim / best, background, total });
  }
  const order = (a: Scored, b: Scored) => b.total - a.total || a.f.brief.id.localeCompare(b.f.brief.id);
  if (out.length === 0 && stretch.length > 0) return stretch.sort(order);
  return [...out.sort(order), ...(out.length < P.projects ? nearby.filter((s) => s.hits.length > 0 || !s.f.languages.length || s.f.languages.some((l) => r.known.has(l) || r.jobSkills.has(l))).sort(order).slice(0, P.projects * 2) : [])];
}

/** The best by a measure; near-equals are settled per person, always the same way for the same resume. */
function choose(pool: Scored[], measure: (s: Scored) => number, person: string, window: number = P.tieWindow): Scored | null {
  let best = -Infinity;
  for (const s of pool) best = Math.max(best, measure(s));
  const equal = pool.filter((s) => measure(s) >= best - window);
  return equal.sort((a, b) => stableNumber(person + a.f.brief.id) - stableNumber(person + b.f.brief.id))[0] ?? null;
}

const alike = (a: BriefFacts, b: BriefFacts): number => {
  const shared = [...a.core].filter((x) => b.core.has(x) && !COMMON_SKILLS.has(x)).length;
  const min = Math.max(1, Math.min([...a.core].filter((x) => !COMMON_SKILLS.has(x)).length, [...b.core].filter((x) => !COMMON_SKILLS.has(x)).length));
  return (a.brief.track === b.brief.track ? 0.35 : 0) + 0.65 * (shared / min);
};

function shapeFor(s: Scored, r: Reading): string[] {
  const out: string[] = [];
  const swaps = new Map<string, string[]>();
  for (const h of s.hits) {
    for (const want of h.need.ids) {
      if (covers(s.f.all, want)) continue;
      const has = sameKindIn(s.f.core, want);
      if (has && !r.jobSkills.has(has)) swaps.set(has, uniq([...(swaps.get(has) ?? []), skillName(want)]));
    }
  }
  for (const [has, wants] of [...swaps].slice(0, 2)) out.push(`Use ${wants.slice(0, 2).join(' or ')} instead of ${skillName(has)}, because this post asks for ${wants.length > 1 ? 'them' : 'it'}.`);
  const steps = STEPS[s.f.brief.id] ?? [];
  const wanted = s.hits.filter((h) => !isShown(h.need.level));
  let pick: { step: string; label: string; n: number } | null = null;
  for (const step of steps) {
    const words = new Set(wordsOf(step));
    const ids = skillsOf([step]);
    for (const h of wanted.length ? wanted : s.hits) {
      const n = (h.need.ids.some((id) => covers(ids, id)) ? 2 : 0) + [...h.need.words].filter((w) => words.has(w)).length;
      if (n > (pick?.n ?? 0)) pick = { step, label: h.name, n };
    }
  }
  if (pick) out.push(`Spend the most effort on the step "${pick.step}". It is the part that shows ${pick.label}.`);
  if (r.industry) out.push(`Use sample data about ${r.industry.theme}, close to what this employer works on.`);
  return out;
}

function describe(s: Scored, r: Reading, reason: string): SuggestedProject {
  const sorted = [...s.hits].sort((a, b) => b.need.weight * b.credit - a.need.weight * a.credit);
  const full = sorted.filter((h) => h.credit > P.sameKindCredit || h.need.ids.some((id) => covers(s.f.all, id)));
  const answers: SuggestedProject['answers'] = [];
  for (const h of sorted) {
    const quote = clip(h.need.quote);
    if (quote.length > 12 && !answers.some((a) => a.quote === quote)) answers.push({ quote, label: h.name });
    if (answers.length === 2) break;
  }
  return {
    brief: s.f.brief,
    reason,
    proves: uniq(full.filter((h) => !isShown(h.need.level)).map((h) => h.name)),
    builds: uniq(full.filter((h) => isShown(h.need.level)).map((h) => h.name)),
    answers,
    shape: shapeFor(s, r),
    score: Number(s.total.toFixed(3)),
  };
}

function pickProjects(r: Reading): { projects: SuggestedProject[]; more: SuggestedProject[] } {
  const pool = scoreProjects(r);
  const used: Scored[] = [];
  const done = new Set<Need>();
  const fresh = (s: Scored) => Math.min(1, s.hits.reduce((n, h) => n + (done.has(h.need) ? 0.25 : 1) * h.need.weight * h.credit, 0) / r.full);
  const apart = (s: Scored) => Math.max(0, ...used.map((u) => alike(u.f, s.f)));
  const take = (measure: (s: Scored) => number): Scored | null => {
    const s = choose(pool.filter((x) => !used.includes(x)), (x) => measure(x) - 0.3 * apart(x), r.person, r.stage === 'student' ? P.tieWindowStudent : P.tieWindow);
    if (!s) return null;
    used.push(s);
    s.hits.forEach((h) => done.add(h.need));
    return s;
  };
  const knownIn = (s: Scored) => [...s.f.core].filter((id) => r.known.has(id) && !COMMON_SKILLS.has(id)).map(skillName);
  const gaps = (s: Scored) => uniq(s.hits.filter((h) => !isShown(h.need.level) && h.credit > P.sameKindCredit).sort((a, b) => b.need.weight - a.need.weight).map((h) => h.name));
  const told = new Set<string>();
  // The reason is worked out after the choice, from what is true of it.
  const reasonFor = (s: Scored, aim: 'needs' | 'job' | 'background'): string => {
    const all = gaps(s);
    const mine = knownIn(s).slice(0, 2);
    const added = all.filter((g) => !told.has(g) && !mine.includes(g));
    const first = told.size === 0;
    all.forEach((g) => told.add(g));
    if (first && all.length > 1) return `Shows ${all.length} skills this post asks for that your resume does not show yet`;
    if (aim === 'job' && s.job >= 0.8 && inRole(s)) return 'Close to the daily work this post describes';
    if (aim === 'background' && mine.length) return `Builds on your ${join(mine)}${added.length ? ` and adds ${added[0]}` : ''}`;
    if (added.length) return `Adds ${join(added.slice(0, 2))}, which this post asks for`;
    if (all.length) return `Another way to show ${join(all.slice(0, 2))}`;
    return s.hits.length ? 'Goes deeper into skills this post asks for and you already show' : 'The same kind of work this post describes';
  };
  const inRole = (s: Scored) => !r.role || r.role.tracks.includes(s.f.brief.track ?? '');
  const out: SuggestedProject[] = [];
  const add = (s: Scored | null, aim: 'needs' | 'job' | 'background') => { if (s) out.push(describe(s, r, reasonFor(s, aim))); };
  add(take((s) => s.total), 'needs');
  add(take((s) => 0.3 * s.job + 0.35 * s.total + 0.35 * fresh(s) + (r.role && inRole(s) ? 0.12 : 0)), 'job');
  add(take((s) => 0.35 * s.background + 0.35 * s.total + 0.3 * fresh(s)), 'background');
  while (out.length < P.projects * 3) {
    const s = take((x) => 0.6 * x.total + 0.4 * fresh(x));
    if (!s) break;
    add(s, s.job >= 0.8 ? 'job' : 'background');
  }
  return { projects: out.slice(0, P.projects), more: out.slice(P.projects) };
}

// ── Certificates ────────────────────────────────────────────

const GENERIC_CERT_WORD = /^(?:certif\w*|professional|associate|foundations?|fundamentals?|practitioner|exam(?:ination)?|level|series|course|specialization|official|and|the|for|of|in|to|a|an|by|\d.*|v\d.*)$/i;
let certFacts: Array<{ o: OpportunityRecord; core: Set<string>; all: Set<string>; words: Set<string>; acronyms: string[] }> | null = null;

function certificates() {
  certFacts ??= ALL_OPPORTUNITIES.filter((o) => o.kind === 'certification' && o.verificationStatus !== 'expired' && o.officialUrl).map((o) => {
    const listed = CERTIFICATE_SKILLS[o.id]?.map(canon);
    const core = listed ? new Set(listed.slice(0, 1)) : skillsOf([o.name]);
    return {
      o, core, all: listed ? new Set(listed) : new Set([...core, ...skillsOf(o.relatedSkills)]),
      words: new Set(wordsOf([o.name, ...o.relatedSkills, ...o.targetRoles].join(' '))),
      acronyms: uniq((o.name.match(/\b[A-Z][A-Z0-9-]{2,}\b/g) ?? []).filter((a) => !/^(?:AWS|IBM|SAP|NPTEL|SWAYAM|IIT|IISC|IGBC|LEED|GRIHA|NISM|CFA|SQL|API)$/i.test(a))),
    };
  });
  return certFacts;
}

/** True when the post names this certificate, or a certificate from this maker for this skill. */
function namedCertificate(name: string, acronyms: string[], lines: string[]): boolean {
  const words = name.split(/[^A-Za-z0-9+#]+/).filter((w) => w.length > 1 && !GENERIC_CERT_WORD.test(w));
  return lines.some((l) => acronyms.some((a) => new RegExp(`\\b${a}\\b`).test(l)) || (/certif|credential|licen[cs]e/i.test(l) && words.length > 0 && words.slice(0, 2).every((w) => new RegExp(`\\b${w.replace(/[+#]/g, '\\$&')}\\b`, 'i').test(l))));
}

function pickCertificates(r: Reading, input: SuggestInput): SuggestedCertificate[] {
  const lines = workText(readPost(input.jobText).work).split('\n');
  const title = new Set(wordsOf(input.roleTitle));
  const scored = certificates().flatMap((c) => {
    if (namedCertificate(c.o.name, c.acronyms, input.resumeText.split('\n').filter((l) => /certif|badge|licen/i.test(l)))) return [];
    // "CKA or CKAD": one of them is on the resume, so the other is not worth its fee for this post.
    const askedOn = lines.filter((l) => namedCertificate(c.o.name, c.acronyms, [l]));
    if (askedOn.length > 0 && askedOn.every((l) => input.needs.some((n) => n.held && n.skillIds.length > 1 && clip(n.quote) === clip(l)))) return [];
    const named = askedOn.length > 0;
    const hits = answered(r.needs, c.all).filter((h) => h.credit === 1);
    const need = Math.min(1, hits.reduce((s, h) => s + h.need.weight * (h.need.ids.some((id) => covers(c.core, id)) ? 1 : c.all.size > 8 ? 0.3 : 0.45), 0) / r.full);
    if (!named && need < 0.1) return [];
    let dot = 0; let all = 0;
    for (const [w, v] of r.jobWords) { all += v; if (c.words.has(w)) dot += v; }
    const role = title.size ? [...title].filter((w) => c.words.has(w)).length / title.size : 0;
    const level = c.o.level ?? 'foundation';
    const fits = r.stage === 'experienced' ? (level === 'foundation' ? 0.45 : 1) : level === 'foundation' || level === 'associate' ? 1 : 0.4;
    const costly = r.stage !== 'experienced' && (c.o.flags ?? []).includes('high_cost');
    // One narrow use of a skill (a healthcare imaging workshop for a data post) is not what the post asks for.
    if (!named && level === 'specialty') return [];
    const field = !r.role ? 0.8 : r.role.fields.includes(c.o.category[0]) ? 1 : 0.5;
    // The skill cards say, skill by skill, which certificate is worth taking and where none is (26 Dec 2026).
    const verdictOf = (h: (typeof hits)[number]) => h.need.ids.map((id) => SKILL_CARDS.get(id)?.certificate).find((x) => x !== undefined);
    const forRole = (roles?: string) => !roles || new RegExp(`\\b(?:${roles})`, 'i').test(input.roleTitle);
    const advised = hits.some((h) => { const v = verdictOf(h); return v !== undefined && 'id' in v && v.id === c.o.id && forRole(v.roles) && !(r.stage === 'student' && level === 'professional'); });
    // Not advised by a card: it must be about a skill that has no card yet, and be named after that skill.
    if (!named && !advised && !hits.some((h) => verdictOf(h) === undefined && h.need.ids.some((id) => covers(c.core, id)))) return [];
    let score = 0.62 * need + 0.2 * Math.min(1, (dot / (all || 1)) * 6) + 0.18 * role;
    score = score * field * (0.55 + 0.45 * fits) * (costly ? 0.75 : 1) + (named ? 0.6 : 0) + (advised ? 0.2 : 0);
    if (score < P.minCertificate) return [];
    return [{ c, named, hits, score }];
  }).sort((a, b) => b.score - a.score || a.c.o.id.localeCompare(b.c.o.id));
  const out: SuggestedCertificate[] = [];
  const makers = new Set<string>();
  const seen = new Set<string>();
  for (const s of scored) {
    if (out.length >= P.certificates) break;
    const gaps = uniq([...s.hits].sort((a, b) => b.need.weight - a.need.weight).filter((h) => !isShown(h.need.level)).map((h) => h.name));
    const shown = uniq(s.hits.filter((h) => isShown(h.need.level)).map((h) => h.name));
    // The second one must add something the first does not.
    if (out.length && !s.named && (makers.has(s.c.o.organizer) || !gaps.some((g) => !seen.has(g)))) continue;
    const topic = gaps[0] ?? shown[0];
    if (!s.named && !topic) continue;
    if (!s.named && s.hits.every((h) => h.need.ids.every((id) => COMMON_SKILLS.has(id)))) continue;
    makers.add(s.c.o.organizer);
    gaps.forEach((g) => seen.add(g));
    out.push({
      record: s.c.o, namedInPost: s.named, proves: gaps.slice(0, 4), score: Number(s.score.toFixed(3)),
      reason: s.named ? 'This post asks for it by name' : gaps.length ? `Teaches ${join(gaps.slice(0, 2))}, which this post asks for and your resume does not show yet` : `Backs up your ${topic}, which this post asks for`,
    });
  }
  return out;
}

// ── Open source ─────────────────────────────────────────────

let ossFacts: Array<{ p: OpenSourceProject; all: Set<string>; langs: Set<string>; words: Set<string> }> | null = null;

/** Asked in interviews, not built: they never lead the list of things to make. */
const THEORY = new Set(['tcp_ip', 'operating_systems', 'dbms_fundamentals', 'dsa', 'oop', 'design_patterns', 'communication_skills', 'git', 'github', 'jira']);

/**
 * For students and people early in their work: repositories the skill cards mark as a realistic first contribution, for
 * what the post asks and the person already knows. Kafka's own source is not where a fresher starts.
 */
function firstRepositories(r: Reading): SuggestedOpenSource[] {
  if (r.stage === 'experienced') return [];
  const out: SuggestedOpenSource[] = [];
  const first = (id: string) => SKILL_CARDS.has(id) && !SKILL_CARDS.get(id)!.openSource.later;
  const knows = (n: Need) => n.ids.some((id) => r.known.has(id) && first(id));
  // Reading and fixing code starts from what the person has used; interview subjects come last.
  const rank = (n: Need) => (n.ids.every((id) => THEORY.has(id)) ? 0 : 4) + (isShown(n.level) && knows(n) ? 2 : 0) + (knows(n) ? 1 : 0);
  const byWeight = [...r.needs].sort((a, b) => rank(b) - rank(a) || P.tag[b.tag] - P.tag[a.tag] || b.weight - a.weight);
  for (const need of byWeight) {
    if (out.length >= P.openSource) break;
    if (need.ids.every((id) => THEORY.has(id) && id !== 'git' && id !== 'github')) continue;
    const id = need.ids.find((x) => first(x) && r.known.has(x)) ?? need.ids.find(first);
    if (!id) continue;
    const repo = SKILL_CARDS.get(id)!.openSource;
    if (out.some((o) => o.project.repo === repo.name)) continue;
    const listed = OPEN_SOURCE.find((o) => o.repo === repo.name);
    out.push({
      project: listed ?? { id: `card-${id}`, repo: repo.name, name: repo.name.split('/')[1], what: repo.start.replace(/\.$/, ''), languages: [], skills: [skillName(id)], area: 'first', url: repo.url, guideUrl: repo.url, lastCommit: '', checkedOn: '' },
      proves: [nameFor(need, id)], youKnow: r.known.has(id) ? [skillName(id)] : [], score: 1, reason: `A realistic first contribution, for ${nameFor(need, id)} in this post`,
    });
  }
  return out;
}

function pickOpenSource(r: Reading): SuggestedOpenSource[] {
  ossFacts ??= OPEN_SOURCE.map((p) => ({ p, all: skillsOf(p.skills), langs: skillsOf(p.languages), words: new Set(wordsOf(`${p.name} ${p.what} ${p.skills.join(' ')}`)) }));
  const scored = ossFacts.flatMap((o) => {
    const hits = answered(r.needs, o.all, o.words).filter((h) => h.credit === 1);
    const need = Math.min(1, hits.reduce((s, h) => s + h.need.weight, 0) / r.full);
    // Sharing only a language or Docker with the post says nothing about the work.
    if (need < 0.1 || hits.every((h) => h.need.ids.every((id) => LANGUAGE_IDS.has(id) || COMMON_SKILLS.has(id)))) return [];
    // Helping starts with reading the code, so knowing the language matters more than anything else.
    const know = [...o.langs].filter((l) => r.known.has(l));
    const able = !o.langs.size || know.length ? 1 : [...o.langs].some((l) => r.jobSkills.has(l)) ? 0.6 : 0.25;
    let dot = 0; let all = 0;
    for (const [w, v] of r.jobWords) { all += v; if (o.words.has(w)) dot += v; }
    const score = (0.7 * need + 0.3 * Math.min(1, (dot / (all || 1)) * 10)) * able;
    return score < P.minOpenSource ? [] : [{ o, hits, know, score }];
  }).sort((a, b) => b.score - a.score || a.o.p.id.localeCompare(b.o.p.id));
  if (!scored.length) {
    // Nothing shares a tool with the post, but reading good code in the language it asks for still helps.
    const wanted = new Set(r.needs.filter((n) => n.tag === 'required').flatMap((n) => n.ids).filter((id) => LANGUAGE_IDS.has(id)));
    for (const o of ossFacts) {
      const main = canon([...skillsOf([o.p.languages[0]])][0] ?? '');
      if (!wanted.has(main) || !r.role) continue;
      const shared = [...o.words].reduce((n, w) => n + (r.jobWords.get(w) ?? 0), 0);
      const hits = r.needs.filter((n) => n.ids.includes(main)).map((need) => ({ need, credit: 1, name: nameFor(need, main) }));
      scored.push({ o, hits, know: r.known.has(main) ? [main] : [], score: 0.2 + shared / 100 });
    }
    scored.sort((x, y) => y.score - x.score || x.o.p.id.localeCompare(y.o.p.id));
  }
  const out: SuggestedOpenSource[] = firstRepositories(r);
  const areas = new Set<string>();
  const pool = [...scored];
  // Two good first steps are enough; a student is not sent to a huge code base to fill a third place.
  while ((r.stage === 'experienced' || out.length === 0) && out.length < P.openSource && pool.length) {
    const best = pool[0].score;
    const equal = pool.filter((x) => x.score >= best - P.tieWindow).sort((a, b) => stableNumber(r.person + a.o.p.id) - stableNumber(r.person + b.o.p.id));
    const s = equal[0];
    pool.splice(pool.indexOf(s), 1);
    if (areas.has(s.o.p.area) && pool.some((x) => !areas.has(x.o.p.area) && x.score > s.score * P.otherAreaShare)) continue;
    areas.add(s.o.p.area);
    const asks = uniq([...s.hits].sort((a, b) => b.need.weight - a.need.weight).filter((h, _i, xs) => xs.length < 3 || !h.need.ids.some((id) => LANGUAGE_IDS.has(id))).map((h) => h.name));
    const youKnow = s.know.map(skillName);
    out.push({
      project: s.o.p, proves: asks.slice(0, 4), youKnow, score: Number(s.score.toFixed(3)),
      reason: youKnow.length ? asks.length === 1 && youKnow.includes(asks[0]) ? `Written in ${asks[0]}, which this post asks for and you know` : `Uses ${join(asks.slice(0, 2))} from this post, and is written in ${join(youKnow.slice(0, 2))}, which you know` : `Uses ${join(asks.slice(0, 2))} from this post`,
    });
  }
  return out;
}

const PLAIN_PROGRAM = new Set(['git', 'github', 'code_review', 'documentation', 'ci_cd', 'communication_skills', 'data_analysis']);

function pickProgram(r: Reading): SuggestedProgram | null {
  if (r.stage === 'experienced') return null;
  const useful = (id: string) => !PLAIN_PROGRAM.has(id);
  const scored = ALL_OPPORTUNITIES.filter((o) => o.kind === 'open_source' && o.verificationStatus !== 'expired').flatMap((o) => {
    const ids = [...skillsOf([...o.relatedSkills, o.name])].filter(useful);
    const both = ids.filter((id) => r.jobSkills.has(id));
    const know = ids.filter((id) => r.known.has(id));
    // A programme that only shares a language must at least be about writing software.
    if (both.every((id) => LANGUAGE_IDS.has(id) || COMMON_SKILLS.has(id)) && o.type === 'fellowship') return [];
    return both.length && know.length ? [{ o, both, know, n: both.length * 2 + know.length }] : [];
  }).sort((a, b) => b.n - a.n || a.o.rank - b.o.rank);
  const best = scored[0];
  return best ? { record: best.o, reason: `A mentored programme that uses ${join(best.both.slice(0, 2).map(skillName))} from this post, and you already know ${join(best.know.slice(0, 2).map(skillName))}` } : null;
}

// ── Work the project library does not cover ─────────────────

function ownProjectFor(r: Reading, input: SuggestInput): OwnProject | null {
  const open = r.needs.filter((n) => !isShown(n.level)).sort((a, b) => b.weight - a.weight);
  // The sample should be about the main kind of work, not a side skill the post also mentions.
  const kinds = tally(r.needs.map((n) => (n.ids[0] ? skillKind(n.ids[0]) : 'default')));
  const common = (n: Need) => kinds.get(n.ids[0] ? skillKind(n.ids[0]) : 'default') ?? 0;
  const most = Math.max(...r.needs.map(common));
  const main = open.find((n) => common(n) === most) ?? open[0] ?? r.needs[0];
  if (!main) return null;
  const kind = main.ids[0] ? skillKind(main.ids[0]) : 'default';
  const rest = uniq(open.filter((n) => n !== main && common(n) >= Math.min(2, most)).slice(0, 3).map((n) => n.label));
  const own = r.needs.filter((n) => isShown(n.level)).slice(0, 2).map((n) => n.label);
  const steps = [`Start from this line of the post: "${clip(main.quote)}"`, `Make ${PROOF_BY_KIND[kind] ?? PROOF_BY_KIND.default}.`];
  if (rest.length) steps.push(`Work ${join(rest)} into the same piece, because the post asks for ${rest.length > 1 ? 'them' : 'it'} too.`);
  if (own.length) steps.push(`Lean on ${join(own)}, which your resume already shows.`);
  if (r.industry) steps.push(`Set it around ${r.industry.theme}.`);
  steps.push('Put it online, add the link to your resume, and write one line that says what you made and the result.');
  return { title: `A small ${main.label} sample made for ${input.roleTitle || 'this job'}`, steps };
}

/**
 * The project to start with, from the card of the biggest gap: the easy one for a student, the harder one for someone
 * already working. The library's projects are bigger pieces of work.
 */
function cardProjectFor(r: Reading): OwnProject | null {
  if (r.stage === 'experienced') return null;
  const rank = (n: Need) => (n.tag === 'required' ? 4 : 0) + (n.level === 'learning' ? 3 : n.level === 'listed' ? 0 : 2);
  const open = r.needs.filter((n) => !isShown(n.level) && !n.ids.every((id) => THEORY.has(id)));
  const ready = (id: string) => SKILL_CARDS.get(id)!.learnFirst.every((x) => covers(r.known, x) || r.needs.some((n) => isShown(n.level) && n.ids.includes(x)));
  const withCard = open.flatMap((need) => [...need.ids].sort((a, b) => Number(b === need.shownId) - Number(a === need.shownId)).filter((id) => SKILL_CARDS.has(id) && id !== 'communication_skills')
    .slice(0, 1).map((id) => ({ need, id })))
    .sort((a, b) => rank(b.need) - rank(a.need) || Number(ready(b.id)) - Number(ready(a.id)) || b.need.weight - a.need.weight);
  const pick = withCard[0];
  if (!pick) return null;
  const c = SKILL_CARDS.get(pick.id)!;
  const p = r.stage === 'student' ? c.easy : c.harder;
  const rest = uniq(withCard.filter((x) => x !== pick).slice(0, 2).map((x) => nameFor(x.need, x.id)));
  const steps = [p.make];
  if (rest.length) steps.push(`Where it fits, use ${join(rest)} in it too, because this post asks for ${rest.length > 1 ? 'them' : 'it'}.`);
  steps.push(`It is finished when: ${p.done}`);
  steps.push(`Put the code online and link it on your resume. The Learning part has the steps, the line to add${r.stage === 'student' ? ' and a harder project for later' : ''}.`);
  return { title: p.title, steps, reason: `Start here: it shows ${nameFor(pick.need, pick.id)}, which this post asks for and your resume does not show yet` };
}

// ── All together ────────────────────────────────────────────

export function suggestFor(input: SuggestInput): Suggestions {
  const r = read(input);
  if (!r.needs.length) return { projects: [], moreProjects: [], ownProject: null, certificates: [], openSource: [], program: null, stage: r.stage };
  const { projects, more } = pickProjects(r);
  return {
    projects,
    moreProjects: more,
    ownProject: cardProjectFor(r) ?? (projects.length < 2 ? ownProjectFor(r, input) : null),
    certificates: pickCertificates(r, input),
    openSource: pickOpenSource(r),
    program: pickProgram(r),
    stage: r.stage,
  };
}
