// ============================================================
// Module 3 — Claim Intelligence, Discrepancy Detection & Evidence Integrity Tests
// Covers Sections 14.A – 14.H:
//   A. Genuine explicit contradictions
//   B. Non-contradictions (duration, progression, distinct projects, missing info)
//   C. Ambiguity & insufficient context
//   D. Evidence disposition & DISMISSED/RESOLVED lifecycle
//   E. Temporal progression behavior
//   F. Candidate & evaluation isolation
//   G. JD independence
//   H. V5 non-interference & performance observability
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  ingestSourceDocument,
  buildResumeFactLedger,
  runClaimIntegrityAnalysis,
  runV51Evaluation,
} from '../../src/features/ats/v51';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';

describe('Module 3 — Claim Intelligence & Discrepancy Integrity Engine', () => {
  it('A. Detects deterministic EXPLICIT_CLAIM_CONFLICT, OWNERSHIP_OR_CONTRIBUTION_INCONSISTENCY, METRIC_INCONSISTENCY, and CALCULATION_INCONSISTENCY', () => {
    const resume = `
Ananya Rao
ananya@example.com

Experience
Backend Engineer | FinEdge | Jan 2024 - Dec 2024
- Independently developed Python billing services.
- Solely architected Apache Kafka consumers.
- Never used Python during my work at FinEdge in 2024.
- Only observed Apache Kafka consumers and never contributed code.
- Reduced checkout API latency by 40% in Q1 2024.
- Reduced checkout API latency by 10% in Q1 2024.
- Reduced database query time from 200ms to 100ms (90% reduction).
`;
    const evalRes = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- Apache Kafka\n- PostgreSQL',
      resumeText: resume,
    });

    const classes = evalRes.claimIntegrity.discrepancies.map(d => d.classification);
    expect(classes).toContain('EXPLICIT_CLAIM_CONFLICT');
    expect(classes).toContain('OWNERSHIP_OR_CONTRIBUTION_INCONSISTENCY');
    expect(classes).toContain('METRIC_INCONSISTENCY');
    expect(classes).toContain('CALCULATION_INCONSISTENCY');

    const conflict = evalRes.claimIntegrity.discrepancies.find(d => d.classification === 'EXPLICIT_CLAIM_CONFLICT')!;
    expect(conflict.certainty).toBe('DETERMINISTIC');
    expect(conflict.resolution_state).toBe('OPEN');
    expect(conflict.affected_canonical_skill_ids).toContain('python');

    // Disputed Python evidence must not receive positive credit in matchingLedger
    const pyMatch = evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'python');
    expect(pyMatch?.match_status).toBe('NOT_DEMONSTRATED');
    expect(pyMatch?.evidence_quality).toBe(0);
  });

  it('B & E. Does NOT misclassify uncorroborated duration, learning->demonstration progression, distinct projects, or missing info as contradictions', () => {
    const resume = `
Dev Malhotra
dev@example.com

Summary
- 5 years of React experience building web applications.

Experience
Frontend Intern | PixelCraft | Jan 2024 - Jun 2024
- Currently learning Kubernetes and planning to adopt Terraform.
- Had no Python experience in 2022.

Backend Engineer | CloudScale | Jan 2025 - Jan 2026
- Built Python REST APIs and React dashboards.
- Built React components as part of a team while owning the authentication module.

Projects
Project Alpha
- Reduced latency by 30% using PostgreSQL indexing.

Project Beta
- Reduced cloud cost by 30% using Docker container tuning.

Skills: Angular, TypeScript
`;
    const evalRes = runV51Evaluation({
      jdText: 'Full Stack Engineer\nRequired:\n- React\n- Python\n- Kubernetes\n- PostgreSQL',
      resumeText: resume,
    });

    const detConflicts = evalRes.claimIntegrity.discrepancies.filter(
      d => d.certainty === 'DETERMINISTIC' && d.classification === 'EXPLICIT_CLAIM_CONFLICT'
    );
    expect(detConflicts.length).toBe(0);

    // 5-year React claim vs 6-month documented -> DURATION_CLAIM_UNCORROBORATED (POTENTIAL), NOT deterministic contradiction
    const durFinding = evalRes.claimIntegrity.discrepancies.find(
      d => d.classification === 'DURATION_CLAIM_UNCORROBORATED'
    );
    expect(durFinding).toBeDefined();
    expect(durFinding?.certainty).toBe('POTENTIAL');

    // Valid React & Python (2025-2026) remain SATISFIED
    const reactMatch = evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'react');
    const pythonMatch = evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'python');
    expect(reactMatch?.match_status).toBe('SATISFIED');
    expect(pythonMatch?.match_status).toBe('SATISFIED');

    // "Currently learning Kubernetes" must NOT be treated as demonstrated implementation
    const k8sMatch = evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'kubernetes');
    expect(k8sMatch?.match_status).toBe('NOT_DEMONSTRATED');
  });

  it('C. Missing timeframe/baseline on differing metrics produces INSUFFICIENT_CONTEXT (SCOPE_AMBIGUITY), not deterministic conflict', () => {
    const resume = `
Kiran Patel
kiran@example.com

Experience
Engineer | Acme | 2023 - 2025
- Improved API latency by 40% on checkout endpoint.
- Improved API latency by 15% on reporting endpoint.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);
    const report = runClaimIntegrityAnalysis(ledger);

    const metricConflicts = report.discrepancies.filter(d => d.classification === 'METRIC_INCONSISTENCY');
    expect(metricConflicts.length).toBe(0);
    expect(report.discrepancies.length).toBe(0);

    const unresDiag = report.unresolved_diagnostics?.find(d => d.comparison_kind === 'METRIC_MISSING_SCOPE');
    expect(unresDiag).toBeDefined();
    expect(unresDiag?.missing_dimensions).toContain('timeframe');
  });

  it('D. Scopes credit withholding strictly to disputed claims; unrelated valid evidence remains eligible and DISMISSED restores eligibility', () => {
    const resume = `
Ananya Rao
ananya@example.com

Experience
Engineer | FinEdge | Jan 2024 - Dec 2024
- Developed Python services for reconciliation.
- Never used Python during FinEdge in 2024.
- Engineered PostgreSQL schemas and Redis caching layers.
`;
    const jd = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL\n- Redis';
    const initial = runV51Evaluation({ jdText: jd, resumeText: resume });

    // Python is disputed -> NOT_DEMONSTRATED; PostgreSQL & Redis remain SATISFIED
    expect(initial.matchingLedger.records.find(m => m.canonical_skill_id === 'python')?.match_status).toBe('NOT_DEMONSTRATED');
    expect(initial.matchingLedger.records.find(m => m.canonical_skill_id === 'postgresql')?.match_status).toBe('SATISFIED');
    expect(initial.matchingLedger.records.find(m => m.canonical_skill_id === 'redis')?.match_status).toBe('SATISFIED');

    // Dismissing the Python conflict restores eligibility cleanly while preserving audit record
    const pyConflict = initial.claimIntegrity.discrepancies.find(d => d.classification === 'EXPLICIT_CLAIM_CONFLICT')!;
    const dismissed = runV51Evaluation({
      jdText: jd,
      resumeText: resume,
      discrepancyResolutions: [
        {
          discrepancy_id: pyConflict.discrepancy_id,
          resolution_state: 'DISMISSED',
          resolution_reference: 'human_review_01',
        },
      ],
    });
    expect(dismissed.claimIntegrity.discrepancies.find(d => d.discrepancy_id === pyConflict.discrepancy_id)?.resolution_state).toBe('DISMISSED');
    expect(dismissed.matchingLedger.records.find(m => m.canonical_skill_id === 'python')?.match_status).toBe('SATISFIED');
  });

  it('F. Enforces candidate and evaluation isolation even with identical candidate names', () => {
    const resumeA = `
Ananya Rao
ananya1@example.com
Experience
Engineer | Alpha | Jan 2024 - Dec 2024
- Developed Python APIs.
`;
    const resumeB = `
Ananya Rao
ananya2@example.com
Experience
Engineer | Beta | Jan 2024 - Dec 2024
- Never used Python at Beta in 2024.
`;
    const docA = ingestSourceDocument(resumeA, { documentKind: 'resume' });
    const docB = ingestSourceDocument(resumeB, { documentKind: 'resume' });
    const lA = buildResumeFactLedger(docA, { evaluationId: 'eval_a' });
    const lB = buildResumeFactLedger(docB, { evaluationId: 'eval_b' });

    const rA = runClaimIntegrityAnalysis(lA);
    const rB = runClaimIntegrityAnalysis(lB);

    expect(rA.discrepancies.length).toBe(0);
    expect(rB.discrepancies.length).toBe(0);
    expect(rA.candidate_id).not.toBe(rB.candidate_id);

    // Deterministic replay
    const rA2 = runClaimIntegrityAnalysis(lA);
    expect(rA2.interpretations).toEqual(rA.interpretations);
    expect(rA2.discrepancies).toEqual(rA.discrepancies);
    expect(rA2.dispositions).toEqual(rA.dispositions);
  });

  it('G & H. Proves JD independence, V5 non-interference, and observability metrics', () => {
    const resume = `
Ananya Rao
ananya@example.com | Hyderabad, India

Experience
Backend Engineer | FinEdge Labs | Jan 2024 - Dec 2024
- Developed scalable Python services and PostgreSQL database schemas for payment reconciliation.
- Deployed Dockerized microservices on AWS with automated CI/CD integration tests.
- Currently learning Rust for future systems projects.

Skills: Python, PostgreSQL, Docker, AWS
Education: B.Tech Computer Science, 2023
`;
    const jd1 = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL';
    const jd2 = 'Systems Engineer\nRequired:\n- Rust\n- C++';

    const eval1 = runV51Evaluation({ jdText: jd1, resumeText: resume });
    const eval2 = runV51Evaluation({ jdText: jd2, resumeText: resume });

    // Strip run-specific evaluation_id from report/findings for JD-independence comparison
    expect(eval1.claimIntegrity.interpretations).toEqual(eval2.claimIntegrity.interpretations);
    expect(eval1.claimIntegrity.dispositions).toEqual(eval2.claimIntegrity.dispositions);
    expect(eval1.claimIntegrity.discrepancies.map(({ evaluation_id: _e, ...rest }) => rest)).toEqual(
      eval2.claimIntegrity.discrepancies.map(({ evaluation_id: _e, ...rest }) => rest)
    );
    expect(eval1.claimIntegrity.diagnostics.execution_time_ms).toBeGreaterThanOrEqual(0);

    // V5 non-interference
    const v5Only = runAtsEngine(resume, jd1);
    const withShadow = runAtsWithShadowDiagnostics(resume, jd1);
    expect(v5Only.success).toBe(true);
    expect(withShadow.v5Response).toEqual(v5Only);
  });

  it('Hardening 1: Scopes ownership conflicts by deliverable & temporal sub-period without false positives', () => {
    const resume = `
Ananya Rao
ananya@example.com

Experience
Backend Engineer | FinEdge | Jan 2023 - Dec 2024
- Solely architected Apache Kafka consumer in 2024.
- Only observed Apache Kafka producer in 2024.
- Only observed PostgreSQL schema in 2023.
- Solely architected PostgreSQL schema in 2024.
- Solely built Redis.
- Only observed Redis.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);
    const report = runClaimIntegrityAnalysis(ledger);

    // Kafka consumer vs producer -> different deliverables -> NO conflict
    expect(report.discrepancies.some(d => d.affected_canonical_skill_ids.includes('kafka'))).toBe(false);
    // PostgreSQL 2023 vs 2024 -> different periods -> NO conflict
    expect(report.discrepancies.some(d => d.affected_canonical_skill_ids.includes('postgresql'))).toBe(false);
    // Redis missing deliverable -> UnresolvedComparisonDiagnostic (not a discrepancy finding)
    expect(report.discrepancies.length).toBe(0);
    const redisDiag = report.unresolved_diagnostics?.find(d => d.comparison_kind === 'OWNERSHIP_MISSING_DELIVERABLE');
    expect(redisDiag).toBeDefined();
    expect(redisDiag?.subject_key).toContain('redis');
  });

  it('Hardening 2: Prevents false metric conflicts across endpoints, populations, baselines, and denominators', () => {
    const resume = `
Kiran Patel
kiran@example.com

Experience
Backend Engineer | CloudScale | Jan 2024 - Dec 2024
- Reduced checkout API latency by 40% in Q1 2024.
- Reduced reporting API latency by 15% in Q1 2024.
- Improved dashboard latency by 50% for enterprise users in Q1 2024.
- Improved dashboard latency by 20% for free-tier users in Q1 2024.
- Reduced search latency from 500ms to 300ms (40% reduction) in Q1 2024.
- Reduced search latency from 200ms to 160ms (20% reduction) in Q1 2024.
- Reduced auth latency by 35% per request in Q1 2024.
- Reduced auth latency by 12% per day in Q1 2024.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);
    const report = runClaimIntegrityAnalysis(ledger);

    expect(report.discrepancies.filter(d => d.classification === 'METRIC_INCONSISTENCY').length).toBe(0);
  });

  it('Hardening 3 & 5: Dismissal restores original support (never promotes LISTED_ONLY/ASSISTED/NEGATED to SATISFIED) and supports RESOLVED/SUPERSEDED lifecycle', () => {
    const resume = `
Ananya Rao
ananya@example.com

Experience
Engineer | FinEdge | Jan 2024 - Dec 2024
- Assisted with Python migration scripts.
- Never used Python during FinEdge in 2024.
- Built Docker containers and solely architected Apache Kafka consumer.
- Only observed Apache Kafka consumer.
`;
    const jd = 'Backend Engineer\nRequired:\n- Python\n- Apache Kafka\n- Docker';
    const initial = runV51Evaluation({ jdText: jd, resumeText: resume });

    const pyConflict = initial.claimIntegrity.discrepancies.find(d => d.affected_canonical_skill_ids.includes('python'))!;
    const kafkaConflict = initial.claimIntegrity.discrepancies.find(d => d.affected_canonical_skill_ids.includes('kafka'))!;
    expect(pyConflict).toBeDefined();
    expect(kafkaConflict).toBeDefined();

    // Dismiss ONLY Python conflict while Kafka remains OPEN; Python must return to ASSISTED (PARTIALLY_SATISFIED, NOT SATISFIED)
    const partialDismiss = runV51Evaluation({
      jdText: jd,
      resumeText: resume,
      discrepancyResolutions: [
        { discrepancy_id: pyConflict.discrepancy_id, resolution_state: 'DISMISSED', resolution_reference: 'rev_py_1' },
      ],
    });
    expect(partialDismiss.matchingLedger.records.find(m => m.canonical_skill_id === 'python')?.match_status).toBe('PARTIALLY_SATISFIED');
    expect(partialDismiss.matchingLedger.records.find(m => m.canonical_skill_id === 'kafka')?.match_status).toBe('NOT_DEMONSTRATED');

    // SUPERSEDED on Kafka requires superseded_by_id and removes Kafka restriction while preserving resolution_history
    const superseded = runV51Evaluation({
      jdText: jd,
      resumeText: resume,
      discrepancyResolutions: [
        {
          discrepancy_id: kafkaConflict.discrepancy_id,
          resolution_state: 'SUPERSEDED',
          resolution_reference: 'amendment_2',
          superseded_by_id: 'disc_newer_99',
        },
      ],
    });
    const supFinding = superseded.claimIntegrity.discrepancies.find(d => d.discrepancy_id === kafkaConflict.discrepancy_id);
    expect(supFinding?.resolution_state).toBe('SUPERSEDED');
    expect(supFinding?.resolution_reference).toBe('amendment_2');
    expect(supFinding?.resolution_history?.length).toBe(1);
  });

  it('Hardening 4b: Narrow Summary exclusion preserves legitimate Summary achievements & metrics while blocking Summary duration-only proficiency', () => {
    const resume = `
Dev Malhotra
dev@example.com

Summary
- 5 years of React experience.
- Built a Python ETL pipeline processing 2000000 records daily.
- Reduced API latency by 35%.

Experience
Analyst | FinCorp | Jan 2024 - Dec 2024
- Maintained SQL reporting dashboards.
`;
    const evalRes = runV51Evaluation({
      jdText: 'Data Engineer\nRequired:\n- React\n- Python\n- SQL',
      resumeText: resume,
    });

    // Duration-only React in Summary -> NOT_DEMONSTRATED and NOT in metricLedger
    expect(evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'react')?.match_status).toBe('NOT_DEMONSTRATED');
    // Legitimate Summary technical achievement (Python ETL) -> SATISFIED, and 35% / 2000000 in metricLedger
    expect(evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'python')?.match_status).toBe('SATISFIED');
    expect(evalRes.metricLedger.some(m => m.original_quote.includes('35%'))).toBe(true);
  });

  it('Hardening 6: Aggregated unresolved diagnostics prevent O(N^2) discrepancy overgeneration on large resumes', () => {
    const bullets = Array.from({ length: 30 }, (_, i) => `- Engineered service module ${i} in Python reducing latency by ${10 + i}%.`).join('\n');
    const largeResume = `Ananya Rao\nananya@example.com\nExperience\nEngineer | Alpha | 2023 - 2025\n${bullets}`;
    const doc = ingestSourceDocument(largeResume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);
    const report = runClaimIntegrityAnalysis(ledger);

    expect(report.discrepancies.length).toBe(0);
    expect(report.unresolved_diagnostics?.length).toBe(1);
    expect(report.unresolved_diagnostics?.[0].comparison_kind).toBe('METRIC_MISSING_SCOPE');
  });

  it('Hardening 7: Resolution governance rejects invalid overrides and supports reopening with history preservation', () => {
    const resume = `
Ananya Rao
ananya@example.com

Experience
Engineer | FinEdge | Jan 2024 - Dec 2024
- Developed Python services.
- Never used Python at FinEdge in 2024.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);
    const base = runClaimIntegrityAnalysis(ledger);
    const conflict = base.discrepancies[0];

    const governed = runClaimIntegrityAnalysis(ledger, {
      resolutions: [
        { discrepancy_id: 'disc_nonexistent', resolution_state: 'DISMISSED', resolution_reference: 'bad' },
        { discrepancy_id: conflict.discrepancy_id, candidate_id: 'other_candidate', resolution_state: 'DISMISSED', resolution_reference: 'cross_cand' },
        { discrepancy_id: conflict.discrepancy_id, resolution_state: 'DISMISSED', resolution_reference: '' },
        { discrepancy_id: conflict.discrepancy_id, resolution_state: 'DISMISSED', resolution_reference: 'missing_ev', supporting_evidence_ids: ['ev_missing'] },
        { discrepancy_id: conflict.discrepancy_id, resolution_state: 'DISMISSED', resolution_reference: 'valid_dismiss', event_order: 1 },
        { discrepancy_id: conflict.discrepancy_id, resolution_state: 'OPEN', resolution_reference: 'reopened_with_new_evidence', event_order: 2 },
      ],
    });

    expect(governed.rejected_resolutions?.length).toBe(4);
    const finalFinding = governed.discrepancies.find(d => d.discrepancy_id === conflict.discrepancy_id)!;
    expect(finalFinding.resolution_state).toBe('OPEN');
    expect(finalFinding.resolution_history?.length).toBe(2);
    expect(finalFinding.resolution_history?.[0]).toMatchObject({ from_state: 'OPEN', to_state: 'DISMISSED' });
    expect(finalFinding.resolution_history?.[1]).toMatchObject({ from_state: 'DISMISSED', to_state: 'OPEN' });
  });

  it('Hardening 4: Summary duration claims preserve SUMMARY provenance, stay out of MetricOutcomeLedger, and never grant demonstrated proficiency', () => {
    const resume = `
Dev Malhotra
dev@example.com

Summary
- 5 years of React experience building enterprise frontends.

Experience
Backend Engineer | CloudScale | Jan 2024 - Dec 2024
- Built Python REST APIs and PostgreSQL schemas.

Skills: Python, PostgreSQL
`;
    const evalRes = runV51Evaluation({
      jdText: 'Frontend Engineer\nRequired:\n- React',
      resumeText: resume,
    });

    const sumFact = evalRes.resumeLedger.facts.find(f => f.fact_type === 'SUMMARY_DURATION_CLAIM');
    expect(sumFact).toBeDefined();
    expect(sumFact?.duration_months).toBe(60);

    const sumEv = evalRes.resumeLedger.evidence.find(e => e.fact_id === sumFact?.fact_id);
    expect(sumEv?.provenance).toBe('SUMMARY');
    expect(evalRes.metricLedger.some(m => m.source_evidence_id === sumEv?.evidence_id)).toBe(false);

    // Summary duration claim alone must NOT grant React SATISFIED proficiency
    const reactMatch = evalRes.matchingLedger.records.find(m => m.canonical_skill_id === 'react');
    expect(reactMatch?.match_status).toBe('NOT_DEMONSTRATED');
  });
});
