// ============================================================
// Error reporting without personal data.
// Sends the error message, a short stack, the page path (no query) and the browser type to
// /api/log-error, which writes them to the Vercel function log. Never sends resume, JD or form text:
// messages are cut short and anything that looks like an email, phone number or URL query is removed.
// ============================================================

const MAX_PER_SESSION = 20;
let sent = 0;
let installed = false;

export function scrub(text: string, max = 300): string {
  return String(text || '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(?:\+?\d[\s-]?){9,14}\d/g, '[number]')
    .replace(/\?[^\s)]*/g, '')
    .slice(0, max);
}

export function reportError(error: unknown, source: 'window' | 'promise' | 'react' = 'window'): void {
  if (typeof window === 'undefined' || sent >= MAX_PER_SESSION) return;
  if (!import.meta.env.PROD) return;
  sent++;
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unknown error');
  const payload = JSON.stringify({
    source,
    message: scrub(err.message),
    name: scrub(err.name, 60),
    stack: scrub((err.stack || '').split('\n').slice(0, 6).join('\n'), 1200),
    path: window.location.pathname,
    ua: navigator.userAgent.slice(0, 160),
    release: (import.meta.env.VITE_RELEASE as string | undefined) || 'web',
  });
  try {
    const blob = new Blob([payload], { type: 'application/json' });
    if (!navigator.sendBeacon?.('/api/log-error', blob)) {
      void fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true });
    }
  } catch {
    /* reporting must never break the page */
  }
}

export function installErrorReporting(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => reportError(e.error || e.message, 'window'));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'));
}
