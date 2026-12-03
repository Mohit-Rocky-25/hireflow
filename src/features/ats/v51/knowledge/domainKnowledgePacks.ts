// ============================================================
// HireFlow V5.1 — Module 10: Declarative Domain Knowledge Packs & Coverage Inventory
// Expands governed knowledge across weak/missing technical and non-technical
// domains via Zod-validated DeclarativeKnowledgePacks without modifying V5 JSONs.
// ============================================================

import {
  DeclarativeKnowledgePack,
  DeclarativeKnowledgePackSchema,
  DeclarativeSkillEntry,
} from './knowledgePackLoader';
import type { KnowledgeGovernanceRegistry } from './knowledgeGovernance';

function skill(
  id: string,
  canonicalName: string,
  domain: string,
  skillFamily: string,
  aliases: string[],
  relationships: DeclarativeSkillEntry['relationships'] = []
): DeclarativeSkillEntry {
  return {
    id,
    canonicalName,
    domain,
    skillFamily,
    aliases,
    acronyms: [],
    deprecatedNames: [],
    versionTags: [],
    matchMode: aliases.some(a => a.length <= 3) ? 'case-sensitive' : 'phrase',
    contextHints: [],
    ambiguousWith: [],
    relationships,
    governanceStatus: 'APPROVED',
  };
}

const RAW_MODULE10_PACKS: DeclarativeKnowledgePack[] = [
  {
    packId: 'pack_core_cs_v1',
    packVersion: '1.0.0',
    domain: 'core_engineering',
    skills: [
      skill('operating_systems', 'Operating Systems', 'core_engineering', 'core_engineering', ['Operating Systems', 'OS Internals', 'Linux Kernel']),
      skill('computer_architecture', 'Computer Architecture', 'core_engineering', 'core_engineering', ['Computer Architecture', 'CPU Architecture']),
      skill('memory_management', 'Memory Management', 'core_engineering', 'core_engineering', ['Memory Management', 'Garbage Collection', 'Virtual Memory']),
      skill('concurrency', 'Concurrency & Multithreading', 'core_engineering', 'core_engineering', ['Concurrency', 'Multithreading', 'Async Programming']),
      skill('distributed_systems', 'Distributed Systems', 'core_engineering', 'core_engineering', ['Distributed Systems', 'Consensus', 'Raft']),
      skill('computer_networking', 'Computer Networking', 'core_engineering', 'core_engineering', ['TCP/IP', 'DNS', 'HTTP/2', 'Network Protocols']),
    ],
  },
  {
    packId: 'pack_security_v1',
    packVersion: '1.0.0',
    domain: 'security',
    skills: [
      skill('threat_modelling', 'Threat Modelling', 'security', 'security', ['Threat Modelling', 'Threat Modeling', 'STRIDE']),
      skill('siem', 'SIEM & Security Monitoring', 'security', 'security', ['SIEM', 'Splunk Security', 'Log Correlation']),
      skill('incident_response', 'Incident Response', 'security', 'security', ['Incident Response', 'SOC Triage', 'IR']),
      skill('vulnerability_assessment', 'Vulnerability Assessment', 'security', 'security', ['Vulnerability Assessment', 'Vulnerability Scanning', 'CVE Triage']),
      skill('cloud_security', 'Cloud Security', 'security', 'security', ['Cloud Security', 'CSPM', 'AWS Security']),
      skill('security_compliance', 'Security Governance & Compliance', 'security', 'security', ['SOC 2', 'ISO 27001', 'GDPR Compliance']),
    ],
  },
  {
    packId: 'pack_embedded_v1',
    packVersion: '1.0.0',
    domain: 'embedded',
    skills: [
      skill('microcontrollers', 'Microcontrollers', 'embedded', 'embedded', ['Microcontrollers', 'STM32', 'ESP32', 'AVR']),
      skill('firmware', 'Firmware Development', 'embedded', 'embedded', ['Firmware', 'Bare-metal Firmware', 'Bootloader']),
      skill('rtos', 'RTOS', 'embedded', 'embedded', ['RTOS', 'FreeRTOS', 'Zephyr RTOS']),
      skill('fpga_digital', 'FPGA & Digital Electronics', 'embedded', 'embedded', ['FPGA', 'Verilog', 'VHDL', 'Digital Electronics']),
    ],
  },
  {
    packId: 'pack_mobile_v1',
    packVersion: '1.0.0',
    domain: 'mobile',
    skills: [
      skill('swiftui', 'SwiftUI', 'mobile', 'mobile', ['SwiftUI']),
      skill('mobile_architecture', 'Mobile Architecture', 'mobile', 'mobile', ['Mobile Architecture', 'MVVM Mobile', 'Clean Mobile Architecture']),
      skill('offline_storage', 'Mobile Offline Storage', 'mobile', 'mobile', ['Offline Storage', 'CoreData', 'Room DB', 'SQLite Mobile']),
      skill('mobile_testing', 'Mobile Testing', 'mobile', 'mobile', ['XCTest', 'Espresso', 'Detox', 'Mobile UI Testing']),
    ],
  },
  {
    packId: 'pack_data_ai_v1',
    packVersion: '1.0.0',
    domain: 'data_ml',
    skills: [
      skill('statistics_probability', 'Statistics & Probability', 'data_ml', 'data_ml', ['Statistics', 'Probability', 'Hypothesis Testing', 'Bayesian Inference']),
      skill('etl_elt', 'ETL / ELT Pipelines', 'data_ml', 'data_ml', ['ETL', 'ELT', 'Data Ingestion']),
      skill('data_warehousing', 'Data Warehousing', 'data_ml', 'data_ml', ['Data Warehousing', 'Snowflake', 'BigQuery', 'Redshift']),
      skill('rag_systems', 'Retrieval-Augmented Generation (RAG)', 'data_ml', 'data_ml', ['RAG', 'Retrieval-Augmented Generation', 'Vector Search']),
      skill('mlops', 'MLOps', 'data_ml', 'data_ml', ['MLOps', 'Model Serving', 'Model Monitoring', 'MLflow']),
    ],
  },
  {
    packId: 'pack_finance_v1',
    packVersion: '1.0.0',
    domain: 'finance',
    skills: [
      skill('financial_modelling', 'Financial Modelling', 'finance', 'finance', ['Financial Modelling', 'Financial Modeling', 'DCF Model']),
      skill('accounting', 'Accounting', 'finance', 'finance', ['Accounting', 'GAAP', 'IFRS', 'General Ledger']),
      skill('financial_statement_analysis', 'Financial Statement Analysis', 'finance', 'finance', ['Financial Statement Analysis', 'Balance Sheet Analysis', 'P&L Analysis']),
      skill('budgeting_forecasting', 'Budgeting & Forecasting', 'finance', 'finance', ['Budgeting', 'Financial Forecasting', 'FP&A']),
      skill('valuation', 'Valuation', 'finance', 'finance', ['Valuation', 'Comparable Company Analysis']),
      skill('variance_analysis', 'Variance Analysis', 'finance', 'finance', ['Variance Analysis', 'Budget Variance']),
      skill('risk_analysis', 'Financial Risk Analysis', 'finance', 'finance', ['Financial Risk Analysis', 'Credit Risk', 'Market Risk']),
    ],
  },
  {
    packId: 'pack_business_product_v1',
    packVersion: '1.0.0',
    domain: 'business_ops',
    skills: [
      skill('business_analysis', 'Business Analysis', 'business_ops', 'business_ops', ['Business Analysis', 'BRD', 'Business Requirements']),
      skill('product_management', 'Product Management', 'product_analytics', 'product_analytics', ['Product Management', 'Product Strategy']),
      skill('market_research', 'Market Research', 'business_ops', 'business_ops', ['Market Research', 'Competitive Analysis']),
      skill('requirements_gathering', 'Requirements Gathering', 'business_ops', 'business_ops', ['Requirements Gathering', 'Stakeholder Interviews']),
      skill('roadmapping', 'Product Roadmapping', 'product_analytics', 'product_analytics', ['Roadmapping', 'Product Roadmap']),
      skill('stakeholder_management', 'Stakeholder Management', 'business_ops', 'business_ops', ['Stakeholder Management', 'Executive Alignment']),
      skill('business_intelligence', 'Business Intelligence', 'product_analytics', 'product_analytics', ['Business Intelligence', 'Power BI', 'Tableau', 'Looker']),
    ],
  },
  {
    packId: 'pack_operations_supply_v1',
    packVersion: '1.0.0',
    domain: 'operations',
    skills: [
      skill('procurement', 'Procurement', 'operations', 'operations', ['Procurement', 'Vendor Sourcing', 'Purchasing']),
      skill('inventory_management', 'Inventory Management', 'operations', 'operations', ['Inventory Management', 'Stock Control', 'Safety Stock']),
      skill('logistics_supply_chain', 'Logistics & Supply Chain', 'operations', 'operations', ['Logistics', 'Supply Chain Management', 'Freight Operations']),
      skill('demand_forecasting', 'Demand Forecasting', 'operations', 'operations', ['Demand Forecasting', 'Capacity Planning']),
      skill('process_improvement', 'Process Improvement', 'operations', 'operations', ['Process Improvement', 'Lean Six Sigma', 'Kaizen']),
      skill('quality_management', 'Quality Management', 'operations', 'operations', ['Quality Management', 'ISO 9001', 'QA Audits']),
    ],
  },
  {
    packId: 'pack_ux_design_v1',
    packVersion: '1.0.0',
    domain: 'design_ux',
    skills: [
      skill('ux_research', 'UX Research', 'design_ux', 'design_ux', ['UX Research', 'User Research', 'User Interviews']),
      skill('interaction_design', 'Interaction Design', 'design_ux', 'design_ux', ['Interaction Design', 'IxD', 'User Flows']),
      skill('information_architecture', 'Information Architecture', 'design_ux', 'design_ux', ['Information Architecture', 'Card Sorting']),
      skill('wireframing_prototyping', 'Wireframing & Prototyping', 'design_ux', 'design_ux', ['Wireframing', 'Prototyping', 'Interactive Prototypes']),
      skill('usability_testing', 'Usability Testing', 'design_ux', 'design_ux', ['Usability Testing', 'Heuristic Evaluation']),
      skill('accessibility_wcag', 'Accessibility (WCAG)', 'design_ux', 'design_ux', ['WCAG', 'Accessibility Testing', 'A11y']),
      skill('design_systems', 'Design Systems', 'design_ux', 'design_ux', ['Design Systems', 'Component Tokens']),
    ],
  },
  {
    packId: 'pack_research_v1',
    packVersion: '1.0.0',
    domain: 'research',
    skills: [
      skill('research_methodology', 'Research Methodology', 'research', 'research', ['Research Methodology', 'Study Design']),
      skill('literature_review', 'Literature Review', 'research', 'research', ['Literature Review', 'Systematic Review']),
      skill('experimental_design', 'Experimental Design', 'research', 'research', ['Experimental Design', 'Randomized Controlled Trial', 'Controlled Experiment']),
      skill('qualitative_research', 'Qualitative Research', 'research', 'research', ['Qualitative Research', 'Thematic Analysis']),
      skill('quantitative_research', 'Quantitative Research', 'research', 'research', ['Quantitative Research', 'Regression Modelling']),
      skill('scientific_writing', 'Scientific Writing', 'research', 'research', ['Scientific Writing', 'Peer-Reviewed Publication']),
    ],
  },
  {
    packId: 'pack_leadership_comm_v1',
    packVersion: '1.0.0',
    domain: 'leadership_comm',
    skills: [
      skill('technical_communication', 'Technical Communication', 'leadership_comm', 'leadership_comm', ['Technical Communication', 'Technical Writing', 'RFC Authoring']),
      skill('presentation_skills', 'Executive Presentation', 'leadership_comm', 'leadership_comm', ['Presentation Skills', 'Executive Briefings']),
      skill('negotiation', 'Negotiation', 'leadership_comm', 'leadership_comm', ['Negotiation', 'Contract Negotiation']),
      skill('mentoring', 'Mentoring & Coaching', 'leadership_comm', 'leadership_comm', ['Mentoring', 'Engineering Mentorship', 'Coaching']),
      skill('conflict_resolution', 'Conflict Resolution', 'leadership_comm', 'leadership_comm', ['Conflict Resolution', 'Mediation']),
      skill('team_coordination', 'Cross-Functional Team Coordination', 'leadership_comm', 'leadership_comm', ['Team Coordination', 'Cross-Functional Collaboration']),
      skill('strategic_planning', 'Strategic Planning', 'leadership_comm', 'leadership_comm', ['Strategic Planning', 'OKR Planning']),
    ],
  },
];

export const MODULE10_DECLARATIVE_PACKS: readonly DeclarativeKnowledgePack[] = RAW_MODULE10_PACKS.map(
  p => DeclarativeKnowledgePackSchema.parse(p)
);

export type SkillCoverageClassification =
  | 'COMPLETE_FOR_SUPPORTED_SCOPE'
  | 'PARTIALLY_COVERED'
  | 'NO_COMPETENCY_PROFILE'
  | 'NO_EVIDENCE_SUPPORT'
  | 'PROVISIONAL'
  | 'DEPRECATED'
  | 'UNVERIFIED';

export interface SkillCoverageInventoryItem {
  canonical_skill_id: string;
  canonical_name: string;
  domain: string;
  skill_family: string;
  alias_count: number;
  relationship_count: number;
  proficiency_profile_id: string | null;
  has_domain_adapter: boolean;
  classification: SkillCoverageClassification;
  sources: string[];
}

export function buildKnowledgeCoverageInventory(
  kb: KnowledgeGovernanceRegistry,
  resolveProfile: (skillId: string, reg: KnowledgeGovernanceRegistry) => { profile: { profile_id: string } | null }
): SkillCoverageInventoryItem[] {
  const records = kb.getRecords();
  const relCountBySkill = new Map<string, number>();
  for (const r of records) {
    if (r.domain === 'SKILL_RELATIONSHIP_GRAPH') {
      relCountBySkill.set(r.canonical_skill_id, (relCountBySkill.get(r.canonical_skill_id) || 0) + 1);
    }
  }

  return kb.getCanonicalSkills().map(s => {
    const prof = resolveProfile(s.id, kb);
    const hasDomainAdapter = s.id === 'dsa' || s.id === 'git' || s.id === 'github';
    const relCount = relCountBySkill.get(s.id) || 0;

    let classification: SkillCoverageClassification = 'COMPLETE_FOR_SUPPORTED_SCOPE';
    if (s.governanceStatus === 'DEPRECATED') {
      classification = 'DEPRECATED';
    } else if (s.governanceStatus === 'PROVISIONAL') {
      classification = 'PROVISIONAL';
    } else if (!prof.profile) {
      classification = 'NO_COMPETENCY_PROFILE';
    } else if (relCount === 0 && !hasDomainAdapter) {
      classification = 'PARTIALLY_COVERED';
    }

    return {
      canonical_skill_id: s.id,
      canonical_name: s.canonical,
      domain: s.domain,
      skill_family: s.skillFamily,
      alias_count: s.aliases.length,
      relationship_count: relCount,
      proficiency_profile_id: prof.profile?.profile_id ?? null,
      has_domain_adapter: hasDomainAdapter,
      classification,
      sources: [...s.sources],
    };
  });
}
