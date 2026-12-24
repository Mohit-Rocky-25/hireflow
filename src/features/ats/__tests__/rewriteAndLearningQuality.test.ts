// ============================================================
// Quality rules for bullet rewrites and learning plans, checked on
// every synthetic evaluation pair plus targeted cases.
// ============================================================

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { runAtsEngine } from '../engine';
import { buildStructuredRewrite, bulletHidesAction } from '../engine/bulletRewriter';
import { getKindPlaybook, getSkillKind } from '../knowledge/learningKinds';

const FIXTURES = join(__dirname, 'fixtures', 'eval-pairs');
const PAIRS: Array<[string, string]> = [
  ['01_Resume_java_backend', '01_JD_java_backend'],
  ['02_Resume_frontend_react', '02_JD_frontend_react'],
  ['03_Resume_data_analyst', '03_JD_data_analyst'],
  ['04_Resume_soc_analyst', '04_JD_soc_analyst'],
  ['05_Resume_product_business_analyst', '05_JD_product_business_analyst'],
  ['Resume1_Ananya_Rao_Backend', 'JD1_Backend_Engineer_Fintech'],
  ['Resume2_Rohit_Verma_Analyst', 'JD2_Data_Analyst_Product'],
  ['Resume3_Sneha_Iyer_Fresher', 'JD3_Frontend_Intern_Fresher'],
  ['06_Resume_soc_riya_nair', '06_JD_soc_northbridge'],
];
const norm = (t: string) => t.toLowerCase().replace(/^(?:[*\-•▪●]+\s*)/, '').replace(/[.;,\s]+$/, '').replace(/\s+/g, ' ').trim();

describe('rewrites and learning plans on every evaluation pair', () => {
  for (const [resume, jd] of PAIRS) {
    it(`${resume}: no identical rewrites, no raw ids, plans match their skill`, () => {
      const res = runAtsEngine(
        readFileSync(join(FIXTURES, `${resume}.txt`), 'utf8'),
        readFileSync(join(FIXTURES, `${jd}.txt`), 'utf8')
      );
      expect(res.success).toBe(true);
      if (!res.success) return;
      const lp = res.result.learningPath;

      for (const rw of lp.rewrites) {
        // The wording changes, or the line stays and one question asks for what is missing.
        expect(norm(rw.structuredRewrite ?? '') !== norm(rw.originalBullet) || Boolean(rw.question), rw.originalBullet).toBe(true);
        expect(rw.originalBullet).not.toMatch(/@|SYNTHETIC SAMPLE/);
        expect(rw.weakness).not.toMatch(/Opening verb is generic/);
      }

      for (const item of lp.items) {
        expect(item.orderRationale).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
        const text = [...(item.topics || []), ...item.steps.map((s) => s.action)].join(' ');
        // A plan for one kind of skill never borrows another kind's steps.
        expect(text, item.canonical).not.toMatch(/calculations, drawings or simulation files/);
        if (getSkillKind(item.skillId) === 'cache') expect(text).not.toMatch(/Joins, grouping/);
        if (getSkillKind(item.skillId) === 'version_control') expect(text).not.toMatch(/Routing and request handling/);
        if (getSkillKind(item.skillId) === 'orm' || getSkillKind(item.skillId) === 'auth') {
          expect(item.topics?.[0]).not.toBe('Routing and request handling');
        }
      }
    });
  }
});

describe('bullet rewriter', () => {
  it('leads with the real action when a bullet opens with "Used X; designed Y"', () => {
    const r = buildStructuredRewrite(
      'Used Spring Batch, PostgreSQL and object storage; designed restart-safe processing around business-date partitions. The tool cut a recurring manual review from roughly 90 minutes to 25 minutes per run.',
      { hasMetric: true }
    );
    expect(r.structuredRewrite).toMatch(/^Designed restart-safe processing around business-date partitions using Spring Batch, PostgreSQL and object storage\./);
    expect(r.structuredRewrite).toContain('from roughly 90 minutes to 25 minutes');
  });

  it('turns "Used X to verb Y" into "Verbed Y using X" and asks for a result', () => {
    const r = buildStructuredRewrite('Used Python to automate the weekly sales report for the regional team.', { hasMetric: false });
    expect(r.structuredRewrite).toMatch(/^Automated the weekly sales report for the regional team using Python, \[result:/);
  });

  it('asks the candidate to pick the true verb for "Used X for Y", never inventing one', () => {
    const r = buildStructuredRewrite('Used Excel for reports.', { hasMetric: false });
    expect(r.structuredRewrite).toMatch(/^\[Built \/ Prepared \/ Automated: pick what is true\] reports using Excel/);
  });

  it('treats specific past-tense verbs as strong and generic openers as weak', () => {
    expect(bulletHidesAction('Reworked two PostgreSQL queries and added indexes.')).toBe(false);
    expect(bulletHidesAction('Added JUnit coverage for the order module.')).toBe(false);
    expect(bulletHidesAction('Containerized a legacy service with Docker.')).toBe(false);
    expect(bulletHidesAction('Used Docker for deployments.')).toBe(true);
    expect(bulletHidesAction('Responsible for the payments API.')).toBe(true);
    expect(bulletHidesAction('Worked on the login page.')).toBe(true);
  });
});

describe('learning plans by skill kind', () => {
  it('gives each kind a complete plan whose example line has a placeholder', () => {
    for (const id of ['git', 'hibernate', 'jwt', 'redis', 'kafka', 'docker', 'kubernetes', 'aws', 'monitoring_observability', 'github_actions', 'rest_apis', 'junit', 'terraform', 'mongodb', 'maven']) {
      const plan = getKindPlaybook(id, id.toUpperCase(), 'Backend Engineer');
      expect(plan, id).toBeDefined();
      expect(plan!.topics.length, id).toBeGreaterThanOrEqual(4);
      expect(plan!.resumeAction, id).toMatch(/\[N\]|\[X%\]/);
      expect(plan!.evidence.length, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('maps skills from misleading taxonomy categories to the right kind', () => {
    expect(getSkillKind('git')).toBe('version_control');
    expect(getSkillKind('kafka')).toBe('broker');
    expect(getSkillKind('mockito')).toBe('unit_testing');
    expect(getSkillKind('redis')).toBe('cache');
  });
});
