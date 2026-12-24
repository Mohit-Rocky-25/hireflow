// Jobs, trainee posts, internships and training, read the same way in every field (owner request, 24 Dec 2026).
// Fields and their lines are invented: tests/fixtures/experience-pack/fields.json.
import { describe, it, expect } from 'vitest';
import fields from '../fixtures/experience-pack/fields.json';
import { runAtsEngine } from '../../src/features/ats/engine';
import type { RoasterReportV6 } from '../../src/features/ats/v6/types';

type Field = (typeof fields)[number];
const today = new Date(2026, 11, 24);
const resume = (f: Field, heading: string, body: string) =>
  `Asha Rao\nasha.rao@gmail.com | 9876543210 | Hyderabad\n\nEDUCATION\n${f.degree}, Osmania University, 2017 - 2021, CGPA 7.8\n\n${heading}\n${body}\n\nACTIVITIES\nPlayed kabaddi for the college\n`;
const post = (f: Field, extra = '', about = '') => `${f.title}\n${about}\nRequirements:\n${f.skills.map((s) => `- ${s}`).join('\n')}\n${extra}\n`;
const lines = (f: Field) => f.lines.map((l) => `- ${l}`).join('\n');
const v6 = (r: string, j: string): RoasterReportV6 => {
  const out = runAtsEngine(r, j, { today }) as any;
  expect(out.success).toBe(true);
  return out.result.v6;
};
const years = (v: RoasterReportV6) => v.eligibility.find((e) => e.kind === 'years');

describe.each(fields)('$id', (f) => {
  const job = `${f.title}, ${f.org}\nJune 2022 - December 2024\n${lines(f)}`;

  it('counts 2.6 years in the field the post names, and shows the work', () => {
    const v = v6(resume(f, 'WORK EXPERIENCE', job), post(f, `- 2+ years of experience in ${f.field}`));
    expect(years(v)?.status).toBe('pass');
    expect(v.fit.grade).toBe('A');
    const rows = v.requirements.filter((r) => !r.notScored);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.every((r) => r.level === 'work')).toBe(true);
  });

  it('gives the same work about the same score under any heading', () => {
    const best = v6(resume(f, 'WORK EXPERIENCE', job), post(f)).fit.value;
    const undertaken = `${f.org}, Hyderabad\nMay 2024 - July 2024\n${lines(f)}`;
    for (const heading of ['TRAINING', 'INTERNSHIP & TRAINING', 'INDUSTRIAL TRAINING', 'APPRENTICESHIP', 'Work Profile', 'On the Job Training']) {
      expect(v6(resume(f, heading, undertaken), post(f)).fit.value, heading).toBeGreaterThanOrEqual(Math.floor(best * 0.89));
    }
  });

  it('reads a training told in one line', () => {
    const v = v6(resume(f, 'TRAINING', `- ${f.training}`), post(f));
    expect(v.requirements.some((r) => r.level === 'work' || r.level === 'project')).toBe(true);
  });

  it('counts two years as a trainee as two years', () => {
    const v = v6(resume(f, 'WORK EXPERIENCE', `${f.title} Trainee, ${f.org}\nJuly 2022 - July 2024\n${lines(f)}`), post(f, '- 2+ years of experience'));
    expect(years(v)?.status).toBe('pass');
  });

  it('never fails anyone on the company\'s age or on "freshers or 1 year"', () => {
    const v = v6(resume(f, 'WORK EXPERIENCE', job), post(f, '- Freshers or 1 year of experience', 'We are a leading company with 25 years of experience.'));
    expect(years(v)).toBeUndefined();
    expect(v.fit.notEligible).toBe(false);
  });

  it('reads the lines as clear work without a single percentage', () => {
    const v = v6(resume(f, 'WORK EXPERIENCE', job), post(f));
    expect(v.qualityChecks.find((c) => c.id === 'clear_bullets')!.score).toBeGreaterThanOrEqual(0.7);
    for (const r of v.learning.rewrites) expect(`${r.structuredRewrite} ${r.question} ${r.questionHint}`).not.toMatch(/%|\[/);
  });
});
