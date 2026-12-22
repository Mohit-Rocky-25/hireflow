import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { repairJobText, repairResumeText } from '../../../src/features/ats/engine/pastedText';
import { scanSkillMentions } from '../../../src/features/ats/engine/jdSpecification';
import { extractEligibility } from '../../../src/features/ats/engine/eligibilityExtractor';
import { looksMisspelled } from '../../../src/features/ats/v6/spelling';
import { validateResumeAuthenticity } from '../../../src/lib/resumeValidator';
import type { RoasterReportV6 } from '../../../src/features/ats/v6/types';

// Faults found on 22 Dec 2026 by reading reports for 49 real resumes against 49 real job posts.
// The texts here are invented; the shapes are the real ones.

const ids = (line: string) => scanSkillMentions(line, undefined, { keepBrandTails: true }).map((m) => m.skill.id);
const scan = (resume: string, jd: string): RoasterReportV6 => {
  const r: any = runAtsEngine(resume, jd);
  expect(r.success, r.message).toBe(true);
  return r.result.v6;
};

describe('ordinary words are not skills', () => {
  it.each([
    ['Fluent in English and Hindi', 'cfd_fluent'],
    ['Worked in Hong Kong for a year', 'api_gateway'],
    ['Tracked 40 shipping containers a week', 'docker'],
    ['Set up transformers of 33 kV', 'hugging_face'],
    ['Can work in night shifts', 'hardware_protocols'],
    ['Delivered the project in less than two weeks', 'sass_scss'],
    ['Took the rest of the calls', 'rest_apis'],
    ['Enrolled 200 people in a government scheme', 'scheme_lisp'],
    ['Relocated from Phoenix to Pune', 'phoenix'],
    ['An eagle eye for detail', 'pcb_design'],
    ['Checked visitor IDs at the gate', 'network_security'],
    ['We are hiring a collaborative engineer', 'recruitment'],
    ['Built billing APIs in Python', 'invoicing'],
    ['Loaded the data warehouse nightly', 'warehouse_operations'],
    ['Worked under the supervision of senior engineers', 'people_management'],
    ['5 distributed node replicas', 'node_js'],
  ])('%s', (line, skill) => {
    expect(ids(line)).not.toContain(skill);
  });

  it.each([
    ['CFD in ANSYS Fluent', 'cfd_fluent'],
    ['Kong API gateway', 'api_gateway'],
    ['Ran containers on ECS', 'docker'],
    ['Fine-tuned transformers for text', 'hugging_face'],
    ['Decoded CAN bus frames', 'hardware_protocols'],
    ['Styling with SASS and LESS', 'sass_scss'],
    ['Hired 40 engineers in a year', 'recruitment'],
    ['Ran a t-test on two groups', 'statistical_analysis'],
    ['Data kept in Mongo DB', 'mongodb'],
    ['SQL, Tableau, a little R', 'r'],
  ])('%s is still read', (line, skill) => {
    expect(ids(line)).toContain(skill);
  });

  it('reads a stack name as the tools in it', () => {
    expect(ids('Runs the shop on the MERN stack')).toEqual(expect.arrayContaining(['mongodb', 'express', 'react', 'node_js']));
  });
});

describe('text that lost its line breaks', () => {
  const post =
    "Data Engineer About UsWe elevate brands and customer experience for clients in travel, food and beverage across many markets worldwide.What You'll Do:Build batch pipelines for the finance team and keep them running.Requirements:4+ years of experience with SQL and data warehousing (Redshift or Snowflake) Strong proficiency in Python and Airflow Experience with Kafka.Benefits:Health insurance, 401k and paid leave for every employee from the first day.";
  it('gets its headings and items back, and stays the same when repaired twice', () => {
    const once = repairJobText(post);
    expect(once.split('\n').length).toBeGreaterThan(8);
    expect(repairJobText(once)).toBe(once);
    expect(once.replace(/\s+/g, '')).toBe(post.replace(/\s+/g, ''));
  });
  it('leaves a post that has its layout exactly as it was', () => {
    const neat = 'Data Engineer\n\nRequirements\n- SQL\n- Python';
    expect(repairJobText(neat)).toBe(neat);
  });
  it('gives glued resume headings their own line', () => {
    expect(repairResumeText('JAVA- Exprience - 21 monthsCompany Details\ncompany - Acme')).toMatch(/21 months\nCompany Details/);
  });
  it('takes requirements from the requirement lines, not from the company introduction', () => {
    const resume = 'Asha Rao\nasha@example.com\n\nEXPERIENCE\nData Engineer, Finlytics, 2020 - Present\n- Built Airflow pipelines in Python that load Snowflake\n- Tuned SQL reports used by 40 analysts\n\nEDUCATION\nB.Tech, 2020';
    const labels = scan(resume, post).requirements.map((r) => r.label);
    expect(labels.join('|')).not.toMatch(/Food|Customer Service|Travel/);
    expect(labels.join('|')).toMatch(/Python/);
    expect(labels.join('|')).toMatch(/Airflow/);
  });
});

describe('eligibility reads degrees, not everyday words', () => {
  const base = { resumeText: 'EDUCATION\nB.Tech CSE, 2022' };
  it.each(["What you'll be doing every day", 'Be part of a team that ships', 'Master the stack and own your work', 'Let me know if you have questions'])('%s', (line) => {
    expect(extractEligibility({ ...base, jdText: `Engineer\n${line}` }).some((e) => e.kind === 'degree')).toBe(false);
  });
  it('still reads B.E. and an engineering degree', () => {
    for (const line of ['B.E. or B.Tech in Computer Science', "Master's / Engineering Degree with 3 years in data"]) {
      expect(extractEligibility({ ...base, jdText: `Engineer\n${line}` }).find((e) => e.kind === 'degree')?.status).toBe('pass');
    }
  });
});

describe('spelling slips', () => {
  it.each([['Kuberenetes', 'Kubernetes'], ['Pyhton', 'Python'], ['Recruitement', 'Recruitment'], ['EXPERINCE', 'experience']])('%s is %s', (a, b) => {
    expect(looksMisspelled(a, b)).toBe(true);
  });
  it('counts a misspelled skill, marks it unsure and says how to fix it', () => {
    const v6 = scan(
      'Ravi N\nravi@example.com\n\nWORK EXPERINCE\nDevOps Engineer, Acme, 2020 - Present\n- Moved 30 services to Kuberenetes and cut deploy time to 5 minutes\n- Wrote Terraform for two regions\n\nEDUCATION\nB.E., 2020',
      'DevOps Engineer\n\nRequirements\n- Kubernetes\n- Terraform\n- Python'
    );
    const row = v6.requirements.find((r) => /Kubernetes/.test(r.label))!;
    expect(row).toMatchObject({ level: 'work', unsure: true });
    expect(row.advice[0].text).toMatch(/Kuberenetes.*Correct it to Kubernetes/);
  });
});

describe('a resume from any field is a resume', () => {
  it('accepts a payments developer who writes about invoices', () => {
    const text = 'Education Details\nB.Tech Electronics, 2017\n\nSkill Details\nSelenium, Java\n\nCompany Details\nAutomation Tester, PayWay, May 2018 to Present\n- Tested bill payment, invoice and order id screens\n- Checked payment method and total amount on every receipt\n- Automated 200 regression cases';
    expect(validateResumeAuthenticity(text).isValid).toBe(true);
  });
  it('accepts a fitness trainer', () => {
    const text = 'Personal Skills\nGood verbal communication\n\nEducation Details\nHSC, 2012\n\nFitness Trainer, Pulse Gym\nJob Responsibilities\n- Training people to do workouts in the gym\n- Handling customer queries about therapies\n- Handling a team on the floor';
    expect(validateResumeAuthenticity(text).isValid).toBe(true);
  });
  it('still refuses an invoice', () => {
    const text = 'TAX INVOICE No 4431\nBill To: Acme Traders, Pune\nGSTIN 27AAAAA0000A1Z5\nItem Qty Rate\nSteel pipes 20 450\nCement bags 50 380\nSubtotal 28000\nTotal amount 33040\nPayment due in 15 days. Payment method: bank transfer. Thank you for your order.';
    expect(validateResumeAuthenticity(text).isValid).toBe(false);
  });
});

describe('a score needs enough of the post behind it', () => {
  it('gives no score when one skill is all that was read from a long post', () => {
    const jd = `Brand Consultant\n\nDescription\n${'You will grow the mind share of our products while building lasting relationships with people who share your passion and drive. '.repeat(6)}\n\nQualifications\n- Experience with Python`;
    const v6 = scan('Tara S\ntara@example.com\n\nEXPERIENCE\nDeveloper, Acme, 2020 - Present\n- Built reports in Python for 20 stores\n- Trained four juniors on the reporting tool every quarter\n- Looked after the store dashboard and its weekly data checks\n\nEDUCATION\nB.Sc, 2020', jd);
    expect(v6.fit.withheld).toBe(true);
    expect(v6.fit.withheldReason).toMatch(/one skill/);
  });
});
