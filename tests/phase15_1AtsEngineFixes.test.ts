import { describe, it, expect } from 'vitest';
import { analyzeJobDescription } from '../src/features/ats/engine/jdAnalyzer';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { extractClausePolarities } from '../src/features/ats/engine/statementExtractor';
import { extractMetricsFromText } from '../src/features/ats/engine/metricExtractor';

describe('Phase 15.1 — Workstream A: Preferred Qualification Header Classification', () => {
  const NICE_HEADINGS = [
    'Preferred Qualifications:',
    'Desired Qualifications:',
    'Nice to Have:',
    'Bonus Skills',
    'Desirable Skills:',
  ];

  const MUST_HEADINGS = [
    'Required Qualifications:',
    'Minimum Qualifications:',
    'Must-Have Skills:',
    'Essential Requirements:',
  ];

  for (const heading of NICE_HEADINGS) {
    it(`classifies "${heading}" items as NICE rather than MUST`, () => {
      const jd = `Backend Engineer\n${heading}\n- Python\n- PostgreSQL\n- Docker`;
      const parsed = analyzeJobDescription(jd);
      expect(parsed.requiredSkills.length).toBeGreaterThanOrEqual(3);
      for (const s of parsed.requiredSkills) {
        expect(s.required).toBe('nice');
      }
    });
  }

  for (const heading of MUST_HEADINGS) {
    it(`preserves "${heading}" items as MUST`, () => {
      const jd = `Backend Engineer\n${heading}\n- Python\n- PostgreSQL`;
      const parsed = analyzeJobDescription(jd);
      expect(parsed.requiredSkills.length).toBeGreaterThanOrEqual(2);
      for (const s of parsed.requiredSkills) {
        expect(s.required).toBe('must');
      }
    });
  }

  it('transitions cleanly from Required Qualifications to Preferred Qualifications and back', () => {
    const jd = `Backend Engineer
Required Qualifications:
- Python
Preferred Qualifications:
- Docker
- Redis
Essential Requirements:
- PostgreSQL`;
    const parsed = analyzeJobDescription(jd);
    const byId = new Map(parsed.requiredSkills.map((s) => [s.skillId, s.required]));
    expect(byId.get('python')).toBe('must');
    expect(byId.get('docker')).toBe('nice');
    expect(byId.get('redis')).toBe('nice');
    expect(byId.get('postgresql')).toBe('must');
  });

  it('Phase 15.0 2C regression: Preferred Qualifications sets 0 must-haves in runAtsEngine', () => {
    const resume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Education
B.Tech Computer Science, NIT, 2024
Projects
Personal Project: API Service
- Built Python and PostgreSQL services in Docker.
Skills
Python, PostgreSQL, Docker, Git`;
    const jd = `Backend Engineer\nPreferred Qualifications:\n- Python\n- PostgreSQL\n- Docker`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.result.jdState).toBe('preferred_only');
    expect(res.result.skillResults.every((s) => s.required === 'nice')).toBe(true);
    expect(res.result.mustHavesMet).toBe('0/0');
  });
});

describe('Phase 15.1 — Workstream B: Project Provenance, Citation Separation & Must vs Production', () => {
  const makeOriginResume = (sectionBlock: string) => `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Software engineer focused on reliable backend and cloud systems with automated testing and documentation.
Education
B.Tech Computer Science, NIT, 2024
${sectionBlock}
Skills
Python, PostgreSQL, Docker, Git`;

  const JD_BASIC = 'Backend Engineer\nRequired Qualifications:\n- Python\n- PostgreSQL\n- Docker';

  const ORIGINS: Array<{ label: string; block: string; expectedProvenance: string }> = [
    {
      label: 'Professional Experience',
      block: 'Experience\nBackend Engineer, Acme (Jan 2024 - Jan 2026)\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'PROFESSIONAL_EXPERIENCE',
    },
    {
      label: 'Internship',
      block: 'Experience\nSoftware Engineering Intern, Acme (May 2023 - Aug 2023)\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'INTERNSHIP',
    },
    {
      label: 'Personal Project',
      block: 'Projects\nPersonal Project: Data Pipeline\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'PERSONAL_PROJECT',
    },
    {
      label: 'Academic Project',
      block: 'Projects\nAcademic Capstone Coursework Project: Data Pipeline\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'ACADEMIC_PROJECT',
    },
    {
      label: 'Hackathon',
      block: 'Projects\nHackathon Project (ETHIndia): Data Pipeline\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'HACKATHON',
    },
    {
      label: 'Open Source',
      block: 'Projects\nOpen Source Contributor (Apache): Data Pipeline\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'OPEN_SOURCE',
    },
    {
      label: 'Client Project',
      block: 'Projects\nClient Freelance Project: Data Pipeline\n- Built Python and PostgreSQL services deployed in Docker handling 2,000 req/s.',
      expectedProvenance: 'CLIENT_PROJECT',
    },
  ];

  for (const o of ORIGINS) {
    it(`preserves ${o.label} provenance (${o.expectedProvenance}) without collapsing to SKILLS_SECTION`, () => {
      const res = runAtsEngine(makeOriginResume(o.block), JD_BASIC);
      expect(res.success).toBe(true);
      if (!res.success) return;

      expect(res.result.mustHavesMet).toBe('3/3');
      for (const sr of res.result.skillResults) {
        expect(sr.provenance).toBe(o.expectedProvenance);
        expect(sr.provenance).not.toBe('SKILLS_SECTION');
        expect(sr.attribution).toBe('DIRECT_IMPLEMENTATION');
        expect(sr.citationValidity).toBe('VERIFIED_EXACT');
        expect(sr.matchResult?.status).toBe('SATISFIED');
      }
    });
  }

  it('keeps citationValidity VERIFIED_EXACT even when prototype personal project only partially supports explicit production JD', () => {
    const protoResume = makeOriginResume(
      'Projects\nPersonal Project: API Service\n- Built Python and PostgreSQL prototype services in Docker.'
    );
    const prodJd = 'Senior Backend Engineer\nRequired Qualifications:\n- 4+ years of production Python\n- Production PostgreSQL\n- Production Docker';
    const res = runAtsEngine(protoResume, prodJd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    for (const sr of res.result.skillResults) {
      expect(sr.provenance).toBe('PERSONAL_PROJECT');
      expect(sr.citationValidity).toBe('VERIFIED_EXACT');
      expect(sr.matchResult?.status).toBe('PARTIALLY_SATISFIED');
      expect(sr.claimSupport).toBe('PARTIALLY_SUPPORTED');
    }
  });
});

describe('Phase 15.1 — Workstream C: Operational Investigation Polarity', () => {
  it('treats operational troubleshooting/investigation as POSITIVE_USAGE rather than EVALUATION_ONLY', () => {
    const clauses1 = extractClausePolarities('Investigated Linux kernel issues and tuned sysctl parameters.');
    const clauses2 = extractClausePolarities('Investigated Linux kernel issues.');
    const clauses3 = extractClausePolarities('Troubleshot DNS and resolved server outages.');
    expect(clauses1[0]?.negationSentiment).toBe('POSITIVE_USAGE');
    expect(clauses2[0]?.negationSentiment).toBe('POSITIVE_USAGE');
    expect(clauses3[0]?.negationSentiment).toBe('POSITIVE_USAGE');

    const resume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Site reliability engineer experienced in Linux kernel tuning, DNS, and production incident response.
Education
B.Tech Computer Science, NIT, 2022
Experience
Site Reliability Engineer | Acme Corp | 2022 - 2024
- Investigated Linux kernel issues and tuned sysctl parameters.
- Troubleshot DNS and resolved server outages.
Skills
Linux, DNS, Bash, Docker`;
    const jd = `Site Reliability Engineer\nRequired Qualifications:\n- Linux\n- DNS`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;
    for (const sr of res.result.skillResults) {
      expect(sr.matchResult?.status).toBe('SATISFIED');
      expect(sr.claimSupport).not.toBe('CONTRADICTED');
    }
  });

  it('preserves EVALUATION_ONLY for technology evaluation without adoption', () => {
    const clauses = extractClausePolarities('Evaluated Kafka for event streaming but selected RabbitMQ for production.');
    const kafkaClause = clauses.find((c) => /kafka/i.test(c.text));
    const rabbitClause = clauses.find((c) => /rabbitmq/i.test(c.text));
    expect(kafkaClause?.negationSentiment).toBe('EVALUATION_ONLY');
    expect(rabbitClause?.negationSentiment).toBe('POSITIVE_USAGE');
  });

  it('preserves NEGATED_USAGE for investigated without adopting', () => {
    const clauses = extractClausePolarities('Investigated GraphQL for internal APIs without adopting it.');
    const gqlClause = clauses.find((c) => /without adopting/i.test(c.text) || /graphql/i.test(c.text));
    expect(clauses.some((c) => c.negationSentiment === 'NEGATED_USAGE')).toBe(true);
    expect(gqlClause).toBeDefined();
  });
});

describe('Phase 15.1 — Workstream D: Noun-Phrase Percentage Delta Extraction', () => {
  const POSITIVE_REDUCTIONS = [
    'Achieved 30% reduction in reporting preparation time across monthly executive dashboards.',
    'Delivered 25% reduction in turnaround time for customer onboarding.',
    'Engineered 40% reduction in query latency using composite PostgreSQL indexes.',
    'Automated pipeline resulting in 20% reduction in processing time.',
  ];

  for (const bullet of POSITIVE_REDUCTIONS) {
    it(`extracts "${bullet.slice(0, 48)}..." as POSITIVE improvement`, () => {
      const metrics = extractMetricsFromText(bullet);
      expect(metrics.length).toBeGreaterThanOrEqual(1);
      expect(metrics[0].unit).toBe('%');
      expect(metrics[0].polarity).toBe('POSITIVE');
      expect(metrics[0].claimSupport).toBe('SUPPORTED');
    });
  }

  it('keeps "15% increase in error rate" as NEGATIVE polarity', () => {
    const metrics = extractMetricsFromText('Observed 15% increase in error rate during peak load.');
    expect(metrics.length).toBe(1);
    expect(metrics[0].value).toBe(15);
    expect(metrics[0].unit).toBe('%');
    expect(metrics[0].polarity).toBe('NEGATIVE');
  });
});

describe('Phase 15.1 — Workstream E: Taxonomy & Alias Collision Corrections', () => {
  it('maps CRM to crm_platforms instead of seo_growth', () => {
    const jd = `Business Analyst\nRequired Qualifications:\n- CRM\n- SQL`;
    const parsed = analyzeJobDescription(jd);
    const ids = parsed.requiredSkills.map((s) => s.skillId);
    expect(ids).toContain('crm_platforms');
    expect(ids).not.toContain('seo_growth');
  });

  it('separates Vulnerability Assessment from Penetration Testing and removes duplicate Penetration Testing from owasp_appsec', () => {
    const jd = `SOC Analyst\nRequired Qualifications:\n- Vulnerability Assessment\n- Penetration Testing`;
    const parsed = analyzeJobDescription(jd);
    const ids = parsed.requiredSkills.map((s) => s.skillId);
    expect(ids).toContain('vulnerability_management');
    expect(ids).toContain('penetration_testing');
    expect(ids).not.toContain('owasp_appsec');
    expect(ids.filter((id) => id === 'penetration_testing').length).toBe(1);
  });

  it('does not collide Docker Compose with Jetpack Compose', () => {
    const jd = `Backend Engineer\nRequired Qualifications:\n- Docker Compose`;
    const parsed = analyzeJobDescription(jd);
    const ids = parsed.requiredSkills.map((s) => s.skillId);
    expect(ids).toContain('docker_compose');
    expect(ids).not.toContain('jetpack_compose');
  });

  it('models Selenium / Browser E2E Automation as supporting Automated Testing & QA', () => {
    const resume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
QA automation engineer building end-to-end browser test suites and CI regression pipelines.
Education
B.Tech Computer Science, NIT, 2022
Experience
QA Automation Engineer | Acme Corp | 2022 - 2024
- Built automated regression suites using Selenium WebDriver and Playwright in CI.
Skills
Selenium, Playwright, Automated Testing`;
    const jd = `QA Automation Engineer\nRequired Qualifications:\n- Automated Testing & QA\n- Selenium`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;
    const sel = res.result.skillResults.find((s) => s.skillId === 'selenium' || s.skillId === 'browser_e2e_testing');
    expect(sel?.matchResult?.status).toBe('SATISFIED');
  });
});

describe('Phase 15.1 — Workstream F: Scoring Design Corrections', () => {
  it('gives 1 substantial JD-relevant quantified project a higher projectsAndOss score than 2 trivial unrelated projects', () => {
    const substantialResume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Backend engineer focused on Python, PostgreSQL, and Docker systems.
Education
B.Tech Computer Science, NIT, 2024
Projects
Personal Project: Distributed Task Queue
- Built a Python and PostgreSQL task queue service deployed with Docker.
- Reduced job processing latency by 40% using connection pooling and indexed queries.
- Implemented automated retry policies and dead-letter queues with Prometheus metrics.
Skills
Python, PostgreSQL, Docker`;

    const trivialTwoResume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Backend engineer focused on Python, PostgreSQL, and Docker systems.
Education
B.Tech Computer Science, NIT, 2024
Projects
Personal Project: Static Portfolio Page
- Created a basic HTML page with CSS styling.
Personal Project: Calculator Script
- Wrote a simple CLI calculator script.
Skills
Python, PostgreSQL, Docker`;

    const jd = `Backend Engineer\nRequired Qualifications:\n- Python\n- PostgreSQL\n- Docker`;
    const resSub = runAtsEngine(substantialResume, jd);
    const resTriv = runAtsEngine(trivialTwoResume, jd);
    expect(resSub.success).toBe(true);
    expect(resTriv.success).toBe(true);
    if (!resSub.success || !resTriv.success) return;

    expect(resSub.result.subscores.projectsAndOss).toBeGreaterThan(
      resTriv.result.subscores.projectsAndOss
    );
  });

  it('prevents duplicate identical projects from inflating projectsAndOss', () => {
    const oneProjResume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Software engineer building web tools.
Education
B.Tech Computer Science, NIT, 2024
Projects
Personal Project: Static Notes App
- Built a simple notes app.
Skills
Python`;

    const dupProjResume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Software engineer building web tools.
Education
B.Tech Computer Science, NIT, 2024
Projects
Personal Project: Static Notes App
- Built a simple notes app.
Personal Project: Static Notes App
- Built a simple notes app.
Skills
Python`;

    const jd = `Backend Engineer\nRequired Qualifications:\n- Python`;
    const r1 = runAtsEngine(oneProjResume, jd);
    const r2 = runAtsEngine(dupProjResume, jd);
    expect(r1.success && r2.success).toBe(true);
    if (!r1.success || !r2.success) return;
    expect(r2.result.subscores.projectsAndOss).toBe(r1.result.subscores.projectsAndOss);
  });

  it('separates mustHaveCoverage from nice-to-have skills', () => {
    const resume = `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Backend engineer experienced in Python and PostgreSQL.
Education
B.Tech Computer Science, NIT, 2022
Experience
Backend Engineer | Acme Corp | 2022 - 2024
- Built backend APIs in Python with PostgreSQL.
Skills
Python, PostgreSQL`;

    const jd = `Backend Engineer
Required Qualifications:
- Python
- PostgreSQL
Preferred Qualifications:
- Kubernetes
- Terraform
- GraphQL`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.result.mustHavesMet).toBe('2/2');
    expect(res.result.subscores.mustHaveCoverage).toBe(30);
  });
});
