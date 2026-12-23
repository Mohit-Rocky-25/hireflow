import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORE = 'hireflow:scroll';
const MAX_ENTRIES = 60;
/** A page drawn from lazy code can take a moment to reach its full height again. */
const RESTORE_FOR_MS = 1500;

function load(): Map<string, number> {
  try {
    return new Map(JSON.parse(window.sessionStorage.getItem(STORE) || '[]') as [string, number][]);
  } catch {
    return new Map();
  }
}

/**
 * New pages open at the top. Going back (or forward) returns to where the visitor had scrolled, so a
 * long list is not lost after opening one item. A query-only change (filters) or a #anchor link keeps
 * its own position; clicking the link of the page you are on returns to the top.
 */
export function ScrollMemory() {
  const location = useLocation();
  const type = useNavigationType();
  const positions = useRef<Map<string, number> | null>(null);
  positions.current ??= typeof window === 'undefined' ? new Map() : load();
  // Every directly opened page is called "default", so its address tells them apart.
  const id = location.key === 'default' ? `default ${location.pathname}${location.search}` : location.key;
  const key = useRef(id);
  const opened = useRef(location);
  const last = useRef({ pathname: location.pathname, search: location.search });

  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const map = positions.current!;
        map.delete(key.current);
        map.set(key.current, window.scrollY);
        if (map.size > MAX_ENTRIES) map.delete(map.keys().next().value as string);
      });
    };
    const save = () => {
      try {
        window.sessionStorage.setItem(STORE, JSON.stringify([...positions.current!]));
      } catch {
        /* storage unavailable: positions last until the page is closed */
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.history.scrollRestoration = before;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const prev = last.current;
    key.current = id;
    last.current = { pathname: location.pathname, search: location.search };

    // A page just opened keeps its place only on a reload or when the browser brought it back.
    const fresh = opened.current === location && (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate';
    const saved = type === 'POP' && !fresh ? positions.current!.get(id) : undefined;
    if (saved === undefined) {
      const queryOnly = prev.pathname === location.pathname && prev.search !== location.search;
      if (!location.hash && !queryOnly) window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    let frame = 0;
    const until = performance.now() + RESTORE_FOR_MS;
    const stop = () => window.cancelAnimationFrame(frame);
    const step = () => {
      const reach = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: saved, left: 0, behavior: 'instant' as ScrollBehavior });
      if (reach < saved && performance.now() < until) frame = window.requestAnimationFrame(step);
    };
    step();
    // The visitor's own touch always wins.
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    window.addEventListener('wheel', stop, { passive: true, once: true });
    return () => {
      stop();
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('wheel', stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, location.key, location.pathname, location.search, location.hash, type]);

  return null;
}
