import { describe, expect, it } from 'vitest';
import type { LearningPathItem, LearningPathResult } from '@/features/ats/engine/types';
import { reconcileLearning } from '@/features/ats/v6/learning';
import type { RequirementRow } from '@/features/ats/v6/types';
import { getCatalogPlaybook } from '@/features/ats/knowledge/learningCatalog';
import { SKILL_PLANS } from '@/features/ats/knowledge/learningSkillPlans';
import { SKILL_BY_ID } from '@/features/ats/knowledge/taxonomy';

// Live re-test of 25 Dec 2026: the skills table said Python was used at work while the learning path said
// "Not found" and asked the person to learn it. The learning path now follows the table.

const item = (skillId: string, status: 'missing' | 'weak', extra: Partial<LearningPathItem> = {}): LearningPathItem => ({
  skillId, canonical: skillId[0].toUpperCase() + skillId.slice(1), category: 'languages', stage: 'Core Role Skills', stageOrder: 1,
  required: 'must', status, weight: 1, orderRationale: 'Required in this job post.', prerequisitesNeeded: [], unlocksSkills: [],
  whyItMatters: status === 'weak' ? `You list ${skillId[0].toUpperCase() + skillId.slice(1)}, but no work or project bullet shows you using it, so recruiters and ATS read it as a claim. Teams use it.` : 'Teams use it.',
  steps: status === 'weak'
    ? [{ stepNumber: 1, title: 'Show what you already did', action: 'Add a bullet.' }, { stepNumber: 2, title: 'If you have not used it yet', action: 'Build a thing.' }, { stepNumber: 3, title: 'Add it to your resume', action: 'Line.' }]
    : [{ stepNumber: 1, title: 'Learn', action: 'Learn it.' }, { stepNumber: 2, title: 'Build proof', action: 'Build a thing.' }, { stepNumber: 3, title: 'Add it to your resume', action: 'Line.' }],
  exampleBullet: '[What you did]', evidenceOfDone: ['a', 'b'], topics: ['One', 'Two'], ...extra,
});
const lp = (items: LearningPathItem[]): LearningPathResult => ({ items, byStage: { foundation: [], core: items, differentiators: [] }, totalSkillsToAcquire: items.length, mustHaveCount: items.length, niceToHaveCount: 0, rewrites: [] });
const row = (id: string, level: RequirementRow['level']): RequirementRow => ({ id: `required:${id}`, tag: 'required', jdQuote: id, skillIds: [id], label: id, level, resumeQuote: null, advice: [] } as unknown as RequirementRow);

describe('the learning path follows the skills table', () => {
  it('drops a skill the table shows at work or in a project', () => {
    const out = reconcileLearning(lp([item('python', 'missing'), item('pandas', 'weak')]), [row('python', 'work'), row('pandas', 'project')]);
    expect(out.items).toEqual([]);
    expect(out.totalSkillsToAcquire).toBe(0);
  });
  it('a skill the table calls only listed gets the "show what you did" plan', () => {
    const [git] = reconcileLearning(lp([item('git', 'missing')]), [row('git', 'listed')]).items;
    expect(git.status).toBe('weak');
    expect(git.whyItMatters).toMatch(/^You list Git/);
    expect(git.steps.map((s) => s.title)).toEqual(['Show what you already did', 'If you have not used it yet', 'Add it to your resume']);
  });
  it('a skill the table calls not found loses the "you list it" sentence and gets a learn plan', () => {
    const [jest] = reconcileLearning(lp([item('jest', 'weak')]), [row('jest', 'missing')]).items;
    expect(jest.status).toBe('missing');
    expect(jest.whyItMatters).toBe('Teams use it.');
    expect(jest.steps.map((s) => s.title)).toEqual(['Learn', 'Build proof', 'Go further', 'Add it to your resume']);
  });
  it('keeps a skill with no row only as the foundation of one it unlocks', () => {
    const base = item('javascript', 'missing', { stage: 'Foundation', unlocksSkills: ['react'] });
    const lonely = item('php', 'missing');
    const out = reconcileLearning(lp([base, lonely, item('react', 'missing')]), [row('react', 'missing')]);
    expect(out.items.map((i) => i.skillId)).toEqual(['javascript', 'react']);
  });
});

describe('frontend and data skills get their own plan', () => {
  const words = (id: string) => {
    const s = SKILL_BY_ID.get(id)!;
    const p = getCatalogPlaybook(id, s.category, s.canonical, 'Frontend Engineer')!;
    return [...p.topics, p.proofProject].join(' ');
  };
  it('WebSockets is a real-time client and server, not a REST API', () => {
    expect(words('websockets')).toMatch(/reconnect/i);
    expect(words('websockets')).not.toMatch(/REST API|migrations/i);
  });
  it('Design Systems for a frontend role is components and tokens, not UX research', () => {
    expect(words('design_systems')).toMatch(/token/i);
    expect(words('design_systems')).not.toMatch(/research and problem framing|low to high fidelity/i);
  });
  it('every written plan gives at least two things to show', () => {
    for (const [id, make] of Object.entries(SKILL_PLANS)) expect(make('X', 'Role').evidence.length, id).toBeGreaterThanOrEqual(2);
  });
});
