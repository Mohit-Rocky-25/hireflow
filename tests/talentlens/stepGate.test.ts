// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { maxAllowedStep, useTalentLensStore, DEMO_TALENTLENS_RESUME } from '../../src/pages/demo/useTalentLensStore';

// TalentLens opens one step at a time: 1 resume, 2 company and role, 3 evaluation and report.
describe('TalentLens step order', () => {
  beforeEach(() => useTalentLensStore.getState().resetToNewResume());

  it('works out the furthest open step from what the visitor has done', () => {
    expect(maxAllowedStep({ resumeText: '', selectedRoleTitle: null, result: null })).toBe(1);
    expect(maxAllowedStep({ resumeText: '   ', selectedRoleTitle: 'SDE', result: {} })).toBe(1);
    expect(maxAllowedStep({ resumeText: 'my resume', selectedRoleTitle: null, result: null })).toBe(2);
    expect(maxAllowedStep({ resumeText: 'my resume', selectedRoleTitle: 'SDE', result: null })).toBe(2);
    expect(maxAllowedStep({ resumeText: 'my resume', selectedRoleTitle: 'SDE', result: {} })).toBe(3);
  });

  it('keeps a visitor with no resume on step 1 and never fills one in', () => {
    const s = useTalentLensStore.getState();
    s.setStep(2);
    expect(useTalentLensStore.getState().step).toBe(1);
    s.setStep(3);
    expect(useTalentLensStore.getState().step).toBe(1);
    expect(useTalentLensStore.getState().resumeText).toBe('');
  });

  it('opens step 2 after a resume, and step 3 only with a role and its result', () => {
    const s = useTalentLensStore.getState();
    s.setResume('Final-year B.Tech CSE. Projects: ...', 'mine.pdf');
    s.setStep(3);
    expect(useTalentLensStore.getState().step).toBe(2);
    s.selectRole({ title: 'SDE', level: 'L1', desc: '', competencies: [], reqLevel: {} } as never);
    s.setResult({ score: 1 } as never);
    s.setStep(3);
    expect(useTalentLensStore.getState().step).toBe(3);
  });

  it('has no button or automatic step that loads the sample resume', () => {
    for (const f of [
      'src/pages/demo/MatchingDemo.tsx',
      'src/pages/demo/CompanyRolesPage.tsx',
      'src/pages/demo/components/TargetRoleActionPanel.tsx',
      'src/pages/demo/components/FresherProgramCard.tsx',
      'src/pages/demo/components/AnalysisResultView.tsx',
    ]) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toContain('DEMO_TALENTLENS_RESUME');
      expect(src, f).not.toMatch(/Load Sample/i);
    }
    expect(DEMO_TALENTLENS_RESUME.text.length).toBeGreaterThan(0); // kept only to clear old sessions
  });

  it('sends a visitor without a resume from a company page back to step 1', () => {
    const src = readFileSync('src/pages/demo/CompanyRolesPage.tsx', 'utf8');
    expect(src).toMatch(/if \(!resumeText\.trim\(\)\) \{\s*return <Navigate to="\/demo\?step=1" replace \/>;/);
  });
});
