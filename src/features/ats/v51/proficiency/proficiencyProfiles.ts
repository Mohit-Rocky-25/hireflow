// ============================================================
// HireFlow V5.1 — Module 6: Declarative Proficiency Anchor Profiles
// Versioned, family-specific competency profiles with controlled
// declarative rules (no arbitrary JS scoring functions or weights).
// ============================================================

import { ProficiencyAnchorProfile, ProficiencyAnchorProfileSchema } from '../types';
import { KnowledgeGovernanceRegistry } from '../knowledge/knowledgeGovernance';

function buildStandardAnchors(params: {
  prefix: string;
  implFacet: string;
  implIndicators: string[];
  practiceFacet: string;
  practiceIndicators: string[];
  advancedFacet: string;
  advancedIndicators: string[];
}) {
  return [
    {
      anchor_id: `${params.prefix}_foundational_impl`,
      facet_id: params.implFacet,
      description: `Demonstrated ${params.implFacet.replace(/_/g, ' ')} in a non-skills-list work unit or project.`,
      rule: {
        op: 'ALL_OF' as const,
        children: [
          { op: 'CONTEXT_CONDITION' as const, excluded_provenances: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'] },
          { op: 'SIGNAL_PRESENT' as const, check: 'DEMONSTRATED_EVIDENCE' as const },
        ],
      },
    },
    {
      anchor_id: `${params.prefix}_independent_ownership`,
      facet_id: 'independent_development',
      description: 'Direct individual implementation ownership rather than assisted or team-only outcome.',
      rule: {
        op: 'ALL_OF' as const,
        children: [
          { op: 'SOURCE_OWNERSHIP_CONDITION' as const, required_ownership: 'SOLE_OR_DIRECT' as const },
          { op: 'SIGNAL_PRESENT' as const, check: 'DEMONSTRATED_EVIDENCE' as const },
        ],
      },
    },
    {
      anchor_id: `${params.prefix}_applied_practice`,
      facet_id: params.practiceFacet,
      description: `Applied ${params.practiceFacet.replace(/_/g, ' ')} practices grounded in source evidence.`,
      rule: {
        op: 'ANY_OF' as const,
        children: [
          { op: 'SIGNAL_PRESENT' as const, check: 'FACET_INDICATORS' as const, facet_indicators: params.practiceIndicators },
          { op: 'SIGNAL_PRESENT' as const, check: 'FACET_INDICATORS' as const, facet_indicators: params.implIndicators },
        ],
      },
    },
    {
      anchor_id: `${params.prefix}_advanced_depth`,
      facet_id: params.advancedFacet,
      description: `Advanced ${params.advancedFacet.replace(/_/g, ' ')} across multiple work units or verified outcomes.`,
      rule: {
        op: 'ALL_OF' as const,
        children: [
          { op: 'SOURCE_OWNERSHIP_CONDITION' as const, required_ownership: 'SOLE_OR_DIRECT' as const },
          { op: 'SIGNAL_PRESENT' as const, check: 'FACET_INDICATORS' as const, facet_indicators: params.advancedIndicators },
          {
            op: 'ANY_OF' as const,
            children: [
              { op: 'SIGNAL_PRESENT' as const, check: 'MULTIPLE_WORK_UNITS' as const, min_work_units: 2 },
              { op: 'SIGNAL_PRESENT' as const, check: 'VERIFIED_METRIC' as const },
            ],
          },
        ],
      },
    },
  ];
}

const RAW_PROFILES: ProficiencyAnchorProfile[] = [
  {
    profile_id: 'profile_programming_languages_v1',
    version: '1.0.0',
    skill_family: 'languages',
    applicable_domains: ['languages'],
    supported_facets: [
      'lang_implementation',
      'data_handling',
      'error_handling',
      'independent_development',
      'practical_complexity',
      'maintainability',
    ],
    tiers: [
      {
        tier_id: 'FOUNDATIONAL',
        rank: 1,
        definition: 'Basic language implementation in a project or work unit beyond a skills list.',
        required_anchor_ids: ['lang_foundational_impl'],
      },
      {
        tier_id: 'APPLIED',
        rank: 2,
        definition: 'Independent language implementation with data/error handling or maintainability practices.',
        required_anchor_ids: ['lang_foundational_impl', 'lang_independent_ownership', 'lang_applied_practice'],
      },
      {
        tier_id: 'ADVANCED',
        rank: 3,
        definition: 'Sustained independent engineering with complexity/concurrency/optimization and multi-unit or verified outcome evidence.',
        required_anchor_ids: [
          'lang_foundational_impl',
          'lang_independent_ownership',
          'lang_applied_practice',
          'lang_advanced_depth',
        ],
      },
    ],
    anchors: buildStandardAnchors({
      prefix: 'lang',
      implFacet: 'lang_implementation',
      implIndicators: ['built', 'implemented', 'developed', 'wrote', 'scripted', 'service', 'module', 'cli'],
      practiceFacet: 'error_and_data_handling',
      practiceIndicators: ['error', 'exception', 'validation', 'json', 'csv', 'stream', 'parse', 'test', 'pytest', 'junit', 'typing', 'lint'],
      advancedFacet: 'practical_complexity',
      advancedIndicators: ['async', 'concurrency', 'multithread', 'memory', 'profiling', 'optimization', 'latency', 'throughput', 'compiler', 'architecture'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM', 'DISPUTED_WITHHOLD_CREDIT'],
    limitations: ['Resume-based heuristic; does not inspect live source code repositories.'],
    profile_provenance: 'hireflow:v51:module6:languages',
  },
  {
    profile_id: 'profile_dsa_v1',
    version: '1.0.0',
    skill_family: 'dsa',
    applicable_domains: ['backend', 'core_engineering'],
    supported_facets: [
      'data_structures',
      'algorithm_implementation',
      'problem_solving',
      'complexity_reasoning',
      'algorithmic_breadth',
    ],
    tiers: [
      {
        tier_id: 'FOUNDATIONAL',
        rank: 1,
        definition: 'Source-grounded usage or description of basic data structures or problem-solving.',
        required_anchor_ids: ['dsa_foundational'],
      },
      {
        tier_id: 'APPLIED',
        rank: 2,
        definition: 'Independent implementation of non-trivial algorithms or data structures (trees, graphs, DP, sorting/searching).',
        required_anchor_ids: ['dsa_foundational', 'dsa_independent_impl'],
      },
      {
        tier_id: 'ADVANCED',
        rank: 3,
        definition: 'Algorithmic implementation paired with explicit complexity reasoning and repeated application across work units.',
        required_anchor_ids: ['dsa_foundational', 'dsa_independent_impl', 'dsa_complexity_and_breadth'],
      },
    ],
    anchors: [
      {
        anchor_id: 'dsa_foundational',
        facet_id: 'data_structures',
        description: 'Grounded DSA usage or concept description from Module 5 DSA adapter.',
        rule: {
          op: 'SIGNAL_PRESENT',
          check: 'DOMAIN_SIGNAL_KIND',
          signal_kinds: [
            'CONCEPT_DESCRIPTION',
            'DATA_STRUCTURE_USAGE',
            'ALGORITHM_IMPLEMENTATION',
            'PROBLEM_SOLVING_DESCRIPTION',
            'COMPLEXITY_EXPLANATION',
          ],
        },
      },
      {
        anchor_id: 'dsa_independent_impl',
        facet_id: 'algorithm_implementation',
        description: 'Independent algorithm implementation beyond a single array/list mention.',
        rule: {
          op: 'ALL_OF',
          children: [
            { op: 'SOURCE_OWNERSHIP_CONDITION', required_ownership: 'SOLE_OR_DIRECT' },
            {
              op: 'SIGNAL_PRESENT',
              check: 'DOMAIN_SIGNAL_KIND',
              signal_kinds: ['ALGORITHM_IMPLEMENTATION'],
            },
          ],
        },
      },
      {
        anchor_id: 'dsa_complexity_and_breadth',
        facet_id: 'complexity_reasoning',
        description: 'Explicit complexity analysis plus repeated application across multiple work units.',
        rule: {
          op: 'ALL_OF',
          children: [
            { op: 'SIGNAL_PRESENT', check: 'DOMAIN_SIGNAL_KIND', signal_kinds: ['COMPLEXITY_EXPLANATION'] },
            { op: 'SIGNAL_PRESENT', check: 'DOMAIN_SIGNAL_KIND', signal_kinds: ['REPEATED_APPLICATION'] },
          ],
        },
      },
    ],
    accepted_signal_kinds: [
      'DATA_STRUCTURE_USAGE',
      'ALGORITHM_IMPLEMENTATION',
      'COMPLEXITY_EXPLANATION',
      'REPEATED_APPLICATION',
      'PROBLEM_SOLVING_DESCRIPTION',
    ],
    exclusions: ['SKILLS_LIST', 'PROGRAMMING_LANGUAGE_INFERENCE_ONLY'],
    limitations: ['Self-reported DSA claims without online judge verification.'],
    profile_provenance: 'hireflow:v51:module6:dsa',
  },
  {
    profile_id: 'profile_frameworks_v1',
    version: '1.0.0',
    skill_family: 'frameworks',
    applicable_domains: ['frontend', 'mobile', 'backend'],
    supported_facets: [
      'framework_implementation',
      'application_structure',
      'state_or_api_lifecycle',
      'integration',
      'testing',
      'performance',
    ],
    tiers: [
      {
        tier_id: 'FOUNDATIONAL',
        rank: 1,
        definition: 'Implemented features using the framework in a concrete work unit.',
        required_anchor_ids: ['fw_foundational_impl'],
      },
      {
        tier_id: 'APPLIED',
        rank: 2,
        definition: 'Independent framework development including integration, state/API structure, or testing.',
        required_anchor_ids: ['fw_foundational_impl', 'fw_independent_ownership', 'fw_applied_practice'],
      },
      {
        tier_id: 'ADVANCED',
        rank: 3,
        definition: 'Independent architecture and performance optimization across multiple work units or verified metrics.',
        required_anchor_ids: [
          'fw_foundational_impl',
          'fw_independent_ownership',
          'fw_applied_practice',
          'fw_advanced_depth',
        ],
      },
    ],
    anchors: buildStandardAnchors({
      prefix: 'fw',
      implFacet: 'framework_implementation',
      implIndicators: ['built', 'implemented', 'component', 'endpoint', 'api', 'route', 'screen', 'ui'],
      practiceFacet: 'integration_and_testing',
      practiceIndicators: ['state', 'redux', 'hooks', 'middleware', 'auth', 'rest', 'graphql', 'test', 'jest', 'vitest', 'cypress', 'pytest'],
      advancedFacet: 'performance_and_architecture',
      advancedIndicators: ['ssr', 'caching', 'bundle', 'latency', 'throughput', 'architecture', 'scalable', 'micro-frontend', 'microservice'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM', 'PARENT_CHILD_INHERITANCE'],
    limitations: ['Framework proficiency is never inferred from underlying language proficiency.'],
    profile_provenance: 'hireflow:v51:module6:frameworks',
  },
  {
    profile_id: 'profile_databases_v1',
    version: '1.0.0',
    skill_family: 'databases',
    applicable_domains: ['databases'],
    supported_facets: ['data_modelling', 'query_design', 'indexing', 'transactions', 'query_optimization', 'data_integrity'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Database usage in a concrete project or work unit.', required_anchor_ids: ['db_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent schema/query design, indexing, or transaction handling.', required_anchor_ids: ['db_foundational_impl', 'db_independent_ownership', 'db_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Query optimization, partitioning/sharding, or verified latency/throughput improvements.', required_anchor_ids: ['db_foundational_impl', 'db_independent_ownership', 'db_applied_practice', 'db_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'db',
      implFacet: 'query_design',
      implIndicators: ['schema', 'table', 'query', 'sql', 'migration', 'crud', 'stored'],
      practiceFacet: 'modelling_and_integrity',
      practiceIndicators: ['index', 'indexing', 'transaction', 'acid', 'normalization', 'foreign key', 'constraint', 'replication'],
      advancedFacet: 'query_optimization',
      advancedIndicators: ['explain', 'query plan', 'sharding', 'partition', 'latency', 'optimization', 'tuning', 'throughput'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported database experience without execution-plan inspection.'],
    profile_provenance: 'hireflow:v51:module6:databases',
  },
  {
    profile_id: 'profile_cloud_infra_v1',
    version: '1.0.0',
    skill_family: 'cloud_devops',
    applicable_domains: ['cloud_devops'],
    supported_facets: ['compute', 'storage', 'networking', 'iam_security', 'deployment', 'monitoring_operations'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Infrastructure or deployment usage in a concrete work unit.', required_anchor_ids: ['cloud_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent provisioning, CI/CD, IAM, or storage/networking configuration.', required_anchor_ids: ['cloud_foundational_impl', 'cloud_independent_ownership', 'cloud_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Production observability, autoscaling, multi-region/HA architecture with verified reliability/cost metrics.', required_anchor_ids: ['cloud_foundational_impl', 'cloud_independent_ownership', 'cloud_applied_practice', 'cloud_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'cloud',
      implFacet: 'deployment',
      implIndicators: ['deploy', 'container', 'docker', 'kubernetes', 'terraform', 'ci/cd', 'pipeline', 'ec2', 's3', 'lambda'],
      practiceFacet: 'iam_and_networking',
      practiceIndicators: ['iam', 'rbac', 'vpc', 'subnet', 'dns', 'tls', 'load balancer', 'monitoring', 'logging', 'prometheus', 'grafana'],
      advancedFacet: 'operational_resilience',
      advancedIndicators: ['autoscaling', 'multi-region', 'high availability', 'disaster recovery', 'uptime', 'sla', 'cost', 'latency'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported cloud infrastructure claims without live account audit.'],
    profile_provenance: 'hireflow:v51:module6:cloud_devops',
  },
  {
    profile_id: 'profile_cybersecurity_v1',
    version: '1.0.0',
    skill_family: 'security',
    applicable_domains: ['security'],
    supported_facets: ['security_analysis', 'threat_understanding', 'vulnerability_assessment', 'secure_implementation', 'incident_handling', 'security_controls'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Basic security control or secure coding usage.', required_anchor_ids: ['sec_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent vulnerability assessment, auth/crypto implementation, or threat mitigation.', required_anchor_ids: ['sec_foundational_impl', 'sec_independent_ownership', 'sec_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Security architecture, incident response, or audit/compliance remediation with verified outcomes.', required_anchor_ids: ['sec_foundational_impl', 'sec_independent_ownership', 'sec_applied_practice', 'sec_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'sec',
      implFacet: 'secure_implementation',
      implIndicators: ['oauth', 'jwt', 'encryption', 'tls', 'rbac', 'auth', 'sanitization'],
      practiceFacet: 'vulnerability_and_controls',
      practiceIndicators: ['owasp', 'pentest', 'vulnerability', 'threat', 'audit', 'siem', 'firewall', 'zero trust'],
      advancedFacet: 'incident_and_architecture',
      advancedIndicators: ['incident', 'remediation', 'soc2', 'iso', 'mttr', 'penetration', 'architecture'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported security claims without external audit verification.'],
    profile_provenance: 'hireflow:v51:module6:security',
  },
  {
    profile_id: 'profile_aiml_datascience_v1',
    version: '1.0.0',
    skill_family: 'data_ml',
    applicable_domains: ['data_ml'],
    supported_facets: ['statistical_foundations', 'data_processing', 'feature_engineering', 'model_implementation', 'evaluation_error_analysis', 'ml_deployment'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Data processing or model usage in a project or work unit.', required_anchor_ids: ['ml_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent feature engineering, model training, and evaluation.', required_anchor_ids: ['ml_foundational_impl', 'ml_independent_ownership', 'ml_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Production ML deployment, error analysis, and verified model/business outcomes.', required_anchor_ids: ['ml_foundational_impl', 'ml_independent_ownership', 'ml_applied_practice', 'ml_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'ml',
      implFacet: 'model_implementation',
      implIndicators: ['model', 'training', 'pipeline', 'pandas', 'numpy', 'scikit', 'pytorch', 'tensorflow', 'etl'],
      practiceFacet: 'feature_and_evaluation',
      practiceIndicators: ['feature', 'cross-validation', 'precision', 'recall', 'f1', 'auc', 'rmse', 'ablation', 'error analysis'],
      advancedFacet: 'ml_deployment',
      advancedIndicators: ['inference', 'serving', 'drift', 'monitoring', 'latency', 'accuracy', 'production'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported ML metrics without dataset or model-card inspection.'],
    profile_provenance: 'hireflow:v51:module6:data_ml',
  },
  {
    profile_id: 'profile_embedded_hardware_v1',
    version: '1.0.0',
    skill_family: 'embedded',
    applicable_domains: ['embedded'],
    supported_facets: ['firmware', 'hardware_interfaces', 'communication_protocols', 'memory_timing_constraints', 'integration_debugging'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Firmware or embedded interface work in a project.', required_anchor_ids: ['emb_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent driver/protocol implementation and hardware debugging.', required_anchor_ids: ['emb_foundational_impl', 'emb_independent_ownership', 'emb_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Real-time memory/timing optimization across multi-unit hardware integration.', required_anchor_ids: ['emb_foundational_impl', 'emb_independent_ownership', 'emb_applied_practice', 'emb_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'emb',
      implFacet: 'firmware',
      implIndicators: ['firmware', 'rtos', 'microcontroller', 'stm32', 'esp32', 'driver', 'gpio'],
      practiceFacet: 'protocols_and_debugging',
      practiceIndicators: ['spi', 'i2c', 'uart', 'can', 'jtag', 'oscilloscope', 'interrupt', 'dma'],
      advancedFacet: 'memory_timing_constraints',
      advancedIndicators: ['real-time', 'latency', 'memory', 'isr', 'power', 'timing', 'watchdog'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported embedded work without hardware bench verification.'],
    profile_provenance: 'hireflow:v51:module6:embedded',
  },
  {
    profile_id: 'profile_business_finance_v1',
    version: '1.0.0',
    skill_family: 'business_ops',
    applicable_domains: ['business_ops', 'product_analytics'],
    supported_facets: ['analysis', 'quantitative_reasoning', 'modelling', 'interpretation', 'decision_support'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Applied business/analytics reporting in a work unit.', required_anchor_ids: ['biz_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent quantitative modelling, KPI interpretation, and stakeholder decision support.', required_anchor_ids: ['biz_foundational_impl', 'biz_independent_ownership', 'biz_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Cross-functional strategic modelling with verified business/revenue/efficiency outcomes.', required_anchor_ids: ['biz_foundational_impl', 'biz_independent_ownership', 'biz_applied_practice', 'biz_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'biz',
      implFacet: 'analysis',
      implIndicators: ['analysis', 'dashboard', 'kpi', 'cohort', 'funnel', 'forecast', 'financial'],
      practiceFacet: 'modelling_and_interpretation',
      practiceIndicators: ['model', 'a/b test', 'roi', 'variance', 'budget', 'stakeholder', 'recommendation'],
      advancedFacet: 'decision_support',
      advancedIndicators: ['revenue', 'conversion', 'retention', 'cost', 'pricing', 'executive', 'strategy'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported business impact without financial ledger verification.'],
    profile_provenance: 'hireflow:v51:module6:business_ops',
  },
  {
    profile_id: 'profile_research_design_v1',
    version: '1.0.0',
    skill_family: 'design_ux',
    applicable_domains: ['design_ux'],
    supported_facets: ['methodology', 'experimentation', 'analysis', 'design_reasoning', 'validation'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Applied UX/design work in a project or work unit.', required_anchor_ids: ['des_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent user research, prototyping, and usability validation.', required_anchor_ids: ['des_foundational_impl', 'des_independent_ownership', 'des_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Design system architecture and experimentation with verified user/product outcomes.', required_anchor_ids: ['des_foundational_impl', 'des_independent_ownership', 'des_applied_practice', 'des_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'des',
      implFacet: 'design_reasoning',
      implIndicators: ['wireframe', 'prototype', 'figma', 'user flow', 'interface', 'accessibility'],
      practiceFacet: 'methodology_and_validation',
      practiceIndicators: ['usability', 'user research', 'interview', 'heuristic', 'wcag', 'testing', 'iteration'],
      advancedFacet: 'experimentation_and_systems',
      advancedIndicators: ['design system', 'conversion', 'adoption', 'retention', 'experiment', 'a/b'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported design claims without portfolio artifact inspection.'],
    profile_provenance: 'hireflow:v51:module6:design_ux',
  },
  {
    profile_id: 'profile_git_vcs_v1',
    version: '1.0.0',
    skill_family: 'git_vcs',
    applicable_domains: ['core_engineering'],
    supported_facets: ['git_workflow', 'git_collaboration', 'repo_reference', 'repo_authorship'],
    tiers: [
      {
        tier_id: 'FOUNDATIONAL',
        rank: 1,
        definition: 'Basic Git or repository workflow usage referenced in a work unit.',
        required_anchor_ids: ['git_foundational_workflow'],
      },
      {
        tier_id: 'APPLIED',
        rank: 2,
        definition: 'Independent branching, pull-request, or code-review workflow practices.',
        required_anchor_ids: ['git_foundational_workflow', 'git_collaboration_workflow'],
      },
    ],
    anchors: [
      {
        anchor_id: 'git_foundational_workflow',
        facet_id: 'git_workflow',
        description: 'Git/version-control workflow usage beyond a bare URL or skills list.',
        rule: {
          op: 'ALL_OF',
          children: [
            { op: 'CONTEXT_CONDITION', excluded_provenances: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'] },
            {
              op: 'SIGNAL_PRESENT',
              check: 'DOMAIN_SIGNAL_KIND',
              signal_kinds: ['GIT_USAGE', 'VERSION_CONTROL_WORKFLOW', 'BRANCHING_WORKFLOW', 'PULL_REQUEST_WORKFLOW', 'MERGE_RELEASE_PRACTICE'],
            },
          ],
        },
      },
      {
        anchor_id: 'git_collaboration_workflow',
        facet_id: 'git_collaboration',
        description: 'Direct participation in pull requests, branching, or code reviews.',
        rule: {
          op: 'ALL_OF',
          children: [
            { op: 'SOURCE_OWNERSHIP_CONDITION', required_ownership: 'SOLE_OR_DIRECT' },
            {
              op: 'SIGNAL_PRESENT',
              check: 'DOMAIN_SIGNAL_KIND',
              signal_kinds: ['PULL_REQUEST_WORKFLOW', 'CODE_REVIEW_COLLABORATION', 'BRANCHING_WORKFLOW'],
            },
          ],
        },
      },
    ],
    accepted_signal_kinds: ['GIT_USAGE', 'VERSION_CONTROL_WORKFLOW', 'BRANCHING_WORKFLOW', 'PULL_REQUEST_WORKFLOW', 'CODE_REVIEW_COLLABORATION', 'MERGE_RELEASE_PRACTICE'],
    exclusions: ['URL_ONLY_NO_AUTHORSHIP', 'FORK_ONLY', 'README_ONLY'],
    limitations: ['Repository URLs and commit counts are self-reported; no remote repository verification is performed.'],
    profile_provenance: 'hireflow:v51:module6:git_vcs',
  },
  {
    profile_id: 'profile_core_cs_v1',
    version: '1.0.0',
    skill_family: 'core_engineering',
    applicable_domains: ['core_engineering'],
    supported_facets: ['systems_concepts', 'implementation', 'concurrency_memory', 'reliability_debugging', 'architecture'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Applied core CS/engineering concepts in a project or work unit.', required_anchor_ids: ['core_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent systems implementation with debugging, testing, or protocol integration.', required_anchor_ids: ['core_foundational_impl', 'core_independent_ownership', 'core_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Distributed systems, concurrency, or memory/performance engineering with verified outcomes.', required_anchor_ids: ['core_foundational_impl', 'core_independent_ownership', 'core_applied_practice', 'core_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'core',
      implFacet: 'implementation',
      implIndicators: ['implemented', 'built', 'designed', 'developed', 'kernel', 'thread', 'socket', 'protocol'],
      practiceFacet: 'reliability_debugging',
      practiceIndicators: ['lock', 'mutex', 'deadlock', 'tcp', 'memory', 'profile', 'debug', 'test', 'benchmark'],
      advancedFacet: 'architecture',
      advancedIndicators: ['distributed', 'consensus', 'raft', 'concurrency', 'high availability', 'latency', 'throughput'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported systems claims without kernel/binary artifact inspection.'],
    profile_provenance: 'hireflow:v51:module10:core_engineering',
  },
  {
    profile_id: 'profile_operations_v1',
    version: '1.0.0',
    skill_family: 'operations',
    applicable_domains: ['operations'],
    supported_facets: ['execution', 'planning_forecasting', 'process_improvement', 'quality_controls', 'operational_outcomes'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Operational execution in a concrete work unit.', required_anchor_ids: ['ops_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent inventory, procurement, or process improvement ownership.', required_anchor_ids: ['ops_foundational_impl', 'ops_independent_ownership', 'ops_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Multi-unit supply-chain/process optimization with verified cost or SLA metrics.', required_anchor_ids: ['ops_foundational_impl', 'ops_independent_ownership', 'ops_applied_practice', 'ops_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'ops',
      implFacet: 'execution',
      implIndicators: ['managed', 'coordinated', 'executed', 'procurement', 'inventory', 'logistics', 'supply chain'],
      practiceFacet: 'process_improvement',
      practiceIndicators: ['forecast', 'lean', 'six sigma', 'audit', 'sla', 'vendor', 'quality'],
      advancedFacet: 'operational_outcomes',
      advancedIndicators: ['cost', 'lead time', 'efficiency', 'defect', 'throughput', 'optimization'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported operational metrics without ERP audit.'],
    profile_provenance: 'hireflow:v51:module10:operations',
  },
  {
    profile_id: 'profile_research_v1',
    version: '1.0.0',
    skill_family: 'research',
    applicable_domains: ['research'],
    supported_facets: ['methodology', 'experimentation', 'analysis', 'publication_communication'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Participated in structured research or literature review.', required_anchor_ids: ['res_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent experimental design and quantitative/qualitative analysis.', required_anchor_ids: ['res_foundational_impl', 'res_independent_ownership', 'res_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Peer-reviewed/multi-study research leadership with validated findings.', required_anchor_ids: ['res_foundational_impl', 'res_independent_ownership', 'res_applied_practice', 'res_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'res',
      implFacet: 'methodology',
      implIndicators: ['researched', 'conducted', 'designed', 'literature', 'study', 'survey', 'experiment'],
      practiceFacet: 'analysis',
      practiceIndicators: ['statistical', 'hypothesis', 'qualitative', 'quantitative', 'thematic', 'regression', 'p-value'],
      advancedFacet: 'publication_communication',
      advancedIndicators: ['published', 'peer-reviewed', 'journal', 'conference', 'validated', 'thesis'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported research claims without external citation/publication check.'],
    profile_provenance: 'hireflow:v51:module10:research',
  },
  {
    profile_id: 'profile_leadership_comm_v1',
    version: '1.0.0',
    skill_family: 'leadership_comm',
    applicable_domains: ['leadership_comm'],
    supported_facets: ['written_communication', 'stakeholder_alignment', 'mentoring_coordination', 'strategic_planning'],
    tiers: [
      { tier_id: 'FOUNDATIONAL', rank: 1, definition: 'Documented communication or team coordination in a work unit.', required_anchor_ids: ['lead_foundational_impl'] },
      { tier_id: 'APPLIED', rank: 2, definition: 'Independent stakeholder alignment, mentoring, or technical RFC authoring.', required_anchor_ids: ['lead_foundational_impl', 'lead_independent_ownership', 'lead_applied_practice'] },
      { tier_id: 'ADVANCED', rank: 3, definition: 'Cross-functional strategic planning or conflict resolution with verified team outcomes.', required_anchor_ids: ['lead_foundational_impl', 'lead_independent_ownership', 'lead_applied_practice', 'lead_advanced_depth'] },
    ],
    anchors: buildStandardAnchors({
      prefix: 'lead',
      implFacet: 'written_communication',
      implIndicators: ['authored', 'presented', 'mentored', 'coordinated', 'facilitated', 'negotiated', 'planned'],
      practiceFacet: 'stakeholder_alignment',
      practiceIndicators: ['rfc', 'stakeholder', 'executive', 'cross-functional', 'mediation', 'onboarding', 'coaching'],
      advancedFacet: 'strategic_planning',
      advancedIndicators: ['okr', 'roadmap', 'strategy', 'organization', 'retention', 'delivery'],
    }),
    accepted_signal_kinds: ['DEMONSTRATED_EVIDENCE', 'VERIFIED_METRIC'],
    exclusions: ['SKILLS_LIST', 'SUMMARY_DURATION_CLAIM'],
    limitations: ['Self-reported leadership/communication claims without 360-degree feedback.'],
    profile_provenance: 'hireflow:v51:module10:leadership_comm',
  },
];

export const VALIDATED_PROFICIENCY_PROFILES: readonly ProficiencyAnchorProfile[] = RAW_PROFILES.map(p =>
  ProficiencyAnchorProfileSchema.parse(p)
);

const PROFILE_BY_ID = new Map(VALIDATED_PROFICIENCY_PROFILES.map(p => [p.profile_id, p]));

export function resolveProficiencyProfileForSkill(
  canonicalSkillId: string,
  kb: KnowledgeGovernanceRegistry
): { profile: ProficiencyAnchorProfile | null; skillFamily: string; gapReason?: string } {
  if (canonicalSkillId === 'dsa') {
    return { profile: PROFILE_BY_ID.get('profile_dsa_v1') || null, skillFamily: 'dsa' };
  }
  if (canonicalSkillId === 'git' || canonicalSkillId === 'github') {
    return { profile: PROFILE_BY_ID.get('profile_git_vcs_v1') || null, skillFamily: 'git_vcs' };
  }

  const skill = kb.getCanonicalSkillById(canonicalSkillId);
  if (!skill) {
    return {
      profile: null,
      skillFamily: 'unknown',
      gapReason: `Skill "${canonicalSkillId}" is not governed in KnowledgeGovernanceRegistry.`,
    };
  }

  const fam = skill.skillFamily || skill.domain;
  const familyToProfileId: Record<string, string> = {
    languages: 'profile_programming_languages_v1',
    frontend: 'profile_frameworks_v1',
    mobile: 'profile_frameworks_v1',
    backend: 'profile_frameworks_v1',
    databases: 'profile_databases_v1',
    cloud_devops: 'profile_cloud_infra_v1',
    security: 'profile_cybersecurity_v1',
    data_ml: 'profile_aiml_datascience_v1',
    embedded: 'profile_embedded_hardware_v1',
    business_ops: 'profile_business_finance_v1',
    product_analytics: 'profile_business_finance_v1',
    finance: 'profile_business_finance_v1',
    design_ux: 'profile_research_design_v1',
    core_engineering: 'profile_core_cs_v1',
    operations: 'profile_operations_v1',
    research: 'profile_research_v1',
    leadership_comm: 'profile_leadership_comm_v1',
  };

  const profileId = familyToProfileId[fam];
  if (!profileId) {
    return {
      profile: null,
      skillFamily: fam,
      gapReason: `No validated ProficiencyAnchorProfile defined for skill family "${fam}".`,
    };
  }

  return { profile: PROFILE_BY_ID.get(profileId) || null, skillFamily: fam };
}
