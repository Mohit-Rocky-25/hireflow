// ============================================================
// HireFlow ATS — parsers and helpers shared by the live V5 engine
// ============================================================
// The old hybrid analyzer (analyzeResume / analyzeDeterministic / scoreAggregator /
// /api/ats/analyze) was retired: V5 `runAtsEngine` is the only scoring authority.

export * from './types';
export * from './parseResume';
export * from './parseJD';
export * from './matchSkills';
export * from './evidenceScorer';
export * from './formatAuditor';
export * from './fileExtractor';

/**
 * Primary authoritative deterministic ATS scoring entry point.
 */
export { runAtsEngine } from '../../features/ats/engine';
export type { AtsEngineResult, TargetTierId, ExperienceLevelId } from '../../features/ats/engine/types';
