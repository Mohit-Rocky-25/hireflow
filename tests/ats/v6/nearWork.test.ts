// "Involved in deployment on AWS" names AWS and not what the person did: part credit (owner decision, 27 Dec 2026).
// A count of solved problems is practice: listed. Every line here is invented.
import { describe, expect, it } from 'vitest';
import { NEAR_WORK_CREDIT } from '../../../src/config/experienceRules';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { isCodingPractice, onlyNearWork } from '../../../src/features/ats/v6/bulletProof';
import { levelText } from '../../../src/features/ats/v6/labels';

const POST = 'Backend Engineer\n\nRequirements\n- Java\n- AWS\n- Docker\n- Git\n- Data structures and algorithms\n';
const report = (lines: string, extra = '') =>
  runAtsEngine(`Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2023 - Dec 2025\n${lines}\n\n${extra}\nSkills\nJava, Git\n`, POST, { today: new Date('2026-12-27T00:00:00Z') }).result!.v6;
const aws = (v: ReturnType<typeof report>) => v.requirements.find((r) => r.label === 'AWS')!;

describe('which lines say nothing about the person\'s own part', () => {
  it.each(['Involved in deployment of the billing app on AWS', 'Worked on React and Redux', 'Responsible for backend development', 'Worked with Kafka', 'Participated in code reviews for the Java team'])('near the work: %s', (l) => expect(onlyNearWork(l)).toBe(true));
  it.each(['Responsible for writing test cases in Selenium', 'Worked on building the login page in React', 'Deployed the billing app on AWS', 'Worked on the payments module and fixed 14 bugs', 'Worked as a Java developer for a bank'])('says it: %s', (l) => expect(onlyNearWork(l)).toBe(false));
});

describe('the score', () => {
  it('part credit, a plain label and what to do about it', () => {
    const v = report('- Built the refund service in Java\n- Involved in deployment of the billing app on AWS');
    expect(aws(v)).toMatchObject({ level: 'work', nearWork: true, creditCap: NEAR_WORK_CREDIT });
    expect(levelText(aws(v))).toBe('Named, not what you did');
    expect(aws(v).fix).toMatch(/not what you did with it/);
  });
  it('a clear line about the same skill wins, wherever it stands', () => {
    const v = report('- Involved in deployment of the billing app on AWS\n- Moved the invoice job to AWS Lambda and cut its run time from 9 to 2 minutes on AWS');
    expect(aws(v).nearWork).toBeUndefined();
    expect(aws(v).resumeQuote).toMatch(/Moved the invoice job/);
  });
  it('scores between a skills list and a clear line', () => {
    const vague = report('- Built the refund service in Java\n- Involved in deployment of the billing app on AWS').fit.value;
    const clear = report('- Built the refund service in Java\n- Deployed the billing app on AWS').fit.value;
    const listed = runAtsEngine('Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2023 - Dec 2025\n- Built the refund service in Java for the payments team and tested it with two banks\n\nSkills\nJava, Git, AWS\n', POST, { today: new Date('2026-12-27T00:00:00Z') }).result!.v6.fit.value;
    expect(vague).toBeLessThan(clear);
    expect(vague).toBeGreaterThan(listed);
  });
});

describe('practice sites', () => {
  it.each(['Solved 420 problems on LeetCode', 'Codeforces rating 1650', '5 star in Java on HackerRank'])('practice: %s', (l) => expect(isCodingPractice(l)).toBe(true));
  it('something built for one is a project', () => expect(isCodingPractice('Built a LeetCode clone in React with a judge')).toBe(false));
  it('counts as listed, not as a project', () => {
    const v = report('- Built the refund service in Java', 'Projects\n- Solved 420 problems on LeetCode in data structures and algorithms\n');
    expect(v.requirements.find((r) => r.skillIds.includes('dsa'))?.level).toBe('listed');
  });
});
