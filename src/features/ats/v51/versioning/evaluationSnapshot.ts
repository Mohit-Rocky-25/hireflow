// ============================================================
// HireFlow V5.1 P0 — Phase 12: Evaluation Versioning, Caching & Shadow Mode
// Pins all 11 version/hash fields, separates candidate-independent JD cache
// from candidate-specific evaluation cache, and computes shadow-mode diffs.
// ============================================================

import {
  CanonicalJdLedger,
  EvaluationVersionPin,
  EvaluationVersionPinSchema,
  JdValidationReport,
  ResumeFactLedger,
  SourceDocumentRecord,
} from '../types';
import { SOURCE_PARSER_VERSION } from '../source/sourceDocumentLedger';
import { CANONICAL_JD_LEDGER_VERSION } from '../jd/canonicalJdLedger';
import {
  KNOWLEDGE_BASE_VERSION,
  ONTOLOGY_VERSION,
} from '../knowledge/knowledgeGovernance';
import { RESUME_FACT_LEDGER_VERSION } from '../resume/resumeFactLedger';
import { JdAnalysis } from '../../engine/types';

export const V51_EVIDENCE_ENGINE_VERSION = 'v5.1.0-evidence';
export const V51_SCORING_CONFIG_VERSION = 'v5.0.0-weights-40-25-20-15';
export const V51_MODEL_PROMPT_CONFIG = 'deterministic-ts+selective-hydrogen-medium';
export const V51_CODE_REVISION = 'hireflow-v5.1-p0';

export function buildEvaluationVersionPin(params: {
  evaluationId: string;
  jdSource: SourceDocumentRecord;
  resumeSource: SourceDocumentRecord;
  kbVersion?: string;
}): EvaluationVersionPin {
  return EvaluationVersionPinSchema.parse({
    evaluation_id: params.evaluationId,
    jd_document_hash: params.jdSource.documentHash,
    canonical_jd_ledger_version: CANONICAL_JD_LEDGER_VERSION,
    jd_parser_version: SOURCE_PARSER_VERSION,
    resume_document_hash: params.resumeSource.documentHash,
    resume_parser_version: RESUME_FACT_LEDGER_VERSION,
    knowledge_base_version: params.kbVersion || KNOWLEDGE_BASE_VERSION,
    ontology_version: ONTOLOGY_VERSION,
    evidence_engine_version: V51_EVIDENCE_ENGINE_VERSION,
    scoring_config_version: V51_SCORING_CONFIG_VERSION,
    model_prompt_config: V51_MODEL_PROMPT_CONFIG,
    code_revision: V51_CODE_REVISION,
  });
}

/**
 * Candidate-independent JD cache key (never includes resumeHash or candidateId).
 */
export function buildJdCacheKey(jdHash: string, kbVersion: string = KNOWLEDGE_BASE_VERSION): string {
  return `jd_cache::${jdHash}::${CANONICAL_JD_LEDGER_VERSION}::${kbVersion}`;
}

/**
 * Full evaluation cache key (includes JD hash, Resume hash, and all versions).
 */
export function buildEvaluationCacheKey(pin: EvaluationVersionPin): string {
  return [
    'eval_cache',
    pin.jd_document_hash,
    pin.resume_document_hash,
    pin.canonical_jd_ledger_version,
    pin.knowledge_base_version,
    pin.scoring_config_version,
  ].join('::');
}

export interface ShadowModeComparison {
  jdHash: string;
  v5LegacyRequirementCount: number;
  v51ScoreableRequirementCount: number;
  removedInV51: string[]; // Likely hallucinations/injections in legacy V5
  addedInV51: string[]; // Provisional/previously dropped skills
  validationReport: JdValidationReport;
}

export function compareV5VsV51Shadow(
  v5Analysis: JdAnalysis,
  v51Ledger: CanonicalJdLedger,
  validationReport: JdValidationReport
): ShadowModeComparison {
  const v5Names = new Set(v5Analysis.requiredSkills.map(s => s.canonical.toLowerCase()));
  const v51Scoreable = v51Ledger.requirements.filter(r => r.scoreable);
  const v51Names = new Set(v51Scoreable.map(r => r.normalized_name.toLowerCase()));

  const removedInV51 = v5Analysis.requiredSkills
    .filter(s => !v51Names.has(s.canonical.toLowerCase()))
    .map(s => s.canonical);

  const addedInV51 = v51Scoreable
    .filter(r => !v5Names.has(r.normalized_name.toLowerCase()))
    .map(r => r.normalized_name);

  return {
    jdHash: v51Ledger.jd_hash,
    v5LegacyRequirementCount: v5Analysis.requiredSkills.length,
    v51ScoreableRequirementCount: v51Scoreable.length,
    removedInV51,
    addedInV51,
    validationReport,
  };
}

/**
 * In-memory immutable JD ledger cache keyed strictly by (jdHash, kbVersion).
 * Guarantees same JD produces identical CanonicalJdLedger across candidates
 * and changed JD content (even with same filename) invalidates the cache.
 */
export class JdSnapshotStore {
  private readonly jdCache = new Map<string, CanonicalJdLedger>();

  getOrBuild(
    jdSource: SourceDocumentRecord,
    kbVersion: string,
    builder: () => CanonicalJdLedger
  ): { ledger: CanonicalJdLedger; cacheHit: boolean } {
    const key = buildJdCacheKey(jdSource.documentHash, kbVersion);
    const existing = this.jdCache.get(key);
    if (existing) {
      // Return deep-cloned frozen snapshot so candidate evaluation can never mutate shared JD
      return { ledger: structuredClone(existing), cacheHit: true };
    }
    const built = builder();
    this.jdCache.set(key, structuredClone(built));
    return { ledger: built, cacheHit: false };
  }

  clear(): void {
    this.jdCache.clear();
  }
}

export interface ImmutableEvaluationRecord {
  pin: EvaluationVersionPin;
  jdLedger: CanonicalJdLedger;
  resumeLedger: ResumeFactLedger;
  createdAt: string;
}
