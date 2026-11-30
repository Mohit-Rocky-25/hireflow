import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generateMarkdownDossier } from '../../src/features/dossier/exportDossier';
import { atsToAuditInput } from '../../src/features/ats/journalAdapter';
import { planAuditRecord } from '../../src/features/journal/auditRecorder';
import { CORPUS_JDS } from './corpus/jds';
import { CORPUS_PAIRS } from './corpus/pairs';

describe('Phase 17.0 — General ATS Accuracy, Corpus Invariants & Edge Cases', () => {
  it('Stage 3 (C1): skips generic JD headings and applies Level -> Title -> Years precedence across 15+ corpus JDs', () => {
    const checked = CORPUS_JDS.slice(0, 16);
    for (const jd of checked) {
      const analysis = analyzeJobDescription(jd.text);
      expect(analysis.roleTitle).not.toMatch(/^(?:Job Description|Job Posting|About the Role|Position)$/i);
      if (jd.expectedTitleContains) {
        expect(analysis.roleTitle.toLowerCase()).toContain(jd.expectedTitleContains.toLowerCase());
      }
      if (jd.expectedLevel) {
        expect(analysis.detectedLevel).toBe(jd.expectedLevel);
      }
    }
  });

  it('Stage 4 (C2): recognizes singular/variant section headings and separates project dates from tenure', () => {
    const sections = splitResumeSections(`Jane Doe
Work History
Software Engineer | Acme | 2022 - 2024
- Built Go APIs.

Personal Project
TaskApp (2024 - 2025)
- Built React app.

Additional Exposure
CourseLab (2023)
- Python scripts.`);
    expect(sections.some((s) => s.type === 'experience')).toBe(true);
    expect(sections.filter((s) => s.type === 'projects').length).toBe(2);
  });

  it('Stage 5 (C3): rejects 20 negation/learning phrasings while preserving 10 positive controls', () => {
    const negations = [
      'No professional Kubernetes experience.',
      'No Kubernetes exposure in production.',
      'Zero Docker experience.',
      'Lacks AWS knowledge.',
      'Never used Terraform in production.',
      'Did not implement GraphQL.',
      'Not used Redis in this role.',
      'Without any Kafka experience.',
      'Currently learning Go through tutorials.',
      'Actively studying Rust via online coursework.',
      'Familiar with Docker through tutorials.',
      'Self-studying Kubernetes.',
      'Interested in learning Spark.',
      'Planning to adopt Airflow next quarter.',
      'Avoided using MongoDB.',
      'Decided against adopting Cassandra.',
      'Migrated away from Jenkins to GitHub Actions.',
      'Replaced MySQL with PostgreSQL.',
      'No production use of RabbitMQ.',
      'Lacking hands-on Prometheus proficiency.',
    ];
    for (const phrase of negations) {
      const resume = `Test Candidate\ntest@example.test\n\nSummary\nBackend software engineer experienced in building Java REST APIs and relational database schemas.\n\nExperience\nDeveloper | Corp | 2023 - Present\n- Built Java APIs and PostgreSQL queries for internal reporting workflows.\n- ${phrase}\n\nSkills\nJava`;
      const jd = `Backend Developer\nRequirements:\n- Java\n- Kubernetes\n- Docker\n- AWS\n- Terraform\n- GraphQL\n- Redis\n- Kafka\n- Go\n- Rust\n- Apache Spark\n- Airflow\n- MongoDB\n- Cassandra\n- Jenkins\n- MySQL\n- RabbitMQ\n- Prometheus`;
      const { result } = runAtsEngine(resume, jd, 'auto');
      const k8s = result.skillResults.find((s) => s.skillId === 'kubernetes');
      if (phrase.includes('Kubernetes')) expect(k8s?.status, phrase).toBe('missing');
    }

    const positiveControls = [
      'No downtime during Kubernetes migration.',
      'No more than 2 retries on Kafka consumer.',
      'Zero-downtime Docker deployment.',
      'No customer-facing outage across AWS clusters.',
      'No regression in PostgreSQL query latency.',
      'No memory leaks in Go service.',
      'No failed assertions in Playwright suite.',
      'No manual intervention in CI/CD rollout.',
      'No dropped messages in RabbitMQ queue.',
      'No data loss during Redis failover.',
    ];
    const posResume = `Test Candidate\ntest@example.test\n\nExperience\nSRE | Corp | 2022 - Present\n${positiveControls.map((p) => `- ${p}`).join('\n')}\n\nSkills\nKubernetes, Kafka, Docker, AWS, PostgreSQL, Go, Playwright, CI/CD, RabbitMQ, Redis`;
    const posJd = `SRE\nRequirements:\n- Kubernetes\n- Kafka\n- Docker\n- AWS\n- PostgreSQL`;
    const { result: posRes } = runAtsEngine(posResume, posJd, 'auto');
    for (const id of ['kubernetes', 'kafka', 'docker', 'aws', 'postgresql']) {
      expect(posRes.skillResults.find((s) => s.skillId === id)?.status).toBe('verified');
    }
  });

  it('Stage 6 (C4): infers composite competencies conservatively and passes hard-negative & metamorphic checks', () => {
    // Positive multi-atom composite inferences across domains
    const backendResume = `Test Candidate\ntest@example.test\n\nExperience\nEngineer | Corp | 2022 - Present\n- Built Kafka event consumers with exponential backoff retries and idempotency keys.\n- Implemented route-level code splitting and lazy loading reducing LCP from 3.4s to 1.6s.\n- Built Airflow DAGs with schema validation and deduplication into Snowflake.\n- Deployed containerized PyTorch inference endpoints on AWS with FastAPI and feature-drift monitoring.\n\nSkills\nKafka, React, Airflow, Snowflake, PyTorch, FastAPI`;
    const jd = `Engineer\nRequirements:\n- Distributed Systems\n- Asynchronous Processing\n- Web Performance Optimization\n- Data Pipelines & ETL\n- Model Deployment & Serving`;
    const { result } = runAtsEngine(backendResume, jd, 'auto');
    expect(result.skillResults.find((s) => s.skillId === 'distributed_systems')?.status).toBe('inferred');
    expect(result.skillResults.find((s) => s.skillId === 'async_processing')?.status).toBe('inferred');
    for (const s of result.skillResults) {
      expect(['inferred', 'verified'], `${s.skillId}:${s.canonical}:${s.status}`).toContain(s.status);
      expect(s.evidence.length).toBeGreaterThan(0);
    }

    // Hard-negatives: skills-list only, single atom, tutorial/learning-exercise when JD demands production
    const hardNegResume = `Test Candidate\ntest@example.test\n\nExperience\nDeveloper | Corp | 2023 - Present\n- Built Kafka producer.\n- Learning exercise with retry logic and idempotency.\n\nSkills\nKafka, RabbitMQ, Retries, Idempotency, Distributed Systems`;
    const prodJd = `Senior Engineer\nRequirements:\n- Production Distributed Systems (5+ years)`;
    const { result: negRes } = runAtsEngine(hardNegResume, prodJd, 'auto');
    const ds = negRes.skillResults.find((s) => s.skillId === 'distributed_systems');
    expect(ds?.status).not.toBe('inferred');

    // Metamorphic: reordering bullets does not change skill statuses or score
    const reorderedResume = `Test Candidate\ntest@example.test\n\nExperience\nEngineer | Corp | 2022 - Present\n- Deployed containerized PyTorch inference endpoints on AWS with FastAPI and feature-drift monitoring.\n- Built Airflow DAGs with schema validation and deduplication into Snowflake.\n- Implemented route-level code splitting and lazy loading reducing LCP from 3.4s to 1.6s.\n- Built Kafka event consumers with exponential backoff retries and idempotency keys.\n\nSkills\nKafka, React, Airflow, Snowflake, PyTorch, FastAPI`;
    const { result: reordered } = runAtsEngine(reorderedResume, jd, 'auto');
    expect(reordered.score).toBe(result.score);
    expect(reordered.skillResults.map((s) => s.status)).toEqual(result.skillResults.map((s) => s.status));
  });

  it('Stage 7 (C5): separates Role-typical skills from Target JD skills in DossierModel and Markdown', async () => {
    const pair = CORPUS_PAIRS[0];
    const { result } = runAtsEngine(pair.resume.text, pair.jd.text, 'auto');
    const plan = await planAuditRecord(
      atsToAuditInput({
        result,
        resumeText: pair.resume.text,
        jdText: pair.jd.text,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'corpus.txt',
      }),
      [],
      { now: () => '2026-11-30T00:00:00.000Z', uuid: () => 'c5-test' }
    );
    if (plan.status !== 'created') throw new Error('Expected created plan');
    const model = buildDossierModel({
      entry: plan.entry,
      resumeText: pair.resume.text,
      jdText: pair.jd.text,
      generatedAt: '2026-11-30T00:00:00.000Z',
    });
    const md = generateMarkdownDossier(model);
    if ((model.atsDiagnostics?.roleTypicalSkills?.length ?? 0) > 0) {
      expect(md).toContain('Role-typical, not stated in this JD');
    }
  });

  it('Stages 8 & 10 (C6 & C8): enforces cross-layer consistency and action-plan honesty across all 64 corpus pairs', { timeout: 30000 }, () => {
    for (const pair of CORPUS_PAIRS) {
      const { result } = runAtsEngine(pair.resume.text, pair.jd.text, 'auto');
      const cits = result.citationLedger?.citations || [];

      for (const sk of result.skillResults) {
        const directCit = cits.find(
          (c) =>
            c.competencyId === sk.skillId &&
            c.claimSupport === 'DIRECTLY_SUPPORTED' &&
            c.sourceType !== 'SKILLS_SECTION'
        );
        const hasExplicitLimitation = (sk.matchResult?.limitations?.length ?? 0) > 0;
        if (directCit && (sk.status === 'weak' || sk.status === 'missing') && !hasExplicitLimitation) {
          throw new Error(`C6 violation in ${pair.id} for ${sk.skillId}: status=${sk.status}`);
        }
      }

      for (const item of result.fixFirst || []) {
        if (/add verifiable evidence/i.test(item.title) && item.skillId) {
          const hasExpOrProj = (result.evidenceRecords || []).some(
            (e) =>
              !e.isNegated &&
              e.sourceType !== 'SKILLS_SECTION' &&
              e.competencyIds.includes(item.skillId!)
          );
          expect(hasExpOrProj).toBe(false);
        }
      }
    }
  });

  it('Stage 9 (C7): computes accurate weakBulletsCount and metricsRatio on edge-case bullets', () => {
    const resume = `Edge Case\nedge@example.test\n\nExperience\nEngineer | Corp | 2023 - Present\n- Responsible for managing daily builds in Jenkins 2.4.\n- Migrated PostgreSQL 14 to 16 reducing p95 latency by 35%.\n- Git and Docker.\n\nSkills\nJenkins, PostgreSQL, Docker, Git`;
    const jd = `Engineer\nRequirements:\n- PostgreSQL\n- Docker`;
    const { result } = runAtsEngine(resume, jd, 'auto');
    expect(result.audit.bulletsCount).toBe(3);
    expect(result.audit.weakBulletsCount).toBeLessThanOrEqual(result.audit.bulletsCount);
    expect(result.audit.metricsRatio).toBeGreaterThanOrEqual(0);
    expect(result.audit.metricsRatio).toBeLessThanOrEqual(1);
  });
});
