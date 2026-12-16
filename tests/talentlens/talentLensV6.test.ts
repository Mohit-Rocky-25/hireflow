import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { analyzeRoleMatch, roleJdText } from '../../src/pages/demo/talentLensEngine';
import { runAtsEngine } from '../../src/features/ats/engine';

const R1 = fs.readFileSync(
  path.resolve(__dirname, '../../src/features/ats/__tests__/fixtures/fresher-india/R1_strong_cse.txt'),
  'utf8'
);
const company = (id: string) => COMPANIES.find((c) => c.id === id)!;
const role = (cid: string, re: RegExp) => company(cid).roles.find((r) => re.test(r.title))!;

describe('TalentLens scores through the Roaster V6 engine (D2)', () => {
  const campus = role('flipkart', /SDE-1 Campus/);
  const senior = role('zerodha', /Backend Engineer \(Go\)/);

  it('writes the role as a job post with Required and Preferred headings and a years line', () => {
    const jd = roleJdText(senior, 'Zerodha');
    expect(jd).toMatch(/^Required:$/m);
    expect(jd).toMatch(/^Preferred:$/m);
    expect(jd).toMatch(/5\+ years of experience/);
    expect(jd).toMatch(/^- Go$/m);
  });

  it('gives R1 a higher Fit on a campus SDE-1 role than on a senior role', () => {
    const a = analyzeRoleMatch(R1, company('flipkart'), campus);
    const b = analyzeRoleMatch(R1, company('zerodha'), senior);
    expect(a.v6).toBeDefined();
    // The senior role's years requirement fails eligibility, which forces grade D (no new formula).
    expect(b.v6!.fit.notEligible).toBe(true);
    expect(b.v6!.fit.grade).toBe('D');
    expect('ABCD'.indexOf(a.v6!.fit.grade)).toBeLessThan('ABCD'.indexOf(b.v6!.fit.grade));
    expect(a.readinessLabel).not.toBe('Far');
    expect(b.readinessLabel).toBe('Far');
  });

  it('gives the same Fit in the Roaster and TalentLens for the same resume and job text', () => {
    const tl = analyzeRoleMatch(R1, company('flipkart'), campus);
    const roaster: any = runAtsEngine(R1, roleJdText(campus, 'Flipkart'), { skipAi: true });
    expect(tl.score).toBe(roaster.result.v6.fit.value);
    expect(tl.v6!.fit.grade).toBe(roaster.result.v6.fit.grade);
  });
});
