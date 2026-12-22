import { useEffect } from 'react';

/** Every pop-up, sheet and full-screen detail on the site. */
const DIALOGS = '[role="dialog"][aria-modal="true"], .fixed.inset-0.z-50';

interface Watcher {
  onclose: (() => void) | null;
  destroy: () => void;
}

function openDialogs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(DIALOGS)].filter((el) => el.getClientRects().length > 0);
}

/** Closes the top pop-up the way its own close button would. */
function closeTop(): void {
  const all = openDialogs();
  const top = all[all.length - 1];
  if (!top) return;
  top.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  window.setTimeout(() => {
    if (!top.isConnected || openDialogs().length < all.length) return;
    const button = [...top.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      /^(close|cancel|dismiss|not now|×|✕)\b|^×$/i.test((b.getAttribute('aria-label') || b.textContent || '').trim())
    );
    button?.click();
  }, 60);
}

/**
 * On Android, Back closes an open pop-up instead of leaving the page (CloseWatcher: Chrome and Edge).
 * Other browsers keep their normal Back.
 */
export function BackClosesDialogs() {
  useEffect(() => {
    const Ctor = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!Ctor || !window.matchMedia?.('(pointer: coarse)').matches) return;
    let watcher: Watcher | null = null;
    let frame = 0;
    const sync = () => {
      frame = 0;
      const open = openDialogs().length > 0;
      if (open && !watcher) {
        watcher = new Ctor();
        watcher.onclose = () => {
          watcher = null;
          closeTop();
          window.setTimeout(queue, 400);
        };
      } else if (!open && watcher) {
        watcher.destroy();
        watcher = null;
      }
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };
    const observer = new MutationObserver(queue);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      watcher?.destroy();
    };
  }, []);
  return null;
}
