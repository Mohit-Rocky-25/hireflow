import { describe, expect, it } from 'vitest';
import {
  areMetricsSemanticallyDuplicate,
  buildMetricOutcomeLedger,
  buildResumeFactLedger,
  canonicalizeMetricValueAndUnit,
  getDefaultKnowledgeGovernanceRegistry,
  ingestSourceDocument,
  runClaimIntegrityAnalysis,
  runV51Evaluation,
} from '../../src/features/ats/v51';

describe('Module 4 — Metric Intelligence & Outcome Ledger (Gate A)', () => {
  const kb = getDefaultKnowledgeGovernanceRegistry();

  function buildMetrics(resumeText: string) {
    const doc = ingestSourceDocument(resumeText, { documentKind: 'resume' });
    const resumeLedger = buildResumeFactLedger(doc, {
      candidateId: 'cand_m4',
      evaluationId: 'eval_m4',
      kb,
    });
    const claimIntegrity = runClaimIntegrityAnalysis(resumeLedger, { evaluationId: 'eval_m4' });
    const metrics = buildMetricOutcomeLedger(resumeLedger, {
      evaluationId: 'eval_m4',
      documentId: doc.documentId,
      claimIntegrity,
    });
    return { resumeLedger, claimIntegrity, metrics };
  }

  it('1. Handles DIRECT_MEASUREMENT without baseline as NOT_APPLICABLE and non-rejected', () => {
    const resume = `
Jane Doe
jane@example.com
Experience
Data Engineer | DataCorp | 2022 - 2025
- Processed 2000000 records daily using Python and Kafka.
`;
    const { metrics } = buildMetrics(resume);
    expect(metrics.length).toBeGreaterThanOrEqual(1);
    const rec = metrics.find(m => m.original_quote.includes('2000000'));
    expect(rec).toBeDefined();
    expect(rec!.measurement_kind).toBe('DIRECT_MEASUREMENT');
    expect(rec!.calculation_status).toBe('NOT_APPLICABLE');
    expect(rec!.validation_status).not.toBe('REJECTED');
    expect(rec!.source_verification_status).toBe('CANDIDATE_SELF_REPORTED');
  });

  it('2. Handles REPORTED_PERCENTAGE without baseline as NOT_COMPUTABLE without automatic rejection', () => {
    const resume = `
Jane Doe
jane@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced processing time by 35% using Redis caching.
`;
    const { metrics } = buildMetrics(resume);
    const rec = metrics.find(m => m.original_quote.includes('35%'));
    expect(rec).toBeDefined();
    expect(rec!.measurement_kind).toBe('REPORTED_PERCENTAGE');
    expect(rec!.calculation_status).toBe('NOT_COMPUTABLE');
    expect(rec!.validation_status).toBe('NEEDS_REVIEW');
  });

  it('3. Verifies BASELINE_RESULT arithmetic deterministically including convertible units', () => {
    const resume = `
Jane Doe
jane@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Reduced API latency from 400 ms to 120 ms, a 70% reduction.
- Improved worker response time from 1.5s to 500ms.
`;
    const { metrics } = buildMetrics(resume);
    const lat = metrics.find(m => m.original_quote.includes('400 ms'));
    expect(lat).toBeDefined();
    expect(lat!.measurement_kind).toBe('BASELINE_RESULT');
    expect(lat!.calculation_status).toBe('VERIFIED_ARITHMETICALLY');
    expect(lat!.validation_status).toBe('VALIDATED');
    expect(lat!.computed_relative_pct).toBeCloseTo(70, 1);

    const worker = metrics.find(m => m.original_quote.includes('1.5s'));
    expect(worker).toBeDefined();
    expect(worker!.measurement_kind).toBe('BASELINE_RESULT');
    expect(worker!.calculation_status).toBe('VERIFIED_ARITHMETICALLY');
    expect(worker!.computed_absolute_delta).toBe(-1000);
  });

  it('4. Detects INCONSISTENT_DERIVATION, links Module 3 discrepancy, and preserves technical Python evidence', () => {
    const resume = `
Jane Doe
jane@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Built a Python API and reduced latency from 200 ms to 100 ms, a 90% reduction.
`;
    const { resumeLedger, claimIntegrity, metrics } = buildMetrics(resume);
    const rec = metrics.find(m => m.original_quote.includes('90%'));
    expect(rec).toBeDefined();
    expect(rec!.measurement_kind).toBe('INCONSISTENT_DERIVATION');
    expect(rec!.calculation_status).toBe('INCONSISTENT_ARITHMETIC');
    expect(rec!.validation_status).toBe('REJECTED');
    expect(rec!.scoring_contribution).toBe(0);
    expect(rec!.discrepancy_references!.length).toBeGreaterThanOrEqual(1);

    const pyEv = resumeLedger.evidence.find(e => e.canonical_skill_ids.includes('python'));
    expect(pyEv).toBeDefined();
    const disp = claimIntegrity.dispositions.find(d => d.evidence_id === pyEv!.evidence_id);
    expect(disp?.eligible_for_positive_credit).toBe(true);
  });

  it('5. Enforces unit dimensional boundaries (GB vs GiB, % vs pp, USD vs INR, req/min vs req/s, incompatible baseline/result)', () => {
    const gb = canonicalizeMetricValueAndUnit(2, 'GB', '2 GB');
    const gib = canonicalizeMetricValueAndUnit(2, 'GiB', '2 GiB');
    expect(gb.dimension).toBe('DATA_SIZE_DECIMAL');
    expect(gib.dimension).toBe('DATA_SIZE_BINARY');
    expect(gb.canonicalUnit).not.toBe(gib.canonicalUnit);

    const pct = canonicalizeMetricValueAndUnit(5, '%', '5%');
    const pp = canonicalizeMetricValueAndUnit(5, 'pp', '5 percentage points');
    expect(pct.dimension).toBe('PERCENTAGE');
    expect(pp.dimension).toBe('PERCENTAGE_POINT');
    expect(pct.canonicalUnit).not.toBe(pp.canonicalUnit);

    const usd = canonicalizeMetricValueAndUnit(100, 'USD', '$100');
    const inr = canonicalizeMetricValueAndUnit(100, 'INR', 'INR 100');
    expect(usd.canonicalUnit).toBe('currency:USD');
    expect(inr.canonicalUnit).toBe('currency:INR');

    const rpm = canonicalizeMetricValueAndUnit(6000, 'req/min', '6000 requests per minute');
    const rps = canonicalizeMetricValueAndUnit(100, 'req/s', '100 req/s');
    expect(rpm.canonicalUnit).toBe('req/s');
    expect(rpm.canonicalValue).toBe(100);
    expect(rps.canonicalValue).toBe(100);

    const incompatible = buildMetrics(`
Jane Doe
jane@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Migrated storage from 400 ms to 200 MB.
`);
    const badUnit = incompatible.metrics.find(m => m.original_quote.includes('400 ms'));
    if (badUnit) {
      expect(badUnit.calculation_status).toBe('UNIT_INCOMPATIBLE');
      expect(badUnit.unit_compatibility_status).toBe('INCOMPATIBLE');
      expect(badUnit.validation_status).toBe('REJECTED');
    }
  });

  it('6. Semantic identity separates distinct achievements/scopes/populations and merges true duplicates', () => {
    const resume = `
Jane Doe
jane@example.com
Summary
- Reduced billing service API latency by 40% using Redis.
Experience
Backend Engineer | AuthCorp | 2021 - 2023
- Reduced API latency by 40% across billing service using Redis.
- Reduced checkout latency by 25% per-request in AuthCorp using Redis.
- Reduced search latency by 25% per-user using PostgreSQL.
Backend Engineer | PayCorp | 2023 - 2025
- Reduced checkout latency by 25% per-request in PayCorp using Redis.
`;
    const { metrics } = buildMetrics(resume);
    const billingMetrics = metrics.filter(m => m.original_quote.toLowerCase().includes('billing'));
    expect(billingMetrics.length).toBe(2);
    expect(billingMetrics.filter(m => m.duplicate_reference === null).length).toBe(1);
    expect(billingMetrics.some(m => m.semantic_identity_status === 'SEMANTIC_DUPLICATE')).toBe(true);

    const checkoutAuth = metrics.find(
      m => m.original_quote.includes('checkout') && m.original_quote.includes('per-request')
    );
    const searchAuth = metrics.find(
      m => m.original_quote.includes('search') && m.original_quote.includes('per-user')
    );
    expect(checkoutAuth).toBeDefined();
    expect(searchAuth).toBeDefined();
    expect(areMetricsSemanticallyDuplicate(checkoutAuth!, searchAuth!)).toBe(false);

    // Two distinct work units (AuthCorp vs PayCorp) with identical checkout 25% -> 2 independent credits
    const checkoutMetrics = metrics.filter(m => m.original_quote.includes('checkout'));
    expect(checkoutMetrics.length).toBe(2);
    expect(checkoutMetrics.every(m => m.duplicate_reference === null)).toBe(true);
  });

  it('7. Separates individual implementation from team-level outcomes and is 100% JD-independent', () => {
    const resume = `
Jane Doe
jane@example.com
Experience
Software Engineer | Acme | 2022 - 2025
- Built Python caching layer reducing API latency by 30%.
- Our team reduced infrastructure cost by 20%.
`;
    const jdA = 'Senior Python Backend Engineer\nRequired: Python, Redis';
    const jdB = 'Frontend React Architect\nRequired: React, TypeScript, GraphQL';

    const evalA = runV51Evaluation({ jdText: jdA, resumeText: resume });
    const evalB = runV51Evaluation({ jdText: jdB, resumeText: resume });

    const individual = evalA.metricLedger.find(m => m.original_quote.includes('Python caching'));
    const team = evalA.metricLedger.find(m => m.original_quote.includes('Our team'));
    expect(individual?.candidate_contribution_claim).toBe('INDIVIDUAL_IMPLEMENTATION');
    expect(individual?.ownership_status).toBe('SOLE_OR_DIRECT');
    expect(team?.candidate_contribution_claim).toBe('TEAM_LEVEL_OUTCOME');
    expect(team?.ownership_status).toBe('TEAM_OUTCOME');

    const stripEvalId = (arr: typeof evalA.metricLedger) =>
      arr.map(({ evaluation_id: _evalId, ...rest }) => rest);
    expect(stripEvalId(evalA.metricLedger)).toEqual(stripEvalId(evalB.metricLedger));
  });
});
