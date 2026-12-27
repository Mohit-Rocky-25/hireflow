import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { readBullet } from '../../../src/features/ats/v6/bulletProof';
import { groupWeights, fitFromLevels } from '../../../src/features/ats/v6/score';
import { levelText, requiredShownNote } from '../../../src/features/ats/v6/labels';
import { showsResult } from '../../../src/features/ats/v6/substance';
import { inputFromReport } from '../../../src/features/suggest/input';
import { suggestFor } from '../../../src/features/suggest/suggest';

// Second round of manual tests, 27 Dec 2026. All text here is made up and is not from those files.
const CV = (more: string, about = '') => `Asha Verma\nasha@example.com | 9000000000\n${about}\nExperience\nSoftware Engineer, Sample Labs, Jan 2022 - Present\n- Built a billing page in Python and Django for 200 users.\n- Wrote SQL reports for the finance team every week.\n\n${more}\n\nEducation\nB.Tech CSE, Sample Institute, 2021\n`;
const run = (cv: string, lines: string[]) => {
  const out = runAtsEngine(cv, `Software Engineer\n\nRequirements\n- Rust\n${lines.map((l) => `- ${l}`).join('\n')}\n`, { today: new Date('2026-12-27') });
  if (!out.success) throw new Error(out.message);
  return out.result;
};
const rows = (more: string, ...lines: string[]) => run(CV(more), lines).v6!.requirements.filter((r) => r.label !== 'Rust');
const labels = (line: string) => rows('Skills\nLinux, Zsh', line).map((r) => r.label);
const level = (skills: string, line: string) => rows(`Skills\n${skills}, Linux`, line)[0]?.level;

describe('a product is met by itself, not by a neighbour', () => {
  it.each([
    ['Snowflake, BigQuery', 'Amazon Redshift'], ['Kafka, Kinesis', 'AWS Glue'], ['ASP.NET Core', 'Entity Framework Core'], ['Entity Framework', 'ASP.NET Core'],
    ['Azure Key Vault', 'HashiCorp Vault'], ['Power BI, Power Apps', 'Power Automate'], ['UiPath', 'Blue Prism'], ['TensorFlow', 'Keras'],
  ])('%s does not answer %s', (has, asks) => expect(level(has, asks)).toBe('missing'));
  it('and is met when it is named', () => {
    expect(level('AWS, S3, Glue', 'AWS Glue')).toBe('listed');
    expect(level('EF Core', 'Entity Framework')).toBe('listed');
    expect(level('EKS', 'Kubernetes')).toBe('listed');
  });
  it('every service of the line has its row', () => {
    expect(labels('AWS services: S3, Glue and Redshift').join()).toMatch(/S3.*Glue.*Redshift/);
    expect(labels('Kubernetes (EKS or GKE)')).toHaveLength(1);
  });
});

describe('what a line asks for', () => {
  it.each([
    ['Strong Excel, including pivot tables', ['Microsoft Excel']], ['Good Quillon and strong Jira', ['Quillon', 'Jira']],
    ['Room for offline storage', ['Room']], ['Redis for caching', ['Redis']], ['Star and Snowflake schemas', ['Star and Snowflake Schema']],
  ])('%s', (line, expected) => expect(labels(line).sort()).toEqual([...expected].sort()));
  it('the name counts where it stands, not the kind before it', () => expect(labels('CSS preprocessors like SASS/LESS')).toHaveLength(1));
  it('Play Store release is one thing', () => expect(labels('Release apps to the Play Store; Play Store release checks')).toHaveLength(1));
  it('Excel first in a list is Excel', () => expect(rows('Skills\nExcel, Zsh', 'Microsoft Excel')[0].level).toBe('listed'));
  it('a row is called what its own line says', () => {
    expect(rows('Skills\nLinux', 'Jira or a similar defect tracking tool', 'Manual test case design').map((r) => r.label)).not.toContain('Defect tracking');
  });
});

describe('what a resume line shows', () => {
  it('a degree subject is named, not used', () => {
    const r = run(CV('Skills\nLinux', 'Summary\nStatistics graduate with a three-month data internship.\n'), ['Statistics']).v6!.requirements.find((x) => x.label === 'Statistics')!;
    expect(r.level).toBe('listed');
  });
  it('Hindi "me" is not the degree M.E.', () => {
    const r = rows('Projects\nMess app\n- Is project me React use karke booking page banaya.', 'React')[0];
    expect(r.level).toBe('project');
  });
  it('present-tense work is an action, and a noun is not', () => {
    for (const l of ['Schedule 25 jobs in Airflow and get an alert when one is late.', 'Rotate production keys every month.', 'Tune slow queries for the billing team.']) expect([l, readBullet(l).shown.includes('did')]).toEqual([l, true]);
    for (const l of ['Schedule of deliveries for the plant', 'Project management of three sites', 'Sales reports for north zone']) expect([l, readBullet(l).shown.includes('did')]).toEqual([l, false]);
  });
  it('a change told in words is a result', () => {
    for (const l of ['Cut the page from 5 seconds to under 2.', 'Took the job from 90 minutes to just over 30.']) expect([l, showsResult(l)]).toEqual([l, true]);
  });
  it('replacing one thing does not deny another on the same line', () => {
    const more = 'Projects\nShop checks\n- Grouped the checks in TestNG and replaced fixed waits with explicit ones.';
    expect(run(CV(more), ['TestNG']).skillResults.find((s) => /TestNG/.test(s.canonical))?.matchResult?.status ?? 'none').not.toBe('CONTRADICTED');
  });
});

describe('certificates (owner decision, 27 Dec 2026)', () => {
  const held = (more: string, ask: string) => rows(more, ask)[0];
  it('a passed certificate the post asks for gets full credit and says so', () => {
    const r = held('Certifications\nISTQB Certified Tester, Foundation Level, 2024', 'ISTQB certification');
    expect(r).toMatchObject({ level: 'work', held: true, fix: null });
    expect(levelText(r)).toBe('Certificate held');
    expect(held('Certifications\nCompTIA Sec+ (SY0-701), 2026', 'SC-200, Security+, CEH or equivalent')).toMatchObject({ held: true, label: 'Security+' });
    expect(held('Certifications\nAWS Certified Cloud Practitioner, 2025', 'AWS certification')).toMatchObject({ held: true });
  });
  it.each([
    ['Certifications\nCCNA course at a local institute', 'CCNA'],
    ['Certifications\nISTQB Foundation, exam planned for March', 'ISTQB certification'],
    ['Skills\nCCNA, Linux', 'CCNA'],
    ['Certifications\nAWS Certified Cloud Practitioner, 2025', 'AWS Certified Solutions Architect certification'],
    ['Certifications\nCertified Kubernetes Administrator (CKA), 2025', 'Kubernetes'],
  ])('%s is no passed certificate for "%s"', (more, ask) => expect(held(more, ask)?.held).toBeUndefined());
  it('is not counted as work', () => {
    const report = run(CV('Certifications\nISTQB Certified Tester, 2024'), ['ISTQB certification']).v6!;
    expect(requiredShownNote(report)).toBe('0 in work or projects, 1 certificate held');
    expect(report.learning.items?.some?.((i: { canonical: string }) => /ISTQB/.test(i.canonical)) ?? false).toBe(false);
  });
});

describe('a nice-to-have never weighs more than a required skill (owner decision, 27 Dec 2026)', () => {
  it('holds one nice-to-have to the weight of one required skill', () => {
    const w = groupWeights({ required: 10, preferred: 1, duties: 1 });
    expect(w.preferred).toBeCloseTo(w.required / 10);
    expect(groupWeights({ required: 4, preferred: 4, duties: 0 }).preferred).toBeCloseTo(0.2);
    expect(groupWeights({ required: 0, preferred: 2, duties: 0 }).preferred).toBeCloseTo(0.2);
  });
  it('so missing it costs no more than missing a required one', () => {
    const r = (req: number, pref: boolean) => fitFromLevels([...Array.from({ length: 10 }, (_, i) => ({ tag: 'required' as const, level: i < req ? ('work' as const) : ('missing' as const) })), { tag: 'preferred' as const, level: pref ? ('work' as const) : ('missing' as const) }])!;
    expect(100 - r(10, false)).toBeLessThanOrEqual(100 - r(9, true));
  });
});

describe('advice about a choice speaks of the option it means', () => {
  const report = run(CV('Skills\nLinux\nLearning now: React'), ['Angular or React', 'Jenkins or GitHub Actions']);
  it('learning React is not learning Angular', () => {
    const items = report.v6!.learning.items as Array<{ canonical: string; whyItMatters: string }>;
    expect(items.map((i) => i.canonical)).toContain('React');
    expect(items.some((i) => /learning Angular|list Angular/.test(i.whyItMatters))).toBe(false);
  });
  it('a suggested project names what it really shows', () => {
    const s = suggestFor(inputFromReport(report.v6!, { roleTitle: 'Software Engineer', jobText: 'Jenkins or GitHub Actions', resumeText: CV('') }, 2026));
    for (const p of s.projects) if (p.proves.includes('Jenkins')) expect(JSON.stringify(p.brief)).toMatch(/Jenkins/i);
  });
});
