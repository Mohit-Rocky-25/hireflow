// ============================================================
// V6 — learning plan order
// The plan itself comes from engine/learningPath.ts unchanged. V6 only re-orders it by the job post's
// own groups: Required gaps first, then Preferred, then Duties. Foundation items keep their
// prerequisite order, because later items build on them.
// ============================================================

import type { LearningPathItem, LearningPathResult } from '../engine/types';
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

  const retag = (i: LearningPathItem): LearningPathItem => {
    const t = tags.get(i.skillId);
    if (i.stage === 'Foundation') return i;
    const stage = t === 'required' ? 'Core Role Skills' : 'Differentiators';
    // Only the generic must-have / preferred lines are replaced; prerequisite reasons stay.
    const generic = /^Must-have in this job description|^Preferred skill:/.test(i.orderRationale);
    return { ...i, stage, orderRationale: t && generic ? RATIONALE[t] : i.orderRationale };
  };

  const items = lp.items.map(retag);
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
