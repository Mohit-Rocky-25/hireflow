// ============================================================
// HireFlow Suite — Career Trajectory Integration Engine (Stage 7.4)
// Bridges candidate scan / profile to the Career Path Hub,
// computes market tier positioning (Tier C -> B -> A -> S),
// identifies cross-tier gaps, and maps actionable bridge briefs.
// ============================================================

import { CandidateProfile, EvidenceLevel } from '../profile/types';
import marketTiersData from '../../../data/ats/market-tiers.json';

export interface CandidateTierStatus {
  currentTier: 'Tier C' | 'Tier B' | 'Tier A' | 'Tier S';
  currentTierDisplayName: string;
  nextTier: 'Tier B' | 'Tier A' | 'Tier S' | 'Peak';
  nextTierDisplayName: string;
  yearsExp: number;
  readinessScore: number; // 0-100 towards next tier
  tierGaps: string[];
  keyStrengths: string[];
  recommendedBriefIds: string[];
  summaryStatement: string;
}

const TIER_ORDER: Array<'Tier C' | 'Tier B' | 'Tier A' | 'Tier S'> = [
  'Tier C',
  'Tier B',
  'Tier A',
  'Tier S',
];

const TIER_NAMES: Record<string, string> = {
  'Tier S': 'Tier S — Elite Product & Quant (FAANG / High-Scale)',
  'Tier A': 'Tier A — Scale-Ups & Unicorns (Razorpay, Swiggy, CRED)',
  'Tier B': 'Tier B — Mid-Market & Growth Tech',
  'Tier C': 'Tier C — Early Career & IT Services',
  Peak: 'Principal & Distinguished Architecture Bar',
};

/**
 * Computes candidate market tier status and next tier promotion requirements.
 *
 * Returns `null` when there is no parsed profile: we never invent a tier,
 * readiness score or gap list for a candidate we know nothing about (P-1).
 */
export function resolveCandidateTierStatus(
  profile: CandidateProfile | null | undefined
): CandidateTierStatus | null {
  if (!profile) return null;
  return computeCandidateTierStatus(profile);
}

/**
 * @deprecated Use `resolveCandidateTierStatus`, which returns `null` when no
 * profile exists. Kept for existing callers that expect a non-null object:
 * with no profile it now returns an EMPTY status (no invented gaps, briefs
 * or readiness score) instead of fabricated defaults.
 */
export function getCandidateTierStatus(profile: CandidateProfile | null): CandidateTierStatus {
  return resolveCandidateTierStatus(profile) ?? emptyTierStatus();
}

/** Honest no-profile placeholder: nothing is known, so nothing is claimed. */
export function emptyTierStatus(): CandidateTierStatus {
  return {
    currentTier: 'Tier C',
    currentTierDisplayName: 'Not assessed — add your resume to see positioning',
    nextTier: 'Tier B',
    nextTierDisplayName: 'Not assessed',
    yearsExp: 0,
    readinessScore: 0,
    tierGaps: [],
    keyStrengths: [],
    recommendedBriefIds: [],
    summaryStatement: 'Add your resume to see positioning.',
  };
}

function computeCandidateTierStatus(profile: CandidateProfile): CandidateTierStatus {
  const skills = profile.skills || [];
  const yearsExp = profile.yearsExperience || 0;
  const projects = profile.projects || [];

  // Skill analysis
  const skillNames = skills.map((s) => s.displayName.toLowerCase());
  const highEvidenceSkills = skills.filter((s) => s.evidenceLevel >= 3);
  const hasScaleMetrics = projects.some((p) => p.hasMetric);
  const hasRepoLinks = projects.some((p) => (p.links || []).length > 0);

  // Core domain flags
  const hasDistSystems = skillNames.some((s) =>
    ['kafka', 'redis', 'distributed systems', 'system design', 'cassandra', 'microservices'].includes(s)
  );
  const hasCloudDevOps = skillNames.some((s) =>
    ['docker', 'kubernetes', 'aws', 'ci/cd', 'terraform'].includes(s)
  );
  const hasStrongDSA = skillNames.some((s) =>
    ['dsa', 'data structures', 'algorithms', 'competitive programming', 'leetcode'].includes(s)
  );
  const hasCoreBackend = skillNames.some((s) =>
    ['java', 'go', 'golang', 'python', 'nodejs', 'node.js', 'c++'].includes(s)
  );

  // Deterministic Tier Classification
  let currentTier: 'Tier C' | 'Tier B' | 'Tier A' | 'Tier S' = 'Tier C';

  if (hasDistSystems && hasScaleMetrics && hasStrongDSA && highEvidenceSkills.length >= 4) {
    currentTier = 'Tier S';
  } else if ((hasDistSystems || hasCloudDevOps) && hasCoreBackend && (hasScaleMetrics || highEvidenceSkills.length >= 2)) {
    currentTier = 'Tier A';
  } else if (hasCoreBackend || skillNames.length >= 4) {
    currentTier = 'Tier B';
  } else {
    currentTier = 'Tier C';
  }

  // Next Tier calculation
  const currentIdx = TIER_ORDER.indexOf(currentTier);
  const nextTier = (currentIdx < TIER_ORDER.length - 1 ? TIER_ORDER[currentIdx + 1] : 'Peak') as
    | 'Tier B'
    | 'Tier A'
    | 'Tier S'
    | 'Peak';

  // Identify specific gaps for the next tier
  const tierGaps: string[] = [];
  const recommendedBriefIds: string[] = [];

  if (nextTier === 'Tier B') {
    if (!hasCoreBackend) tierGaps.push('Production Backend Language (Go / Java / Python)');
    if (!skillNames.includes('postgresql') && !skillNames.includes('sql'))
      tierGaps.push('Relational Database Schema Design (PostgreSQL / SQL)');
    if (!skillNames.includes('git')) tierGaps.push('Git Version Control & CI Workflow');
    recommendedBriefIds.push('brief-fullstack-crm', 'brief-financial-ledger');
  } else if (nextTier === 'Tier A') {
    if (!hasDistSystems) tierGaps.push('Distributed Caching & In-Memory Stores (Redis / Memcached)');
    if (!hasCloudDevOps) tierGaps.push('Containerization & Reproducible Environments (Docker)');
    if (!hasScaleMetrics) tierGaps.push('Verbatim Scale & Latency Metrics in Resume Bullets');
    recommendedBriefIds.push('brief-distributed-rate-limiter', 'brief-idempotent-payments');
  } else if (nextTier === 'Tier S') {
    if (!hasStrongDSA) tierGaps.push('Algorithmic Concurrency & Deep DSA Benchmarks');
    if (!skillNames.includes('kafka')) tierGaps.push('High-Throughput Event Streaming (Kafka / Partitioning)');
    if (!hasRepoLinks) tierGaps.push('Verifiable Open-Source or High-Coverage Repository Citations');
    recommendedBriefIds.push('brief-distributed-wal', 'brief-high-throughput-cdc');
  }

  if (tierGaps.length === 0) {
    tierGaps.push('Technical Leadership & Architectural Decision Records (ADRs)');
    recommendedBriefIds.push('brief-distributed-wal');
  }

  // Readiness calculation (0-100)
  const baseScore = currentIdx * 25 + 20;
  const gapPenalty = tierGaps.length * 10;
  const metricsBonus = hasScaleMetrics ? 15 : 0;
  const readinessScore = Math.max(15, Math.min(95, baseScore - gapPenalty + metricsBonus));

  const keyStrengths = highEvidenceSkills.map((s) => s.displayName).slice(0, 4);

  const summaryStatement =
    currentTier === 'Tier S'
      ? `Positioned at ${TIER_NAMES[currentTier]}. Target elite engineering staff bars by publishing benchmarks and architectural post-mortems.`
      : `Currently positioned at ${TIER_NAMES[currentTier]}. Crossing into ${TIER_NAMES[nextTier]} requires closing ${tierGaps.length} critical competency gaps.`;

  return {
    currentTier,
    currentTierDisplayName: TIER_NAMES[currentTier],
    nextTier,
    nextTierDisplayName: TIER_NAMES[nextTier],
    yearsExp,
    readinessScore,
    tierGaps,
    keyStrengths,
    recommendedBriefIds,
    summaryStatement,
  };
}
