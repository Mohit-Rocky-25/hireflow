import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// A tab left open since before an update kept checking resumes with the older rules (owner report, 27 Dec 2026).
const update = vi.fn(() => Promise.resolve());
let page: EventTarget & { setInterval: () => number; isSecureContext: boolean };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  update.mockClear();
  page = Object.assign(new EventTarget(), { setInterval: () => 0, isSecureContext: true });
  vi.stubEnv('PROD', true);
  vi.stubGlobal('window', page);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('navigator', { onLine: true, serviceWorker: { controller: {}, register: () => Promise.resolve({ waiting: null, addEventListener: vi.fn(), update }) } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('an open page looks for a new version when the person comes back, at most every five minutes', async () => {
  const pwa = await import('./registerServiceWorker');
  pwa.registerServiceWorker();
  page.dispatchEvent(new Event('load'));
  await vi.advanceTimersByTimeAsync(0);
  page.dispatchEvent(new Event('focus'));
  expect(update).toHaveBeenCalledTimes(0);
  vi.setSystemTime(Date.now() + 6 * 60_000);
  page.dispatchEvent(new Event('focus'));
  page.dispatchEvent(new Event('focus'));
  pwa.checkForNewVersion();
  expect(update).toHaveBeenCalledTimes(1);
});
