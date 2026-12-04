// Generic JD-reading rules found on 605 real postings (dev split) and the user-reported SOC case.
// Every rule is tested on several invented postings, never only on the case that exposed it.
import { describe, it, expect } from 'vitest';
import { analyzeJobDescription } from '@/features/ats/engine/jdAnalyzer';
import { classifyJdHeader } from '@/features/ats/engine/jdSpecification';
import { preprocessJdText } from '@/features/ats/engine/jdPreprocess';
import { extractEmployerFromJd } from '@/features/ats/engine/companyExtractor';

const req = (jd: string) => analyzeJobDescription(jd).requiredSkills;
const ids = (jd: string) => req(jd).flatMap((r) => [r.skillId, ...(r.orAlternatives || [])]);
const reqOf = (jd: string, id: string) => req(jd).find((r) => r.skillId === id || (r.orAlternatives || []).includes(id));

describe('JD headings used by real postings', () => {
  const cases: Array<[string, string | null]> = [
    ["What We're Looking For", 'requirements'],
    ['What we’re looking for (minimum qualifications)', 'requirements'],
    ['What you bring', 'requirements'],
    ['Who You Are (Success Profile)', 'requirements'],
    ['What is expected of you?', 'requirements'],
    ['How You Work', 'requirements'],
    ['What will make you stand out (preferred qualifications)', 'nice'],
    ['About the job', 'responsibilities'],
    ['The impact you will have', 'responsibilities'],
    ['What will you be doing?', 'responsibilities'],
    ['About MongoDB', 'context'],
    ['About NorthBridge', 'context'],
    ['Pay transparency', 'skip'],
    ['Our commitment to diversity and inclusion', 'skip'],
    ['A Note on Scope', 'skip'],
    // never headings
    ['Role-based access control', null],
    ['About 5 years of experience in Java', null],
    ['- What you bring', null],
    ['Must have TypeScript', null],
    ['Must have experience with AWS', null],
  ];
  it.each(cases)('%s -> %s', (line, kind) => {
    expect(classifyJdHeader(line)?.kind ?? null).toBe(kind);
  });

  it('reads a "preferred qualifications" section as preferred, not must-have', () => {
    const jd = 'Platform Engineer\nWhat we’re looking for (minimum qualifications)\n- Strong Linux skills\nWhat will make you stand out (preferred qualifications)\n- Experience with Terraform and Ansible';
    expect(reqOf(jd, 'linux')?.required).toBe('must');
    expect(reqOf(jd, 'terraform')?.required).toBe('nice');
    expect(reqOf(jd, 'ansible')?.required).toBe('nice');
  });

  it('never turns a company blurb into requirements, even when the company name is a skill', () => {
    const jd = 'Data Analyst\nAbout MongoDB\nMongoDB is built for change, used by teams on AWS and GCP.\nRequirements\n- Strong SQL';
    expect(ids(jd)).toContain('sql');
    expect(ids(jd)).not.toContain('mongodb');
    expect(ids(jd)).not.toContain('aws');
  });
});

describe('Out-of-scope wording', () => {
  it.each([
    'Kubernetes and Terraform are handled by other teams.',
    'Kubernetes and Terraform are owned by the platform team.',
    'Kubernetes and Terraform are not part of the day-to-day responsibilities.',
    'Kubernetes and Terraform are outside the scope of this role.',
  ])('excludes the subject of: %s', (line) => {
    const a = analyzeJobDescription(`Backend Engineer\nRequirements\n- Strong Java\n${line}`);
    const required = a.requiredSkills.map((r) => r.skillId);
    expect(required).toContain('java');
    expect(required).not.toContain('kubernetes');
    expect(required).not.toContain('terraform');
  });

  it('keeps what comes after the phrase ("... for this SOC position")', () => {
    const jd = 'Security Analyst\nRequirements\n- Hands-on SIEM alert triage\nThey are not part of the day-to-day responsibilities for this SOC position.';
    expect(ids(jd)).toContain('siem_soc');
    expect((analyzeJobDescription(jd).excludedRequirements || []).map((e) => e.skillId)).not.toContain('siem_soc');
  });

  it('keeps a negation that a PDF wrapped onto the next line', () => {
    const jd = 'Backend Engineer\nRequirements\n- Strong Java\nKubernetes cluster administration and Snowflake data engineering are\nhandled by other teams.';
    expect(ids(jd)).toContain('java');
    expect(ids(jd)).not.toContain('kubernetes');
    expect(ids(jd)).not.toContain('snowflake');
  });
});

describe('PDF layout and posting furniture', () => {
  it('drops page headers/footers repeated on every page and keeps the real title', () => {
    const jd = 'ACME TEST DOCUMENT | JOB DESCRIPTION\nData Engineer\nRequirements\n- Python and SQL\nConfidential - internal posting Page 1\nACME TEST DOCUMENT | JOB DESCRIPTION\n- Apache Airflow\nConfidential - internal posting Page 2';
    const cleaned = preprocessJdText(jd);
    expect(cleaned).not.toMatch(/TEST DOCUMENT/);
    expect(cleaned).not.toMatch(/Confidential/);
    expect(analyzeJobDescription(jd).roleTitle).toBe('Data Engineer');
  });

  it('drops LinkedIn recruiter tags', () => {
    expect(preprocessJdText('Requirements\n- Java\n#LI-Hybrid\nLI-DR2')).toBe('Requirements\n- Java');
  });

  it('does not turn a metadata row into an either/or requirement', () => {
    const jd = 'Security Analyst\nExperience     Function     Work model\n1-3 years      Cybersecurity / SOC      Hybrid\nRequirements\n- Hands-on SIEM alert triage';
    const siem = reqOf(jd, 'siem_soc');
    expect(siem).toBeDefined();
    expect(siem?.orAlternatives || []).not.toContain('cybersecurity');
  });

  it('ignores legal notices that mention technology', () => {
    const jd = 'Software Engineer\nRequirements\n- Java\nNotice for New York City Applicants: we may use automated tools that rely on machine learning.';
    expect(ids(jd)).not.toContain('machine_learning');
  });
});

describe('Skills named as threats or in other senses', () => {
  it.each([
    ['Detect suspicious PowerShell activity and brute-force attempts.', 'powershell'],
    ['Investigate malicious Python packages in the supply chain.', 'python'],
  ])('a tool named as an attack is not a skill: %s', (line, id) => {
    expect(ids(`Security Analyst\nRequirements\n- ${line}`)).not.toContain(id);
  });

  it('still reads the same tool as a skill when it is one', () => {
    const jd = 'Security Analyst\nGood to have\n* Basic Python or PowerShell scripting for parsing logs.';
    expect(ids(jd)).toEqual(expect.arrayContaining(['python', 'powershell']));
  });

  it('does not read "SOC playbooks" or "sales playbooks" as Ansible', () => {
    expect(ids('Analyst\nRequirements\n- Escalate incidents using the SOC playbooks.')).not.toContain('ansible');
    expect(ids('Marketer\nRequirements\n- Build acquisition playbooks for new channels.')).not.toContain('ansible');
    expect(ids('DevOps Engineer\nRequirements\n- Write Ansible playbooks for config management.')).toContain('ansible');
  });

  it('reads Splunk as its own platform: SIEM only when the posting says so', () => {
    expect(ids('SRE\nRequirements\n- Observability tooling (Splunk, Datadog, Grafana).')).not.toContain('siem_soc');
    const soc = reqOf('SOC Analyst\nRequirements\n- Hands-on experience with Microsoft Sentinel or Splunk.', 'splunk');
    expect(soc?.orAlternatives || [soc?.skillId]).toEqual(expect.arrayContaining(['splunk']));
  });

  it('does not read financial forecasting as time-series ML', () => {
    expect(ids('FP&A Analyst\nRequirements\n- Forecasting & Budgeting: support rolling forecasts.')).not.toContain('time_series');
  });
});

describe('Security-operations requirements are recognised', () => {
  it.each([
    ['Ability to search security events using KQL or SPL.', ['kql', 'splunk_spl']],
    ['Exposure to Microsoft Defender for Endpoint or CrowdStrike.', ['edr']],
    ['Investigate phishing reports and malware detections.', ['phishing_analysis', 'malware_analysis']],
    ['Exposure to the MITRE ATT&CK framework.', ['mitre_attack']],
    ['Familiarity with SOAR tools and alert-enrichment workflows.', ['soar']],
  ])('%s', (line, want) => {
    expect(ids(`SOC Analyst\nRequirements\n- ${line}`)).toEqual(expect.arrayContaining(want as string[]));
  });
});

describe('Lines that cannot be scored are shown, labelled, never dropped', () => {
  it('labels soft-skill and certification lines', () => {
    const a = analyzeJobDescription('Analyst\nRequirements\n- You can explain a technical finding in clear language to non-specialists.\n- Certifications such as CompTIA Security+ or CEH.\n- Python');
    const kinds = (a.unmappedRequirements || []).map((u) => u.kind);
    expect(kinds).toEqual(expect.arrayContaining(['soft', 'certification']));
  });
});

describe('Employer name', () => {
  it.each([
    ['Backend Engineer\nZentro Labs | Pune, India | Hybrid | Full-time\nRequirements\n- Java', 'Zentro Labs'],
    ['Data Analyst\nAbout Kestrel\nKestrel helps farmers sell produce.\nRequirements\n- SQL', 'Kestrel'],
  ])('%#', (jd, name) => {
    expect(extractEmployerFromJd(jd).companyName).toBe(name);
  });
});
