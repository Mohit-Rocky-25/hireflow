// ============================================================
// V6 — the parts of a saved scan (journal audit entry) that carry a score
// My Space, scan history and the downloads read these, so they show the V6 Fit score, not V5 points.
// ============================================================

import type { Gap, ScoreBreakdownItem } from '@/domain/types';
import { makeGapId } from '@/domain/ids';
import { groupScores } from './score';
import { LEVEL_LABEL, levelText, TAG_LABEL } from './labels';
import type { RoasterReportV6 } from './types';

const SEVERITY = { required: 3, preferred: 2, duties: 1 } as const;

export interface V6AuditParts {
  overallScore: number;
  breakdown: ScoreBreakdownItem[];
  gaps: Gap[];
  strengths: string[];
}

export function v6AuditParts(v6: RoasterReportV6): V6AuditParts {
  const breakdown: ScoreBreakdownItem[] = groupScores(v6.requirements).map((g) => ({
    key: `v6_${g.tag}`,
    label: `${TAG_LABEL[g.tag]} (${g.rows})`,
    score: g.score,
    weight: g.weight,
  }));
  breakdown.push({ key: 'v6_quality', label: 'Resume quality (separate score)', score: v6.quality.value, weight: 0 });

  const gaps: Gap[] = [];
  const seen = new Set<string>();
  const push = (g: Gap) => {
    if (seen.has(g.id)) return;
    seen.add(g.id);
    gaps.push(g);
  };
  for (const e of v6.eligibility.filter((x) => x.status !== 'pass')) {
    push({
      id: makeGapId('format', `eligibility_${e.kind}`),
      category: 'format',
      label: `Eligibility: ${e.kind.replace('_', ' ')}`,
      severity: e.status === 'fail' ? 3 : 2,
      detail: e.note || `The post says: ${e.jdQuote}`,
    });
  }
  for (const r of v6.requirements) {
    if (r.level === 'work' || r.level === 'project') continue;
    push({
      id: makeGapId('skill', r.level === 'listed' ? `${r.label}_weak` : r.label),
      category: 'skill',
      label: r.level === 'listed' ? `${r.label} (only listed)` : r.label,
      severity: SEVERITY[r.tag] as 1 | 2 | 3,
      // The fix opens with the level ("Not found in your resume."), so the level is not said twice.
      detail: `${TAG_LABEL[r.tag]}: ${r.fix?.startsWith(levelText(r)) ? r.fix : `${levelText(r)}. ${r.fix ?? ''}`}`.trim(),
    });
  }
  for (const c of v6.qualityChecks.filter((q) => q.score < 1)) {
    push({
      id: makeGapId('format', `quality_${c.id}`),
      category: c.id === 'measured_results' || c.id === 'action_verbs' ? 'impact' : 'format',
      label: c.label,
      severity: c.score < 0.5 ? 2 : 1,
      detail: c.detail,
    });
  }

  const strengths = v6.requirements
    .filter((r) => r.level === 'work' || r.level === 'project')
    .map((r) => r.label);

  return { overallScore: v6.fit.value, breakdown, gaps, strengths };
}
