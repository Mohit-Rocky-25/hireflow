// ============================================================
// ATS Resume Roaster — Core Types (Stage 3)
// Deterministic data structures and single source of truth
// ============================================================

export type TargetTierId = 'top_product' | 'startup_unicorn' | 'service_mnc' | 'auto';
export type ExperienceLevelId = 'entry' | 'junior' | 'mid' | 'senior' | 'lead' | 'fresher' | '1-3' | '3-6' | '6+' | 'auto';

export interface EvidenceQuote {
  quote: string;
  section: string;
  charStart: number;
  charEnd: number;
  hasMetric: boolean;
  bulletQuality?: number;
  evidenceTier?: number;
  isSubstitute?: boolean;
  substituteFor?: string;
  sourceType?: string;
  environmentMaturity?: string;
  candidateContribution?: string;
}

export type RequirementMatchStatus =
  | 'SATISFIED'
  | 'PARTIALLY_SATISFIED'
  | 'RELATED_BUT_NOT_EQUIVALENT'
  | 'NOT_DEMONSTRATED'
  | 'CONTRADICTED'
  | 'AMBIGUOUS';

export type MatchMethod =
  | 'EXACT'
  | 'ALIAS'
  | 'SEMANTIC'
  | 'ONTOLOGY_RELATIONSHIP'
  | 'ALTERNATIVE'
  | 'TRANSFERABLE'
  | 'INFERRED';

export interface BranchEvaluation {
  expression: string;
  satisfied: boolean;
  status: RequirementMatchStatus;
  reason: string;
  matchedTechnology?: string;
  evidenceQuotes?: string[];
}

export interface RequirementMatchResult {
  requirementId: string;
  canonical: string;
  status: RequirementMatchStatus;
  matchMethod: MatchMethod | null;
  evidenceIds: string[];
  citationIds: string[];
  competencyIds: string[];
  evidenceContexts: string[];
  limitations: string[];
  explanation: string;
  confidence: number;
  branchResults?: BranchEvaluation[];
}

export interface SkillResult {
  skillId: string;
  canonical: string;
  category: string;
  required: 'must' | 'nice';
  weight: number;
  found: boolean;
  evidence: EvidenceQuote[];
  proficiency: number; // 0 (missing), 1 (weak/skills-list only), 2-3 (verified standard), 4-5 (verified with metrics)
  status: 'verified' | 'weak' | 'missing' | 'inferred';
  evidenceScore?: number; // 0.0 to 1.0 tiered score
  isSubstituteMatch?: boolean;
  substituteSkillName?: string;
  satisfiedBySkillId?: string;
  satisfiedByCanonical?: string;
  orGroupId?: string;
  orAlternatives?: string[];
  logicalExpression?: import('./logicalExpression').LogicalExpression;
  claimSupport?: import('./citationModel').ClaimSupportStatus;
  citationValidity?: import('./citationModel').CitationValidationStatus;
  provenance?: import('./evidenceModel').EvidenceSource;
  attribution?: import('./evidenceModel').CandidateContribution;
  bm25Score?: number;
  validatedCitations?: import('./citationModel').ValidatedCitation[];
  matchResult?: RequirementMatchResult;
}

export interface ParsedSection {
  type: string; // 'experience' | 'projects' | 'education' | 'skills' | 'summary' | 'certifications' | 'achievements' | 'unknown'
  rawTitle: string;
  content: string;
  charStart: number;
  charEnd: number;
}

export interface ContactInfo {
  name: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
}

export interface BulletAnalysis {
  rawText: string;
  wordCount: number;
  hasStrongVerb: boolean;
  strongVerb?: string;
  hasWeakPhrase: boolean;
  weakPhrase?: string;
  hasMetric: boolean;
  metricMatched?: string;
  hasTechMention: boolean;
  score: number; // 0-100 quality
  issues: string[];
  isKeywordDump?: boolean;
  breakdown?: {
    actionVerbScore: number;
    metricScore: number;
    techScore: number;
    outcomeScore: number;
    deduction: number;
    total: number;
  };
  hasClichéVerb?: boolean;
  clichéVerbMatched?: string;
  plausibilityWarning?: string;
  isNegated?: boolean;
  negationSentiment?: import('./evidenceModel').NegationSentiment;
  metricEvidences?: import('./metricModel').MetricEvidence[];
  primaryMetricCategory?: import('./metricModel').MetricCategory;
  metricAttribution?: import('./metricModel').MetricAttributionStatus;
}

export interface ExperienceEntry {
  company: string;
  title: string;
  dateRangeStr: string;
  startYear?: number;
  endYear?: number;
  isCurrent?: boolean;
  bullets: BulletAnalysis[];
  charStart: number;
  charEnd: number;
}

export interface ProjectEntry {
  title: string;
  url?: string;
  bullets: BulletAnalysis[];
  techStack: string[];
  charStart: number;
  charEnd: number;
}

export interface JdRequirement {
  skillId: string;
  canonical: string;
  category: string;
  required: 'must' | 'nice';
  weight: number;
  sourceType?: 'explicit' | 'inferred';
  sourceSentence?: string;
  confidence?: number;
  orGroupId?: string;
  orAlternatives?: string[];
  logicalExpression?: import('./logicalExpression').LogicalExpression;
  unresolved?: boolean;
  parseError?: string;
}

export interface InferredRecommendation {
  skillId: string;
  canonical: string;
  category: string;
  weight: number;
  sourceRole: string;
  reason: string;
}

export interface JdAnalysis {
  roleId: string;
  /** Mass campus post (trainee title, cut-offs, backlog rule) or a standard post. */
  jdKind?: import('./jdKind').JdKind;
  roleTitle: string;
  internalClassification?: string;
  employerProvidedTitle?: string;
  requiredSkills: JdRequirement[];
  inferredRecommendations?: InferredRecommendation[];
  unresolvedRequirements?: Array<{
    rawText: string;
    reason: string;
    required: 'must' | 'nice';
    logicalExpression?: import('./logicalExpression').LogicalExpression;
  }>;
  detectedYears?: number;
  detectedYearsRange?: { min: number; max?: number };
  detectedLevel?: 'entry' | 'mid' | 'senior' | 'lead';
  rawText: string;
  requiredEducation?: string;
  requiredCerts?: string[];
  /** Skills the JD explicitly says are NOT required ("Java experience is NOT required"). Never scored. */
  excludedRequirements?: Array<{ skillId: string; canonical: string; sourceSentence: string }>;
  /** Requirement lines that name no taxonomy skill (e.g. "Team leadership and mentoring"). Shown, never scored. */
  unmappedRequirements?: Array<{
    text: string;
    required: 'must' | 'nice';
    /** What kind of line it is, so the report can group it: soft skill, certification or other. */
    kind?: 'soft' | 'certification' | 'other';
  }>;
  /** Every JD line with its detected section, so the full specification is preserved. */
  specification?: Array<{
    text: string;
    section: 'title' | 'context' | 'responsibilities' | 'requirements' | 'nice' | 'skip' | 'unknown';
    mappedSkillIds: string[];
    excludedSkillIds: string[];
  }>;
}

export interface Subscores {
  // Canonical 5-pillar weighted contributions (v5)
  requirement_coverage?: number;
  evidence_quality?: number;
  project_readiness?: number;
  parser_friendliness?: number;
  experience_fit?: number;
  // Older 7-dimension field names. The retired V4 scorer filled these; V5 never does.
  // Kept optional so results saved before V5 still render through the fallback views.
  mustHaveCoverage?: number;
  evidenceDepth?: number;
  impactMetrics?: number;
  projectsAndOss?: number;
  seniorityFit?: number;
  formatAndParse?: number;
  tierFit?: number;
  niceToHaveCoverage?: number;
  titleAlignment?: number;
  educationAndCerts?: number;
  parseHealth?: number;
}

export interface PenaltyItem {
  id: string;
  label: string;
  points: number;
  reason: string;
  owner?: string;
  cause?: string;
}

export interface FixFirstItem {
  title: string;
  reason: string;
  expectedScoreGain: number;
  type:
    | 'missing_must_have'
    | 'missing_preferred'
    | 'weak_evidence'
    | 'weak_bullet'
    | 'keyword_stuffed'
    | 'missing_section'
    | 'experience_gap'
    | 'low_mandatory_coverage';
  skillId?: string;
}

export interface QuickRoastProjection {
  finalScore: number;
  oneLineVerdict: string;
  strengths: Array<{ title: string; evidenceQuote: string }>;
  gaps: Array<{ title: string; gapType: string }>;
  prioritizedActions: Array<{ title: string; action: string }>;
}

export type ApplicationGuidance =
  | 'Ready to apply'
  | 'Apply after high-priority fixes'
  | 'Significant gaps to address'
  | 'Insufficient evidence to evaluate';

export type JdInputState =
  | 'no_jd'
  | 'insufficient_context'
  | 'unsupported_domain'
  | 'edu_cert_only'
  | 'no_requirements_recognized'
  | 'preferred_only'
  | 'ambiguous_or_contradictory'
  | 'supported_technical';

export type DomainCapabilityTier = 'supported' | 'partial' | 'experimental' | 'unsupported';

export interface DomainCapability {
  domainId:
    | 'software_engineering'
    | 'cloud_devops'
    | 'data_analytics'
    | 'cybersecurity'
    | 'product_management'
    | 'design_ux'
    | 'business_ops'
    | 'marketing'
    | 'finance'
    | 'sales'
    | 'hr'
    | 'research'
    | 'unknown';
  label: string;
  tier: DomainCapabilityTier;
  reason: string;
}

export interface AtsEngineResult {
  score: number;
  band: 'Strong' | 'Competitive' | 'Needs work' | 'Weak match';
  confidence: 'High' | 'Medium' | 'Low';
  confidenceReason?: string;
  confidenceFactors?: string[];
  headline: string;
  oneParagraphSummary: string;
  subscores: Subscores;
  penalties: PenaltyItem[];
  skillResults: SkillResult[];
  mustHavesMet: string; // e.g. "5/6"
  mustHavesMetRatio: number;
  missingKeywordsCount: number;
  bestFitTier: string;
  seniorityFit: {
    candidateYears: number;
    requiredYears: number;
    level: string;
    fitExplanation: string;
    shortfallMonths?: number;
    surplusMonths?: number;
    status?: string;
  };
  seniorityMatchResult?: import('./seniorityMatcher').SeniorityMatchResult;
  seniorityMode?: import('./senioritySignals').SeniorityModeResult;
  parseQuality: 'High' | 'Medium' | 'Poor';
  fixFirst: FixFirstItem[];
  audit: {
    wordCount: number;
    experienceEntriesCount: number;
    projectsCount: number;
    bulletsCount: number;
    skillsParsedCount: number;
    contactInfo: ContactInfo;
    sectionsFound: string[];
    missingStandardSections: string[];
    weakBulletsCount: number;
    metricsRatio: number;
    stuffedSkills: string[];
  };
  learningPath: LearningPathResult;
  /** V6 report (Fit score, grade, quality, requirement rows). Absent on scans saved before V6. */
  v6?: import('../v6/types').RoasterReportV6;
  /** Where the skill evidence came from: one checked AI reading plus the rules, or rules alone. */
  evidencePipeline?: import('./aiEvidenceMerge').EvidencePipelineReport;
  reportState?: import('./reportState').ReportState;
  quickRoast?: QuickRoastProjection;
  applicationGuidance?: ApplicationGuidance;
  jdState?: JdInputState;
  domainCapability?: DomainCapability;
  contradictionDetected?: boolean;
  talentLensReadiness?: TalentLensReadiness;
  activeWeights?: Record<string, number>;
  scanIdentity?: import('./scanIdentity').ScanIdentity;
  employerName?: string | null;
  candidateName?: string | null;
  targetRoleTitle?: string | null;
  jobAnalysis?: JdAnalysis;
  evidenceRecords?: import('./evidenceModel').CandidateEvidenceRecord[];
  /** Advisory claim-integrity findings (never change the score). */
  claimIntegrity?: import('./claimIntegrity').ClaimIntegrityReport;
  structuredProfile?: import('./evidenceModel').StructuredCandidateProfile;
  citationLedger?: import('./citationModel').CitationLedger;
  requirementMatches?: RequirementMatchResult[];
  trace?: import('../../../scoring/core/types').ScoreTrace;
  bandDetails?: import('../../../scoring/core/types').ScoreBand;
  specVersion?: string;
  engineVersion?: string;
  specFingerprint?: string;
  metricEvidences?: import('./metricModel').MetricEvidence[];
  impactTrace?: import('./metricModel').ImpactEvidenceTraceItem[];
}

export type LearningStage = 'Foundation' | 'Core Role Skills' | 'Differentiators';

export interface LearningStepPlan {
  stepNumber: number;
  title: string;
  action: string;
}

export interface LearningPathItem {
  skillId: string;
  canonical: string;
  category: string;
  stage: LearningStage;
  stageOrder: number;
  required: 'must' | 'nice';
  status: 'missing' | 'weak';
  /** The resume says it is being learned. */
  inProgress?: boolean;
  weight: number;
  whyItMatters: string;
  orderRationale: string;
  prerequisitesNeeded: string[];
  unlocksSkills: string[];
  steps: LearningStepPlan[];
  exampleBullet: string;
  evidenceOfDone: string[];
  /** Concrete topics to learn, in order. */
  topics?: string[];
  /** Free resources (official docs or free courses). */
  resources?: Array<{ title: string; url: string }>;
  /** Relative effort; no time estimates are given. */
  effort?: 'Small' | 'Medium' | 'Large';
}

export interface WeakBulletRewrite {
  originalBullet: string;
  score: number;
  weakness: string;
  templateRewrite: string;
  suggestedVerb: string;
  placeholders: string[];
  /** Recommended rewrite: the candidate's own facts restructured as Action + What + How + Result. */
  structuredRewrite?: string;
  /** Stronger version that is only honest if the candidate did that part alone. */
  rewriteIfTrue?: string;
  /** Specific problems found in the original bullet. */
  issues?: string[];
  /** Same-meaning swaps to the job description's wording. */
  keywordSwaps?: Array<{ from: string; to: string }>;
  /** Job skills shown elsewhere in the resume that may belong in this bullet, only if used here. */
  toolHints?: string[];
  /** V6: the one question this field would ask about the line, how the answer joins it, and an example of an answer. */
  question?: string;
  questionLead?: string;
  questionHint?: string;
  field?: string;
  /** V6 draft: the person's own words with a blank for each missing part, and one question per blank (at most 3). */
  draft?: import('../v6/joinAnswer').LineDraft;
  /** The job or project title above the line, with the tools named there. */
  heading?: string;
  /** What AI wrote for this line and this job post, after the fact check. */
  ai?: { versions: Array<{ text: string; checks: string[] }>; tip: string };
}

export interface LearningPathResult {
  items: LearningPathItem[];
  byStage: {
    foundation: LearningPathItem[];
    core: LearningPathItem[];
    differentiators: LearningPathItem[];
  };
  totalSkillsToAcquire: number;
  mustHaveCount: number;
  niceToHaveCount: number;
  rewrites: WeakBulletRewrite[];
}



/** TalentLens readiness projection derived from the authoritative V5 result. */
export interface TalentLensReadiness {
  overallStatus:
    | 'Strong fit'
    | 'Developing fit'
    | 'Potential fit with evidence gaps'
    | 'Low current fit'
    | 'Insufficient evidence';
  bestFitRoles: Array<{ title: string; fitStatus: string; score: number }>;
  strongestEvidence: string[];
  partialCompetencies: string[];
  missingCompetencies: string[];
  bestFitCompanyGroups: string[];
  mainRisk: string;
  threeNextActions: string[];
}
