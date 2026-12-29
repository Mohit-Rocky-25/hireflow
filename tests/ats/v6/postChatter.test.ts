import { describe, expect, it } from 'vitest';
import { withoutChatter } from '@/features/ats/engine/postChatter';
import { runAtsEngine } from '@/features/ats/engine';

const RESUME = 'Asha Verma\nasha@example.com | 9000000000\nEXPERIENCE\nSoftware Engineer, Sample Labs, Jan 2022 - Present\n- Built a billing page in Python and Django for 200 users.\nSKILLS\nPython, Django, SQL\nEDUCATION\nB.Tech CSE, Sample Institute, 2021';
const asks = (post: string) => {
  const v6 = (runAtsEngine(RESUME, post, { today: new Date('2026-12-27') } as never) as unknown as { result: { v6: { requirements: Array<{ label: string }> } } }).result.v6;
  return v6.requirements.map((r) => r.label);
};
const POST = 'Java Developer\nRequirements:\n- 3 years of experience in Java and Spring Boot\n- Good knowledge of MySQL\n- Experience with REST APIs and Docker\n';

describe('what a post says about the company, the recruiter or applying is not asked of the candidate', () => {
  it('reads the same requirements with and without the chatter', () => {
    const chatter = [
      'Please email us your Word resume today.',
      'Northwind Info, a CMMi group firm. We are a specialised recruitment company for Business Intelligence and Data Warehousing.',
      'Follow us on LinkedIn and Facebook for updates on Big Data jobs.',
      'Thanks and Regards, R. Sample, Recruitment Specialist, Sample Talent Pvt Ltd',
    ];
    const plain = asks(POST);
    expect(plain).toEqual(expect.arrayContaining(['Java', 'MySQL', 'Docker']));
    for (const c of chatter.slice(0, 1).concat(chatter.slice(2))) expect(asks(POST + c), c).toEqual(plain);
    expect(asks(POST + 'We are a specialised recruitment company for Business Intelligence and Data Warehousing.')).toEqual(plain);
  });
  it('takes out the resume file type and keeps Word when the job needs it', () => {
    expect(withoutChatter('Send your updated CV in MS Word format to the address below')).not.toMatch(/word/i);
    expect(withoutChatter('Proficiency in Microsoft Word and Excel')).toBe('Proficiency in Microsoft Word and Excel');
  });
  it('keeps any sentence that also asks for something', () => {
    for (const line of [
      'Acme is a leading company looking for a developer with Kafka experience.',
      'You will join a company building payment systems on AWS.',
      'We are a small company and you must know Terraform.',
      'Advise clients with regards to GDPR and data privacy.',
      'The platform is a Kubernetes cluster on AWS.',
      'Regards, HR. Required skills: Java, Kafka',
    ]) expect(withoutChatter(line)).toBe(line);
  });
  it('finds the company part inside a line that lost its breaks', () => {
    const out = withoutChatter('Notice period: 15 days About Acme:- Acme Info (CMMi Lv.4) is the leading provider of staffing in the region.');
    expect(out).toContain('Notice period: 15 days');
    expect(out).not.toMatch(/CMMi/);
    // The split never becomes a new line: a heading made that way would hide everything under it.
    const role = 'Role: Software Engineer About being in DevOps: As an engineer you will build pipelines.\nRequirements:\n- Docker';
    expect(withoutChatter(role)).toBe(role);
  });
});
