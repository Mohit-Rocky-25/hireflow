// ============================================================
// What a visitor can do before signing in (owner decision, 16 Dec 2026).
// Browsing (landing, companies, roles, career paths) stays open. The Roaster gives guests a few
// rule-based scans; AI reading and TalentLens "Score my fit" need a Google sign-in.
// ============================================================

export const GUEST_ACCESS = {
  /** Rule-based Roaster scans a guest gets in this browser before the sign-in sheet appears. */
  freeRoasterScans: 2,
  /** Browser key for the guest scan count (a UI counter, not app data). */
  scanCountKey: 'hireflow:guest:roaster-scans',
} as const;

/** Why the sign-in sheet opened: decides its one-line reason. */
export type SignInReason = 'roaster_limit' | 'ai_reading' | 'talentlens_score' | 'save';

export const SIGN_IN_REASON_TEXT: Record<SignInReason, string> = {
  roaster_limit: 'You have used your free scans. Sign in to keep scanning and save your results.',
  ai_reading: 'AI reading is for signed-in users. It reads every line, and the engine checks each one.',
  talentlens_score: 'Sign in to score your resume against this role.',
  save: 'Sign in to save this to My Space.',
};
