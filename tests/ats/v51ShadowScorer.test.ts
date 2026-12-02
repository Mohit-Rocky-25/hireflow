// ============================================================
// HireFlow V5.1 — Phases 7 & 8: Shadow Scorer Benchmark,
// Domain Rubrics, Property/Metamorphic & Calibration Suite
// ============================================================

import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import {
  runV51Evaluation,
  computeV51ShadowScore,
  reconcileShadowScoreTrace,
  classifyJdScoringProfile,
  ingestSourceDocument,
  buildCanonicalJdLedger,
  computeJdRelativeExperienceAttribution,
} from '../../src/features/ats/v51';

const BACKEND_JD = `
Senior Backend Software Engineer
Required Qualifications:
- 4+ years of professional backend engineering experience
- Strong proficiency in Python or Java
- Experience with PostgreSQL or MySQL
- Docker and Redis
- Automated unit testing and API testing
Preferred Qualifications:
- Kubernetes
- Microservices architecture
`;

const STRONG_DIRECT_RESUME = `
Aarav Sharma
aarav@example.com | +91 98765 00001
Experience
Senior Backend Engineer | FinCore | 2021 - 2025
- Architected Python and FastAPI payment services handling 12k RPS, cutting p99 latency from 180ms to 65ms (64% reduction).
- Designed PostgreSQL partitioning and Redis read-through caching with stampede protection.
- Built automated unit testing and API testing suites in Pytest, achieving 91% coverage in Dockerized CI/CD.
Skills
Python, FastAPI, PostgreSQL, Redis, Docker, Pytest, Kubernetes
`;

const KEYWORD_HEAVY_RESUME = `
Riya Verma
riya@example.com | +91 98765 00002 | Bengaluru, India
Summary
Aspiring Backend Software Engineer seeking challenging opportunities in software development and cloud engineering.
Skills
Python, Java, PostgreSQL, MySQL, Docker, Redis, Kubernetes, Microservices, Pytest, JUnit, AWS, Kafka, Terraform, Linux, Git
`;

const STRONG_PROJECT_FRESHER_RESUME = `
Kabir Nair
kabir@example.com
Projects
Distributed Rate Limiter & Ledger
- Engineered a multi-component rate limiter in Python with Redis caching, PostgreSQL persistence, and automated Pytest unit testing and API testing suites.
- Implemented Docker packaging and CI/CD verification pipeline.
Skills
Python, Redis, PostgreSQL, Docker, Pytest
`;

describe('Phase 7: Shadow Scorer — Domains, Seniority, S30–S34 & Personas', () => {
  it('Separates jd_seniority_profile from jd_domain_profile (Senior Research Scientist)', () => {
    const jdSrc = ingestSourceDocument(
      'Senior Research Scientist\nRequired:\n- 5+ years of experience in machine learning and PyTorch\n- Deep learning research and NeurIPS publications',
      { documentKind: 'jd' }
    );
    const ledger = buildCanonicalJdLedger(jdSrc);
    const profile = classifyJdScoringProfile(jdSrc, ledger);
    expect(profile.jd_seniority_profile).toBe('senior');
    expect(profile.jd_domain_profile).toBe('ai_research');
    expect(profile.explicit_mandatory_months).toBe(60);
  });

  it('Evaluates all 8 domain profiles without inventing requirements', () => {
    const domains: Array<[string, string]> = [
      ['Backend Software Engineer\nRequired:\n- Python', 'software_engineering'],
      ['Cybersecurity Analyst\nRequired:\n- SIEM and Incident Response', 'cybersecurity'],
      ['Data Analyst\nRequired:\n- SQL and Tableau', 'data_analytics'],
      ['AI Research Scientist\nRequired:\n- PyTorch and NLP', 'ai_research'],
      ['Financial Analyst\nRequired:\n- Valuation and Reconciliation', 'finance'],
      ['Operations Manager\nRequired:\n- Supply Chain and SOP', 'operations'],
      ['Business Analyst\nRequired:\n- Stakeholder Roadmap and KPI', 'business'],
      ['Mechanical CAD Specialist\nRequired:\n- SolidWorks', 'other_validated'],
    ];
    for (const [jdText, expectedDomain] of domains) {
      const src = ingestSourceDocument(jdText, { documentKind: 'jd' });
      const ledger = buildCanonicalJdLedger(src);
      const profile = classifyJdScoringProfile(src, ledger);
      expect(profile.jd_domain_profile).toBe(expectedDomain);
    }
  });

  it('S32: Parent with zero validated children does not divide by zero or penalize candidate', () => {
    const jd = 'Backend Engineer\nRequired:\n- Python\n- Emerging Paradigms:\n  - Quantum state verification';
    const res = runV51Evaluation({ jdText: jd, resumeText: STRONG_DIRECT_RESUME });
    expect(res.shadowScore.blocked).toBe(false);
    expect(res.shadowScore.model_b.final_score).not.toBeNull();
    expect(Number.isFinite(res.shadowScore.model_b.pillar_scores.requirement_coverage!)).toBe(true);
  });

  it('S24/S33: Unrelated 5-year retail candidate gets 0 Experience Fit without invented scope credit', () => {
    const unrelatedResume = `
Samir Patel
samir@example.com
Experience
Retail Store Manager | MegaMart | 2020 - 2025
- Managed store inventory and customer checkout shifts.
Skills
Customer Service, Scheduling
`;
    const res = runV51Evaluation({ jdText: BACKEND_JD, resumeText: unrelatedResume });
    expect(res.shadowScore.model_b.pillar_scores.experience_fit).toBe(0);
    expect(res.shadowScore.reconciliation_passed).toBe(true);
  });

  it('S20: Unreadable / corrupted resume produces INCOMPLETE confidence and null score (never 0 merit)', () => {
    const res = runV51Evaluation({
      jdText: BACKEND_JD,
      resumeText: '1 0 obj << /Type /Page /FontDescriptor >> endobj endstream',
    });
    expect(res.shadowScore.document_integrity.readability_state).toBe('UNREADABLE');
    expect(res.shadowScore.evaluation_confidence).toBe('INCOMPLETE');
    expect(res.shadowScore.model_b.final_score).toBeNull();
  });

  it('S22: Generic skill in personal project receives 1.0 requirement satisfaction when JD does not require production', () => {
    const genericJd = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL\n- Redis\n- Docker';
    const res = runV51Evaluation({ jdText: genericJd, resumeText: STRONG_PROJECT_FRESHER_RESUME });
    expect(res.shadowScore.model_b.pillar_scores.requirement_coverage).toBe(100);
  });

  it('Persona ranking & calibration summary: Strong Direct > Keyword-Heavy Weak', () => {
    const direct = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const keywordHeavy = runV51Evaluation({ jdText: BACKEND_JD, resumeText: KEYWORD_HEAVY_RESUME });
    const fresherProj = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_PROJECT_FRESHER_RESUME });

    console.log('=== PHASE 8 CALIBRATION SNAPSHOT ===');
    for (const [label, r] of [
      ['Strong Direct', direct],
      ['Keyword-Heavy', keywordHeavy],
      ['Strong Project Fresher', fresherProj],
    ] as const) {
      console.log(
        `${label}: ModelA=${r.shadowScore.model_a.final_score}, ModelB=${r.shadowScore.model_b.final_score}, Conf=${r.shadowScore.evaluation_confidence}, Req=${r.shadowScore.model_b.pillar_scores.requirement_coverage}, Ev=${r.shadowScore.model_b.pillar_scores.evidence_quality}, Proj=${r.shadowScore.model_b.pillar_scores.project_readiness}, Exp=${r.shadowScore.model_b.pillar_scores.experience_fit}`
      );
    }

    expect(direct.shadowScore.model_b.final_score!).toBeGreaterThan(
      keywordHeavy.shadowScore.model_b.final_score!
    );
    expect(fresherProj.shadowScore.model_b.pillar_scores.evidence_quality!).toBeGreaterThan(
      keywordHeavy.shadowScore.model_b.pillar_scores.evidence_quality!
    );
  });
});

describe('Phase 7.8: Mandatory Property & Metamorphic Tests', () => {
  it('Idempotence: identical inputs produce byte-identical Model A & Model B results', () => {
    const r1 = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const r2 = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    expect(JSON.stringify(r1.shadowScore)).toBe(JSON.stringify(r2.shadowScore));
  });

  it('JD-weight invariance: fresher and 5-yr candidate on same JD receive identical weights', () => {
    const rFresher = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_PROJECT_FRESHER_RESUME });
    const rSenior = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    expect(rFresher.shadowScore.model_a.weights).toEqual(rSenior.shadowScore.model_a.weights);
    expect(rFresher.shadowScore.model_b.exact_merit_ratios).toEqual(rSenior.shadowScore.model_b.exact_merit_ratios);
  });

  it('Duplicate invariance: repeating a section or metric does NOT increase Model B score', () => {
    const base = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const duplicated = runV51Evaluation({
      jdText: BACKEND_JD,
      resumeText: `${STRONG_DIRECT_RESUME}\n\nProjects\nDuplicate Payment Service\n- Architected Python and FastAPI payment services handling 12k RPS, cutting p99 latency from 180ms to 65ms (64% reduction).`,
    });
    expect(duplicated.shadowScore.model_b.final_score!).toBeLessThanOrEqual(
      base.shadowScore.model_b.final_score!
    );
  });

  it('Unrelated-content invariance: adding unrelated hobbies/club bullets does NOT lower Evidence Quality or Project Readiness', () => {
    const base = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const withHobbies = runV51Evaluation({
      jdText: BACKEND_JD,
      resumeText: `${STRONG_DIRECT_RESUME}\n\nActivities\n- Organized college chess club tournaments.\n- Volunteered at local marathon.`,
    });
    expect(withHobbies.shadowScore.model_b.pillar_scores.evidence_quality).toBe(
      base.shadowScore.model_b.pillar_scores.evidence_quality
    );
    expect(withHobbies.shadowScore.model_b.pillar_scores.project_readiness).toBe(
      base.shadowScore.model_b.pillar_scores.project_readiness
    );
  });

  it('Redaction invariance: removing contact details (blind resume) does NOT lower Model B merit', () => {
    const base = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const blind = runV51Evaluation({
      jdText: BACKEND_JD,
      resumeText: STRONG_DIRECT_RESUME.replace('aarav@example.com | +91 98765 00001', ''),
    });
    expect(blind.shadowScore.model_b.final_score).toBe(base.shadowScore.model_b.final_score);
  });

  it('Scoring isolation: enabling vs disabling V5.1 shadow leaves V5 score, subscores & reportState byte-identical', () => {
    const on = runAtsWithShadowDiagnostics(STRONG_DIRECT_RESUME, BACKEND_JD);
    const off = runAtsEngine(STRONG_DIRECT_RESUME, BACKEND_JD);
    expect(on.v5Response.success).toBe(true);
    expect(off.success).toBe(true);
    if (!on.v5Response.success || !off.success) return;

    expect(on.shadow.status).toBe('SUCCEEDED');
    expect('v51Audit' in on.v5Response.result).toBe(false);
    expect('v51Audit' in off.result).toBe(false);
    expect(on.v5Response.result.score).toBe(off.result.score);
    expect(on.v5Response.result.subscores).toEqual(off.result.subscores);
    expect(JSON.stringify(on.v5Response.result.reportState)).toBe(JSON.stringify(off.result.reportState));
  });
});

describe('P1.4.1 Audit: Atomic Facets, Trace Reconciliation Mutations, Work-Units & Adjacent Tech', () => {
  it('Part 1 & 6: Populates atomic_facets and fails reconcileShadowScoreTrace on duplicate, removed, altered, or cross-pillar facet', () => {
    const res = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const s = res.shadowScore;

    expect(s.atomic_facets.length).toBeGreaterThan(0);
    expect(s.reconciliation_passed).toBe(true);
    expect(s.reconciliation_delta).toBe(0);
    for (const tr of s.score_trace) {
      expect(tr.atomic_facet_id).toBeTruthy();
    }

    // 1. Duplicate contribution
    const dupMut = structuredClone(s);
    dupMut.score_trace.push({ ...dupMut.score_trace[0], contribution_id: 'dup_1' });
    const rDup = reconcileShadowScoreTrace(dupMut);
    expect(rDup.passed).toBe(false);
    expect(rDup.violations.length).toBeGreaterThan(0);

    // 2. Remove contribution
    const remMut = structuredClone(s);
    remMut.score_trace = remMut.score_trace.filter(t => t.pillar_id !== 'project_readiness');
    const rRem = reconcileShadowScoreTrace(remMut);
    expect(rRem.passed).toBe(false);

    // 3. Alter contribution amount
    const altMut = structuredClone(s);
    const reqItem = altMut.score_trace.find(t => t.pillar_id === 'requirement_coverage')!;
    reqItem.raw_contribution = reqItem.raw_contribution === 1 ? 0 : 1;
    const rAlt = reconcileShadowScoreTrace(altMut);
    expect(rAlt.passed).toBe(false);

    // 4. Assign one atomic_facet_id to two merit pillars
    const crossMut = structuredClone(s);
    const evItem = crossMut.score_trace.find(t => t.pillar_id === 'evidence_quality')!;
    const firstReqFacet = crossMut.score_trace.find(t => t.pillar_id === 'requirement_coverage')!.atomic_facet_id;
    evItem.atomic_facet_id = firstReqFacet;
    const rCross = reconcileShadowScoreTrace(crossMut);
    expect(rCross.passed).toBe(false);
    expect(rCross.violations.some(v => v.includes('multiple pillars'))).toBe(true);
  });

  it('Part 3: Two different projects with same title & no dates are NOT merged; copied project is deduplicated', () => {
    const twoSameTitleResume = `
Alex Kim
alex@example.com
Projects
Analytics Engine
- Built Python ETL pipeline for clickstream events.
Analytics Engine
- Built Rust WebSocket server for low-latency chat.
Skills
Python, Rust
`;
    const res = runV51Evaluation({ jdText: 'Backend Engineer\nRequired:\n- Python\n- Rust', resumeText: twoSameTitleResume });
    const projUnits = res.shadowScore.work_units.filter(u => u.title === 'Analytics Engine');
    expect(projUnits.length).toBe(2);
    expect(projUnits[0].unit_id).not.toBe(projUnits[1].unit_id);
    expect(projUnits.every(u => !u.is_duplicate_work_unit)).toBe(true);
  });

  it('Part 4: Adjacent Technical Experience rejects retail POS/Excel/inventory-system while crediting SQL/IT/Ops scripting', () => {
    const cases: Array<[string, string, boolean]> = [
      ['Retail Store Manager | MegaMart | 2020 - 2025\n- Operated POS terminal and Excel shift schedules.', 'Retail POS/Excel', false],
      ['Retail Inventory Manager | ShopCo | 2020 - 2025\n- Tracked stock using store inventory system.', 'Retail inventory system', false],
      ['Business Analyst | FinCo | 2021 - 2025\n- Wrote SQL queries and reporting dashboards.', 'Business Analyst SQL', true],
      ['IT Support Specialist | TechCorp | 2021 - 2025\n- Wrote Python and Bash automation scripts for ticket triage.', 'IT Support scripting', true],
      ['Operations Engineer | CloudOps | 2021 - 2025\n- Maintained Prometheus monitoring workflows and Linux servers.', 'Ops monitoring', true],
    ];

    for (const [expBlock, label, expectCredit] of cases) {
      const r = runV51Evaluation({
        jdText: BACKEND_JD,
        resumeText: `Test User\ntest@example.com\nExperience\n${expBlock}\nSkills\nPython`,
      });
      const expFit = r.shadowScore.model_b.pillar_scores.experience_fit!;
      if (expectCredit) {
        expect(expFit, `${label} should earn > 0 Experience Fit`).toBeGreaterThan(0);
      } else {
        expect(expFit, `${label} must earn 0 Experience Fit`).toBe(0);
      }
    }
  });

  it('Part 5: Inspects PROVISIONAL root cause on BACKEND_JD across all 3 personas (identical JD hash & completeness)', () => {
    const r1 = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const r2 = runV51Evaluation({ jdText: BACKEND_JD, resumeText: KEYWORD_HEAVY_RESUME });
    const r3 = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_PROJECT_FRESHER_RESUME });

    expect(r1.jdSource.documentHash).toBe(r2.jdSource.documentHash);
    expect(r2.jdSource.documentHash).toBe(r3.jdSource.documentHash);
    expect(r1.shadowScore.jd_scoring_profile).toEqual(r2.shadowScore.jd_scoring_profile);
    expect(r1.shadowScore.requirement_completeness).toBe(r2.shadowScore.requirement_completeness);

    const unres = r1.jdLedger.requirements
      .filter(r => r.validation_status === 'NEEDS_REVIEW' || r.validation_status === 'AMBIGUOUS')
      .map(r => `${r.requirement_id}:${r.raw_skill_phrase}(${r.validation_status})`);
    console.log('=== PART 5 PROVISIONAL DIAGNOSTIC ===');
    console.log(
      `jdHash=${r1.jdSource.documentHash}, profile=${r1.shadowScore.jd_scoring_profile.profile_id}, completeness=${r1.shadowScore.requirement_completeness}, unresCount=${r1.shadowScore.unresolved_score_relevant_count}, unres=${JSON.stringify(unres)}, conf=${r1.shadowScore.evaluation_confidence}, docIntegrity=${r1.shadowScore.document_integrity.readability_state}`
    );
    // After R01 fix, "4+ years of professional backend engineering experience" is VALIDATED EXPERIENCE -> COMPLETE!
    expect(r1.shadowScore.evaluation_confidence).toBe('COMPLETE');
    expect(r1.shadowScore.unresolved_score_relevant_count).toBe(0);
  });
});

describe('P1.4.2 Validation: R01 Duration, R02 Metric Isolation, R03 Adjacent Tenure & R04 Full Invariance', () => {
  it('R01: Recognizes all 8 valid multi-word experience duration constructions and handles false positives', () => {
    const validPhrases = [
      '4+ years of professional backend engineering experience',
      'Minimum 3 years of relevant work experience',
      'At least 5 years of hands-on cybersecurity experience',
      '2 years of experience in financial analysis',
      '3–5 years of progressively responsible engineering experience',
      '6 years working in distributed systems',
      'Experience with backend development for at least 4 years',
      'A minimum of 24 months of relevant professional experience',
    ];
    for (const phrase of validPhrases) {
      const src = ingestSourceDocument(`Backend Engineer\nRequired:\n- ${phrase}\n- Python`, { documentKind: 'jd' });
      const ledger = buildCanonicalJdLedger(src);
      const profile = classifyJdScoringProfile(src, ledger);
      const expReq = ledger.requirements.find(r => r.requirement_category === 'EXPERIENCE');
      expect(expReq, `Expected EXPERIENCE requirement for "${phrase}"`).toBeDefined();
      expect(expReq?.validation_status).toBe('VALIDATED');
      expect(profile.explicit_mandatory_months).toBeGreaterThanOrEqual(24);
    }

    // False-positive & ambiguous checks
    const fpJd = ingestSourceDocument(
      `Backend Engineer\nAbout Us:\n- Over 4+ years of building cloud platforms\nRequired:\n- Python\n- Degree completed within 4 years\n- 4 years of combined education and professional experience\nPreferred:\n- 4 years of Python experience preferred`,
      { documentKind: 'jd' }
    );
    const fpLedger = buildCanonicalJdLedger(fpJd);
    const fpProfile = classifyJdScoringProfile(fpJd, fpLedger);
    expect(fpProfile.explicit_mandatory_months).toBeNull();
    const ambigExp = fpLedger.requirements.find(r => r.source_quote.includes('combined education'));
    expect(ambigExp?.validation_status).toBe('AMBIGUOUS');
  });

  it('R02: Cross-evaluation metric isolation and unit/outcome preservation', () => {
    const rA = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    const rB = runV51Evaluation({ jdText: BACKEND_JD, resumeText: STRONG_DIRECT_RESUME });
    // Independent evaluations do NOT suppress each other
    expect(rA.shadowScore.model_b.pillar_scores.evidence_quality).toBe(
      rB.shadowScore.model_b.pillar_scores.evidence_quality
    );
    // Distinct outcomes with same percentage ("50%") or different units ("100ms" vs "100s") are preserved
    const twoOutcomesResume = `
Aarav Sharma
aarav@example.com
Experience
Senior Backend Engineer | FinCore | 2021 - 2025
- Optimized Python API latency from 200ms to 100ms (50% reduction).
- Reduced Redis memory footprint by 50% across 100s batch jobs.
Skills
Python, Redis
`;
    const evalTwo = runV51Evaluation({ jdText: 'Backend Engineer\nRequired:\n- Python\n- Redis', resumeText: twoOutcomesResume });
    const nonDup = evalTwo.metricLedger.filter(m => m.duplicate_reference === null);
    expect(nonDup.length).toBeGreaterThanOrEqual(2);
  });

  it('R03: Cases A–H adjacent/partial technical experience attribution (no single-bullet inflation)', () => {
    const cases: Array<{ label: string; exp: string; expectAdj: 'zero' | 'positive' | 'rel_positive' }> = [
      { label: 'A: Retail mgr POS+Excel', exp: 'Retail Store Manager | MegaMart | 2020 - 2025\n- Operated POS terminal.\n- Managed Excel schedules.', expectAdj: 'zero' },
      { label: 'B: Inventory mgr', exp: 'Inventory Manager | ShopCo | 2020 - 2025\n- Used store inventory software.', expectAdj: 'zero' },
      { label: 'C: 5yr Retail mgr w/ 1 Excel script', exp: 'Retail Store Manager | MegaMart | 2020 - 2025\n- Managed 12 cashiers.\n- Handled store inventory.\n- Scheduled shifts.\n- Wrote one Excel automation script.', expectAdj: 'zero' },
      { label: 'D: Business analyst SQL', exp: 'Business Analyst | FinCo | 2021 - 2025\n- Built SQL queries and analytical modelling.\n- Maintained reporting dashboards.', expectAdj: 'positive' },
      { label: 'E: IT support scripts', exp: 'IT Support Specialist | TechCorp | 2021 - 2025\n- Wrote Python and Bash automation scripts.', expectAdj: 'positive' },
      { label: 'F: Ops monitoring', exp: 'Operations Specialist | CloudOps | 2021 - 2025\n- Maintained Prometheus monitoring workflows.', expectAdj: 'positive' },
      { label: 'G: Software engineer', exp: 'Backend Software Engineer | FinCore | 2021 - 2025\n- Built Python APIs.', expectAdj: 'rel_positive' },
      { label: 'H: Career switcher 2/2 tech bullets', exp: 'Operations Lead | LogiCorp | 2021 - 2025\n- Built Python ETL automation pipelines.\n- Wrote SQL database queries for reporting.', expectAdj: 'positive' },
    ];

    for (const c of cases) {
      const r = runV51Evaluation({
        jdText: BACKEND_JD,
        resumeText: `Test User\ntest@example.com\nExperience\n${c.exp}\nSkills\nPython, SQL`,
      });
      const sum = r.resumeLedger.experience_summary;
      if (c.expectAdj === 'zero') {
        expect(sum.adjacent_technical_experience_months, c.label).toBe(0);
        expect(r.shadowScore.model_b.pillar_scores.experience_fit, c.label).toBe(0);
      } else if (c.expectAdj === 'positive') {
        expect(sum.adjacent_technical_experience_months, c.label).toBeGreaterThan(0);
        expect(r.shadowScore.model_b.pillar_scores.experience_fit, c.label).toBeGreaterThan(0);
      } else {
        expect(sum.relevant_professional_experience_months, c.label).toBeGreaterThan(0);
        expect(r.shadowScore.model_b.pillar_scores.experience_fit, c.label).toBeGreaterThan(0);
      }
    }
  });

  it('R04: Full V5 shadow-on vs shadow-off invariance across score, subscores, skillResults, learningPath, reportState & quickRoast', () => {
    for (const resume of [STRONG_DIRECT_RESUME, STRONG_PROJECT_FRESHER_RESUME, KEYWORD_HEAVY_RESUME]) {
      const on = runAtsWithShadowDiagnostics(resume, BACKEND_JD);
      const off = runAtsEngine(resume, BACKEND_JD);
      expect(on.v5Response.success).toBe(true);
      expect(off.success).toBe(true);
      if (!on.v5Response.success || !off.success) continue;

      expect(on.v5Response.result.score).toBe(off.result.score);
      expect(on.v5Response.result.subscores).toEqual(off.result.subscores);
      expect(JSON.stringify(on.v5Response.result.skillResults)).toBe(JSON.stringify(off.result.skillResults));
      expect(JSON.stringify(on.v5Response.result.learningPath)).toBe(JSON.stringify(off.result.learningPath));
      expect(JSON.stringify(on.v5Response.result.reportState)).toBe(JSON.stringify(off.result.reportState));
      expect(JSON.stringify(on.v5Response.result.quickRoast)).toBe(JSON.stringify(off.result.quickRoast));
    }
  });
});

describe('P1.4.3 Final Acceptance: Metric Identity, JD-Relative Tenure, Full V5 Invariance & Telemetry', () => {
  const canonicalSha256 = (val: unknown): string =>
    createHash('sha256').update(JSON.stringify(val)).digest('hex');

  it('Issue 1 (A–H): Semantic metric identity, contextual deduplication, order-independence & isolation', () => {
    const simpleJd = 'Backend Engineer\nRequired:\n- Python\n- Redis\n- PostgreSQL';

    // A: Two separate projects with identical numerical improvements -> 2 separate credits
    const projAAndB = `
Test User
test@example.com
Projects
Auth Gateway
- Reduced API latency by 40% using Python and Redis.
Billing Engine
- Reduced API latency by 40% using Python and PostgreSQL.
Skills
Python, Redis, PostgreSQL
`;
    const evalA = runV51Evaluation({ jdText: simpleJd, resumeText: projAAndB });
    const nonDupA = evalA.metricLedger.filter(m => m.duplicate_reference === null);
    expect(nonDupA.length).toBe(2);

    // B: Same achievement repeated in Summary & Experience -> 1 credit, order-independent
    const summaryFirst = `
Test User
test@example.com
Summary
- Reduced billing service API latency by 40% using Redis.
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced API latency by 40% across billing service using Redis.
Skills
Python, Redis
`;
    const expFirst = `
Test User
test@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced API latency by 40% across billing service using Redis.
Summary
- Reduced billing service API latency by 40% using Redis.
Skills
Python, Redis
`;
    const evalB1 = runV51Evaluation({ jdText: simpleJd, resumeText: summaryFirst });
    const evalB2 = runV51Evaluation({ jdText: simpleJd, resumeText: expFirst });
    const nonDupB1 = evalB1.metricLedger.filter(m => m.duplicate_reference === null);
    const nonDupB2 = evalB2.metricLedger.filter(m => m.duplicate_reference === null);
    expect(nonDupB1.length).toBe(1);
    expect(nonDupB2.length).toBe(1);
    expect(evalB1.shadowScore.model_b.pillar_scores.evidence_quality).toBe(
      evalB2.shadowScore.model_b.pillar_scores.evidence_quality
    );

    // C: Same baseline/result in different systems & work units -> 2 separate credits
    const diffWorkUnits = `
Test User
test@example.com
Experience
Senior Engineer | AuthCorp | 2022 - 2024
- Reduced p95 latency from 400ms to 100ms in Python Auth Service.
Senior Engineer | PayCorp | 2024 - 2025
- Reduced p95 latency from 400ms to 100ms in Python Payment Gateway.
Skills
Python
`;
    const evalC = runV51Evaluation({ jdText: simpleJd, resumeText: diffWorkUnits });
    expect(evalC.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(2);

    // D: Same metric with different rounding (~33% vs 33.3%) -> 1 credit
    const diffRounding = `
Test User
test@example.com
Summary
- Improved Redis cache hit rate by 33%.
Experience
Backend Engineer | Acme | 2022 - 2025
- Improved Redis cache hit rate by 33.3%.
Skills
Redis
`;
    const evalD = runV51Evaluation({ jdText: simpleJd, resumeText: diffRounding });
    expect(evalD.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(1);

    // E: Same metric with different units (1.5s vs 1500ms) -> 1 credit
    const diffUnits = `
Test User
test@example.com
Summary
- Reduced Python API response time by 1.5s.
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced Python API response time by 1500ms.
Skills
Python
`;
    const evalE = runV51Evaluation({ jdText: simpleJd, resumeText: diffUnits });
    expect(evalE.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(1);

    // F: Same result measured over different timeframes -> 2 separate credits
    const diffTimeframes = `
Test User
test@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Served 500k requests per day on Python API.
- Served 500k requests per month on Python batch worker.
Skills
Python
`;
    const evalF = runV51Evaluation({ jdText: simpleJd, resumeText: diffTimeframes });
    expect(evalF.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(2);

    // G: Two separate achievements with identical percentage improvements -> 2 separate credits
    const diffContextSamePct = `
Test User
test@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced checkout latency by 25% using Redis.
- Reduced search latency by 25% using PostgreSQL.
Skills
Python, Redis, PostgreSQL
`;
    const evalG = runV51Evaluation({ jdText: simpleJd, resumeText: diffContextSamePct });
    expect(evalG.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(2);

    // H: Identical metric quote repeated inside same role -> at most 1 scoring credit
    const multiEvidenceSameMetric = `
Test User
test@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced API latency by 40% using Redis caching.
- Reduced API latency by 40% using Redis caching.
Skills
Redis
`;
    const evalH = runV51Evaluation({ jdText: simpleJd, resumeText: multiEvidenceSameMetric });
    expect(evalH.metricLedger.filter(m => m.duplicate_reference === null).length).toBe(1);
  });

  it('Issue 2 (Scenarios 1–10): JD-relative adjacent experience without hardcoded job-title inflation', () => {
    const DATA_ANALYTICS_JD = `
Senior Data Analyst
Required Qualifications:
- 4+ years of SQL, data modelling, and analytics experience
- Experience with ETL pipelines and BI dashboards
`;
    const OPS_JD = `
Senior Operations Manager
Required Qualifications:
- 4+ years of operations, SLA management, and process improvement experience
- Experience with monitoring and stakeholder coordination
`;

    const scenarios: Array<{
      id: number;
      label: string;
      jd: string;
      resume: string;
      expectRel: 'zero' | 'positive';
      expectAdj: 'zero' | 'positive';
    }> = [
      {
        id: 1,
        label: '1. 5yr BA w/ 1 incidental SQL bullet -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User One\nu1@example.com\nExperience\nBusiness Analyst | FinCo | 2020 - 2025\n- Gathered stakeholder requirements.\n- Coordinated sprint ceremonies.\n- Prepared executive slide decks.\n- Wrote one ad-hoc SQL query.\nSkills\nSQL`,
        expectRel: 'zero',
        expectAdj: 'zero',
      },
      {
        id: 2,
        label: '2. 5yr BA w/ recurring SQL & data modelling -> Data Analytics',
        jd: DATA_ANALYTICS_JD,
        resume: `User Two\nu2@example.com\nExperience\nBusiness Analyst | FinCo | 2020 - 2025\n- Built SQL queries and dimensional data modelling schemas.\n- Designed ETL analytics pipelines and Tableau dashboards.\n- Maintained warehouse metrics.\n- Coordinated with stakeholders.\nSkills\nSQL, ETL`,
        expectRel: 'positive',
        expectAdj: 'zero',
      },
      {
        id: 3,
        label: '3. 5yr BA w/ stakeholder/reporting -> Operations',
        jd: OPS_JD,
        resume: `User Three\nu3@example.com\nExperience\nBusiness Analyst | FinCo | 2020 - 2025\n- Led cross-functional stakeholder alignment and KPI reporting.\n- Maintained executive reporting workflows.\n- Documented business processes.\nSkills\nReporting`,
        expectRel: 'zero',
        expectAdj: 'positive',
      },
      {
        id: 4,
        label: '4. 5yr Retail Mgr w/ POS & Excel exposure -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Four\nu4@example.com\nExperience\nRetail Manager | MegaMart | 2020 - 2025\n- Managed store staff and shift schedules.\n- Used POS terminal and basic Excel spreadsheets.\n- Handled customer escalations.\nSkills\nExcel`,
        expectRel: 'zero',
        expectAdj: 'zero',
      },
      {
        id: 5,
        label: '5. 5yr Retail Mgr w/ 1 inventory automation project -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Five\nu5@example.com\nExperience\nRetail Manager | MegaMart | 2020 - 2025\n- Supervised 15 retail associates.\n- Managed weekly vendor deliveries.\n- Oversaw store merchandising.\n- Built a Python inventory automation script.\nSkills\nPython`,
        expectRel: 'zero',
        expectAdj: 'zero',
      },
      {
        id: 6,
        label: '6. IT Support w/ recurring scripting -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Six\nu6@example.com\nExperience\nIT Support Specialist | TechCorp | 2021 - 2025\n- Wrote Python and Bash automation scripts for ticket triage.\n- Built PowerShell provisioning scripts for Linux workstations.\n- Resolved user hardware issues.\nSkills\nPython, Bash, Linux`,
        expectRel: 'zero',
        expectAdj: 'positive',
      },
      {
        id: 7,
        label: '7. Operations w/ recurring monitoring & automation -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Seven\nu7@example.com\nExperience\nOperations Specialist | CloudOps | 2021 - 2025\n- Maintained Prometheus and Grafana monitoring workflows.\n- Built Python automation scripts for alert remediation.\n- Coordinated on-call rotations.\nSkills\nPython, Prometheus`,
        expectRel: 'zero',
        expectAdj: 'positive',
      },
      {
        id: 8,
        label: '8. Software Engineer continuous backend -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Eight\nu8@example.com\nExperience\nSoftware Engineer | FinCore | 2021 - 2025\n- Built Python and PostgreSQL microservices APIs.\n- Implemented Redis caching and Docker CI/CD pipelines.\n- Wrote automated unit and integration tests.\nSkills\nPython, PostgreSQL, Redis, Docker`,
        expectRel: 'positive',
        expectAdj: 'zero',
      },
      {
        id: 9,
        label: '9. Career switcher w/ substantial projects, no tech employment -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Nine\nu9@example.com\nExperience\nStore Supervisor | RetailCo | 2021 - 2025\n- Managed daily store opening and cash reconciliation.\n- Trained new retail hires.\nProjects\nDistributed Order API\n- Built Python FastAPI microservices with PostgreSQL, Redis, and Docker.\n- Added automated pytest suite in CI/CD.\nSkills\nPython, PostgreSQL, Redis, Docker`,
        expectRel: 'zero',
        expectAdj: 'zero',
      },
      {
        id: 10,
        label: '10. Partial-period technical responsibility (last 18 months) -> Backend Eng',
        jd: BACKEND_JD,
        resume: `User Ten\nu10@example.com\nExperience\nOperations Analyst | FinCore | 2020 - 2025\n- Managed vendor contracts and quarterly budgets.\n- Handled compliance paperwork.\n- Built Python APIs and PostgreSQL services over the last 18 months.\nSkills\nPython, PostgreSQL`,
        expectRel: 'positive',
        expectAdj: 'zero',
      },
    ];

    for (const s of scenarios) {
      const r = runV51Evaluation({ jdText: s.jd, resumeText: s.resume });
      const attr = computeJdRelativeExperienceAttribution(
        r.shadowScore.jd_scoring_profile,
        r.jdLedger,
        r.resumeLedger
      );
      const totalEmpMonths = r.resumeLedger.experience_summary.total_professional_experience_months;
      const expFit = r.shadowScore.model_b.pillar_scores.experience_fit;

      console.log(
        `[P1.4.3 Scenario ${s.id}] ${s.label} | domain=${r.shadowScore.jd_scoring_profile.jd_domain_profile}, seniority=${r.shadowScore.jd_scoring_profile.jd_seniority_profile}, total=${totalEmpMonths}, rel=${attr.relevant_professional_months}, adj=${attr.adjacent_technical_months}, intern=${attr.internship_months}, unrel=${attr.unrelated_months}, uncertain=${attr.uncertainty_preserved}, expFit=${expFit}`
      );

      if (s.expectRel === 'zero') expect(attr.relevant_professional_months, s.label).toBe(0);
      else expect(attr.relevant_professional_months, s.label).toBeGreaterThan(0);

      if (s.expectAdj === 'zero') expect(attr.adjacent_technical_months, s.label).toBe(0);
      else expect(attr.adjacent_technical_months, s.label).toBeGreaterThan(0);

      if (s.id === 10) {
        expect(attr.relevant_professional_months).toBe(18);
        expect(attr.unrelated_months).toBe(42);
      }
    }
  });

  it('Issue 3: Full V5 field-level & canonical SHA-256 invariance across multiple candidates and JDs', () => {
    const ANALYTICS_JD = `
Data Analyst
Required Qualifications:
- 3+ years of SQL and Python experience
- Experience with ETL and dashboards
`;
    const pairs: Array<[string, string, string]> = [
      ['StrongDirect_Backend', STRONG_DIRECT_RESUME, BACKEND_JD],
      ['Fresher_Backend', STRONG_PROJECT_FRESHER_RESUME, BACKEND_JD],
      ['KeywordHeavy_Backend', KEYWORD_HEAVY_RESUME, BACKEND_JD],
      ['StrongDirect_Analytics', STRONG_DIRECT_RESUME, ANALYTICS_JD],
    ];

    for (const [label, resume, jd] of pairs) {
      const on = runAtsWithShadowDiagnostics(resume, jd);
      const off = runAtsEngine(resume, jd);
      expect(on.v5Response.success).toBe(true);
      expect(off.success).toBe(true);
      if (!on.v5Response.success || !off.success) continue;

      expect(on.shadow.status).toBe('SUCCEEDED');
      expect('v51Audit' in on.v5Response.result).toBe(false);
      expect('v51Audit' in off.result).toBe(false);

      expect(canonicalSha256(on.v5Response.result), `${label} canonical hash`).toBe(canonicalSha256(off.result));
      expect(on.v5Response.result).toEqual(off.result);
    }
  });

  it('Issue 4 & 5: Duration priority regressions and COMPLETE provisional telemetry on BACKEND_JD', () => {
    const prefOnlyJd = ingestSourceDocument(
      'Backend Engineer\nRequired Qualifications:\n- Python\nPreferred Qualifications:\n- 7+ years of Kubernetes experience\nAbout Us:\n- With 15 years of industry leadership.',
      { documentKind: 'jd' }
    );
    const prefLedger = buildCanonicalJdLedger(prefOnlyJd);
    const prefProfile = classifyJdScoringProfile(prefOnlyJd, prefLedger);
    expect(prefProfile.explicit_mandatory_months).toBeNull();

    const rangeJd = ingestSourceDocument(
      'Backend Engineer\nRequired Qualifications:\n- 3-5 years of backend engineering experience\n- Python',
      { documentKind: 'jd' }
    );
    const rangeProfile = classifyJdScoringProfile(rangeJd, buildCanonicalJdLedger(rangeJd));
    expect(rangeProfile.explicit_mandatory_months).toBe(36);
    expect(rangeProfile.preferred_max_months).toBe(60);

    for (const [name, resume] of [
      ['Strong Direct', STRONG_DIRECT_RESUME],
      ['Strong Project Fresher', STRONG_PROJECT_FRESHER_RESUME],
      ['Keyword-Heavy', KEYWORD_HEAVY_RESUME],
    ] as const) {
      const r = runV51Evaluation({ jdText: BACKEND_JD, resumeText: resume });
      expect(r.shadowScore.evaluation_confidence).toBe('COMPLETE');
      expect(r.shadowScore.requirement_completeness).toBe(1);
      expect(r.shadowScore.unresolved_score_relevant_count).toBe(0);
      console.log(
        `[P1.4.3 Telemetry] ${name}: jdHash=${r.jdSource.documentHash}, seniority=${r.shadowScore.jd_scoring_profile.jd_seniority_profile}, domain=${r.shadowScore.jd_scoring_profile.jd_domain_profile}, completeness=${r.shadowScore.requirement_completeness}, unresolved=${r.shadowScore.unresolved_score_relevant_count}, docIntegrity=${r.shadowScore.document_integrity.readability_state}, parserConf=${r.resumeSource.extractionConfidence}, evalConf=${r.shadowScore.evaluation_confidence}, ModelA=${r.shadowScore.model_a.final_score}, ModelB=${r.shadowScore.model_b.final_score}`
      );
    }
  });
});
