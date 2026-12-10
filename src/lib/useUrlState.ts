// ============================================================
// URL-backed page state.
// Anything a person "drills into" (a company, a level, a mode, a result) lives in the query string,
// so the browser's Back button and HireFlow's Back pill step out one level at a time,
// and a refreshed or shared link opens the same view.
// ============================================================
import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

export type UrlPatch = Record<string, string | number | null | undefined>;

export function useUrlState() {
  const [params, setParams] = useSearchParams();

  const get = useCallback((key: string, fallback = '') => params.get(key) ?? fallback, [params]);

  /**
   * Merge `patch` into the current query. `null`, `undefined` or '' removes a key.
   * Default pushes a history entry (a step Back can undo); pass `{ replace: true }` for
   * typing-style changes that should not each become a Back step.
   * Call once per event: two calls in the same tick would each start from the same query.
   */
  const set = useCallback(
    (patch: UrlPatch, opts: { replace?: boolean; clear?: boolean; state?: unknown } = {}) => {
      const next = opts.clear ? new URLSearchParams() : new URLSearchParams(params);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === '') next.delete(k);
        else next.set(k, String(v));
      }
      if (next.toString() === params.toString()) return;
      setParams(next, { replace: !!opts.replace, state: opts.state });
    },
    [params, setParams],
  );

  return { params, get, set };
}
