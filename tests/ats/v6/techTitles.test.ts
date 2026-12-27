// Tech jobs whose posts are thin, or whose layout hid the job. Every text here is invented.
import { describe, expect, it } from 'vitest';
import { hasTechTitle, isCsPost } from '../../../src/features/ats/v6/csPost';
import { runAtsEngine } from '../../../src/features/ats/engine';

const RESUME = 'Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2022 - Dec 2025\n- Built the refund service in Java and Spring Boot for the payments team\n- Wrote MySQL queries for the daily settlement report\n\nSkills\nJava, Spring Boot, MySQL, Git\n';
const report = (post: string) => runAtsEngine(RESUME, post, { today: new Date('2026-12-27T00:00:00Z') }).result!.v6;
const asks = (v: ReturnType<typeof report>) => v.requirements.map((r) => (r.options ?? [r.label]).join(' or '));

describe('which titles are tech jobs', () => {
  it.each(['Network Architect', 'LoadRunner Tester', 'Performance Testing Lead', 'Data Warehousing Specialist', 'Windows Admin', 'Data Science Intern'])('%s', (t) => expect(hasTechTitle(t)).toBe(true));
  it.each(['Payroll Executive', 'Graphic Designer', 'Site Engineer', 'Embedded Software Engineer', 'HR Recruiter', 'Staff Nurse'])('not %s', (t) => expect(hasTechTitle(t)).toBe(false));
  it('one tool is enough next to a tech title, and not next to another one', () => {
    expect(isCsPost(['java'], 'Java Developer')).toBe(true);
    expect(isCsPost(['java'], 'Payroll Executive')).toBe(false);
    expect(isCsPost([], 'Graphic Designer')).toBe(false);
  });
});

describe('a post that names too little', () => {
  it('one skill is not a match score, whichever way it goes', () => {
    for (const only of ['Java', 'Kafka']) {
      const v = report(`Software Engineer\n\nRequirements\n- ${only}\n`);
      expect(v.fit.withheld).toBe(true);
      expect(v.fit.withheldReason).toContain('names only one tool or skill');
    }
  });
  it('a full post is still scored', () => {
    expect(report('Java Developer\n\nRequirements\n- Java\n- Spring Boot\n- Kafka\n').fit.withheld).toBeFalsy();
  });
});

describe('the job is read wherever the page put it', () => {
  it('after an empty "Compensation" field', () => {
    const v = report('Java Developer\n\nCompensation\nAs per company norms\nJob Description\nStrong experience in Java, Spring Boot, Kafka and MySQL\n');
    expect(asks(v)).toEqual(expect.arrayContaining(['Java', 'Spring Boot', 'Kafka', 'MySQL']));
  });
  it('a real pay section adds nothing', () => {
    const v = report('Java Developer\n\nRequirements\n- Java\n- Spring Boot\n- MySQL\n\nCompensation\nBonus paid in March. Laptop with Docker allowance.\n');
    expect(asks(v)).not.toContain('Docker');
  });
  it('duties run into one line are not taken for company text', () => {
    const v = report('Database Administrator\n\nResponsibilities Manage the MySQL and PostgreSQL databases of our payment systems, take the daily backups, tune slow queries, plan each upgrade with the application teams, watch the servers on Linux and keep the runbooks up to date for every service we run\n');
    expect(asks(v)).toEqual(expect.arrayContaining(['MySQL', 'PostgreSQL', 'Linux']));
  });
});

describe('two products written as one name', () => {
  it('"Salesforce Apex" asks for Salesforce and for Apex', () => {
    const v = report('Salesforce Developer\n\nRequirements\n- Salesforce Apex\n- Lightning Web Components\n- SOQL\n');
    expect(asks(v)).toEqual(expect.arrayContaining(['Salesforce', 'Apex', 'Lightning Web Components', 'SOQL']));
  });
});
