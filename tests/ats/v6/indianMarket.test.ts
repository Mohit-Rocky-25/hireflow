// Indian resumes and Indian job posts, read the way they are written (owner request, 26 Dec 2026).
// Every rule here came from a mistake on real public resumes and Naukri posts; all text below is invented.
import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { isFormLine, withoutJobBoardForm } from '../../../src/features/ats/engine/jobBoardForm';
import type { RoasterReportV6 } from '../../../src/features/ats/v6/types';

const today = new Date('2026-12-26T00:00:00Z');
const v6 = (resume: string, post: string): RoasterReportV6 => {
  const out = runAtsEngine(resume, post, { today }) as any;
  expect(out.success).toBe(true);
  return out.result.v6;
};
const resumeWith = (job: string, skills = 'Communication', more = '') =>
  `Asha Rao\nasha.rao@example.com | 9000000000 | Hyderabad\n\nWORK EXPERIENCE\n${job}\n${more}\nSKILLS\n${skills}\n\nEDUCATION\nB.Tech, Sample Institute of Technology, 2014 - 2018`;
const JOB = 'Systems Engineer\nSample Infotech Ltd - Pune, Maharashtra\nJune 2018 to Present\n- Built a billing portal used by 40 clerks and fixed its monthly report.';
const postFor = (...skills: string[]) => `Software Engineer\nRequirements:\n${skills.map((s) => `- ${s}`).join('\n')}`;
const levelOf = (v: RoasterReportV6, label: RegExp) => v.requirements.find((r) => label.test(r.label))?.level;
const labels = (v: RoasterReportV6) => v.requirements.map((r) => r.label);

describe('the form around an Indian job post', () => {
  it.each([
    'INR 3,75,000', '- 6,50,000 P.A.', '7,50,000 P.A. INR Best In Industry', 'Any Specialization, Graduation Not Required PG:Any Postgraduate', 'Current CTC:', '5. ECTC:',
    'Total Experience:', 'Relevant', 'Notice period:', 'Contact Number 1:', 'Industry: IT-Software / Software Services', 'Role Category: Programming & Design', 'Reason for job change:',
    '3, Palace Road, Sample Nagar, Bangalore 560 052', 'Send your resume to hr@example.com',
  ])('drops "%s"', (line) => expect(isFormLine(line)).toBe(true));
  it.each([
    'Notice period: 30 days', 'Relevant experience in Java: 4 years', 'Good knowledge of SQL', 'Experience: 3 to 5 years', 'B.Tech in Computer Science', 'Total quality tools such as Jira', 'Mail your Java resume to hr@example.com',
  ])('keeps "%s"', (line) => expect(isFormLine(line)).toBe(false));

  const BODY = 'Java Developer\nWe need a developer with good hands on Java, Spring and Hibernate. Salary:INR 3,00,000\n- 6,00,000 P.A Industry: IT-Software / Software Services Functional Area: IT Software\n- Application Programming , Maintenance Role Category:Admin/Maintenance/Security/Datawarehousing Role:Software Developer Keyskills java spring hibernate mysql Desired Candidate Profile Education- UG: Any Graduate\n- Any Specialization, Graduation Not Required PG:Any Postgraduate\n- Any Specialization, Doctorate Not Required Please refer to the Job description above Company Profile: Sample Consultants is a leader in recruitment and payroll.';
  it('keeps the recruiter\'s key skills when the board prints them in the same line', () => {
    const t = withoutJobBoardForm(BODY);
    expect(t).toContain('Keyskills java spring hibernate mysql');
    expect(t).not.toMatch(/Datawarehousing|Any Specialization|P\.A|Functional Area/);
  });
  it('scores a post whose every skill it can read, and takes no skill from the board\'s own codes', () => {
    const v = v6(resumeWith(JOB, 'Java, Spring'), BODY);
    expect(v.fit.withheld).toBe(false);
    expect(labels(v)).toEqual(expect.arrayContaining(['Java', 'Hibernate', 'MySQL']));
    expect(labels(v).join(' ')).not.toMatch(/Warehous|Recruit|Payroll/);
  });
});

describe('a job title asks for what it names', () => {
  it('Java Developer asks for Java when the post names it nowhere else', () => {
    const v = v6(resumeWith(JOB, 'Java'), 'Java Developer\nRequirements:\n- Spring Boot\n- MySQL');
    expect(levelOf(v, /^Java$/)).toBe('listed');
  });
  it('a title lists what the job uses and offers no choice', () => {
    expect(labels(v6(resumeWith(JOB), 'Developer - Node.js / Python / Angular\nRequirements:\n- Docker\n- MySQL\n- Git'))).toEqual(expect.arrayContaining(['Node.js', 'Python', 'Angular']));
  });
  it('the company and the field of work in a title are not skills', () => {
    const post = (title: string) => `${title}\nWork at Okta India with a small team.\nRequirements:\n- Python\n- Docker\n- Kafka`;
    expect(labels(v6(resumeWith(JOB), post('Solutions Engineer, Okta')))).not.toContain('Okta');
    expect(labels(v6(resumeWith(JOB), post('Software Engineer - Monitoring and Anomaly Detection'))).join(' ')).not.toMatch(/Anomaly|Monitoring/);
  });
  it('the kind of work and the grade are not skills', () => {
    const v = v6(resumeWith(JOB), 'IT Support Engineer - SE/SSE/TL\nRequirements:\n- Windows Server\n- Active Directory\n- DHCP');
    expect(labels(v).join(' ')).not.toMatch(/IT Support|Sse/i);
  });
});

describe('where an Indian resume names a skill', () => {
  it('a tools line of a job is work, also when it wraps or stands under its own heading', () => {
    const post = postFor('Jira', 'Octopus Deploy', 'Power BI', 'jQuery');
    expect(levelOf(v6(resumeWith(`${JOB}\nEnvironment: Jenkins, Maven, Nexus, Shell Scripts,\nJira, Octopus Deploy, Visual Studio,`), post), /Jira/)).toBe('work');
    expect(levelOf(v6(resumeWith(`${JOB}\nTools/Technologies used\n- Power BI, Excel, Jira, Tableau`), post), /Power BI/i)).toBe('work');
    expect(levelOf(v6(resumeWith(`${JOB}\nLanguages: Python, Java, jQuery`), post), /jQuery/)).toBe('work');
  });
  it('the employer is not a skill: a job at Oracle is not work with SQL', () => {
    const v = v6(resumeWith('Team Member\nOracle - Hyderabad, Telangana\nJune 2018 to Present\n- Planned the leave calendar for 40 people and ran the weekly review.', 'SQL, Excel'), postFor('SQL', 'Python', 'Oracle Database'));
    expect(levelOf(v, /^SQL$/)).toBe('listed');
    expect(levelOf(v, /Oracle/)).toBe('missing');
    expect(levelOf(v6(resumeWith(`${JOB}\n- Served clients such as Cisco, Microsoft and Oracle.`), postFor('Oracle Database', 'Python', 'Git')), /Oracle/)).toBe('missing');
  });
  it('"customers likely to leave" is not a list of customers', () => {
    expect(levelOf(v6(resumeWith(`${JOB}\n- Built a model in Python that flagged customers likely to leave the plan.`), postFor('Python', 'Git', 'Docker')), /Python/)).toBe('work');
  });
  it('arrows and diamonds are bullets', () => {
    expect(levelOf(v6(resumeWith(`${JOB}\n➢ Experience in Oracle Database, SQL queries, SQL Loader, Toad`), postFor('SQL', 'Python', 'Git')), /^SQL$/)).toBe('work');
  });
  it('a workshop is learning, not use and not a denial', () => {
    expect(levelOf(v6(resumeWith(`${JOB}\n➢ Attended a one-day workshop on Java and hardware.`), postFor('Java', 'Git', 'Docker')), /^Java$/)).toBe('learning');
  });
  it('good knowledge of a tool, with nothing said about where, is listed', () => {
    const summary = (line: string) => `Asha Rao\nasha.rao@example.com | 9000000000\n\nSUMMARY\n${line}\n\nEDUCATION\nB.Tech, Sample Institute, 2014 - 2018\n\nWORK EXPERIENCE\n${JOB}`;
    expect(levelOf(v6(summary('Good knowledge of Core Java and Selenium.'), postFor('Java', 'Git', 'Docker')), /^Java$/)).toBe('listed');
  });
});

describe('words that only look like the skill', () => {
  const missing = (line: string, skill: string, label: RegExp) => expect(levelOf(v6(resumeWith(`${JOB}\n- ${line}`), postFor(skill, 'Git', 'Docker', 'Kafka')), label)).toBe('missing');
  it('algorithms of a field are not data structures', () => missing('Wrote a paper on heuristic algorithms for power grids.', 'Data Structures and Algorithms', /DSA|Data Struct/i));
  it('IAM alone is not AWS', () => missing('Automated the joiner workflow within the IAM environment of the bank.', 'AWS', /AWS/));
  it('a web address is not HTTP', () => missing('Published the results at http://example.org/paper/12 for the team.', 'HTTP', /HTTP/));
  it('Maven and Tomcat are not Java', () => missing('Set up Maven and Tomcat for the nightly release of the portal.', 'Java', /^Java$/));
  it('Java scripting is JavaScript', () => {
    const v = v6(resumeWith(`${JOB}\n- Checked the form fields using Java Scripting before saving them.`), postFor('Java', 'JavaScript', 'Docker'));
    expect(levelOf(v, /^Java$/)).toBe('missing');
    expect(levelOf(v, /JavaScript/)).toBe('work');
  });
  it('in a post, a CV is a resume and SoC is a chip', () => {
    const v = v6(resumeWith(JOB), 'Backend Developer\nRequirements:\n- Python\n- Docker\n- Kafka\nInterested candidates share your updated CV.\nExperience with SoC boards is a plus.');
    expect(labels(v).join(' ')).not.toMatch(/Computer Vision|SIEM/);
  });
});

describe('lists as recruiters type them', () => {
  it('a forgotten comma does not turn a list into one either/or', () => {
    expect(labels(v6(resumeWith(JOB), 'Developer\nTechnical Skills:\n- HTML5, JavaScript, jQuery JSP/Servlets, EJB'))).toEqual(expect.arrayContaining(['HTML5', 'JavaScript', 'jQuery', 'EJB']));
  });
  it('"SVN or any other version control tool" is met by Git', () => {
    const v = v6(resumeWith(JOB, 'Git, Linux'), postFor('SVN or any other version control tool', 'Docker', 'Java'));
    expect(v.requirements.find((r) => /SVN/.test(r.jdQuote))?.level).toBe('listed');
  });
  it('Linux answers UNIX/Linux, and Selenium answers test automation', () => {
    const v = v6(resumeWith(JOB, 'Linux, Selenium'), postFor('UNIX/Linux', 'Automation Testing', 'Java'));
    expect(levelOf(v, /UNIX\/Linux/)).toBe('listed');
    expect(levelOf(v, /Automation Testing/)).toBe('listed');
  });
});
