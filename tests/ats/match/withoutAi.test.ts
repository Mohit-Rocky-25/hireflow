import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { compareKinds, kindOfTitle, matchWithoutAi } from '@/features/ats/match';

const today = new Date('2026-12-27');
const resume = (title: string, from: string, bullets: string[], skills: string) => `Asha Verma\nasha@example.com | 9000000000\nEXPERIENCE\n${title}, Sample Labs, ${from} - Present\n${bullets.map((b) => `- ${b}`).join('\n')}\nSKILLS\n${skills}\nEDUCATION\nB.Tech CSE, Sample Institute, 2018`;
const match = (r: string, post: string) => matchWithoutAi((runAtsEngine(r, post, { today } as never) as unknown as { result: { v6: Parameters<typeof matchWithoutAi>[0] } }).result.v6, r, post);

const DBA = resume('Oracle Database Administrator', 'Jan 2019', ['Administered 40 Oracle databases and set up RMAN backups.', 'Built Data Guard standby sites for two banks.'], 'Oracle, RMAN, Data Guard, SQL');
const DBA_POST = 'Oracle DBA\nRequirements:\n- 4 to 7 years of experience as an Oracle DBA\n- RMAN, Data Guard, OEM, AIX, Windows, OBI, PL/SQL, Linux\n';

describe('the four questions answered without AI', () => {
  it('a long list of side tools does not hide the main skill', () => {
    expect(['good', 'strong', 'partial']).toContain(match(DBA, DBA_POST).level);
  });
  it('the main skill in the title cannot be made up for by the rest', () => {
    const m = match(DBA, 'MongoDB DBA\nRequirements:\n- 4 years of experience with MongoDB\n- Backups, monitoring, high availability and database administration\n');
    expect(m.missing.map((s) => s.name)).toContain('MongoDB');
    expect(['good', 'strong']).not.toContain(m.level);
  });
  it('far too few years is an answer and not a note', () => {
    const junior = resume('Java Developer', 'Mar 2026', ['Built REST APIs in Java and Spring Boot for a billing service.'], 'Java, Spring Boot, MySQL');
    const m = match(junior, 'Java Architect\nRequirements:\n- 10+ years of experience in Java\n- Java, Spring Boot, MySQL\n');
    expect(m.experience.answer).toBe('far_short');
    expect(m.level).toBe('weak');
  });
  it('reads the kind of work from titles', () => {
    expect(kindOfTitle('SAP MM Functional Consultant_Hyderabad')).toBe('sap');
    expect(kindOfTitle('Senior Network Engineer - Firewall')).toBe('network');
    expect(compareKinds('Software Tester', ['Testing Engineer - Sample Switchgear'], 'Tested circuit breakers and panels').answer).toBe('different');
    expect(compareKinds('Selenium Test Engineer', ['QA Engineer, Sample Labs'], 'Wrote Selenium test cases').answer).toBe('same');
  });
});
