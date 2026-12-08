// ============================================================
// Credential & Opportunity Engine — Plan Generator (Stage 7 & Stage 9)
// Generates personalized 30-day and 90-day evidence-building plans
// Connects TalentLens target role, Job Trajectory, and ATS gaps
// Rule: target role + current evidence + trajectory -> recommend only 3-5 next opportunities
// ============================================================

import { ALL_OPPORTUNITIES } from '../data/opportunitiesData';
import { buildCareerRoadmap, resolveRole, ROLE_PROFILES, type BudgetBand, type CareerRoadmap, type RoadmapStep } from './roadmapEngine';
import { ROLE_RECOMMENDATION_PATHS } from '../data/recommendationPaths';
import { OpportunityRecord, RoleRecommendationPath } from '../types';

export interface PlanRecommendation {
  opportunity: OpportunityRecord;
  opportunityKind: 'certification' | 'event' | 'open_source';
  targetTimeline: '30_day' | '60_day' | '90_day';
  reason: string;
  evidenceCreated: string;
  resumeImprovement: string;
  estimatedEffort: string;
  priority: 'high' | 'medium';
  completionCondition: string;
}

export interface GeneratedPlanResult {
  targetRole: string;
  roleDisplayName: string;
  recommendationPath: RoleRecommendationPath | null;
  thirtyDayPlan: PlanRecommendation[];
  sixtyDayPlan: PlanRecommendation[];
  ninetyDayPlan: PlanRecommendation[];
  totalRecommendedCount: number;
  overloadWarning: string | null;
  /**
   * Set when the user's target role string did not match any known role pattern.
   * The plan falls back to backend-developer paths.
   * UI should display this warning so the user knows to refine their role input.
   */
  unrecognizedRoleWarning: string | null;
  evidenceCaveat: string;
  contextSummary: string;
  /** Full week-by-week roadmap behind the phase lists. */
  roadmap: CareerRoadmap;
}

export interface PlanGenerationInput {
  targetRole?: string | null;
  userSkills?: string[];
  missingGaps?: string[];
  tierGaps?: string[];
  existingCertifications?: string[];
  weeklyHours?: number;
  budgetLimit?: string;
  branch?: string;
  /** Date the plan starts from (defaults to now). */
  today?: Date;
}

/**
 * Normalizes a free-text target role to one of the roadmap role profiles.
 * wasRecognized is false when nothing in the text matched a known role; the
 * plan then falls back to Backend Developer and the UI says so.
 */
export function normalizeTargetRole(roleName?: string | null): {
  roleId: string;
  wasRecognized: boolean;
} {
  if (!roleName || !roleName.trim()) return { roleId: 'backend-developer', wasRecognized: false };
  const lower = roleName.toLowerCase().trim();
  const role = resolveRole(lower);
  const direct = ROLE_PROFILES.some((r) => r.id === lower || r.label.toLowerCase() === lower);
  const matched =
    direct ||
    role.id !== 'backend-developer' ||
    /back|api|server|java|software/.test(lower);
  return { roleId: role.id, wasRecognized: matched };
}

const BUDGETS: BudgetBand[] = ['free', 'under_5k', 'under_15k', 'flexible'];

function toRecommendation(step: RoadmapStep): PlanRecommendation {
  const o = step.opportunity;
  const evidence = o.richDetails?.resume_evidence?.attach ?? o.richDetails?.resumeEvidence?.attach;
  const tasks = o.richDetails?.how_to_apply ?? o.richDetails?.howToApply ?? o.preparationChecklist ?? [];
  return {
    opportunity: o,
    opportunityKind: o.kind,
    targetTimeline: step.phase,
    reason: step.why,
    evidenceCreated: evidence?.length ? evidence.join('; ') : o.projectOutcomeExpectations || o.whatItProves,
    resumeImprovement: o.resumePresentationTemplate || o.whatItProves,
    estimatedEffort: `${o.estimatedPreparationTime || o.duration || 'See official page'} · ${step.feeLabel} · ${step.windowNote}`,
    priority: step.phase === '90_day' ? 'medium' : 'high',
    completionCondition: tasks.length ? String(tasks[tasks.length - 1]).replace(/^\d+\.\s*/, '') : 'Complete the programme and record the credential or result.',
  };
}

/**
 * Builds the personal 30/60/90-day roadmap from the whole catalogue.
 * Recommends 3-5 opportunities and a 13-week schedule (see roadmapEngine.ts).
 */
export function generateOpportunityPlan(input: PlanGenerationInput): GeneratedPlanResult {
  const { roleId, wasRecognized } = normalizeTargetRole(input.targetRole);
  const path = ROLE_RECOMMENDATION_PATHS.find((p) => p.roleId === roleId) ?? null;

  const unrecognizedRoleWarning: string | null =
    !wasRecognized && input.targetRole
      ? `We didn't recognize "${input.targetRole}" as a supported role. Showing a Backend Developer plan instead. Pick a role from the list for a better plan.`
      : null;

  const existingCerts = input.existingCertifications || [];
  const overloadWarning =
    existingCerts.length >= 3
      ? 'You have multiple certifications across different domains. Choose one target role and prioritize depth, projects, and evidence over collecting more certificates.'
      : null;

  const budget = BUDGETS.includes(input.budgetLimit as BudgetBand) ? (input.budgetLimit as BudgetBand) : 'under_5k';
  const roadmap = buildCareerRoadmap(ALL_OPPORTUNITIES, {
    roleId,
    branch: input.branch === 'IT' ? 'CSE' : input.branch || 'ALL',
    weeklyHours: input.weeklyHours ?? 10,
    budget,
    today: input.today ?? new Date(),
  });

  const recs = roadmap.steps.map(toRecommendation);
  const thirtyDayPlan = recs.filter((r) => r.targetTimeline === '30_day');
  const sixtyDayPlan = recs.filter((r) => r.targetTimeline === '60_day');
  const ninetyDayPlan = recs.filter((r) => r.targetTimeline === '90_day');

  const fees = roadmap.unknownFeeCount
    ? `known fees ₹${roadmap.knownFeeTotalInr.toLocaleString('en-IN')} + ${roadmap.unknownFeeCount} not published`
    : `total fees ₹${roadmap.knownFeeTotalInr.toLocaleString('en-IN')}`;
  const contextSummary = `Target role: ${roadmap.role.label}. ${recs.length} opportunities over 13 weeks at about ${input.weeklyHours ?? 10} hours a week; ${fees}.`;

  return {
    targetRole: roleId,
    roleDisplayName: roadmap.role.label,
    recommendationPath: path,
    thirtyDayPlan,
    sixtyDayPlan,
    ninetyDayPlan,
    totalRecommendedCount: recs.length,
    overloadWarning,
    unrecognizedRoleWarning,
    evidenceCaveat:
      'Remember: A certification supports credentials and interview conversations, but does not replace hands-on project evidence with code, tests, and metrics.',
    contextSummary,
    roadmap,
  };
}
