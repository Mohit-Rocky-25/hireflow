import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ingestRawText } from '../../src/engine/ingestion/index';
import { runAtsEngine } from '../../src/features/ats/engine';
import { bundleBriefsForGaps } from '../../src/features/suite/briefs/bundleBriefs';

describe('HireFlow v4: End-to-End Synthetic Pipeline & Candidate Flow', () => {
  const rootDir = process.cwd();
  const fixturesDir = path.join(rootDir, 'tests', 'fixtures', 'synthetic');

  const resume1 = fs.readFileSync(path.join(fixturesDir, 'resume_01_strong_cs.txt'), 'utf8');
  const jd1 = fs.readFileSync(path.join(fixturesDir, 'jd_01_campus_sde_fresher.txt'), 'utf8');

  let networkCallCount = 0;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    networkCallCount = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      networkCallCount++;
      return Promise.reject(new Error('Network access strictly blocked in test'));
    }) as any;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('runs complete candidate flow with 100% determinism and zero network egress', () => {
    // 1. Ingestion
    const ingest = ingestRawText(resume1);
    expect(ingest.diagnostics.totalLines).toBeGreaterThan(20);
    expect(ingest.sections.length).toBeGreaterThan(0);
    expect(ingest.entities.degrees.length).toBeGreaterThan(0);

    // 2. ATS analysis (live V5 engine)
    const res1 = runAtsEngine(resume1, jd1);
    expect(res1.success).toBe(true);
    if (!res1.success) return;
    const result1 = res1.result;
    expect(result1.score).toBeGreaterThanOrEqual(0);
    expect(result1.score).toBeLessThanOrEqual(100);
    expect(result1.band).toBeDefined();

    // 3. Repeat to verify strict determinism
    const res2 = runAtsEngine(resume1, jd1);
    expect(res2.success).toBe(true);
    if (!res2.success) return;
    expect(res2.result.score).toBe(result1.score);
    expect(res2.result.band).toBe(result1.band);
    expect(res2.result.skillResults.map((s) => [s.skillId, s.status])).toEqual(
      result1.skillResults.map((s) => [s.skillId, s.status])
    );

    // 4. Gaps & Briefs Bundler
    const missingSkills = result1.skillResults
      .filter((m) => m.status === 'missing')
      .map((m) => m.canonical);
    const bundle = bundleBriefsForGaps(missingSkills.length > 0 ? missingSkills : ['react', 'docker']);
    expect(bundle.totalEstimatedHours).toBeGreaterThanOrEqual(0);

    // 5. Network Egress assertion
    expect(networkCallCount).toBe(0);
  });
});
