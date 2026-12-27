// The ATS Roaster and TalentLens are held back from the public site (owner decision, 27 Dec 2026): on real
// resumes and job posts they read about 8 in 10 skills correctly, which is not enough to tell a student.
// The code stays. They still run on a developer's own computer and in the tests, where they are being fixed.
// To open them again, set this to false. `VITE_HOLD_TOOLS=1` shows the public version while developing.
export const TOOLS_HELD: boolean = import.meta.env.PROD || import.meta.env.VITE_HOLD_TOOLS === '1';

export type HeldTool = 'roaster' | 'talentlens';

const HELD_LINKS: ReadonlyArray<[string, HeldTool]> = [['/tools/resume-checker', 'roaster'], ['/demo', 'talentlens']];

/** Which held tool a link leads to, or null when it leads somewhere that is open. */
export function heldToolAt(path: string): HeldTool | null {
  if (!TOOLS_HELD) return null;
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '');
  return HELD_LINKS.find(([base]) => p === base || p.startsWith(`${base}/`))?.[1] ?? null;
}
