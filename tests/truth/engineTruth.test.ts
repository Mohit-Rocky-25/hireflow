/**
 * Truth-regression suite for the ATS Resume Roaster engine.
 *
 * Each case encodes a hallucination, mapping, metric or tenure defect found in the
 * December 2026 engine audit. These must stay green: a failure here means the engine
 * is telling a student something the resume or JD does not support.
 */
import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine/index';
import { extractMetricsFromText } from '../../src/features/ats/engine/metricExtractor';
import { analyzeBullet } from '../../src/features/ats/engine/bulletAnalyzer';

const TODAY = new Date(2026, 11, 1); // 1 Dec 2026, injected like the UI does

function run(resume: string, jd: string, today: Date = TODAY): any {
  const r: any = runAtsEngine(resume, jd, { today });
  expect(r.success).toBe(true);
  return r.result;
}

const reqNames = (res: any) => res.jobAnalysis.requiredSkills.map((r: any) => r.canonical);
const skill = (res: any, name: string) =>
  res.skillResults.find((s: any) => s.canonical === name || (s.orAlternatives || []).includes(name.toLowerCase()));

const BASE_RESUME = `Priya Sharma
priya@example.com | +91 90000 11111 | Bengaluru | github.com/priya-dev

SUMMARY
Backend engineer focused on payments.

EXPERIENCE
Software Engineer, PayQuick (Jul 2022 - Present)
- Built Go microservices handling 2,000 requests per second for UPI settlement
- Designed PostgreSQL schemas and tuned slow queries, cutting p95 latency by 40%
- Containerised services with Docker; no production Kubernetes experience yet

EDUCATION
B.Tech Computer Science, Example University, 2022

SKILLS
Go, PostgreSQL, Docker, Kafka`;

const TRICKY_JD = `Backend Engineer (2-4 years)

About us: Acme Fintech is a payments company. Our legacy billing system was written in Java and COBOL.

Requirements:
- 2+ years of professional experience building backend services in Go or Rust
- Strong SQL skills with PostgreSQL
- Experience with Docker and Kubernetes in production
- Java experience is NOT required.
- Team leadership and mentoring of junior engineers

Nice to have:
- Exposure to Kafka

Benefits:
- Free Python course budget and yoga club
- Health insurance

Acme is an equal opportunity employer.`;

describe('JD extraction keeps the full specification and nothing else', () => {
  const res = run(BASE_RESUME, TRICKY_JD);

  it('excludes explicitly negated skills (Java "NOT required")', () => {
    expect(reqNames(res)).not.toContain('Java');
    const excluded = (res.jobAnalysis.excludedRequirements || []).map((e: any) => e.canonical);
    expect(excluded).toContain('Java');
  });

  it('keeps "Go or Rust" as one either/or requirement', () => {
    const orReq = res.jobAnalysis.requiredSkills.find(
      (r: any) => (r.orAlternatives || []).includes('rust') || r.skillId === 'rust' && r.orAlternatives
    );
    expect(orReq).toBeTruthy();
    const ids = new Set([orReq.skillId, ...(orReq.orAlternatives || [])]);
    expect(ids.has('go') || ids.has('or_go_or_rust')).toBe(true);
    expect(ids.has('rust')).toBe(true);
    expect(res.jobAnalysis.requiredSkills.filter((r: any) => r.canonical === 'Go' && !(r.orAlternatives || []).length).length).toBe(0);
  });

  it('ignores skills inside Benefits and About sections', () => {
    expect(reqNames(res)).not.toContain('Python');
    expect(reqNames(res)).not.toContain('COBOL');
  });

  it('keeps nice-to-have priority', () => {
    const kafka = res.jobAnalysis.requiredSkills.find((r: any) => r.canonical === 'Kafka');
    expect(kafka?.required).toBe('nice');
  });

  it('preserves requirement lines it cannot map to a skill', () => {
    const unmapped = (res.jobAnalysis.unmappedRequirements || []).map((u: any) => u.text).join(' | ');
    expect(unmapped).toMatch(/leadership and mentoring/i);
  });

  it('cleans the role title', () => {
    expect(res.jobAnalysis.roleTitle).toBe('Backend Engineer');
  });

  it('does not create a SQL requirement from PL/SQL or React from React Native', () => {
    const r2 = run(BASE_RESUME, 'Mobile Engineer\n\nRequirements:\n- PL/SQL stored procedures\n- React Native apps');
    expect(reqNames(r2)).toContain('PL/SQL');
    expect(reqNames(r2)).not.toContain('SQL');
    expect(reqNames(r2)).toContain('React Native');
    expect(reqNames(r2)).not.toContain('React');
  });

  it('keeps classic OR parsing working ("Python or Java")', () => {
    const r3 = run(BASE_RESUME, 'Engineer\n\nRequirements:\n- Python or Java');
    const req = r3.jobAnalysis.requiredSkills[0];
    expect(new Set([req.skillId, ...(req.orAlternatives || [])]).has('java')).toBe(true);
  });
});

describe('evidence reaches the right requirement', () => {
  it('a Rust-only candidate satisfies "Go or Rust"', () => {
    const rustResume = BASE_RESUME.replace('Built Go microservices', 'Built Rust microservices').replace('SKILLS\nGo,', 'SKILLS\nRust,');
    const res = run(rustResume, TRICKY_JD);
    const orReq = res.jobAnalysis.requiredSkills.find((r: any) => (r.orAlternatives || []).includes('rust'));
    const orMatch = res.requirementMatches.find((m: any) => m.requirementId === orReq.skillId);
    const orSkill = res.skillResults.find((s: any) => s.skillId === orReq.skillId);
    expect(orSkill.satisfiedBySkillId).toBe('rust');
    expect(orMatch).toBeTruthy();
    expect(['SATISFIED', 'PARTIALLY_SATISFIED']).toContain(orMatch.status);
  });

  it('finds Rust evidence in a plain bullet without special hint words', () => {
    const resume = BASE_RESUME.replace('- Built Go microservices handling 2,000 requests per second for UPI settlement', '- Wrote Rust services for log ingestion');
    const res = run(resume, 'Systems Engineer\n\nRequirements:\n- Rust');
    expect(skill(res, 'Rust')?.found).toBe(true);
  });

  it('parses "Title, Company" headers without inventing an employer', () => {
    const res = run(BASE_RESUME, TRICKY_JD);
    const json = JSON.stringify(res);
    expect(json).not.toContain('Engineering Organization');
    expect(json).not.toMatch(/experience at experience/);
    expect(res.structuredProfile.employment[0].company).toBe('PayQuick');
    expect(res.structuredProfile.employment[0].title).toBe('Software Engineer');
  });

  it('does not claim "production" for evidence without production signals', () => {
    const res = run(BASE_RESUME, TRICKY_JD);
    const docker = res.requirementMatches.find((m: any) => m.canonical === 'Docker');
    expect(docker.explanation).not.toMatch(/verified production experience/i);
  });
});

describe('no invented competencies', () => {
  const RESUME = `Neha Rao
neha@example.com | +91 99887 66554 | Chennai

EXPERIENCE
Analyst, DataWorks (Jun 2022 - Present)
- Stored embeddings in a Pinecone vector database for internal search
- Built Oracle DB reports for the finance team
- No hands-on Kubernetes work; deployments were handled by the platform team

SUMMARY
Currently learning PyTorch through an online course.

EDUCATION
B.Tech, Example University, 2022`;
  const JD = 'Data Engineer\n\nRequirements:\n- Machine Learning\n- Deep Learning\n- Docker\n- PL/SQL';
  const res = run(RESUME, JD);

  it('never credits a skill from a learning-only or unrelated parent', () => {
    expect(skill(res, 'Deep Learning')?.found).toBe(false);
    expect(skill(res, 'PL/SQL')?.found).toBe(false);
    expect(skill(res, 'Machine Learning')?.found).toBe(false);
  });

  it('never fabricates an evidence quote', () => {
    expect(JSON.stringify(res.skillResults)).not.toContain('Demonstrated via parent framework');
  });

  it('does not treat a negated Kubernetes line as demonstrated Kubernetes', () => {
    const docker = res.requirementMatches.find((m: any) => m.canonical === 'Docker');
    expect(docker.status).not.toBe('RELATED_BUT_NOT_EQUIVALENT');
  });

  it('still infers a parent from real evidence (Next.js implies React) with a real quote', () => {
    const r2 = run(
      BASE_RESUME.replace('- Designed PostgreSQL', '- Built a Next.js storefront used by 5,000 shoppers\n- Designed PostgreSQL'),
      'Frontend Engineer\n\nRequirements:\n- React'
    );
    const react = skill(r2, 'React');
    expect(react?.found).toBe(true);
    expect(react.evidence[0].quote).toMatch(/Next\.js/);
  });
});

describe('no-JD mode does not invent requirements', () => {
  const RESUME = `Ravi Kumar
ravi@example.com | +91 98765 43210 | Hyderabad

EXPERIENCE
Backend Developer, Digital Payments Co (Jan 2023 - Present)
- Delivered good results going above targets for the Google Workspace migration project
- Wrote JavaScript utilities and maintained MySQL reports for digital marketing teams

EDUCATION
B.Tech, Example Institute of Technology, 2022

SKILLS
Communication, Excel, JavaScript`;

  it('scores no role-baseline skill as a must-have and credits none from substrings', () => {
    const res = run(RESUME, '');
    const json = JSON.stringify(res);
    expect(json).not.toMatch(/req_evidenced_baseline_req_\d+_go":"experience"/);
    expect(json).not.toMatch(/req_evidenced_baseline_req_\d+_java":"experience"/);
    expect(json).not.toMatch(/"category":"must"[^}]*"sourceSentence":"Role baseline requirement/);
  });
});

describe('metric directionality', () => {
  const cases: Array<[string, 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL']> = [
    ['Reduced API latency from 800ms to 200ms', 'POSITIVE'],
    ['Cut p95 latency by 40%', 'POSITIVE'],
    ['Page load time increased by 2 seconds after the redesign', 'NEGATIVE'],
    ['Reduced customer churn from 12% to 7%', 'POSITIVE'],
    ['Error rate dropped from 5% to 1%', 'POSITIVE'],
    ['Improved throughput by 40%', 'POSITIVE'],
    ['Increased test coverage from 40% to 85%', 'POSITIVE'],
    ['Decreased deployment time from 2 hours to 15 minutes', 'POSITIVE'],
    ['Grew monthly active users from 10K to 45K', 'POSITIVE'],
    ['Reduced crash rate by 60%', 'POSITIVE'],
    ['Lowered AWS bill by Rs 4 lakh per month', 'POSITIVE'],
    ['Brought build time down to 6 minutes from 20 minutes', 'POSITIVE'],
    ['Increased infra cost by 30% to support the launch', 'NEGATIVE'],
    ['Revenue fell by 15% during the migration', 'NEGATIVE'],
    ['Improved conversion rate by 3 percentage points', 'POSITIVE'],
    ['Handled 2,000 requests per second', 'NEUTRAL'],
    ['Reduced memory usage by 512 MB', 'POSITIVE'],
    ['Increased onboarding completion from 55% to 80%', 'POSITIVE'],
    ['Decreased false positives by 25%', 'POSITIVE'],
    ['Increased response time SLA compliance to 99.9%', 'POSITIVE'],
    ['Latency went up from 120ms to 300ms', 'NEGATIVE'],
    ['Saved 10 hours per week of manual work', 'POSITIVE'],
    ['Reduced time-to-hire from 45 days to 30 days', 'POSITIVE'],
    ['Boosted NPS from 32 to 51', 'POSITIVE'],
    ['Reduced bugs reported by customers by 35%', 'POSITIVE'],
  ];
  for (const [text, expected] of cases) {
    it(`${expected}: ${text}`, () => {
      const pols = (extractMetricsFromText(text) as any[]).map((m) => m.polarity);
      if (expected === 'NEUTRAL') {
        expect(pols.every((p) => p !== 'NEGATIVE')).toBe(true);
      } else {
        expect(pols).toContain(expected);
        expect(pols).not.toContain(expected === 'POSITIVE' ? 'NEGATIVE' : 'POSITIVE');
      }
    });
  }
});

describe('tenure and dates', () => {
  const body = '- Built backend services in Java with Spring Boot for billing\n- Wrote Java batch jobs and SQL queries for monthly reports';
  const mk = (header: string) =>
    `Kiran Das\nkiran@example.com | +91 90000 22222 | Kolkata\n\nEXPERIENCE\n${header}\n${body}\n\nEDUCATION\nB.Tech CSE, Example University, 2019\n\nSKILLS\nJava, Spring Boot, SQL`;
  const JD_GENERAL = 'Backend Engineer\n\nRequirements:\n- 3+ years of experience\n- Java\n- SQL';
  const JD_SPECIFIC = 'Backend Engineer\n\nRequirements:\n- 3+ years of experience with Java\n- SQL';

  const formats = [
    'Software Engineer, Acme Pvt Ltd (Jul 2022 - Present)',
    "Software Engineer, Acme Pvt Ltd (Jul'22 - Present)",
    'Software Engineer, Acme Pvt Ltd (Jul 22 - Present)',
    'Software Engineer, Acme Pvt Ltd (07/2022 - Present)',
    'Software Engineer, Acme Pvt Ltd (July 2022 to Till Date)',
    'Software Engineer, Acme Pvt Ltd (2022-07 to Current)',
    'Software Engineer, Acme Pvt Ltd (July 2022 onwards)',
  ];
  for (const f of formats) {
    it(`parses "${f}" as about 4 years 5 months`, () => {
      const res = run(mk(f), JD_GENERAL);
      expect(res.seniorityFit.candidateYears).toBeGreaterThanOrEqual(4.3);
      expect(res.seniorityFit.candidateYears).toBeLessThanOrEqual(4.6);
    });
  }

  it('uses the injected "today", not a frozen date', () => {
    const header = 'Software Engineer, Acme Pvt Ltd (Jul 2022 - Present)';
    const a = run(mk(header), JD_GENERAL, new Date(2026, 11, 1)).seniorityFit.candidateYears;
    const b = run(mk(header), JD_GENERAL, new Date(2027, 11, 1)).seniorityFit.candidateYears;
    expect(b - a).toBeGreaterThan(0.9);
  });

  it('credits "3+ years with Java" from a 4-year role where Java is used in several bullets', () => {
    const res = run(mk('Software Engineer, Acme Pvt Ltd (Jul 2022 - Present)'), JD_SPECIFIC);
    expect(['MEETS_REQUIREMENT', 'EXCEEDS_REQUIREMENT']).toContain(res.seniorityFit.status);
    expect(res.seniorityFit.candidateYears).toBeGreaterThan(3);
    expect(res.seniorityFit.fitExplanation).toMatch(/estimat/i);
  });

  it('stamps the real engine version and the injected date on the scan identity', () => {
    const res = run(BASE_RESUME, TRICKY_JD);
    expect(res.scanIdentity.engineVersion).toBe(res.engineVersion);
    expect(res.scanIdentity.timestamp).toBe(TODAY.toISOString());
  });
});

describe('claim integrity', () => {
  it('flags a summary that claims more years than the dated roles show', () => {
    const resume = `Sam Iyer\nsam@example.com | +91 90000 33333 | Pune\n\nSUMMARY\nSenior engineer with 6+ years of experience in Java.\n\nEXPERIENCE\nSoftware Engineer, Acme Pvt Ltd (Jan 2025 - Present)\n- Built Java services for invoicing\n\nEDUCATION\nB.Tech, Example University, 2024`;
    const res = run(resume, 'Backend Engineer\n\nRequirements:\n- Java');
    const kinds = (res.claimIntegrity?.findings || []).map((f: any) => f.kind);
    expect(kinds).toContain('YEARS_CLAIM_EXCEEDS_DATED_ROLES');
  });

  it('flags leadership claims made only in an internship', () => {
    const resume = `Ana Roy\nana@example.com | +91 90000 44444 | Delhi\n\nEXPERIENCE\nSoftware Engineering Intern, Acme Pvt Ltd (Jan 2025 - Jun 2025)\n- Led a team of 12 engineers to rebuild the billing platform\n\nEDUCATION\nB.Tech, Example University, 2025`;
    const res = run(resume, 'Backend Engineer\n\nRequirements:\n- Java');
    const kinds = (res.claimIntegrity?.findings || []).map((f: any) => f.kind);
    expect(kinds).toContain('LEADERSHIP_CLAIM_IN_INTERNSHIP');
  });

  it('recognises British spellings as strong verbs', () => {
    expect(analyzeBullet('Containerised the payment services with Docker for 3 teams').hasStrongVerb).toBe(true);
    expect(analyzeBullet('Optimised SQL queries, cutting report time by 50%').hasStrongVerb).toBe(true);
  });
});
