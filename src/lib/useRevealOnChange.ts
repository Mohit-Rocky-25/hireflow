import { useEffect, useRef } from 'react';

/**
 * Keeps a page's section switcher (stepper, tab bar) in view when the section
 * it controls changes. Without this, picking a sub-option from lower down the
 * page swaps the content but leaves the window where it was, so the user lands
 * in the middle or at the bottom of the new section.
 *
 * Attach the returned ref to the switcher. When `value` changes and the
 * switcher is scrolled out of view or sits in the lower half of the screen,
 * the page jumps so the switcher is at the top (respecting its scroll-margin).
 * A switcher already near the top is left alone, so clicking a tab at the top
 * never makes the page jump.
 */
export function useRevealOnChange<T extends HTMLElement = HTMLDivElement>(value: unknown) {
  const ref = useRef<T>(null);
  const previous = useRef(value);

  useEffect(() => {
    if (Object.is(previous.current, value)) return;
    previous.current = value;
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    const top = el.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight / 2) {
      el.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
    }
  }, [value]);

  return ref;
}
