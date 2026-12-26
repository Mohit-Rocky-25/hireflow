import { describe, expect, it } from 'vitest';
import { buildRewritePrompt, checkVersion, readRewriteRequest, rootOf, verifyRewrites, type RewriteTarget } from '../rewriteContract';

const at = (line: string, heading = ''): RewriteTarget => ({ id: 'L1', heading, line });
const passes = (text: string, t: RewriteTarget) => checkVersion(text, t) !== null;

describe('fact check: what the person never wrote is dropped', () => {
  const page = at('Worked on login page of the website', 'Food Delivery App | React, Node.js, MySQL');
  it.each([
    ['a tool', 'Built the login page of the website with Redis'],
    ['a number', 'Built the login page of the website for 500 users'],
    ['a percentage', 'Built the login page of the website, raising sign-ups by 20%'],
    ['a benefit', 'Built the login page of the website to improve user experience'],
    ['an adjective', 'Built a secure login page of the website'],
    ['a wider claim', 'Built every login page of the website'],
    ['a bigger role', 'Led the login page of the website'],
    ['a skill the job asks for', 'Built the login page of the website using Kubernetes'],
    ['a result', 'Built the login page of the website, reducing drop-offs'],
    ['a team', 'Built the login page of the website with a team of developers'],
    ['a quality word', 'Successfully built the login page of the website'],
    ['a client', 'Built the login page of the website for a bank client'],
    ['a deployment', 'Built and deployed the login page of the website'],
    ['a blank', 'Built the login page of the website using [tool]'],
  ])('%s', (_name, text) => expect(checkVersion(text, page)).toBeNull());

  it('keeps every number and tool the line has', () => {
    const t = at('Tested 12 REST APIs using Postman');
    expect(passes('Used Postman to test 12 REST APIs', t)).toBe(true);
    expect(passes('Tested REST APIs using Postman', t)).toBe(false);
    expect(passes('Tested 12 REST APIs for the project', t)).toBe(false);
  });

  it('does not turn help, learning or "not" into a claim', () => {
    expect(passes('Tested the payment module with the team', at('Helped the team in testing the payment module'))).toBe(false);
    expect(passes('Helped the team test the payment module', at('Helped the team in testing the payment module'))).toBe(true);
    expect(passes('Built models in Python', at('Learning to build models in Python'))).toBe(false);
    expect(passes('Used Docker in the project', at('Have not used Docker in the project yet'))).toBe(false);
  });

  it('"performed" never becomes "performance"', () => {
    expect(rootOf('performed')).not.toBe(rootOf('performance'));
    expect(passes('Tested the performance of the login page', at('Performed testing of the login page'))).toBe(false);
  });
});

describe('fact check: what a line claims is not raised', () => {
  it.each([
    ['Deal with releases to QA and Prod', 'Managed releases to QA and Prod'],
    ['Front end enhancements for the core product', 'Improved the front end of the core product'],
    ['Assisting auditors by providing audit samples', 'Provided audit samples to auditors'],
    ['Member of the billing team', 'Led the billing team'],
    ['Reduced page load from 4 s to 2 s', 'Reduced page load by 2 s'],
    ['Built the search page with 2 friends', 'Built the search page'],
  ])('%s', (line, text) => expect(passes(text, at(line))).toBe(false));
});

describe('fact check: honest rewording passes', () => {
  it.each([
    ['Defect tracking and bug reporting in JIRA', 'Tracked defects and reported bugs in JIRA'],
    ['Configuring proxy on the environments to enable security', 'Configured the proxy on the environments to enable security'],
    ['Creating report generating modules', 'Developed modules that generate reports'],
    ['JIRA Project Management/Administration', 'Managed and administered JIRA projects'],
    ['Used JS and mongo for the backend', 'Built the back-end with JavaScript and MongoDB'],
    ['Analysis of customer data using Pandas', 'Used Pandas to analyse customer data'],
    ['Deploying Operating System with SCCM.', 'Used SCCM to deploy operating systems'],
    ['Monitoring Critical Process and fixing the queue', 'Fixed the queue and monitored critical processes'],
    ['Responsible for customizing list forms', 'Customised list forms'],
    ['Able to create scripts for automation', 'Created scripts to automate tasks'],
    ['Creation and execution of test cases', 'Wrote and executed test cases'],
    ['Following Agile methodology', 'Followed Agile methodology'],
    ['Preparing Stub to virtualize the API', 'Prepared a stub to virtualize the API'],
  ])('%s', (line, text) => expect(passes(text, at(line))).toBe(true));

  it('asks the person to confirm a new verb, a stronger role and a tool from the title', () => {
    const t = at('Worked on login page', 'Food Delivery App | React, MySQL');
    expect(checkVersion('Built the login page', t)).toEqual(['It says "built". Use it only if that is what you did.']);
    expect(checkVersion('Worked on the login page in React for a food delivery app', t)?.join(' ')).toContain('React comes from the title above this line');
    expect(checkVersion('Tracked defects and reported bugs using JIRA', at('Involved in defect tracking and reporting the bugs using JIRA'))).toEqual(['You wrote "involved". Use this only if you did it yourself.']);
  });
});

describe('fact check: what real AI answers got wrong (26 Dec 2026)', () => {
  it('drops a version that hides who did it', () => {
    const t = at('Involved in defect tracking and reporting the bugs using JIRA');
    expect(passes('JIRA was used for tracking and reporting bugs', t)).toBe(false);
    expect(passes('Used JIRA to track defects and report bugs', t)).toBe(true);
  });
  it('knows "implement" and "implemented" are one word', () => {
    expect(checkVersion('Defined and implemented test automation', at('Define & implement test automation'))).toEqual([]);
    expect(rootOf('documentation')).toBe(rootOf('document'));
  });
  it('drops a version that loses what the line was about', () => {
    expect(passes('Worked as a Test Analyst', at('Test Analyst at Oracle, Hyderabad'))).toBe(false);
    expect(passes('Conducted usability and user interface testing', at('Usability and User Interface Testing.'))).toBe(true);
    expect(passes('Delivered DevOps readiness to the end customer', at('Readiness - Provide DevOps readiness to the end customer.'))).toBe(true);
  });
  it('drops a version that only repeats the line', () => {
    const r = { role: '', asks: [], targets: [at('Used ADF & MVC architecture for building application.')] };
    const out = verifyRewrites({ lines: [{ id: 'L1', leave: false, a: 'Built the application using ADF and MVC architecture', b: 'Used ADF and MVC architecture for building the application', tip: '' }] }, r);
    expect(out![0].versions.map((v) => v.text)).toEqual(['Built the application using ADF and MVC architecture']);
  });
});

describe('fact check: the 45-resume trial (26 Dec 2026)', () => {
  it.each([
    ['a place read as a tool', 'Blog Migration from TypePad to Amazon', 'Used Amazon to migrate a blog from TypePad'],
    ['the thing that was set up read as the tool', 'Involved in setting up Jenkins in distributed environments', 'Used Jenkins to set up distributed environments'],
    ['a "by" that was never said', 'Raising and reporting defects to dev team', 'Reported defects to dev team by raising them'],
    ['the same word twice', 'Error handling is properly done in all the business processes', 'Handled error handling properly in all the business processes'],
    ['a kind of application read as an action', 'Worked in many configuration management applications for asset records', 'Configured management applications for asset records'],
    ['a verb for a bare topic', 'Mobile Widget Disparity', 'Handled mobile widget disparity'],
  ])('drops %s', (_n, line, text) => expect(passes(text, at(line))).toBe(false));
  it.each([
    ['Experience in deploying applications on Tomcat and Web logic servers', 'Deployed applications on Tomcat and WebLogic servers'],
    ['Trouble Shooting the live customer network', 'Troubleshot the live customer network'],
    ['Analyzing log files and periodic removal of them', 'Analyzed log files and periodically removed them'],
    ['Track effort deviation tracking in internal tracking tool', 'Tracked effort deviation in internal tracking tool'],
    ['Assessment of proposal', 'Assessed proposals'],
  ])('keeps an honest version: %s', (line, text) => expect(passes(text, at(line))).toBe(true));
  it('puts the capitals of names back', () => {
    const out = verifyRewrites({ lines: [{ id: 'L1', leave: false, a: 'identified pick up points using apache spark and scala', b: '', tip: '' }] }, { role: '', asks: ['Scala'], targets: [at('Identifies pick up points using Apache Spark and Scala')] });
    expect(out![0].versions[0].text).toBe('Identified pick up points using Apache Spark and Scala');
  });
  it('never takes the verb from the title above', () => {
    expect(passes('Managed the day to day production', at('Looking after the day to day production', 'Production Manager, Sample Ltd'))).toBe(false);
    expect(passes('Looked after the day to day production', at('Looking after the day to day production', 'Production Manager, Sample Ltd'))).toBe(true);
  });
  const read = (line: string, a: string, b: string, tip = '') => verifyRewrites({ lines: [{ id: 'L1', leave: false, a, b, tip }] }, { role: '', asks: [], targets: [at(line)] });
  it('a second way must be different, not the same facts shuffled', () => {
    expect(read('Computer assembling and maintenance.', 'Assembled and maintained computers', 'Maintained and assembled computers')![0].versions).toHaveLength(1);
    expect(read('Used JUnit for testing services', 'Tested services using JUnit', 'Used JUnit to test services')![0].versions).toHaveLength(2);
  });
  it('a line the AI cannot better is already clear, unless it opens vaguely', () => {
    expect(read('Automated 200 cases for the billing module', 'Automated 200 cases for the billing module', '')![0].leave).toBe(true);
    expect(read('Worked on the fund transfer module', 'Worked on the fund transfer module', '', 'Which part of the module did you build?')![0]).toEqual({ id: 'L1', leave: false, versions: [], tip: 'Which part of the module did you build?' });
  });
});

describe('reading a reply', () => {
  const request = { role: 'QA Engineer', asks: ['JIRA', 'Selenium'], targets: [at('Involved in defect tracking using JIRA'), { id: 'L2', heading: '', line: 'Test Analyst at Oracle, Hyderabad' }] };
  it('keeps what passes, drops the rest and leaves non-work lines alone', () => {
    const out = verifyRewrites({ lines: [{ id: 'L1', leave: false, a: 'Tracked defects using JIRA.', b: 'Tracked defects using JIRA and Selenium', tip: 'Which part of the product did you track defects for?' }, { id: 'L2', leave: true, a: '', b: '', tip: '' }] }, request);
    expect(out).toEqual([
      { id: 'L1', leave: false, versions: [{ text: 'Tracked defects using JIRA', checks: ['You wrote "involved". Use this only if you did it yourself.'] }], tip: 'Which part of the product did you track defects for?' },
      { id: 'L2', leave: true, versions: [], tip: '' },
    ]);
  });
  it('drops a tip that names a tool or a number, and a reply with nothing usable', () => {
    const tip = (t: string) => verifyRewrites({ lines: [{ id: 'L1', leave: false, a: 'Tracked defects using JIRA', b: '', tip: t }] }, request)![0].tip;
    expect(tip('Did you use Selenium for this?')).toBe('');
    expect(tip('Did you fix 50 bugs?')).toBe('');
    expect(verifyRewrites({ lines: [{ id: 'L1', leave: false, a: 'Led QA for 10 apps', b: '', tip: '' }] }, request)).toBeNull();
    expect(verifyRewrites('no', request)).toBeNull();
  });
});

describe('the request', () => {
  it('is bounded and numbered by the server', () => {
    expect(readRewriteRequest({ targets: [] })).toBeNull();
    expect(readRewriteRequest({ targets: Array(11).fill({ line: 'Worked on the login page' }) })).toBeNull();
    expect(readRewriteRequest({ targets: [{ line: 'x'.repeat(500) }] })).toBeNull();
    expect(readRewriteRequest({ role: 'Dev', asks: ['React', 5], targets: [{ id: 'evil', line: 'Worked on the login page', heading: 'App' }] })).toEqual({ role: 'Dev', asks: ['React'], targets: [{ id: 'L1', heading: 'App', line: 'Worked on the login page' }] });
  });
  it('sends each line under its own title', () => {
    const p = buildRewritePrompt({ role: 'Dev', asks: ['React'], targets: [{ id: 'L1', heading: 'Food App\nReact', line: 'Made login page' }, { id: 'L2', heading: 'Chat App', line: 'Made chat page' }] });
    expect(p).toContain('PART 1, title and tools: Food App | React\nL1: Made login page');
    expect(p).toContain('PART 2, title and tools: Chat App\nL2: Made chat page');
  });
});
