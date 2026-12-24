// What the "Things that often matter as much as your resume" panel says, kept apart from the panel so the
// downloaded report shows the same guidance for the same ticks. Unscored: it never changes any score.

export interface RealityFactorsState {
  campusAccess: boolean;
  referral: boolean;
  internship: boolean;
  onlineTest: boolean;
  cpOrOss: boolean;
}

export const DEFAULT_FACTORS: RealityFactorsState = {
  campusAccess: false,
  referral: false,
  internship: false,
  onlineTest: false,
  cpOrOss: false,
};

export const REALITY_TITLE = 'Things That Often Matter as Much as Your Resume';
export const REALITY_INTRO = 'Self-reported market reality factors. In India (2026), these channels strongly influence who gets interviewed.';
/** The panel shows this many notes. */
export const GUIDANCE_SHOWN = 2;

export const FACTOR_TEXT: Record<keyof RealityFactorsState, { label: string; text: string }> = {
  campusAccess: { label: 'Campus Drive Access', text: 'Reputable tech companies visit my college for on-campus drives.' },
  referral: { label: 'Employee Referral', text: 'I have an internal contact or connection who can refer my application directly.' },
  internship: { label: 'Production Internship', text: 'I have completed at least 2–6 months of hands-on software development at a company.' },
  onlineTest: { label: 'Online Assessment (OA) Confidence', text: 'I am confident in clearing timed aptitude and algorithmic assessments (NQT, HackWithInfy, HackerRank).' },
  cpOrOss: { label: 'CP Rating or Open-Source PRs', text: 'I have a verifiable LeetCode/Codeforces rating or public pull requests merged into open source repositories.' },
};

// In memory only, for this browser tab (no localStorage writes of personal answers).
let current: RealityFactorsState | null = null;
export const currentRealityFactors = (): RealityFactorsState => current ?? DEFAULT_FACTORS;
export const setCurrentRealityFactors = (f: RealityFactorsState): void => {
  current = f;
};

export function channelGuidance(factors: RealityFactorsState): string[] {
  const notes: string[] = [];
  if (factors.referral) {
    notes.push('Primary Lever: With an active referral, you likely bypass automated initial screening. Focus your resume on clear architectural talking points for your 1:1 technical interview.');
  }
  if (!factors.onlineTest) {
    notes.push('Critical Bottleneck: For campus and service drives (TCS NQT, Infosys, GCCs), clearing the initial timed coding assessment is an absolute prerequisite before any human reads your resume.');
  }
  if (!factors.campusAccess && !factors.referral) {
    notes.push('Off-campus: applications sent only through job portals often get no reply. Referrals, hackathons and open-source work give a person a reason to open your resume.');
  }
  if (factors.internship) {
    notes.push('Strongest Evidence: Concrete internship deliverables outperform coursework projects. Ensure your internship bullets emphasize production outcomes and tech stack context.');
  }
  if (factors.cpOrOss) {
    notes.push('Algorithmic Signal: Strong competitive programming percentiles or GitHub contributions differentiate you for product scale-ups and quant execution tracks.');
  }
  if (notes.length === 0) {
    notes.push('Recommendation: Check the hiring factors that apply to you above to receive realistic hiring channel guidance.');
  }
  return notes;
}
