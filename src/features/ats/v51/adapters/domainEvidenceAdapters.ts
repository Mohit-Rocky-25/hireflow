// ============================================================
// HireFlow V5.1 — Module 5: Domain Evidence Adapters & Orchestrator
// Pure, deterministic, source-grounded adapters for DSA and Git/GitHub.
// Enriches ResumeFactLedger via references without mutating source evidence
// or inferring ungrounded capabilities.
// ============================================================

import {
  CanonicalWorkUnit,
  ClaimIntegrityReport,
  DomainEvidenceReport,
  DomainEvidenceReportSchema,
  DomainEvidenceSignal,
  DomainEvidenceSignalSchema,
  DomainSignalKind,
  DsaSignalKind,
  GitSignalKind,
  GitVerificationState,
  ResumeEvidenceEntry,
  ResumeFactLedger,
} from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';

export const DOMAIN_ORCHESTRATOR_VERSION = 'v5.1.5-domain-adapters';

export interface AdapterEvidenceScope {
  candidateId: string;
  evaluationId: string;
  evidence: readonly ResumeEvidenceEntry[];
  workUnitById: ReadonlyMap<string, CanonicalWorkUnit>;
  dispositionsByEvId: ReadonlyMap<string, { eligible_for_positive_credit: boolean }>;
  kb: KnowledgeGovernanceRegistry;
}

export interface AdapterExtractionResult {
  signals: DomainEvidenceSignal[];
  unsupportedTerms: string[];
}

export interface DomainEvidenceAdapter {
  readonly adapter_id: string;
  readonly adapter_version: string;
  readonly supported_skill_families: readonly string[];
  readonly supported_signal_kinds: readonly DomainSignalKind[];
  isApplicable(ev: ResumeEvidenceEntry): boolean;
  extractSignals(scope: AdapterEvidenceScope, applicableEvidence: readonly ResumeEvidenceEntry[]): AdapterExtractionResult;
}

function resolveOwnership(ev: ResumeEvidenceEntry): DomainEvidenceSignal['ownership_status'] {
  const lower = ev.source_quote.toLowerCase();
  if (/\b(?:our\s+team|team\s+achieved|collectively|we\s+built|we\s+developed)\b/.test(lower) && !/\b(?:i\s+implemented|my\s+module|my\s+pr)\b/.test(lower)) {
    return 'TEAM_OUTCOME';
  }
  if (ev.attribution === 'OBSERVER') {
    return 'UNKNOWN';
  }
  if (ev.attribution === 'TEAM_CONTRIBUTOR' || /\b(?:assisted|helped|paired|collaborated|co-authored|contributed\s+to)\b/.test(lower)) {
    return 'SHARED_OR_ASSISTED';
  }
  if (ev.attribution === 'DIRECT_OWNER') {
    return 'SOLE_OR_DIRECT';
  }
  return 'UNKNOWN';
}

function resolveWorkUnitContext(
  ev: ResumeEvidenceEntry,
  workUnitById: ReadonlyMap<string, CanonicalWorkUnit>
): DomainEvidenceSignal['work_unit_context'] {
  if (ev.work_unit_id) {
    const wu = workUnitById.get(ev.work_unit_id);
    if (wu) return wu.context_type;
  }
  return 'GENERAL';
}

// ------------------------------------------------------------
// 1. DSA Evidence Adapter
// ------------------------------------------------------------

const DSA_TRIGGER_REGEX =
  /\b(?:dsa|data\s+structures?|algorithms?|array|arrays|string\s+manipulation|linked\s+list|stack|queue|heap|priority\s+queue|tree|trees|binary\s+tree|bst|trie|graph|graphs|bfs|dfs|dijkstra|topological\s+sort|shortest\s+path|hash\s*table|hash\s*map|hashing|sorting|quicksort|mergesort|binary\s+search|greedy|dynamic\s+programming|memoization|tabulation|knapsack|recursion|backtracking|time\s+complexity|space\s+complexity|big-?o|o\([^)]+\)|leetcode|codeforces|codechef|hackerrank|atcoder|competitive\s+programming|problem[- ]solving)\b/i;

const DSA_CONCEPT_MAP: Array<{ pattern: RegExp; facet: string; kind: DsaSignalKind; label: string }> = [
  { pattern: /\b(?:dynamic\s+programming|memoization|tabulation|knapsack)\b/i, facet: 'dsa_dynamic_programming', kind: 'ALGORITHM_IMPLEMENTATION', label: 'dynamic programming' },
  { pattern: /\b(?:graph|graphs|bfs|dfs|dijkstra|topological\s+sort|shortest\s+path|spanning\s+tree)\b/i, facet: 'dsa_graphs', kind: 'DATA_STRUCTURE_USAGE', label: 'graph structures and traversal' },
  { pattern: /\b(?:tree|trees|binary\s+tree|bst|avl|red-black|trie|segment\s+tree|heap|priority\s+queue)\b/i, facet: 'dsa_trees', kind: 'DATA_STRUCTURE_USAGE', label: 'tree/heap data structures' },
  { pattern: /\b(?:hash\s*table|hash\s*map|hashing|hash\s*set)\b/i, facet: 'dsa_hashing', kind: 'DATA_STRUCTURE_USAGE', label: 'hashing' },
  { pattern: /\b(?:linked\s+list|stack|queue|deque|arrays?\b)\b/i, facet: 'dsa_linear_structures', kind: 'DATA_STRUCTURE_USAGE', label: 'linear data structures' },
  { pattern: /\b(?:sorting|quicksort|mergesort|heapsort|binary\s+search)\b/i, facet: 'dsa_sorting_searching', kind: 'ALGORITHM_IMPLEMENTATION', label: 'sorting/searching algorithms' },
  { pattern: /\b(?:greedy|backtracking|divide\s+and\s+conquer)\b/i, facet: 'dsa_greedy', kind: 'ALGORITHM_IMPLEMENTATION', label: 'algorithmic paradigm (greedy/backtracking)' },
  { pattern: /\b(?:time\s+complexity|space\s+complexity|big-?o|o\([^)]+\)|asymptotic)\b/i, facet: 'dsa_complexity_analysis', kind: 'COMPLEXITY_EXPLANATION', label: 'complexity analysis' },
  { pattern: /\b(?:leetcode|codeforces|codechef|hackerrank|atcoder|competitive\s+programming)\b/i, facet: 'dsa_problem_solving', kind: 'COMPETITIVE_PROGRAMMING_CLAIM', label: 'competitive programming claim' },
];

const IMPL_VERB_REGEX = /\b(?:implemented|built|designed|developed|wrote|solved|optimized|constructed|applied|used)\b/i;

export const dsaEvidenceAdapter: DomainEvidenceAdapter = {
  adapter_id: 'dsa_evidence_adapter',
  adapter_version: 'v5.1.5-dsa-adapter',
  supported_skill_families: ['backend', 'core_engineering'],
  supported_signal_kinds: [
    'SKILL_MENTION',
    'CONCEPT_DESCRIPTION',
    'DATA_STRUCTURE_USAGE',
    'ALGORITHM_IMPLEMENTATION',
    'PROBLEM_SOLVING_DESCRIPTION',
    'COMPLEXITY_EXPLANATION',
    'REPEATED_APPLICATION',
    'COMPETITIVE_PROGRAMMING_CLAIM',
  ],

  isApplicable(ev: ResumeEvidenceEntry): boolean {
    if (ev.is_duplicate || ev.claim_support === 'NEGATED') return false;
    // Never infer DSA solely from programming-language skills (Python, Java, C++, etc.)
    return DSA_TRIGGER_REGEX.test(ev.source_quote);
  },

  extractSignals(
    scope: AdapterEvidenceScope,
    applicableEvidence: readonly ResumeEvidenceEntry[]
  ): AdapterExtractionResult {
    const signals: DomainEvidenceSignal[] = [];
    const unsupportedTerms: string[] = [];
    let counter = 0;

    const dsaSkillId = scope.kb.getCanonicalSkillById('dsa') ? 'dsa' : null;
    if (!dsaSkillId) {
      unsupportedTerms.push('dsa');
      return { signals, unsupportedTerms };
    }

    const workUnitsWithDsa = new Set<string>();
    const evidenceForRepeated: string[] = [];
    const factsForRepeated: string[] = [];
    const quotesForRepeated: string[] = [];

    for (const ev of applicableEvidence) {
      const disp = scope.dispositionsByEvId.get(ev.evidence_id);
      if (disp && !disp.eligible_for_positive_credit) continue;

      const quote = ev.source_quote;
      const wuContext = resolveWorkUnitContext(ev, scope.workUnitById);
      const ownership = resolveOwnership(ev);
      const hasImplVerb = IMPL_VERB_REGEX.test(quote);

      const matchedConcepts = DSA_CONCEPT_MAP.filter(c => c.pattern.test(quote));

      if (matchedConcepts.length === 0) {
        // Generic DSA mention or problem-solving description
        const isProblemSolving = /\bproblem[- ]solving\b/i.test(quote);
        const kind: DsaSignalKind =
          ev.provenance === 'SKILLS_LIST' || !hasImplVerb
            ? isProblemSolving
              ? 'PROBLEM_SOLVING_DESCRIPTION'
              : 'SKILL_MENTION'
            : 'CONCEPT_DESCRIPTION';

        signals.push({
          signal_id: `sig_dsa_${++counter}`,
          adapter_id: this.adapter_id,
          adapter_version: this.adapter_version,
          candidate_id: scope.candidateId,
          evaluation_id: scope.evaluationId,
          source_evidence_ids: [ev.evidence_id],
          resume_fact_ids: [ev.fact_id],
          work_unit_ids: ev.work_unit_id ? [ev.work_unit_id] : [],
          canonical_skill_ids: [dsaSkillId],
          competency_facet_ids: ['dsa_core'],
          signal_kind: kind,
          source_grounded_observation: `DSA ${kind.toLowerCase().replace(/_/g, ' ')} grounded in candidate resume text.`,
          source_quotations: [quote],
          ownership_status: ownership,
          work_unit_context: wuContext,
          verification_state: 'CANDIDATE_SELF_REPORTED',
          verification_boundary: 'Candidate-reported resume claim; not externally verified.',
          limitations:
            kind === 'SKILL_MENTION'
              ? ['Skill mention only; no algorithm implementation or complexity details supplied.']
              : [],
        });
        continue;
      }

      if (ev.work_unit_id) {
        workUnitsWithDsa.add(ev.work_unit_id);
        evidenceForRepeated.push(ev.evidence_id);
        factsForRepeated.push(ev.fact_id);
        quotesForRepeated.push(quote);
      }

      for (const concept of matchedConcepts) {
        let kind: DsaSignalKind = concept.kind;
        if (
          ev.provenance === 'SKILLS_LIST' ||
          (!hasImplVerb && kind !== 'COMPLEXITY_EXPLANATION' && kind !== 'COMPETITIVE_PROGRAMMING_CLAIM')
        ) {
          kind = 'CONCEPT_DESCRIPTION';
        } else if (hasImplVerb && (concept.facet === 'dsa_graphs' || concept.facet === 'dsa_trees')) {
          kind = 'ALGORITHM_IMPLEMENTATION';
        }

        const limitations: string[] = [];
        if (kind === 'COMPETITIVE_PROGRAMMING_CLAIM') {
          const hasExplicitSolved = /\b(?:solved\s+\d+|rated\s+\d+|rank\s+\d+|percentile|top\s+\d+%)\b/i.test(quote);
          if (!hasExplicitSolved) {
            limitations.push('Competitive programming mention without verified problem count or rating details.');
          }
          limitations.push('Competitive programming claim is self-reported and not externally corroborated.');
        }
        if (concept.facet === 'dsa_linear_structures' && matchedConcepts.length === 1) {
          limitations.push('Basic linear data structure usage does not by itself establish advanced algorithmic proficiency.');
        }

        signals.push({
          signal_id: `sig_dsa_${++counter}`,
          adapter_id: this.adapter_id,
          adapter_version: this.adapter_version,
          candidate_id: scope.candidateId,
          evaluation_id: scope.evaluationId,
          source_evidence_ids: [ev.evidence_id],
          resume_fact_ids: [ev.fact_id],
          work_unit_ids: ev.work_unit_id ? [ev.work_unit_id] : [],
          canonical_skill_ids: [dsaSkillId],
          competency_facet_ids: [concept.facet],
          signal_kind: kind,
          source_grounded_observation: `Demonstrates ${concept.label} (${kind}) in ${wuContext} context.`,
          source_quotations: [quote],
          ownership_status: ownership,
          work_unit_context: wuContext,
          verification_state: 'CANDIDATE_SELF_REPORTED',
          verification_boundary: 'Candidate-reported resume claim; not externally verified.',
          limitations,
        });
      }
    }

    if (workUnitsWithDsa.size >= 2 && evidenceForRepeated.length >= 2) {
      signals.push({
        signal_id: `sig_dsa_${++counter}`,
        adapter_id: this.adapter_id,
        adapter_version: this.adapter_version,
        candidate_id: scope.candidateId,
        evaluation_id: scope.evaluationId,
        source_evidence_ids: Array.from(new Set(evidenceForRepeated)),
        resume_fact_ids: Array.from(new Set(factsForRepeated)),
        work_unit_ids: Array.from(workUnitsWithDsa),
        canonical_skill_ids: [dsaSkillId],
        competency_facet_ids: ['dsa_repeated_application'],
        signal_kind: 'REPEATED_APPLICATION',
        source_grounded_observation: `DSA concepts applied across ${workUnitsWithDsa.size} distinct work units.`,
        source_quotations: quotesForRepeated.slice(0, 3),
        ownership_status: 'SOLE_OR_DIRECT',
        work_unit_context: 'GENERAL',
        verification_state: 'CANDIDATE_SELF_REPORTED',
        verification_boundary: 'Cross-work-unit summary of candidate-reported claims.',
        limitations: [],
      });
    }

    return { signals, unsupportedTerms };
  },
};

// ------------------------------------------------------------
// 2. Git / GitHub Evidence Adapter
// ------------------------------------------------------------

const GIT_TRIGGER_REGEX =
  /\b(?:git|github|gitlab|bitbucket|version\s+control|pull\s+requests?|prs?\b|code\s+reviews?|branch(?:ing|es)?|merge(?:d|s|ing)?|commits?|open[- ]source|oss|fork(?:ed)?|readme|repository|repositories|repo)\b|https?:\/\/(?:www\.)?(?:github|gitlab)\.com\/[^\s)]+/i;

function resolveGitSkillIds(quote: string, kb: KnowledgeGovernanceRegistry): string[] {
  const ids: string[] = [];
  if (/\bgit\b|\bversion\s+control\b|\bbranch|\bcommit|\bmerge/i.test(quote) && kb.getCanonicalSkillById('git')) {
    ids.push('git');
  }
  if (/github|pull\s+requests?|prs?\b|open[- ]source|fork|readme|repository|repo/i.test(quote) && kb.getCanonicalSkillById('github')) {
    ids.push('github');
  }
  if (ids.length === 0) {
    if (kb.getCanonicalSkillById('git')) ids.push('git');
    else if (kb.getCanonicalSkillById('github')) ids.push('github');
  }
  return ids;
}

export const gitGithubEvidenceAdapter: DomainEvidenceAdapter = {
  adapter_id: 'git_github_evidence_adapter',
  adapter_version: 'v5.1.5-git-adapter',
  supported_skill_families: ['core_engineering', 'cloud_devops'],
  supported_signal_kinds: [
    'GIT_USAGE',
    'VERSION_CONTROL_WORKFLOW',
    'REPOSITORY_REFERENCE',
    'BRANCHING_WORKFLOW',
    'COMMIT_ACTIVITY_CLAIMED',
    'PULL_REQUEST_WORKFLOW',
    'CODE_REVIEW_COLLABORATION',
    'MERGE_RELEASE_PRACTICE',
    'OPEN_SOURCE_CONTRIBUTION',
  ],

  isApplicable(ev: ResumeEvidenceEntry): boolean {
    if (ev.is_duplicate || ev.claim_support === 'NEGATED') return false;
    return GIT_TRIGGER_REGEX.test(ev.source_quote);
  },

  extractSignals(
    scope: AdapterEvidenceScope,
    applicableEvidence: readonly ResumeEvidenceEntry[]
  ): AdapterExtractionResult {
    const signals: DomainEvidenceSignal[] = [];
    const unsupportedTerms: string[] = [];
    let counter = 0;

    for (const ev of applicableEvidence) {
      const disp = scope.dispositionsByEvId.get(ev.evidence_id);
      if (disp && !disp.eligible_for_positive_credit) continue;

      const quote = ev.source_quote;
      const lower = quote.toLowerCase();
      const skillIds = resolveGitSkillIds(quote, scope.kb);
      if (skillIds.length === 0) {
        unsupportedTerms.push('git_github');
        continue;
      }

      const wuContext = resolveWorkUnitContext(ev, scope.workUnitById);
      const ownership = resolveOwnership(ev);

      const hasUrl = /https?:\/\/(?:www\.)?(?:github|gitlab)\.com\/[^\s)]+/i.test(quote);
      const hasFork = /\bfork(?:ed)?\b/i.test(lower);
      const hasReadmeOnly = /\breadme\b/i.test(lower) && !/\b(?:implemented|commit|pull\s+request|code\s+review|feature|bug)\b/i.test(lower);
      const hasPr = /\b(?:pull\s+requests?|prs?)\b/i.test(lower);
      const hasCodeReview = /\bcode\s+reviews?\b/i.test(lower);
      const hasBranch = /\bbranch(?:ing|es)?\b|\bgit[- ]?flow\b/i.test(lower);
      const hasMergeRelease = /\b(?:merge|merging|merged|release\s+branch|tag|cherry-pick)\b/i.test(lower);
      const hasCommitDetails = /\b\d+\+?\s+commits?\b|\bcommit\s+(?:history|messages?|details?)\b/i.test(lower);
      const hasOss = /\bopen[- ]source\b|\boss\b/i.test(lower);
      const hasContributionDetails = /\b(?:contributed|submitted|authored|merged\s+\d+|fixed\s+bugs?|implemented\s+feature)\b/i.test(lower);

      // Determine honest verification state strictly from supplied text (never scrape/fetch URLs!)
      let verificationState: GitVerificationState = 'UNVERIFIED';
      if (hasReadmeOnly) {
        verificationState = 'ARTIFACT_CONTENT_SUPPLIED';
      } else if (hasCommitDetails || (hasPr && hasContributionDetails)) {
        verificationState = 'CONTRIBUTION_DETAILS_SUPPLIED';
      } else if (hasOss || hasContributionDetails) {
        verificationState = 'CONTRIBUTION_CLAIMED';
      } else if (hasFork) {
        verificationState = 'REPOSITORY_REFERENCED';
      } else if (hasUrl) {
        verificationState = 'URL_SUPPLIED';
      } else if (/\brepository|\brepo\b/i.test(lower)) {
        verificationState = 'REPOSITORY_REFERENCED';
      }

      const baseLimitations: string[] = [
        'No external repository fetch or commit-history verification performed.',
      ];
      if (hasUrl && !hasContributionDetails && !hasCommitDetails) {
        baseLimitations.push('Repository URL alone is not proof of implementation authorship.');
      }
      if (hasFork) {
        baseLimitations.push('Forked repository is not proof of original repository authorship.');
      }
      if (hasReadmeOnly) {
        baseLimitations.push('README or documentation mention is not proof of code implementation authorship.');
      }

      const emittedKinds: Array<{ kind: GitSignalKind; facet: string; obs: string }> = [];
      if (hasPr) {
        emittedKinds.push({
          kind: 'PULL_REQUEST_WORKFLOW',
          facet: 'git_workflow',
          obs: 'Pull request workflow referenced in candidate document.',
        });
      }
      if (hasCodeReview) {
        emittedKinds.push({
          kind: 'CODE_REVIEW_COLLABORATION',
          facet: 'git_collaboration',
          obs: 'Code review collaboration referenced in candidate document.',
        });
      }
      if (hasBranch) {
        emittedKinds.push({
          kind: 'BRANCHING_WORKFLOW',
          facet: 'git_workflow',
          obs: 'Git branching workflow referenced in candidate document.',
        });
      }
      if (hasMergeRelease) {
        emittedKinds.push({
          kind: 'MERGE_RELEASE_PRACTICE',
          facet: 'git_workflow',
          obs: 'Merge/release version-control practice referenced.',
        });
      }
      if (hasCommitDetails) {
        emittedKinds.push({
          kind: 'COMMIT_ACTIVITY_CLAIMED',
          facet: 'repo_authorship',
          obs: 'Candidate-reported commit activity details supplied in resume.',
        });
      }
      if (hasOss) {
        emittedKinds.push({
          kind: 'OPEN_SOURCE_CONTRIBUTION',
          facet: 'repo_authorship',
          obs: 'Open-source contribution claim grounded in candidate resume.',
        });
      }
      if (hasUrl || hasFork || /\brepository|\brepo\b|\breadme\b/i.test(lower)) {
        emittedKinds.push({
          kind: 'REPOSITORY_REFERENCE',
          facet: 'repo_reference',
          obs: hasFork
            ? 'Forked repository referenced without independent original authorship proof.'
            : 'Repository link or reference supplied without external verification.',
        });
      }
      if (emittedKinds.length === 0) {
        emittedKinds.push({
          kind: /\bversion\s+control\b/i.test(lower) ? 'VERSION_CONTROL_WORKFLOW' : 'GIT_USAGE',
          facet: 'git_workflow',
          obs: 'Git / version control usage referenced in candidate resume.',
        });
      }

      for (const item of emittedKinds) {
        signals.push({
          signal_id: `sig_git_${++counter}`,
          adapter_id: this.adapter_id,
          adapter_version: this.adapter_version,
          candidate_id: scope.candidateId,
          evaluation_id: scope.evaluationId,
          source_evidence_ids: [ev.evidence_id],
          resume_fact_ids: [ev.fact_id],
          work_unit_ids: ev.work_unit_id ? [ev.work_unit_id] : [],
          canonical_skill_ids: skillIds,
          competency_facet_ids: [item.facet],
          signal_kind: item.kind,
          source_grounded_observation: item.obs,
          source_quotations: [quote],
          ownership_status: ownership,
          work_unit_context: wuContext,
          verification_state: verificationState,
          verification_boundary:
            'Resume-only boundary: URLs, commits, and repository claims are not externally fetched or corroborated.',
          limitations: [...baseLimitations],
        });
      }
    }

    return { signals, unsupportedTerms };
  },
};

// ------------------------------------------------------------
// 3. Adapter Orchestrator
// ------------------------------------------------------------

export const DEFAULT_DOMAIN_ADAPTERS: readonly DomainEvidenceAdapter[] = [
  dsaEvidenceAdapter,
  gitGithubEvidenceAdapter,
];

export interface RunDomainEvidenceInput {
  resumeLedger: ResumeFactLedger;
  kb: KnowledgeGovernanceRegistry;
  claimIntegrity?: ClaimIntegrityReport;
  evaluationId?: string;
  adapters?: readonly DomainEvidenceAdapter[];
}

/**
 * Pure, deterministic orchestrator that selects applicable adapters,
 * validates candidate & evidence ownership, deduplicates signals, and
 * preserves ResumeFactLedger immutability.
 */
export function runDomainEvidenceOrchestrator(
  input: RunDomainEvidenceInput
): DomainEvidenceReport {
  const start = performance.now();
  const evaluationId =
    input.evaluationId || input.resumeLedger.evaluation_id || `eval_${input.resumeLedger.resume_hash}`;
  const adapters = input.adapters || DEFAULT_DOMAIN_ADAPTERS;

  const evidenceById = new Map(input.resumeLedger.evidence.map(e => [e.evidence_id, e]));
  const workUnitById = new Map(
    (input.resumeLedger.work_units || []).map(w => [w.work_unit_id, w])
  );
  const dispositionsByEvId = new Map<string, { eligible_for_positive_credit: boolean }>();
  if (input.claimIntegrity) {
    for (const d of input.claimIntegrity.dispositions) {
      dispositionsByEvId.set(d.evidence_id, {
        eligible_for_positive_credit: d.eligible_for_positive_credit,
      });
    }
  }

  const scope: AdapterEvidenceScope = {
    candidateId: input.resumeLedger.candidate_id,
    evaluationId,
    evidence: input.resumeLedger.evidence,
    workUnitById,
    dispositionsByEvId,
    kb: input.kb,
  };

  const validSignals: DomainEvidenceSignal[] = [];
  const rejectedSignals: Array<{ signal_id: string; reason: string }> = [];
  const unsupportedTerms = new Set<string>();
  const signalsByAdapter: Record<string, number> = {};
  const seenKeys = new Set<string>();
  let adapterInvocations = 0;
  let deduplicatedCount = 0;

  for (const adapter of adapters) {
    const applicableEvidence = input.resumeLedger.evidence.filter(ev => adapter.isApplicable(ev));
    if (applicableEvidence.length === 0) continue;

    adapterInvocations++;
    const result = adapter.extractSignals(scope, applicableEvidence);
    for (const t of result.unsupportedTerms) unsupportedTerms.add(t);

    for (const rawSig of result.signals) {
      const parsed = DomainEvidenceSignalSchema.safeParse(rawSig);
      if (!parsed.success) {
        rejectedSignals.push({
          signal_id: rawSig.signal_id || 'unknown',
          reason: `Schema validation failed: ${parsed.error.issues[0]?.message || 'invalid'}`,
        });
        continue;
      }

      const sig = parsed.data;
      if (sig.candidate_id !== input.resumeLedger.candidate_id) {
        rejectedSignals.push({
          signal_id: sig.signal_id,
          reason: `Cross-candidate signal rejected: expected "${input.resumeLedger.candidate_id}", got "${sig.candidate_id}".`,
        });
        continue;
      }
      if (sig.source_evidence_ids.some(eid => !evidenceById.has(eid))) {
        rejectedSignals.push({
          signal_id: sig.signal_id,
          reason: 'Signal references missing source_evidence_id not in ResumeFactLedger.',
        });
        continue;
      }

      const dedupKey = `${sig.adapter_id}|${sig.signal_kind}|${sig.competency_facet_ids.join(',')}|${sig.source_evidence_ids.slice().sort().join(',')}`;
      if (seenKeys.has(dedupKey)) {
        deduplicatedCount++;
        continue;
      }
      seenKeys.add(dedupKey);

      validSignals.push(sig);
      signalsByAdapter[adapter.adapter_id] = (signalsByAdapter[adapter.adapter_id] || 0) + 1;
    }
  }

  return DomainEvidenceReportSchema.parse({
    orchestrator_version: DOMAIN_ORCHESTRATOR_VERSION,
    candidate_id: input.resumeLedger.candidate_id,
    evaluation_id: evaluationId,
    signals: validSignals,
    adapter_invocations: adapterInvocations,
    rejected_signals: rejectedSignals,
    unsupported_terms: Array.from(unsupportedTerms).sort(),
    diagnostics: {
      execution_time_ms: Number((performance.now() - start).toFixed(3)),
      signals_by_adapter: signalsByAdapter,
      deduplicated_signal_count: deduplicatedCount,
    },
  });
}
