// Real job ads carry buttons, recruiters' notes and stray code. None of it is a requirement. Every text here is invented.
import { describe, expect, it } from 'vitest';
import { isNoToolName, isPostClutter } from '../../../src/config/postClutter';
import { usedTogether } from '../../../src/config/slashTogether';
import { runAtsEngine } from '../../../src/features/ats/engine';

const RESUME = 'Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2022 - Dec 2025\n- Built the refund service in Java and Spring Boot for the payments team\n- Wrote MySQL queries for the daily settlement report\n\nSkills\nJava, Spring Boot, MySQL, Git\n';
const report = (post: string) => runAtsEngine(RESUME, post, { today: new Date('2026-12-27T00:00:00Z') }).result!.v6;
const asks = (v: ReturnType<typeof report>) => v.requirements.map((r) => (r.options ?? [r.label]).join(' or '));

describe('years and skills in one sentence', () => {
  it('every named skill stays, also the ones the resume does not show', () => {
    const v = report('Java Developer\n\nRequirements\n- 3+ years of experience in Java, Spring Boot, MySQL, Kafka and Redis\n- Git\n');
    expect(asks(v)).toEqual(expect.arrayContaining(['Java', 'Spring Boot', 'MySQL', 'Kafka', 'Redis', 'Git']));
    expect(v.requirements.find((r) => r.label === 'Kafka')?.level).toBe('missing');
  });
  it('a field of work outside software is still answered by its years', () => {
    const v = runAtsEngine('Ravi Nair\nravi@example.com\n\nExperience\nSite Engineer, Nila Constructions, Kochi | Jan 2020 - Dec 2025\n- Supervised site work for a four floor school building\n- Checked bar spacing before each pour\n', 'Site Engineer\n\nRequirements\n- 2+ years of experience in site supervision\n- AutoCAD\n- Bar bending schedule\n', { today: new Date('2026-12-27T00:00:00Z') }).result!.v6;
    expect(v.requirements.filter((r) => /site supervision/i.test(r.label) && r.level === 'missing')).toEqual([]);
  });
});

describe('a slash between names', () => {
  it.each([['html', 'css'], ['css', 'javascript'], ['java', 'hibernate'], ['name:spring', 'hibernate'], ['php', 'mysql'], ['docker', 'kubernetes']])('%s and %s are used together', (a, b) => expect(usedTogether(a, b)).toBe(true));
  it.each([['react', 'angular'], ['aws', 'azure'], ['java', 'python'], ['mysql', 'postgresql'], ['django', 'flask']])('%s or %s is a choice', (a, b) => expect(usedTogether(a, b)).toBe(false));
  it('in a post', () => {
    const v = report('Web Developer\n\nRequirements\n- HTML/CSS/JavaScript\n- React/Angular/Vue\n- Java/Spring/Hibernate\n');
    expect(asks(v)).toEqual(expect.arrayContaining(['HTML5', 'CSS3', 'JavaScript', 'React or Angular or Vue.js', 'Hibernate']));
  });
  it('"any of" keeps the choice', () => expect(asks(report('Web Developer\n\nRequirements\n- Any one of PHP/MySQL\n- Git\n- Java\n'))).toContain('PHP or MySQL'));
});

describe('what the page added', () => {
  it.each(['Recruiter', "I'm interested", 'Keyskills', 'Interview in NOIDA', 'Technical Second Round', '5 Day week', 'Primary Skills:', 'STRONG> P>', 'B.Tech / M.Tech', 'MBA/PGDM', 'Hyderabad, IBM', 'Experience: 5 - 8 years', '28 Nov'])('not a requirement: %s', (l) => expect(isPostClutter(l)).toBe(true));
  it.each(['Databases', 'Payroll processing', 'Socket programming', 'Experience in iOS development', 'Google Analytics', 'Interviewing users', 'Shift planning software'])('may be one: %s', (l) => expect(isPostClutter(l)).toBe(false));
  it.each(['B.Tech', 'M.Tech', 'bit.ly', 'NOIDA', 'UL'])('no tool: %s', (t) => expect(isNoToolName(t)).toBe(true));
  it.each(['SOQL', 'Node.js', 'ETRM', 'BAPI'])('maybe a tool: %s', (t) => expect(isNoToolName(t)).toBe(false));
  it('an ad with leftovers is scored on its skills', () => {
    const v = report("Java Developer\n\nSkills Required:\n- Java\n- MySQL\n- Git\nI'm interested\nRecruiter\nInterview in NOIDA\nTechnical Second Round\nB.Tech / M.Tech\n");
    expect(v.fit.withheld).toBeFalsy();
  });
});
