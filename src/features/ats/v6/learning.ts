// ============================================================
// V6 — learning plan order
// The plan itself comes from engine/learningPath.ts unchanged. V6 only re-orders it by the job post's
// own groups: Required gaps first, then Preferred, then Duties. Foundation items keep their
// prerequisite order, because later items build on them.
// ============================================================

import type { LearningPathItem, LearningPathResult, SkillResult } from '../engine/types';
import { generateLearningPath } from '../engine/learningPath';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { cardPlan, GO_FURTHER } from '../knowledge/cards/plan';
import type { RequirementRow, ScoredTag } from './types';

const TAG_RANK: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
const UNSCORED = 3;

const RATIONALE: Record<ScoredTag, string> = {
  required: 'Required in this job post.',
  preferred: 'Preferred in this job post: it strengthens your application but is not required.',
  duties: 'Part of the duties in this job post.',
};

export function tagIndex(rows: RequirementRow[]): Map<string, ScoredTag> {
  const out = new Map<string, ScoredTag>();
  for (const r of rows) {
    for (const id of r.skillIds) {
      const prev = out.get(id);
      if (!prev || TAG_RANK[r.tag] < TAG_RANK[prev]) out.set(id, r.tag);
    }
  }
  return out;
}

export function orderLearningByTag(lp: LearningPathResult, rows: RequirementRow[]): LearningPathResult {
  const tags = tagIndex(rows);
  const rank = (i: LearningPathItem) => {
    const t = tags.get(i.skillId);
    return t ? TAG_RANK[t] : UNSCORED;
  };

  // "A prerequisite for Microservices" helps only when the report itself asks for microservices.
  const labels = new Set(rows.flatMap((r) => [r.label, ...(r.options ?? [])]).map((l) => l.toLowerCase()));
  const askedOnly = (i: LearningPathItem): LearningPathItem => {
    const m = /^(Learn this first: it is a prerequisite for )(.+)\.$/.exec(i.orderRationale);
    if (!m) return i;
    const named = m[2].split(', ').filter((n) => labels.has(n.toLowerCase()));
    const t = tags.get(i.skillId);
    return { ...i, orderRationale: named.length > 0 ? `${m[1]}${named.join(', ')}.` : t ? RATIONALE[t] : 'It helps with the other skills in this plan.' };
  };
  const retag = (i: LearningPathItem): LearningPathItem => {
    const t = tags.get(i.skillId);
    // "Must-have" on the card means the post's Required list, not the evidence layer's guess.
    if (t) i = { ...i, required: t === 'required' ? 'must' : 'nice' };
    if (i.stage === 'Foundation') return i;
    const stage = t === 'required' ? 'Core Role Skills' : 'Differentiators';
    // Only the generic must-have / preferred lines are replaced; prerequisite reasons stay.
    const generic = /^Must-have in this job description|^Preferred skill:/.test(i.orderRationale);
    return { ...i, stage, orderRationale: t && generic ? RATIONALE[t] : i.orderRationale };
  };

  const items = lp.items.map(askedOnly).map(retag);
  const foundation = items.filter((i) => i.stage === 'Foundation');
  const rest = items
    .filter((i) => i.stage !== 'Foundation')
    .map((i, idx) => ({ i, idx }))
    .sort((a, b) => rank(a.i) - rank(b.i) || a.idx - b.idx)
    .map((x) => x.i);
  const core = rest.filter((i) => i.stage === 'Core Role Skills');
  const diff = rest.filter((i) => i.stage === 'Differentiators');
  const ordered = [...foundation, ...core, ...diff].map((i, n) => ({ ...i, stageOrder: n + 1 }));

  return {
    ...lp,
    items: ordered,
    byStage: {
      foundation: ordered.filter((i) => i.stage === 'Foundation'),
      core: ordered.filter((i) => i.stage === 'Core Role Skills'),
      differentiators: ordered.filter((i) => i.stage === 'Differentiators'),
    },
    mustHaveCount: ordered.filter((i) => tags.get(i.skillId) === 'required').length,
    niceToHaveCount: ordered.filter((i) => tags.get(i.skillId) !== 'required').length,
  };
}

// ── One reading of the resume (evaluation of 25 Dec 2026) ──
// The plan comes from the V5 evidence layer, which reads the resume on its own. With AI reading on it could
// call Python "not found" while the skills table quoted the line that shows it at work. The table is the
// report's reading, so each learning item now follows its row: shown at work or in a project, nothing to
// learn; only listed, show what you did; not found or "not used", learn and build proof.

const LEVEL_RANK: Record<RequirementRow['level'], number> = { contradicted: 0, missing: 1, learning: 2, listed: 3, project: 4, work: 5 };

/** For a choice the resume partly shows, the entry it shows. */
const onlyShown = (r: RequirementRow): string[] | null => (r.skillIds.length > 1 && r.shownId && (r.level === 'listed' || r.level === 'learning') ? [r.shownId] : null);

function levelIndex(rows: RequirementRow[]): Map<string, RequirementRow['level']> {
  const out = new Map<string, RequirementRow['level']>();
  for (const r of rows) {
    if (r.notScored) continue;
    // "Angular or React" and a resume that is learning React: Angular is not being learned.
    for (const id of onlyShown(r) ?? r.skillIds) {
      const prev = out.get(id);
      if (!prev || LEVEL_RANK[r.level] > LEVEL_RANK[prev]) out.set(id, r.level);
    }
  }
  return out;
}

const listedLead = (name: string) => `You list ${name}, but no work or project bullet shows you using it, so recruiters and ATS read it as a claim. `;

const learningLead = (name: string) => `Your resume says you are learning ${name}. `;

const ADD = 'Add it to your resume';

/** The report's table says "not found": the item becomes Learn, Build proof, Add it to your resume. */
function asMissing(i: LearningPathItem): LearningPathItem {
  if (i.status === 'missing') return i;
  const lead = listedLead(i.canonical);
  const proof = i.steps.find((s) => s.title === 'If you have not used it yet' || s.title === 'Build proof');
  const add = i.steps.find((s) => s.title === ADD);
  const card = cardPlan(i.skillId);
  const further = card ? { stepNumber: 0, title: GO_FURTHER, action: card.goFurther } : i.steps.find((s) => s.title === GO_FURTHER);
  const learn = { stepNumber: 1, title: 'Learn', action: i.topics?.length ? `Learn ${i.canonical}: ${i.topics.join('; ')}.` : `Learn ${i.canonical} from the free resource below.` };
  const steps = [learn, ...(proof ? [{ ...proof, title: 'Build proof' }] : []), ...(further ? [further] : []), ...(add ? [add] : [])].map((st, n) => ({ ...st, stepNumber: n + 1 }));
  return { ...i, status: 'missing', whyItMatters: i.whyItMatters.startsWith(lead) ? i.whyItMatters.slice(lead.length) : i.whyItMatters, steps };
}

/** The report's table says "only listed": Show what you already did, If you have not used it yet, Add it to your resume. */
function asListed(i: LearningPathItem): LearningPathItem {
  if (i.status === 'weak') return i;
  const lead = listedLead(i.canonical);
  const proof = i.steps.find((s) => s.title === 'Build proof' || s.title === 'If you have not used it yet');
  const add = i.steps.find((s) => s.title === ADD);
  const show = {
    stepNumber: 1,
    title: 'Show what you already did',
    action: `If you have used ${i.canonical} at work or in a project, add one bullet there that says what you did with it and the result. That alone moves it from "listed" to "shown".`,
  };
  const steps = [show, ...(proof ? [{ ...proof, title: 'If you have not used it yet' }] : []), ...(add ? [add] : [])].map((st, n) => ({ ...st, stepNumber: n + 1 }));
  // The work is one line about something already done.
  return { ...i, status: 'weak', effort: 'Small', whyItMatters: i.whyItMatters.startsWith(lead) ? i.whyItMatters : lead + i.whyItMatters, steps };
}

/** Being learned already: the plan is the same, and it says so. */
function asLearning(i: LearningPathItem): LearningPathItem {
  const m = asMissing(i);
  const lead = learningLead(i.canonical);
  return { ...m, inProgress: true, whyItMatters: m.whyItMatters.startsWith(lead) ? m.whyItMatters : lead + m.whyItMatters };
}

/**
 * One row, one plan. The evidence layer sometimes sees a skill the table does not count (an implied match), and then
 * it writes no plan for it; the row still needs one.
 */
export function coverRows(lp: LearningPathResult, rows: RequirementRow[], skillResults: SkillResult[], roleTitle?: string): LearningPathResult {
  const have = new Set(lp.items.map((i) => i.skillId));
  const open = rows.filter((r) => !r.notScored && r.level !== 'work' && r.level !== 'project' && !(onlyShown(r) ?? r.skillIds).some((id) => have.has(id)));
  const more = open.flatMap((r) => {
    const shown = onlyShown(r)?.[0];
    const entry = shown ? SKILL_BY_ID.get(shown) : undefined;
    const from = skillResults.find((s) => s.skillId === shown) ?? skillResults.find((s) => r.skillIds.includes(s.skillId));
    // Read as one either/or, the result carries the name of its first choice.
    const sr = from && entry && from.skillId !== shown ? { ...from, skillId: entry.id, canonical: entry.canonical, orAlternatives: undefined, satisfiedByCanonical: undefined, satisfiedBySkillId: undefined } : from;
    return sr ? [{ ...sr, status: r.level === 'listed' ? ('weak' as const) : ('missing' as const), required: r.tag === 'required' ? ('must' as const) : ('nice' as const) }] : [];
  });
  if (more.length === 0) return lp;
  const added = generateLearningPath({ skillResults: more, roleTitle }).items;
  const items = [...lp.items, ...added].map((i, n) => ({ ...i, stageOrder: n + 1 }));
  return { ...lp, items, totalSkillsToAcquire: items.length };
}

export function reconcileLearning(lp: LearningPathResult, rows: RequirementRow[]): LearningPathResult {
  const levels = levelIndex(rows);
  const otherChoice = new Set(rows.flatMap((r) => (onlyShown(r) ? r.skillIds : [])));
  const kept: LearningPathItem[] = [];
  const noRow: LearningPathItem[] = [];
  for (const i of lp.items) {
    const level = levels.get(i.skillId);
    if (!level && otherChoice.has(i.skillId)) continue;
    if (!level) { noRow.push(i); continue; }
    if (level === 'work' || level === 'project') continue;
    kept.push(level === 'listed' ? asListed(i) : level === 'learning' ? asLearning(i) : asMissing(i));
  }
  // A skill the post does not ask for stays only as the foundation of one it does ask for.
  const keptIds = new Set(kept.map((i) => i.skillId));
  const foundations = noRow.filter((i) => i.stage === 'Foundation' && i.unlocksSkills.some((id) => keptIds.has(id)));
  const items = [...foundations, ...kept].sort((a, b) => a.stageOrder - b.stageOrder);
  return {
    ...lp,
    items,
    totalSkillsToAcquire: items.length,
    byStage: {
      foundation: items.filter((i) => i.stage === 'Foundation'),
      core: items.filter((i) => i.stage === 'Core Role Skills'),
      differentiators: items.filter((i) => i.stage === 'Differentiators'),
    },
  };
}
