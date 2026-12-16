import { useEffect, useRef } from 'react';

/** Height of the fixed top navbar plus a little air, so the result's first line is not hidden under it. */
const TOP_OFFSET_PX = 84;

/**
 * Brings a freshly produced result (a scan report, a fit analysis) to the top of the screen.
 *
 * Results replace or extend the form the user just filled in, usually from a button near the bottom of
 * that form. Without this the window stays where the button was, which lands the user part-way down
 * or at the end of the new report. Attach the ref to the result's outer element and pass a value that
 * changes for every new result (the result object itself works). Nothing happens while the value is
 * null or undefined, or when it has not changed.
 */
export function useScrollToResult<T extends HTMLElement = HTMLDivElement>(result: unknown) {
  const ref = useRef<T>(null);
  const previous = useRef<unknown>(undefined);

  useEffect(() => {
    if (result === null || result === undefined || result === false) {
      previous.current = result;
      return;
    }
    if (Object.is(previous.current, result)) return;
    previous.current = result;
    if (typeof window === 'undefined') return;

    // Wait for the report to lay out (two frames: commit, then paint) before measuring.
    let frame2 = 0;
    const frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - TOP_OFFSET_PX;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    return () => {
      window.cancelAnimationFrame(frame1);
      window.cancelAnimationFrame(frame2);
    };
  }, [result]);

  return ref;
}
