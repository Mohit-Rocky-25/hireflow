import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';

// Locks in the behaviours the manual test kit (fixtures/manual-test-kit) was written to exercise.
const KIT = path.resolve(__dirname, '../../fixtures/manual-test-kit');
const read = (name: string) => fs.readFileSync(path.join(KIT, name), 'utf8');
const TODAY = new Date('2026-12-04T12:00:00Z');

const run = (jd: string, resume: string) => {
  const res = runAtsEngine(read(resume), read(jd), { today: TODAY });
  if (!res.success) throw new Error(res.message);
  return res.result;
};
const skill = (r: ReturnType<typeof run>, id: string) => r.skillResults.find((s) => s.skillId === id);

describe('Manual test kit regressions', () => {
  it('JD1: negation, either/or groups and brand-tail requirements are extracted once', () => {
    const jd = analyzeJobDescription(read('JD1_Backend_Engineer_Fintech.txt'));
    const ids = jd.requiredSkills.map((r) => r.skillId);
    expect(jd.excludedRequirements?.map((e) => e.skillId)).toContain('kubernetes');
    expect(ids).not.toContain('kubernetes');
    expect(jd.requiredSkills.find((r) => r.skillId === 'java')?.orAlternatives).toEqual(['kotlin']);
    expect(jd.requiredSkills.find((r) => r.skillId === 'postgresql')?.orAlternatives).toEqual(['mysql']);
    expect(ids.filter((id) => id === 'postgresql')).toHaveLength(1);
    // "Redis caching" is one requirement (Redis), not Redis + Caching Strategies
    expect(ids).toContain('redis');
    expect(ids).not.toContain('caching_strategies');
    // the remainder of an exclusion line is not an unmapped requirement
    expect((jd.unmappedRequirements ?? []).some((u) => /platform team runs the clusters/i.test(u.text))).toBe(false);
  });

  it('JD1 x Resume1: Till Date tenure and all musts evidenced', () => {
    const r = run('JD1_Backend_Engineer_Fintech.txt', 'Resume1_Ananya_Rao_Backend.txt');
    expect(r.mustHavesMet).toMatch(/^(\d+)\/\1$/);
    expect(r.seniorityFit.candidateYears).toBeGreaterThan(6);
    expect(r.band).toBe('Strong');
  });

  it('JD2: "Python (pandas) or R" is one either/or requirement; years clause is not unmapped', () => {
    const jd = analyzeJobDescription(read('JD2_Data_Analyst_Product.txt'));
    const py = jd.requiredSkills.find((r) => r.skillId === 'python');
    expect(py?.orAlternatives).toEqual(['r']);
    expect(jd.requiredSkills.map((r) => r.skillId)).not.toContain('r');
    expect(jd.requiredSkills.map((r) => r.skillId)).not.toContain('pandas_numpy');
    expect((jd.unmappedRequirements ?? []).some((u) => /years/i.test(u.text))).toBe(false);
    expect(jd.excludedRequirements?.map((e) => e.skillId)).toEqual(
      expect.arrayContaining(['machine_learning', 'deep_learning'])
    );
  });

  it('JD2 x Resume2: "A/B tests" evidences A/B testing; inflated claims are flagged', () => {
    const r = run('JD2_Data_Analyst_Product.txt', 'Resume2_Rohit_Verma_Analyst.txt');
    expect(skill(r, 'a_b_testing')?.status).toBe('verified');
    const kinds = (r.claimIntegrity?.findings || []).map((f) => f.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'YEARS_CLAIM_EXCEEDS_DATED_ROLES',
        'LEADERSHIP_CLAIM_IN_INTERNSHIP',
        'EXPERT_CLAIM_WITHOUT_EVIDENCE',
      ])
    );
    expect(r.headline).toContain(r.band);
  });

  it('JD3: HTML/CSS is conjunctive', () => {
    const ids = analyzeJobDescription(read('JD3_Frontend_Intern_Fresher.txt')).requiredSkills.map((r) => r.skillId);
    expect(ids).toEqual(expect.arrayContaining(['html', 'css']));
  });

  it('JD3 x Resume3: singular INTERNSHIP heading, MM/YY dates, project stacks and negated skills', () => {
    const r = run('JD3_Frontend_Intern_Fresher.txt', 'Resume3_Sneha_Iyer_Fresher.txt');
    expect(r.audit.experienceEntriesCount).toBeGreaterThanOrEqual(1);
    for (const id of ['react', 'typescript', 'html', 'javascript']) {
      expect(skill(r, id)?.status, id).toBe('verified');
    }
    // "No hands-on AWS work yet." is never evidence of AWS. The posting accepts "AWS or Firebase hosting",
    // and Firebase Hosting work satisfies that group: the evidence must be the Firebase bullet.
    const aws = skill(r, 'aws');
    expect(aws?.orAlternatives).toEqual(['firebase']);
    const awsQuotes = (aws?.evidence || []).map((e) => e.quote || '').join(' | ');
    expect(awsQuotes).not.toMatch(/No hands-on AWS/i);
    expect(awsQuotes).toMatch(/Firebase/);
    expect(r.seniorityFit.fitExplanation).toMatch(/internship/i);
  });

  it('JD2 x Resume2: one line about A/B tests proves both A/B testing skills', () => {
    const r = run('JD2_Data_Analyst_Product.txt', 'Resume2_Rohit_Verma_Analyst.txt');
    const product = skill(r, 'a_b_testing');
    const stats = skill(r, 'statistical_analysis');
    expect(stats?.status).toBe(product?.status);
    expect(stats?.evidence?.map((e) => e.quote).join(' ')).toMatch(/A\/B tests/i);
  });
});
