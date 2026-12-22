import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readResumeFile } from '../../src/pages/demo/engine/readResumeFile';
import { resumeNames } from '../../src/pages/demo/engine/resumeNames';
import { roleKey } from '../../src/pages/demo/engine/roleOrder';
import { roleJdText } from '../../src/pages/demo/talentLensEngine';
import { hasFresherRoles, searchCompanies } from '../../src/lib/companySearchEngine';
import { CAMPUS_OFFICIAL_CHECKS } from '../../src/careers-core/data/campusOfficialChecks';
import { PLATFORM_FRESHER_PROGRAMS } from '../../src/careers-core/data/fresherPrograms';
import { useTalentLensStore } from '../../src/pages/demo/useTalentLensStore';

const demo = path.resolve(__dirname, '../../src/pages/demo');
const sources = [demo, path.join(demo, 'components')].flatMap((d) =>
  fs.readdirSync(d).filter((f) => f.endsWith('.tsx')).map((f) => path.join(d, f))
);

describe('TalentLens evaluates on its own pages', () => {
  it('has no link that sends people to the ATS Roaster to be scored', () => {
    for (const f of sources) expect(fs.readFileSync(f, 'utf8'), f).not.toContain('/tools/resume-checker');
  });

  it('gives a clear message for files it cannot read, never their raw contents', async () => {
    const old = await readResumeFile(new File(['x'], 'cv.doc'));
    expect(old).toMatchObject({ ok: false, message: expect.stringContaining('.docx') });
    const fake = await readResumeFile(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], 'cv.pdf'));
    expect(fake.ok).toBe(false);
  });
});

describe('two openings with one title', () => {
  const a = { title: 'IT Support Engineer I', level: 'Entry / Fresher', sourceUrl: 'https://x.test/1', isLiveVerified: true };
  const b = { ...a, sourceUrl: 'https://x.test/2' };
  it('are told apart, and the chosen one is the one returned', () => {
    expect(roleKey(a)).not.toBe(roleKey(b));
    const company = { id: 'x', name: 'X', roles: [a, b] } as any;
    const s = useTalentLensStore.getState();
    s.selectCompany(company);
    s.selectRole(b as any);
    useTalentLensStore.setState({ selectedRole: null });
    expect(useTalentLensStore.getState().getSelectedRole()?.sourceUrl).toBe('https://x.test/2');
  });
});

describe('a live role is scored on its posting', () => {
  const role = {
    title: 'IT Support Engineer I', level: 'Entry / Fresher', desc: 'Summary.', competencies: ['systemdesign', 'dsa'],
    requiredSkills: ['Linux', 'Networking Protocols', 'Computer Science Fundamentals'], requiredQualifications: ["Bachelor's degree", 'Hands-on with Linux'],
  };
  it('leaves out the broad groups the employer never asked for', () => {
    const jd = roleJdText({ ...role, isLiveVerified: true } as any, 'X');
    expect(jd).toContain('- Linux');
    expect(jd).not.toMatch(/system design|dsa|computer science fundamentals/i);
    expect(jd).toContain("Bachelor's degree");
  });
  it('keeps them for HireFlow reference profiles', () => {
    expect(roleJdText(role as any, 'X')).toMatch(/system design/i);
  });
});

describe('company grid', () => {
  it('filters to employers with fresher, intern or campus roles', () => {
    const mk = (name: string, roles: any[]) => ({ id: name, name, roles, industry: 'Tech', tier: 'MNC' }) as any;
    const list = [mk('A', [{ title: 'Intern', level: 'Intern' }]), mk('B', [{ title: 'Lead', level: 'Lead / Staff' }]), mk('C', [{ title: 'GET', level: 'X', isCampusProgram: true }])];
    expect(list.map(hasFresherRoles)).toEqual([true, false, true]);
    expect(searchCompanies(list, '', { depthFilter: 'fresher' } as any).results.map((c: any) => c.name)).toEqual(['A', 'C']);
  });
  it('finds a skill by its real names, not by HireFlow ids', () => {
    expect(resumeNames('Built system design docs', 'systemdesign', 'System Design')).toBe(true);
    expect(resumeNames('Wrote JavaScript', 'java', 'Java')).toBe(false);
  });
});

describe('campus programs say what is confirmed', () => {
  it('every official check belongs to a real program and links to the employer', () => {
    const ids = new Set(PLATFORM_FRESHER_PROGRAMS.map((p) => p.id));
    for (const [id, c] of Object.entries(CAMPUS_OFFICIAL_CHECKS)) {
      expect(ids.has(id), id).toBe(true);
      expect(c.url).toMatch(/^https:\/\/(?:[a-z-]+\.)?(?:tcs|infosys|cognizant|capgemini|hcltech)\.com\//);
      expect(c.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
