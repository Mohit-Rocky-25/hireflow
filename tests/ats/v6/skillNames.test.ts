// Owner decision, 26 Dec 2026: a skill counts when it is named, in any common way of writing it.
// Before this, "Operating System", "React-Native", "LLM" and "CI-CD" in a resume were reported as missing.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { scanSkillMentions } from '@/features/ats/engine/jdSpecification';
import { nameRegex } from '@/features/ats/engine/skillName';

const inResume = (line: string) => scanSkillMentions(line, undefined, { keepBrandTails: true }).filter((m) => !m.uncertain).map((m) => m.skill.id);

const NAMES: Array<[id: string, names: string[]]> = [
  ['java', ['Java', 'Core Java', 'Java 8', 'Java17', 'J2SE', 'Java SE']],
  ['cpp', ['C++', 'CPP', 'C plus plus']],
  ['python', ['Python', 'Python3', 'Python 3']],
  ['javascript', ['JavaScript', 'Java Script', 'ES6', 'JS']],
  ['react', ['React', 'ReactJS', 'React.js', 'React JS']],
  ['react_native', ['React Native', 'React-Native', 'ReactNative']],
  ['node_js', ['Node.js', 'NodeJS', 'Node JS']],
  ['spring_boot', ['Spring Boot', 'SpringBoot', 'Spring-Boot']],
  ['mongodb', ['MongoDB', 'Mongo DB', 'Mongoose']],
  ['mysql', ['MySQL', 'My SQL']],
  ['postgresql', ['PostgreSQL', 'Postgres', 'Postgre SQL']],
  ['sql_server', ['SQL Server', 'MS SQL', 'MSSQL']],
  ['microservices', ['Microservices', 'Micro services', 'Micro-service', 'Microservice architecture']],
  ['rest_apis', ['REST API', 'REST APIs', 'RESTful services', 'REST-API']],
  ['kubernetes', ['Kubernetes', 'K8s', 'K8']],
  ['ci_cd', ['CI/CD', 'CI-CD', 'CI CD', 'CICD', 'CI / CD']],
  ['github_actions', ['GitHub Actions', 'Github Action']],
  ['dsa', ['DSA', 'Data Structures', 'Data Structure', 'Data Structures & Algorithms', 'DS & Algo']],
  ['oop', ['OOP', 'OOPS', 'OOPs concepts', 'Object Oriented Programming', 'Object-Oriented Design', 'Object Oriented Concepts']],
  ['operating_systems', ['Operating Systems', 'Operating System', 'OS concepts']],
  ['dbms_fundamentals', ['DBMS', 'Database Management System', 'Database-Management Systems']],
  ['tcp_ip', ['Computer Networks', 'Computer Network', 'TCP/IP', 'TCP-IP']],
  ['machine_learning', ['Machine Learning', 'Machine-Learning', 'ML']],
  ['llms', ['LLM', 'LLMs', 'Large Language Model', 'Generative AI', 'Gen AI']],
  ['junit', ['JUnit', 'JUnit5', 'JUnit 5']],
  ['unit_testing', ['Unit Testing', 'Unit Test', 'Unit-Testing']],
];

describe('every common way of writing a skill is the same skill', () => {
  for (const [id, names] of NAMES) {
    it.each(names)(`%s is ${id}`, (name) => {
      expect(inResume(`Skills: Figma, ${name}, Postman`)).toContain(id);
    });
  }

  it('reads short subject names next to other subjects', () => {
    expect(inResume('Core subjects: OS, DBMS, CN, OOPS')).toEqual(expect.arrayContaining(['operating_systems', 'dbms_fundamentals', 'tcp_ip', 'oop']));
    expect(inResume('ML, DL, NLP, Python')).toContain('deep_learning');
  });
});

describe('ordinary words are not a skill', () => {
  it.each([
    ['Worked on Mac OS and Windows', 'operating_systems'],
    ['I have a DL and drive to site', 'deep_learning'],
    ['React Native app for the canteen', 'react'],
    ['Data structured in a table for the office', 'dsa'],
    ['Machine learned parts for the lathe', 'machine_learning'],
    ['JavaScript only', 'java'],
    ['Node.js service', 'java'],
  ])('%s is not %s', (line, id) => expect(inResume(line)).not.toContain(id));

  it('loosens the writing, never the word', () => {
    expect(nameRegex('Rails', 'i').test('one rail')).toBe(false);
    expect(nameRegex('CI/CD', 'i').test('circa cd')).toBe(false);
    expect(nameRegex('Node', 'i').test('Node.js')).toBe(false);
  });
});

describe('the report', () => {
  const resume = (skills: string) => `Asha Verma\nasha@example.com | +91 9000000000 | Hyderabad\nEDUCATION\nB.Tech, Computer Science, Sample Institute, 2022 - 2026, CGPA 8.4\nSKILLS\n${skills}\nPROJECTS\nLibrary app\n- Built a library app for the college with pages for search, issue and return, used by 200 students in one term.\n- Wrote the user guide and showed it to the librarian every week for feedback on the screens.`;
  const post = 'Software Engineer Trainee\nRequirements:\n- Knowledge of Operating Systems, DBMS and OOP\n- Knowledge of CI/CD\n- React Native';

  it('does not call a skill missing because of a hyphen or an "s"', () => {
    const r = runAtsEngine(resume('Operating System, Database Management System, Object Oriented Concepts, CI-CD, React-Native'), post, { today: new Date('2026-12-26T00:00:00Z') });
    if (!r.success) throw new Error('engine failed');
    const rows = r.result.v6!.requirements;
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows.filter((x) => x.level === 'missing').map((x) => x.label)).toEqual([]);
  });

  it('reads the hyphen in a post too: "Object-Oriented Design" is an ask', () => {
    const r = runAtsEngine(resume('Java, Git'), 'Backend Engineer\nRequirements:\n- Solid understanding of Object-Oriented Design', { today: new Date('2026-12-26T00:00:00Z') });
    if (!r.success) throw new Error('engine failed');
    expect(r.result.v6!.requirements.some((x) => x.skillIds.includes('oop'))).toBe(true);
  });
});
