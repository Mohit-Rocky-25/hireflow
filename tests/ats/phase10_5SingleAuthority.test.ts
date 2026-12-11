// ============================================================
// HIREFLOW ATS RESUME ROASTER — PHASE 10.5
// Single Authoritative Scoring Engine & Quick Roast Projection Suite
// ============================================================

import { describe, it, expect } from 'vitest';
import {
   runAtsEngine as _runAtsEngineBase,
       } from '../../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, o);
import {
  BENCHMARK_A_V2_PAYTECH_RESUME,
  BENCHMARK_A_JD,
  BENCHMARK_B_V2_DATAFLOW_RESUME,
  BENCHMARK_B_JD,
} from '../../src/features/ats/fixtures/benchmarkFixtures';

const ANCHOR_NOV_2024 = new Date(2024, 10, 24);

describe('Phase 10.5: Single Authoritative Scoring Engine & Quick Roast Migration', () => {




  it('surfaces contradicted skills as contradicted gaps and never promotes them into quickRoast strengths', () => {
    const contradictedResume = `
Arjun Verma
arjun.verma@example.com | +91 99000 11223
linkedin.com/in/arjunverma

EXPERIENCE
Backend Engineer | FinScale | Jan 2020 - Present
- Built distributed payment APIs in Python and FastAPI serving 8,000 RPS with 35ms p99 latency.
- Migrated away from Docker and deprecated legacy Docker containers in favor of bare-metal Nomad scheduling.
- Optimized PostgreSQL queries reducing database CPU load by 40%.

EDUCATION
B.E. Computer Science | Anna University | 2015 - 2019

SKILLS
Python, FastAPI, PostgreSQL
    `.trim();

    const jd = `
Senior Backend Engineer
Requirements:
- Python and FastAPI backend services
- PostgreSQL database optimization
- Production experience with Docker
- Required: 3+ years of professional software engineering experience
    `.trim();

    const response = runAtsEngine(contradictedResume, jd, { today: ANCHOR_NOV_2024 });
    expect(response.success).toBe(true);
    if (!response.success) return;

    const { result } = response;
    const dockerSkill = result.skillResults.find(s => s.skillId === 'docker');
    expect(dockerSkill?.matchResult?.status).toBe('CONTRADICTED');

    expect(result.quickRoast?.strengths.some(s => s.title.toLowerCase().includes('docker'))).toBe(false);
    expect(result.quickRoast?.gaps.some(g => g.gapType === 'contradicted' && g.title.toLowerCase().includes('docker'))).toBe(true);
    expect(result.applicationGuidance).not.toBe('Ready to apply');
    for (const s of result.quickRoast?.strengths || []) {
      expect(contradictedResume).toContain(s.evidenceQuote);
    }
  });

  it('maintains 100% determinism across repeated calls', () => {
    const run1 = runAtsEngine(BENCHMARK_A_V2_PAYTECH_RESUME, BENCHMARK_A_JD, { today: ANCHOR_NOV_2024 });
    const run2 = runAtsEngine(BENCHMARK_A_V2_PAYTECH_RESUME, BENCHMARK_A_JD, { today: ANCHOR_NOV_2024 });
    const runCrlf = runAtsEngine(
      BENCHMARK_A_V2_PAYTECH_RESUME.replace(/\n/g, '\r\n'),
      BENCHMARK_A_JD.replace(/\n/g, '\r\n'),
      { today: ANCHOR_NOV_2024 }
    );

    expect(run1.success).toBe(true);
    expect(run2.success).toBe(true);
    expect(runCrlf.success).toBe(true);
    if (!run1.success || !run2.success || !runCrlf.success) return;

    expect(run1.result.score).toBe(run2.result.score);
    expect(run1.result.subscores).toEqual(run2.result.subscores);
    expect(run1.result.trace).toEqual(run2.result.trace);
    expect(run1.result.quickRoast).toEqual(run2.result.quickRoast);
    expect(run1.result.applicationGuidance).toBe(run2.result.applicationGuidance);
    expect(run1.result.seniorityMatchResult).toEqual(run2.result.seniorityMatchResult);
    expect(run1.result.metricEvidences).toEqual(run2.result.metricEvidences);

    // CRLF vs LF invariance for scores, trace, quickRoast, seniority, and metric values
    expect(runCrlf.result.score).toBe(run1.result.score);
    expect(runCrlf.result.subscores).toEqual(run1.result.subscores);
    expect(runCrlf.result.trace).toEqual(run1.result.trace);
    expect(runCrlf.result.quickRoast).toEqual(run1.result.quickRoast);
    expect(runCrlf.result.applicationGuidance).toBe(run1.result.applicationGuidance);
    expect(runCrlf.result.seniorityMatchResult).toEqual(run1.result.seniorityMatchResult);
    const stripDocOffsets = (items: typeof run1.result.metricEvidences) =>
      (items || []).map(({ documentStart: _ds, documentEnd: _de, ...rest }) => rest);
    expect(stripDocOffsets(runCrlf.result.metricEvidences)).toEqual(stripDocOffsets(run1.result.metricEvidences));
  });

});
