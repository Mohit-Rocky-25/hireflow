// ============================================================
// HireFlow Scoring Suite — Shared Pillar & Sub-Feature Applicability
// ============================================================

import type { ScoringContext } from './types';
import type { ResumeScoringInput } from './calculators';

/**
 * Checks if a specific applicability rule holds under the given context & resume.
 */
export function evaluateApplicabilityRule(
  ruleId: string,
  context: ScoringContext,
  resumeData: ResumeScoringInput
): { applies: boolean; reason?: string } {
  switch (ruleId) {
    case 'rule_always_applies':
      return { applies: true };

    case 'rule_has_bullets': {
      const bulletCount = (resumeData.experienceBullets?.length || 0) + (resumeData.projectBullets?.length || 0);
      if (bulletCount === 0) {
        return { applies: false, reason: 'No experience or project bullet points found in resume.' };
      }
      return { applies: true };
    }

    case 'rule_requires_experience': {
      const isEntryCandidate =
        context.experienceLevel === 'Student' ||
        context.experienceLevel === 'Intern' ||
        (context.candidateYearsExperience !== undefined && context.candidateYearsExperience <= 1);

      const isEntryJd = context.jdLevel === 'entry' || context.jdLevel === 'unknown';

      if (isEntryCandidate && isEntryJd) {
        return {
          applies: false,
          reason: 'Target role is entry-level or has unspecified tenure expectations for fresher profiles.',
        };
      }

      if (context.requiredYearsExperience === undefined || context.requiredYearsExperience <= 0) {
        return { applies: false, reason: 'Job description specifies no minimum tenure requirement.' };
      }

      return { applies: true };
    }

    case 'rule_is_fresher_candidate':
      return {
        applies:
          context.experienceLevel === 'Student' ||
          context.experienceLevel === 'Intern' ||
          context.experienceLevel === '0-2 yrs',
      };

    case 'rule_is_experienced_candidate':
      return {
        applies: context.experienceLevel === '2+ yrs',
      };

    case 'rule_has_job_requirements': {
      // Requirement coverage is only meaningful against requirements the employer actually wrote.
      // Without a JD (or with a JD that names no skills) the pillar is not scored and its weight
      // is redistributed; role baselines are never treated as employer must-haves.
      if ((context.confirmedRequirements || []).length === 0) {
        return {
          applies: false,
          reason: context.jdPresent
            ? 'The job description names no skill requirements that could be checked.'
            : 'No job description provided; resume is scored on evidence quality, readiness, format and experience only.',
        };
      }
      return { applies: true };
    }

    case 'rule_has_projects_or_fresher': {
      if (context.experienceLevel !== '2+ yrs') {
        return { applies: true };
      }
      const hasProjects =
        (resumeData.projectBullets?.length || 0) > 0 ||
        (context.resumeSectionsFound || []).includes('projects');
      if (!hasProjects) {
        return {
          applies: false,
          reason:
            'Experienced profile without a dedicated Projects section; practical readiness renormalized across architecture depth and production rigor.',
        };
      }
      return { applies: true };
    }

    default:
      return { applies: true };
  }
}
