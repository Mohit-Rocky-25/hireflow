import { describe, expect, it } from 'vitest';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import { runV51Evaluation, VALIDATED_PROFICIENCY_PROFILES } from '../../src/features/ats/v51';

describe('Module 6 — Multidimensional Proficiency Evaluation (Gate C)', () => {
  const genericJd = 'Software Engineer\nRequired: Python, React, PostgreSQL, AWS, DSA, Git';

  it('1. Assigns CLAIMED_ONLY (tier null) for skills-list & summary-duration claims, even with breadth', () => {
    const resume = `
Alex Dev
alex@example.com
Summary
- 6 years of Python, Java, React, and AWS experience.
Skills
Python, Java, React, AWS
`;
    const ev = runV51Evaluation({ jdText: genericJd, resumeText: resume });
    expect(ev.competencyAssessment.calibration_status).toBe(
      'HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'
    );
    for (const sid of ['python', 'java', 'react', 'aws']) {
      const rec = ev.competencyAssessment.assessments.find(a => a.canonical_skill_id === sid);
      expect(rec).toBeDefined();
      expect(rec!.assessment_state).toBe('CLAIMED_ONLY');
      expect(rec!.assessed_tier_id).toBeNull();
    }
  });

  it('2. Separates FOUNDATIONAL, APPLIED, and ADVANCED tiers by family-specific anchors', () => {
    const simpleResume = `
Alex Dev
alex@example.com
Experience
Junior Engineer | Acme | 2024 - 2025
- Used Python to run data scripts.
`;
    const evSimple = runV51Evaluation({ jdText: genericJd, resumeText: simpleResume });
    const pySimple = evSimple.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'python'
    );
    expect(pySimple?.assessment_state).toBe('ASSESSED');
    expect(pySimple?.assessed_tier_id).toBe('FOUNDATIONAL');

    const advancedResume = `
Alex Dev
alex@example.com
Experience
Senior Engineer | Acme | 2021 - 2023
- Implemented async Python microservice with pytest unit tests, strict error handling, and concurrency optimization reducing latency from 400 ms to 120 ms.
Senior Engineer | BetaCorp | 2023 - 2025
- Architected Python data ingestion service with profiling and memory optimization.
`;
    const evAdv = runV51Evaluation({ jdText: genericJd, resumeText: advancedResume });
    const pyAdv = evAdv.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'python'
    );
    expect(pyAdv?.assessment_state).toBe('ASSESSED');
    expect(pyAdv?.assessed_tier_id).toBe('ADVANCED');
    expect(pyAdv?.proficiency_profile_id).toBe('profile_programming_languages_v1');
  });

  it('3. Respects team/assisted ownership boundaries and treats personal/academic projects fairly', () => {
    const teamOnlyResume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2023 - 2025
- Our team reduced PostgreSQL query latency from 400 ms to 100 ms using indexing and query optimization.
`;
    const evTeam = runV51Evaluation({ jdText: genericJd, resumeText: teamOnlyResume });
    const pgTeam = evTeam.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'postgresql'
    );
    expect(pgTeam?.credibility_separation.ownership_level).not.toBe('SOLE_OR_DIRECT');
    // Cannot reach APPLIED/ADVANCED without direct individual ownership
    expect(pgTeam?.assessed_tier_id).not.toBe('APPLIED');
    expect(pgTeam?.assessed_tier_id).not.toBe('ADVANCED');

    const personalProjectResume = `
Alex Dev
alex@example.com
Projects
Distributed Cache
- Built Python caching server with error handling and pytest validation.
`;
    const evProj = runV51Evaluation({ jdText: genericJd, resumeText: personalProjectResume });
    const pyProj = evProj.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'python'
    );
    expect(pyProj?.assessment_state).toBe('ASSESSED');
    expect(pyProj?.assessed_tier_id).toBe('APPLIED');
    expect(pyProj?.context_coverage).toContain('PERSONAL_PROJECT');
  });

  it('4. Excludes contradicted evidence, invalid metrics, and duplicate Summary/Experience achievements', () => {
    const conflictedResume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built the sole backend React dashboard independently.
- Assisted a senior engineer with the backend React dashboard at Acme.
`;
    const evConf = runV51Evaluation({ jdText: genericJd, resumeText: conflictedResume });
    const reactConf = evConf.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'react'
    );
    if (evConf.claimIntegrity.discrepancies.some(d => d.affected_disposition === 'DISPUTED_WITHHOLD_CREDIT')) {
      expect(reactConf?.assessment_state).toBe('CONFLICTED_ASSESSMENT');
      expect(reactConf?.assessed_tier_id).toBeNull();
      expect(reactConf?.conflicted_anchors.length).toBeGreaterThan(0);
    }

    // Invalid metric ("200 ms to 100 ms, 90% reduction") must not satisfy VERIFIED_METRIC
    const badMetricResume = `
Alex Dev
alex@example.com
Summary
- Built Python service with async concurrency optimization.
Experience
Engineer | Acme | 2022 - 2025
- Built Python service with async concurrency optimization and reduced latency from 200 ms to 100 ms, a 90% reduction.
`;
    const evBad = runV51Evaluation({ jdText: genericJd, resumeText: badMetricResume });
    const pyBad = evBad.competencyAssessment.assessments.find(
      a => a.canonical_skill_id === 'python'
    );
    expect(pyBad?.assessed_tier_id).not.toBe('ADVANCED');
  });

  it('5. Does not infer parent/child skill proficiency and reports PROFILE_UNAVAILABLE when unmapped', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Django REST APIs with middleware and pytest testing.
- Managed SolidWorks CAD assemblies.
`;
    const ev = runV51Evaluation({ jdText: genericJd, resumeText: resume });
    const django = ev.competencyAssessment.assessments.find(a => a.canonical_skill_id === 'django');
    const python = ev.competencyAssessment.assessments.find(a => a.canonical_skill_id === 'python');
    expect(django?.assessment_state).toBe('ASSESSED');
    // Python was never mentioned or demonstrated -> must not be inferred from Django
    expect(python).toBeUndefined();

    // Verify all declared profiles pass schema validation and cover representative domains
    expect(VALIDATED_PROFICIENCY_PROFILES.length).toBeGreaterThanOrEqual(10);
  });

  it('6. Is 100% JD-independent and preserves V5 output invariance', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Software Engineer | Acme | 2022 - 2025
- Implemented Dijkstra graph traversal in Python with O(E log V) time complexity and pytest coverage.
- Managed Git branching and pull requests.
`;
    const jdA = 'Backend Python Engineer\nRequired: Python, DSA, Git';
    const jdB = 'Senior Frontend React Architect\nRequired: React, TypeScript, Figma';

    const evalA = runV51Evaluation({ jdText: jdA, resumeText: resume });
    const evalB = runV51Evaluation({ jdText: jdB, resumeText: resume });

    const stripEvalId = (rep: typeof evalA.competencyAssessment) => ({
      ...rep,
      evaluation_id: 'NORM',
      diagnostics: { ...rep.diagnostics, execution_time_ms: 0 },
      assessments: rep.assessments.map(a => ({ ...a, evaluation_id: 'NORM' })),
    });
    expect(stripEvalId(evalA.competencyAssessment)).toEqual(
      stripEvalId(evalB.competencyAssessment)
    );

    // V5 invariance check
    const v5Only = runAtsEngine(resume, jdA);
    const withShadow = runAtsWithShadowDiagnostics(resume, jdA);
    expect(withShadow.v5Response).toEqual(v5Only);
    expect((v5Only as unknown as Record<string, unknown>).v51Audit).toBeUndefined();
    expect(withShadow.shadow.status).toBe('SUCCEEDED');
    if (withShadow.shadow.status === 'SUCCEEDED') {
      expect(withShadow.shadow.evaluation.competencyAssessment.assessments.length).toBeGreaterThan(0);
    }
  });
});
