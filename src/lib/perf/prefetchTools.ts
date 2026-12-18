// After the home page has settled, fetch the code for the two main tools in the background so that
// "Check my resume" and TalentLens open almost instantly. Skipped on slow connections and Data Saver.

type NetInfo = { saveData?: boolean; effectiveType?: string };

let started = false;

export function prefetchMainTools(): void {
  if (started || typeof window === 'undefined') return;
  const net = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (net?.saveData || (net?.effectiveType && /(^|-)2g$|^3g$/.test(net.effectiveType))) return;
  started = true;
  const run = () => {
    void import('../../pages/tools/ResumeChecker').catch(() => {});
    void import('../../pages/demo/MatchingDemo').catch(() => {});
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  window.setTimeout(() => (idle ? idle(run, { timeout: 4000 }) : run()), 2500);
}
