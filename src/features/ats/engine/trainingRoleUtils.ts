// ============================================================
// ATS Resume Roaster — Shared Training-Role Identification Helper
// Single source of truth for classifying Trainee, Apprentice,
// and Apprenticeship roles without conflating them with
// internships or full-time professional experience.
// ============================================================

export const TRAINEE_TITLE_REGEX = /\b(?:trainee|graduate\s+engineer\s+trainee)\b/i;
export const APPRENTICESHIP_TITLE_REGEX = /\b(?:apprentice|apprenticeship)\b/i;

export function isTraineeTitle(text: string): boolean {
  return TRAINEE_TITLE_REGEX.test(text);
}

export function isApprenticeshipTitle(text: string): boolean {
  return APPRENTICESHIP_TITLE_REGEX.test(text);
}

export function isTrainingRole(entry: {
  employmentType?: string;
  arrangement?: string;
  title?: string;
  jobTitle?: string;
  employerName?: string;
  company?: string;
}): boolean {
  if (entry.employmentType === 'APPRENTICESHIP' || entry.arrangement === 'APPRENTICESHIP') {
    return true;
  }
  const combined = `${entry.jobTitle || entry.title || ''} ${entry.employerName || entry.company || ''}`.trim();
  if (!combined) return false;
  return isTraineeTitle(combined) || isApprenticeshipTitle(combined);
}
