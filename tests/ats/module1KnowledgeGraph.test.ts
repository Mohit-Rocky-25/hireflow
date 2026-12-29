// ============================================================
// Module 1 — Unified Governed Knowledge Graph Tests
// Covers:
// 1. All 9 config/skills/*.json packs, taxonomy, and ontology federation
// 2. Deterministic construction & canonical identity uniqueness
// 3. Collision & homonym/context-sensitive matching
// 4. Centralized Relationship Policy (no unsafe transitivity, cycle/ref detection)
// 5. Provisional concept preservation & governed promotion collision checks
// 6. Declarative pack extensibility through CanonicalJdLedger & CentralMatchingLedger
// 7. V5 compatibility projection & non-interference
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  KnowledgeGovernanceRegistry,
  getDefaultKnowledgeGovernanceRegistry,
  evaluateRelationshipPolicy,
  validateRelationshipGraph,
  ingestSourceDocument,
  buildCanonicalJdLedger,
  buildResumeFactLedger,
  buildCentralMatchingLedger,
} from '../../src/features/ats/v51';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import { findSkill, getAtsConfigs } from '../../src/lib/config/atsConfig';

describe('Module 1 — Unified Governed Knowledge Graph', () => {
  it('loads all 9 config/skills/*.json packs, taxonomy, and ontology deterministically with unique canonical IDs', () => {
    const kb1 = new KnowledgeGovernanceRegistry();
    const kb2 = new KnowledgeGovernanceRegistry();

    const diag1 = kb1.getDiagnostics();
    const diag2 = kb2.getDiagnostics();

    expect(diag1.packLoadErrors).toEqual([]);
    expect(diag1.sourcesLoaded.legacySkillPacks).toBe(9);
    expect(diag1.sourcesLoaded.legacySkillPackEntries).toBe(74);
    // 325 + 9 entries added for Android (MVVM, Coroutines, Retrofit, Room, Firebase, Play Store, Espresso)
    // and product roles (stakeholder communication, payments domain).
    // 334 + 10 security-operations entries (Splunk, KQL, Splunk SPL, EDR, phishing, malware, log analysis,
    // MITRE ATT&CK, SOAR, threat intelligence).
    // 390 + 25 engineering-practice entries named by live job posts; - 1: legacy "caching" now merges into caching_strategies (CANONICAL_ID_REDIRECTS);
    // + 1: communication_skills (a soft skill shown but not scored).
    // 416 + 100 professional and hardware entries (recruitment, nursing care, site work, UVM, ...) + 1: Agile / Scrum,
    // which used to be an alias of Jira.
    // 517 + 506 engineering skills of every branch (engineeringPack.json).
    // 1023 + 57 skills of healthcare, pharma, teaching, hotels, tax, insurance, trades and farming (serviceSkills.ts).
    // 1080 + Pinia, Jasmine and Azure DevOps (26 Dec 2026).
    // 1083 + 1272 software names from O*NET (openSkills.json) + 41 missing skills (gapSkills.ts), 29 Dec 2026.
    expect(diag1.sourcesLoaded.taxonomySkills).toBe(2396);
    expect(diag1.sourcesLoaded.ontologyNodes).toBe(38);

    // Canonical IDs strictly unique and deterministic
    const skills1 = kb1.getCanonicalSkills();
    const skills2 = kb2.getCanonicalSkills();
    const ids1 = skills1.map(s => s.id);
    expect(new Set(ids1).size).toBe(ids1.length);
    expect(ids1).toEqual(skills2.map(s => s.id));
    expect(diag1.counts.relationshipsByType).toEqual(diag2.counts.relationshipsByType);

    // Reconciled pack entries (e.g., nextjs -> next_js, appsec added)
    expect(kb1.getCanonicalSkillById('next_js')?.sources).toContain('config_pack:frontend.json');
    expect(kb1.getCanonicalSkillById('nextjs')).toBeUndefined();
    expect(kb1.getCanonicalSkillById('appsec')).toBeDefined();
    expect(kb1.getCanonicalSkillById('owasp')).toBeDefined();
  });

  it('enforces context-sensitive, case-sensitive, and deprecated alias resolution', () => {
    const kb = getDefaultKnowledgeGovernanceRegistry();

    expect(kb.isAliasMatchValidInContext('can', 'You can build reliable systems', 'hardware_protocols')).toBe(false);
    expect(kb.isAliasMatchValidInContext('CAN', 'Embedded firmware with CAN Bus and SPI', 'hardware_protocols')).toBe(true);
    expect(kb.isAliasMatchValidInContext('go', 'We go to production fast', 'go')).toBe(false);
    expect(kb.isAliasMatchValidInContext('Go', 'Backend services in Go and Docker', 'go')).toBe(true);

    // Deprecated alias resolution via declarative pack
    const customKb = new KnowledgeGovernanceRegistry();
    customKb.registerKnowledgePack({
      packId: 'test_deprecated',
      packVersion: '1.0.0',
      domain: 'frontend',
      skills: [
        {
          id: 'angular',
          canonicalName: 'Angular',
          domain: 'frontend',
          skillFamily: 'frontend_frameworks',
          aliases: ['Angular'],
          deprecatedNames: ['AngularJS 1.x'],
          matchMode: 'exact-token',
        },
      ],
    });
    const depRes = customKb.resolveExplicitPhrase('AngularJS 1.x');
    expect(depRes.canonical_skill_id).toBe('angular');
    expect(depRes.deprecated_alias_used).toBe(true);
  });

  it('prevents unsafe transitive inference across all representative skill pairs', () => {
    const kb = getDefaultKnowledgeGovernanceRegistry();

    // Next.js must NOT auto-prove React
    expect(kb.canSubstitute('react', 'next_js').allowed).toBe(false);
    // Docker must NOT auto-prove Kubernetes
    expect(kb.canSubstitute('kubernetes', 'docker').allowed).toBe(false);
    // PostgreSQL must NOT auto-prove MySQL unless explicitly in JD ANY_OF
    expect(kb.canSubstitute('mysql', 'postgresql').allowed).toBe(false);
    expect(kb.canSubstitute('mysql', 'postgresql', ['mysql', 'postgresql']).allowed).toBe(true);
    // Python must NOT auto-prove Machine Learning
    expect(kb.canSubstitute('machine_learning', 'python').allowed).toBe(false);
    // Java must NOT auto-prove DSA
    expect(kb.canSubstitute('dsa', 'java').allowed).toBe(false);
    // EC2 / subskill must NOT auto-prove AWS
    expect(kb.canSubstitute('aws', 'ec2').allowed).toBe(false);
    // Git must NOT auto-prove GitHub
    expect(kb.canSubstitute('github', 'git').allowed).toBe(false);

    // Policy engine blocks SUBSKILL_OF even if APPROVED
    const policySub = evaluateRelationshipPolicy({
      requiredSkillId: 'react',
      candidateSkillId: 'next_js',
      relationshipType: 'SUBSKILL_OF',
      isExplicitJdAlternative: false,
      reviewStatus: 'APPROVED',
    });
    expect(policySub.allowed).toBe(false);
  });

  it('detects directed cycles and invalid target references in relationship graph', () => {
    const canonicalIds = new Set(['a', 'b', 'c']);
    const fakeRecords = [
      {
        knowledge_id: 'rel_1',
        domain: 'SKILL_RELATIONSHIP_GRAPH',
        canonical_skill_id: 'a',
        canonical_name: 'A',
        aliases: [],
        relationship_type: 'SUBSKILL_OF',
        target_skill_id: 'b',
        source_reference: 'test',
        relationship_confidence: 0.9,
        applicable_scope: 'global',
        role_family: 'general',
        review_status: 'APPROVED',
        knowledge_version: '1.0',
        valid_from: '2026-01-01T00:00:00Z',
        valid_until: null,
        change_reason: 'test',
        requires_case_sensitive_alias: false,
        context_hints: [],
      },
      {
        knowledge_id: 'rel_2',
        domain: 'SKILL_RELATIONSHIP_GRAPH',
        canonical_skill_id: 'b',
        canonical_name: 'B',
        aliases: [],
        relationship_type: 'SUBSKILL_OF',
        target_skill_id: 'a',
        source_reference: 'test',
        relationship_confidence: 0.9,
        applicable_scope: 'global',
        role_family: 'general',
        review_status: 'APPROVED',
        knowledge_version: '1.0',
        valid_from: '2026-01-01T00:00:00Z',
        valid_until: null,
        change_reason: 'test',
        requires_case_sensitive_alias: false,
        context_hints: [],
      },
      {
        knowledge_id: 'rel_3',
        domain: 'SKILL_RELATIONSHIP_GRAPH',
        canonical_skill_id: 'a',
        canonical_name: 'A',
        aliases: [],
        relationship_type: 'RELATED_TO',
        target_skill_id: 'missing_skill',
        source_reference: 'test',
        relationship_confidence: 0.9,
        applicable_scope: 'global',
        role_family: 'general',
        review_status: 'APPROVED',
        knowledge_version: '1.0',
        valid_from: '2026-01-01T00:00:00Z',
        valid_until: null,
        change_reason: 'test',
        requires_case_sensitive_alias: false,
        context_hints: [],
      },
    ] as any;

    const validation = validateRelationshipGraph(canonicalIds, fakeRecords);
    expect(validation.cycles.length).toBe(1);
    expect(validation.cycles[0].path).toEqual(['a', 'b', 'a']);
    expect(validation.invalidTargetRefs.length).toBe(1);
    expect(validation.invalidTargetRefs[0].targetId).toBe('missing_skill');
  });

  it('preserves unknown terms as provisional concepts and blocks colliding promotions', () => {
    const kb = new KnowledgeGovernanceRegistry();
    const res = kb.resolveExplicitPhrase('QuantumLedgerX');
    expect(res.is_provisional).toBe(true);
    expect(res.canonical_skill_id).toBe('provisional_quantumledgerx');

    // Collision with existing canonical ID must be blocked
    const collideId = kb.promoteProvisionalConcept({
      provisionalId: res.canonical_skill_id,
      targetSkillId: 'python',
      canonicalName: 'QuantumLedgerX',
      domain: 'backend',
    });
    expect(collideId.promoted).toBe(false);
    expect(collideId.reason).toContain('Collision');

    // Clean promotion succeeds
    const cleanPromo = kb.promoteProvisionalConcept({
      provisionalId: res.canonical_skill_id,
      targetSkillId: 'quantum_ledger_x',
      canonicalName: 'QuantumLedgerX',
      domain: 'backend',
    });
    expect(cleanPromo.promoted).toBe(true);
    expect(kb.getCanonicalSkillById('quantum_ledger_x')?.canonical).toBe('QuantumLedgerX');
  });

  it('supports adding a new declarative KnowledgePack end-to-end without changing engine code, and rejects malformed packs', () => {
    const kb = new KnowledgeGovernanceRegistry();

    const invalid = kb.registerKnowledgePack({ packId: '', skills: [] });
    expect(invalid.accepted).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);

    const valid = kb.registerKnowledgePack({
      packId: 'finance_custom',
      packVersion: '1.0.0',
      domain: 'finance',
      skills: [
        {
          id: 'dcf_modeling',
          canonicalName: 'DCF Modeling',
          domain: 'finance',
          skillFamily: 'financial_analysis',
          aliases: ['Discounted Cash Flow', 'DCF'],
          matchMode: 'exact-token',
        },
      ],
    });
    expect(valid.accepted).toBe(true);

    const jdDoc = ingestSourceDocument('Financial Analyst\nRequired:\n- DCF Modeling\n', { documentKind: 'jd' });
    const resumeDoc = ingestSourceDocument(
      'Priya Nair\npriya@example.com\nExperience\nAnalyst | FinCorp | 2023 - 2025\n- Built Discounted Cash Flow valuation models.\n',
      { documentKind: 'resume' }
    );
    const jdLedger = buildCanonicalJdLedger(jdDoc, kb);
    const resumeLedger = buildResumeFactLedger(resumeDoc);
    const matching = buildCentralMatchingLedger(jdLedger, resumeLedger, kb);

    const dcfReq = jdLedger.requirements.find(r => r.canonical_skill_id === 'dcf_modeling');
    expect(dcfReq).toBeDefined();
    expect(dcfReq?.scoreable).toBe(true);
    const dcfMatch = matching.records.find(m => m.requirement_id === dcfReq?.requirement_id);
    expect(dcfMatch?.match_status).toBe('SATISFIED');
  });

  it('maintains V5 config compatibility projection and V5 scoring non-interference', () => {
    const kb = getDefaultKnowledgeGovernanceRegistry();
    const v5Configs = getAtsConfigs();
    expect(v5Configs.skillsById.size).toBeGreaterThanOrEqual(70);
    expect(findSkill('Python')?.id).toBe('python');

    const projection = kb.toLegacySkillPackProjection();
    expect(projection.length).toBeGreaterThanOrEqual(325);
    expect(projection.some(p => p.id === 'python')).toBe(true);

    const resume =
      'Ananya Rao\nananya@example.com | Hyderabad, India\n\nExperience\nBackend Engineer | FinEdge Labs | Jan 2023 - Jan 2025\n- Engineered scalable Python REST APIs and PostgreSQL data pipelines, reducing p95 latency by 35%.\n- Deployed Dockerized microservices on AWS with automated CI/CD and integration tests.\n\nSkills: Python, PostgreSQL, Docker, AWS, Git\nEducation: B.Tech Computer Science, 2023';
    const jd = 'Backend Engineer\nRequired:\n- Python\n- PostgreSQL\n- Docker';
    const v5Only = runAtsEngine(resume, jd);
    const withShadow = runAtsWithShadowDiagnostics(resume, jd);

    expect(v5Only.success).toBe(true);
    expect(withShadow.v5Response).toEqual(v5Only);
  });
});
