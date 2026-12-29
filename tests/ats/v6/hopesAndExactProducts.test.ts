import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';

const levelOf = (summary: string, skills: string, ask: string, label: string) => {
  const resume = `Asha Rao\nBengaluru\n\nSUMMARY\nSoftware engineer. ${summary}\n\nSKILLS\nSQL, Git${skills}\n\nEXPERIENCE\nSoftware Engineer, Example Labs, Jan 2022 - Present\n- Wrote SQL for the sales team\n\nEDUCATION\nB.Tech Computer Science, 2021`;
  const r = runAtsEngine(resume, `Software Engineer\nRequirements:\n- Strong SQL\n- Git\n- ${ask}`);
  if (!r.success) throw new Error(r.message);
  return r.result.v6!.requirements.find((x) => x.label === label)?.level;
};
const node = (summary: string) => levelOf(summary, '', 'Experience with Node.js', 'Node.js');

describe('a skill the person only hopes to use', () => {
  it.each(['Would be a plus an opportunity to work with Node.js.', 'I would like to work with Node.js.', 'Would love to use Node.js.', 'Looking for a Node.js developer position.'])('%s', (s) => {
    expect(node(s)).toBe('learning');
  });
  it.each(['Had an opportunity to work with Node.js.', 'Eager to use my Node.js skills in a product team.', 'Node.js developer looking for a new role.', 'Worked with Node.js and would like to work with Go.'])('still counts: %s', (s) => {
    expect(['listed', 'project', 'work']).toContain(node(s));
  });
});

describe('a product asked for by name', () => {
  it.each([
    ['Power BI', 'Business Intelligence'],
    ['Power BI', 'Tableau'],
    ['Azure Key Vault', 'AWS Secrets Manager'],
    ['Zipkin', 'Jaeger'],
  ])('%s is not shown by %s', (ask, has) => {
    expect(levelOf('', `, ${has}`, `Experience with ${ask}`, ask)).toBe('missing');
    expect(levelOf('', `, ${ask}`, `Experience with ${ask}`, ask)).toBe('listed');
  });
  it('reads "Dockers" as Docker', () => {
    expect(levelOf('', ', Docker', 'Experience with containers, e.g. Dockers and Kubernetes', 'Docker')).toBe('listed');
  });
});

describe('ordinary sentences keep their skills', () => {
  const shown = (line: string, skill: string) => {
    const resume = `Asha Rao\nBengaluru\n\nSKILLS\nGit\n\nEXPERIENCE\nSoftware Engineer, Example Labs, Jan 2022 - Present\n- Used Git for every release\n- ${line}\n\nEDUCATION\nB.Tech Computer Science, 2021`;
    const r = runAtsEngine(resume, `Software Engineer\nRequirements:\n- Strong Git\n- Experience with ${skill}`);
    if (!r.success) throw new Error(r.message);
    return r.result.v6!.requirements.find((x) => x.label === skill)?.level;
  };
  it.each([
    ['Docker', 'Decommissioned old servers and moved the apps to Docker'],
    ['PostgreSQL', 'Assessed slow queries in PostgreSQL and added indexes'],
    ['Java', 'Have experience in writing technical documentation and services in Java'],
    ['Kafka', 'Migrated away from cron jobs to Kafka consumers'],
    ['Python', 'Taught Python in weekend workshops to 40 juniors'],
    ['Selenium', 'Evaluated releases with Selenium test suites'],
    ['Java', 'Automated test cases (Appium + Android/iOS+JAVA)'],
    ['Technical Support', 'Provided helpdesk support to end users'],
  ])('%s: %s', (skill, line) => expect(shown(line, skill)).toBe('work'));
  it.each([
    ['Jenkins', 'Migrated away from Jenkins to GitHub Actions'],
    ['Kafka', 'Never used Kafka in production'],
    ['Java', 'Completed a Java course'],
    ['Redis', 'Evaluated Redis but decided against it'],
  ])('not shown, %s: %s', (skill, line) => expect(['work', 'project']).not.toContain(shown(line, skill)));
});
