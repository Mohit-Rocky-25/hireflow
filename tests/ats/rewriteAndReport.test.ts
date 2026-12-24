import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildStructuredRewrite } from '@/features/ats/engine/bulletRewriter';
import { runAtsEngine } from '@/features/ats/engine';
import { generateAtsRoasterReport } from '@/features/dossier/exportAtsReport';

const jdSkills: any = [
  { skillId: 'postgresql', canonical: 'PostgreSQL', category: 'databases', status: 'verified' },
  { skillId: 'react', canonical: 'React', category: 'frontend', status: 'verified' },
];
const NUMBER = /\b\d+(?:\.\d+)?%?/g;

describe('Deterministic bullet rewriter', () => {
  it('replaces weak openers with a verb chosen from the bullet and keeps its facts', () => {
    const r = buildStructuredRewrite('Responsible for developing REST APIs for the college fest app using Postgres.', { hasMetric: false, skillResults: jdSkills });
    expect(r.structuredRewrite.startsWith('Developed REST APIs for the college fest app using PostgreSQL')).toBe(true);
    expect(r.keywordSwaps).toEqual([{ from: 'Postgres', to: 'PostgreSQL' }]);
    expect(r.structuredRewrite).toMatch(/\[(?:X%|before)\]/);
  });

  it('never claims sole ownership for assisted work unless marked "only if true"', () => {
    const r = buildStructuredRewrite('Helped migrate 8 XML layouts to Jetpack Compose.', { hasMetric: true });
    expect(r.structuredRewrite.startsWith('Contributed to migrating 8 XML layouts')).toBe(true);
    expect(r.rewriteIfTrue).toMatch(/^Migrated \[the part you did yourself/);
  });

  it('moves a hidden action in front of its outcome without changing the numbers', () => {
    const b = 'Crash rate dropped from 2.1% to 0.4% after fixing lifecycle leaks found through Firebase Crashlytics.';
    const r = buildStructuredRewrite(b, { hasMetric: true });
    expect(r.structuredRewrite).toBe('Fixed lifecycle leaks found through Firebase Crashlytics; crash rate dropped from 2.1% to 0.4%');
  });

  it('adds no number that is not in the original bullet outside [brackets]', () => {
    const bullets = [
      'Worked on the frontend of the attendance website.',
      'Was part of the team that organized the annual hackathon with 300 students',
      'I successfully utilized Python in order to clean various datasets',
    ];
    for (const b of bullets) {
      const r = buildStructuredRewrite(b, { hasMetric: /\d/.test(b), skillResults: jdSkills });
      for (const out of [r.structuredRewrite, r.rewriteIfTrue || '']) {
        const outside = out.replace(/\[[^\]]*(?:\[[^\]]*\][^\]]*)*\]/g, '');
        for (const n of outside.match(NUMBER) || []) expect(b).toContain(n);
      }
    }
  });
});

describe('ATS Roaster PDF report', () => {
  it('renders every rewrite and learning item from the engine result', async () => {
    const dir = 'fixtures/manual-test-kit-2/';
    const jd = fs.readFileSync(dir + 'JD5_Android_Developer.txt', 'utf8');
    const cv = fs.readFileSync(dir + 'Resume5_Divya_Nair_Android.txt', 'utf8');
    const res = runAtsEngine(cv, jd, { today: new Date('2026-12-04') });
    expect(res.success).toBe(true);
    if (!res.success) return;
    const model: any = {
      target: { roleTitle: res.result.targetRoleTitle }, candidate: {}, meta: { generatedAt: '2026-12-04T00:00:00Z', engineVersion: '5.0.0' },
      headline: { score: res.result.score, readinessStatus: '' }, atsDiagnostics: {},
    };
    const bytes = await generateAtsRoasterReport(model, res.result);
    expect(bytes.length).toBeGreaterThan(5000);
    expect(res.result.learningPath.rewrites.every((rw) => !!rw.structuredRewrite)).toBe(true);
    expect(res.result.learningPath.items.every((it) => it.steps.length === 3 && !!it.effort)).toBe(true);
  });
});
