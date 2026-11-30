import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { analyzeJobDescription } from '../src/features/ats/engine/jdAnalyzer';
import { parseWrittenCardinal, parseNumericExpression } from '../src/features/ats/engine/numberParser';
import { extractMetricsFromText } from '../src/features/ats/engine/metricExtractor';
import { createAuthoritativeReportSnapshot } from '../src/features/ats/engine/authoritativeSnapshot';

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

const makeCandidate = (expBullets: string, skillsLine: string, name = 'Test Candidate') => `# ${name}
candidate@example.com | +91 9876543210 | github.com/candidate

Summary
Software engineer with backend development experience.

Experience
Backend Engineer, Acme Systems (Jan 2024 - Jan 2025)
${expBullets}

Education
B.Tech Computer Science, 2024

Skills
${skillsLine}`;

describe('Phase 16.2.2 — Workstream 1: JD Requirement Logic & Deduplication', () => {
  it('verifies normalized SHARED_JD inventory: (Java OR Kotlin) AND (Framework), no linux_sysadmin, single caching OR-group, no title Java duplicate', () => {
    const jdAnalysis = analyzeJobDescription(SHARED_JD);
    const mustIds = jdAnalysis.requiredSkills.filter((r) => r.required === 'must').map((r) => r.skillId);
    const niceIds = jdAnalysis.requiredSkills.filter((r) => r.required === 'nice').map((r) => r.skillId);

    // 1. Exactly one language group (skillId: 'java' with orAlternatives: ['kotlin']), no duplicate standalone java from title "(Java)"
    expect(mustIds.filter((id) => id === 'java').length).toBe(1);
    // 2. Two separate MUST groups for language (java/kotlin) and framework (spring_boot/...)
    const langGroup = jdAnalysis.requiredSkills.find(
      (r) => r.required === 'must' && r.orAlternatives?.includes('kotlin')
    );
    expect(langGroup?.skillId).toBe('java');
    expect(langGroup?.orAlternatives).toEqual(['kotlin']);
    const fwGroup = jdAnalysis.requiredSkills.find(
      (r) => r.required === 'must' && (r.skillId === 'spring_boot' || r.orAlternatives?.includes('spring_boot')) && !r.orAlternatives?.includes('kotlin')
    );
    expect(langGroup).toBeDefined();
    expect(fwGroup).toBeDefined();

    // 3. Basic Linux does NOT infer linux_sysadmin
    expect(mustIds).toContain('linux');
    expect(mustIds).not.toContain('linux_sysadmin');

    // 4. Caching/Redis/Performance Testing is ONE NICE OR-group, not 3 independent NICE requirements
    expect(niceIds).not.toContain('caching');
    const cachingOrGroup = jdAnalysis.requiredSkills.find(
      (r) =>
        r.required === 'nice' &&
        (r.skillId === 'redis' || r.orAlternatives?.includes('redis')) &&
        (r.orAlternatives?.includes('caching_strategies') || r.orAlternatives?.includes('performance_testing'))
    );
    expect(cachingOrGroup).toBeDefined();
  });

  it('1-4: evaluates (Java OR Kotlin) AND (Backend Framework) accurately', () => {
    const simpleJd = `Backend Engineer\nRequired Qualifications:\n- Java or Kotlin and at least one backend framework such as Spring Boot.`;

    const javaSpring = runAtsEngine(makeCandidate('- Built REST APIs with Java and Spring Boot.', 'Java, Spring Boot'), simpleJd, { today: FIXED_DATE });
    const kotlinKtor = runAtsEngine(makeCandidate('- Built REST APIs with Kotlin and Ktor.', 'Kotlin, Ktor'), simpleJd, { today: FIXED_DATE });
    const javaOnly = runAtsEngine(makeCandidate('- Built CLI tools with Java.', 'Java'), simpleJd, { today: FIXED_DATE });
    const springOnly = runAtsEngine(makeCandidate('- Configured Spring Boot services.', 'Spring Boot'), simpleJd, { today: FIXED_DATE });

    expect(javaSpring.success && kotlinKtor.success && javaOnly.success && springOnly.success).toBe(true);
    if (!javaSpring.success || !kotlinKtor.success || !javaOnly.success || !springOnly.success) return;

    expect(javaSpring.result.mustHavesMet).toBe('2/2');
    expect(kotlinKtor.result.mustHavesMet).toBe('2/2');
    expect(javaOnly.result.mustHavesMet).toBe('1/2');
    expect(springOnly.result.mustHavesMet).toBe('1/2');
  });

  it('5-6: distinguishes basic Linux from explicit Linux system administration', () => {
    const basicLinuxJd = `Engineer\nRequired Qualifications:\n- Linux and basic networking.`;
    const adminLinuxJd = `SysAdmin\nRequired Qualifications:\n- Linux system administration, managing users, permissions, and systemd services.`;

    const a1 = analyzeJobDescription(basicLinuxJd);
    const a2 = analyzeJobDescription(adminLinuxJd);

    expect(a1.requiredSkills.some((s) => s.skillId === 'linux')).toBe(true);
    expect(a1.requiredSkills.some((s) => s.skillId === 'linux_sysadmin')).toBe(false);
    expect(a2.requiredSkills.some((s) => s.skillId === 'linux_sysadmin')).toBe(true);
  });

  it('7-8: credits PostgreSQL and MySQL for SQL / relational database requirements', () => {
    const sqlJd = `Backend Engineer\nRequired Qualifications:\n- SQL and relational database concepts.`;
    const pgRes = runAtsEngine(makeCandidate('- Optimized PostgreSQL queries and relational schemas.', 'PostgreSQL, SQL'), sqlJd, { today: FIXED_DATE });
    const myRes = runAtsEngine(makeCandidate('- Designed MySQL tables and wrote relational queries.', 'MySQL, SQL'), sqlJd, { today: FIXED_DATE });

    expect(pgRes.success && myRes.success).toBe(true);
    if (!pgRes.success || !myRes.success) return;

    expect(pgRes.result.skillResults.find((s) => s.skillId === 'sql')?.status).toBe('verified');
    expect(myRes.result.skillResults.find((s) => s.skillId === 'sql')?.status).toBe('verified');
  });

  it('9-13: evaluates Redis / Caching / Performance Testing OR-group without promoting NICE to MUST or duplicating aliases', () => {
    const prefJd = `Backend Engineer\nRequired Qualifications:\n- Java\nPreferred Qualifications:\n- Redis, caching or performance testing.\n- Caching strategies.`;
    const parsed = analyzeJobDescription(prefJd);
    expect(parsed.requiredSkills.filter((r) => r.required === 'must').length).toBe(1);
    expect(parsed.requiredSkills.some((r) => r.skillId === 'caching')).toBe(false);

    const redisOnly = runAtsEngine(makeCandidate('- Built Java services with Redis.', 'Java, Redis'), prefJd, { today: FIXED_DATE });
    const cacheOnly = runAtsEngine(makeCandidate('- Built Java services with distributed cache invalidation.', 'Java, Caching'), prefJd, { today: FIXED_DATE });
    const perfOnly = runAtsEngine(makeCandidate('- Built Java services and ran JMeter performance testing.', 'Java, JMeter'), prefJd, { today: FIXED_DATE });

    expect(redisOnly.success && cacheOnly.success && perfOnly.success).toBe(true);
    if (!redisOnly.success || !cacheOnly.success || !perfOnly.success) return;

    for (const r of [redisOnly.result, cacheOnly.result, perfOnly.result]) {
      const prefGroup = r.skillResults.find((s) => s.required === 'nice');
      expect(prefGroup?.found).toBe(true);
      expect(prefGroup?.status).toBe('verified');
      expect(r.mustHavesMet).toBe('1/1');
    }
  });
});

describe('Phase 16.2.2 — Workstream 2: Shared Written-Number Interpretation', () => {
  it('parses all supported written cardinal forms deterministically and rejects ambiguous prose', () => {
    expect(parseWrittenCardinal('twenty')).toBe(20);
    expect(parseWrittenCardinal('twenty-five')).toBe(25);
    expect(parseWrittenCardinal('ninety-nine')).toBe(99);
    expect(parseWrittenCardinal('one hundred')).toBe(100);
    expect(parseWrittenCardinal('one hundred and twenty-five')).toBe(125);
    expect(parseNumericExpression('one', 'thousand')).toBe(1_000);
    expect(parseNumericExpression('twenty', 'thousand')).toBe(20_000);
    expect(parseNumericExpression('one', 'million')).toBe(1_000_000);
    expect(parseNumericExpression('twenty', 'million')).toBe(20_000_000);
    expect(parseNumericExpression('one', 'billion')).toBe(1_000_000_000);
    expect(parseNumericExpression('twenty', 'billion')).toBe(20_000_000_000);

    expect(parseWrittenCardinal('several')).toBeUndefined();
    expect(parseWrittenCardinal('many')).toBeUndefined();
    expect(parseWrittenCardinal('hundred')).toBeUndefined();
  });

  it('extracts equivalent numeric & written metrics consistently and ignores ordinary prose', () => {
    for (const stmt of [
      'Handled 1 billion requests per second.',
      'Handled one billion requests per second.',
      'Handled 1,000,000,000 requests per second.',
    ]) {
      const m = extractMetricsFromText(stmt);
      expect(m[0].value, stmt).toBe(1_000_000_000);
      expect(m[0].credibilityStatus, stmt).toBe('OUTLIER_REQUIRES_REVIEW');
    }

    const twentyB = extractMetricsFromText('Processed twenty billion requests.');
    expect(twentyB[0].value).toBe(20_000_000_000);

    const twentyFive = extractMetricsFromText('Served twenty-five users in pilot.');
    expect(twentyFive[0].value).toBe(25);
    expect(twentyFive[0].unit).toBe('users');

    const tests125 = extractMetricsFromText('Wrote one hundred and twenty-five tests.');
    expect(tests125[0].value).toBe(125);

    expect(extractMetricsFromText('Worked one day on refactoring the module.').length).toBe(0);
    expect(extractMetricsFromText('Collaborated with several engineers on API design.').length).toBe(0);
  });
});

describe('Phase 16.2.2 — Workstream 3: Confidence Semantics & Score Transparency', () => {
  it('assigns High confidence to a clean, full-length resume even when match score is low, and excludes NICE from score', () => {
    const mismatchResume = `# ANANYA DESAI
ananya.desai@example.com | +91 9876543219

Summary
Frontend and visual design specialist focused on Figma, React, CSS Grid, Tailwind CSS, accessibility audits, and design systems.

Experience
UI Developer, PixelCraft Studio (Jan 2022 - Jan 2025)
- Designed and built responsive React component libraries with Storybook and WCAG AA accessibility compliance across 18 client portals.
- Reduced frontend bundle size from 480 KB to 210 KB by implementing route-based code splitting and tree shaking.
- Collaborated with product designers in Figma to standardize typography tokens, spacing scales, and interactive state transitions.
- Built automated Playwright visual regression checks across 40 core user flows and checkout screens.
- Mentored 3 junior frontend developers on TypeScript, semantic HTML, ARIA landmarks, and state management best practices.
- Improved Lighthouse performance score from 64 to 95 across mobile landing pages by optimizing critical rendering paths.
- Implemented client-side form validation, keyboard navigation, and screen-reader announcements for multi-step onboarding workflows.

Projects
DesignSystemKit (Personal Project)
- Authored 35 accessible React UI primitives with TypeScript, Jest unit tests, and automated visual snapshot documentation.
- Published internal documentation and interactive playground examples for product engineering teams across four departments.

Education
B.Des Interaction Design, 2021

Skills
React, TypeScript, Figma, CSS, HTML, Tailwind CSS, Playwright, Storybook, Accessibility`;

    const res = runAtsEngine(mismatchResume, SHARED_JD, { today: FIXED_DATE });
    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.result.score).toBeLessThan(55);
    expect(res.result.confidence).toBe('High');
    expect((res.result.confidenceFactors || []).length).toBeGreaterThan(0);

    // Exact 100-point subtotal check (NICE excluded)
    const s = res.result.subscores;
    const sumWithoutNice =
      s.mustHaveCoverage +
      s.evidenceDepth +
      s.impactMetrics +
      s.projectsAndOss +
      s.seniorityFit +
      s.formatAndParse +
      s.tierFit;
    expect(Math.round(sumWithoutNice * 10) / 10).toBe(res.result.trace?.rawSubtotal);
  });
});

describe('Phase 16.2.2 — Workstream 5: Updated 3-Candidate Benchmark Comparison', () => {
  it('exports versioned phase16_2_2_benchmark_results.json preserving Aarav > Riya > Karan ordering', () => {
    const aarav = `# AARAV MEHTA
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

    const riya = `# RIYA SHARMA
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

    const karan = `# KARAN VERMA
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

    const resA = runAtsEngine(aarav, SHARED_JD, { today: FIXED_DATE });
    const resB = runAtsEngine(riya, SHARED_JD, { today: FIXED_DATE });
    const resC = runAtsEngine(karan, SHARED_JD, { today: FIXED_DATE });
    expect(resA.success && resB.success && resC.success).toBe(true);
    if (!resA.success || !resB.success || !resC.success) return;

    expect(resA.result.score).toBeGreaterThan(resB.result.score);
    expect(resB.result.score).toBeGreaterThan(resC.result.score);

    for (const r of [resA.result, resB.result, resC.result]) {
      expect(createAuthoritativeReportSnapshot(r).scoring.score).toBe(r.score);
    }

    const outPath = path.resolve(process.cwd(), 'tests/fixtures/phase16_1/phase16_2_2_benchmark_results.json');
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          generatedAt: FIXED_DATE.toISOString(),
          jdSha256: sha256(SHARED_JD),
          requiredSkills: resA.result.jobAnalysis?.requiredSkills.map((s) => ({
            skillId: s.skillId,
            canonical: s.canonical,
            required: s.required,
            orAlternatives: s.orAlternatives,
            logicalExpression: s.logicalExpression,
          })),
          candidates: {
            A: {
              name: resA.result.candidateName,
              score: resA.result.score,
              mustHavesMet: resA.result.mustHavesMet,
              subscores: resA.result.subscores,
              confidence: resA.result.confidence,
              confidenceFactors: resA.result.confidenceFactors,
              penalties: resA.result.penalties,
            },
            B: {
              name: resB.result.candidateName,
              score: resB.result.score,
              mustHavesMet: resB.result.mustHavesMet,
              subscores: resB.result.subscores,
              confidence: resB.result.confidence,
              confidenceFactors: resB.result.confidenceFactors,
              penalties: resB.result.penalties,
            },
            C: {
              name: resC.result.candidateName,
              score: resC.result.score,
              mustHavesMet: resC.result.mustHavesMet,
              subscores: resC.result.subscores,
              confidence: resC.result.confidence,
              confidenceFactors: resC.result.confidenceFactors,
              penalties: resC.result.penalties,
            },
          },
        },
        null,
        2
      ),
      'utf-8'
    );
  });
});
