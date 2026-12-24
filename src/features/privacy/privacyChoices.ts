// ============================================================
// Privacy choices (first-visit pop-up, footer link "Privacy choices").
//
// What each choice really controls:
//  - essential:  sign-in session, saved history and settings in this browser. Always on;
//                the site cannot work without it.
//  - analytics:  Vercel Web Analytics page counts (cookieless). Off = the script is never loaded.
//  - aiReading:  kept for older saved choices. Since 24 Dec 2026 every resume check is read by AI
//                (contact details removed), so the pop-up shows it as part of the check, not a switch.
// HireFlow sets no advertising or tracking cookies.
// ============================================================

export const PRIVACY_KEY = 'hireflow:privacy';
export const AI_READING_KEY = 'hireflow:ai-reading';
export const PRIVACY_VERSION = 1;
export const PRIVACY_EVENT = 'hireflow:privacy-change';
export const OPEN_PRIVACY_EVENT = 'hireflow:open-privacy';

export interface PrivacyChoices {
  analytics: boolean;
  aiReading: boolean;
  decidedAt: string;
  version: number;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadPrivacyChoices(): PrivacyChoices | null {
  const raw = read(PRIVACY_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<PrivacyChoices>;
    if (v.version !== PRIVACY_VERSION || typeof v.analytics !== 'boolean' || typeof v.aiReading !== 'boolean') return null;
    return v as PrivacyChoices;
  } catch {
    return null;
  }
}

/** Analytics runs unless the visitor declined it. */
export function analyticsAllowed(): boolean {
  return loadPrivacyChoices()?.analytics !== false;
}

/** The AI reading's current value: the Roaster's own setting wins, else the pop-up's default (on). */
export function currentAiReading(): boolean {
  return read(AI_READING_KEY) !== 'off';
}

export function savePrivacyChoices(choice: { analytics: boolean; aiReading: boolean }): PrivacyChoices {
  const value: PrivacyChoices = { ...choice, decidedAt: new Date().toISOString(), version: PRIVACY_VERSION };
  try {
    localStorage.setItem(PRIVACY_KEY, JSON.stringify(value));
    localStorage.setItem(AI_READING_KEY, choice.aiReading ? 'on' : 'off');
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  try {
    window.dispatchEvent(new CustomEvent(PRIVACY_EVENT, { detail: value }));
  } catch {
    /* non-browser */
  }
  return value;
}

export function openPrivacyChoices(): void {
  window.dispatchEvent(new Event(OPEN_PRIVACY_EVENT));
}
