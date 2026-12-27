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

export type EvidenceLevel = 'work' | 'project' | 'listed' | 'learning' | 'missing' | 'contradicted';
export type Grade = 'A' | 'B' | 'C' | 'D';
/** Tags that are scored. Eligibility is checked separately; context never becomes a row. */
export type ScoredTag = Exclude<ReqTag, 'eligibility' | 'context'>;

export interface RequirementAdvice {
  kind: 'implied' | 'transferable';
  text: string;
}

/** A line that shows a skill without naming it: the person says whether it does. */
export interface UseQuestion {
  key: string;
  skill: string;
  line: string;
  text: string;
  fallback: { level: EvidenceLevel; quote: string | null; depth?: number };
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
  /** A choice: the entry the level belongs to, and the post's word for each entry. */
  shownId?: string;
  optionNames?: Record<string, string>;
  /** The post asks for a certificate and the resume says it was passed: full credit (owner decision, 27 Dec 2026). */
  held?: boolean;
  level: EvidenceLevel;
  /** Project rows: how much real work the project shows, 0 to 4. Absent when it could not be read. */
  projectDepth?: number;
  /** The kind of experience the quoted line belongs to, and the most credit it can earn (config/experienceRules.ts). */
  experience?: import('../../../config/experienceRules').ExperienceType;
  creditCap?: number;
  /** The quoted line names the skill and not what the person did with it ("Involved in …"). */
  nearWork?: boolean;
  /** Verbatim resume line backing the level; null when missing. */
  resumeQuote: string | null;
  /** What the quoted line names, when that is another skill which counts for this one (PyTorch for Python). */
  through?: string;
  source: 'rules' | 'ai_verified';
  /** The requirement itself was read by the AI: HireFlow's own skill list has no entry for it. */
  aiRequirement?: boolean;
  /** The line shows this without naming it, so it earns project-level credit wherever it was done. */
  otherWords?: boolean;
  /** Used only for the score range (one step either way); never shown as a word. */
  unsure: boolean;
  /** An open Yes / No question about the quoted line. */
  ask?: UseQuestion;
  /** The person said Yes to it. */
  confirmed?: boolean;
  advice: RequirementAdvice[];
  fix: string | null;
  /** Listed only, and past the resume's listed-only allowance: earns only the small credit of a skill still being learned. */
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
    | 'clear_bullets'
    | 'measured_results'
    | 'project_substance'
    | 'skills_used'
    | 'boilerplate'
    /** Shown only when a word is misspelled, and never part of the score. */
    | 'spelling';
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
  /** The post is for people starting out, so the fresher values were used (params.ts). */
  fresherRole?: boolean;
  /** Years the post asks for and the resume shows, by kind of experience. Null when the post asks for none. */
  experience?: import('./yearsCheck').YearsResult | null;
  requirements: RequirementRow[];
  qualityChecks: QualityCheck[];
  fixFirst: FixFirstItemV6[];
  /** The post is a computer science job, so the CS rules were used (csPost.ts, named.ts). */
  computerScience?: boolean;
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
  /** Required and Preferred lines no skill was read from: shown with the closest resume line, never scored. */
  uncheckedAsks?: import('./unrecognized').UncheckedAsk[];
  /** Resume lines that repeat the job post word for word: not counted as evidence. */
  copiedLines?: string[];
  /** Listed-only cap applied to this resume (factor 1 = no cap). */
  listedCap?: import('./score').ListedCap;
  /** Every open question about this resume, most useful first. */
  questions?: UseQuestion[];
  limits: string[];
  /** The first line a recruiter reads under each job and project, and what to move up (shown, not scored). */
  firstLook?: import('./firstLook').FirstLookEntry[];
  /** Terms the post states beyond skills and eligibility: joining, shifts, travel (shown, not scored). */
  postTerms?: import('./postTerms').PostTerm[];
}
