// ============================================================
// HireFlow V5.1 P0 — Authoritative Ledger Schemas & Contracts
// Zod-validated, version-pinned data contracts across all ledgers.
// ============================================================

import { z } from 'zod';

// ------------------------------------------------------------
// 1. Source Document Ledger (Phase 1)
// ------------------------------------------------------------

export const SourceLocationSpanSchema = z.object({
  documentId: z.string().min(1),
  page: z.number().int().min(1).default(1),
  sectionId: z.string().optional(),
  sectionPath: z.array(z.string()).default([]),
  paragraphIndex: z.number().int().min(0).optional(),
  tableLocation: z
    .object({
      tableId: z.string(),
      row: z.number().int().min(0),
      col: z.number().int().min(0),
    })
    .optional(),
  lineStart: z.number().int().min(1),
  lineEnd: z.number().int().min(1),
  charStart: z.number().int().min(0),
  charEnd: z.number().int().min(0),
  matchKind: z.enum(['EXACT', 'NORMALIZED_LINE_WRAP', 'UNRESOLVED']).optional(),
  matchedText: z.string().optional(),
});

export type SourceLocationSpan = z.infer<typeof SourceLocationSpanSchema>;

export const SourceSectionNodeSchema = z.object({
  sectionId: z.string().min(1),
  heading: z.string(),
  normalizedType: z.string(),
  level: z.number().int().min(1).default(1),
  parentSectionId: z.string().nullable().default(null),
  lineStart: z.number().int().min(1),
  lineEnd: z.number().int().min(1),
  charStart: z.number().int().min(0),
  charEnd: z.number().int().min(0),
  matchKind: z.enum(['EXACT', 'NORMALIZED_LINE_WRAP', 'UNRESOLVED']).optional(),
  matchedText: z.string().optional(),
});

export type SourceSectionNode = z.infer<typeof SourceSectionNodeSchema>;

export const ExtractionDimensionStatusSchema = z.enum([
  'EXTRACTED',
  'PARTIAL',
  'AMBIGUOUS',
  'MISSING_SOURCE',
  'FAILED',
  'UNSUPPORTED_STRUCTURE',
  'NOT_APPLICABLE',
]);
export type ExtractionDimensionStatus = z.infer<typeof ExtractionDimensionStatusSchema>;

export const ExtractionDiagnosticsSchema = z.object({
  text_extraction: ExtractionDimensionStatusSchema,
  reading_order: ExtractionDimensionStatusSchema,
  section_segmentation: ExtractionDimensionStatusSchema,
  block_segmentation: ExtractionDimensionStatusSchema,
  table_extraction: ExtractionDimensionStatusSchema,
  ocr_status: ExtractionDimensionStatusSchema,
  source_linkage: ExtractionDimensionStatusSchema,
  reason_codes: z.array(z.string()).default([]),
});
export type ExtractionDiagnostics = z.infer<typeof ExtractionDiagnosticsSchema>;

export const SecurityDiagnosticsSchema = z.object({
  suspicious_content_detected: z.boolean(),
  prompt_injection_signals: z.array(z.string()).default([]),
  malformed_hyperlink_signals: z.array(z.string()).default([]),
  hidden_or_stuffing_signals: z.array(z.string()).default([]),
});
export type SecurityDiagnostics = z.infer<typeof SecurityDiagnosticsSchema>;

export const SourceDocumentRecordSchema = z.object({
  documentId: z.string().min(1),
  documentKind: z.enum(['jd', 'resume']),
  documentHash: z.string().min(8),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
  extractionMethod: z.enum(['pdf', 'docx', 'text', 'ocr', 'mixed']).optional(),
  parserVersion: z.string().min(1),
  rawExtractedText: z.string().optional(),
  extractedText: z.string(),
  extractionConfidence: z.number().min(0).max(1),
  ocrConfidence: z.number().min(0).max(1).optional(),
  pageCount: z.number().int().min(1),
  sectionHierarchy: z.array(SourceSectionNodeSchema),
  paragraphLocations: z.array(SourceLocationSpanSchema),
  tableLocations: z.array(SourceLocationSpanSchema),
  extractionDiagnostics: ExtractionDiagnosticsSchema.optional(),
  securityDiagnostics: SecurityDiagnosticsSchema.optional(),
  createdAt: z.string(),
});

export type SourceDocumentRecord = z.infer<typeof SourceDocumentRecordSchema>;

// ------------------------------------------------------------
// 2. Canonical JD Requirement Ledger & AST (Phase 2 & 3)
// ------------------------------------------------------------

export const RequirementCategorySchema = z.enum([
  'SKILL',
  'SKILL_GROUP',
  'COMPOUND_SKILL',
  'ELIGIBILITY',
  'EDUCATION',
  'EXPERIENCE',
  'RESPONSIBILITY',
  'DELIVERABLE',
  'SOFT_SKILL',
  'WORK_CONDITION',
  'CONTEXTUAL_INFORMATION',
  'UNCLASSIFIED',
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const RequirementPrioritySchema = z.enum([
  'MANDATORY',
  'PREFERRED',
  'INFORMATIONAL',
  'UNSPECIFIED',
]);
export type RequirementPriority = z.infer<typeof RequirementPrioritySchema>;

export const LogicalOperatorSchema = z.enum([
  'LEAF',
  'ALL_OF',
  'ANY_OF',
  'AT_LEAST_N',
  'PARENT_CHILD',
  'EXPLICIT_NOT',
  'UNRESOLVED',
]);
export type LogicalOperatorType = z.infer<typeof LogicalOperatorSchema>;

export const SourceOriginSchema = z.enum([
  'EXPLICIT_JD',
  'EXPLICIT_RESPONSIBILITY',
  'EXPLICIT_ELIGIBILITY',
  'EXPLICIT_PREFERENCE',
]);
export type SourceOrigin = z.infer<typeof SourceOriginSchema>;

export const DerivationTypeSchema = z.enum([
  'DIRECT_EXTRACTION',
  'SEMANTIC_NORMALIZATION',
  'RESPONSIBILITY_DERIVATION',
  'KB_SUGGESTION',
  'HUMAN_APPROVED_MAPPING',
]);
export type DerivationType = z.infer<typeof DerivationTypeSchema>;

export const ValidationStatusSchema = z.enum([
  'VALIDATED',
  'AMBIGUOUS',
  'REJECTED',
  'INCOMPLETE',
  'NEEDS_REVIEW',
  'SUPERSEDED',
]);
export type ValidationStatus = z.infer<typeof ValidationStatusSchema>;

export interface RequirementLogicNode {
  nodeId: string;
  operator: LogicalOperatorType;
  minimumCount?: number; // For AT_LEAST_N
  requirementId?: string;
  canonicalSkillId?: string;
  rawPhrase?: string;
  normalizedName?: string;
  children?: RequirementLogicNode[];
  unresolvedReason?: string;
}

export const RequirementLogicNodeSchema: z.ZodType<RequirementLogicNode> = z.lazy(() =>
  z.object({
    nodeId: z.string().min(1),
    operator: LogicalOperatorSchema,
    minimumCount: z.number().int().min(1).optional(),
    requirementId: z.string().optional(),
    canonicalSkillId: z.string().optional(),
    rawPhrase: z.string().optional(),
    normalizedName: z.string().optional(),
    children: z.array(RequirementLogicNodeSchema).optional(),
    unresolvedReason: z.string().optional(),
  })
);

export const CanonicalJdRequirementSchema = z.object({
  requirement_id: z.string().min(1),
  jd_document_id: z.string().min(1),
  jd_hash: z.string().min(8),
  clause_id: z.string().min(1),
  source_quote: z.string().min(1),
  source_location: SourceLocationSpanSchema,
  canonical_skill_id: z.string().min(1),
  raw_skill_phrase: z.string().min(1),
  normalized_name: z.string().min(1),
  requirement_category: RequirementCategorySchema,
  requirement_priority: RequirementPrioritySchema,
  parent_requirement_id: z.string().nullable().default(null),
  group_id: z.string().nullable().default(null),
  logical_operator: LogicalOperatorSchema,
  minimum_satisfied_count: z.number().int().min(1).default(1),
  logic_ast: RequirementLogicNodeSchema.optional(),
  source_origin: SourceOriginSchema,
  derivation_type: DerivationTypeSchema,
  validation_status: ValidationStatusSchema,
  confidence: z.number().min(0).max(1),
  scoreable: z.boolean(),
  is_provisional_concept: z.boolean().default(false),
  requires_production_context: z.boolean().optional(),
  version: z.string().min(1),
  evaluation_id: z.string().optional(),
  atomic_requirement_id: z.string().optional(),
  requirement_classification: z
    .enum([
      'EXPLICIT_MANDATORY',
      'EXPLICIT_PREFERRED',
      'EXPLICIT_CONDITIONAL',
      'INFERRED_REQUIREMENT',
      'INFORMATIONAL',
      'UNRESOLVED',
    ])
    .optional(),
  is_explicit: z.boolean().optional(),
  required_competency_facet: z.string().nullable().optional(),
  requirement_subject: z.string().nullable().optional(),
  requirement_action: z.string().nullable().optional(),
  required_proficiency_expectation: z
    .enum([
      'FAMILIARITY',
      'PRACTICAL_IMPLEMENTATION',
      'INDEPENDENT_DEVELOPMENT',
      'ADVANCED_ARCHITECTURAL',
    ])
    .nullable()
    .optional(),
  inferred_proficiency_expectation: z
    .object({
      level: z.enum([
        'FAMILIARITY',
        'PRACTICAL_IMPLEMENTATION',
        'INDEPENDENT_DEVELOPMENT',
        'ADVANCED_ARCHITECTURAL',
      ]),
      explanation: z.string(),
    })
    .nullable()
    .optional(),
  duration_requirement: z
    .object({
      skill_id: z.string().nullable(),
      duration_months: z.number().int().min(0),
      context: z.enum(['PROFESSIONAL', 'INTERNSHIP', 'PERSONAL_PROJECT', 'ACADEMIC', 'FREELANCE', 'ANY']),
      comparator: z.enum(['MINIMUM', 'EXACT', 'RANGE']),
      source: z.literal('EXPLICIT_JD'),
    })
    .nullable()
    .optional(),
  certification_requirement: z.string().nullable().optional(),
  version_or_tech_constraints: z.array(z.string()).optional(),
  context_and_scope: z.string().nullable().optional(),
  ambiguity_diagnostics: z.array(z.string()).optional(),
  provenance_meta: z
    .object({
      extraction_source: z.string(),
      parser_version: z.string(),
      kb_version: z.string(),
      interpretation_version: z.string(),
    })
    .optional(),
});
export type CanonicalJdRequirement = z.infer<typeof CanonicalJdRequirementSchema>;

export const CanonicalJdLedgerSchema = z.object({
  ledger_id: z.string().min(1),
  jd_document_id: z.string().min(1),
  jd_hash: z.string().min(8),
  role_title: z.string(),
  detected_level: z.enum(['entry', 'mid', 'senior', 'lead']).optional(),
  detected_years: z.number().optional(),
  requirements: z.array(CanonicalJdRequirementSchema),
  ast_roots: z.array(RequirementLogicNodeSchema),
  provisional_concepts: z.array(
    z.object({
      concept_id: z.string(),
      raw_phrase: z.string(),
      source_quote: z.string(),
      clause_id: z.string(),
      review_status: z.enum(['UNMAPPED_PROVISIONAL', 'MAPPED', 'IGNORED']),
    })
  ),
  version: z.string().min(1),
  created_at: z.string(),
});
export type CanonicalJdLedger = z.infer<typeof CanonicalJdLedgerSchema>;

// ------------------------------------------------------------
// 3. Knowledge Base Governance (Phase 4)
// ------------------------------------------------------------

export const KnowledgeRelationshipTypeSchema = z.enum([
  'EXACT_ALIAS',
  'TRUE_EQUIVALENT',
  'EXPLICIT_ALTERNATIVE',
  'SUBSKILL_OF',
  'RELATED_TO',
  'PREREQUISITE_OF',
  'COMPLEMENTARY_TO',
  'ROLE_TYPICAL',
  'CONFLICTS_WITH',
]);
export type KnowledgeRelationshipType = z.infer<typeof KnowledgeRelationshipTypeSchema>;

export const KnowledgeDomainSchema = z.enum([
  'TECHNICAL_SKILL_ONTOLOGY',
  'CANONICAL_SKILL_REGISTRY',
  'ALIAS_REGISTRY',
  'SKILL_RELATIONSHIP_GRAPH',
  'ROLE_CONTEXT_KNOWLEDGE',
  'EVIDENCE_INTERPRETATION_KNOWLEDGE',
  'TECHNOLOGY_MATURITY_KNOWLEDGE',
  'RESUME_LANGUAGE_KNOWLEDGE',
  'EDUCATION_QUALIFICATION_KNOWLEDGE',
  'REQUIREMENT_SEMANTICS_KNOWLEDGE',
]);
export type KnowledgeDomain = z.infer<typeof KnowledgeDomainSchema>;

export const KnowledgeRecordSchema = z.object({
  knowledge_id: z.string().min(1),
  domain: KnowledgeDomainSchema,
  canonical_skill_id: z.string().min(1),
  canonical_name: z.string().min(1),
  aliases: z.array(z.string()),
  relationship_type: KnowledgeRelationshipTypeSchema,
  target_skill_id: z.string().optional(),
  source_reference: z.string().min(1),
  relationship_confidence: z.number().min(0).max(1),
  applicable_scope: z.string().min(1),
  role_family: z.string().default('general'),
  review_status: z.enum(['APPROVED', 'PENDING_REVIEW', 'DEPRECATED', 'REJECTED']),
  knowledge_version: z.string().min(1),
  valid_from: z.string(),
  valid_until: z.string().nullable().default(null),
  change_reason: z.string().min(1),
  requires_case_sensitive_alias: z.boolean().default(false),
  context_hints: z.array(z.string()).default([]),
});
export type KnowledgeRecord = z.infer<typeof KnowledgeRecordSchema>;

export const KnowledgeImpactReportSchema = z.object({
  from_version: z.string(),
  to_version: z.string(),
  added_canonical_skills: z.array(z.string()),
  removed_canonical_skills: z.array(z.string()),
  changed_aliases: z.array(z.string()),
  changed_equivalence_relations: z.array(z.string()),
  changed_prerequisites: z.array(z.string()),
  changed_role_associations: z.array(z.string()),
  potentially_affected_jd_requirements: z.array(z.string()),
  potentially_affected_resume_matches: z.array(z.string()),
  affected_regression_tests: z.array(z.string()),
  generated_at: z.string(),
});
export type KnowledgeImpactReport = z.infer<typeof KnowledgeImpactReportSchema>;

// ------------------------------------------------------------
// 4. Independent JD Validation Ledger (Phase 5)
// ------------------------------------------------------------

export const JdValidationReportSchema = z.object({
  jd_document_id: z.string(),
  jd_hash: z.string(),
  explicit_source_clauses: z.number().int().min(0),
  extracted_clauses: z.number().int().min(0),
  validated_requirements: z.number().int().min(0),
  missing_requirements: z.array(z.string()),
  unsupported_additions: z.array(z.string()),
  priority_conflicts: z.array(z.string()),
  boolean_conflicts: z.array(z.string()),
  unmapped_terminology: z.array(z.string()),
  duplicate_requirements: z.array(z.string()),
  stage_a_complete: z.boolean(),
  stage_b_review_invoked: z.boolean(),
  stage_c_passed: z.boolean(),
  overall_status: ValidationStatusSchema,
});
export type JdValidationReport = z.infer<typeof JdValidationReportSchema>;

// ------------------------------------------------------------
// 5. Resume Fact & Evidence Ledgers (Phase 6)
// ------------------------------------------------------------

export const ResumeFactTypeSchema = z.enum([
  'IDENTITY',
  'EDUCATION',
  'PROFESSIONAL_EMPLOYMENT',
  'INTERNSHIP',
  'CONTRACT',
  'APPRENTICESHIP',
  'TRAINING',
  'PERSONAL_PROJECT',
  'ACADEMIC_PROJECT',
  'RESEARCH',
  'PUBLICATION',
  'SKILLS_LIST',
  'ACHIEVEMENT',
  'CERTIFICATION',
  'QUANTIFIED_METRIC',
  'SUMMARY_DURATION_CLAIM',
]);
export type ResumeFactType = z.infer<typeof ResumeFactTypeSchema>;

export const DuplicateStatusSchema = z.enum([
  'UNIQUE',
  'EXACT_DUPLICATE',
  'CONFIRMED_DUPLICATE',
  'POSSIBLE_DUPLICATE',
  'CONFLICTED',
]);
export type DuplicateStatus = z.infer<typeof DuplicateStatusSchema>;

export const IdentityResolutionStatusSchema = z.enum([
  'RESOLVED',
  'AMBIGUOUS',
  'REDACTED_OR_MISSING',
  'UNRESOLVED',
]);
export type IdentityResolutionStatus = z.infer<typeof IdentityResolutionStatusSchema>;

export const ResumeFactRecordSchema = z.object({
  fact_id: z.string().min(1),
  block_id: z.string().min(1),
  parent_fact_id: z.string().optional(),
  candidate_id: z.string().min(1),
  fact_type: ResumeFactTypeSchema,
  organization: z.string().optional(),
  role_title: z.string().optional(),
  employment_type: z.string().optional(),
  date_range: z.string().optional(),
  duration_months: z.number().min(0).optional(),
  is_duplicate_block: z.boolean().default(false),
  duplicate_status: DuplicateStatusSchema.optional(),
  duplicate_of_block_id: z.string().optional(),
  total_bullets: z.number().int().min(0).optional(),
  bullet_texts: z.array(z.string()).optional(),
  validation_status: z.enum(['VALIDATED', 'UNRESOLVED', 'NEEDS_REVIEW']).optional(),
  source_quote: z.string().min(1),
  source_location: SourceLocationSpanSchema,
});
export type ResumeFactRecord = z.infer<typeof ResumeFactRecordSchema>;

export const WorkUnitContextTypeSchema = z.enum([
  'EMPLOYMENT',
  'INTERNSHIP',
  'PERSONAL_PROJECT',
  'ACADEMIC_PROJECT',
  'RESEARCH',
  'FREELANCING',
  'OPEN_SOURCE',
  'COURSEWORK',
  'EDUCATION',
  'CERTIFICATION',
  'UNRESOLVED',
]);
export type WorkUnitContextType = z.infer<typeof WorkUnitContextTypeSchema>;

export const CanonicalWorkUnitSchema = z.object({
  work_unit_id: z.string().min(1),
  document_id: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().optional(),
  fact_id: z.string().min(1),
  label: z.string().min(1),
  context_type: WorkUnitContextTypeSchema,
  organization: z.string().nullable(),
  role: z.string().nullable(),
  start_year: z.number().int().nullable(),
  end_year: z.number().int().nullable(),
  is_current: z.boolean(),
  date_range: z.string().nullable(),
  source_location: SourceLocationSpanSchema,
  fact_ids: z.array(z.string()),
  classification_status: z.enum(['CLASSIFIED', 'AMBIGUOUS', 'UNRESOLVED']),
  ambiguity_diagnostics: z.array(z.string()).default([]),
});
export type CanonicalWorkUnit = z.infer<typeof CanonicalWorkUnitSchema>;

export const EvidenceAssessmentSchema = z.object({
  assessment_id: z.string().min(1),
  evidence_id: z.string().min(1),
  work_unit_id: z.string().nullable(),
  extraction_confidence: z.number().min(0).max(1),
  ownership_attribution: z.enum(['DIRECT_OWNER', 'TEAM_CONTRIBUTOR', 'OBSERVER', 'UNKNOWN']),
  evidence_strength: z.enum(['DEMONSTRATED', 'ASSISTED', 'LISTED_ONLY', 'NEGATED', 'CONTRADICTED']),
  verification_status: z.enum(['OUTCOME_CLAIMED', 'SELF_REPORTED', 'UNVERIFIED']),
  evidence_limitations: z.array(z.string()),
  source_integrity: z.enum(['EXACT_QUOTE', 'NORMALIZED_QUOTE', 'UNVERIFIED']),
});
export type EvidenceAssessment = z.infer<typeof EvidenceAssessmentSchema>;

export const ResumeEvidenceEntrySchema = z.object({
  evidence_id: z.string().min(1),
  document_id: z.string().optional(),
  fact_id: z.string().min(1),
  work_unit_id: z.string().nullable().optional(),
  candidate_id: z.string().optional(),
  block_id: z.string().min(1),
  canonical_skill_ids: z.array(z.string()),
  matched_phrases: z.array(z.string()),
  quote_validity: z.enum(['EXACT_QUOTE', 'NORMALIZED_QUOTE', 'UNVERIFIED']),
  claim_support: z.enum(['DEMONSTRATED', 'ASSISTED', 'LISTED_ONLY', 'CONTRADICTED', 'NEGATED']),
  provenance: z.enum(['EXPERIENCE', 'INTERNSHIP', 'PROJECT', 'ACHIEVEMENT', 'SKILLS_LIST', 'EDUCATION', 'CERTIFICATION', 'SUMMARY']),
  context_type: WorkUnitContextTypeSchema.optional(),
  maturity: z.enum(['PRODUCTION', 'STAGING', 'PROJECT', 'COURSEWORK', 'UNKNOWN']),
  attribution: z.enum(['DIRECT_OWNER', 'TEAM_CONTRIBUTOR', 'OBSERVER', 'UNKNOWN']),
  independent_verification: z.enum(['VERIFIED_BY_OUTCOME', 'SELF_REPORTED', 'UNVERIFIED']),
  raw_claim: z.string().optional(),
  demonstrated_action: z.string().nullable().optional(),
  extraction_method: z.enum(['STRUCTURED_PROFILE', 'UNMAPPED_STATEMENT', 'SKILLS_SECTION']).optional(),
  evidence_limitations: z.array(z.string()).optional(),
  resolution_status: z.enum(['RESOLVED', 'PROVISIONAL', 'AMBIGUOUS', 'UNRESOLVED']).optional(),
  source_quote: z.string().min(1),
  source_location: SourceLocationSpanSchema,
  unmapped_terms: z.array(z.string()).optional(),
  duplicate_status: DuplicateStatusSchema.optional(),
  duplicate_of_evidence_id: z.string().nullable().optional(),
  duplicate_reason: z.string().nullable().optional(),
  is_duplicate: z.boolean().default(false),
});
export type ResumeEvidenceEntry = z.infer<typeof ResumeEvidenceEntrySchema>;

export const ExperienceCategorySummarySchema = z.object({
  total_professional_experience_months: z.number().min(0),
  relevant_professional_experience_months: z.number().min(0),
  adjacent_technical_experience_months: z.number().min(0),
  internship_experience_months: z.number().min(0),
  contract_experience_months: z.number().min(0),
  apprenticeship_experience_months: z.number().min(0),
  training_experience_months: z.number().min(0),
  personal_project_experience_count: z.number().int().min(0),
  academic_project_experience_count: z.number().int().min(0),
  overlapping_date_flags: z.array(z.string()),
  inconsistent_duration_flags: z.array(z.string()),
});
export type ExperienceCategorySummary = z.infer<typeof ExperienceCategorySummarySchema>;

export const ResumeFactLedgerSchema = z.object({
  ledger_id: z.string().min(1),
  resume_document_id: z.string().min(1),
  resume_hash: z.string().min(8),
  evaluation_id: z.string().optional(),
  candidate_id: z.string().min(1),
  candidate_profile_id: z.string().nullable().optional(),
  candidate_name: z.string(),
  identity_resolution_status: IdentityResolutionStatusSchema.optional(),
  contact_location: z.string().optional(),
  identity_conflicts: z.array(z.string()),
  facts: z.array(ResumeFactRecordSchema),
  work_units: z.array(CanonicalWorkUnitSchema).optional(),
  evidence: z.array(ResumeEvidenceEntrySchema),
  evidence_assessments: z.array(EvidenceAssessmentSchema).optional(),
  experience_summary: ExperienceCategorySummarySchema,
  duplicate_block_ids: z.array(z.string()),
  version: z.string().min(1),
});
export type ResumeFactLedger = z.infer<typeof ResumeFactLedgerSchema>;

// ------------------------------------------------------------
// 6. Central JD-to-Resume Matching Ledger (Phase 7)
// ------------------------------------------------------------

export const MatchOutcomeSchema = z.enum([
  'SATISFIED',
  'PARTIALLY_SATISFIED',
  'WEAK_EVIDENCE',
  'NOT_DEMONSTRATED',
  'NOT_APPLICABLE',
  'AMBIGUOUS',
  'REJECTED_REQUIREMENT',
]);
export type MatchOutcome = z.infer<typeof MatchOutcomeSchema>;

export const MatchingLedgerRecordSchema = z.object({
  match_id: z.string().min(1),
  candidate_id: z.string().min(1),
  requirement_id: z.string().min(1),
  evidence_id: z.string().nullable(),
  canonical_skill_id: z.string().min(1),
  relationship_type: z.union([KnowledgeRelationshipTypeSchema, z.literal('DIRECT_MATCH'), z.literal('NONE')]),
  match_status: MatchOutcomeSchema,
  evidence_quality: z.number().min(0).max(1),
  provenance: z.string(),
  maturity: z.string(),
  attribution: z.string(),
  confidence: z.number().min(0).max(1),
  group_id: z.string().nullable(),
  scoring_eligibility: z.enum(['ELIGIBLE', 'EXCLUDED_INVALID_REQ', 'EXCLUDED_AMBIGUOUS', 'EXCLUDED_NON_SCOREABLE']),
  decision_reason: z.string().min(1),
});
export type MatchingLedgerRecord = z.infer<typeof MatchingLedgerRecordSchema>;

export const CentralMatchingLedgerSchema = z.object({
  ledger_id: z.string().min(1),
  jd_ledger_id: z.string().min(1),
  resume_ledger_id: z.string().min(1),
  records: z.array(MatchingLedgerRecordSchema),
  version: z.string().min(1),
});
export type CentralMatchingLedger = z.infer<typeof CentralMatchingLedgerSchema>;

// ------------------------------------------------------------
// 7. Metric & Outcome Ledger (Phase 8)
// ------------------------------------------------------------

export const MetricTypeSchema = z.enum([
  'SCALE',
  'QUALITY',
  'OUTCOME',
  'SCOPE',
  'PERFORMANCE',
  'EFFICIENCY',
  'RELIABILITY',
]);
export type MetricType = z.infer<typeof MetricTypeSchema>;

export const MetricMeasurementKindSchema = z.enum([
  'DIRECT_MEASUREMENT',
  'REPORTED_PERCENTAGE',
  'BASELINE_RESULT',
  'INCONSISTENT_DERIVATION',
]);
export type MetricMeasurementKind = z.infer<typeof MetricMeasurementKindSchema>;

export const MetricDimensionSchema = z.enum([
  'TIME',
  'DATA_SIZE_DECIMAL',
  'DATA_SIZE_BINARY',
  'COUNT',
  'THROUGHPUT_TIME',
  'PERCENTAGE',
  'PERCENTAGE_POINT',
  'RATIO',
  'FREQUENCY',
  'CURRENCY',
  'UNKNOWN',
]);
export type MetricDimension = z.infer<typeof MetricDimensionSchema>;

export const MetricCalculationStatusSchema = z.enum([
  'NOT_APPLICABLE',
  'NOT_COMPUTABLE',
  'VERIFIED_ARITHMETICALLY',
  'INCONSISTENT_ARITHMETIC',
  'INSUFFICIENT_SOURCE_DATA',
  'UNIT_INCOMPATIBLE',
]);
export type MetricCalculationStatus = z.infer<typeof MetricCalculationStatusSchema>;

export const MetricUnitCompatibilityStatusSchema = z.enum([
  'COMPATIBLE',
  'INCOMPATIBLE',
  'NOT_APPLICABLE',
  'UNKNOWN',
]);
export type MetricUnitCompatibilityStatus = z.infer<typeof MetricUnitCompatibilityStatusSchema>;

export const MetricSemanticIdentityStatusSchema = z.enum([
  'EXACT_DUPLICATE',
  'SEMANTIC_DUPLICATE',
  'RELATED_NOT_DUPLICATE',
  'INDEPENDENT',
  'INSUFFICIENT_CONTEXT',
]);
export type MetricSemanticIdentityStatus = z.infer<typeof MetricSemanticIdentityStatusSchema>;

export const MetricContributionClaimSchema = z.enum([
  'INDIVIDUAL_IMPLEMENTATION',
  'INDIVIDUAL_CONTRIBUTION_TO_TEAM',
  'TEAM_LEVEL_OUTCOME',
  'PROJECT_MANAGEMENT',
  'OBSERVATION',
  'UNKNOWN',
]);
export type MetricContributionClaim = z.infer<typeof MetricContributionClaimSchema>;

export const MetricLedgerRecordSchema = z.object({
  metric_id: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().optional(),
  document_id: z.string().nullable().optional(),
  source_fact_id: z.string().optional(),
  source_evidence_id: z.string().min(1),
  work_unit_id: z.string().nullable().optional(),
  source_location: SourceLocationSpanSchema.nullable().optional(),
  schema_version: z.string().optional(),
  metric_type: MetricTypeSchema,
  metric_concept: z.string().nullable().optional(),
  outcome_kind: z.string().nullable().optional(),
  measured_subject: z.string().nullable().optional(),
  measured_property: z.string().nullable().optional(),
  system_scope: z.string().nullable().optional(),
  population_scope: z.string().nullable().optional(),
  denominator: z.string().nullable().optional(),
  geo_or_org_scope: z.string().nullable().optional(),
  measurement_kind: MetricMeasurementKindSchema.optional(),
  original_quote: z.string().min(1),
  original_value: z.string().min(1),
  original_numeric_repr: z.string().nullable().optional(),
  parsed_numeric_value: z.number().nullable().optional(),
  unit: z.string(),
  unit_dimension: MetricDimensionSchema.optional(),
  canonical_value: z.number().nullable().optional(),
  canonical_unit: z.string().optional(),
  timeframe: z.string().optional(),
  measurement_window: z.string().nullable().optional(),
  directionality: z.enum(['INCREASE', 'DECREASE', 'NEUTRAL', 'UNKNOWN']).optional(),
  context_signature: z.string().optional(),
  baseline: z.string().nullable(),
  result: z.string().nullable(),
  target: z.string().nullable().optional(),
  baseline_numeric: z.number().nullable().optional(),
  result_numeric: z.number().nullable().optional(),
  computed_absolute_delta: z.number().nullable().optional(),
  computed_relative_pct: z.number().nullable().optional(),
  derived_calculation: z.string().nullable(),
  attribution: z.string(),
  candidate_contribution_claim: MetricContributionClaimSchema.optional(),
  individual_or_team_context: z.enum(['INDIVIDUAL', 'TEAM', 'MIXED', 'UNKNOWN']).optional(),
  ownership_status: z.enum(['SOLE_OR_DIRECT', 'SHARED_OR_ASSISTED', 'TEAM_OUTCOME', 'UNKNOWN']).optional(),
  source_verification_status: z.enum(['CANDIDATE_SELF_REPORTED']).optional(),
  polarity: z.enum(['POSITIVE', 'NEUTRAL', 'NEGATIVE']),
  maturity: z.string(),
  environment: z.string(),
  calculation_status: MetricCalculationStatusSchema.optional(),
  unit_compatibility_status: MetricUnitCompatibilityStatusSchema.optional(),
  semantic_identity_status: MetricSemanticIdentityStatusSchema.optional(),
  duplicate_reference: z.string().nullable(),
  discrepancy_references: z.array(z.string()).optional(),
  evidence_limitations: z.array(z.string()).optional(),
  canonical_skill_ids: z.array(z.string()).optional(),
  validation_status: ValidationStatusSchema,
  related_requirement_ids: z.array(z.string()),
  scoring_contribution: z.number(),
});
export type MetricLedgerRecord = z.infer<typeof MetricLedgerRecordSchema>;

// ------------------------------------------------------------
// 8. Discrepancy Ledger & Integrity Controller (Phase 9)
// ------------------------------------------------------------

export const DiscrepancySeveritySchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
export type DiscrepancySeverity = z.infer<typeof DiscrepancySeveritySchema>;

export const DiscrepancyDetectorFamilySchema = z.enum([
  'JD_SOURCE',
  'KNOWLEDGE_BASE',
  'RESUME',
  'CROSS_LEDGER',
]);
export type DiscrepancyDetectorFamily = z.infer<typeof DiscrepancyDetectorFamilySchema>;

export const DiscrepancyRecordSchema = z.object({
  discrepancy_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  detector_id: z.string().min(1),
  detector_family: DiscrepancyDetectorFamilySchema,
  severity: DiscrepancySeveritySchema,
  discrepancy_type: z.string().min(1),
  source_ledger_id: z.string().min(1),
  conflicting_ledger_ids: z.array(z.string()),
  affected_record_ids: z.array(z.string()),
  expected_invariant: z.string().min(1),
  actual_state: z.string().min(1),
  supporting_evidence: z.string(),
  resolution_status: z.enum(['OPEN', 'RESOLVED_DETERMINISTIC', 'ESCALATED_MANUAL', 'BLOCKED']),
  resolution_action: z.string(),
  scoring_impact: z.enum(['BLOCK_SCORING', 'EXCLUDE_RECORD', 'FLAG_ONLY', 'NONE']),
  created_at: z.string(),
  resolved_at: z.string().nullable(),
});
export type DiscrepancyRecord = z.infer<typeof DiscrepancyRecordSchema>;

// ------------------------------------------------------------
// 9. Scoring Authorization Gate & Integrity Ledger (Phase 10)
// ------------------------------------------------------------

export const ScoringIntegrityRecordSchema = z.object({
  requirement_id: z.string().min(1),
  parent_group: z.string().nullable(),
  candidate_evidence_ids: z.array(z.string()),
  requirement_weight: z.number(),
  raw_contribution: z.number(),
  adjustments: z.array(z.object({ label: z.string(), delta: z.number(), reason: z.string() })),
  deductions: z.array(z.object({ label: z.string(), delta: z.number(), reason: z.string() })),
  exclusion_reasons: z.array(z.string()),
  final_reconciliation: z.enum(['AUTHORIZED', 'EXCLUDED', 'BLOCKED']),
});
export type ScoringIntegrityRecord = z.infer<typeof ScoringIntegrityRecordSchema>;

export const ScoringGateDecisionSchema = z.object({
  evaluation_id: z.string().min(1),
  authorized: z.boolean(),
  blocked_reasons: z.array(z.string()),
  warnings: z.array(z.string()),
  authorized_requirement_ids: z.array(z.string()),
  excluded_requirement_ids: z.array(z.string()),
  records: z.array(ScoringIntegrityRecordSchema),
  preserved_pillar_weights: z.object({
    hardSkills: z.literal(0.4),
    evidenceQuality: z.literal(0.25),
    fresherReadiness: z.literal(0.2),
    formatSafety: z.literal(0.15),
  }),
});
export type ScoringGateDecision = z.infer<typeof ScoringGateDecisionSchema>;

// ------------------------------------------------------------
// 10. Evaluation Version Pin (Phase 12)
// ------------------------------------------------------------

export const EvaluationVersionPinSchema = z.object({
  evaluation_id: z.string().min(1),
  jd_document_hash: z.string().min(8),
  canonical_jd_ledger_version: z.string().min(1),
  jd_parser_version: z.string().min(1),
  resume_document_hash: z.string().min(8),
  resume_parser_version: z.string().min(1),
  knowledge_base_version: z.string().min(1),
  ontology_version: z.string().min(1),
  evidence_engine_version: z.string().min(1),
  scoring_config_version: z.string().min(1),
  model_prompt_config: z.string().min(1),
  code_revision: z.string().min(1),
});
export type EvaluationVersionPin = z.infer<typeof EvaluationVersionPinSchema>;

// ------------------------------------------------------------
// 11. P1.1.3 Schema Extensions for V5.1 Shadow Scorer
// ------------------------------------------------------------

export const JdSeniorityProfileSchema = z.enum([
  'graduate_entry',
  'junior',
  'mid_level',
  'senior',
  'lead_principal',
]);
export type JdSeniorityProfile = z.infer<typeof JdSeniorityProfileSchema>;

export const JdDomainProfileSchema = z.enum([
  'software_engineering',
  'cybersecurity',
  'data_analytics',
  'ai_research',
  'finance',
  'business',
  'operations',
  'other_validated',
]);
export type JdDomainProfile = z.infer<typeof JdDomainProfileSchema>;

export const JdScoringProfileSchema = z.object({
  profile_id: z.string().min(1),
  policy_version: z.string().min(1),
  jd_seniority_profile: JdSeniorityProfileSchema,
  jd_domain_profile: JdDomainProfileSchema,
  explicit_mandatory_months: z.number().min(0).nullable(),
  preferred_max_months: z.number().min(0).nullable(),
  jd_requires_scope: z.boolean(),
  experience_fit_applicable: z.boolean(),
  seniority_source: z.enum(['explicit_years', 'scope_signals', 'fallback_ambiguous']),
  seniority_conflict_advisory: z.string().nullable().default(null),
  source_provenance: z.array(z.string()),
});
export type JdScoringProfile = z.infer<typeof JdScoringProfileSchema>;

export const AtomicEvidenceFacetSchema = z.object({
  facet_id: z.string().min(1),
  evidence_id: z.string().min(1),
  source_span: SourceLocationSpanSchema,
  facet_type: z.enum([
    'SKILL_SATISFACTION',
    'OWNERSHIP',
    'TECHNICAL_MECHANISM',
    'METRIC_UPLIFT',
    'WORK_UNIT_SCOPE',
    'ARCHITECTURE_DECISION',
    'TESTING_VERIFICATION',
    'FUNCTIONAL_COMPLETENESS',
    'EXPERIENCE_TENURE',
    'EXPERIENCE_SCOPE',
    'DOCUMENT_INTEGRITY',
  ]),
  primary_pillar: z.enum([
    'requirement_coverage',
    'evidence_quality',
    'project_readiness',
    'experience_fit',
    'document_integrity',
  ]),
  linked_skill_ids: z.array(z.string()),
  linked_requirement_ids: z.array(z.string()),
  linked_metric_ids: z.array(z.string()),
  dedup_key: z.string().min(1),
  validation_status: ValidationStatusSchema,
});
export type AtomicEvidenceFacet = z.infer<typeof AtomicEvidenceFacetSchema>;

export const WorkUnitRecordSchema = z.object({
  unit_id: z.string().min(1),
  parent_role_id: z.string().nullable().default(null),
  title: z.string(),
  organization: z.string().optional(),
  provenance: z.enum(['PROFESSIONAL_EMPLOYMENT', 'INTERNSHIP', 'PERSONAL_PROJECT', 'ACADEMIC_PROJECT', 'RESEARCH', 'CONTRACT', 'APPRENTICESHIP']),
  maturity: z.enum(['PRODUCTION', 'STAGING', 'PROJECT', 'COURSEWORK', 'UNKNOWN']),
  date_range: z.string().optional(),
  relevance_class: z.enum(['RELEVANT', 'PARTIALLY_RELEVANT', 'UNRELATED', 'DUPLICATE']),
  evidence_ids: z.array(z.string()),
  is_duplicate_work_unit: z.boolean().default(false),
  dedup_confidence: z.number().min(0).max(1),
});
export type WorkUnitRecord = z.infer<typeof WorkUnitRecordSchema>;

export const DocumentIntegrityReportSchema = z.object({
  readability_state: z.enum(['READABLE', 'PARTIAL_EXTRACTION', 'UNREADABLE']),
  extraction_confidence: z.number().min(0).max(1),
  ocr_status: z.union([z.literal('NOT_APPLICABLE'), z.number().min(0).max(1)]),
  corruption_indicators: z.array(z.string()),
  missing_content_indicators: z.array(z.string()),
  source_document_hash: z.string().min(8),
  parser_friendliness_score: z.number().min(0).max(100),
  remediation_guidance: z.array(z.string()),
});
export type DocumentIntegrityReport = z.infer<typeof DocumentIntegrityReportSchema>;

export const EvaluationConfidenceStateSchema = z.enum([
  'COMPLETE',
  'PROVISIONAL',
  'INCOMPLETE',
  'BLOCKED',
]);
export type EvaluationConfidenceState = z.infer<typeof EvaluationConfidenceStateSchema>;

export const V51ScoreTraceItemSchema = z.object({
  contribution_id: z.string().min(1),
  pillar_id: z.string().min(1),
  requirement_id: z.string().nullable(),
  evidence_id: z.string().nullable(),
  atomic_facet_id: z.string().nullable(),
  metric_id: z.string().nullable(),
  work_unit_id: z.string().nullable(),
  rule_id: z.string().min(1),
  formula_inputs: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])),
  raw_contribution: z.number(),
  dedup_status: z.enum(['UNIQUE', 'DEDUPLICATED_SKIPPED']),
  validation_status: ValidationStatusSchema,
  provenance: z.string(),
});
export type V51ScoreTraceItem = z.infer<typeof V51ScoreTraceItemSchema>;

export const V51ShadowScoreResultSchema = z.object({
  policy_version: z.string().min(1),
  formula_version: z.string().min(1),
  jd_scoring_profile: JdScoringProfileSchema,
  evaluation_confidence: EvaluationConfidenceStateSchema,
  requirement_completeness: z.number().min(0).max(1),
  unresolved_score_relevant_count: z.number().int().min(0),
  document_integrity: DocumentIntegrityReportSchema,
  blocked: z.boolean(),
  blocked_reasons: z.array(z.string()),
  // Model A: JD-specific weights including Parser Friendliness
  model_a: z.object({
    weights: z.record(z.string(), z.number()),
    pillar_scores: z.record(z.string(), z.number().nullable()),
    pre_clamp_score: z.number().nullable(),
    final_score: z.number().nullable(),
  }),
  // Model B: Merit-only score (Parser Friendliness excluded from merit)
  model_b: z.object({
    exact_merit_ratios: z.record(z.string(), z.number()),
    display_weights_pct: z.record(z.string(), z.number()),
    pillar_scores: z.record(z.string(), z.number().nullable()),
    pre_clamp_score: z.number().nullable(),
    final_score: z.number().nullable(),
  }),
  work_units: z.array(WorkUnitRecordSchema),
  atomic_facets: z.array(AtomicEvidenceFacetSchema),
  score_trace: z.array(V51ScoreTraceItemSchema),
  reconciliation_passed: z.boolean(),
  reconciliation_delta: z.number(),
});
export type V51ShadowScoreResult = z.infer<typeof V51ShadowScoreResultSchema>;

// ------------------------------------------------------------
// 11. Module 3: Claim Intelligence, Discrepancy & Disposition
// ------------------------------------------------------------

export const ClaimPolaritySchema = z.enum(['POSITIVE', 'NEGATIVE', 'UNKNOWN']);
export type ClaimPolarity = z.infer<typeof ClaimPolaritySchema>;

export const ClaimModalitySchema = z.enum([
  'ASSERTED',
  'HISTORICAL',
  'LEARNING',
  'PLANNED',
  'ASPIRATIONAL',
  'UNKNOWN',
]);
export type ClaimModality = z.infer<typeof ClaimModalitySchema>;

export const ClaimInterpretationSchema = z.object({
  interpretation_id: z.string().min(1),
  evidence_id: z.string().min(1),
  fact_id: z.string().min(1),
  work_unit_id: z.string().nullable(),
  candidate_id: z.string().min(1),
  document_id: z.string().min(1),
  subject_skill_ids: z.array(z.string()),
  predicate: z.enum([
    'SKILL_USAGE',
    'DURATION_CLAIM',
    'OUTCOME_METRIC',
    'OWNERSHIP_CLAIM',
    'LEARNING_OR_PLANNED',
    'UNRESOLVED',
  ]),
  polarity: ClaimPolaritySchema,
  modality: ClaimModalitySchema,
  temporal_scope: z.object({
    start_year: z.number().int().nullable(),
    end_year: z.number().int().nullable(),
    is_current: z.boolean(),
    raw_date: z.string().nullable(),
    is_explicit: z.boolean(),
  }),
  duration_months_claimed: z.number().min(0).nullable(),
  ownership_scope: z.enum(['DIRECT_OWNER', 'TEAM_CONTRIBUTOR', 'OBSERVER', 'UNKNOWN']),
  metric_signature: z
    .object({
      value: z.number(),
      unit: z.string(),
      outcome_kind: z.string(),
      baseline: z.string().nullable(),
      result: z.string().nullable(),
      timeframe: z.string().nullable(),
    })
    .nullable(),
  normalization_status: z.enum(['NORMALIZED', 'AMBIGUOUS', 'UNRESOLVED']),
});
export type ClaimInterpretation = z.infer<typeof ClaimInterpretationSchema>;

export const FindingClassificationSchema = z.enum([
  'EXPLICIT_CLAIM_CONFLICT',
  'DURATION_CLAIM_UNCORROBORATED',
  'METRIC_INCONSISTENCY',
  'OWNERSHIP_OR_CONTRIBUTION_INCONSISTENCY',
  'CALCULATION_INCONSISTENCY',
  'SCOPE_AMBIGUITY',
]);
export type FindingClassification = z.infer<typeof FindingClassificationSchema>;

export const FindingCertaintySchema = z.enum([
  'DETERMINISTIC',
  'POTENTIAL',
  'INSUFFICIENT_CONTEXT',
]);
export type FindingCertainty = z.infer<typeof FindingCertaintySchema>;

export const FindingResolutionStateSchema = z.enum([
  'OPEN',
  'RESOLVED',
  'DISMISSED',
  'SUPERSEDED',
]);
export type FindingResolutionState = z.infer<typeof FindingResolutionStateSchema>;

export const EvidenceDispositionStatusSchema = z.enum([
  'ELIGIBLE',
  'ELIGIBLE_WITH_WARNING',
  'DISPUTED_WITHHOLD_CREDIT',
  'NON_DEMONSTRATED_MODALITY',
  'NEGATED',
  'UNRESOLVED_HOLD',
]);
export type EvidenceDispositionStatus = z.infer<typeof EvidenceDispositionStatusSchema>;

export const ResolutionHistoryEntrySchema = z.object({
  from_state: FindingResolutionStateSchema,
  to_state: FindingResolutionStateSchema,
  reason: z.string().min(1),
  actor: z.string().nullable(),
  supporting_evidence_ids: z.array(z.string()),
  superseded_by_id: z.string().nullable(),
  snapshot_ref: z.string().nullable(),
  event_order: z.number().int().min(0),
});
export type ResolutionHistoryEntry = z.infer<typeof ResolutionHistoryEntrySchema>;

export const ResolutionRejectionSchema = z.object({
  discrepancy_id: z.string(),
  attempted_state: z.string(),
  reason: z.string().min(1),
});
export type ResolutionRejection = z.infer<typeof ResolutionRejectionSchema>;

export const UnresolvedComparisonDiagnosticSchema = z.object({
  diagnostic_id: z.string().min(1),
  comparison_kind: z.enum(['METRIC_MISSING_SCOPE', 'OWNERSHIP_MISSING_DELIVERABLE']),
  work_unit_id: z.string().nullable(),
  subject_key: z.string(),
  evidence_ids: z.array(z.string()),
  missing_dimensions: z.array(z.string()),
  occurrence_count: z.number().int().min(1),
  explanation: z.string().min(1),
});
export type UnresolvedComparisonDiagnostic = z.infer<typeof UnresolvedComparisonDiagnosticSchema>;

export const ClaimDiscrepancyFindingSchema = z.object({
  discrepancy_id: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  affected_document_ids: z.array(z.string()),
  conflicting_fact_ids: z.array(z.string()),
  conflicting_evidence_ids: z.array(z.string()),
  affected_work_unit_ids: z.array(z.string()),
  affected_canonical_skill_ids: z.array(z.string()),
  affected_competency_facets: z.array(z.string()),
  classification: FindingClassificationSchema,
  certainty: FindingCertaintySchema,
  resolution_state: FindingResolutionStateSchema,
  conflicting_quotations: z.array(z.string()),
  source_locations: z.array(SourceLocationSpanSchema),
  normalized_comparison_values: z.record(z.string(), z.string()),
  comparison_dimensions: z.array(z.string()),
  detection_rule: z.string().min(1),
  rule_version: z.string().min(1),
  explanation: z.string().min(1),
  affected_disposition: EvidenceDispositionStatusSchema,
  resolution_reference: z.string().nullable(),
  resolution_history: z.array(ResolutionHistoryEntrySchema).optional(),
});
export type ClaimDiscrepancyFinding = z.infer<typeof ClaimDiscrepancyFindingSchema>;

export const EvidenceDispositionRecordSchema = z.object({
  evidence_id: z.string().min(1),
  work_unit_id: z.string().nullable(),
  disposition: EvidenceDispositionStatusSchema,
  eligible_for_positive_credit: z.boolean(),
  derived_claim_support_projection: z.enum([
    'DEMONSTRATED',
    'ASSISTED',
    'LISTED_ONLY',
    'CONTRADICTED',
    'NEGATED',
  ]),
  discrepancy_ids: z.array(z.string()),
  explanation: z.string().min(1),
});
export type EvidenceDispositionRecord = z.infer<typeof EvidenceDispositionRecordSchema>;

export const ClaimIntegrityReportSchema = z.object({
  rule_version: z.string().min(1),
  evaluation_id: z.string().min(1),
  candidate_id: z.string().min(1),
  interpretations: z.array(ClaimInterpretationSchema),
  discrepancies: z.array(ClaimDiscrepancyFindingSchema),
  dispositions: z.array(EvidenceDispositionRecordSchema),
  unresolved_diagnostics: z.array(UnresolvedComparisonDiagnosticSchema).optional(),
  rejected_resolutions: z.array(ResolutionRejectionSchema).optional(),
  diagnostics: z.object({
    source_fact_count: z.number().int().min(0),
    interpreted_claim_count: z.number().int().min(0),
    comparison_group_count: z.number().int().min(0),
    comparisons_performed: z.number().int().min(0),
    unresolved_comparison_count: z.number().int().min(0).optional(),
    findings_by_classification: z.record(z.string(), z.number().int().min(0)),
    findings_by_certainty: z.record(z.string(), z.number().int().min(0)),
    suppressed_duplicate_findings: z.number().int().min(0),
    execution_time_ms: z.number().min(0),
  }),
});
export type ClaimIntegrityReport = z.infer<typeof ClaimIntegrityReportSchema>;

// ------------------------------------------------------------
// 11. Module 5: Domain Evidence Adapters & Signals
// ------------------------------------------------------------

export const DsaSignalKindSchema = z.enum([
  'SKILL_MENTION',
  'CONCEPT_DESCRIPTION',
  'DATA_STRUCTURE_USAGE',
  'ALGORITHM_IMPLEMENTATION',
  'PROBLEM_SOLVING_DESCRIPTION',
  'COMPLEXITY_EXPLANATION',
  'REPEATED_APPLICATION',
  'COMPETITIVE_PROGRAMMING_CLAIM',
]);
export type DsaSignalKind = z.infer<typeof DsaSignalKindSchema>;

export const GitSignalKindSchema = z.enum([
  'GIT_USAGE',
  'VERSION_CONTROL_WORKFLOW',
  'REPOSITORY_REFERENCE',
  'BRANCHING_WORKFLOW',
  'COMMIT_ACTIVITY_CLAIMED',
  'PULL_REQUEST_WORKFLOW',
  'CODE_REVIEW_COLLABORATION',
  'MERGE_RELEASE_PRACTICE',
  'OPEN_SOURCE_CONTRIBUTION',
]);
export type GitSignalKind = z.infer<typeof GitSignalKindSchema>;

export const DomainSignalKindSchema = z.union([DsaSignalKindSchema, GitSignalKindSchema]);
export type DomainSignalKind = z.infer<typeof DomainSignalKindSchema>;

export const GitVerificationStateSchema = z.enum([
  'URL_SUPPLIED',
  'REPOSITORY_REFERENCED',
  'CONTRIBUTION_CLAIMED',
  'CONTRIBUTION_DETAILS_SUPPLIED',
  'ARTIFACT_CONTENT_SUPPLIED',
  'EXTERNALLY_CORROBORATED',
  'INDEPENDENTLY_VERIFIED',
  'UNVERIFIED',
]);
export type GitVerificationState = z.infer<typeof GitVerificationStateSchema>;

export const DomainVerificationStateSchema = z.union([
  GitVerificationStateSchema,
  z.enum(['CANDIDATE_SELF_REPORTED']),
]);
export type DomainVerificationState = z.infer<typeof DomainVerificationStateSchema>;

export const DomainEvidenceSignalSchema = z.object({
  signal_id: z.string().min(1),
  adapter_id: z.string().min(1),
  adapter_version: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  source_evidence_ids: z.array(z.string().min(1)).min(1),
  resume_fact_ids: z.array(z.string().min(1)),
  work_unit_ids: z.array(z.string()),
  canonical_skill_ids: z.array(z.string().min(1)),
  competency_facet_ids: z.array(z.string()),
  signal_kind: DomainSignalKindSchema,
  source_grounded_observation: z.string().min(1),
  source_quotations: z.array(z.string().min(1)).min(1),
  ownership_status: z.enum(['SOLE_OR_DIRECT', 'SHARED_OR_ASSISTED', 'TEAM_OUTCOME', 'UNKNOWN']),
  work_unit_context: z.union([WorkUnitContextTypeSchema, z.enum(['GENERAL'])]),
  verification_state: DomainVerificationStateSchema,
  verification_boundary: z.string().min(1),
  limitations: z.array(z.string()),
});
export type DomainEvidenceSignal = z.infer<typeof DomainEvidenceSignalSchema>;

export const DomainEvidenceReportSchema = z.object({
  orchestrator_version: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  signals: z.array(DomainEvidenceSignalSchema),
  adapter_invocations: z.number().int().min(0),
  rejected_signals: z.array(
    z.object({
      signal_id: z.string(),
      reason: z.string(),
    })
  ),
  unsupported_terms: z.array(z.string()),
  diagnostics: z.object({
    execution_time_ms: z.number().min(0),
    signals_by_adapter: z.record(z.string(), z.number().int().min(0)),
    deduplicated_signal_count: z.number().int().min(0),
  }),
});
export type DomainEvidenceReport = z.infer<typeof DomainEvidenceReportSchema>;

// ------------------------------------------------------------
// 12. Module 6: Multidimensional Proficiency Evaluation
// ------------------------------------------------------------

export const AnchorUnsatisfiedReasonSchema = z.enum([
  'NOT_EVIDENCED',
  'INSUFFICIENT_CONTEXT',
  'CONFLICTED',
  'NOT_APPLICABLE',
]);
export type AnchorUnsatisfiedReason = z.infer<typeof AnchorUnsatisfiedReasonSchema>;

export const AnchorRuleNodeSchema: z.ZodType<AnchorRuleNode> = z.lazy(() =>
  z.discriminatedUnion('op', [
    z.object({
      op: z.literal('ALL_OF'),
      children: z.array(AnchorRuleNodeSchema).min(1),
    }),
    z.object({
      op: z.literal('ANY_OF'),
      children: z.array(AnchorRuleNodeSchema).min(1),
    }),
    z.object({
      op: z.literal('SIGNAL_PRESENT'),
      check: z.enum([
        'DEMONSTRATED_EVIDENCE',
        'DOMAIN_SIGNAL_KIND',
        'FACET_INDICATORS',
        'VERIFIED_METRIC',
        'MULTIPLE_WORK_UNITS',
      ]),
      signal_kinds: z.array(DomainSignalKindSchema).optional(),
      facet_indicators: z.array(z.string()).optional(),
      min_work_units: z.number().int().min(1).optional(),
    }),
    z.object({
      op: z.literal('SOURCE_OWNERSHIP_CONDITION'),
      required_ownership: z.enum(['SOLE_OR_DIRECT', 'SHARED_OR_ASSISTED_ALLOWED']),
    }),
    z.object({
      op: z.literal('CONTEXT_CONDITION'),
      excluded_provenances: z.array(z.string()),
    }),
  ])
);

export type AnchorRuleNode =
  | { op: 'ALL_OF'; children: AnchorRuleNode[] }
  | { op: 'ANY_OF'; children: AnchorRuleNode[] }
  | {
      op: 'SIGNAL_PRESENT';
      check:
        | 'DEMONSTRATED_EVIDENCE'
        | 'DOMAIN_SIGNAL_KIND'
        | 'FACET_INDICATORS'
        | 'VERIFIED_METRIC'
        | 'MULTIPLE_WORK_UNITS';
      signal_kinds?: DomainSignalKind[];
      facet_indicators?: string[];
      min_work_units?: number;
    }
  | { op: 'SOURCE_OWNERSHIP_CONDITION'; required_ownership: 'SOLE_OR_DIRECT' | 'SHARED_OR_ASSISTED_ALLOWED' }
  | { op: 'CONTEXT_CONDITION'; excluded_provenances: string[] };

export const CompetencyAnchorDefinitionSchema = z.object({
  anchor_id: z.string().min(1),
  facet_id: z.string().min(1),
  description: z.string().min(1),
  rule: AnchorRuleNodeSchema,
});
export type CompetencyAnchorDefinition = z.infer<typeof CompetencyAnchorDefinitionSchema>;

export const ProficiencyTierDefinitionSchema = z.object({
  tier_id: z.string().min(1),
  rank: z.number().int().min(1),
  definition: z.string().min(1),
  required_anchor_ids: z.array(z.string().min(1)).min(1),
});
export type ProficiencyTierDefinition = z.infer<typeof ProficiencyTierDefinitionSchema>;

export const ProficiencyAnchorProfileSchema = z.object({
  profile_id: z.string().min(1),
  version: z.string().min(1),
  skill_family: z.string().min(1),
  applicable_domains: z.array(z.string()),
  supported_facets: z.array(z.string().min(1)),
  tiers: z.array(ProficiencyTierDefinitionSchema).min(1),
  anchors: z.array(CompetencyAnchorDefinitionSchema).min(1),
  accepted_signal_kinds: z.array(z.string()),
  exclusions: z.array(z.string()),
  limitations: z.array(z.string()),
  profile_provenance: z.string().min(1),
});
export type ProficiencyAnchorProfile = z.infer<typeof ProficiencyAnchorProfileSchema>;

export const CompetencyAssessmentStateSchema = z.enum([
  'ASSESSED',
  'CLAIMED_ONLY',
  'NOT_ASSESSED',
  'INSUFFICIENT_EVIDENCE',
  'CONFLICTED_ASSESSMENT',
  'PROFILE_UNAVAILABLE',
]);
export type CompetencyAssessmentState = z.infer<typeof CompetencyAssessmentStateSchema>;

export const AnchorEvaluationResultSchema = z.object({
  anchor_id: z.string().min(1),
  facet_id: z.string().min(1),
  satisfied: z.boolean(),
  unsatisfied_reason: AnchorUnsatisfiedReasonSchema.nullable(),
  supporting_evidence_ids: z.array(z.string()),
  supporting_signal_ids: z.array(z.string()),
});
export type AnchorEvaluationResult = z.infer<typeof AnchorEvaluationResultSchema>;

export const CandidateCompetencyAssessmentSchema = z.object({
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  canonical_skill_id: z.string().min(1),
  proficiency_profile_id: z.string().nullable(),
  proficiency_profile_version: z.string().nullable(),
  assessment_state: CompetencyAssessmentStateSchema,
  assessed_tier_id: z.string().nullable(),
  calibration_status: z.literal('HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'),
  facet_assessments: z.array(
    z.object({
      facet_id: z.string().min(1),
      satisfied: z.boolean(),
      status_reason: AnchorUnsatisfiedReasonSchema.nullable(),
      supporting_evidence_ids: z.array(z.string()),
    })
  ),
  satisfied_anchors: z.array(AnchorEvaluationResultSchema),
  missing_anchors: z.array(AnchorEvaluationResultSchema),
  conflicted_anchors: z.array(AnchorEvaluationResultSchema),
  supporting_evidence_ids: z.array(z.string()),
  supporting_domain_signal_ids: z.array(z.string()),
  excluded_evidence: z.array(
    z.object({
      evidence_id: z.string(),
      reason: z.string(),
    })
  ),
  work_unit_references: z.array(z.string()),
  context_coverage: z.array(z.string()),
  credibility_separation: z.object({
    evidence_credibility: z.enum(['SUPPORTED', 'MIXED', 'DISPUTED', 'UNSUPPORTED']),
    ownership_level: z.enum(['SOLE_OR_DIRECT', 'SHARED_OR_ASSISTED', 'TEAM_ONLY', 'NONE']),
    source_verification: z.literal('CANDIDATE_SELF_REPORTED'),
    contradiction_status: z.enum(['NONE', 'ACTIVE_CONFLICT', 'RESOLVED_WARNING']),
    assessment_completeness: z.enum(['COMPLETE', 'PARTIAL', 'MINIMAL']),
  }),
  limitations: z.array(z.string()),
  assessment_policy_version: z.string().min(1),
});
export type CandidateCompetencyAssessment = z.infer<typeof CandidateCompetencyAssessmentSchema>;

export const CandidateCompetencyReportSchema = z.object({
  policy_version: z.string().min(1),
  calibration_status: z.literal('HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  assessments: z.array(CandidateCompetencyAssessmentSchema),
  profile_coverage_gaps: z.array(
    z.object({
      canonical_skill_id: z.string(),
      skill_family: z.string(),
      reason: z.string(),
    })
  ),
  diagnostics: z.object({
    skills_evaluated: z.number().int().min(0),
    facets_evaluated: z.number().int().min(0),
    anchors_evaluated: z.number().int().min(0),
    execution_time_ms: z.number().min(0),
  }),
});
export type CandidateCompetencyReport = z.infer<typeof CandidateCompetencyReportSchema>;

// ------------------------------------------------------------
// 13. Module 7: Requirement Evaluation & Matching Intelligence
// ------------------------------------------------------------

export const RequirementEvaluationOutcomeSchema = z.enum([
  'SATISFIED',
  'PARTIALLY_SATISFIED',
  'NOT_DEMONSTRATED',
  'CONFLICTED',
  'UNRESOLVED',
  'NOT_APPLICABLE',
]);
export type RequirementEvaluationOutcome = z.infer<typeof RequirementEvaluationOutcomeSchema>;

export const RequirementLeafOutcomeSchema = z.object({
  leaf_id: z.string().min(1),
  canonical_skill_id: z.string().nullable(),
  raw_phrase: z.string(),
  outcome: RequirementEvaluationOutcomeSchema,
  candidate_competency_ref: z.string().nullable(),
  evidence_references: z.array(z.string()),
  supporting_anchors: z.array(z.string()),
  missing_anchors: z.array(z.string()),
  conflict_references: z.array(z.string()),
  explanation: z.string(),
});
export type RequirementLeafOutcome = z.infer<typeof RequirementLeafOutcomeSchema>;

export const RequirementAssessmentSchema = z.object({
  requirement_id: z.string().min(1),
  jd_document_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  candidate_id: z.string().min(1),
  canonical_skill_id: z.string().min(1),
  requirement_classification: z.enum([
    'EXPLICIT_MANDATORY',
    'EXPLICIT_PREFERRED',
    'EXPLICIT_CONDITIONAL',
    'INFERRED_REQUIREMENT',
    'INFORMATIONAL',
    'UNRESOLVED',
  ]),
  logical_operator: LogicalOperatorSchema,
  outcome: RequirementEvaluationOutcomeSchema,
  resolution_status: ValidationStatusSchema,
  candidate_competency_ref: z.string().nullable(),
  evidence_references: z.array(z.string()),
  supporting_anchors: z.array(z.string()),
  missing_anchors: z.array(z.string()),
  conflict_references: z.array(z.string()),
  duration_check: z
    .object({
      required_months: z.number().int().min(0),
      required_context: z.string(),
      documented_months: z.number().int().min(0).nullable(),
      duration_status: z
        .enum([
          'KNOWN_DURATION',
          'MINIMUM_DOCUMENTED_DURATION',
          'UNKNOWN_DURATION',
          'PARTIALLY_DATED',
          'INSUFFICIENT_TEMPORAL_EVIDENCE',
          'OVERLAPPING_PERIOD',
        ])
        .optional(),
      satisfied: z.boolean(),
      reason: z.string(),
    })
    .nullable(),
  proficiency_check: z
    .object({
      expected_level: z.string(),
      assessed_tier_id: z.string().nullable(),
      satisfied: z.boolean(),
      reason: z.string(),
    })
    .nullable(),
  leaf_outcomes: z.array(RequirementLeafOutcomeSchema),
  explanation: z.string().min(1),
});
export type RequirementAssessment = z.infer<typeof RequirementAssessmentSchema>;

export const RequirementEvaluationReportSchema = z.object({
  policy_version: z.string().min(1),
  jd_document_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  candidate_id: z.string().min(1),
  assessments: z.array(RequirementAssessmentSchema),
  diagnostics: z.object({
    total_requirements: z.number().int().min(0),
    satisfied_count: z.number().int().min(0),
    partially_satisfied_count: z.number().int().min(0),
    not_demonstrated_count: z.number().int().min(0),
    conflicted_count: z.number().int().min(0),
    unresolved_count: z.number().int().min(0),
    execution_time_ms: z.number().min(0),
  }),
});
export type RequirementEvaluationReport = z.infer<typeof RequirementEvaluationReportSchema>;

// ------------------------------------------------------------
// 14. Module 8: Evidence Allocation & ScoreTrace Integrity
// ------------------------------------------------------------

export const EvidenceAllocationDecisionSchema = z.enum([
  'ALLOCATED',
  'ALLOCATED_WITH_WARNING',
  'LIMITED_CONTRIBUTION',
  'EXCLUDED_DUPLICATE',
  'EXCLUDED_DISPUTED',
  'EXCLUDED_UNRESOLVED',
  'EXCLUDED_OWNERSHIP',
  'EXCLUDED_NON_DEMONSTRATED',
]);
export type EvidenceAllocationDecision = z.infer<typeof EvidenceAllocationDecisionSchema>;

export const EvidenceAllocationSchema = z.object({
  allocation_id: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  source_evidence_id: z.string().min(1),
  work_unit_id: z.string().nullable(),
  canonical_skill_id: z.string().min(1),
  competency_facet: z.string().min(1),
  requirement_id: z.string().min(1),
  requirement_leaf_id: z.string().min(1),
  metric_reference: z.string().nullable(),
  domain_signal_reference: z.string().nullable(),
  allocation_decision: EvidenceAllocationDecisionSchema,
  contribution_type: z.enum([
    'DIRECT_SKILL_EVIDENCE',
    'FACET_REUSE',
    'METRIC_OUTCOME',
    'DOMAIN_SIGNAL',
    'LIMITED_CONTEXT',
    'EXCLUDED',
  ]),
  is_reused_across_facets: z.boolean(),
  duplicate_relationship: z.string().nullable(),
  exclusion_reason: z.string().nullable(),
  discrepancy_references: z.array(z.string()),
  reason: z.string().min(1),
  provenance: z.string().min(1),
});
export type EvidenceAllocation = z.infer<typeof EvidenceAllocationSchema>;

export const RequirementAggregationNodeSchema = z.object({
  requirement_id: z.string().min(1),
  group_operator: LogicalOperatorSchema,
  group_result: RequirementEvaluationOutcomeSchema,
  satisfied_child_ids: z.array(z.string()),
  unsatisfied_child_ids: z.array(z.string()),
  unresolved_child_ids: z.array(z.string()),
  child_outcomes: z.record(z.string(), RequirementEvaluationOutcomeSchema),
  allocated_evidence_ids: z.array(z.string()),
  exclusions: z.array(z.string()),
});
export type RequirementAggregationNode = z.infer<typeof RequirementAggregationNodeSchema>;

export const ScoreTraceContributionRecordSchema = z.object({
  model: z.enum(['MODEL_A', 'MODEL_B', 'BOTH']),
  score_dimension: z.string().min(1),
  requirement_id: z.string().nullable(),
  allocated_ids: z.array(z.string()),
  metric_references: z.array(z.string()),
  domain_signal_references: z.array(z.string()),
  excluded_references: z.array(z.string()),
  deduplication_decisions: z.array(z.string()),
  reconciled: z.boolean(),
  policy_version: z.string().min(1),
});
export type ScoreTraceContributionRecord = z.infer<typeof ScoreTraceContributionRecordSchema>;

export const EvidenceAllocationReportSchema = z.object({
  policy_version: z.string().min(1),
  candidate_id: z.string().min(1),
  evaluation_id: z.string().min(1),
  jd_document_id: z.string().min(1),
  allocations: z.array(EvidenceAllocationSchema),
  requirement_aggregations: z.array(RequirementAggregationNodeSchema),
  score_trace_contributions: z.array(ScoreTraceContributionRecordSchema),
  diagnostics: z.object({
    total_allocations: z.number().int().min(0),
    allocated_count: z.number().int().min(0),
    reused_evidence_count: z.number().int().min(0),
    excluded_count: z.number().int().min(0),
    duplicate_prevented_count: z.number().int().min(0),
    trace_reconciled: z.boolean(),
    un_traced_dimensions: z.array(z.string()),
    execution_time_ms: z.number().min(0),
  }),
});
export type EvidenceAllocationReport = z.infer<typeof EvidenceAllocationReportSchema>;

// ------------------------------------------------------------
// 15. Module 9: Candidate Identity & NormalizedCompetencyReport
// ------------------------------------------------------------

export const ParsedCandidateIdentitySchema = z.object({
  candidate_name: z.string().nullable(),
  resolution_status: IdentityResolutionStatusSchema,
  conflicts: z.array(z.string()),
});
export type ParsedCandidateIdentity = z.infer<typeof ParsedCandidateIdentitySchema>;

export const NormalizedCompetencyItemSchema = z.object({
  canonical_skill_id: z.string().min(1),
  canonical_name: z.string().min(1),
  domain: z.string().min(1),
  skill_family: z.string().min(1),
  assessment_state: CompetencyAssessmentStateSchema,
  assessed_tier_id: z.string().nullable(),
  profile_available: z.boolean(),
  supported_facets: z.array(z.string()),
  satisfied_anchors: z.array(z.string()),
  missing_anchors: z.array(z.string()),
  conflicted_anchors: z.array(z.string()),
  limitations: z.array(z.string()),
  evidence_references: z.array(z.string()),
  work_unit_references: z.array(z.string()),
  metric_references: z.array(z.string()),
  domain_signal_references: z.array(z.string()),
  credibility_separation: CandidateCompetencyAssessmentSchema.shape.credibility_separation,
});
export type NormalizedCompetencyItem = z.infer<typeof NormalizedCompetencyItemSchema>;

export const NormalizedCompetencyReportSchema = z.object({
  report_id: z.string().min(1),
  schema_version: z.string().min(1),
  document_id: z.string().min(1),
  parsed_candidate_identity: ParsedCandidateIdentitySchema,
  candidate_profile_id: z.string().nullable(),
  evaluation_id: z.string().min(1),
  session_user_id: z.string().nullable(),
  snapshot_hash: z.string().min(8),
  provenance: z.object({
    jd_document_id: z.string().min(1),
    jd_hash: z.string().min(8),
    resume_hash: z.string().min(8),
    kb_version: z.string().min(1),
    proficiency_profile_versions: z.record(z.string(), z.string()),
    metric_intelligence_version: z.string().min(1),
    domain_adapter_version: z.string().min(1),
    requirement_evaluator_version: z.string().min(1),
    allocation_policy_version: z.string().min(1),
    claim_integrity_version: z.string().min(1),
  }),
  competency_inventory: z.array(NormalizedCompetencyItemSchema),
  jd_evaluation: z.object({
    jd_document_id: z.string().min(1),
    requirement_assessments: z.array(RequirementAssessmentSchema),
    boolean_group_results: z.array(RequirementAggregationNodeSchema),
    allocation_references: z.array(z.string()),
    missing_requirements: z.array(z.string()),
    unresolved_requirements: z.array(z.string()),
  }),
  integrity_and_confidence: z.object({
    evaluation_integrity_status: z.enum(['CLEAN', 'WARNINGS', 'BLOCKED']),
    confidence_classification: EvaluationConfidenceStateSchema,
    parsing_limitations: z.array(z.string()),
    unresolved_evidence_ids: z.array(z.string()),
    identity_resolution_status: IdentityResolutionStatusSchema,
    identity_conflicts: z.array(z.string()),
    evaluation_warnings: z.array(z.string()),
  }),
  experimental_scoring: z.object({
    designation: z.literal('HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'),
    model_a_score: z.number().nullable(),
    model_b_score: z.number().nullable(),
    score_trace_count: z.number().int().min(0),
    trace_reconciled: z.boolean(),
  }),
});
export type NormalizedCompetencyReport = z.infer<typeof NormalizedCompetencyReportSchema>;
