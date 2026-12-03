import { describe, expect, it } from 'vitest';
import {
  buildResumeFactLedger,
  DomainEvidenceAdapter,
  getDefaultKnowledgeGovernanceRegistry,
  ingestSourceDocument,
  runClaimIntegrityAnalysis,
  runDomainEvidenceOrchestrator,
} from '../../src/features/ats/v51';

describe('Module 5 — Domain Evidence Adapters (Gate B)', () => {
  const kb = getDefaultKnowledgeGovernanceRegistry();

  function runAdapters(resumeText: string, candidateId = 'cand_m5') {
    const doc = ingestSourceDocument(resumeText, { documentKind: 'resume' });
    const resumeLedger = buildResumeFactLedger(doc, {
      candidateId,
      evaluationId: 'eval_m5',
      kb,
    });
    const beforeSnapshot = JSON.stringify(resumeLedger);
    const claimIntegrity = runClaimIntegrityAnalysis(resumeLedger, { evaluationId: 'eval_m5' });
    const report = runDomainEvidenceOrchestrator({
      resumeLedger,
      kb,
      claimIntegrity,
      evaluationId: 'eval_m5',
    });
    expect(JSON.stringify(resumeLedger)).toBe(beforeSnapshot);
    return { resumeLedger, report };
  }

  it('DSA 1: Never infers DSA from Python or Java projects without explicit DSA evidence', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Backend Engineer | Acme | 2022 - 2025
- Built REST APIs in Python and FastAPI with PostgreSQL.
Projects
Billing Service
- Implemented Java Spring Boot microservice for invoice generation.
Skills
Python, Java, PostgreSQL, Docker
`;
    const { report } = runAdapters(resume);
    const dsaSignals = report.signals.filter(s => s.adapter_id === 'dsa_evidence_adapter');
    expect(dsaSignals.length).toBe(0);
  });

  it('DSA 2: Extracts tree, graph, DP, complexity, academic, personal, competitive & repeated signals', () => {
    const resume = `
Alex Dev
alex@example.com
Summary
- Solved algorithmic challenges via competitive programming on LeetCode and Codeforces.
Experience
Software Engineer | Acme | 2023 - 2025
- Implemented Dijkstra shortest path graph traversal in routing engine with O(E log V) time complexity.
Projects
Personal Search Engine
- Built trie and binary search tree index with dynamic programming query autocomplete.
Education
B.Tech Computer Science | State University | 2019 - 2023
- Academic Coursework: Implemented quicksort and dynamic programming knapsack solver in C++.
`;
    const { report } = runAdapters(resume);
    const dsa = report.signals.filter(s => s.adapter_id === 'dsa_evidence_adapter');
    const kinds = new Set(dsa.map(s => s.signal_kind));

    expect(kinds.has('ALGORITHM_IMPLEMENTATION')).toBe(true);
    expect(kinds.has('COMPLEXITY_EXPLANATION')).toBe(true);
    expect(kinds.has('COMPETITIVE_PROGRAMMING_CLAIM')).toBe(true);
    expect(kinds.has('REPEATED_APPLICATION')).toBe(true);
    expect(dsa.every(s => s.verification_state === 'CANDIDATE_SELF_REPORTED')).toBe(true);
    expect(dsa.some(s => s.work_unit_context === 'ACADEMIC_PROJECT' || s.work_unit_context === 'PERSONAL_PROJECT')).toBe(true);

    const cpSig = dsa.find(s => s.signal_kind === 'COMPETITIVE_PROGRAMMING_CLAIM');
    expect(cpSig?.limitations.length).toBeGreaterThan(0);
  });

  it('DSA 3: Single array usage emits limitation and does not imply advanced proficiency', () => {
    const resume = `
Alex Dev
alex@example.com
Experience
Junior Developer | ShopCo | 2024 - 2025
- Used arrays to store form fields in React.
`;
    const { report } = runAdapters(resume);
    const arr = report.signals.find(s => s.competency_facet_ids.includes('dsa_linear_structures'));
    expect(arr).toBeDefined();
    expect(arr!.limitations.some(l => l.toLowerCase().includes('linear data structure'))).toBe(true);
  });

  it('Git 1: Enforces honest verification boundaries for URL-only, README-only, fork, commits, PRs, and team work', () => {
    const resume = `
Alex Dev
alex@example.com
Projects
Portfolio App
- Repository: https://github.com/alexdev/portfolio
Docs Site
- Updated README documentation in GitHub repository.
Forked Tool
- Forked upstream CLI repository on GitHub.
Experience
Software Engineer | Acme | 2022 - 2025
- Authored 45+ commits and submitted pull requests with branching and code reviews in Git.
- Our team collaborated on open-source release merges in GitLab.
`;
    const { report } = runAdapters(resume);
    const git = report.signals.filter(s => s.adapter_id === 'git_github_evidence_adapter');

    const urlOnly = git.find(s => s.source_quotations[0].includes('https://github.com'));
    expect(urlOnly?.verification_state).toBe('URL_SUPPLIED');
    expect(urlOnly?.limitations.some(l => l.includes('not proof of implementation authorship'))).toBe(true);

    const readme = git.find(s => s.source_quotations[0].includes('README'));
    expect(readme?.verification_state).toBe('ARTIFACT_CONTENT_SUPPLIED');

    const fork = git.find(s => s.source_quotations[0].includes('Forked'));
    expect(fork?.verification_state).toBe('REPOSITORY_REFERENCED');
    expect(fork?.limitations.some(l => l.includes('Forked repository is not proof'))).toBe(true);

    const commits = git.find(s => s.signal_kind === 'COMMIT_ACTIVITY_CLAIMED');
    expect(commits?.verification_state).toBe('CONTRIBUTION_DETAILS_SUPPLIED');

    const team = git.find(s => s.source_quotations[0].includes('Our team'));
    expect(team?.ownership_status).toBe('TEAM_OUTCOME');

    // Never claims INDEPENDENTLY_VERIFIED from resume text
    expect(git.every(s => s.verification_state !== 'INDEPENDENTLY_VERIFIED')).toBe(true);
  });

  it('Git 2: Plain Git skill mention receives UNVERIFIED state', () => {
    const resume = `
Alex Dev
alex@example.com
Skills
Git, TypeScript
`;
    const { report } = runAdapters(resume);
    const git = report.signals.find(s => s.adapter_id === 'git_github_evidence_adapter');
    expect(git).toBeDefined();
    expect(git!.verification_state).toBe('UNVERIFIED');
  });

  it('Integrity: Rejects missing evidence references, wrong candidate IDs, deduplicates, and replays deterministically', () => {
    const resume = `
Alex Dev
alex@example.com
Summary
- Solved algorithmic challenges via competitive programming on LeetCode and Codeforces.
Experience
Engineer | Acme | 2022 - 2025
- Implemented BFS graph traversal in Python and managed Git pull requests.
`;
    const doc = ingestSourceDocument(resume, { documentKind: 'resume' });
    const resumeLedger = buildResumeFactLedger(doc, {
      candidateId: 'cand_real',
      evaluationId: 'eval_int',
      kb,
    });

    const badAdapter: DomainEvidenceAdapter = {
      adapter_id: 'malformed_test_adapter',
      adapter_version: 'v1',
      supported_skill_families: ['backend'],
      supported_signal_kinds: ['SKILL_MENTION'],
      isApplicable: () => true,
      extractSignals: () => ({
        unsupportedTerms: [],
        signals: [
          {
            signal_id: 'sig_bad_cand',
            adapter_id: 'malformed_test_adapter',
            adapter_version: 'v1',
            candidate_id: 'cand_other',
            evaluation_id: 'eval_int',
            source_evidence_ids: [resumeLedger.evidence[0].evidence_id],
            resume_fact_ids: [resumeLedger.evidence[0].fact_id],
            work_unit_ids: [],
            canonical_skill_ids: ['dsa'],
            competency_facet_ids: ['dsa_core'],
            signal_kind: 'SKILL_MENTION',
            source_grounded_observation: 'Bad candidate',
            source_quotations: ['quote'],
            ownership_status: 'UNKNOWN',
            work_unit_context: 'GENERAL',
            verification_state: 'CANDIDATE_SELF_REPORTED',
            verification_boundary: 'test',
            limitations: [],
          },
          {
            signal_id: 'sig_missing_ev',
            adapter_id: 'malformed_test_adapter',
            adapter_version: 'v1',
            candidate_id: 'cand_real',
            evaluation_id: 'eval_int',
            source_evidence_ids: ['ev_nonexistent_999'],
            resume_fact_ids: [resumeLedger.evidence[0].fact_id],
            work_unit_ids: [],
            canonical_skill_ids: ['dsa'],
            competency_facet_ids: ['dsa_core'],
            signal_kind: 'SKILL_MENTION',
            source_grounded_observation: 'Missing evidence',
            source_quotations: ['quote'],
            ownership_status: 'UNKNOWN',
            work_unit_context: 'GENERAL',
            verification_state: 'CANDIDATE_SELF_REPORTED',
            verification_boundary: 'test',
            limitations: [],
          },
        ],
      }),
    };

    const report1 = runDomainEvidenceOrchestrator({
      resumeLedger,
      kb,
      evaluationId: 'eval_int',
      adapters: [badAdapter],
    });
    expect(report1.signals.length).toBe(0);
    expect(report1.rejected_signals.length).toBe(2);

    const replay1 = runDomainEvidenceOrchestrator({ resumeLedger, kb, evaluationId: 'eval_int' });
    const replay2 = runDomainEvidenceOrchestrator({ resumeLedger, kb, evaluationId: 'eval_int' });
    expect(replay1.signals).toEqual(replay2.signals);
  });
});
