import { describe, expect, it } from 'vitest';
import { runV51Evaluation } from '../../src/features/ats/v51';

describe('Module 8 — Evidence Allocation, Aggregation & ScoreTrace Integrity (Gate B)', () => {
  it('1. Allows controlled facet reuse across distinct competencies while preventing duplicate metric credit', () => {
    const jd = `
Backend Engineer
Required Qualifications:
- Python
- PostgreSQL
- Pytest
- Redis
`;
    const resume = `
Alex Dev
alex@example.com
Summary
- Reduced billing API latency by 40% using Redis.
Experience
Senior Engineer | Acme | 2022 - 2025
- Built Python API with PostgreSQL queries and Pytest unit tests, reducing billing API latency by 40% using Redis.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const alloc = ev.evidenceAllocation;

    expect(alloc.diagnostics.reused_evidence_count).toBeGreaterThanOrEqual(1);
    expect(alloc.allocations.some(a => a.contribution_type === 'FACET_REUSE')).toBe(true);
    expect(alloc.diagnostics.trace_reconciled).toBe(true);
    expect(alloc.diagnostics.un_traced_dimensions.length).toBe(0);
  });

  it('2. Excludes disputed claims, restricts team outcomes to LIMITED_CONTRIBUTION, and preserves valid tech on invalid metric', () => {
    const jd = `
Backend Engineer
Required Qualifications:
- Python
- React
- Docker
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python service reducing latency from 200 ms to 100 ms, a 90% reduction.
- Built the sole backend React dashboard independently.
- Assisted a senior engineer with the backend React dashboard at Acme.
- Our team deployed Docker containers in production.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const allocs = ev.evidenceAllocation.allocations;

    const pyAlloc = allocs.find(
      a => a.canonical_skill_id === 'python' && a.allocation_decision === 'ALLOCATED_WITH_WARNING'
    );
    expect(pyAlloc).toBeDefined();
    expect(pyAlloc?.metric_reference).toBeNull(); // Invalid metric excluded!

    const dockerAlloc = allocs.find(a => a.canonical_skill_id === 'docker');
    expect(dockerAlloc?.allocation_decision).toBe('LIMITED_CONTRIBUTION');

    if (ev.claimIntegrity.discrepancies.some(d => d.affected_disposition === 'DISPUTED_WITHHOLD_CREDIT')) {
      expect(allocs.some(a => a.allocation_decision === 'EXCLUDED_DISPUTED')).toBe(true);
    }
  });

  it('3. Preserves ANY_OF / ALL_OF / AT_LEAST_N requirement aggregations and replays deterministically', () => {
    const jd = `
Backend Engineer
Required Qualifications:
- Python OR Java
- At least 2 of the following: Docker, Redis, AWS
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Java services deployed with Docker and Redis.
`;
    const ev1 = runV51Evaluation({ jdText: jd, resumeText: resume, evaluationId: 'eval_replay' });
    const ev2 = runV51Evaluation({ jdText: jd, resumeText: resume, evaluationId: 'eval_replay' });

    const stripTiming = (rep: typeof ev1.evidenceAllocation) => ({
      ...rep,
      diagnostics: { ...rep.diagnostics, execution_time_ms: 0 },
    });
    expect(stripTiming(ev1.evidenceAllocation)).toEqual(stripTiming(ev2.evidenceAllocation));

    const orAgg = ev1.evidenceAllocation.requirement_aggregations.find(
      a => a.group_operator === 'ANY_OF'
    );
    expect(orAgg?.group_result).toBe('SATISFIED');
    expect(orAgg?.satisfied_child_ids).toContain('java');
    expect(orAgg?.unsatisfied_child_ids).toContain('python');

    const atLeastAgg = ev1.evidenceAllocation.requirement_aggregations.find(
      a => a.group_operator === 'AT_LEAST_N'
    );
    expect(atLeastAgg?.group_result).toBe('SATISFIED');
    expect(atLeastAgg?.satisfied_child_ids.length).toBeGreaterThanOrEqual(2);
  });
});
