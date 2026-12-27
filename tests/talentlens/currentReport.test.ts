// The TalentLens download is the same report as the resume checker's, with the score the person saw.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildRoasterDocument } from '@/features/dossier/roasterDoc/build';
import { roasterMarkdown } from '@/features/dossier/roasterDoc/text';
import { talentLensReportResult, talentLensSuggestions } from '@/features/dossier/talentLensReport';
import { gradeLabel } from '@/features/ats/v6/labels';
import { HIREFLOW_VERSION } from '@/config/release';
import { analyzeRoleMatch, roleJdText } from '@/pages/demo/talentLensEngine';
import { COMPANIES } from '@/pages/demo/talentLensData';

const resume = fs.readFileSync('tests/fixtures/full-report/weak-resume.txt', 'utf8');
const company = COMPANIES.find((c) => c.name === 'Razorpay')!;
const role = company.roles[0];
const jobText = roleJdText(role as never, company.name);
const seen = analyzeRoleMatch(resume, company as never, role as never);
const write = (findings: unknown, resumeText = resume) => {
  const result = talentLensReportResult(findings, resumeText, jobText)!;
  const suggestions = talentLensSuggestions(result.v6, { company }, role.title, resumeText, jobText, '2026-12-27T00:00:00Z');
  return roasterMarkdown(buildRoasterDocument({ result, suggestions, title: 'TalentLens Report', resumeText, jobText, candidate: 'Sample Person', roleTitle: role.title, company: company.name, generatedAt: '2026-12-27T00:00:00Z' }));
};

describe('TalentLens download', () => {
  const md = write({ kind: 'talentlens', result: seen });
  it('carries the score, grade and requirements on the screen', () => {
    expect(md).toContain('TalentLens Report');
    expect(md).toContain(`${seen.v6!.fit.value} / 100`);
    expect(md).toContain(gradeLabel(seen.v6!));
    for (const row of seen.v6!.requirements) expect(md).toContain(row.label);
    expect(md).toContain(HIREFLOW_VERSION);
  });
  it('has the projects the screen suggests', () => {
    const picks = talentLensSuggestions(seen.v6!, { company }, role.title, resume, jobText, '2026-12-27T00:00:00Z').projects;
    expect(picks.length).toBeGreaterThan(0);
    for (const p of picks) expect(md).toContain(p.brief.title);
  });
  it('has nothing of the older market report, and no internal version', () => {
    expect(md).not.toMatch(/market fit|market standing|significantly behind|benchmark score|layer scores|placement readiness/i);
    expect(md).not.toMatch(/\bv[4-7]\b|\b[3-7]\.\d\.\d/i);
  });
  it('keeps the seen score even when the resume text can no longer be read', () => {
    expect(write({ result: seen }, '')).toContain(`${seen.v6!.fit.value} / 100`);
  });
  it('leaves results saved before the current rules to the older report', () => {
    expect(talentLensReportResult({ result: { score: 71 } }, resume, jobText)).toBeNull();
  });
});
