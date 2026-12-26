// Small things a person sees in a report, each once wrong. Every text here is invented.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { readBullet } from '../../../src/features/ats/v6/bulletProof';
import { spellingSlips } from '../../../src/features/ats/v6/quality';
import { rewriteWeakLines } from '../../../src/features/ats/v6/rewrites';
import { verifyRewrites } from '../../../src/lib/ai/rewriteContract';

const report = (resume: string, post: string) => runAtsEngine(resume, post, { today: new Date('2026-12-26T00:00:00Z') }).result!.v6;
const POST = (lines: string) => `Data Analyst\n\nRequirements\n${lines}\n- SQL\n- Python\n- Git\n`;
const RESUME = (work: string, rest = '') => `Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nData Analyst, Lotus Mart, Kochi | Jan 2025 - Dec 2025\n${work}\n\nSkills\nSQL, Python, Git, Power BI\n${rest}`;
const row = (v6: ReturnType<typeof report>, name: RegExp) => v6.requirements.find((r) => name.test(r.label));

describe('what the post asks for', () => {
  it('"Power BI or Tableau for dashboards" is met by the tool, not by the word dashboards', () => {
    const v6 = report(RESUME('- Worked on dashboards for the store managers'), POST('- Power BI or Tableau for dashboards'));
    expect(row(v6, /power bi/i)?.level).toBe('listed');
    expect(row(v6, /^dashboards?$/i)).toBeUndefined();
  });
  it('an exam still ahead does not count as knowing it', () => {
    const v6 = report(RESUME('- Wrote SQL queries for the stock report').replace(', Power BI', '') + '\nCertifications\nPL-300 Power BI Data Analyst - preparing, exam planned for March\n', POST('- Power BI'));
    expect(row(v6, /power bi/i)?.level).toBe('learning');
  });
  it('"Cleaned the sales records" names data cleaning', () => {
    const v6 = report(RESUME('- Cleaned 12 months of billing records in Python and removed repeated invoices'), POST('- Data cleaning'));
    expect(row(v6, /clean/i)?.level).toBe('work');
  });
  it('deployment said in passing is never a gap', () => {
    const v6 = report(RESUME('- Wrote SQL queries for the stock report'), POST('- You will own design, code, tests and deployment'));
    expect(row(v6, /deployment/i)).toBeUndefined();
  });
  it('"Rotational Saturday shifts" is a term of the post', () => {
    const v6 = report(RESUME('- Wrote SQL queries for the stock report'), POST('- Rotational Saturday shifts'));
    expect((v6.postTerms ?? []).map((t) => t.kind)).toContain('shift');
  });
});

describe('years', () => {
  const with_ = (said: string) => report(RESUME('- Wrote SQL queries for the stock report').replace('\n\nExperience', `\n\nAnalyst with ${said}.\n\nExperience`), POST('- 1+ years of experience')).eligibility.find((e) => e.kind === 'years');
  it('a summary that disagrees with the dates is pointed out', () => expect(with_('2 years and 6 months of experience')?.note).toMatch(/resume says 2 years and 6 months, but its dates add up to about 1 year/));
  it('a total written above the jobs is not one more job', () => expect(with_('1 year of experience')?.note).toMatch(/shows about 1 year/));
  it.each(['1 year of experience', '3 years of Java experience'])('nothing to say about: %s', (t) => expect(with_(t)?.note ?? '').not.toMatch(/its dates add up/));
});

describe('which lines are weak', () => {
  it.each(['Made charts', 'Wrote a report', 'Made weekly sales reports', 'Built a booking site with many features using latest technologies', 'Worked closely with the design team on various UI improvements'])('says too little: %s', (l) => expect(readBullet(l).clear).toBe(false));
  it.each(['Cleaned 3 lakh rows of billing data in Pandas and removed repeated invoices', 'Did patient counselling on inhalers'])('is work: %s', (l) => expect(readBullet(l).score).toBeGreaterThanOrEqual(0.6));
  it('names the vague words', () => {
    const [w] = rewriteWeakLines(['Worked on various database related tasks'], { jdText: '', skillResults: [], computerScience: true });
    expect(w.issues?.[0]).toMatch(/names none of them/);
  });
  it('never swaps the person\'s own verb for a bigger one', () => {
    const [w] = rewriteWeakLines(['Handled frontend tasks as assigned'], { jdText: '', skillResults: [], computerScience: true });
    expect(w.structuredRewrite).toMatch(/^Handled\b/);
  });
});

describe('spelling', () => {
  it('finds common slips once, and leaves links and real words alone', () => {
    expect(spellingSlips('Deployement of the app. deployement notes. github.com/ravi/managment and the right deployment')).toEqual([{ wrote: 'deployement', right: 'deployment' }]);
  });
  it('is told and never scored', () => {
    const a = report(RESUME('- Wrote SQL queries for the stock report and its deployment'), POST('- Excel'));
    const b = report(RESUME('- Wrote SQL queries for the stock report and its deployement'), POST('- Excel'));
    expect(b.qualityChecks.find((c) => c.id === 'spelling')?.detail).toBe('Correct "deployement" to "deployment".');
    expect(a.qualityChecks.some((c) => c.id === 'spelling')).toBe(false);
    expect(b.fit.value).toBe(a.fit.value);
  });
  it('an AI version may put the spelling right', () => {
    const ask = (a: string, line = 'Involved in deployement of the billing application on AWS') => verifyRewrites({ lines: [{ id: 'L1', a, tip: '' }] }, { targets: [{ id: 'L1', heading: '', line }], asks: [] } as never)?.[0].versions[0]?.text;
    expect(ask('Deployed the billing application on AWS')).toBe('Deployed the billing application on AWS');
    expect(ask('Employed the billing application on AWS')).toBeUndefined();
  });
});
