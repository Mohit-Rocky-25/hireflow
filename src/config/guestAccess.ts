// ============================================================
// What a visitor can do before signing in (owner decision, 17 Dec 2026).
// Browsing (landing, companies, roles, briefs, career paths, calculators) stays open. Every tool that
// reads a resume (ATS Roaster, TalentLens "Score my fit", AI reading) and every save to My Space
// needs a Google sign-in. There are no guest scans and nothing is kept in the browser for guests.
// ============================================================

/** Why the sign-in sheet opened: decides its one-line reason. */
export type SignInReason = 'roaster' | 'ai_reading' | 'talentlens_score' | 'save';

/** Headline of the sign-in sheet for each reason. */
export const SIGN_IN_REASON_TITLE: Record<SignInReason, string> = {
  roaster: 'Sign in to check your resume',
  ai_reading: 'Sign in to use AI reading',
  talentlens_score: 'Sign in to score your fit',
  save: 'Sign in to save your plan',
};

/** What signing in gives, shown on the sheet. Keep each line short and true. */
export const SIGN_IN_BENEFITS = [
  'Check your resume against any job, with AI reading',
  'Every scan, score and plan kept in My Space',
  'The same work on your phone and your laptop',
] as const;

export const SIGN_IN_REASON_TEXT: Record<SignInReason, string> = {
  roaster: 'One tap with Google. Your scores, gaps and fixes are saved to My Space as you go.',
  ai_reading: 'AI reads every line of your resume, and the engine checks each quote before it counts.',
  talentlens_score: 'See how your resume fits this role, requirement by requirement, with the same engine as the Roaster.',
  save: 'Keep this in your plan and pick it up later from My Space.',
};
