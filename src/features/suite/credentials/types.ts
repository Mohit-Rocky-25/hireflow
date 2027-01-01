// ============================================================
// Credential & Opportunity Engine — Core Types (Stage 2)
// Strictly typed, versioned, zero-hallucination data models
// ============================================================

export type ReleaseTier = 'tier1' | 'tier2' | 'tier3';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ValueImpact = 'low' | 'medium' | 'high';

export type CertificationLevel = 'foundation' | 'associate' | 'professional' | 'specialty';

export type OpportunityKind = 'certification' | 'event' | 'open_source';

export type OpportunityCategory =
  | 'Software Development'
  | 'Cloud and DevOps'
  | 'Data and Analytics'
  | 'AI and Machine Learning'
  | 'Cybersecurity'
  | 'Product, Business, and Design'
  | 'Mobile Development'
  | 'Quality Engineering'
  | 'Open Source'
  | 'Competitions and Events'
  | 'Healthcare and Life Sciences'
  | 'Electronics and Embedded Systems'
  | 'Mechanical, Automotive, and Aerospace'
  | 'Civil, Architecture, and Sustainability'
  | 'Finance and Economics'
  | 'Research and Science';

/** Domains shown as filter chips, in display order. "All" is added by the UI. */
export const OPPORTUNITY_DOMAINS: readonly OpportunityCategory[] = [
  'Software Development',
  'Cloud and DevOps',
  'Data and Analytics',
  'AI and Machine Learning',
  'Cybersecurity',
  'Product, Business, and Design',
  'Healthcare and Life Sciences',
  'Electronics and Embedded Systems',
  'Mechanical, Automotive, and Aerospace',
  'Civil, Architecture, and Sustainability',
  'Finance and Economics',
  'Research and Science',
];

export type EventType =
  | 'hackathon'
  | 'codathon'
  | 'ideathon'
  | 'datathon'
  | 'ctf'
  | 'case_competition'
  | 'ai_challenge'
  | 'robotics'
  | 'game_jam'
  | 'startup_competition';

export type OpenSourceProgramType =
  | 'mentorship'
  | 'contribution_program'
  | 'fellowship'
  | 'seasonal_program';

export type OpportunityType =
  | 'certification'
  | EventType
  | OpenSourceProgramType;

export type EventScope = 'college' | 'national' | 'international';
export type DeliveryMode = 'online' | 'offline' | 'hybrid';

// ── Provenance & Freshness Enums (Stage 1) ──
// Honest verification statuses (Stage 2.1)
export type VerificationStatus =
  | 'checked-manually'
  | 'needs-recheck'
  | 'expired'
  | 'verified'
  | 'unverified';
export type OpportunityRecurrence = 'one-time' | 'annual' | 'rolling';
export type FreshnessStatus = 'fresh' | 'aging' | 'stale';

/**
 * Pure helper determining freshness without accessing system clock.
 * - "fresh": verified within 6 months (<= 183 days)
 * - "aging": 6 to 12 months (184 to 365 days)
 * - "stale": older than 12 months (> 365 days), invalid date, or unverified
 */
export function getFreshness(
  entry: { lastVerified?: string | null; verificationStatus?: VerificationStatus },
  today: Date | string
): FreshnessStatus {
  if (!entry.lastVerified || entry.verificationStatus === 'unverified') {
    return 'stale';
  }
  const verifiedDate = new Date(entry.lastVerified);
  if (isNaN(verifiedDate.getTime())) {
    return 'stale';
  }
  const currentDate = typeof today === 'string' ? new Date(today) : today;
  if (isNaN(currentDate.getTime())) {
    return 'stale';
  }

  const diffMs = currentDate.getTime() - verifiedDate.getTime();
  if (diffMs <= 0) {
    return 'fresh';
  }

  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays <= 183) {
    return 'fresh';
  } else if (diffDays <= 365) {
    return 'aging';
  } else {
    return 'stale';
  }
}

// ── Specific Opportunity Schemas ──

export interface CertificationSchema {
  id: string;
  name: string;
  issuer: string;
  category: OpportunityCategory[];
  level: CertificationLevel;
  targetRoles: string[];
  relatedSkills: string[];
  prerequisites: string;
  estimatedPreparationHours: number;
  examFormat: string;
  cost: string;
  validity: string;
  officialUrl: string;
  syllabusUrl: string;
  resumeValue: ValueImpact;
  evidenceValue: ValueImpact;
  portfolioValue: ValueImpact;
  suitabilityNotes: string;
  recommendedOrder: number;
  relatedProjects: string[];
  lastVerifiedAt: string;
  sourceUrl: string;
  releaseTier: ReleaseTier;
  confidence: ConfidenceLevel;
  resumePresentationTemplate: string;
  whatItIs: string;
  whoShouldTakeIt: string;
  whatItProves: string;
  examDetails: string;
  preparationPath: string[];
}

export interface EventSchema {
  id: string;
  name: string;
  type: EventType;
  organizer: string;
  category: OpportunityCategory[];
  scope: EventScope;
  mode: DeliveryMode;
  eligibility: string;
  teamSize: string;
  duration: string;
  typicalWindow: string;
  applicationProcess: string;
  selectionProcess: string;
  benefits: string[];
  resumeValue: ValueImpact;
  portfolioValue: ValueImpact;
  evidenceValue: ValueImpact;
  skillsDemonstrated: string[];
  preparationChecklist: string[];
  projectOutcomeExpectations: string;
  officialUrl: string;
  lastVerifiedAt: string;
  confidence: ConfidenceLevel;
  releaseTier: ReleaseTier;
  targetRoles: string[];
  relatedSkills: string[];
  resumePresentationTemplate: string;
  whatItIs: string;
  whoShouldTakeIt: string;
  whatItProves: string;
  sourceUrl: string;
}

export interface OpenSourceProgramSchema {
  id: string;
  name: string;
  organizer: string;
  type: OpenSourceProgramType;
  category: OpportunityCategory[];
  eligibility: string;
  applicationWindow: string;
  duration: string;
  selectionProcess: string;
  benefits: string[];
  requiredSkills: string[];
  recommendedPreparation: string[];
  resumeValue: ValueImpact;
  portfolioValue: ValueImpact;
  evidenceValue: ValueImpact;
  officialUrl: string;
  lastVerifiedAt: string;
  confidence: ConfidenceLevel;
  releaseTier: ReleaseTier;
  targetRoles: string[];
  relatedSkills: string[];
  resumePresentationTemplate: string;
  whatItIs: string;
  whoShouldTakeIt: string;
  whatItProves: string;
  sourceUrl: string;
  contributionExpectations: string;
  applicationTips: string[];
  commonMistakes: string[];
  preparationFlow?: string[];
}

// ── Unified Catalog Records (Raw vs Enriched) ──

export interface RawOpportunityRecord {
  schemaVersion: 1;
  id: string;
  rank: number;
  name: string;
  kind: OpportunityKind;
  type: OpportunityType;
  organizer: string;
  issuer?: string;
  category: OpportunityCategory[];
  targetRoles: string[];
  relatedSkills: string[];
  eligibility: string | null;
  eligibleBatches?: string[];
  eligibleBranches?: string[];
  genderRestricted?: 'women_only' | 'none';
  eligibilityNotes?: string;
  checkedBy?: string;
  checkedOn?: string;
  level?: CertificationLevel;
  scope?: EventScope;
  mode?: DeliveryMode;
  duration: string;
  typicalWindow: string;
  applicationProcess: string;
  selectionProcess: string;
  benefits: string[];
  prerequisites: string;
  estimatedPreparationHours?: number;
  estimatedPreparationTime: string;
  examFormat?: string;
  cost?: string;
  validity?: string;
  officialUrl: string;
  syllabusUrl?: string;
  resumeValue: ValueImpact;
  evidenceValue: ValueImpact;
  portfolioValue: ValueImpact;
  skillsDemonstrated: string[];
  preparationChecklist: string[];
  projectOutcomeExpectations: string;
  resumePresentationTemplate: string;
  relatedProjects: string[];
  recommendedOrder: number;
  suitabilityNotes: string;
  confidence: ConfidenceLevel;
  lastVerifiedAt: string;
  sourceUrl: string | null;

  // ── Provenance & Freshness Model (Stage 1 - Optional in Raw) ──
  lastVerified?: string | null;
  verificationStatus?: VerificationStatus;
  recurrence?: OpportunityRecurrence;
  datesChangeYearly?: boolean;
  feeWaiverNote?: string | null;
  nextWindowNote?: string | null;

  releaseTier: ReleaseTier;
  whatItIs: string;
  whoShouldTakeIt: string;
  whatItProves: string;
  examDetails?: string;
  preparationPath?: string[];
  applicationTips?: string[];
  commonMistakes?: string[];
  contributionExpectations?: string;
  teamSize?: string;
  costInr?: string;
  studentDiscountNote?: string;
  isIndianFlagship?: boolean;
  ppoOffered?: string;
  stipendAmount?: string;
  directPortalUrl?: string;

  // ── Schema 2.0 Rich Extensions ──
  trust?: TrustLevel;
  flags?: OpportunityFlag[];
  branches?: EngineeringBranch[];
  feeDisplay?: FeeDisplay;
  rewardDisplay?: RewardDisplay;
  stipendDisplay?: StipendDisplay;
  studentAid?: StudentAidInfo;
  windows?: OpportunityWindow[];
  richDetails?: OpportunityRichDetails;
  editorialScore?: {
    signal: number;
    competition: 'low' | 'medium' | 'high';
    effortWeeks?: [number, number];
    note?: string;
  };
  verification?: {
    status: TrustLevel;
    lastChecked: string;
    basis: string;
    notes?: string;
  };
}

export interface OpportunityRecord extends RawOpportunityRecord {
  // Enforced non-optional fields post-migration
  lastVerified: string | null;
  verificationStatus: VerificationStatus;
  recurrence: OpportunityRecurrence;
  datesChangeYearly: boolean;
  feeWaiverNote: string | null;
  nextWindowNote: string | null;
}

// ── Schema 2.0 Types & Flags ──

export type TrustLevel =
  | 'verified_official'
  | 'verified_multi_source'
  | 'reported_single_source'
  | 'unverified_recurring';

export type OpportunityFlag =
  | 'open_now'
  | 'deadline_soon'
  | 'free'
  | 'paid_stipend'
  | 'hiring_pipeline'
  | 'best_value'
  | 'hidden_gem'
  | 'changed_2026'
  | 'closed_this_year'
  | 'branch_edge_ece'
  | 'branch_edge_mech'
  | 'branch_edge_noncs'
  | 'start_now'
  | 'evidence_builder'
  | 'hands_on'
  | 'high_cost'
  | 'coursework_only'
  | 'college_route'
  | 'women_track'
  | 'hr_filter_signal'
  | 'core_industry';

export type EngineeringBranch =
  | 'ALL'
  | 'CSE'
  | 'IT'
  | 'ECE'
  | 'EEE'
  | 'MECH'
  | 'CIVIL';

export interface FeeDisplay {
  usd: number | null;
  inrOfficial?: number | null;
  inr_official?: number | null;
  priceConfidence?: 'verified' | 'reported' | 'tier_inferred' | 'unknown';
  note?: string;
}

export interface RewardDisplay {
  headline?: string;
  note?: string;
  confidence?: 'verified' | 'reported' | 'conflicting' | 'low' | 'medium' | 'unknown';
}

export interface StipendDisplay {
  headline?: string;
  note?: string;
  confidence?: 'verified' | 'reported' | 'low' | 'unknown';
}

export interface StudentAidInfo {
  available: boolean;
  summary: string | null;
  steps: string[];
}

export interface OpportunityWindow {
  label: string;
  opens?: string | null;
  closes?: string | null;
  status:
    | 'open'
    | 'open_now'
    | 'closing_soon'
    | 'closed'
    | 'expected'
    | 'upcoming'
    | 'upcoming_for_shortlisted'
    | 'exams_in_progress'
    | 'in_progress'
    | 'check_official'
    | 'info'
    | 'past';
  confidence?: 'high' | 'medium' | 'low';
  date?: string | null;
}

export interface OfficialSourceCitation {
  title: string;
  url: string;
  type: 'official' | 'secondary';
  retrieved: string;
  supports: string[];
}

export interface OpportunityRichEvidence {
  attach?: string[];
  lineTemplate?: string;
  line_template?: string;
}

export interface OpportunityRichDetails {
  overview?: string;
  whatItCovers?: string[];
  what_it_covers?: string[];
  format?: Record<string, any>;
  costBreakdown?: Array<{ item: string; usd?: number; inr?: number; note?: string }>;
  cost_breakdown?: Array<{ item: string; usd?: number; inr?: number; note?: string }>;
  validityRenewal?: string | null;
  validity_renewal?: string | null;
  prerequisites?: string;
  eligibility?: string;
  howToApply?: string[];
  how_to_apply?: string[];
  timeline?: OpportunityWindow[];
  studentAidSteps?: string[];
  student_aid_steps?: string[];
  resumeEvidence?: OpportunityRichEvidence;
  resume_evidence?: OpportunityRichEvidence;
  pitfalls?: string[];
  alternatives?: string[];
  sources?: OfficialSourceCitation[];
}

/** Market close on USD_TO_INR_DATE. Every rupee amount worked out from a dollar fee uses this one number. */
export const USD_TO_INR_EXCHANGE_RATE = 93.5;
export const USD_TO_INR_DATE = '31 Dec 2026';

export function formatComputedInr(usd: number | null, inrOfficial?: number | null): string {
  if (inrOfficial != null && inrOfficial > 0) {
    return `₹${inrOfficial.toLocaleString('en-IN')}`;
  }
  if (usd != null && usd > 0) {
    const computed = Math.round(usd * USD_TO_INR_EXCHANGE_RATE);
    return `~₹${computed.toLocaleString('en-IN')} ($${usd})`;
  }
  // 0 means the issuer says it is free; null means we do not know the fee.
  return usd === 0 ? 'Free' : 'Fee not published here';
}

// ── Opportunity Plan & Recommendation Models ──

export type OpportunityPlanStatus = 'interested' | 'in_progress' | 'completed' | 'not_relevant';
export type OpportunityPlanTimeline = '30_day' | '60_day' | '90_day' | 'later';

export interface OpportunityPlanItem {
  opportunityId: string;
  status: OpportunityPlanStatus;
  targetTimeline: OpportunityPlanTimeline;
  priority: 'high' | 'medium' | 'low';
  reasonForRecommendation: string;
  evidenceCreated: string;
  resumeImprovementSupported: string;
  estimatedEffort: string;
  completionCondition: string;
  notes?: string;
  addedAt: string;
  updatedAt: string;
}

export interface RecommendationPathStep {
  opportunityId: string;
  order: number;
  whyRelevant: string;
  evidenceCreated: string;
  supportedGap: string;
  doNotPursueYetWarning?: string;
}

export interface RoleRecommendationPath {
  roleId: string;
  roleDisplayName: string;
  targetDomain: string;
  summary: string;
  recommendedOpportunityIds: string[];
  pathSteps: RecommendationPathStep[];
}

export interface OpportunityFilterState {
  searchQuery: string;
  targetRole: string;
  category: string;
  type: string;
  level: string;
  budget: string;
  timeAvailable: string;
  mode: string;
  scope: string;
  resumeValue: string;
  evidenceValue: string;
  confidence: string;
  releaseTier: string;
  issuer: string;
  teamSize: string;
  eligibility: string;
  showOnlyTop30: boolean;
  branch?: string;
  trustLevel?: string;
  flag?: string;
}
