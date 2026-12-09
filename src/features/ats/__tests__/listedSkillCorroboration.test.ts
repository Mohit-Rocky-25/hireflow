// ============================================================
// Regression: a skill the candidate lists is backed up by hands-on work that uses it without naming it
// (Java listed + Spring Boot service; REST listed + Spring Boot endpoints). It is reported as inferred,
// never verified, and never invented for a skill the candidate does not list.
// Also locks the "underperforming bullet" count to the rewrite list and the JD band in the experience line.
// ============================================================

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { runAtsEngine, analyzeJobDescription } from '../engine';

const FIXTURES = join(__dirname, 'fixtures', 'eval-pairs');
const read = (name: string) => readFileSync(join(FIXTURES, `${name}.txt`), 'utf8');

const statusOf = (res: any, id: string) => res.skillResults.find((s: any) => s.skillId === id)?.status;

const JD = `Backend Engineer
We need 1-3 years of experience.
Requirements:
- Strong Java and REST API design.
- Spring Boot services in production.`;

describe('listed-skill corroboration', () => {
  it('Java and REST read as inferred for the Java backend pair (Spring Boot endpoints in experience)', () => {
    const res = runAtsEngine(read('01_Resume_java_backend'), read('01_JD_java_backend')).result as any;
    expect(statusOf(res, 'spring_boot')).toBe('verified');
    expect(statusOf(res, 'java')).toBe('inferred');
    expect(statusOf(res, 'rest_apis')).toBe('inferred');
  });

  it('does not infer Java from Spring Boot when the candidate never lists Java', () => {
    const resume = `Priya Shah
priya@example.com
EXPERIENCE
Backend Engineer | Acme | Jan 2024 - Present
- Built 8 Spring Boot endpoints for billing, cutting manual invoice work by 40%.
SKILLS
Spring Boot, PostgreSQL, Docker`;
    const res = runAtsEngine(resume, JD).result as any;
    expect(['missing', 'weak']).toContain(statusOf(res, 'java'));
  });

  it('does not back up REST from a framework bullet that says nothing about endpoints or APIs', () => {
    const resume = `Priya Shah
priya@example.com
EXPERIENCE
Backend Engineer | Acme | Jan 2024 - Present
- Upgraded the Spring Boot version across 4 services, cutting build time by 30%.
SKILLS
Java, Spring Boot, REST`;
    const res = runAtsEngine(resume, JD).result as any;
    expect(statusOf(res, 'rest_apis')).toBe('weak');
  });
});

describe('report consistency', () => {
  it('the underperforming-bullet count equals the rewrites shown, and every rewrite scores below 60', () => {
    for (const [r, j] of [
      ['01_Resume_java_backend', '01_JD_java_backend'],
      ['03_Resume_data_analyst', '03_JD_data_analyst'],
      ['Resume3_Sneha_Iyer_Fresher', 'JD3_Frontend_Intern_Fresher'],
    ]) {
      const res = runAtsEngine(read(r), read(j)).result as any;
      expect(res.audit.weakBulletsCount).toBe(res.learningPath.rewrites.length);
      for (const rw of res.learningPath.rewrites) expect(rw.score).toBeLessThan(60);
      const weakFix = (res.fixFirst || []).find((f: any) => f.type === 'weak_bullet');
      if (weakFix) expect(weakFix.reason).toContain(String(res.learningPath.rewrites.length));
    }
  });

  it('the experience line states the band the JD asks for, not "0 years required"', () => {
    const res = runAtsEngine(read('01_Resume_java_backend'), read('01_JD_java_backend')).result as any;
    const text: string = res.seniorityMatchResult?.explanation || '';
    expect(text).not.toMatch(/against 0 years required/);
  });

  it('PDF page furniture ("SYNTHETIC SAMPLE | JOB DESCRIPTION 01 1", "Page 2 of 3") is not listed as an unmatched requirement', () => {
    const jd = analyzeJobDescription(`${JD}\n- SYNTHETIC SAMPLE | JOB DESCRIPTION 01 1\n- Page 2 of 3`) as any;
    const lines: string[] = (jd.unmappedRequirements || []).map((u: any) => u.text);
    expect(lines.some((l) => /SYNTHETIC SAMPLE|Page 2 of 3/.test(l))).toBe(false);
  });
});

describe('incident response outside security JDs', () => {
  it('a DevOps JD\'s "Lead incident response and write postmortems" is not a missing SIEM skill', () => {
    const res = runAtsEngine(read('08_Resume_wording_devops'), read('08_JD_wording_devops')).result as any;
    expect(res.skillResults.some((s: any) => s.skillId === 'siem_soc')).toBe(false);
  });
  it('a SOC JD keeps SIEM & Incident Response', () => {
    const res = runAtsEngine(read('04_Resume_soc_analyst'), read('04_JD_soc_analyst')).result as any;
    expect(res.skillResults.some((s: any) => s.skillId === 'siem_soc')).toBe(true);
  });
});
