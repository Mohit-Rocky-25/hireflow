import { describe, it, expect } from 'vitest';
import { extractEligibility } from '../../../src/features/ats/engine/eligibilityExtractor';

const RESUME = `Riya Sharma
riya@example.com | +91 9876543210 | Pune
EDUCATION
B.Tech Computer Science and Engineering, VIT Pune, 2022 - 2026
CGPA: 8.2/10
PROJECTS
- Built a Spring Boot API on PostgreSQL.
SKILLS
Java, SQL`;

const byKind = (jd: string, extra: Partial<Parameters<typeof extractEligibility>[0]> = {}) =>
  Object.fromEntries(extractEligibility({ jdText: jd, resumeText: RESUME, ...extra }).map((c) => [c.kind, c]));

describe('V6 eligibility checks', () => {
  it('passes CGPA, degree, branch and batch the resume states and meets', () => {
    const c = byKind(`Graduate Engineer Trainee
Eligibility:
- B.Tech / B.E. in CSE, IT or ECE
- 2025 or 2026 batch
- Minimum 7.0 CGPA
- No active backlogs`);
    expect(c.degree.status).toBe('pass');
    expect(c.branch.status).toBe('pass');
    expect(c.batch.status).toBe('pass');
    expect(c.cgpa.status).toBe('pass');
    expect(c.backlogs.status).toBe('check');
    expect(c.cgpa.resumeQuote).toContain('8.2');
  });

  it('fails a CGPA cut-off and a batch the resume states and misses', () => {
    const c = byKind(`SDE Intern
- CGPA of 8.5 and above
- 2027 batch only`);
    expect(c.cgpa.status).toBe('fail');
    expect(c.batch.status).toBe('fail');
  });

  it('fails a higher degree level and marks unstated items as check', () => {
    const noGpa = RESUME.replace('CGPA: 8.2/10\n', '');
    const checks = Object.fromEntries(
      extractEligibility({ jdText: 'Research Engineer\n- M.Tech or PhD required\n- CGPA 7+', resumeText: noGpa }).map((c) => [c.kind, c])
    );
    expect(checks.degree.status).toBe('fail');
    expect(checks.cgpa.status).toBe('check');
  });

  it('compares required years with counted years', () => {
    expect(byKind('Backend Engineer\n- 3+ years of experience', { requiredYears: 3, candidateYears: 3.4 }).years.status).toBe('pass');
    expect(byKind('Backend Engineer\n- 3+ years of experience', { requiredYears: 3, candidateYears: 2.5 }).years.status).toBe('check');
    expect(byKind('Backend Engineer\n- 3+ years of experience', { requiredYears: 3, candidateYears: 0.5 }).years.status).toBe('fail');
  });

  it('shows nothing the post does not ask for', () => {
    expect(extractEligibility({ jdText: 'Frontend Engineer\n- React and TypeScript\n- Strong computer science fundamentals', resumeText: RESUME })).toEqual([]);
  });

  describe('backlogs', () => {
    const JD = 'Graduate Engineer Trainee\nEligibility:\n- No active backlogs at the time of joining';
    const withLine = (line: string) =>
      extractEligibility({ jdText: JD, resumeText: RESUME.replace('CGPA: 8.2/10', `CGPA: 8.2/10\n${line}`) }).find(
        (c) => c.kind === 'backlogs'
      )!;

    it.each(['No active backlogs', 'Backlogs: nil', 'Backlogs: 0', 'Zero backlogs'])('passes "%s"', (line) => {
      expect(withLine(line).status).toBe('pass');
    });

    it.each(['I have 1 active backlog.', 'Backlogs: 2', 'Two standing backlogs', '1 current backlog'])('fails "%s" and quotes it', (line) => {
      const c = withLine(line);
      expect(c.status).toBe('fail');
      expect(c.resumeQuote).toContain(line.replace(/\.$/, ''));
      expect(c.note).not.toMatch(/rarely state/);
    });

    it('stays check, saying the resume does not say, when a backlog line is unclear', () => {
      const c = withLine('All backlogs cleared in 2025');
      expect(c.status).toBe('check');
      expect(c.note).toBe('The post asks for no active backlogs; your resume does not say.');
    });
  });
});

