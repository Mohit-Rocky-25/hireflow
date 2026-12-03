import { describe, expect, it } from 'vitest';
import {
  buildNormalizedCompetencyReport,
  runV51Evaluation,
  serializeNormalizedReportDeterministic,
  getDefaultKnowledgeGovernanceRegistry,
} from '../../src/features/ats/v51';

describe('Module 9 — Candidate Identity & NormalizedCompetencyReport (Gate C)', () => {
  const jd = 'Backend Engineer\nRequired Qualifications:\n- Python\n- SQL';

  it('1. Enforces strict 5-identity separation and keeps candidate_profile_id null when unbound', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python services with SQL queries.
`;
    const ev = runV51Evaluation({
      jdText: jd,
      resumeText: resume,
      resumeFileName: 'alex_resume_2025.pdf',
      sessionUserId: 'session_user_999',
    });
    const rpt = ev.normalizedReport;

    expect(rpt.document_id).toBe(ev.resumeSource.documentId);
    expect(rpt.parsed_candidate_identity.candidate_name).toBe('Alex Dev');
    expect(rpt.candidate_profile_id).toBeNull();
    expect(rpt.session_user_id).toBe('session_user_999');
    expect(rpt.evaluation_id).toBe(ev.evaluationId);
    expect(rpt.experimental_scoring.designation).toBe(
      'HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'
    );
  });

  it('2. Preserves selected candidate_profile_id when parsed name differs and records conflict', () => {
    const resume = `
John Smith
john@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python services with SQL queries.
`;
    const ev = runV51Evaluation({
      jdText: jd,
      resumeText: resume,
      candidateProfileId: 'profile_ananya_001',
      candidateProfileDisplayName: 'Ananya Rao',
      sessionUserId: 'recruiter_session_42',
    });
    const rpt = ev.normalizedReport;

    expect(rpt.candidate_profile_id).toBe('profile_ananya_001');
    expect(rpt.parsed_candidate_identity.candidate_name).toBe('John Smith');
    expect(rpt.integrity_and_confidence.identity_resolution_status).toBe('AMBIGUOUS');
    expect(rpt.integrity_and_confidence.identity_conflicts.length).toBeGreaterThan(0);
    expect(rpt.session_user_id).toBe('recruiter_session_42');
  });

  it('3. Handles redacted/missing name and isolates same-name candidates & same-document different profiles', () => {
    const redacted = `
[REDACTED]
redacted@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python services with SQL queries.
`;
    const evRed = runV51Evaluation({ jdText: jd, resumeText: redacted });
    expect(evRed.normalizedReport.parsed_candidate_identity.candidate_name).toBeNull();
    expect(evRed.normalizedReport.parsed_candidate_identity.resolution_status).toBe(
      'REDACTED_OR_MISSING'
    );

    const sameDoc = `
Sam Lee
sam@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python services with SQL queries.
`;
    const evP1 = runV51Evaluation({
      jdText: jd,
      resumeText: sameDoc,
      candidateProfileId: 'profile_A',
      evaluationId: 'eval_A',
    });
    const evP2 = runV51Evaluation({
      jdText: jd,
      resumeText: sameDoc,
      candidateProfileId: 'profile_B',
      evaluationId: 'eval_B',
    });
    expect(evP1.normalizedReport.candidate_profile_id).toBe('profile_A');
    expect(evP2.normalizedReport.candidate_profile_id).toBe('profile_B');
    expect(evP1.normalizedReport.report_id).not.toBe(evP2.normalizedReport.report_id);
  });

  it('4. Serializes deterministically and rejects broken or cross-candidate references', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Python services with SQL queries.
`;
    const ev1 = runV51Evaluation({ jdText: jd, resumeText: resume, evaluationId: 'eval_det' });
    const ev2 = runV51Evaluation({ jdText: jd, resumeText: resume, evaluationId: 'eval_det' });
    expect(serializeNormalizedReportDeterministic(ev1.normalizedReport)).toBe(
      serializeNormalizedReportDeterministic(ev2.normalizedReport)
    );

    // Tamper competencyAssessment with broken evidence_id -> must reject
    const kb = getDefaultKnowledgeGovernanceRegistry();
    const brokenCompetency = {
      ...ev1.competencyAssessment,
      assessments: ev1.competencyAssessment.assessments.map((a, i) =>
        i === 0 ? { ...a, supporting_evidence_ids: ['ev_nonexistent_broken'] } : a
      ),
    };
    expect(() =>
      buildNormalizedCompetencyReport({
        evaluationId: ev1.evaluationId,
        jdSource: ev1.jdSource,
        resumeSource: ev1.resumeSource,
        jdLedger: ev1.jdLedger,
        resumeLedger: ev1.resumeLedger,
        claimIntegrity: ev1.claimIntegrity,
        metricLedger: ev1.metricLedger,
        domainEvidence: ev1.domainEvidence,
        competencyReport: brokenCompetency,
        requirementEvaluation: ev1.requirementEvaluation,
        evidenceAllocation: ev1.evidenceAllocation,
        integrityResult: ev1.integrityResult,
        scoringGate: ev1.scoringGate,
        shadowScore: ev1.shadowScore,
        kb,
      })
    ).toThrow(/Broken supporting_evidence_id/);

    // Cross-candidate tampering -> must reject
    const crossCandidateCompetency = {
      ...ev1.competencyAssessment,
      assessments: ev1.competencyAssessment.assessments.map((a, i) =>
        i === 0 ? { ...a, candidate_id: 'cand_imposter' } : a
      ),
    };
    expect(() =>
      buildNormalizedCompetencyReport({
        evaluationId: ev1.evaluationId,
        jdSource: ev1.jdSource,
        resumeSource: ev1.resumeSource,
        jdLedger: ev1.jdLedger,
        resumeLedger: ev1.resumeLedger,
        claimIntegrity: ev1.claimIntegrity,
        metricLedger: ev1.metricLedger,
        domainEvidence: ev1.domainEvidence,
        competencyReport: crossCandidateCompetency,
        requirementEvaluation: ev1.requirementEvaluation,
        evidenceAllocation: ev1.evidenceAllocation,
        integrityResult: ev1.integrityResult,
        scoringGate: ev1.scoringGate,
        shadowScore: ev1.shadowScore,
        kb,
      })
    ).toThrow(/Cross-candidate/);
  });
});
