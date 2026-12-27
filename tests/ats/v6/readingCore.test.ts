import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { extractContactInfo } from '../../../src/features/ats/engine/contactExtractor';
import { readBullet } from '../../../src/features/ats/v6/bulletProof';
import { boilerplateBlocks } from '../../../src/features/ats/v6/quality';
import { fitFromLevels, groupWeights } from '../../../src/features/ats/v6/score';
import { V6_PARAMS } from '../../../src/features/ats/v6/params';
import type { EvidenceLevel, ScoredTag } from '../../../src/features/ats/v6/types';
import { clip } from '../../../src/lib/clip';

// Reading rules of 27 Dec 2026. All text here is made up.
const CV = (more: string) => `Asha Verma\nasha@example.com | 9000000000\n\nExperience\nSoftware Engineer, Sample Labs, Jan 2022 - Present\n- Built a billing page in Python and Django for 200 users.\n- Wrote SQL reports for the finance team every week.\n\n${more}\n\nEducation\nB.Tech CSE, Sample Institute, 2021\n`;
const scan = (more: string, ...lines: string[]) => {
  const out = runAtsEngine(CV(more), `Software Engineer\n\nRequirements\n- Rust\n${lines.map((l) => `- ${l}`).join('\n')}\n`, { today: new Date('2026-12-27') });
  if (!out.success) throw new Error(out.message);
  return out.result.v6!;
};
const level = (more: string, ask: string) => scan(more, ask).requirements.find((r) => r.jdQuote.includes(ask))?.level;

describe('what a resume line shows', () => {
  it('tools in the heading of a project were used in it, also when the name holds a comma', () => {
    const p = 'Projects\nKharcha, expense tracker (React, Redux Toolkit, Firebase)\n- Tracks spending by category and warns at the limit.\nSeat map, bus booking | Vue, Node.js, MySQL\n- Shows free seats and holds one for five minutes.';
    for (const t of ['React', 'Redux', 'Firebase', 'Vue.js', 'Node.js', 'MySQL']) expect([t, level(p, t)]).toEqual([t, 'project']);
  });
  it('a plain list under projects stays a list', () => {
    expect(level('Projects\nReact, Redux, Firebase, Tailwind CSS', 'Redux')).toBe('listed');
  });
  it.each([
    ['CompTIA Sec+', 'Security+'], ['W&B', 'Weights & Biases'], ['ufw, iptables', 'Firewalls'], ['AWS, Lambda, S3', 'AWS Lambda'], ['CircleCI', 'CI/CD'], ['Sequelize', 'ORM'],
    ['AZ-900', 'Azure'], ['GitHub', 'Git'], ['MLflow', 'Experiment tracking'], ['Windows Server, AD, DNS', 'Active Directory'],
  ])('%s names %s', (said, ask) => expect(level(`Skills\n${said}, Linux`, ask)).toBe('listed'));
  it('Active Directory on a server is not Microsoft Entra ID', () => {
    expect(level('Skills\nWindows Server, Active Directory', 'Microsoft Entra ID')).toBe('missing');
  });
  it('a finished course is no work, and an exam not yet taken is not passed', () => {
    expect(level('Training\n- TryHackMe SOC Level 1 path completed.', 'SOC experience')).not.toBe('work');
    expect(level('Training\n- Finished the Microsoft Learn modules for SC-200; exam not yet taken.', 'SC-200')).toBe('learning');
  });
  it('says which other name a line counts through', () => {
    const r = scan('Projects\nLeaf classifier (PyTorch, OpenCV)\n- Trained it on 900 photos and tested on 100 new ones.', 'PyTorch', 'Computer Vision').requirements;
    expect(r.find((x) => x.label === 'PyTorch')?.through).toBeUndefined();
    expect(scan('Projects\nQuiz app (Vue, Jest)\n- Asks ten questions and shows the score.', 'Unit testing').requirements.find((x) => x.label.toLowerCase() === 'unit testing')?.through).toBe('Jest');
  });
});

describe('what a job line asks for', () => {
  const labels = (line: string) => scan('Skills\nLinux', line).requirements.map((r) => r.label);
  it('keeps the words of the post', () => {
    expect(labels('Build data pipelines for training')).toContain('Data pipelines');
    expect(labels('Strong .NET skills')).toContain('.NET');
    expect(labels('Fine-tuning speech models').join()).not.toMatch(/LLM/);
  });
  it('a SOC is an operations centre here, not a chip', () => {
    expect(labels('1 to 3 years in a SOC or cybersecurity operations').join()).not.toMatch(/Processor/);
  });
  it('changelists under review are no page speed', () => {
    expect(labels('Take part in code reviews (CLs) every day').some((l) => /CL|Performance/.test(l))).toBe(false);
    expect(level('Projects\nNews site (Next.js)\n- Cut LCP from 4 s to 2 s and CLS to 0.05.', 'Core Web Vitals')).toBe('project');
  });
  it('a skill tag does not undo "at least one of"', () => {
    const r = scan('Skills\nC++', 'Fluency in at least one language: Java, C++ or Go', 'Java', 'Go').requirements.filter((x) => /Java|C\+\+|Go/.test(x.label));
    expect(r.map((x) => x.level)).toEqual(['listed']);
  });
  it('"No-SQL" is not SQL', () => {
    expect(labels('Knowledge of any No-SQL database').some((l) => l === 'SQL')).toBe(false);
  });
});

describe('the two rules of 27 Dec 2026', () => {
  const rows = (required: EvidenceLevel[], duties: EvidenceLevel[]) => [...required.map((level) => ({ tag: 'required' as ScoredTag, level })), ...duties.map((level) => ({ tag: 'duties' as ScoredTag, level }))];
  it('a duty never weighs more than a required skill', () => {
    const w = groupWeights({ required: 14, preferred: 0, duties: 1 });
    expect(w.duties).toBeCloseTo(w.required / 14);
    // With as many duties as fit, the group keeps its own share.
    expect(groupWeights({ required: 4, preferred: 0, duties: 6 }).duties).toBeCloseTo(V6_PARAMS.wDuties);
    const missingDuty = 100 - fitFromLevels(rows(Array(14).fill('work'), ['missing']))!;
    const missingSkill = 100 - fitFromLevels(rows([...Array(13).fill('work'), 'missing'], ['work']))!;
    expect(missingDuty).toBeLessThanOrEqual(missingSkill);
  });
  it('REST API work lists JSON and HTTP, and no more', () => {
    const cv = 'Projects\nOrder service (Java, Spring Boot)\n- Built REST APIs for orders and refunds with input checks.';
    expect(level(cv, 'JSON and HTTP')).toBe('listed');
    expect(level('Skills\nREST APIs', 'JSON')).toBe('missing');
    expect(scan(cv, 'JSON and HTTP').fixFirst.some((f) => /Name JSON and HTTP in your REST API line/.test(f.text))).toBe(true);
  });
});

describe('advice', () => {
  it('present-tense work says what you do', () => {
    for (const l of ['Build and maintain REST APIs in Java for the tracking module used by 40+ clients.', 'Look after 12 servers running Ubuntu, with patches and user access.', 'Reads an email header, checks SPF and DKIM, and looks up links.']) expect([l, readBullet(l).shown.includes('did')]).toEqual([l, true]);
    expect(readBullet('Responsible for fixing production bugs and helping the support team.').shown).not.toContain('did');
    expect(readBullet('Build time dropped from 9 minutes to 4.').shown).not.toContain('did');
  });
  it('an objective that holds the only word on shifts is not simply cut', () => {
    expect(boilerplateBlocks('OBJECTIVE\nFresher seeking a SOC role. Open\nto rotational and night shifts.\n')[0].keep).toBe('Open to rotational and night shifts');
    expect(boilerplateBlocks('OBJECTIVE\nTo work in a good company and learn new skills.\n')[0].keep).toBeUndefined();
  });
  it('quotes end at a word', () => {
    expect(clip('tests that run on every pull request', 30)).toBe('tests that run on every...');
    expect(clip('short', 30)).toBe('short');
  });
});

describe('contact details of a two-column resume', () => {
  const text = 'Contact\nSample Nagar, Pune\n+91 90000 00000 asha.verma@example.com github.com/ asha-ui-7 asha.dev\nSkills\nReact\nCSS\nEducation\nB.Sc. Computer Science\nAsha Verma\nFrontend Developer\nProfile\nBuilds screens.';
  it('finds the name in the middle and the link broken after the slash', () => {
    expect(extractContactInfo(text)).toMatchObject({ name: 'Asha Verma', github: 'github.com/asha-ui-7' });
  });
  it('does not take a heading for a user name', () => {
    expect(extractContactInfo('Asha Verma\ngithub.com/\nSkills\nReact').github).toBeNull();
  });
});
