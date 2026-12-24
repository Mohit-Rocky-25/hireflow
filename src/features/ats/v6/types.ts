// ============================================================
// ATS Resume Roaster V6 — report contract
// Every scan produces one RoasterReportV6. The screens, the PDF / Word / Markdown downloads and
// TalentLens read only this object, so a number is the same everywhere it appears.
// ============================================================

import type { ReqTag } from '../engine/jdTagger';
import type { EligibilityCheck } from '../engine/eligibilityExtractor';
import type { ApplicationGuidance, LearningPathResult } from '../engine/types';

export type { ReqTag } from '../engine/jdTagger';
export type { EligibilityCheck, EligibilityKind } from '../engine/eligibilityExtractor';

export type EvidenceLevel = 'work' | 'project' | 'listed' | 'missing' | 'contradicted';
export type Grade = 'A' | 'B' | 'C' | 'D';
/** Tags that are scored. Eligibility is checked separately; context never becomes a row. */
export type ScoredTag = Exclude<ReqTag, 'eligibility' | 'context'>;

export interface RequirementAdvice {
  kind: 'implied' | 'transferable';
  text: string;
}

export interface RequirementRow {
  /** Stable id: tag + sorted skill ids. */
  id: string;
  tag: ScoredTag;
  /** The job post's words, verbatim. */
  jdQuote: string;
  /** Taxonomy ids; more than one means an OR group written in the post. */
  skillIds: string[];
  /** The skill the post names (the best OR member when one is satisfied). */
  label: string;
  /** Shown for completeness but left out of Fit (soft skills a resume line cannot show fairly). */
  notScored?: boolean;
  /** Display names of every option in an OR group, in post order; absent for a single skill. */
  options?: string[];
  level: EvidenceLevel;
  /** Project rows: how much real work the project shows, 0 to 4. Absent when it could not be read. */
  projectDepth?: number;
  /** Verbatim resume line backing the level; null when missing. */
  resumeQuote: string | null;
  source: 'rules' | 'ai_verified';
  /** The requirement itself was read by the AI: HireFlow's own skill list has no entry for it. */
  aiRequirement?: boolean;
  /** The line shows this without naming it, so it earns project-level credit wherever it was done. */
  otherWords?: boolean;
  /** The level could reasonably be one step different (AI wording only, semantic match, ambiguous negation). */
  unsure: boolean;
  advice: RequirementAdvice[];
  fix: string | null;
  /** Listed only, and past the resume's listed-only allowance: earns no Fit credit. */
  listedUncounted?: boolean;
}

export interface ScoreWithRange {
  /** 0-100 integer. */
  value: number;
  low: number;
  high: number;
}

export interface QualityCheck {
  id:
    | 'contact'
    | 'sections'
    | 'extractable'
    | 'layout'
    | 'length'
    | 'action_verbs'
    | 'measured_results'
    | 'project_substance'
    | 'skills_used'
    | 'boilerplate';
  label: string;
  /** 0 to 1. Pass/fail checks are 0 or 1; ratio checks are the ratio itself. */
  score: number;
  kind: 'pass_fail' | 'ratio';
  detail: string;
  examples: string[];
}

export interface FixFirstItemV6 {
  rule: 'eligibility_check' | 'name_it' | 'use_it' | 'build_it' | 'quality';
  text: string;
  rowId?: string;
}

export interface RoasterReportV6 {
  modelVersion: string;
  /** False until parameters fitted to human screeners ship. The report says "provisional". */
  calibrated: boolean;
  fit: ScoreWithRange & {
    grade: Grade;
    notEligible: boolean;
    /**
     * True when HireFlow cannot read enough of this post to score it honestly (an unsupported field,
     * too little evidence, or a post that mostly names skills HireFlow does not know). The screens and
     * downloads then show "Not scored" instead of the number, and guidance is "Insufficient evidence to
     * evaluate". value / grade are still computed (for audits) but must not be shown as a verdict.
     */
    withheld: boolean;
    withheldReason: string | null;
  };
  /** What to do next, from the grade. The evidence layer's "Insufficient evidence to evaluate" is kept. */
  guidance: ApplicationGuidance;
  quality: ScoreWithRange;
  counts: Record<ScoredTag, Record<EvidenceLevel, number>>;
  eligibility: EligibilityCheck[];
  requirements: RequirementRow[];
  qualityChecks: QualityCheck[];
  fixFirst: FixFirstItemV6[];
  /** Mass campus post or standard post (engine/jdKind.ts). */
  jdKind?: 'mass_campus' | 'standard';
  /** One-line plain summary, e.g. "Shows 7 of 10 Required items, 5 in work or projects." */
  summary: string;
  learning: LearningPathResult;
  readMode: 'rules' | 'rules_plus_ai';
  jdCoverage: { linesRead: number; linesTagged: number };
  /** True when the post had no section headings, so every skill line was treated as Required. */
  jdUnsectioned: boolean;
  /** Tool-shaped skills on Required / Preferred lines that HireFlow cannot score (shown, never scored). */
  unrecognized: import('./unrecognized').UnrecognizedTerm[];
  /** Resume lines that repeat the job post word for word: not counted as evidence. */
  copiedLines?: string[];
  /** Listed-only cap applied to this resume (factor 1 = no cap). */
  listedCap?: import('./score').ListedCap;
  limits: string[];
}
