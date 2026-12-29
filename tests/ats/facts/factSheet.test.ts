import { describe, expect, it } from 'vitest';
import { compareDegree, cutPost, readPost, resumeDegrees } from '../../../src/features/ats/facts';
import { degreesWithAi, jobsWithAi } from '../../../src/features/ats/facts/withAi';
import { verifyFacts } from '../../../src/lib/ai/factContract';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { pickSuggestionsForTest } from './suggestHelper';

const BOARD = (ug: string, pg: string) =>
  `Web Designer\nGood knowledge of HTML and CSS. Salary: Negotiable Industry: Software Functional Area: Databases, Datawarehousing Role Category:Datawarehousing Role:Network Administrator Keyskills HTML CSS Desired Candidate Profile Education- UG: ${ug} PG:${pg} Doctorate:Doctorate Not Required Company Profile: Acme is an AWS Consulting Partner that works with Oracle and Kafka. Download PPT Photo 1`;
const edu = (...lines: string[]) => resumeDegrees(lines.map((line) => ({ line, education: true })));

describe('the job post is cut once', () => {
  it('keeps the job and sets the company and the job board aside', () => {
    const { work, aside } = cutPost(BOARD('Any Graduate - Any Specialization', 'MCA'));
    expect(work).toMatch(/HTML and CSS/);
    expect(work).toMatch(/Keyskills HTML CSS/);
    expect(work).not.toMatch(/Oracle|Kafka|AWS|Datawarehousing|Network Administrator/);
    expect(aside).toMatch(/Oracle and Kafka/);
  });
  it('takes the job back up after the company has spoken', () => {
    const { work } = cutPost('Data Engineer\nAbout Us:\nWe run on Snowflake.\nRequirements:\n- Strong SQL and Python\n- Airflow for daily pipelines and clear documentation of each of them for the team');
    expect(work).toMatch(/Strong SQL/);
    expect(work).not.toMatch(/Snowflake/);
  });
  it('keeps a post whole when cutting it would leave nothing', () => {
    const post = 'About Us: we need a Java developer with Spring Boot and MySQL for our Pune office';
    expect(cutPost(post).work).toBe(post);
  });
  it('gives each ask of a run-on paragraph its own line', () => {
    const { work } = cutPost('Developer\nSolid grasp of Kotlin and its coroutines, used daily on our app Familiar with Ktor and Gradle Desired: Knowledge of Compose Years of Experience 4+yrs Work Location: Pune');
    expect(work.split('\n')).toEqual(expect.arrayContaining(['Familiar with Ktor and Gradle', 'Desired: Knowledge of Compose']));
  });
});

describe('degrees', () => {
  it.each([
    ['B.Tech/B.E. - Computers', 'MCA - Computers', 'B.C.A Pune University 2017', 'check'],
    ['B.Tech/B.E. - Computers', 'MCA - Computers', 'M.C.A Pune University 2018', 'pass'],
    ['B.Tech/B.E. - Computers', 'MCA - Computers', 'B.E Computer Science, Nagpur University 2017', 'pass'],
    ['Any Graduate - Any Specialization', 'MCA', 'B.Sc Physics, 2015', 'pass'],
    ['B.Tech/B.E. - Computers', 'M.Tech - Computers', 'Diploma in Computers, 2015', 'fail'],
    ['B.Tech/B.E. - Any Specialization', 'MCA', 'B.Sc Physics, 2015', 'check'],
    ['B.Tech/B.E.\n- Any Specialization, Computers, B.Sc\n- Any Specialization', 'MCA', 'B.Sc Physics, 2015', 'pass'],
  ])('UG %s, PG %s, resume %s: %s', (ug, pg, line, status) => {
    expect(compareDegree(readPost(BOARD(ug, pg)).degree!, edu(line)).status).toBe(status);
  });
  it('is not proven by a web address or a small word', () => {
    expect(resumeDegrees([
      { line: 'Built a recipe site (cook.me, 2015 - 2016) in PHP', education: false },
      { line: 'This helped me, in 2015, to be in the core team', education: false },
    ])).toEqual([]);
    expect(edu('ME in Computer Science, Pune University 2015')[0].family).toBe('M.Tech/M.E.');
    expect(edu('BE Computer Engineering, Nashik 2016')[0].family).toBe('B.Tech/B.E.');
  });
  it('is not proven by an everyday word', () => {
    expect(resumeDegrees([{ line: 'Kept the masters for parts and prices up to date.', education: false }, { line: 'Trained 40 B.Tech students in Python', education: false }])).toEqual([]);
  });
});

describe('dates are found wherever the resume gives them', () => {
  const at = (job: string, today = '2018-12-25') => {
    const r = runAtsEngine(`Asha Rao\nasha@example.com\n\nEDUCATION\nB.E Computer Science, 2016\n\nEXPERIENCE\n${job}`, 'Java Developer\nRequirements:\n- 1+ years of experience in Java\n- Strong Java and Spring', { today: new Date(`${today}T00:00:00Z`) });
    if (!r.success) throw new Error(r.message);
    return r.result.v6!.eligibility.find((e) => e.kind === 'years');
  };
  it.each(['Java Developer - Acme Pvt. Ltd\n1. Project name: Stock System December 2016 - Till Date\nBuilt the billing screens in Java and Spring for two client shops and fixed their reports', 'Java Developer - Acme Pvt. Ltd\nPune. Augest 2016 to till date\nBuilt the billing screens in Java and Spring for two client shops and fixed their reports'])('%s', (job) => {
    expect(at(job)?.status).toBe('pass');
  });
});

describe('certificates are never claimed from the company profile', () => {
  it('does not say the post asks for a maker it only mentions', () => {
    expect(pickSuggestionsForTest(BOARD('Any Graduate', 'MCA')).filter((c) => c.namedInPost)).toEqual([]);
  });
});

describe('what the AI points at', () => {
  const resume = 'Java Developer\nAcme Pvt Ltd\nSome notes 03/2019 to 06/2021\nBCA from Pune University';
  it('is dropped when its words are not in the text', () => {
    const v = verifyFacts({ jobs: [{ title: 'Lead', company: 'Google', kind: 'job', quote: 'Lead at Google', dateQuote: null }], degrees: [{ name: 'PhD', quote: 'PhD from MIT' }], notAsked: ['We use Kafka'] }, resume, 'Java post');
    expect(v).toEqual({ facts: { jobs: [], degrees: [], notAsked: [] }, dropped: 3 });
  });
  it('fills a missing date, and our own code works out its length', () => {
    const facts = verifyFacts({ jobs: [{ title: 'Java Developer', company: 'Acme Pvt Ltd', kind: 'job', quote: 'Acme Pvt Ltd', dateQuote: '03/2019 to 06/2021' }], degrees: [], notAsked: [] }, resume, '')!.facts;
    const [job] = jobsWithAi([{ type: 'job', title: 'Java Developer', span: null, text: 'Java Developer\nAcme Pvt Ltd' }], facts, new Date('2026-01-01'));
    expect(job.span?.months).toBe(28);
  });
  it('reads the degree from the resume, not from the name the model gives it', () => {
    const facts = verifyFacts({ jobs: [], degrees: [{ name: 'Master of Computer Applications', quote: 'BCA from Pune University' }], notAsked: [] }, resume, '')!.facts;
    expect(degreesWithAi([], facts).map((d) => [d.family, d.sure])).toEqual([['BCA', 'likely']]);
  });
});
