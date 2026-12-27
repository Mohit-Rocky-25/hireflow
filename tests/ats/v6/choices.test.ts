import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import type { RoasterReportV6 } from '../../../src/features/ats/v6/types';

// Owner request, 27 Dec 2026: how a line of a post offers a choice, for any post. All text here is made up.
const CV = (more = 'Skills\nGit') => `Asha Verma\nasha@example.com | 9000000000\n\nExperience\nSoftware Engineer, Sample Labs, Jan 2022 - Present\n- Built a billing page in Python and Django for 200 users.\n- Wrote SQL reports for the finance team every week.\n\n${more}\n\nEducation\nB.Tech CSE, Sample Institute, 2021\n`;
const v6 = (lines: string[], cv = CV()): RoasterReportV6 => {
  const out = runAtsEngine(cv, `Software Engineer\n\nRequirements\n- Rust\n${lines.map((l) => `- ${l}`).join('\n')}\n`, { today: new Date('2026-12-27') });
  if (!out.success) throw new Error(out.message);
  return out.result.v6!;
};
/** The asks of the lines, each as "A" or "A | B". */
const asks = (...lines: string[]) => v6(lines).requirements.filter((r) => r.label !== 'Rust').map((r) => (r.options ?? [r.label]).join(' | '));

describe('a line that offers a choice is one ask', () => {
  it.each([
    ['Experience with SQL Server 2008/2012 or Oracle', ['Microsoft SQL Server | Oracle Database']],
    ['Selenium Web-driver or Appium', ['Selenium | Appium']],
    ['A speech, audio or computer vision project', ['Speech | Computer Vision']],
    ['Git or GitHub', ['Git | GitHub']],
    ['SC-200, Security+, CEH or equivalent', ['SC-200 | Security+ | CEH']],
    ['Experience with C++ and/or Java', ['C++ | Java']],
    ['One or more of Java, C++ and Python', ['Java | C++ | Python']],
    ['Any of the following: Java, Go, Python', ['Java | Go | Python']],
    ['Ruby on Rails (or Django)', ['Ruby on Rails | Django']],
    ['Kubernetes (EKS/AKS) or Docker Swarm', ['Kubernetes | Docker Swarm']],
    ['Oracle, MySQL, MongoDB or any other database', ['Oracle Database | MySQL | MongoDB']],
  ])('%s', (line, expected) => expect(asks(line)).toEqual(expected));

  it('examples of one kind are one ask, and the kind before them is not a second one', () => {
    expect(asks('CI/CD tools like Jenkins, TeamCity or GoCD')).toHaveLength(1);
    expect(asks('Frontend frameworks such as React, Angular and Vue')).toEqual(['React | Angular | Vue.js']);
    expect(asks('MVC frameworks such as AngularJS or Backbone')).toHaveLength(1);
    expect(asks('Networking basics: DNS, load balancers and VPN')).not.toContain('Networking basics');
  });
});

describe('a line that only lists skills keeps an ask for each', () => {
  it.each([
    ['HTML, CSS, JavaScript, React or Angular', ['HTML5', 'CSS3', 'JavaScript', 'React | Angular']],
    ['Python, PyTorch or TensorFlow, computer vision, Git', ['Python', 'PyTorch | TensorFlow', 'Computer Vision', 'Git']],
    ['Languages such as HTML, CSS and JavaScript', ['HTML5', 'CSS3', 'JavaScript']],
    ['Docker, Kubernetes and Terraform', ['Docker', 'Kubernetes', 'Terraform']],
    ['HTML/CSS', ['HTML5', 'CSS3']],
    ['Microsoft SQL Server 2008 or 2012 - Stored Procedures', ['Microsoft SQL Server', 'Stored Procedures']],
    ['Java frameworks like Spring or Hibernate', ['Java', 'Spring | Hibernate']],
  ])('%s', (line, expected) => expect(asks(line)).toEqual(expected));

  it('a choice does not hide what another line asks for alone', () => {
    expect(asks('Must know Java', 'Java or Python for scripts')).toEqual(expect.arrayContaining(['Java', 'Java | Python']));
  });
  it('every service in the list has its row', () => {
    expect(asks('Hands-on AWS: EC2, VPC, IAM, S3 and CloudWatch')).toEqual(expect.arrayContaining(['EC2', 'VPC', 'IAM', 'S3', 'CloudWatch']));
    expect(asks('NoSQL stores (Redis, DynamoDB)').join()).toMatch(/Redis.*DynamoDB/);
  });
  it('one name is one ask', () => {
    expect(asks('Familiarity with Azure ML')).toEqual(['Azure ML']);
    expect(asks('Mule ESB or other ESB')).toEqual(['Mule ESB']);
  });
});

describe('"or similar" accepts another tool of the same kind', () => {
  const shown = (line: string, skills: string) => v6([line], CV(`Skills\n${skills}, Linux`)).requirements.find((r) => r.jdQuote.includes(line))!;
  it('Chart.js answers "Highcharts or similar", and the row says so', () => {
    expect(shown('Highcharts or similar', 'Chart.js')).toMatchObject({ level: 'listed', label: 'Chart.js' });
    expect(shown('A chart library, for example AG Grid, Recharts or Highcharts', 'Chart.js').level).toBe('listed');
  });
  it('a post that asks for one tool by name does not', () => {
    expect(shown('Highcharts', 'Chart.js').level).toBe('missing');
  });
  it('a bracket can say that any tool of the kind will do, but a version is no other tool', () => {
    expect(asks('JUnit (any Java unit testing framework)')).toEqual(['JUnit']);
    expect(shown('Java (any version)', 'Go')).toMatchObject({ level: 'missing', label: 'Java' });
  });
  it('databases of two kinds are one ask when any database will do', () => {
    expect(asks('SQLite, MySQL or similar database management system')).toEqual(['SQLite | MySQL']);
    expect(asks('Work with MySQL/SQL Server/ MongoDB')).toHaveLength(1);
    expect(asks('MySQL, MongoDB')).toEqual(['MySQL', 'MongoDB']);
  });
  it('examples of languages accept only those languages', () => {
    expect(shown('Scripting languages such as Bash or Perl', 'Java').level).toBe('missing');
  });
});
