// SAP, Oracle Applications, network and support posts, the way Indian recruiters write them (owner request, 26 Dec 2026).
// Every rule here came from a mistake on real Naukri posts; all text below is invented.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { withoutJobBoardForm } from '../../../src/features/ats/engine/jobBoardForm';
import { isCsPost, isPackageJob } from '../../../src/features/ats/v6/csPost';
import type { RoasterReportV6 } from '../../../src/features/ats/v6/types';

const today = new Date('2026-12-26T00:00:00Z');
const v6 = (post: string, work: string, skills = 'Communication'): RoasterReportV6 => {
  const out = runAtsEngine(
    `Asha Rao\nasha.rao@example.com | 9000000000 | Hyderabad\n\nWORK EXPERIENCE\nConsultant\nSample Infotech Ltd - Pune, Maharashtra\nJune 2018 to Present\n${work}\n\nSKILLS\n${skills}\n\nEDUCATION\nB.Tech, Sample Institute of Technology, 2014 - 2018`,
    post,
    { today }
  );
  if (!out.success || !out.result.v6) throw new Error('engine failed');
  return out.result.v6;
};
const row = (v: RoasterReportV6, label: RegExp) => v.requirements.find((r) => label.test(r.label));
const labels = (v: RoasterReportV6) => v.requirements.map((r) => r.label);
const PLAIN = '- Planned the leave calendar for 40 people and ran the weekly review.';

describe('a post for a business package', () => {
  it('is an IT post, however many business words it uses', () => {
    const post = 'SAP SD Consultant\nRequirements:\n- Hands on SAP SD: sales process, pricing, billing, shipping and logistics\n- Functional specs for ABAP developers\n- SAP MM integration';
    const v = v6(post, '- Configured SAP SD pricing for a cement company with 12 depots.');
    expect(v.computerScience).toBe(true);
    expect(row(v, /SAP SD/)?.level).toBe('work');
    expect(labels(v).join(' ')).not.toMatch(/Billing|Logistics|^Sales/);
  });
  it.each(['SAP SD Consultant', 'SAP HR Consultant', 'Oracle Apps Functional Finance', 'PeopleSoft HCM', 'Siebel configuration'])('"%s" is a package job', (t) => expect(isPackageJob(t)).toBe(true));
  it.each(['Accountant with SAP', 'SAP Buyer / Planner', 'Sales Manager - Salesforce', 'Python Developer'])('"%s" is not', (t) => expect(isPackageJob(t)).toBe(false));
  it('an accountant\'s post stays outside computer science', () => {
    expect(isCsPost(['accounting', 'financial_reporting', 'sap_erp', 'ms_excel'], 'Accountant')).toBe(false);
  });
});

describe('modules written as bare codes', () => {
  const post = (line: string, title = 'SAP ABAP Consultant') => `${title}\nRequirements:\n- ABAP reports and BAPI\n- ${line}\n- Web Dynpro`;
  it('a long list of modules is one ask that any of them meets', () => {
    const v = v6(post('Experience with the modules SD, MM, HCM, FI, PS'), '- Built ABAP reports for SAP MM at a tyre plant.');
    const modules = v.requirements.filter((r) => /modules/.test(r.jdQuote));
    expect(modules).toHaveLength(1);
    expect(modules[0].level).toBe('work');
  });
  it('two modules are two asks', () => {
    const v = v6(post('Working knowledge of SD and MM'), '- Built ABAP reports for SAP MM at a tyre plant.');
    expect(row(v, /SAP SD/)?.level).toBe('missing');
    expect(row(v, /SAP MM/)?.level).toBe('work');
  });
  it('the resume may write the codes too', () => {
    expect(row(v6(post('Working knowledge of SD and MM'), '- Supported SAP modules SD, PP for a tyre plant.'), /SAP SD/)?.level).toBe('work');
  });
  it('the same letters elsewhere mean nothing', () => {
    const v = v6('Backend Developer\nRequirements:\n- Python and Django\n- Docker\n- Work with the PM and HR teams, 10 AM to 7 PM', PLAIN);
    expect(labels(v).join(' ')).not.toMatch(/SAP|Oracle/);
  });
  it('Oracle ledgers are read, and are not reported as unknown words', () => {
    const v = v6('Oracle Apps Functional Consultant\nRequirements:\n- Good knowledge of R12\n- Good knowledge in GL, AP, AR and FA\n- SQL', '- Supported Oracle Apps R12 General Ledger for a bank.');
    expect(labels(v).join(' ')).toMatch(/Oracle General Ledger/);
    expect(v.unrecognized.map((u) => u.term)).not.toEqual(expect.arrayContaining(['GL']));
  });
});

describe('one word of the post is one ask', () => {
  const backend = (line: string) => labels(v6(`Backend Developer\nRequirements:\n- Node.js\n- PostgreSQL\n- ${line}`, PLAIN));
  it('OAuth2 and JWT are two rows, not four', () => {
    expect(backend('Knowledge of OAuth2 and JWT').filter((l) => /oauth|jwt|auth/i.test(l))).toEqual(['OAuth', 'JWT']);
  });
  it('OAuth and SSO are two rows', () => {
    expect(backend('OAuth 2.0, OpenID Connect, SSO').filter((l) => /oauth|openid|sso/i.test(l))).toEqual(['OAuth', 'SSO']);
  });
  it('iOS is asked for once', () => {
    const l = labels(v6('iOS Developer\nRequirements:\n- iOS frameworks and Swift\n- Debugging with xcode\n- REST APIs', PLAIN));
    expect(l.filter((x) => /ios/i.test(x))).toHaveLength(1);
  });
  it('a stack still asks for each of its parts', () => {
    expect(backend('Experience with the LAMP stack')).toEqual(expect.arrayContaining(['PHP']));
  });
});

describe('names that mean something else', () => {
  it('SOA is not microservices, ADF of Oracle is not Azure Data Factory, R/3 is not R', () => {
    const v = v6('Technical Consultant - Oracle SOA\nRequirements:\n- SOA and web services\n- Oracle ADF pages\n- Java\n- Interfaces to SAP R/3', '- Built microservices in Java for a bank.');
    expect(row(v, /^SOA$/)?.level).toBe('missing');
    expect(labels(v)).toContain('Oracle ADF');
    expect(labels(v).join('|')).not.toMatch(/Fabric|Microservices|\|R\||\|R$/);
  });
  it('words of the shift are no gap, and still count when shown', () => {
    const post = 'Support Engineer\nRequirements:\n- Linux\n- Windows Server\n- Resolve incidents within the SLA\n- On-call rota';
    expect(labels(v6(post, PLAIN)).join(' ')).not.toMatch(/SLA|On-call/i);
    expect(labels(v6(post, '- Took on-call weeks for 60 Linux servers.')).join(' ')).toMatch(/On-call/i);
  });
});

describe('the form a recruiter mails out', () => {
  const FORM = 'Kindly send your profile with: Full Name: Total Experience: Relevant Experience in SAP SD: Current CTC: Expected CTC: Notice Period: Skype ID: PAN Card number:';
  it('goes, and the job stays', () => {
    const t = withoutJobBoardForm(`SAP SD Lead\nSkills: SAP SD and SAP MM integration.\n${FORM}\nImmediate joiners preferred.`);
    expect(t).toContain('SAP SD and SAP MM integration');
    expect(t).toContain('Immediate joiners');
    expect(t).not.toMatch(/CTC|Skype|PAN|Relevant Experience/);
  });
  it('a line about the job is kept', () => {
    const line = 'Experience: 5 years Location: Pune Notice period: 15 days Qualification: B.Tech';
    expect(withoutJobBoardForm(`Java Developer\n${line}\nJava and Spring`)).toContain(line);
  });
});
