// Skills the list does not know, job types HireFlow does not model, and the skills added to the list.
// None of these may produce a confident score the evidence does not support.

import { RISKY_NAMES } from '../../../src/config/riskyNames';
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { scanSkillMentions } from '@/features/ats/engine/jdSpecification';
import { TAXONOMY_FEDERATION_REPORT, ALL_TAXONOMY_SKILLS } from '@/features/ats/knowledge/taxonomy';
import { ENTERPRISE_OFFICE_QA } from '@/features/ats/knowledge/taxonomy/enterpriseOfficeQa';
import { withholdReason } from '@/features/ats/v6/buildReport';
import { fitScoreText, fitWithheld, gradeLabel, NOT_SCORED } from '@/features/ats/v6/labels';
import type { RoasterReportV6 } from '@/features/ats/v6/types';
import { v6HeadlineText } from '@/features/dossier/v6Content';

const RESUME = `Ravi Kumar
ravi.kumar@example.com | +91 98765 43210 | Bengaluru

SUMMARY
Final-year B.Tech Computer Science student who builds web apps and data tools.

EDUCATION
B.Tech in Computer Science, ABC Institute of Technology, 2022 - 2026, CGPA 8.4/10

EXPERIENCE
Software Engineering Intern, Acme Retail Pvt Ltd, May 2025 - Jul 2025
- Built REST APIs in Python with Flask to serve 12k product records, cutting page load time by 30%.
- Wrote SQL queries in PostgreSQL to clean duplicate orders across 3 tables.
- Added unit tests with pytest, raising coverage from 40% to 72%.

PROJECTS
Campus Marketplace (React, Node.js, MongoDB)
- Built a React front end with 15 components and a Node.js API used by 300 students.
- Deployed on AWS EC2 with Docker and set up GitHub Actions for CI.

SKILLS
Languages: Python, JavaScript, SQL, Java
Tools: Git, Docker, Linux
`;

function v6For(jd: string): RoasterReportV6 {
  const r = runAtsEngine(RESUME, jd) as { success: boolean; result?: { v6?: RoasterReportV6 } };
  expect(r.success).toBe(true);
  const v6 = r.result?.v6;
  expect(v6).toBeDefined();
  return v6 as RoasterReportV6;
}

const ids = (text: string) => scanSkillMentions(text).map((m) => m.skill.id);

describe('Fit score is withheld when it cannot be fair', () => {
  it('a post for a job HireFlow cannot read gets no score, no grade and no "ready to apply"', () => {
    const v6 = v6For(`Ship Pilot
Location: Chennai
Requirements:
- Valid deep-sea pilotage licence for the harbour
- Must have experience in berthing tankers and tug handling
- Tidal stream reckoning
`);
    expect(v6.fit.withheld).toBe(true);
    expect(v6.fit.withheldReason).toMatch(/^Not scored/);
    expect(v6.guidance).toBe('Insufficient evidence to evaluate');
    expect(v6.summary).toBe(v6.fit.withheldReason);
    expect(gradeLabel(v6)).toBe('Not scored for this post');
    expect(fitScoreText(v6)).toBe(NOT_SCORED);
    expect(v6HeadlineText(v6)).toContain('not scored');
    expect(v6HeadlineText(v6)).not.toMatch(/Grade [A-D]/);
  });

  it('nursing and sales posts are read, but names alone are not enough to judge them', () => {
    const nurse = v6For(`Staff Nurse
Location: Chennai
Requirements:
- B.Sc Nursing with valid nursing council registration
- Must have experience in ICU patient care and medication administration
- Basic Life Support (BLS) certification required
`);
    const sales = v6For(`Business Development Executive
Requirements:
- Must have experience in B2B sales, lead generation and cold calling
- Experience with CRM tools such as Zoho CRM
- Excellent negotiation skills
`);
    for (const v6 of [nurse, sales]) {
      expect(v6.requirements.length).toBeGreaterThan(0);
      expect(v6.fit.withheld).toBe(true);
      expect(v6.fit.withheldReason).toMatch(/AI reading/);
      expect(v6.guidance).not.toBe('Ready to apply');
    }
  });

  it('a normal backend post still gets its score', () => {
    const v6 = v6For(`Backend Developer (Python)
Requirements:
- Must have experience with Python, Django and PostgreSQL
- Experience building REST APIs
- Good to have: Docker, AWS
`);
    expect(v6.fit.withheld).toBe(false);
    expect(v6.fit.withheldReason).toBeNull();
    expect(fitWithheld(v6)).toBe(false);
    expect(fitScoreText(v6)).toBe(`${v6.fit.value} / 100 · Grade ${v6.fit.grade}`);
  });

  it('withholdReason covers each case and stays null otherwise', () => {
    const term = (t: string) => ({ term: t, tag: 'required' as const, jdQuote: `- ${t}`, inResume: false });
    expect(withholdReason({ rowCount: 4, requiredRowCount: 3, unknownRequired: [] })).toBeNull();
    expect(withholdReason({ rowCount: 0, requiredRowCount: 0, unknownRequired: [] })).toMatch(/no skills/);
    expect(withholdReason({ domainTier: 'unsupported', rowCount: 2, requiredRowCount: 2, unknownRequired: [] })).toMatch(/does not yet model/);
    expect(withholdReason({ domainTier: 'unsupported', rowCount: 5, requiredRowCount: 3, unknownRequired: [] })).toBeNull();
    expect(withholdReason({ evidenceGuidance: 'Insufficient evidence to evaluate', rowCount: 5, requiredRowCount: 3, unknownRequired: [] })).toMatch(/could not read enough/);
    expect(
      withholdReason({ rowCount: 2, requiredRowCount: 2, unknownRequired: [term('Foo.js'), term('BarQL'), term('BAZ')] })
    ).toMatch(/Foo\.js/);
    // Unknown terms that are not most of the post do not withhold the score.
    expect(withholdReason({ rowCount: 5, requiredRowCount: 4, unknownRequired: [term('Foo.js'), term('BarQL'), term('BAZ')] })).toBeNull();
  });

  it('older saved reports without the field read as scored', () => {
    expect(fitWithheld({ fit: {} })).toBe(false);
    expect(fitWithheld(null)).toBe(false);
  });
});

describe('Skills the list does not know', () => {
  it('are named, counted as missing at the low end, and never ignored', () => {
    const v6 = v6For(`Backend Developer
Requirements:
- Must have experience with Python, Django and PostgreSQL
- Must have experience with Temporal.io and NATS
- You must keep our long running payment jobs healthy with ZorbFlow every single day
`);
    // A name where a post names its tools gets a row of its own (26 Dec 2026) ...
    for (const name of ['Temporal.io', 'NATS']) expect(v6.requirements.find((r) => r.label === name)).toMatchObject({ tag: 'required', level: 'missing' });
    // ... and one met only inside a sentence is still said out loud.
    const terms = v6.unrecognized.map((u) => u.term);
    expect(terms).toEqual(['ZorbFlow']);
    expect(v6.unrecognized.every((u) => u.tag === 'required' && !u.inResume)).toBe(true);
    expect(v6.fit.low).toBeLessThan(v6.fit.value);
    expect(v6.limits.some((l) => l.includes('ZorbFlow') && l.includes('cannot score yet'))).toBe(true);
    expect(v6.guidance).not.toBe('Ready to apply');
  });

  it('common words in a post are not mistaken for tools', () => {
    const v6 = v6For(`Backend Developer
Requirements:
- Must have experience with Python, Django and PostgreSQL
- Work from our Bengaluru office, CTC as per industry standards, B.Tech CSE preferred
`);
    expect(v6.unrecognized.map((u) => u.term)).not.toEqual(expect.arrayContaining(['CTC', 'CSE', 'Bengaluru']));
  });
});

describe('Skills added to the list', () => {
  it('adds the enterprise, office and QA skills without clashing with existing ones', () => {
    const added = new Set(ENTERPRISE_OFFICE_QA.map((s) => s.id));
    expect(ALL_TAXONOMY_SKILLS.filter((s) => added.has(s.id))).toHaveLength(ENTERPRISE_OFFICE_QA.length);
    const touches = (x: unknown) => [...added].some((id) => JSON.stringify(x).includes(`"${id}"`));
    // "SEM" and "PPC" really do mean two things; src/config/riskyNames.ts tells them apart by the line.
    const unresolved = TAXONOMY_FEDERATION_REPORT.aliasCollisions.filter((c) => !RISKY_NAMES.has(c.normalizedAlias));
    expect(unresolved.filter(touches)).toEqual([]);
    expect(TAXONOMY_FEDERATION_REPORT.conflicts.filter(touches)).toEqual([]);
    for (const s of ENTERPRISE_OFFICE_QA) {
      for (const id of s.implies ?? []) expect(ALL_TAXONOMY_SKILLS.some((k) => k.id === id), `${s.id} implies ${id}`).toBe(true);
    }
  });

  it.each([
    ['Advanced Excel including pivot tables and VLOOKUP for MIS reporting.', 'ms_excel'],
    ['Skills: Excel, PowerPoint, Tally', 'ms_excel'],
    ['Salesforce admin with SOQL and Lightning Web Components (LWC).', 'salesforce_development'],
    ['SAP S/4HANA with BAPI and BADI enhancements and SmartForms.', 'sap_abap'],
    ['Manual testing, test case design and defect tracking in Jira.', 'manual_testing'],
    ['Automated tests with Selenium, TestNG and Cucumber BDD.', 'testng'],
    ['Built data pipelines with Spark and Hive on a Hadoop cluster.', 'hadoop'],
    ['Configuration management with Chef and Puppet across 300 servers.', 'config_management'],
    ['Built 3D games in Unity with C#.', 'game_engines'],
    ['Java builds with Maven and Jenkins.', 'java_build_tools'],
    ['Designed brand assets in Photoshop and Illustrator.', 'adobe_creative'],
    ['Knowledge of DBMS, Operating Systems and Computer Networks.', 'tcp_ip'],
    ['UiPath RPA bots and Power Automate flows.', 'rpa'],
    ['Worked on ServiceNow ITSM following ITIL.', 'servicenow'],
  ])('finds the skill in "%s"', (text, id) => {
    expect(ids(text)).toContain(id);
  });

  it.each([
    ['You will excel at building relationships with clients.', 'ms_excel'],
    ['The office is a hive of activity.', 'hadoop'],
    ['Our head chef will train you.', 'config_management'],
    ['We value unity and teamwork.', 'game_engines'],
    ['She is a maven of marketing.', 'java_build_tools'],
    ['Sentry duty and security guard.', 'error_tracking'],
    ['Illustrator of childrens books.', 'adobe_creative'],
    ['Cucumber and tomato salad.', 'bdd_cucumber'],
    ['A confluence of factors.', 'confluence'],
  ])('does not read a plain word as a skill in "%s"', (text, id) => {
    expect(ids(text)).not.toContain(id);
  });
});
