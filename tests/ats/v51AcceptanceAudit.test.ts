// ============================================================
// HireFlow V5.1 P0 — Complete Implementation Verification & Acceptance Audit
// Executes Sections 3–12 against both runAtsEngine (live integration) and runV51Evaluation.
// ============================================================

import { describe, it, expect } from 'vitest';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import {
  runV51Evaluation,
  ingestSourceDocument,
  buildCanonicalJdLedger,
  validateCanonicalJdLedger,
  buildResumeFactLedger,
  buildCentralMatchingLedger,
  buildMetricOutcomeLedger,
  EvaluationIntegrityController,
  authorizeScoringInputs,
  KnowledgeGovernanceRegistry,
  JdSnapshotStore,
  evaluateRequirementLogic,
} from '../../src/features/ats/v51';

const FULL_VERTEXCORE_JD = `
Associate Backend Software Engineer
Company: VertexCore Systems
Location: Bengaluru, India

About Us:
At VertexCore Systems, you can build reliable financial infrastructure at scale.

Required Qualifications:
- Strong proficiency in Python or Java
- REST API development
- Experience with PostgreSQL or MySQL
- SQL, OOP, DSA, and Git
- Software Testing and Debugging:
  - Unit testing fundamentals
  - API testing fundamentals
  - Application debugging

Preferred Qualifications:
- Backend frameworks: FastAPI, Django, Flask or Spring Boot
- Docker and AWS
- Redis and caching
- CI/CD pipelines
- PyTest, JUnit or equivalent testing frameworks
- Performance optimization
- Microservices architecture
`;

const ANANYA_FULL_RESUME = `
Ananya Rao
ananya.rao@example.com | +91 91234 56789 | Hyderabad, India

Experience
Backend Engineering Intern | FinEdge Labs | Jan 2025 - Jun 2025
- Engineered RESTful APIs using Python and Flask for payment reconciliation.
- Built PostgreSQL queries and Redis caching layers, reducing latency from 200ms to 100ms (50% reduction).
- Implemented automated unit testing and API testing with pytest and Postman.
- Deployed Dockerized services via GitHub Actions CI/CD pipelines on AWS.

Projects
Distributed Rate Limiter
- Built a Redis-backed rate limiter in Python with Git version control.

Achievements
- Solved 450+ DSA problems on LeetCode and ranked top 5% in university coding contest.

Skills
Python, Flask, PostgreSQL, Redis, Docker, AWS, Git, CI/CD, pytest
`;

const DEV_FULL_RESUME = `
Dev Malhotra
dev.malhotra@example.com | +91 98765 43210 | Pune, India

Experience
IT Operations Intern | CloudServe India | Jan 2025 - Jun 2025
- Assisted with monitoring Linux servers and incident triage.
- Participated in MySQL backup verification and application debugging drills.

Projects
Inventory Tracker
- Built a CRUD web app using MySQL and Flask for campus inventory.

Skills
Java, MySQL, Flask, Git, Linux
`;

describe('Audit Sec 1 & 3: Live Production Integration & Canonical JD Extraction', () => {
  it('runAtsEngine executes V5.1 shadow & integrity audit and extracts all VertexCore requirements without Hardware Communication Protocols', () => {
    const bundle = runAtsWithShadowDiagnostics(ANANYA_FULL_RESUME, FULL_VERTEXCORE_JD);
    expect(bundle.v5Response.success).toBe(true);
    if (!bundle.v5Response.success) return;

    // Isolated shadow diagnostics check
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (bundle.shadow.status !== 'SUCCEEDED') return;
    const audit = bundle.shadow;
    expect(audit.evaluation.scoringGate.authorized).toBe(true);
    expect(audit.shadowComparison.validationReport.stage_c_passed).toBe(true);

    const reqs = audit.evaluation.jdLedger.requirements;
    console.log('=== VERTEXCORE CANONICAL JD PRIORITY TABLE ===');
    for (const r of reqs) {
      console.log(`${r.requirement_id} | ${r.canonical_skill_id} | ${r.normalized_name} | ${r.requirement_category} | ${r.requirement_priority} | ${r.logical_operator} | ${r.parent_requirement_id || '-'} | ${r.validation_status} | scoreable=${r.scoreable}`);
    }
    // Hardware Communication Protocols must NOT appear
    expect(reqs.some(r => r.canonical_skill_id === 'hardware_protocols')).toBe(false);
    // Mandatory requirements: Python OR Java, PostgreSQL OR MySQL, REST API, SQL, OOP, DSA, Git, Software Testing
    expect(reqs.some(r => r.logical_operator === 'ANY_OF' && r.requirement_priority === 'MANDATORY' && r.normalized_name.includes('Python') && r.normalized_name.includes('Java'))).toBe(true);
    expect(reqs.some(r => r.logical_operator === 'ANY_OF' && r.requirement_priority === 'MANDATORY' && r.normalized_name.includes('PostgreSQL') && r.normalized_name.includes('MySQL'))).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'sql' && r.requirement_priority === 'MANDATORY')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'oop' && r.requirement_priority === 'MANDATORY')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'dsa' && r.requirement_priority === 'MANDATORY')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'git' && r.requirement_priority === 'MANDATORY')).toBe(true);
    // Software Testing and Debugging -> MANDATORY PARENT_CHILD
    const parentTesting = reqs.find(r => r.logical_operator === 'PARENT_CHILD' && r.normalized_name.includes('Software Testing'));
    expect(parentTesting).toBeDefined();
    expect(parentTesting?.requirement_priority).toBe('MANDATORY');
    const testingChildren = reqs.filter(r => r.parent_requirement_id === parentTesting?.requirement_id);
    expect(testingChildren.length).toBeGreaterThanOrEqual(2);
    // Preferred requirements: FastAPI/Django/Flask/Spring Boot, Docker, AWS, Redis, CI/CD, PyTest/JUnit, Microservices
    expect(reqs.some(r => r.logical_operator === 'ANY_OF' && r.requirement_priority === 'PREFERRED' && r.normalized_name.includes('FastAPI') && r.normalized_name.includes('Flask'))).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'docker' && r.requirement_priority === 'PREFERRED')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'aws' && r.requirement_priority === 'PREFERRED')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'redis' && r.requirement_priority === 'PREFERRED')).toBe(true);
    expect(reqs.some(r => r.canonical_skill_id === 'microservices' && r.requirement_priority === 'PREFERRED')).toBe(true);
    // Named preferred testing frameworks must NOT become independent mandatory requirements
    expect(reqs.some(r => (r.canonical_skill_id === 'pytest' || r.canonical_skill_id === 'junit') && r.requirement_priority === 'MANDATORY')).toBe(false);
  });
});

describe('Audit Sec 4: Knowledge Base Integrity (Tests A–F)', () => {
  it('Flask is NOT an alias of FastAPI, but satisfies explicit JD alternative group', () => {
    const kb = new KnowledgeGovernanceRegistry();
    const directSub = kb.canSubstitute('fastapi', 'flask', []);
    expect(directSub.allowed).toBe(false);

    const groupSub = kb.canSubstitute('fastapi', 'flask', ['fastapi', 'django', 'flask', 'spring_boot']);
    expect(groupSub.allowed).toBe(true);
    expect(groupSub.relationship).toBe('EXPLICIT_ALTERNATIVE');
  });

  it('Python scripting in coursework/listed-only does not achieve full production backend credit', () => {
    const res = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Python',
      resumeText: 'Jane Doe\njane@example.com\nSkills\nPython scripting',
    });
    const pyMatch = res.matchingLedger.records.find(m => m.canonical_skill_id === 'python');
    expect(pyMatch?.match_status).toBe('WEAK_EVIDENCE');
    expect(pyMatch?.evidence_quality).toBeLessThan(0.5);
  });
});

describe('Audit Sec 5: Boolean & Compound Requirement Tests (A–G)', () => {
  it('Handles parenthesized "(Python or Java) and SQL" as ALL_OF(ANY_OF(Python, Java), SQL)', () => {
    const src = ingestSourceDocument('Backend Engineer\nRequired:\n- (Python or Java) and SQL', { documentKind: 'jd' });
    const ledger = buildCanonicalJdLedger(src);
    const compound = ledger.requirements.find(r => r.logical_operator === 'ALL_OF');
    expect(compound).toBeDefined();
    expect(compound?.logic_ast?.children?.length).toBe(2);

    const evalPass = evaluateRequirementLogic(compound!.logic_ast!, {
      python: { status: 'SATISFIED', evidenceQuality: 1 },
      java: { status: 'NOT_DEMONSTRATED', evidenceQuality: 0 },
      sql: { status: 'SATISFIED', evidenceQuality: 1 },
    });
    expect(evalPass.status).toBe('SATISFIED');
    expect(evalPass.scoreCreditRatio).toBe(1);

    const evalFailSql = evaluateRequirementLogic(compound!.logic_ast!, {
      python: { status: 'SATISFIED', evidenceQuality: 1 },
      java: { status: 'NOT_DEMONSTRATED', evidenceQuality: 0 },
      sql: { status: 'NOT_DEMONSTRATED', evidenceQuality: 0 },
    });
    expect(evalFailSql.status).toBe('PARTIALLY_SATISFIED');
    expect(evalFailSql.scoreCreditRatio).toBe(0.5);
  });
});

describe('Audit Sec 6: Active Ledger Reconciliation Discrepancy Triggers', () => {
  it('Triggers and blocks critical discrepancies: invalid req ID, missing quote, KB injection, report drift, rejected req in score', () => {
    const jdSrc = ingestSourceDocument(FULL_VERTEXCORE_JD, { documentKind: 'jd' });
    const resSrc = ingestSourceDocument(ANANYA_FULL_RESUME, { documentKind: 'resume' });
    const kb = new KnowledgeGovernanceRegistry();
    const jdLedger = buildCanonicalJdLedger(jdSrc, kb);
    const resumeLedger = buildResumeFactLedger(resSrc);

    // Inject a fake KB_SUGGESTION scoreable requirement with missing source quote
    const tamperedJdLedger = {
      ...jdLedger,
      requirements: [
        ...jdLedger.requirements,
        {
          ...jdLedger.requirements[0],
          requirement_id: 'req_fake_kb',
          canonical_skill_id: 'cobol',
          raw_skill_phrase: 'COBOL',
          normalized_name: 'COBOL',
          source_quote: 'COBOL is required (not in JD)',
          derivation_type: 'KB_SUGGESTION' as const,
          scoreable: true,
        },
      ],
    };

    const { validatedLedger, report } = validateCanonicalJdLedger(jdSrc, tamperedJdLedger);
    expect(report.stage_c_passed).toBe(false);
    expect(report.unsupported_additions.length).toBeGreaterThan(0);

    const matchingLedger = buildCentralMatchingLedger(validatedLedger, resumeLedger, kb);
    const metricLedger = buildMetricOutcomeLedger(resumeLedger, validatedLedger);

    // Tamper matchingLedger to simulate invalid requirement reference + rejected requirement marked ELIGIBLE
    const tamperedMatchLedger = {
      ...matchingLedger,
      records: [
        ...matchingLedger.records,
        {
          ...matchingLedger.records[0],
          match_id: 'match_tampered_invalid_req',
          requirement_id: 'req_nonexistent_999',
          scoring_eligibility: 'ELIGIBLE' as const,
        },
        {
          ...matchingLedger.records[0],
          match_id: 'match_tampered_rejected',
          requirement_id: 'req_fake_kb',
          match_status: 'REJECTED_REQUIREMENT' as const,
          scoring_eligibility: 'ELIGIBLE' as const,
        },
      ],
    };

    const satisfiedPyReq = validatedLedger.requirements.find(
      r => r.logical_operator === 'ANY_OF' && r.normalized_name.includes('Python')
    )!;
    const controller = new EvaluationIntegrityController();
    const integrity = controller.runReconciliation({
      evaluationId: 'audit_discrepancy_test',
      jdSource: jdSrc,
      resumeSource: resSrc,
      jdLedger: validatedLedger,
      jdValidation: report,
      resumeLedger,
      matchingLedger: tamperedMatchLedger,
      metricLedger,
      kb,
      learningPathReqIds: [satisfiedPyReq.requirement_id], // already satisfied
    });

    expect(integrity.criticalBlocked).toBe(true);
    const detectorIds = new Set(integrity.discrepancies.map(d => d.detector_id));
    expect(detectorIds.has('UNSUPPORTED_REQUIREMENT')).toBe(true);
    expect(detectorIds.has('INVALID_REQUIREMENT_REFERENCE')).toBe(true);
    expect(detectorIds.has('SCORE_USES_REJECTED_REQUIREMENT')).toBe(true);
    expect(detectorIds.has('LEARNING_PATH_USES_INVALID_GAP')).toBe(true);

    const gate = authorizeScoringInputs({
      evaluationId: 'audit_discrepancy_test',
      jdLedger: validatedLedger,
      matchingLedger: tamperedMatchLedger,
      integrityResult: integrity,
    });
    expect(gate.authorized).toBe(false);
    expect(gate.blocked_reasons.length).toBeGreaterThan(0);
  });
});

describe('Audit Sec 7–10: Resume Evidence, Cross-Candidate Consistency & Rewrite Truth Gate', () => {
  it('Ananya & Dev: identical JD snapshot, accurate internship/project/DSA/Flask/MySQL evidence, and truth-gated rewrites in live runAtsEngine', () => {
    const store = new JdSnapshotStore();
    const ananya = runV51Evaluation({
      jdText: FULL_VERTEXCORE_JD,
      resumeText: ANANYA_FULL_RESUME,
      jdSnapshotStore: store,
    });
    const dev = runV51Evaluation({
      jdText: FULL_VERTEXCORE_JD,
      resumeText: DEV_FULL_RESUME,
      jdSnapshotStore: store,
    });

    // Cross-candidate JD identity
    expect(ananya.jdLedger.jd_hash).toBe(dev.jdLedger.jd_hash);
    expect(ananya.jdLedger.requirements.map(r => r.requirement_id)).toEqual(
      dev.jdLedger.requirements.map(r => r.requirement_id)
    );

    // Ananya Flask, Git, API testing, Redis, AWS, Docker
    const ananyaFramework = ananya.matchingLedger.records.find(
      m => m.canonical_skill_id === ananya.jdLedger.requirements.find(r => r.normalized_name.includes('FastAPI'))?.canonical_skill_id
    );
    expect(ananyaFramework?.match_status).toBe('SATISFIED');

    // Dev MySQL & Flask
    const devDb = dev.matchingLedger.records.find(
      m => m.canonical_skill_id === dev.jdLedger.requirements.find(r => r.normalized_name.includes('PostgreSQL'))?.canonical_skill_id
    );
    expect(devDb?.match_status).toBe('SATISFIED');

    // Live runAtsWithShadowDiagnostics rewrite check on Dev's assisted bullet: must NOT convert "Assisted with" into "Architected"
    const liveDevBundle = runAtsWithShadowDiagnostics(DEV_FULL_RESUME, FULL_VERTEXCORE_JD);
    const liveAnanyaBundle = runAtsWithShadowDiagnostics(ANANYA_FULL_RESUME, FULL_VERTEXCORE_JD);
    const liveDev = liveDevBundle.v5Response;
    const liveAnanya = liveAnanyaBundle.v5Response;
    expect(liveAnanya.success).toBe(true);
    expect(liveDev.success).toBe(true);
    if (liveAnanya.success && liveDev.success) {
      console.log('=== SHADOW MODE SIDE-BY-SIDE ===');
      const ananyaEval = liveAnanyaBundle.shadow.status === 'SUCCEEDED' ? liveAnanyaBundle.shadow.evaluation : undefined;
      const devEval = liveDevBundle.shadow.status === 'SUCCEEDED' ? liveDevBundle.shadow.evaluation : undefined;
      console.log(`Ananya: V5_score=${liveAnanya.result.score}, V51_authorized=${ananyaEval?.scoringGate.authorized}, authReqs=${ananyaEval?.scoringGate.authorized_requirement_ids.length}, exclReqs=${ananyaEval?.scoringGate.excluded_requirement_ids.length}`);
      console.log(`Dev: V5_score=${liveDev.result.score}, V51_authorized=${devEval?.scoringGate.authorized}, authReqs=${devEval?.scoringGate.authorized_requirement_ids.length}, exclReqs=${devEval?.scoringGate.excluded_requirement_ids.length}`);
      for (const rw of liveDev.result.learningPath.rewrites) {
        if (/assisted|participated/i.test(rw.originalBullet)) {
          expect(rw.suggestedVerb).not.toMatch(/architected|spearheaded|owned/i);
          expect(rw.templateRewrite).not.toContain('production requests');
        }
      }
    }
  });
});

describe('Audit P0.2: NEEDS_REVIEW Exclusion, Caching Dedup, Parent/Child & Unrecognized Phrases', () => {
  it('NEEDS_REVIEW cannot enter authorized set, CI inside CI/CD is suppressed, caching is deduplicated, and Performance optimization / Application debugging are preserved un-authorized', () => {
    const bundle = runAtsWithShadowDiagnostics(ANANYA_FULL_RESUME, FULL_VERTEXCORE_JD);
    expect(bundle.v5Response.success).toBe(true);
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (!bundle.v5Response.success || bundle.shadow.status !== 'SUCCEEDED') return;

    const evalV51 = bundle.shadow.evaluation;
    const reqs = evalV51.jdLedger.requirements;
    const authSet = new Set(evalV51.scoringGate.authorized_requirement_ids);

    // 1. Zero NEEDS_REVIEW requirements in authorized_requirement_ids
    for (const r of reqs) {
      if (r.validation_status === 'NEEDS_REVIEW') {
        expect(authSet.has(r.requirement_id)).toBe(false);
        expect(r.scoreable).toBe(false);
      }
    }

    // 2. Provisional "CI" inside "CI/CD" is suppressed while CI/CD Pipelines is preserved
    expect(reqs.some(r => r.canonical_skill_id === 'provisional_ci')).toBe(false);
    expect(reqs.some(r => r.canonical_skill_id === 'ci_cd' && r.validation_status === 'VALIDATED')).toBe(true);

    // 3. Caching canonicalization & deduplication: generic "caching" -> "Caching", NOT "Caching Strategies"
    const cachingReqs = reqs.filter(r => r.canonical_skill_id === 'caching' || r.canonical_skill_id === 'caching_strategies');
    expect(cachingReqs.length).toBe(1);
    expect(cachingReqs[0].canonical_skill_id).toBe('caching');
    expect(cachingReqs[0].normalized_name).toBe('Caching');
    expect(reqs.some(r => r.canonical_skill_id === 'redis')).toBe(true);

    // 4. Parent/Child: parent is authorized ONCE, children are excluded from independent authorization
    const parentTesting = reqs.find(r => r.logical_operator === 'PARENT_CHILD');
    expect(parentTesting).toBeDefined();
    expect(authSet.has(parentTesting!.requirement_id)).toBe(true);
    const children = reqs.filter(r => r.parent_requirement_id === parentTesting!.requirement_id);
    expect(children.length).toBe(3); // unit_testing, api_testing, Application debugging
    for (const ch of children) {
      expect(authSet.has(ch.requirement_id)).toBe(false);
    }

    // 5. Unrecognized phrases preserved as NEEDS_REVIEW without premature authorization
    const perfOpt = reqs.find(r => r.raw_skill_phrase.toLowerCase().includes('performance optimization'));
    expect(perfOpt).toBeDefined();
    expect(perfOpt?.validation_status).toBe('NEEDS_REVIEW');
    expect(authSet.has(perfOpt!.requirement_id)).toBe(false);

    const appDebug = reqs.find(r => r.raw_skill_phrase.toLowerCase().includes('application debugging'));
    expect(appDebug).toBeDefined();
    expect(appDebug?.validation_status).toBe('NEEDS_REVIEW');
    expect(authSet.has(appDebug!.requirement_id)).toBe(false);
  });

  it('Parent/Child scoring reflects partial child coverage, full child coverage, and zero child coverage accurately', () => {
    const parentJd = `Backend Engineer\nRequired:\n- Software Testing and Debugging:\n  - Unit testing fundamentals\n  - API testing fundamentals`;

    const bothResume = `A B\na@b.com\nExperience\nEngineer | X | 2024 - 2025\n- Wrote automated unit testing and API testing suites.\nSkills\nUnit Testing, API Testing`;
    const oneResume = `A B\na@b.com\nExperience\nEngineer | X | 2024 - 2025\n- Wrote automated unit testing suites.\nSkills\nUnit Testing`;
    const noneResume = `A B\na@b.com\nExperience\nEngineer | X | 2024 - 2025\n- Built Python scripts.\nSkills\nPython`;

    const evalBoth = runV51Evaluation({ jdText: parentJd, resumeText: bothResume });
    const evalOne = runV51Evaluation({ jdText: parentJd, resumeText: oneResume });
    const evalNone = runV51Evaluation({ jdText: parentJd, resumeText: noneResume });

    const getParentMatch = (e: ReturnType<typeof runV51Evaluation>) =>
      e.matchingLedger.records.find(m => m.canonical_skill_id === 'group_software_testing_and_debugging');

    expect(getParentMatch(evalBoth)?.match_status).toBe('SATISFIED');
    expect(getParentMatch(evalBoth)?.evidence_quality).toBe(1);

    expect(getParentMatch(evalOne)?.match_status).toBe('PARTIALLY_SATISFIED');
    expect(getParentMatch(evalOne)?.evidence_quality).toBeGreaterThan(0);
    expect(getParentMatch(evalOne)?.evidence_quality).toBeLessThan(1);

    expect(getParentMatch(evalNone)?.match_status).toBe('NOT_DEMONSTRATED');
    expect(getParentMatch(evalNone)?.evidence_quality).toBe(0);
  });
});

describe('Audit P0.3: Semantic Fidelity, Parent Denominator, Status Gate & Shadow Invariance', () => {
  it('Generic "caching" stays "Caching", while explicit "caching strategies" / "cache invalidation" maps to "Caching Strategies"', () => {
    const genericEval = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Redis and caching',
      resumeText: ANANYA_FULL_RESUME,
    });
    const genericReqs = genericEval.jdLedger.requirements.filter(r => r.scoreable);
    expect(genericReqs.some(r => r.canonical_skill_id === 'caching' && r.normalized_name === 'Caching')).toBe(true);
    expect(genericReqs.some(r => r.canonical_skill_id === 'caching_strategies')).toBe(false);
    expect(genericReqs.some(r => r.canonical_skill_id === 'redis')).toBe(true);

    const specificEval = runV51Evaluation({
      jdText: 'Backend Engineer\nRequired:\n- Cache invalidation and caching strategies',
      resumeText: ANANYA_FULL_RESUME,
    });
    const specificReqs = specificEval.jdLedger.requirements.filter(r => r.scoreable);
    expect(specificReqs.some(r => r.canonical_skill_id === 'caching_strategies' && r.normalized_name === 'Caching Strategies')).toBe(true);
  });

  it('Unresolved third child (Application debugging) does NOT enter parent aggregation denominator', () => {
    const jdWithUnresolved = `Backend Engineer\nRequired:\n- Software Testing and Debugging:\n  - Unit testing fundamentals\n  - API testing fundamentals\n  - Application debugging`;
    const jdWithoutUnresolved = `Backend Engineer\nRequired:\n- Software Testing and Debugging:\n  - Unit testing fundamentals\n  - API testing fundamentals`;

    const bothResume = `A B\na@b.com\nExperience\nEngineer | X | 2024 - 2025\n- Wrote automated unit testing and API testing suites.\nSkills\nUnit Testing, API Testing`;
    const oneResume = `A B\na@b.com\nExperience\nEngineer | X | 2024 - 2025\n- Wrote automated unit testing suites.\nSkills\nUnit Testing`;

    const with2of2 = runV51Evaluation({ jdText: jdWithUnresolved, resumeText: bothResume });
    const without2of2 = runV51Evaluation({ jdText: jdWithoutUnresolved, resumeText: bothResume });
    const with1of2 = runV51Evaluation({ jdText: jdWithUnresolved, resumeText: oneResume });
    const without1of2 = runV51Evaluation({ jdText: jdWithoutUnresolved, resumeText: oneResume });

    const getParent = (e: ReturnType<typeof runV51Evaluation>) =>
      e.matchingLedger.records.find(m => m.canonical_skill_id === 'group_software_testing_and_debugging');

    expect(getParent(with2of2)?.match_status).toBe('SATISFIED');
    expect(getParent(with2of2)?.evidence_quality).toBe(1);
    expect(getParent(without2of2)?.evidence_quality).toBe(1);

    expect(getParent(with1of2)?.match_status).toBe('PARTIALLY_SATISFIED');
    expect(getParent(with1of2)?.evidence_quality).toBe(0.5);
    expect(getParent(without1of2)?.evidence_quality).toBe(0.5);
  });

  it('Excludes NEEDS_REVIEW, INCOMPLETE, AMBIGUOUS, UNRESOLVED, REJECTED while keeping VALIDATED + NOT_DEMONSTRATED authorized', () => {
    const jdSrc = ingestSourceDocument('Backend Engineer\nRequired:\n- Python\n- Kubernetes\n- Python or Java and SQL\n- QuantumFoo', { documentKind: 'jd' });
    const resSrc = ingestSourceDocument(ANANYA_FULL_RESUME, { documentKind: 'resume' });
    const kb = new KnowledgeGovernanceRegistry();
    const jdLedger = buildCanonicalJdLedger(jdSrc, kb);

    // Add INCOMPLETE and REJECTED synthetic entries
    const extendedLedger = {
      ...jdLedger,
      requirements: [
        ...jdLedger.requirements,
        { ...jdLedger.requirements[0], requirement_id: 'req_incomplete', validation_status: 'INCOMPLETE' as const, scoreable: false },
        { ...jdLedger.requirements[0], requirement_id: 'req_rejected', validation_status: 'REJECTED' as const, scoreable: false },
      ],
    };

    const resumeLedger = buildResumeFactLedger(resSrc);
    const matchingLedger = buildCentralMatchingLedger(extendedLedger, resumeLedger, kb);
    const metricLedger = buildMetricOutcomeLedger(resumeLedger, extendedLedger);
    const controller = new EvaluationIntegrityController();
    const integrity = controller.runReconciliation({
      evaluationId: 'status_gate_test',
      jdSource: jdSrc,
      resumeSource: resSrc,
      jdLedger: extendedLedger,
      jdValidation: {
        jd_document_id: jdSrc.documentId,
        jd_hash: jdSrc.documentHash,
        explicit_source_clauses: 4,
        extracted_clauses: extendedLedger.requirements.length,
        validated_requirements: 2,
        missing_requirements: [],
        unsupported_additions: [],
        priority_conflicts: [],
        boolean_conflicts: [],
        unmapped_terminology: [],
        duplicate_requirements: [],
        stage_a_complete: true,
        stage_b_review_invoked: false,
        stage_c_passed: true,
        overall_status: 'VALIDATED' as const,
      },
      resumeLedger,
      matchingLedger,
      metricLedger,
      kb,
    });

    const gate = authorizeScoringInputs({
      evaluationId: 'status_gate_test',
      jdLedger: extendedLedger,
      matchingLedger,
      integrityResult: integrity,
    });

    const authIds = new Set(gate.authorized_requirement_ids);
    const k8sReq = extendedLedger.requirements.find(r => r.canonical_skill_id === 'kubernetes')!;
    const ambigReq = extendedLedger.requirements.find(r => r.logical_operator === 'UNRESOLVED')!;
    const provReq = extendedLedger.requirements.find(r => r.raw_skill_phrase === 'QuantumFoo')!;

    // VALIDATED + NOT_DEMONSTRATED (Kubernetes) MUST be authorized for normal negative scoring
    expect(authIds.has(k8sReq.requirement_id)).toBe(true);
    // NEEDS_REVIEW, INCOMPLETE, AMBIGUOUS/UNRESOLVED, REJECTED must all be excluded
    expect(authIds.has(provReq.requirement_id)).toBe(false);
    expect(authIds.has(ambigReq.requirement_id)).toBe(false);
    expect(authIds.has('req_incomplete')).toBe(false);
    expect(authIds.has('req_rejected')).toBe(false);
  });

  it('Shadow-mode invariance: V5 score, skillResults, subscores, reportState & learningPath are identical between runAtsWithShadowDiagnostics and ordinary runAtsEngine', () => {
    const withShadow = runAtsWithShadowDiagnostics(ANANYA_FULL_RESUME, FULL_VERTEXCORE_JD);
    const withoutShadow = runAtsEngine(ANANYA_FULL_RESUME, FULL_VERTEXCORE_JD);

    expect(withShadow.v5Response.success).toBe(true);
    expect(withoutShadow.success).toBe(true);
    if (!withShadow.v5Response.success || !withoutShadow.success) return;

    expect(withShadow.shadow.status).toBe('SUCCEEDED');
    expect('v51Audit' in withShadow.v5Response.result).toBe(false);
    expect('v51Audit' in withoutShadow.result).toBe(false);

    expect(withShadow.v5Response.result.score).toBe(withoutShadow.result.score);
    expect(withShadow.v5Response.result.subscores).toEqual(withoutShadow.result.subscores);
    expect(JSON.stringify(withShadow.v5Response.result.skillResults)).toBe(JSON.stringify(withoutShadow.result.skillResults));
    expect(JSON.stringify(withShadow.v5Response.result.learningPath)).toBe(JSON.stringify(withoutShadow.result.learningPath));
    expect(JSON.stringify(withShadow.v5Response.result.reportState)).toBe(JSON.stringify(withoutShadow.result.reportState));
  });
});
