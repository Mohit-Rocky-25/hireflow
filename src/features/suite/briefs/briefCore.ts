// ============================================================
// HireFlow Suite — Project Briefs v3 Types, Evidence Logic & Set-Cover Bundler
// Decision Group: "What do I build or fix?" (/tools/build-briefs)
// Types and logic only. The catalogue itself is imported by bundleBriefs.ts (full)
// and briefIndex.ts (list fields), so the Build Briefs page stays fast.
// ============================================================

export type BriefDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type BriefTier = 'foundation' | 'core' | 'signature';
export type EvidenceLevel = 'anchored-demand-backed' | 'anchored';

export type SourceLinkType =
  | 'official-docs'
  | 'project-repo'
  | 'paper'
  | 'spec-rfc'
  | 'engineering-blog'
  | 'course';

export interface SourceLink {
  title: string;
  url: string;
  publisher: string;
  type: SourceLinkType;
  checkedAt: string; // ISO YYYY-MM-DD when fetched
  httpStatus: number; // actual HTTP status received
}

export interface RealWorldAnchor {
  system: string;
  howThisMirrorsIt: string;
  sources: SourceLink[];
}

/** A real, existing open-source project that does something similar to the brief. */
export interface SimilarProject {
  name: string;
  url: string;
  description: string;
  checkedAt: string;
  httpStatus: number;
}

export interface ConceptReference {
  concept: string;
  sources: SourceLink[];
}

export interface InterviewConcept {
  concept: string;
  whereYouMeetIt: string; // milestone id, e.g. "m1"
}

export interface HumanReview {
  name: string;
  role: string;
  date: string;
  note?: string;
}

export interface ReferenceBuild {
  url: string;
  author: string;
  checkedAt: string;
}

export interface BriefProvenance {
  draftedWith: 'ai-assisted' | 'human';
  method: 'HireFlow Brief Method v3';
  gateResults: Record<'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6', 'pass' | 'fail'>;
  lastChecked: string;
  humanReviews: HumanReview[];
  referenceBuilds: ReferenceBuild[];
}

export interface BriefDemandEntry {
  /** Live-verified roles asking for at least one of the brief's specific skills. */
  liveRoleCount: number;
  employerCount: number;
  topMatchedSkills: string[];
  /** Live-verified roles per specific skill. */
  skillRoleCounts?: Record<string, number>;
  /** Languages, clouds and broad areas: shown, never counted. */
  generalSkills?: string[];
  computedAt: string;
}

export interface BriefTrackDefinition {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

/** Canonical engineering tracks (single source of truth for v3 catalogue & UI). */
export const BRIEF_TRACKS: readonly BriefTrackDefinition[] = [
  { id: 'backend-distributed', label: 'Backend & Distributed Systems', shortLabel: 'Backend', description: 'APIs, queues, caches, consensus, and resilient services.' },
  { id: 'cloud-devops', label: 'Cloud, DevOps & Platform', shortLabel: 'Cloud & DevOps', description: 'Containers, Kubernetes, CI/CD, IaC, and deployment tooling.' },
  { id: 'sre-observability', label: 'SRE & Observability', shortLabel: 'SRE & Obs', description: 'Metrics, tracing, SLOs, alerting, and incident tooling.' },
  { id: 'genai-llm', label: 'GenAI & LLM Engineering', shortLabel: 'GenAI & LLM', description: 'RAG, evaluation harnesses, agents, and local inference.' },
  { id: 'data-engineering', label: 'Data Engineering', shortLabel: 'Data Eng', description: 'Batch/streaming pipelines, CDC, warehousing, and lakehouses.' },
  { id: 'fullstack-frontend', label: 'Full-Stack & Frontend', shortLabel: 'Full-Stack', description: 'Web apps, collaborative UIs, state sync, and API SDKs.' },
  { id: 'security-cryptography', label: 'Security & Cryptography', shortLabel: 'Security', description: 'Defensive security, PKI, auth, sandboxing, and static analysis.' },
  { id: 'mlops', label: 'MLOps', shortLabel: 'MLOps', description: 'Model registries, serving, drift monitoring, and reproducible ML.' },
  { id: 'machine-learning', label: 'Machine Learning', shortLabel: 'ML', description: 'Applied modelling, ranking, forecasting, and experimentation.' },
  { id: 'computer-vision', label: 'Computer Vision', shortLabel: 'CV', description: 'CPU-runnable vision pipelines, OCR, detection, and evaluation.' },
  { id: 'database-internals', label: 'Database Internals', shortLabel: 'DB Internals', description: 'Storage engines, B-trees, WAL, query planning, and compaction.' },
  { id: 'cs-fundamentals', label: 'CS Fundamentals & Algorithms', shortLabel: 'CS Core', description: 'Compilers, search, allocators, compression, and core structures.' },
  { id: 'fintech-payments', label: 'FinTech & Payments', shortLabel: 'FinTech', description: 'Ledgers, reconciliation, idempotency, and payment workflows.' },
  { id: 'systems-performance', label: 'Systems Programming & Performance', shortLabel: 'Systems', description: 'Event loops, proxies, memory pools, filesystems, and profiling.' },
  { id: 'mobile-development', label: 'Mobile Development', shortLabel: 'Mobile', description: 'Offline sync, background tasks, performance, and cross-platform apps.' },
  { id: 'qa-sdet', label: 'QA / SDET & Test Automation', shortLabel: 'QA / SDET', description: 'End-to-end, contract, API, and load test automation.' },
  { id: 'blockchain-web3', label: 'Blockchain & Web3', shortLabel: 'Web3', description: 'Smart-contract security patterns and local-chain testing.' },
] as const;

export const DEMAND_BACKED_THRESHOLD = 10;

export const DOMAIN_TO_TRACK: Record<string, string> = Object.fromEntries(
  BRIEF_TRACKS.map((t) => [t.label, t.id]),
);

export const TRACK_LABEL_BY_ID: Record<string, string> = Object.fromEntries(
  BRIEF_TRACKS.map((t) => [t.id, t.label]),
);

/** Beginner guidance for one milestone: where to start, the terms you need, the usual trap and how to test. */
export interface MilestoneGuide {
  startHere: string;
  keyIdeas: Array<{ term: string; meaning: string }>;
  ifStuck: string;
  howToCheck: string;
}

export interface ProjectBriefMilestone {
  id?: string;
  stepNumber: number;
  title: string;
  description: string;
  doneWhen: string;
  /** Estimated hours for this milestone; the five add up to the brief's estimatedHours. */
  hours?: number;
  guide?: MilestoneGuide;
}

export interface ProjectBriefArchitecture {
  overview: string;
  components: Array<{ name: string; responsibility: string }>;
  dataFlow: string[];
}

export interface ProjectBriefSelfCheck {
  check: string;
  howToVerify: string;
  passWhen: string;
}

export interface ProjectBriefSafetyLegal {
  lawfulUseScope?: string;
  syntheticDataOnly?: boolean;
  status?: string;
  [key: string]: unknown;
}

export interface ProjectBrief {
  id: string;
  title: string;
  domain: string;
  estimatedHours: number;
  difficulty: BriefDifficulty;
  coveredSkills: string[];
  techStack: string[];

  // ── Core Brief Content (canonical v3, de-duplicated) ──
  summary?: string;
  whoItsFor?: string;
  problemStatement: string;
  prerequisites?: string[];
  useCaseList?: string[];
  hardParts?: string[];
  recruiterSignalList?: string[];
  architectureDetail?: ProjectBriefArchitecture;
  milestones?: ProjectBriefMilestone[];
  selfChecks?: ProjectBriefSelfCheck[];
  suggestedTargets?: string[];
  stretchGoals?: string[];
  interviewTalkingPoints?: string[];
  starterDirectory?: string;
  portfolioBulletFormula: string;
  safetyNote?: string | null;
  safetyLegal?: ProjectBriefSafetyLegal;
  lastReviewed?: string;
  reviewBy?: string;

  // ── HireFlow Brief Method v3 Evidence & Progression Fields ──
  track?: string;
  tier?: BriefTier;
  prerequisiteBriefIds?: string[];
  realWorldAnchor?: RealWorldAnchor;
  /** The brief explained in everyday words for a student new to the topic. */
  plainIntro?: string;
  /** Real projects people have already built that are similar, with checked links. */
  similarProjects?: SimilarProject[];
  conceptReferences?: ConceptReference[];
  interviewConcepts?: InterviewConcept[];
  canonicalSkills?: string[];
  provenance?: BriefProvenance;
}

/** Computes the honest evidence badge from G1 check results and live-role demand. */
export function getBriefEvidenceLevel(
  brief: Pick<ProjectBrief, 'realWorldAnchor' | 'provenance'>,
  demand?: Pick<BriefDemandEntry, 'liveRoleCount'>,
): EvidenceLevel | null {
  const hasAnchor = Boolean(
    brief.realWorldAnchor?.system &&
      (brief.realWorldAnchor.sources?.length ?? 0) >= 2 &&
      brief.provenance?.gateResults?.G1 === 'pass',
  );
  if (!hasAnchor) return null;
  if ((demand?.liveRoleCount ?? 0) >= DEMAND_BACKED_THRESHOLD) {
    return 'anchored-demand-backed';
  }
  return 'anchored';
}

/** A legacy " | "-joined string or a list, as a list. */
export function asList(v: string | string[] | undefined | null): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v.filter(Boolean);
  return v.split(' | ').map((x) => x.trim()).filter(Boolean);
}

/** Renders canonical architectureDetail as plain prose for validators/exports. */
export function architectureAsText(brief: Pick<ProjectBrief, 'architectureDetail'>): string {
  const arch = brief.architectureDetail;
  if (!arch) return '';
  return [
    arch.overview,
    ...arch.components.map((c) => `${c.name}: ${c.responsibility}`),
    ...arch.dataFlow,
  ]
    .filter(Boolean)
    .join(' ');
}

export interface BriefCoverageDetail {
  briefId: string;
  briefTitle: string;
  skillsCovered: string[];
  estimatedHours: number;
}

export interface BundleBriefsResult {
  recommendedBriefs: ProjectBrief[];
  coveredSkills: string[];
  uncoveredSkills: string[];
  coveragePercentage: number; // 0 - 100
  totalEstimatedHours: number;
  briefCoverageMap: BriefCoverageDetail[];
}

function normalizeSkill(s: string): string {
  return s.trim().toLowerCase().replace(/[-_.]/g, '');
}

const DIFFICULTY_WEIGHT: Record<BriefDifficulty, number> = {
  advanced: 3,
  intermediate: 2,
  beginner: 1,
};

/**
 * Derives hours range as +/- 25% with explicit assumption per R7.5.
 */
export function getBriefHoursRange(brief: ProjectBrief): { min: number; max: number; label: string; assumption: string } {
  const min = Math.round(brief.estimatedHours * 0.75);
  const max = Math.round(brief.estimatedHours * 1.25);
  const minWeeks = Math.max(1, Math.round(min / 15));
  const maxWeeks = Math.max(minWeeks + 1, Math.round(max / 15));
  const stack = (brief.techStack || []).slice(0, 2).join(' / ');
  const assumption = `Realistic student pace (~12–15 h/week). Assumes foundational familiarity with ${stack || 'core technologies'}`;
  return {
    min,
    max,
    label: `${min}–${max} h (estimate) (${minWeeks}–${maxWeeks} weeks)`,
    assumption,
  };
}

/**
 * Deterministic Greedy Set Cover:
 * Finds the suggested set of project briefs that maximizes coverage of target skill gaps.
 */
export function bundleBriefsForGaps(
  targetGaps: string[],
  availableBriefs: ProjectBrief[],
  maxBriefs: number = 4,
): BundleBriefsResult {
  const uniqueGaps: string[] = [];
  const seenNormalized = new Set<string>();

  for (const g of targetGaps) {
    const trimmed = g.trim();
    if (!trimmed) continue;
    const norm = normalizeSkill(trimmed);
    if (!seenNormalized.has(norm)) {
      seenNormalized.add(norm);
      uniqueGaps.push(trimmed);
    }
  }

  if (uniqueGaps.length === 0) {
    const defaultBriefs = availableBriefs.slice(0, 2);
    return {
      recommendedBriefs: defaultBriefs,
      coveredSkills: [],
      uncoveredSkills: [],
      coveragePercentage: 0,
      totalEstimatedHours: defaultBriefs.reduce((sum, b) => sum + b.estimatedHours, 0),
      briefCoverageMap: defaultBriefs.map((b) => ({
        briefId: b.id,
        briefTitle: b.title,
        skillsCovered: [],
        estimatedHours: b.estimatedHours,
      })),
    };
  }

  const remainingNormalized = new Set<string>(uniqueGaps.map(normalizeSkill));
  const normToDisplay = new Map<string, string>();
  uniqueGaps.forEach((g) => normToDisplay.set(normalizeSkill(g), g));

  const selected: ProjectBrief[] = [];
  const usedBriefIds = new Set<string>();
  const coverageMap: BriefCoverageDetail[] = [];

  for (let i = 0; i < maxBriefs && remainingNormalized.size > 0; i++) {
    let bestBrief: ProjectBrief | null = null;
    let bestCovered: string[] = [];

    for (const brief of availableBriefs) {
      if (usedBriefIds.has(brief.id)) continue;

      const skillsPool = [...(brief.canonicalSkills || []), ...(brief.coveredSkills || [])];
      const briefSkillsNorm = new Set<string>(skillsPool.map(normalizeSkill));
      const matched: string[] = [];

      for (const remNorm of remainingNormalized) {
        if (briefSkillsNorm.has(remNorm)) {
          matched.push(remNorm);
          continue;
        }
        for (const bSkill of briefSkillsNorm) {
          if (bSkill.includes(remNorm) || remNorm.includes(bSkill)) {
            if (Math.min(bSkill.length, remNorm.length) >= 3) {
              matched.push(remNorm);
              break;
            }
          }
        }
      }

      if (matched.length === 0) continue;

      if (!bestBrief) {
        bestBrief = brief;
        bestCovered = matched;
      } else {
        if (matched.length > bestCovered.length) {
          bestBrief = brief;
          bestCovered = matched;
        } else if (matched.length === bestCovered.length) {
          if (brief.estimatedHours < bestBrief.estimatedHours) {
            bestBrief = brief;
            bestCovered = matched;
          } else if (brief.estimatedHours === bestBrief.estimatedHours) {
            const wA = DIFFICULTY_WEIGHT[brief.difficulty] ?? 2;
            const wB = DIFFICULTY_WEIGHT[bestBrief.difficulty] ?? 2;
            if (wA < wB) {
              bestBrief = brief;
              bestCovered = matched;
            } else if (wA === wB && brief.id.localeCompare(bestBrief.id) < 0) {
              bestBrief = brief;
              bestCovered = matched;
            }
          }
        }
      }
    }

    if (!bestBrief || bestCovered.length === 0) break;

    selected.push(bestBrief);
    usedBriefIds.add(bestBrief.id);
    const displaySkillsCovered = bestCovered.map((norm) => normToDisplay.get(norm) || norm);
    bestCovered.forEach((norm) => remainingNormalized.delete(norm));

    coverageMap.push({
      briefId: bestBrief.id,
      briefTitle: bestBrief.title,
      skillsCovered: displaySkillsCovered,
      estimatedHours: bestBrief.estimatedHours,
    });
  }

  const coveredSkills = uniqueGaps.filter((g) => !remainingNormalized.has(normalizeSkill(g)));
  const uncoveredSkills = uniqueGaps.filter((g) => remainingNormalized.has(normalizeSkill(g)));
  const coveragePercentage = Math.round((coveredSkills.length / uniqueGaps.length) * 100);
  const totalEstimatedHours = selected.reduce((sum, b) => sum + b.estimatedHours, 0);

  return {
    recommendedBriefs: selected,
    coveredSkills,
    uncoveredSkills,
    coveragePercentage,
    totalEstimatedHours,
    briefCoverageMap: coverageMap,
  };
}

/**
 * Evaluates a manually selected subset of briefs against target skill gaps.
 */
export function evaluateCustomBriefSelection(
  selectedBriefIds: string[],
  targetGaps: string[],
  availableBriefs: ProjectBrief[],
): BundleBriefsResult {
  const uniqueGaps: string[] = [];
  const seenNormalized = new Set<string>();
  for (const g of targetGaps) {
    const trimmed = g.trim();
    if (!trimmed) continue;
    const norm = normalizeSkill(trimmed);
    if (!seenNormalized.has(norm)) {
      seenNormalized.add(norm);
      uniqueGaps.push(trimmed);
    }
  }

  const selected = availableBriefs.filter((b) => selectedBriefIds.includes(b.id));
  const coveredNorms = new Set<string>();
  const coverageMap: BriefCoverageDetail[] = [];

  for (const brief of selected) {
    const briefSkillsNorm = new Set(
      [...(brief.canonicalSkills || []), ...(brief.coveredSkills || [])].map(normalizeSkill),
    );
    const matchedDisplay: string[] = [];

    for (const gap of uniqueGaps) {
      const gapNorm = normalizeSkill(gap);
      const isMatch =
        briefSkillsNorm.has(gapNorm) ||
        Array.from(briefSkillsNorm).some(
          (bs) => (bs.includes(gapNorm) || gapNorm.includes(bs)) && Math.min(bs.length, gapNorm.length) >= 3,
        );
      if (isMatch) {
        coveredNorms.add(gapNorm);
        matchedDisplay.push(gap);
      }
    }

    coverageMap.push({
      briefId: brief.id,
      briefTitle: brief.title,
      skillsCovered: matchedDisplay,
      estimatedHours: brief.estimatedHours,
    });
  }

  const coveredSkills = uniqueGaps.filter((g) => coveredNorms.has(normalizeSkill(g)));
  const uncoveredSkills = uniqueGaps.filter((g) => !coveredNorms.has(normalizeSkill(g)));
  const coveragePercentage = uniqueGaps.length > 0 ? Math.round((coveredSkills.length / uniqueGaps.length) * 100) : 0;
  const totalEstimatedHours = selected.reduce((sum, b) => sum + b.estimatedHours, 0);

  return {
    recommendedBriefs: selected,
    coveredSkills,
    uncoveredSkills,
    coveragePercentage,
    totalEstimatedHours,
    briefCoverageMap: coverageMap,
  };
}
