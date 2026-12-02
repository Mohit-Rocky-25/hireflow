// ============================================================
// HireFlow V5.1 P0 — Regression, Dynamic Mutation & Property Tests
// Covers Sections 19 & 20 (Tests A–P) and Acceptance Criteria.
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  runV51Evaluation,
  KnowledgeGovernanceRegistry,
  JdSnapshotStore,
  evaluateRequirementLogic,
  compareV5VsV51Shadow,
  validateRewriteFactualPreservation,
  RequirementLogicNode,
} from '../../src/features/ats/v51';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';

const VERTEXCORE_BACKEND_JD = `
Associate Backend Software Engineer
Company: VertexCore Systems
Location: Bengaluru, India

About Us:
At VertexCore Systems, you can build high-scale financial APIs that serve millions of users.

Required Qualifications:
- Proficiency in Python or Java
- Experience with PostgreSQL or MySQL
- Software Testing and Debugging:
  - Unit testing fundamentals
  - API testing fundamentals
  - Application debugging
- RESTful APIs and Git

Responsibilities:
- Design and maintain backend services using Kubernetes and Terraform in production

Preferred Qualifications:
- Microservices architecture
- Docker
`;

const ANANYA_RAO_RESUME = `
Ananya Rao
ananya.rao@example.com | +91 91234 56789 | Hyderabad, India

Experience
Backend Engineering Intern | FinEdge Labs | Jan 2025 - Jun 2025
- Engineered RESTful APIs in Python and FastAPI for transaction reconciliation.
- Wrote automated unit testing and API testing suites with pytest, achieving 92% coverage.
- Built PostgreSQL schema migrations and optimized query latency from 200ms to 100ms (50% reduction).

Projects
Distributed Task Queue
- Implemented asynchronous job processing in Python with Redis.

Skills
Python, PostgreSQL, REST APIs, Git, pytest, Docker
`;

const DEV_MALHOTRA_RESUME = `
Dev Malhotra
dev.malhotra@example.com | +91 98765 43210 | Pune, India

Experience
IT Operations Intern | CloudServe India | Jan 2025 - Jun 2025
- Assisted with monitoring production Linux servers and triaging incident tickets.
- Participated in MySQL backup verification and application debugging drills.

Skills
Java, MySQL, Linux, Git
`;

describe('HireFlow V5.1 P0 — Regression & Universal Grounding', () => {
  it('VertexCore Batch 02: Ananya Rao & Dev Malhotra share identical JD snapshot, zero Hardware Communication Protocols hallucination, OR-groups & internships preserved', () => {
    const store = new JdSnapshotStore();

    const ananyaEval = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: ANANYA_RAO_RESUME,
      jdFileName: 'vertexcore_jd.txt',
      resumeFileName: 'ananya_rao.txt',
      jdSnapshotStore: store,
    });

    const devEval = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: DEV_MALHOTRA_RESUME,
      jdFileName: 'vertexcore_jd.txt',
      resumeFileName: 'dev_malhotra.txt',
      jdSnapshotStore: store,
    });

    // 1. Hardware Communication Protocols is absent (no "can" modal hallucination)
    expect(
      ananyaEval.jdLedger.requirements.some(r =>
        r.normalized_name.toLowerCase().includes('hardware communication')
      )
    ).toBe(false);

    // 2. Legacy analyzeJobDescription also no longer hallucinates Hardware Communication Protocols on "can"
    const legacyJd = analyzeJobDescription(VERTEXCORE_BACKEND_JD);
    expect(
      legacyJd.requiredSkills.some(s => s.skillId === 'hardware_protocols')
    ).toBe(false);

    // 3. Same canonical JD snapshot for both candidates (cache hit on second)
    expect(ananyaEval.jdCacheHit).toBe(false);
    expect(devEval.jdCacheHit).toBe(true);
    expect(ananyaEval.jdLedger.jd_hash).toBe(devEval.jdLedger.jd_hash);
    expect(ananyaEval.jdLedger.requirements.map(r => r.canonical_skill_id)).toEqual(
      devEval.jdLedger.requirements.map(r => r.canonical_skill_id)
    );

    // 4. Python OR Java & PostgreSQL OR MySQL are ANY_OF groups
    const langGroup = ananyaEval.jdLedger.requirements.find(
      r => r.logical_operator === 'ANY_OF' && r.normalized_name.includes('Python')
    );
    expect(langGroup).toBeDefined();
    expect(langGroup?.requirement_priority).toBe('MANDATORY');

    const dbGroup = ananyaEval.jdLedger.requirements.find(
      r => r.logical_operator === 'ANY_OF' && r.normalized_name.includes('PostgreSQL')
    );
    expect(dbGroup).toBeDefined();

    // 5. Microservices remains PREFERRED
    const microReq = ananyaEval.jdLedger.requirements.find(
      r => r.canonical_skill_id === 'microservices'
    );
    expect(microReq?.requirement_priority).toBe('PREFERRED');

    // 6. Responsibilities (Kubernetes, Terraform) are NOT converted into mandatory skills
    const k8sReq = ananyaEval.jdLedger.requirements.find(
      r => r.canonical_skill_id === 'kubernetes'
    );
    expect(k8sReq).toBeUndefined();

    // 7. Internships are separated from full-time employment
    expect(ananyaEval.resumeLedger.candidate_name).toBe('Ananya Rao');
    expect(ananyaEval.resumeLedger.experience_summary.internship_experience_months).toBeGreaterThan(0);
    expect(ananyaEval.resumeLedger.experience_summary.total_professional_experience_months).toBe(0);

    expect(devEval.resumeLedger.candidate_name).toBe('Dev Malhotra');
    expect(devEval.resumeLedger.experience_summary.internship_experience_months).toBeGreaterThan(0);
    expect(devEval.resumeLedger.experience_summary.total_professional_experience_months).toBe(0);

    // 8. Ananya satisfies Python OR Java -> Java is NOT in missing_mandatory learning path
    const javaGap = ananyaEval.learningPath.missing_mandatory.find(
      i => i.canonical_skill_id === 'java'
    );
    expect(javaGap).toBeUndefined();

    // 9. Scoring gate authorized with preserved 40/25/20/15 weights
    expect(ananyaEval.scoringGate.authorized).toBe(true);
    expect(ananyaEval.scoringGate.preserved_pillar_weights).toEqual({
      hardSkills: 0.4,
      evidenceQuality: 0.25,
      fresherReadiness: 0.2,
      formatSafety: 0.15,
    });
  });
});

describe('HireFlow V5.1 P0 — Dynamic & Adversarial Mutation Tests (A–P)', () => {
  it('Test A: Injecting an unrelated skill into ROLE_TYPICAL KB must NOT create a JD requirement', () => {
    const kb = new KnowledgeGovernanceRegistry();
    kb.registerRoleTypicalContext('backend_engineer', 'graphql');
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL',
      resumeText: ANANYA_RAO_RESUME,
      kb,
    });
    expect(res.jdLedger.requirements.some(r => r.canonical_skill_id === 'graphql')).toBe(false);
  });

  it('Test B: Explicitly adding Hardware Communication Protocols (I2C, SPI, CAN Bus) to JD extracts it with source priority (no blacklist)', () => {
    const res = runV51Evaluation({
      jdText: 'Embedded Engineer\nRequired:\n- Hardware Communication Protocols (I2C, SPI, CAN Bus)',
      resumeText: ANANYA_RAO_RESUME,
    });
    const hwReq = res.jdLedger.requirements.find(r => r.canonical_skill_id === 'hardware_protocols');
    expect(hwReq).toBeDefined();
    expect(hwReq?.requirement_priority).toBe('MANDATORY');
    expect(hwReq?.scoreable).toBe(true);
  });

  it('Test C: Changing Python OR Java to Python AND Java updates requirement AST & evaluation', () => {
    const resOr = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python or Java',
      resumeText: ANANYA_RAO_RESUME,
    });
    const resAnd = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python and Java',
      resumeText: ANANYA_RAO_RESUME,
    });

    expect(resOr.jdLedger.requirements.some(r => r.logical_operator === 'ANY_OF')).toBe(true);
    expect(resAnd.jdLedger.requirements.some(r => r.canonical_skill_id === 'python')).toBe(true);
    expect(resAnd.jdLedger.requirements.some(r => r.canonical_skill_id === 'java')).toBe(true);
    // Ananya has Python only -> satisfied under OR, missing Java under AND
    const javaMatchAnd = resAnd.matchingLedger.records.find(r => r.canonical_skill_id === 'java');
    expect(javaMatchAnd?.match_status).toBe('NOT_DEMONSTRATED');
  });

  it('Test D: Unknown explicit skill (ZigzagDB) absent from ontology is preserved as provisional concept', () => {
    const resumeWithZigzag = ANANYA_RAO_RESUME.replace(
      'Projects',
      '- Built data pipelines using ZigzagDB.\n\nProjects'
    );
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- ZigzagDB\n- Python',
      resumeText: resumeWithZigzag,
    });
    const prov = res.jdLedger.requirements.find(r => r.raw_skill_phrase === 'ZigzagDB');
    expect(prov).toBeDefined();
    expect(prov?.is_provisional_concept).toBe(true);
    expect(prov?.validation_status).toBe('NEEDS_REVIEW');
    expect(prov?.scoreable).toBe(false);
    expect(res.jdLedger.provisional_concepts.some(c => c.raw_phrase === 'ZigzagDB')).toBe(true);
    expect(res.scoringGate.excluded_requirement_ids).toContain(prov?.requirement_id);
    expect(res.scoringGate.authorized_requirement_ids).not.toContain(prov?.requirement_id);

    const match = res.matchingLedger.records.find(m => m.requirement_id === prov?.requirement_id);
    expect(match?.match_status).toBe('SATISFIED');
    expect(match?.scoring_eligibility).toBe('EXCLUDED_NON_SCOREABLE');
  });

  it('Test E: Changing Docker from preferred to mandatory updates priority from JD', () => {
    const prefRes = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\nPreferred:\n- Docker',
      resumeText: ANANYA_RAO_RESUME,
    });
    const mustRes = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- Docker',
      resumeText: ANANYA_RAO_RESUME,
    });
    expect(prefRes.jdLedger.requirements.find(r => r.canonical_skill_id === 'docker')?.requirement_priority).toBe('PREFERRED');
    expect(mustRes.jdLedger.requirements.find(r => r.canonical_skill_id === 'docker')?.requirement_priority).toBe('MANDATORY');
  });

  it('Test F: Ambiguous unparenthesized compound expression ("Python or Java and SQL") stays UNRESOLVED without penalty', () => {
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python or Java and SQL',
      resumeText: ANANYA_RAO_RESUME,
    });
    const unresolved = res.jdLedger.requirements.find(r => r.logical_operator === 'UNRESOLVED');
    expect(unresolved).toBeDefined();
    expect(unresolved?.validation_status).toBe('AMBIGUOUS');
    expect(unresolved?.scoreable).toBe(false);
    expect(res.scoringGate.excluded_requirement_ids).toContain(unresolved?.requirement_id);
    expect(res.scoringGate.authorized).toBe(true);
  });

  it('Test G: Duplicate aliases / overlapping requirement wording do not create duplicate scoreable requirements', () => {
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- PostgreSQL\n- Postgres\n- PostgreSQL database',
      resumeText: ANANYA_RAO_RESUME,
    });
    const pgReqs = res.jdLedger.requirements.filter(
      r => r.canonical_skill_id === 'postgresql' && r.scoreable
    );
    expect(pgReqs.length).toBe(1);
  });

  it('Test H: Resume with duplicated sections detects duplication without deleting distinct experience', () => {
    const duplicatedResume = `${ANANYA_RAO_RESUME}\n\nExperience\nBackend Engineering Intern | FinEdge Labs | Jan 2025 - Jun 2025\n- Engineered RESTful APIs in Python and FastAPI for transaction reconciliation.\n- Wrote automated unit testing and API testing suites with pytest, achieving 92% coverage.\n- Built PostgreSQL schema migrations and optimized query latency from 200ms to 100ms (50% reduction).\n`;
    const res = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: duplicatedResume,
    });
    expect(res.resumeLedger.duplicate_block_ids.length).toBeGreaterThan(0);
    expect(res.integrityResult.discrepancies.some(d => d.detector_id === 'DUPLICATE_RESUME_BLOCKS')).toBe(true);
  });

  it('Test I: New role family not in KB extracts explicit requirements without role-template dependence', () => {
    const res = runV51Evaluation({
      jdText: 'Quantum Bio-Photonics Architect\nRequired:\n- Qiskit\n- PhotonicsLab\n- Python',
      resumeText: ANANYA_RAO_RESUME,
    });
    expect(res.jdLedger.requirements.some(r => r.raw_skill_phrase === 'Qiskit')).toBe(true);
    expect(res.jdLedger.requirements.some(r => r.raw_skill_phrase === 'PhotonicsLab')).toBe(true);
  });

  it('Test J: Changed JD with same filename invalidates cache via content hash', () => {
    const store = new JdSnapshotStore();
    const r1 = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python',
      resumeText: ANANYA_RAO_RESUME,
      jdFileName: 'role.txt',
      jdSnapshotStore: store,
    });
    const r2 = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Go',
      resumeText: ANANYA_RAO_RESUME,
      jdFileName: 'role.txt',
      jdSnapshotStore: store,
    });
    expect(r1.jdSource.documentHash).not.toBe(r2.jdSource.documentHash);
    expect(r2.jdCacheHit).toBe(false);
    expect(r2.jdLedger.requirements.some(r => r.canonical_skill_id === 'go')).toBe(true);
  });

  it('Test K: KB update produces controlled impact report while preserving old snapshot version pin', () => {
    const kbV1 = new KnowledgeGovernanceRegistry('v5.1.0');
    const prevRecords = [...kbV1.getRecords()];
    const eval1 = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: ANANYA_RAO_RESUME,
      kb: kbV1,
    });

    const kbV2 = new KnowledgeGovernanceRegistry('v5.1.1');
    kbV2.registerRoleTypicalContext('backend', 'rust');
    const impact = kbV2.computeImpactReport(prevRecords, 'v5.1.0');

    expect(eval1.versionPin.knowledge_base_version).toBe('v5.1.0');
    expect(impact.from_version).toBe('v5.1.0');
    expect(impact.to_version).toBe('v5.1.1');
    expect(impact.changed_role_associations).toContain('rust');
  });

  it('Test L: Responsibility resembling a skill stays non-mandatory RESPONSIBILITY', () => {
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\nResponsibilities:\n- Deploy Docker containers and Terraform scripts',
      resumeText: ANANYA_RAO_RESUME,
    });
    const respReqs = res.jdLedger.requirements.filter(r => r.requirement_category === 'RESPONSIBILITY');
    expect(respReqs.length).toBeGreaterThan(0);
    expect(respReqs.every(r => !r.scoreable && r.requirement_priority === 'INFORMATIONAL')).toBe(true);
    expect(res.jdLedger.requirements.some(r => r.canonical_skill_id === 'terraform' && r.scoreable)).toBe(false);
  });

  it('Test M: Shared supporting evidence across two requirements does not duplicate metric scoring', () => {
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL',
      resumeText: ANANYA_RAO_RESUME,
    });
    const pyMatch = res.matchingLedger.records.find(m => m.canonical_skill_id === 'python');
    const pgMatch = res.matchingLedger.records.find(m => m.canonical_skill_id === 'postgresql');
    expect(pyMatch?.match_status).toBe('SATISFIED');
    expect(pgMatch?.match_status).toBe('SATISFIED');
    // Metric ledger preserves unique non-duplicate scoring contributions
    const nonDupMetrics = res.metricLedger.filter(m => m.duplicate_reference === null);
    expect(nonDupMetrics.length).toBe(res.metricLedger.length);
  });

  it('Test N: Conflicting identity & overlapping dates are flagged without inventing resolution', () => {
    const messyResume = `
Alice Smith
bob.jones@example.com

Experience
Software Engineer | Alpha Corp | 2023 - 2025
- Built Python APIs.
Software Engineer | Beta Corp | 2024 - 2025
- Built Java services.
Skills
Python, Java
`;
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python',
      resumeText: messyResume,
    });
    expect(res.integrityResult.discrepancies.some(d => d.detector_id === 'CANDIDATE_IDENTITY_CONFLICT')).toBe(true);
    expect(res.integrityResult.discrepancies.some(d => d.detector_id === 'DATE_INCONSISTENCY')).toBe(true);
  });

  it('Test O: Metric with unsupported derived percentage is rejected', () => {
    const badMetricResume = `
Ananya Rao
ananya.rao@example.com
Experience
Backend Intern | FinEdge | Jan 2025 - Jun 2025
- Improved API latency by 200% from 100ms to 80ms using Python.
Skills
Python
`;
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python',
      resumeText: badMetricResume,
    });
    const rejected = res.metricLedger.filter(m => m.validation_status === 'REJECTED');
    expect(rejected.length).toBeGreaterThan(0);
    expect(res.integrityResult.discrepancies.some(d => d.detector_id === 'UNSUPPORTED_METRIC_CALCULATION')).toBe(true);
  });

  it('Test P: Report-generator disagreement with canonical match ledger blocks scoring', () => {
    const baseline = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- Kubernetes',
      resumeText: ANANYA_RAO_RESUME,
    });
    const k8sReq = baseline.jdLedger.requirements.find(r => r.canonical_skill_id === 'kubernetes')!;

    const tampered = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python\n- Kubernetes',
      resumeText: ANANYA_RAO_RESUME,
      reportStatusesByReqId: {
        [k8sReq.requirement_id]: 'SATISFIED', // Contradicts NOT_DEMONSTRATED in match ledger
      },
    });
    expect(tampered.integrityResult.criticalBlocked).toBe(true);
    expect(tampered.scoringGate.authorized).toBe(false);
    expect(
      tampered.integrityResult.discrepancies.some(
        d => d.detector_id === 'REPORT_STATUS_DIFFERS_FROM_MATCH_LEDGER'
      )
    ).toBe(true);
  });
});

describe('HireFlow V5.1 P0 — Property, Rewrite Truth Gate & Shadow Mode Tests', () => {
  it('Property: Boolean AST evaluator never exceeds credit 1.0 and handles AT_LEAST_N & EXPLICIT_NOT', () => {
    const ast: RequirementLogicNode = {
      nodeId: 'root',
      operator: 'AT_LEAST_N',
      minimumCount: 2,
      children: [
        { nodeId: 'c1', operator: 'LEAF', canonicalSkillId: 'python' },
        { nodeId: 'c2', operator: 'LEAF', canonicalSkillId: 'java' },
        { nodeId: 'c3', operator: 'LEAF', canonicalSkillId: 'go' },
      ],
    };
    const eval2of3 = evaluateRequirementLogic(ast, {
      python: { status: 'SATISFIED', evidenceQuality: 1 },
      java: { status: 'SATISFIED', evidenceQuality: 1 },
      go: { status: 'NOT_DEMONSTRATED', evidenceQuality: 0 },
    });
    expect(eval2of3.status).toBe('SATISFIED');
    expect(eval2of3.scoreCreditRatio).toBe(1);
    expect(eval2of3.unsatisfiedAlternativeIds).toEqual([]);

    const notNode: RequirementLogicNode = {
      nodeId: 'n1',
      operator: 'EXPLICIT_NOT',
      canonicalSkillId: 'php',
    };
    const evalNot = evaluateRequirementLogic(notNode, {});
    expect(evalNot.status).toBe('NOT_APPLICABLE');
    expect(evalNot.scoreCreditRatio).toBe(0);
  });

  it('Truth Gate suppresses rewrites that inflate ownership, production deployment, or invent metrics', () => {
    const res = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: DEV_MALHOTRA_RESUME,
    });
    const assistedEv = res.resumeLedger.evidence.find(e => e.claim_support === 'ASSISTED');
    expect(assistedEv).toBeDefined();

    const badOwnership = validateRewriteFactualPreservation(
      assistedEv!,
      'Architected and owned production Linux servers.'
    );
    expect(badOwnership.valid).toBe(false);

    const badMetric = validateRewriteFactualPreservation(
      assistedEv!,
      'Assisted with monitoring Linux servers, reducing incidents by 45%.'
    );
    expect(badMetric.valid).toBe(false);
  });

  it('Shadow-mode comparison diffs legacy V5 vs V5.1 cleanly', () => {
    const legacy = analyzeJobDescription(VERTEXCORE_BACKEND_JD);
    const v51 = runV51Evaluation({
      jdText: VERTEXCORE_BACKEND_JD,
      resumeText: ANANYA_RAO_RESUME,
    });
    const diff = compareV5VsV51Shadow(legacy, v51.jdLedger, v51.jdValidation);
    expect(diff.validationReport.stage_c_passed).toBe(true);
    expect(diff.v51ScoreableRequirementCount).toBeGreaterThan(0);
  });
});
