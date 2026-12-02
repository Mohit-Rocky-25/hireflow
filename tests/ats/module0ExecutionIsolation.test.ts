// ============================================================
// Module 0 — V5 / V5.1 Execution Isolation Tests
// Verifies:
// 1. Ordinary runAtsEngine calls execute V5 only (no v51Audit, no V5.1 invocation).
// 2. runAtsWithShadowDiagnostics is the sole shadow entrypoint and runs V5.1 once.
// 3. Explicit shadow status lifecycle: SUCCEEDED, FAILED, NOT_EXECUTED.
// 4. V5.1 exceptions never mutate or invalidate V5 evaluation.
// 5. Repeated evaluations and sequential candidates have zero cross-candidate shadow leakage.
// ============================================================

import { describe, it, expect, vi, afterEach } from 'vitest';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import * as v51Module from '../../src/features/ats/v51';

const ANANYA_RESUME = `
Ananya Rao
ananya.rao@example.com | Hyderabad, India

Experience
Backend Engineer | FinEdge Labs | Jan 2023 - Jan 2025
- Engineered REST APIs using Python and PostgreSQL, reducing p95 latency by 35%.
- Deployed Dockerized services on AWS with CI/CD pipelines.

Skills: Python, PostgreSQL, REST API, Docker, AWS, Git
Education: B.Tech Computer Science, 2023
`;

const DEV_RESUME = `
Dev Malhotra
dev.malhotra@example.com | Bengaluru, India

Experience
Frontend Intern | PixelCraft | Jan 2025 - Jun 2025
- Built React UI components and TypeScript forms.

Skills: React, TypeScript, CSS
Education: B.Tech Computer Science, 2025
`;

const SAMPLE_JD = `
Backend Software Engineer
Required Qualifications:
- Python or Java
- PostgreSQL
- REST API development
- Docker and Git
`;

describe('Module 0 — V5 / V5.1 Execution Isolation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ordinary runAtsEngine executes V5 only and never invokes V5.1 or attaches v51Audit', () => {
    const v51Spy = vi.spyOn(v51Module, 'runV51Evaluation');
    const res = runAtsEngine(ANANYA_RESUME, SAMPLE_JD);

    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(v51Spy).not.toHaveBeenCalled();
    expect('v51Audit' in res.result).toBe(false);
  });

  it('runAtsWithShadowDiagnostics executes V5.1 once, returns SUCCEEDED, and keeps V5 output identical', () => {
    const v51Spy = vi.spyOn(v51Module, 'runV51Evaluation');
    const bundle = runAtsWithShadowDiagnostics(ANANYA_RESUME, SAMPLE_JD);

    expect(v51Spy).toHaveBeenCalledTimes(1);
    expect(bundle.v5Response.success).toBe(true);
    if (!bundle.v5Response.success) return;

    expect('v51Audit' in bundle.v5Response.result).toBe(false);
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (bundle.shadow.status === 'SUCCEEDED') {
      expect(bundle.shadow.evaluation.scoringGate.authorized).toBe(true);
      expect(bundle.shadow.shadowComparison).toBeDefined();
    }

    const standalone = runAtsEngine(ANANYA_RESUME, SAMPLE_JD);
    expect(standalone.success).toBe(true);
    if (!standalone.success) return;
    expect(bundle.v5Response.result).toEqual(standalone.result);
  });

  it('V5.1 exceptions produce FAILED shadow status without affecting V5 response', () => {
    vi.spyOn(v51Module, 'runV51Evaluation').mockImplementation(() => {
      throw new Error('Simulated V5.1 ledger failure');
    });

    const baselineV5 = runAtsEngine(ANANYA_RESUME, SAMPLE_JD);
    const bundle = runAtsWithShadowDiagnostics(ANANYA_RESUME, SAMPLE_JD);

    expect(bundle.v5Response.success).toBe(true);
    expect(bundle.v5Response).toEqual(baselineV5);
    expect(bundle.shadow.status).toBe('FAILED');
    if (bundle.shadow.status === 'FAILED') {
      expect(bundle.shadow.error).toContain('Simulated V5.1 ledger failure');
    }
  });

  it('short-circuited V5 input produces NOT_EXECUTED shadow status without invoking V5.1', () => {
    const v51Spy = vi.spyOn(v51Module, 'runV51Evaluation');
    const bundle = runAtsWithShadowDiagnostics('too short', SAMPLE_JD);

    expect(bundle.v5Response.success).toBe(false);
    expect(v51Spy).not.toHaveBeenCalled();
    expect(bundle.shadow.status).toBe('NOT_EXECUTED');
    if (bundle.shadow.status === 'NOT_EXECUTED') {
      expect(bundle.shadow.reason.length).toBeGreaterThan(0);
    }
  });

  it('repeated evaluations and sequential candidates have zero cross-candidate shadow leakage', () => {
    const first = runAtsWithShadowDiagnostics(ANANYA_RESUME, SAMPLE_JD);
    const second = runAtsWithShadowDiagnostics(DEV_RESUME, SAMPLE_JD);
    const repeatFirst = runAtsWithShadowDiagnostics(ANANYA_RESUME, SAMPLE_JD);

    expect(first.shadow.status).toBe('SUCCEEDED');
    expect(second.shadow.status).toBe('SUCCEEDED');
    expect(repeatFirst.shadow.status).toBe('SUCCEEDED');
    if (
      first.shadow.status !== 'SUCCEEDED' ||
      second.shadow.status !== 'SUCCEEDED' ||
      repeatFirst.shadow.status !== 'SUCCEEDED'
    ) {
      return;
    }

    expect(first.shadow.evaluation.resumeLedger.candidate_name).toBe('Ananya Rao');
    expect(second.shadow.evaluation.resumeLedger.candidate_name).toBe('Dev Malhotra');
    expect(second.shadow.evaluation.resumeSource.documentHash).not.toBe(
      first.shadow.evaluation.resumeSource.documentHash
    );
    expect(repeatFirst.shadow.evaluation.shadowScore).toEqual(first.shadow.evaluation.shadowScore);
    expect(first.v5Response).toEqual(repeatFirst.v5Response);
  });
});
