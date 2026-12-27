// ============================================================
// ATS Skill Taxonomy — Product, Analytics, Design & Business Ops
// Expands domain coverage beyond pure software engineering with
// canonical names, aliases, ambiguity guards, and weights.
// ============================================================

import { TaxonomySkill } from './types';

export const PRODUCT_BUSINESS_DESIGN: TaxonomySkill[] = [
  {
    id: 'product_roadmap',
    canonical: 'Product Roadmapping',
    category: 'product_analytics',
    aliases: ['Product Roadmap', 'Product Roadmapping', 'Roadmap Prioritization', 'Roadmap Prioritisation', 'Prioritising a Roadmap', 'Prioritizing a Roadmap', 'PRD', 'PRDs', 'Product Requirements Document', 'Product Requirements Documents', 'Wrote PRDs', 'Writing PRDs'],
    weight: 5,
  },
  {
    id: 'stakeholder_communication',
    canonical: 'Stakeholder Management & Communication',
    category: 'product_analytics',
    aliases: ['Stakeholder Management', 'Stakeholder Communication', 'Cross-functional Collaboration', 'Cross-functional Teams', 'With Engineering and Design', 'Weekly Business Reviews', 'Business Reviews', 'Stakeholder Updates'],
    weight: 3,
  },
  {
    // A soft skill: a resume line cannot show it fairly, so V6 shows the row but never scores it.
    id: 'communication_skills',
    canonical: 'Communication Skills',
    category: 'product_analytics',
    aliases: ['Communication Skills', 'Good Communication Skills', 'Good Communication', 'Excellent Communication', 'Excellent Communication Skills', 'Written and Verbal Communication', 'Verbal and Written Communication', 'Strong Communication Skills', 'Effective Communication'],
    weight: 2,
  },
  {
    id: 'payments_domain',
    canonical: 'Payments & Fintech Domain',
    category: 'product_analytics',
    aliases: ['Payments Domain', 'Fintech Domain', 'Payments Experience', 'UPI', 'Payment Gateway', 'Payment Gateways', 'Merchant Payments', 'Card Payments', 'Lending Domain', 'Fintech Domain Experience', 'KYC', 'Merchant KYC', 'KYC Onboarding', 'Settlement Failures', 'Settlement-failure', 'Payment Settlements', 'Chargebacks', 'PCI DSS'],
    weight: 3,
  },
  {
    id: 'a_b_testing',
    canonical: 'A/B Testing',
    category: 'product_analytics',
    aliases: ['A/B Testing', 'AB Testing', 'Experimentation Platform', 'Product Experimentation', 'Split Testing', 'Multivariate Testing', 'A/B Tests', 'A/B Test', 'A/B Experiments', 'AB Tests', 'Split Tests'],
    weight: 4,
  },
  {
    id: 'product_analytics',
    canonical: 'Product Analytics',
    category: 'product_analytics',
    aliases: ['Product Analytics', 'Mixpanel', 'Amplitude', 'Google Analytics', 'GA4', 'Funnel Analysis', 'Cohort Analysis'],
    weight: 4,
  },
  {
    id: 'tableau',
    canonical: 'Tableau',
    category: 'product_analytics',
    aliases: ['Tableau', 'Tableau Desktop', 'Tableau Server'],
    substitutes: [{ id: 'power_bi', similarity: 0.75 }],
    weight: 4,
  },
  {
    id: 'power_bi',
    canonical: 'Power BI',
    category: 'product_analytics',
    aliases: ['Power BI', 'PowerBI', 'DAX'],
    substitutes: [{ id: 'tableau', similarity: 0.75 }],
    weight: 4,
  },
  {
    id: 'dbt',
    canonical: 'dbt',
    category: 'data_ml',
    aliases: ['dbt', 'dbt Core', 'dbt Cloud', 'Data Build Tool'],
    implies: ['sql'],
    weight: 4,
  },
  {
    id: 'figma',
    canonical: 'Figma',
    category: 'design_ux',
    aliases: ['Figma', 'Figma Prototyping', 'Auto Layout'],
    weight: 5,
  },
  {
    id: 'ux_research',
    canonical: 'UX Research',
    category: 'design_ux',
    aliases: ['UX Research', 'User Research', 'Usability Testing', 'User Interviews', 'Information Architecture'],
    weight: 4,
  },
  {
    id: 'wireframing_prototyping',
    canonical: 'Wireframing & Prototyping',
    category: 'design_ux',
    aliases: ['Wireframing', 'Wireframes', 'Wireframe', 'Prototyping', 'Interactive Prototypes', 'Clickable Prototypes', 'Balsamiq', 'InVision'],
    weight: 4,
  },
  {
    id: 'design_systems',
    canonical: 'Design Systems',
    category: 'design_ux',
    aliases: ['Design Systems', 'Design System', 'UI Kit', 'Component Library', 'Component Libraries', 'Shared Components', 'Reusable Components', 'Reusable UI Components', 'Design Tokens'],
    weight: 4,
  },
  {
    id: 'siem_soc',
    canonical: 'SIEM & Incident Response',
    category: 'security',
    aliases: ['SIEM', 'Splunk Enterprise Security', 'Splunk ES', 'Microsoft Sentinel', 'Azure Sentinel', 'Sentinel analytic rules', 'IBM QRadar', 'QRadar', 'ArcSight', 'LogRhythm', 'Elastic SIEM', 'Google Chronicle', 'Chronicle SIEM', 'Sumo Logic', 'Incident Response', 'Incident Handling', 'Incident Triage', 'Alert Triage', 'Security Monitoring', 'Security Event Monitoring', 'SOC Monitoring', 'SOC', 'Security Operations Center', 'Threat Hunting', 'Threat Detection'],
    weight: 5,
  },
  {
    id: 'owasp_appsec',
    canonical: 'Application Security (OWASP)',
    category: 'security',
    aliases: ['OWASP', 'OWASP Top 10', 'AppSec', 'Application Security', 'SAST', 'DAST'],
    weight: 5,
  },
  {
    id: 'seo_growth',
    canonical: 'SEO & Lifecycle Marketing',
    category: 'business_ops',
    aliases: ['SEO', 'Search Engine Optimization', 'Lifecycle Email', 'HubSpot Marketing', 'Growth Marketing'],
    weight: 4,
  },
  {
    id: 'crm_platforms',
    canonical: 'CRM Platforms',
    category: 'business_ops',
    aliases: ['CRM', 'Customer Relationship Management', 'CRM Systems', 'CRM Software'],
    weight: 4,
  },
  {
    id: 'financial_modeling',
    canonical: 'Financial Modeling',
    category: 'business_ops',
    aliases: ['Financial Modeling', 'DCF', 'Unit Economics', 'FP&A', 'P&L Management'],
    weight: 4,
  },
];
