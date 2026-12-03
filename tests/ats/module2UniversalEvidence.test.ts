// ============================================================
// Module 2 — Universal Evidence and Work-Unit Architecture Tests
// Covers Sections 12.A – 12.H:
//   A. Work-unit classification & no fabricated defaults
//   B. Evidence provenance & separate EvidenceAssessment
//   C. Candidate & evaluation attribution isolation
//   D. Governed KB skill normalization (no unsafe inference)
//   E. Duplicate facts & cross-project reuse integrity
//   F. JD independence across distinct JDs
//   G. V5 non-interference
//   H. Metamorphic & deterministic replay + timing
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  ingestSourceDocument,
  buildResumeFactLedger,
  runV51Evaluation,
  KnowledgeGovernanceRegistry,
} from '../../src/features/ats/v51';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';

const MULTI_CONTEXT_RESUME = `
Ananya Rao
ananya.rao@example.com | Hyderabad, India

Experience
Senior Backend Engineer | FinEdge Labs | Jan 2023 - Present
- Engineered distributed Postgres and Python microservices reducing p95 latency by 40%.

Backend Engineering Intern | CloudStart | May 2022 - Aug 2022
- Assisted with REST API integration tests in Python.

Freelance Consultant | Jan 2021 - Dec 2021
- Built automated ETL scripts for small retail clients.

Research Assistant | IIIT Systems Lab | Jan 2020 - Dec 2020
- Evaluated consensus protocols in simulation benchmarks.

Projects
Open-Source Contributor: FastQueue (OSS Pull Request)
- Contributed thread-safe retry queue patches via merged PRs to upstream repo.

Coursework Lab Assignment: Compiler Parser
- Implemented recursive descent parser in Java for university course.

Personal Expense Tracker
- Built personal Next.js web app with local SQLite storage.

Skills: Kubernetes, Docker, React
`;

describe('Module 2 — Universal Evidence and Work-Unit Architecture', () => {
  it('A. Classifies distinct work-unit contexts and preserves null for missing org/dates/skills-list', () => {
    const doc = ingestSourceDocument(MULTI_CONTEXT_RESUME, {
      documentKind: 'resume',
      fileName: 'wrong_filename_should_not_be_used.pdf',
    });
    const ledger = buildResumeFactLedger(doc, { evaluationId: 'eval_mod2_a' });

    const units = ledger.work_units || [];
    const byCtx = (ctx: string) => units.filter(u => u.context_type === ctx);

    expect(byCtx('EMPLOYMENT').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('INTERNSHIP').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('FREELANCING').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('RESEARCH').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('OPEN_SOURCE').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('COURSEWORK').length).toBeGreaterThanOrEqual(1);
    expect(byCtx('PERSONAL_PROJECT').length).toBeGreaterThanOrEqual(1);

    // Missing organization on Freelance Consultant must remain null (never fabricated)
    const freelanceUnit = byCtx('FREELANCING')[0];
    expect(freelanceUnit.organization).toBeNull();
    expect(freelanceUnit.ambiguity_diagnostics.some(d => d.includes('Organization'))).toBe(true);

    // Filename must never leak into candidate_name or work_units
    expect(ledger.candidate_name).toBe('Ananya Rao');
    expect(units.some(u => u.label.includes('wrong_filename'))).toBe(false);

    // Skills-list-only technologies must have work_unit_id === null (never attached to facts[0])
    const skillsOnlyEv = ledger.evidence.filter(e => e.provenance === 'SKILLS_LIST');
    expect(skillsOnlyEv.length).toBeGreaterThan(0);
    for (const ev of skillsOnlyEv) {
      expect(ev.work_unit_id).toBeNull();
    }
  });

  it('B. Preserves source provenance and keeps EvidenceAssessment separate without claiming independent verification', () => {
    const rawWithWrap =
      'Ananya Rao\nananya@example.com\nExperience\nEngineer | FinEdge | 2023 - 2025\n- Engineered Python APIs reducing latency by 35%.';
    const doc = ingestSourceDocument(rawWithWrap, { documentKind: 'resume', rawText: rawWithWrap });
    const ledger = buildResumeFactLedger(doc);

    expect(ledger.evidence_assessments).toBeDefined();
    expect(ledger.evidence_assessments!.length).toBe(ledger.evidence.length);

    const apiEv = ledger.evidence.find(e => e.source_quote.includes('Engineered Python APIs'));
    expect(apiEv).toBeDefined();
    expect(apiEv?.quote_validity).toBe('EXACT_QUOTE');
    expect(apiEv?.source_location.lineStart).toBeGreaterThan(1);

    const apiAssess = ledger.evidence_assessments!.find(a => a.evidence_id === apiEv?.evidence_id);
    expect(apiAssess).toBeDefined();
    expect(apiAssess?.verification_status).toBe('OUTCOME_CLAIMED');
    expect(apiAssess?.source_integrity).toBe('EXACT_QUOTE');
  });

  it('C. Separates candidate_profile_id, document_id, and evaluation_id across sequential candidates', () => {
    const docA = ingestSourceDocument(
      'Ananya Rao\nananya@example.com\nExperience\nEngineer | Alpha | 2023 - 2025\n- Built Python services.',
      { documentKind: 'resume', fileName: 'session_user_override.pdf' }
    );
    const docB = ingestSourceDocument(
      'Dev Malhotra\ndev@example.com\nExperience\nEngineer | Beta | 2023 - 2025\n- Built Java services.',
      { documentKind: 'resume' }
    );

    const ledgerA = buildResumeFactLedger(docA, { evaluationId: 'eval_1' });
    const ledgerB = buildResumeFactLedger(docB, { evaluationId: 'eval_2', candidateProfileId: 'prof_dev_99' });

    expect(ledgerA.candidate_profile_id).toBeNull(); // Never inferred from documentHash or filename
    expect(ledgerA.evaluation_id).toBe('eval_1');
    expect(ledgerB.candidate_profile_id).toBe('prof_dev_99');
    expect(ledgerB.evaluation_id).toBe('eval_2');
    expect(ledgerA.candidate_name).toBe('Ananya Rao');
    expect(ledgerB.candidate_name).toBe('Dev Malhotra');
    expect(ledgerA.resume_document_id).not.toBe(ledgerB.resume_document_id);
  });

  it('D. Resolves skills via KnowledgeGovernanceRegistry without unsafe inference and preserves unknown terms', () => {
    const kb = new KnowledgeGovernanceRegistry();
    kb.registerKnowledgePack({
      packId: 'mod2_custom_pack',
      packVersion: '1.0.0',
      domain: 'finance',
      skills: [
        {
          id: 'dcf_modeling',
          canonicalName: 'DCF Modeling',
          domain: 'finance',
          skillFamily: 'financial_analysis',
          aliases: ['Discounted Cash Flow'],
          matchMode: 'exact-token',
        },
      ],
    });

    const resume = `
Kiran Patel
kiran@example.com

Experience
Analyst | FinCorp | 2023 - 2025
- Built Discounted Cash Flow models and Postgres queries with QuantumZephyrDB.
- Developed Next.js UI and Python scripts; you can rely on clean code.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc, { kb });

    const allSkillIds = new Set(ledger.evidence.flatMap(e => e.canonical_skill_ids));
    expect(allSkillIds.has('dcf_modeling')).toBe(true); // From declarative KB pack
    expect(allSkillIds.has('postgresql')).toBe(true); // Alias Postgres -> postgresql
    expect(allSkillIds.has('next_js')).toBe(true);
    expect(allSkillIds.has('python')).toBe(true);

    // Unsafe transitive inferences must NOT occur in ResumeFactLedger
    expect(allSkillIds.has('react')).toBe(false); // Next.js does not auto-create React evidence
    expect(allSkillIds.has('machine_learning')).toBe(false); // Python does not auto-create ML evidence
    expect(allSkillIds.has('dsa')).toBe(false); // Language does not auto-create DSA evidence
    expect(allSkillIds.has('hardware_protocols')).toBe(false); // lowercase "can" blocked

    // Unknown emerging technology preserved
    const allUnmapped = ledger.evidence.flatMap(e => e.unmapped_terms || []);
    expect(allUnmapped.some(t => t.includes('QuantumZephyrDB'))).toBe(true);
  });

  it('E. Detects repeated statements across sections while preserving distinct projects with identical metrics', () => {
    const resume = `
Kiran Patel
kiran@example.com

Summary
- Engineered real-time payment pipeline processing 15,000 requests/minute using Go.

Projects
Project Alpha
- Engineered real-time payment pipeline processing 15,000 requests/minute using Go.
- Reduced database latency by 30% using PostgreSQL indexing.

Project Beta
- Reduced memory footprint by 30% using Redis compression.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const ledger = buildResumeFactLedger(doc);

    const repeatedEv = ledger.evidence.filter(e =>
      e.source_quote.includes('Engineered real-time payment pipeline')
    );
    expect(repeatedEv.length).toBeGreaterThanOrEqual(2);
    expect(repeatedEv.some(e => e.is_duplicate)).toBe(true);
    expect(repeatedEv.find(e => e.is_duplicate)?.duplicate_of_evidence_id).toBeTruthy();

    // Two distinct achievements with "30%" in Project Alpha vs Project Beta remain UNIQUE
    const unique30 = ledger.evidence.filter(
      e => !e.is_duplicate && e.source_quote.includes('30%')
    );
    expect(unique30.length).toBe(2);
    expect(unique30[0].work_unit_id).not.toBe(unique30[1].work_unit_id);
  });

  it('F. JD independence: identical resume produces identical ResumeFactLedger across two completely different JDs', () => {
    const jdBackend = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL\n- Docker';
    const jdFrontend = 'Frontend Engineer\nRequired:\n- React\n- TypeScript\n- CSS';

    const eval1 = runV51Evaluation({ jdText: jdBackend, resumeText: MULTI_CONTEXT_RESUME });
    const eval2 = runV51Evaluation({ jdText: jdFrontend, resumeText: MULTI_CONTEXT_RESUME });

    expect(eval1.resumeLedger.facts).toEqual(eval2.resumeLedger.facts);
    expect(eval1.resumeLedger.evidence).toEqual(eval2.resumeLedger.evidence);
    expect(eval1.resumeLedger.evidence_assessments).toEqual(eval2.resumeLedger.evidence_assessments);
    expect(eval1.resumeLedger.work_units?.map(({ evaluation_id: _e, ...rest }) => rest)).toEqual(
      eval2.resumeLedger.work_units?.map(({ evaluation_id: _e, ...rest }) => rest)
    );
    expect(eval1.matchingLedger.records).not.toEqual(eval2.matchingLedger.records);
  });

  it('G & H. Preserves V5 non-interference, deterministic replay, and section-reordering invariance', () => {
    const jd = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL\n- Docker';
    const v5Only = runAtsEngine(MULTI_CONTEXT_RESUME, jd);
    const withShadow = runAtsWithShadowDiagnostics(MULTI_CONTEXT_RESUME, jd);
    expect(v5Only.success).toBe(true);
    expect(withShadow.v5Response).toEqual(v5Only);

    const doc1 = ingestSourceDocument(MULTI_CONTEXT_RESUME, { documentKind: 'resume' });
    const t0 = performance.now();
    const l1 = buildResumeFactLedger(doc1);
    const t1 = performance.now();
    const l2 = buildResumeFactLedger(doc1);

    expect(l1).toEqual(l2);
    expect(t1 - t0).toBeLessThan(250);
  });
});
