// After the home page has settled, fetch the code for the two main tools in the background so that
// "Check my resume" and TalentLens open almost instantly. Skipped on slow connections and Data Saver.

import { TOOLS_HELD } from '../../config/heldTools';

type NetInfo = { saveData?: boolean; effectiveType?: string };

let started = false;
let engineStarted = false;

function slowOrSaving(): boolean {
  const net = (navigator as Navigator & { connection?: NetInfo }).connection;
  return Boolean(net?.saveData || (net?.effectiveType && /(^|-)2g$|^3g$/.test(net.effectiveType)));
}

function whenIdle(run: () => void, delayMs: number): void {
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  window.setTimeout(() => (idle ? idle(run, { timeout: 4000 }) : run()), delayMs);
}

export function prefetchMainTools(): void {
  if (TOOLS_HELD || started || typeof window === 'undefined' || slowOrSaving()) return;
  started = true;
  whenIdle(() => {
    void import('../../pages/tools/ResumeChecker').catch(() => {});
    void import('../../pages/demo/MatchingDemo').catch(() => {});
  }, 2500);
}

/**
 * On the Resume Checker: once the page is on screen and idle, fetch the scoring engine and the report
 * so pressing Analyse doesn't wait for them. Same Data Saver / slow-connection rule.
 */
export function prefetchResumeEngine(): void {
  if (engineStarted || typeof window === 'undefined' || slowOrSaving()) return;
  engineStarted = true;
  whenIdle(() => {
    void import('../ats').catch(() => {});
    void import('../../pages/tools/ResumeReport').catch(() => {});
  }, 1500);
}
