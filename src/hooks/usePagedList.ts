import { useEffect, useState } from 'react';

/** True below 768 px (the phone layout). Updates when the window is resized or rotated. */
export function useIsPhone(): boolean {
  const query = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return phone;
}

/**
 * Long lists on phones: show a page at a time with a "Show more" button instead of one endless
 * scroll. Desktop shows `desktopSize` (all by default). The page resets when `resetKey` changes
 * (new filters or search).
 */
export function usePagedList<T>(items: T[], resetKey: unknown, phoneSize = 12, desktopSize = Infinity) {
  const phone = useIsPhone();
  const size = phone ? phoneSize : desktopSize;
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [resetKey, size]);
  const limit = size === Infinity ? items.length : size * pages;
  return {
    visible: items.slice(0, limit),
    remaining: Math.max(0, items.length - limit),
    showMore: () => setPages((p) => p + 1),
    nextCount: Math.min(size === Infinity ? 0 : size, Math.max(0, items.length - limit)),
  };
}
