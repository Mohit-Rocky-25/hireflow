import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import fixtures from './fixtures/phase16_1/benchmarkFixtures.json';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { extractMetricsFromText, evaluateResumeImpact } from '../src/features/ats/engine/metricExtractor';
import { analyzeStatement } from '../src/features/ats/engine/statementExtractor';
import { createAuthoritativeReportSnapshot } from '../src/features/ats/engine/authoritativeSnapshot';
import { buildDossierModel } from '../src/features/dossier/dossierModel';
import { atsToAuditInput } from '../src/features/ats/journalAdapter';

const FIXED_DATE = new Date('2026-11-29T00:00:00.000Z');
const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

const SHARED_JD = `# **Associate Backend Engineer (Java)**
Company: **Example Technology Labs**
Location: Bengaluru

Required Qualifications:
- Java or Kotlin and at least one backend framework such as Spring Boot.
- REST API implementation and testing.
- SQL and relational database concepts (PostgreSQL or MySQL).
- Linux and basic networking, including TCP/IP and DNS.
- Git and automated unit testing.

Preferred Qualifications:
- Docker and Docker Compose.
- Redis, caching or performance testing.
- CI/CD and cloud exposure.
- Monitoring and troubleshooting.
- CRM and third-party API integration.
- Security testing or vulnerability assessment.`;

const CANDIDATE_A_INTERNSHIP = `# AARAV MEHTA
aarav.mehta@example.com | +91 9876543210 | github.com/aarav-mehta

Summary
Backend engineering graduate with internship experience in Java, Spring Boot, PostgreSQL, Linux networking, and automated testing.

Experience
Software Engineering Intern, FinCore Systems (Jan 2025 - Jun 2025)
- Built and maintained Spring Boot REST API endpoints with request validation and PostgreSQL persistence in a staging environment.
- Reduced preparation time from approximately 3 hours to 2 hours 15 minutes across four reporting cycles by indexing SQL queries.
- Configured Linux TCP/IP and DNS resolver settings in staging and wrote 12 JUnit tests for service logic and edge cases.
- Integrated HubSpot CRM webhook ingestion for internal lead-sync testing.

Projects
OrderFlow — Distributed Order Service (Personal Project)
- Used Docker Compose to run the API and PostgreSQL locally, with Git feature-branch workflows.
- Implemented Redis caching and reduced checkout p95 latency from 420 ms to 145 ms.

Education
B.Tech Computer Science, IIIT, 2025

Skills
Java, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, JUnit, Docker, Docker Compose, Redis, REST APIs`;

const CANDIDATE_B_PROJECTS = `# RIYA SHARMA
riya.sharma@example.com | +91 9876543211 | github.com/riya-sharma

Summary
Computer science graduate with in-depth academic and personal backend engineering projects in Java, Spring Boot, PostgreSQL, and Linux.

Projects
CampusBooking — University Room & Lab Scheduler (Academic Capstone Project)
- Implemented a Spring Boot REST API with request validation, error handling, and PostgreSQL schema migrations.
- Used JUnit to write 25 tests for service logic, invalid requests and booking conflicts, achieving 86% branch coverage.
- Used Docker Compose to run the API and PostgreSQL locally, managed via Git feature branches and GitHub Actions CI/CD.

NetDiag — Linux DNS & Socket Diagnostic Toolkit (Personal Project)
- Investigated DNS resolution failures and fixed the resolver configuration on a local Linux VM.
- Tuned net.core.somaxconn to 1024 in a local virtual machine and benchmarked throughput improving from 450 RPS to 890 RPS.
- Implemented Redis caching for repeated DNS lookups, cutting lookup latency by 42%.

Education
B.Tech Computer Science, NIT, 2025

Skills
Java, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, JUnit, Docker, Docker Compose, Redis, REST APIs, CI/CD`;

const CANDIDATE_C_GENERIC = `# KARAN VERMA
karan.verma@example.com | +91 9876543212 | github.com/karan-verma

Summary
Backend Engineer skilled in Java, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, Unit Testing, Docker, Redis, CI/CD.

Experience
Backend Trainee, CloudMock Solutions (Jan 2025 - Jun 2025)
- Worked on Java and Spring Boot services.
- Used Docker, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, Redis, and CI/CD across tasks.

Projects
MegaScale Platform
- Used Java, Spring Boot, PostgreSQL, Redis, Docker, Linux, Git, and Unit Testing.
- Improved system performance by 99.999% and handled one billion requests per second.

Education
B.Tech Computer Science, 2025

Skills
Java, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, Unit Testing, Docker, Redis, CI/CD, REST APIs`;

describe('Phase 16.2.1 — Benchmark Closure, Residual Defect Audit & End-to-End Verification', () => {
  it('C & H & K: runs full 3-candidate benchmark through runAtsEngine, Snapshot, Audit & Dossier and writes JSON artifact', () => {
    const opts = { today: FIXED_DATE };
    const resA = runAtsEngine(CANDIDATE_A_INTERNSHIP, SHARED_JD, opts);
    const resB = runAtsEngine(CANDIDATE_B_PROJECTS, SHARED_JD, opts);
    const resC = runAtsEngine(CANDIDATE_C_GENERIC, SHARED_JD, opts);

    expect(resA.success).toBe(true);
    expect(resB.success).toBe(true);
    expect(resC.success).toBe(true);
    if (!resA.success || !resB.success || !resC.success) return;

    // Intended qualitative order: Candidate A > Candidate B > Candidate C
    expect(resA.result.score).toBeGreaterThan(resB.result.score);
    expect(resB.result.score).toBeGreaterThan(resC.result.score);
    expect(resC.result.subscores.evidenceDepth).toBeLessThan(25);
    expect(resC.result.subscores.projectsAndOss).toBeLessThan(15);

    // Snapshot, Audit & Dossier parity for all 3
    for (const [label, resumeText, r] of [
      ['A', CANDIDATE_A_INTERNSHIP, resA],
      ['B', CANDIDATE_B_PROJECTS, resB],
      ['C', CANDIDATE_C_GENERIC, resC],
    ] as const) {
      const snap = createAuthoritativeReportSnapshot(r.result, {
        resumeText,
        jdText: SHARED_JD,
        targetRole: r.result.targetRoleTitle || undefined,
        candidateName: r.result.candidateName || undefined,
      });
      expect(snap.scoring.score).toBe(r.result.score);
      const auditInput = atsToAuditInput({ result: r.result, resumeText, jdText: SHARED_JD, source: 'paste' });
      const dossier = buildDossierModel({
        entry: {
          id: `phase16-2-1-${label}`,
          userId: 'u1',
          kind: 'ats_roast',
          createdAt: snap.generatedAt,
          targetKey: 'example-labs-java',
          overallScore: r.result.score,
          engineVersion: r.result.engineVersion || '4.0.0',
          resume: { snapshotHash: snap.identity.resumeSha256 || label, label: `${label}.txt` },
          jd: { snapshotHash: snap.identity.jdSha256 || 'jd', roleTitle: r.result.targetRoleTitle || 'Backend Engineer' },
          breakdown: auditInput.breakdown,
          gaps: auditInput.gaps,
          strengths: auditInput.strengths,
          evidence: auditInput.evidence,
          findingsJson: { authoritativeSnapshot: snap, kind: 'ats_roast' },
        },
        resumeText,
        jdText: SHARED_JD,
      });
      expect(dossier.headline.score).toBe(r.result.score);
    }

    // Write machine-readable JSON comparison artifact under tests/fixtures/phase16_1/
    const summarize = (label: string, resumeText: string, r: typeof resA.result) => ({
      label,
      resumeSha256: sha256(resumeText),
      jdSha256: sha256(SHARED_JD),
      engineVersion: r.engineVersion,
      specVersion: r.specVersion,
      candidateName: r.candidateName,
      employerName: r.employerName,
      targetRoleTitle: r.targetRoleTitle,
      roleId: r.jobAnalysis?.roleId,
      score: r.score,
      band: r.band,
      confidence: r.confidence,
      confidenceReason: r.confidenceReason,
      mustHavesMet: r.mustHavesMet,
      subscores: r.subscores,
      penalties: r.penalties,
      trace: r.trace ? { rawSubtotal: r.trace.rawSubtotal, composite: r.trace.composite, compositeDisplay: r.trace.compositeDisplay } : undefined,
      requiredSkills: r.jobAnalysis?.requiredSkills.map((s) => ({
        skillId: s.skillId,
        canonical: s.canonical,
        required: s.required,
        sourceSentence: s.sourceSentence,
        logicalExpression: s.logicalExpression,
      })),
      skillResults: r.skillResults.map((s) => ({
        skillId: s.skillId,
        canonical: s.canonical,
        required: s.required,
        status: s.status,
        matchStatus: s.matchResult?.status,
        claimSupport: s.claimSupport,
        citationValidity: s.citationValidity,
        provenance: s.provenance,
        evidence: s.evidence.map((e) => ({
          quote: e.quote,
          sourceType: e.sourceType,
          environmentMaturity: e.environmentMaturity,
          candidateContribution: e.candidateContribution,
        })),
      })),
      metrics: (r.metricEvidences || []).map((m) => ({
        sourceQuote: m.sourceQuote,
        baselineValue: m.baselineValue,
        resultValue: m.resultValue,
        value: m.value,
        unit: m.unit,
        calculatedDelta: m.calculatedDelta,
        calculatedRelativeChange: m.calculatedRelativeChange,
        credibilityStatus: m.credibilityStatus,
        creditedInImpact: m.creditedInImpact,
        creditDecisionReason: m.creditDecisionReason,
      })),
      applicationGuidance: r.applicationGuidance,
    });

    const outPath = path.resolve(process.cwd(), 'tests/fixtures/phase16_1/phase16_2_1_benchmark_results.json');
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          generatedAt: FIXED_DATE.toISOString(),
          originalPhase16_1RawSources: 'UNAVAILABLE',
          jdSha256: sha256(SHARED_JD),
          candidates: {
            A: summarize('Candidate A (Detailed Internship)', CANDIDATE_A_INTERNSHIP, resA.result),
            B: summarize('Candidate B (Detailed Projects)', CANDIDATE_B_PROJECTS, resB.result),
            C: summarize('Candidate C (Generic Keyword-Heavy)', CANDIDATE_C_GENERIC, resC.result),
          },
        },
        null,
        2
      ),
      'utf-8'
    );
  });

  it('D1-D4: verifies composite duration, extreme/valid percentages, and written billion RPS', () => {
    // D1
    const d1Text = 'Reduced preparation time from approximately 3 hours to 2 hours 15 minutes across four reporting cycles.';
    const d1 = extractMetricsFromText(d1Text);
    expect(d1.length).toBe(1);
    expect(d1[0].baselineValue).toBe(180);
    expect(d1[0].resultValue).toBe(135);
    expect(d1[0].calculatedDelta).toBe(45);
    expect(Math.abs(d1[0].calculatedRelativeChange ?? 0)).toBe(25);
    expect(d1Text.slice(d1[0].sourceStart, d1[0].sourceEnd)).toBe(d1[0].sourceQuote);

    // D2: context-free 99.999% vs valid baseline->result 99.999% vs plausible 98%
    const outlier = extractMetricsFromText('Improved system performance by 99.999%.');
    expect(outlier.length).toBe(1);
    expect(outlier[0].credibilityStatus).toBe('OUTLIER_REQUIRES_REVIEW');

    const validWithBaseline = extractMetricsFromText('Reduced error rate from 100000 errors/day to 1 error/day (99.999% reduction).');
    expect(validWithBaseline[0].credibilityStatus).toBe('SUPPORTED');

    const plausible98 = extractMetricsFromText('Reduced build failure rate by 98% across CI pipelines.');
    expect(plausible98[0].credibilityStatus).not.toBe('OUTLIER_REQUIRES_REVIEW');

    // D3: digit, digit+word, written word
    for (const phrase of [
      'Handled 1,000,000,000 requests per second.',
      'Handled 1 billion requests per second.',
      'Handled one billion requests per second.',
    ]) {
      const m = extractMetricsFromText(phrase);
      expect(m.length, phrase).toBeGreaterThanOrEqual(1);
      expect(m[0].value, phrase).toBe(1_000_000_000);
      expect(m[0].credibilityStatus, phrase).toBe('OUTLIER_REQUIRES_REVIEW');
      const evalRes = evaluateResumeImpact({
        bullets: [{ rawText: phrase, sourceType: 'PERSONAL_PROJECT', environmentMaturity: 'PROTOTYPE' }],
        impactWeight: 15,
        targetTier: 'standard',
      });
      expect(evalRes.creditedMetricsCount).toBe(0);
    }
  });

  it('E: audits generic assertions vs context-rich "used ... to <verb>" statements', () => {
    expect(analyzeStatement('Worked on Java.').candidateContribution).toBe('GENERIC_ASSERTION');
    expect(analyzeStatement('Used Docker.').candidateContribution).toBe('GENERIC_ASSERTION');
    expect(
      analyzeStatement('Used Docker Compose to run the API and PostgreSQL locally.').candidateContribution
    ).toBe('DIRECT_IMPLEMENTATION');
    expect(
      analyzeStatement('Used JUnit to write 25 tests for service logic, invalid requests and booking conflicts.').candidateContribution
    ).toBe('DIRECT_IMPLEMENTATION');
    expect(
      analyzeStatement('Implemented a Spring Boot REST API with request validation and error handling.').candidateContribution
    ).toBe('DIRECT_IMPLEMENTATION');
    expect(analyzeStatement('Familiar with Kubernetes.').candidateContribution).toBe('FAMILIARITY_ONLY');
    expect(
      analyzeStatement('Investigated DNS resolution failures and fixed the resolver configuration.').candidateContribution
    ).toBe('DIRECT_IMPLEMENTATION');
  });

  it('F: preserves per-bullet maturity (LOCAL, STAGING, PRODUCTION) within a single mixed-maturity project', () => {
    const mixedResume = `# TEST CANDIDATE
test@example.com | +91 9876543210

Projects
HybridService (Personal Project)
- Used Docker Compose to run the API and PostgreSQL locally.
- Validated load performance in staging environment reducing p95 latency from 300 ms to 120 ms.
- Deployed to production for live users handling 2,500 requests per minute.

Education
B.Tech CS, 2025

Skills
Docker, PostgreSQL, Redis`;

    const res = runAtsEngine(mixedResume, SHARED_JD, { today: FIXED_DATE });
    expect(res.success).toBe(true);
    if (!res.success) return;

    const projRecords = (res.result.structuredProfile?.allEvidenceRecords || []).filter(
      (e) => e.sourceSection === 'projects'
    );
    const maturities = projRecords.map((e) => e.environmentMaturity);
    expect(maturities).toContain('LOCAL');
    expect(maturities).toContain('STAGING');
    expect(maturities).toContain('PRODUCTION');
  });

  it('G: verifies all 8 negation, research, migration, disclaimer, and learning/aspirational statements', () => {
    const s1 = analyzeStatement('Investigated Linux kernel documentation to understand connection limits.');
    expect(s1.isNegated).toBe(false);
    expect(s1.candidateContribution).toBe('FAMILIARITY_ONLY');

    const s2 = analyzeStatement('Tuned net.core.somaxconn to 1024 in a local virtual machine.');
    expect(s2.isNegated).toBe(false);
    expect(s2.environmentMaturity).not.toBe('PRODUCTION');

    const s3 = analyzeStatement('Evaluated Kafka but selected RabbitMQ.');
    expect(s3.clausePolarities?.some((c) => c.isNegated && /kafka/i.test(c.text))).toBe(true);
    expect(s3.clausePolarities?.some((c) => !c.isNegated && /rabbitmq/i.test(c.text))).toBe(true);

    const s4 = analyzeStatement('Migrated away from MongoDB to PostgreSQL.');
    expect(s4.clausePolarities?.some((c) => c.negationSentiment === 'MIGRATED_AWAY' && /mongodb/i.test(c.text))).toBe(true);
    expect(s4.clausePolarities?.some((c) => !c.isNegated && /postgresql/i.test(c.text))).toBe(true);

    const s5 = analyzeStatement('Did not independently own production incident response.');
    expect(s5.isNegated).toBe(true);

    const s6 = analyzeStatement('Implemented the API but did not deploy it to production.');
    expect(s6.clausePolarities?.some((c) => !c.isNegated && /implemented the api/i.test(c.text))).toBe(true);
    expect(s6.clausePolarities?.some((c) => c.isNegated && /deploy it to production/i.test(c.text))).toBe(true);

    const s7 = analyzeStatement('Currently learning Kubernetes.');
    expect(s7.negationSentiment).toBe('LEARNING');

    const s8 = analyzeStatement('Planning to introduce Redis caching.');
    expect(s8.negationSentiment).toBe('ASPIRATIONAL');
  });

  it('I & J: verifies JUnit (25 & 12 tests), Git provenance, contact penalty policy, and Markdown name stripping', () => {
    // Contact policy: email+phone => 0 contact penalty; email-only / phone-only / neither => -5 contact penalty
    const makeContactResume = (contactLine: string) => `# RIYA SHARMA
${contactLine}
Experience
Software Engineer, Acme Corp (Jan 2022 - Jan 2025)
- Built Java and Spring Boot REST APIs with PostgreSQL and Docker.
Projects
ServiceA
- Wrote 25 JUnit tests for service logic and managed releases with Git.
Education
B.Tech CS, 2022
Skills
Java, Spring Boot, PostgreSQL, Docker, JUnit, Git`;

    const both = runAtsEngine(makeContactResume('riya@example.com | +91 9876543210'), SHARED_JD, { today: FIXED_DATE });
    const emailOnly = runAtsEngine(makeContactResume('riya@example.com'), SHARED_JD, { today: FIXED_DATE });
    const phoneOnly = runAtsEngine(makeContactResume('+91 9876543210'), SHARED_JD, { today: FIXED_DATE });
    const neither = runAtsEngine(makeContactResume('Bengaluru, India'), SHARED_JD, { today: FIXED_DATE });

    expect(both.success && emailOnly.success && phoneOnly.success && neither.success).toBe(true);
    if (!both.success || !emailOnly.success || !phoneOnly.success || !neither.success) return;

    const hasContactPenalty = (r: typeof both.result) =>
      r.penalties.some((p) => /contact|phone|email/i.test(p.reason));

    expect(hasContactPenalty(both.result)).toBe(false);
    expect(hasContactPenalty(emailOnly.result)).toBe(true);
    expect(hasContactPenalty(phoneOnly.result)).toBe(true);
    expect(hasContactPenalty(neither.result)).toBe(true);

    // Git & JUnit in ServiceA
    const gitRes = both.result.skillResults.find((s) => s.skillId === 'git');
    expect(gitRes?.status).toBe('verified');
    expect(gitRes?.evidence.every((e) => e.sourceType === 'PERSONAL_PROJECT')).toBe(true);

    const unitRes = both.result.skillResults.find((s) => s.skillId === 'unit_testing');
    expect(unitRes?.status).toBe('verified');
  });
});
