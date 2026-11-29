import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { runAtsEngine } from '../src/features/ats/engine';
import { analyzeJobDescription } from '../src/features/ats/engine/jdAnalyzer';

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

describe('Phase 16.2.3 — Workstream 1: SQL AND (PostgreSQL OR MySQL) Grouping', () => {
  it('parses SQL and (PostgreSQL OR MySQL) as two distinct MUST groups without duplicate database entries', () => {
    const jd = analyzeJobDescription(SHARED_JD);
    const mustReqs = jd.requiredSkills.filter((r) => r.required === 'must');
    const sqlReqs = mustReqs.filter((r) => r.skillId === 'sql');
    expect(sqlReqs.length).toBe(1);

    const dbOrGroup = mustReqs.find(
      (r) =>
        (r.skillId === 'postgresql' && r.orAlternatives?.includes('mysql')) ||
        (r.skillId === 'mysql' && r.orAlternatives?.includes('postgresql'))
    );
    expect(dbOrGroup).toBeDefined();
    expect(mustReqs.some((r) => r.skillId === 'mysql' && !r.orAlternatives?.length)).toBe(false);
    expect(mustReqs.some((r) => r.skillId === 'postgresql' && !r.orAlternatives?.length)).toBe(false);
  });

  it('credits SQL + PostgreSQL and SQL + MySQL without cross-fabricating database evidence', () => {
    const dbJd = `Backend Engineer\nRequired Qualifications:\n- SQL and relational database concepts (PostgreSQL or MySQL).`;

    const pgRes = runAtsEngine(makeCandidate('- Wrote complex SQL queries and tuned PostgreSQL indexes.', 'SQL, PostgreSQL'), dbJd, { today: FIXED_DATE });
    const myRes = runAtsEngine(makeCandidate('- Wrote complex SQL queries and tuned MySQL tables.', 'SQL, MySQL'), dbJd, { today: FIXED_DATE });
    const sqlOnly = runAtsEngine(makeCandidate('- Wrote complex SQL queries for reporting.', 'SQL'), dbJd, { today: FIXED_DATE });

    expect(pgRes.success && myRes.success && sqlOnly.success).toBe(true);
    if (!pgRes.success || !myRes.success || !sqlOnly.success) return;

    expect(pgRes.result.mustHavesMet).toBe('2/2');
    const pgDbMatch = pgRes.result.skillResults.find((s) => s.skillId === 'postgresql');
    expect(pgDbMatch?.satisfiedBySkillId).toBe('postgresql');
    expect(pgRes.result.skillResults.some((s) => s.satisfiedBySkillId === 'mysql')).toBe(false);

    expect(myRes.result.mustHavesMet).toBe('2/2');
    const myDbMatch = myRes.result.skillResults.find((s) => s.skillId === 'postgresql');
    expect(myDbMatch?.satisfiedBySkillId).toBe('mysql');

    expect(sqlOnly.result.mustHavesMet).toBe('1/2');
    const sqlOnlyDb = sqlOnly.result.skillResults.find((s) => s.skillId === 'postgresql');
    expect(sqlOnlyDb?.status).toBe('missing');
  });
});

describe('Phase 16.2.3 — Workstream 2: TCP/IP and Networking Extraction', () => {
  it('1-5: extracts linux, tcp_ip, and dns from SHARED_JD without fabricating admin or cloud_networking', () => {
    const jd = analyzeJobDescription(SHARED_JD);
    const mustIds = jd.requiredSkills.filter((r) => r.required === 'must').map((r) => r.skillId);
    expect(mustIds).toContain('linux');
    expect(mustIds).toContain('tcp_ip');
    expect(mustIds).toContain('dns');
    expect(mustIds).not.toContain('linux_sysadmin');
    expect(mustIds).not.toContain('cloud_networking');

    const linuxOnly = analyzeJobDescription('Engineer\nRequired Qualifications:\n- Linux.');
    const lIds = linuxOnly.requiredSkills.map((r) => r.skillId);
    expect(lIds).toContain('linux');
    expect(lIds).not.toContain('tcp_ip');
    expect(lIds).not.toContain('dns');
    expect(lIds).not.toContain('linux_sysadmin');

    const netOnly = analyzeJobDescription('Engineer\nRequired Qualifications:\n- TCP/IP and DNS.');
    const nIds = netOnly.requiredSkills.map((r) => r.skillId);
    expect(nIds).toContain('tcp_ip');
    expect(nIds).toContain('dns');
    expect(nIds).not.toContain('cloud_networking');

    const adminJd = analyzeJobDescription('SysAdmin\nRequired Qualifications:\n- Linux server administration and systemd services.');
    expect(adminJd.requiredSkills.some((r) => r.skillId === 'linux_sysadmin')).toBe(true);
  });

  it('6-8: keeps TCP/IP and DNS isolated and prevents skills-list DNS from becoming verified troubleshooting', () => {
    const netJd = 'Engineer\nRequired Qualifications:\n- TCP/IP and DNS.';
    const tcpOnly = runAtsEngine(makeCandidate('- Implemented TCP/IP socket servers for telemetry.', 'TCP/IP'), netJd, { today: FIXED_DATE });
    const dnsOnly = runAtsEngine(makeCandidate('- Configured DNS resolution records.', 'DNS'), netJd, { today: FIXED_DATE });
    const dnsSkillsOnly = runAtsEngine(makeCandidate('- Built Java REST APIs.', 'Java, DNS'), netJd, { today: FIXED_DATE });

    expect(tcpOnly.success && dnsOnly.success && dnsSkillsOnly.success).toBe(true);
    if (!tcpOnly.success || !dnsOnly.success || !dnsSkillsOnly.success) return;

    expect(tcpOnly.result.skillResults.find((s) => s.skillId === 'tcp_ip')?.status).toBe('verified');
    expect(tcpOnly.result.skillResults.find((s) => s.skillId === 'dns')?.status).toBe('missing');

    expect(dnsOnly.result.skillResults.find((s) => s.skillId === 'dns')?.status).toBe('verified');
    expect(dnsOnly.result.skillResults.find((s) => s.skillId === 'tcp_ip')?.status).toBe('missing');

    expect(dnsSkillsOnly.result.skillResults.find((s) => s.skillId === 'dns')?.status).toBe('weak');
  });
});

describe('Phase 16.2.3 — Workstream 3: Backend Framework Identity & "such as"', () => {
  it('1-10: separates spring_framework from spring_boot, supports Quarkus/Spring Framework, and rejects unrelated/unknown frameworks', () => {
    const fwJd = 'Backend Engineer\nRequired Qualifications:\n- Java or Kotlin and at least one backend framework such as Spring Boot.';
    const parsed = analyzeJobDescription(fwJd);
    const fwGroup = parsed.requiredSkills.find((r) => r.skillId === 'spring_boot');
    expect(fwGroup?.orAlternatives).toContain('spring_framework');
    expect(fwGroup?.orAlternatives).toContain('quarkus');
    expect(fwGroup?.orAlternatives).toContain('micronaut');
    expect(fwGroup?.orAlternatives).toContain('ktor');

    const javaBoot = runAtsEngine(makeCandidate('- Built REST services using Java and Spring Boot.', 'Java, Spring Boot'), fwJd, { today: FIXED_DATE });
    const kotlinQuarkus = runAtsEngine(makeCandidate('- Built REST services using Kotlin and Quarkus.', 'Kotlin, Quarkus'), fwJd, { today: FIXED_DATE });
    const javaSpringFw = runAtsEngine(makeCandidate('- Built MVC controllers using Java and Spring Framework.', 'Java, Spring Framework'), fwJd, { today: FIXED_DATE });
    const javaOnly = runAtsEngine(makeCandidate('- Built CLI tools with Java.', 'Java'), fwJd, { today: FIXED_DATE });
    const javaLodash = runAtsEngine(makeCandidate('- Built Java utilities and Lodash helpers.', 'Java, Lodash'), fwJd, { today: FIXED_DATE });

    expect(javaBoot.success && kotlinQuarkus.success && javaSpringFw.success && javaOnly.success && javaLodash.success).toBe(true);
    if (!javaBoot.success || !kotlinQuarkus.success || !javaSpringFw.success || !javaOnly.success || !javaLodash.success) return;

    expect(javaBoot.result.mustHavesMet).toBe('2/2');
    expect(kotlinQuarkus.result.mustHavesMet).toBe('2/2');
    expect(javaSpringFw.result.mustHavesMet).toBe('2/2');
    expect(javaSpringFw.result.skillResults.find((s) => s.skillId === 'spring_boot')?.satisfiedBySkillId).toBe('spring_framework');
    expect(javaSpringFw.result.structuredProfile?.allEvidenceRecords.some((e) => e.competencyIds.includes('spring_boot'))).toBe(false);
    expect(javaBoot.result.structuredProfile?.allEvidenceRecords.some((e) => e.competencyIds.includes('spring_framework'))).toBe(false);

    expect(javaOnly.result.mustHavesMet).toBe('1/2');
    expect(javaLodash.result.mustHavesMet).toBe('1/2');

    // Unknown framework with "such as" must NOT silently map to Spring Boot
    const unknownFwJd = analyzeJobDescription('Backend Engineer\nRequired Qualifications:\n- Java or Kotlin and at least one backend framework such as VaporXyzFramework.');
    expect(unknownFwJd.requiredSkills.some((r) => r.skillId === 'spring_boot')).toBe(false);
  });
});

describe('Phase 16.2.3 — Workstream 4 & 5: End-to-End 3-Candidate Benchmark Comparison', () => {
  it('exports phase16_2_3_benchmark_results.json with corrected SQL OR-group, TCP/IP, and Spring Framework identities', () => {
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

    const outPath = path.resolve(process.cwd(), 'tests/fixtures/phase16_1/phase16_2_3_benchmark_results.json');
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
              skillResults: resA.result.skillResults.map((s) => ({
                skillId: s.skillId,
                required: s.required,
                status: s.status,
                satisfiedBySkillId: s.satisfiedBySkillId,
                provenance: s.provenance,
              })),
            },
            B: {
              name: resB.result.candidateName,
              score: resB.result.score,
              mustHavesMet: resB.result.mustHavesMet,
              subscores: resB.result.subscores,
              confidence: resB.result.confidence,
              confidenceFactors: resB.result.confidenceFactors,
              penalties: resB.result.penalties,
              skillResults: resB.result.skillResults.map((s) => ({
                skillId: s.skillId,
                required: s.required,
                status: s.status,
                satisfiedBySkillId: s.satisfiedBySkillId,
                provenance: s.provenance,
              })),
            },
            C: {
              name: resC.result.candidateName,
              score: resC.result.score,
              mustHavesMet: resC.result.mustHavesMet,
              subscores: resC.result.subscores,
              confidence: resC.result.confidence,
              confidenceFactors: resC.result.confidenceFactors,
              penalties: resC.result.penalties,
              skillResults: resC.result.skillResults.map((s) => ({
                skillId: s.skillId,
                required: s.required,
                status: s.status,
                satisfiedBySkillId: s.satisfiedBySkillId,
                provenance: s.provenance,
              })),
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
