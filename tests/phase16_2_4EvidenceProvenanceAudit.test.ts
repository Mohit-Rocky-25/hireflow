import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { runAtsEngine } from '../src/features/ats/engine';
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

const makeResume = (body: string, skillsLine = 'Java 17, Spring Boot', name = 'Test Candidate') => `# ${name}
candidate@example.com | +91 9876543210 | github.com/candidate

Summary
Software engineer with backend development experience.

${body}

Education
B.Tech Computer Science, 2024

Skills
${skillsLine}`;

describe('Phase 16.2.4 — Workstream 1: Java Evidence Attribution (10 Cases)', () => {
  const javaJd = `Backend Engineer\nRequired Qualifications:\n- Java.\n- Spring Boot.\n- REST APIs.`;

  it('1-3: attributes direct implementation for "Implemented Java 17 Spring Boot APIs", "Built Java 17/Spring Boot REST endpoints", and "Used Java 17 to implement a service"', () => {
    for (const bullet of [
      '- Implemented Java 17 Spring Boot APIs.',
      '- Built Java 17/Spring Boot REST endpoints.',
      '- Used Java 17 to implement a REST API service with Spring Boot.',
    ]) {
      const r = runAtsEngine(
        makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n${bullet}`),
        javaJd,
        { today: FIXED_DATE }
      );
      expect(r.success).toBe(true);
      if (!r.success) continue;

      const javaSkill = r.result.skillResults.find((s) => s.skillId === 'java');
      expect(javaSkill?.status, bullet).toBe('verified');
      expect(javaSkill?.provenance, bullet).toBe('PROFESSIONAL_EXPERIENCE');
      expect(r.result.skillResults.find((s) => s.skillId === 'spring_boot')?.status, bullet).toBe('verified');
    }
  });

  it('4-8: preserves weak/partial/missing states for skills-only, familiarity, generic, Spring Boot without Java, and cross-section mentions', () => {
    // 4. Java 17 listed only in skills section
    const skillsOnly = runAtsEngine(
      makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n- Built Python FastAPI services.`, 'Java 17'),
      javaJd,
      { today: FIXED_DATE }
    );
    // 5. Familiar with Java and Spring Boot
    const familiar = runAtsEngine(
      makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n- Familiar with Java and Spring Boot.`, 'Java, Spring Boot'),
      javaJd,
      { today: FIXED_DATE }
    );
    // 6. Worked on Java and Kotlin
    const workedOn = runAtsEngine(
      makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n- Worked on Java and Kotlin.`, 'Java, Kotlin'),
      javaJd,
      { today: FIXED_DATE }
    );
    // 7. Used Spring Boot without explicitly mentioning Java
    const bootOnly = runAtsEngine(
      makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n- Implemented REST endpoints using Spring Boot.`, 'Spring Boot'),
      javaJd,
      { today: FIXED_DATE }
    );
    // 8. Java in Skills and Spring Boot in Experience (different sections)
    const crossSection = runAtsEngine(
      makeResume(`Experience\nSoftware Engineer, Acme Corp (Jan 2023 - Jan 2025)\n- Implemented REST endpoints using Spring Boot.`, 'Java 17, Spring Boot'),
      javaJd,
      { today: FIXED_DATE }
    );

    expect(skillsOnly.success && familiar.success && workedOn.success && bootOnly.success && crossSection.success).toBe(true);
    if (!skillsOnly.success || !familiar.success || !workedOn.success || !bootOnly.success || !crossSection.success) return;

    expect(skillsOnly.result.skillResults.find((s) => s.skillId === 'java')?.status).toBe('weak');
    expect(skillsOnly.result.skillResults.find((s) => s.skillId === 'java')?.provenance).toBe('SKILLS_SECTION');

    expect(familiar.result.skillResults.find((s) => s.skillId === 'java')?.status).toBe('weak');
    expect(workedOn.result.skillResults.find((s) => s.skillId === 'java')?.status).toBe('weak');

    expect(bootOnly.result.skillResults.find((s) => s.skillId === 'java')?.status).not.toBe('verified');
    // Changed 2026-12-08 (owner decision): Java listed in skills AND backed up by hands-on Spring Boot work
    // is "inferred" (partial credit, labelled as such), never "verified". It stayed "weak" before, which
    // told real Java backend engineers their Java was "listed only". Case 7 (no Java listed) is unchanged.
    expect(crossSection.result.skillResults.find((s) => s.skillId === 'java')?.status).toBe('inferred');
    expect(crossSection.result.skillResults.find((s) => s.skillId === 'java')?.status).not.toBe('verified');
  });

  it('9-10: preserves COURSEWORK and PERSONAL_PROJECT provenance for Java 17', () => {
    const coursework = runAtsEngine(
      `# Student Dev\ns@example.com | +91 9876543210\n\nSummary\nComputer science student focusing on object-oriented programming, algorithms, and software design.\n\nEducation\nB.Tech Computer Science, National Institute of Technology, 2025\n- Completed undergraduate coursework in Java 17 object-oriented design, data structures, and database management systems.\n- Built academic lab assignments demonstrating class hierarchies, collections, and unit testing.\n\nSkills\nJava 17, SQL, Git`,
      javaJd,
      { today: FIXED_DATE }
    );
    const personalProj = runAtsEngine(
      makeResume(`Projects\nOrderFlow (Personal Project)\n- Built Java 17 REST microservices.`, 'Java 17'),
      javaJd,
      { today: FIXED_DATE }
    );
    expect(coursework.success && personalProj.success).toBe(true);
    if (!coursework.success || !personalProj.success) return;

    const cwJava = coursework.result.skillResults.find((s) => s.skillId === 'java');
    expect(cwJava?.status).not.toBe('verified');
    expect(cwJava?.provenance).toBe('COURSEWORK');

    const projJava = personalProj.result.skillResults.find((s) => s.skillId === 'java');
    expect(projJava?.status).toBe('verified');
    expect(projJava?.provenance).toBe('PERSONAL_PROJECT');
  });
});

describe('Phase 16.2.4 — Workstream 2 & 4: Provenance Integrity & Alias Precision', () => {
  it('never assigns INTERNSHIP provenance to a Backend Trainee without explicit internship wording', () => {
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

    const res = runAtsEngine(karan, SHARED_JD, { today: FIXED_DATE });
    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.result.skillResults.some((s) => s.provenance === 'INTERNSHIP')).toBe(false);
    expect(res.result.structuredProfile?.allEvidenceRecords.some((e) => e.sourceType === 'INTERNSHIP')).toBe(false);
  });

  it('prevents broad alias false positives for Socket Programming, HTTP/TCP, and Spring Core', () => {
    const tcpJd = 'Engineer\nRequired Qualifications:\n- TCP/IP.';
    const springJd = 'Engineer\nRequired Qualifications:\n- Spring Framework.';

    const socketOnly = runAtsEngine(
      makeResume(`Experience\nEngineer, Acme (Jan 2023 - Jan 2025)\n- Built Socket Programming demos.`, 'Socket Programming'),
      tcpJd,
      { today: FIXED_DATE }
    );
    const httpTcpOnly = runAtsEngine(
      makeResume(`Experience\nEngineer, Acme (Jan 2023 - Jan 2025)\n- Logged HTTP/TCP headers.`, 'HTTP/TCP'),
      tcpJd,
      { today: FIXED_DATE }
    );
    const springCoreOnly = runAtsEngine(
      makeResume(`Experience\nEngineer, Acme (Jan 2023 - Jan 2025)\n- Configured Spring Core beans.`, 'Spring Core'),
      springJd,
      { today: FIXED_DATE }
    );

    expect(socketOnly.success && httpTcpOnly.success && springCoreOnly.success).toBe(true);
    if (!socketOnly.success || !httpTcpOnly.success || !springCoreOnly.success) return;

    expect(socketOnly.result.skillResults.find((s) => s.skillId === 'tcp_ip')?.status).toBe('missing');
    expect(httpTcpOnly.result.skillResults.find((s) => s.skillId === 'tcp_ip')?.status).toBe('missing');
    expect(springCoreOnly.result.skillResults.find((s) => s.skillId === 'spring_framework')?.status).toBe('missing');
  });
});

describe('Phase 16.2.4 — Workstream 5: End-to-End 3-Candidate Benchmark Reevaluation', () => {
  it('exports phase16_2_4_benchmark_results.json with genuine Java 17 attribution and zero false INTERNSHIP provenance', () => {
    const aarav = `# AARAV MEHTA
aarav.mehta@example.com | +91 9876543210 | github.com/aarav-mehta
Summary
Backend engineering graduate with internship experience in Java 17, Spring Boot, PostgreSQL, Linux networking, and automated testing.
Experience
Software Engineering Intern, FinCore Systems (Jan 2025 - Jun 2025)
- Built and maintained Java 17/Spring Boot REST API endpoints with request validation and PostgreSQL persistence in a staging environment.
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
Java 17, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, JUnit, Docker, Docker Compose, Redis, REST APIs`;

    const riya = `# RIYA SHARMA
riya.sharma@example.com | +91 9876543211 | github.com/riya-sharma
Summary
Computer science graduate with in-depth academic and personal backend engineering projects in Java 17, Spring Boot, PostgreSQL, and Linux.
Projects
CampusBooking — University Room & Lab Scheduler (Academic Capstone Project)
- Implemented a Java 17 and Spring Boot REST API with request validation, error handling, and PostgreSQL schema migrations.
- Used JUnit to write 25 tests for service logic, invalid requests and booking conflicts, achieving 86% branch coverage.
- Used Docker Compose to run the API and PostgreSQL locally, managed via Git feature branches and GitHub Actions CI/CD.
NetDiag — Linux DNS & Socket Diagnostic Toolkit (Personal Project)
- Investigated DNS resolution failures and fixed the resolver configuration on a local Linux VM.
- Tuned net.core.somaxconn to 1024 in a local virtual machine and benchmarked throughput improving from 450 RPS to 890 RPS.
- Implemented Redis caching for repeated DNS lookups, cutting lookup latency by 42%.
Education
B.Tech Computer Science, NIT, 2025
Skills
Java 17, Spring Boot, PostgreSQL, SQL, Linux, TCP/IP, DNS, Git, JUnit, Docker, Docker Compose, Redis, REST APIs, CI/CD`;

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

    // Mandatory checks
    const aJava = resA.result.skillResults.find((s) => s.skillId === 'java');
    expect(aJava?.status).toBe('verified');
    expect(aJava?.provenance).toBe('INTERNSHIP');

    const bJava = resB.result.skillResults.find((s) => s.skillId === 'java');
    expect(bJava?.status).toBe('verified');
    expect(bJava?.provenance, JSON.stringify(bJava?.evidence)).toBe('ACADEMIC_PROJECT');

    expect(resC.result.skillResults.some((s) => s.provenance === 'INTERNSHIP')).toBe(false);

    for (const r of [resA.result, resB.result, resC.result]) {
      expect(createAuthoritativeReportSnapshot(r).scoring.score).toBe(r.score);
    }

    const outPath = path.resolve(process.cwd(), 'tests/fixtures/phase16_1/phase16_2_4_benchmark_results.json');
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          generatedAt: FIXED_DATE.toISOString(),
          jdSha256: sha256(SHARED_JD),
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
                evidence: s.evidence.map((e) => ({
                  quote: e.quote,
                  sourceType: e.sourceType,
                  environmentMaturity: e.environmentMaturity,
                  candidateContribution: e.candidateContribution,
                })),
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
                evidence: s.evidence.map((e) => ({
                  quote: e.quote,
                  sourceType: e.sourceType,
                  environmentMaturity: e.environmentMaturity,
                  candidateContribution: e.candidateContribution,
                })),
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
                evidence: s.evidence.map((e) => ({
                  quote: e.quote,
                  sourceType: e.sourceType,
                  environmentMaturity: e.environmentMaturity,
                  candidateContribution: e.candidateContribution,
                })),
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
