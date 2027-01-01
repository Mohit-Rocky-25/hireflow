// ============================================================
// Pathways Architecture — Canonical Schemas & Data Contracts
// Pure TypeScript types adhering to Constitution Parts B & D
// ============================================================

export type SourceKind = 'official' | 'company-published';
export type PublisherType = 'company' | 'government';
export type ExtractedBy = 'ai' | 'human';

/**
 * Universal Evidence Reference (Constitution B4/H3)
 */
export interface EvidenceRef {
  rowId: string;
  subjectId: string;
  field: string;
  value: string | number | boolean | string[] | number[];
  unit?: string;
  sourceKind: SourceKind;
  publisherType: PublisherType;
  url: string;
  retrievedAt: string; // ISO 8601
  snippet: string;     // At most 15 words exact page snippet
  extractedBy: ExtractedBy;
}

/**
 * Government Rule Ledger Row (Income Tax, EPF, Labour Codes)
 */
export interface RuleRow extends EvidenceRef {
  publisherType: 'government';
  taxYearLabel?: string;
  effectiveDate?: string;
}

/** How an engine reached its result. */
export interface EngineTrace {
  engine: 'offer';
  engineVersion: string;
  asOf: string; // YYYY-MM-DD
  inputsUsed: string[];
  rulesApplied: string[];
  evidenceRefs: string[];
  assumptionsUsed: Array<{ id: string; status: 'draft' | 'reviewed' }>;
  unknowns: string[];
}

/**
 * Offer Evaluator Schemas (Constitution C7)
 */
export type TaxRegime = 'new' | 'old';
export type PfContributionMode = 'actual_basic' | 'statutory_ceiling' | 'none';

export interface OfferInput {
  // Budget 3 (Step 1)
  fixedAnnual: number;
  variableAnnualTarget: number;
  joiningBonus: number;

  // Step 2 (From offer letter)
  basicMonthly?: number;
  hraMonthly?: number;
  specialMonthly?: number;
  employerPfInsideFixed?: boolean;
  employerPfAnnual?: number;
  gratuityInsideFixed?: boolean;
  gratuityAnnual?: number;
  insuranceAnnual?: number;
  otherEmployerPaidAnnual?: number;

  // Step 3 (Contract terms)
  bondMonths?: number;
  bondAmount?: number;
  bondProRata?: boolean;
  clawbackMonths?: number;
  clawbackPercent?: number;
  noticePeriodDays?: number;
  joiningMonth?: number; // 1 (April) to 12 (March)
  taxRegime?: TaxRegime;
  oldRegimeTotalDeductions?: number;
  pfMode?: PfContributionMode;
  professionalTaxAnnual?: number;
  otherMonthlyDeductions?: number;

  // ESOP
  esopGrantValue?: number;
  esopUnits?: number;
  esopVestingPreset?: '4yr_1yr_cliff' | 'custom';
  esopCustomVestingSchedule?: number[]; // percentages per year
  esopValuationMultiples?: number[];    // e.g. [1, 2, 5]
}

export interface MonthlyInHandScenario {
  variablePayoutPercent: number; // 0, 50, 100
  grossCashMonthly: number;
  employeePfMonthly: number;
  professionalTaxMonthly: number;
  incomeTaxMonthly: number;
  otherDeductionsMonthly: number;
  netInHandMonthly: number;
}

export interface ExposureDataPoint {
  month: number;
  bondExposure: number;
  clawbackExposure: number;
  noticeExposure: number;
  totalAtStake: number;
  exposurePercentOfYearOneCash: number;
}

export interface OfferRedFlag {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  description: string;
  thresholdUsed: string;
  suggestedHrQuestion: string;
}

export interface OfferResult {
  // Pay Breakdown
  totalCtcAnnual: number;
  fixedAnnual: number;
  grossCashAnnual: number;
  employerBenefitsAnnual: {
    employerPf: number;
    gratuityProvision: number;
    insurance: number;
    otherBenefits: number;
    total: number;
  };

  // Monthly In-Hand
  scenarios: {
    zeroVariable: MonthlyInHandScenario;
    fiftyVariable: MonthlyInHandScenario;
    hundredVariable: MonthlyInHandScenario;
  };

  // First Financial Year Projection
  firstFinancialYear: {
    joiningMonth: number;
    monthsInFirstFy: number;
    partialGrossEarned: number;
    partialTaxEstimate: number;
    partialNetInHand: number;
    fullYearTaxEquivalent: number;
    taxReliefRuleApplied?: string;
  };

  // Exit Exposure Timeline (Months 0-36)
  exposureTimeline: ExposureDataPoint[];

  // ESOP Schedule
  esopProjection?: {
    totalUnits: number;
    cliffMonths: number;
    schedule: Array<{ month: number; vestedPercent: number; vestedUnits: number }>;
    scenarios: Array<{ multiplier: number; estimatedValue: number }>;
  };

  // Red Flags & HR Questions
  redFlags: OfferRedFlag[];
  questionsForHr: string[];

  trace: EngineTrace;
}
