import { useEffect, useState, useCallback } from 'react';

let swRegistration: ServiceWorkerRegistration | null = null;
let updateCallback: (() => void) | null = null;

/** A tab can stay open for days, and the browser looks for a new version only when a page is opened. */
const CHECK_EVERY_MS = 5 * 60_000;
let lastCheck = 0;

/** Asks the server whether a newer version is live. A new one shows the "Update available" note. */
export function checkForNewVersion(now = Date.now()): void {
  if (!swRegistration || now - lastCheck < CHECK_EVERY_MS) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  lastCheck = now;
  swRegistration.update().catch(() => undefined);
}

export function registerServiceWorker(onUpdate?: () => void): void {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  // Gracefully degrade over plain HTTP or insecure context (P-13)
  if (!window.isSecureContext) {
    console.info('[HireFlow PWA] Insecure context detected; service worker skipped.');
    return;
  }

  // Only register service worker in production to avoid intercepting dev HMR
  if (!import.meta.env.PROD) {
    // In development mode, proactively unregister any stale service worker and clear caches
    // so Vite dev server HMR and updated assets are always loaded immediately
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const reg of registrations) {
          reg.unregister().then(() => {
            console.info('[HireFlow Dev] Unregistered stale service worker.');
          });
        }
      });
      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
    }
    return;
  }

  if (onUpdate) {
    updateCallback = onUpdate;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        swRegistration = reg;
        lastCheck = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForNewVersion();
        });
        window.addEventListener('focus', () => checkForNewVersion());
        window.setInterval(() => checkForNewVersion(), CHECK_EVERY_MS);

        // If an updated worker is already waiting, trigger update immediately
        if (reg.waiting) {
          if (updateCallback) updateCallback();
          window.dispatchEvent(new CustomEvent('hireflow:sw-update'));
        }

        reg.addEventListener('updatefound', () => {
          const installingWorker = reg.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener('statechange', () => {
            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
              if (updateCallback) updateCallback();
              window.dispatchEvent(new CustomEvent('hireflow:sw-update'));
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[HireFlow PWA] Service worker registration error:', err);
      });
  });
}

export function applyServiceWorkerUpdate(): void {
  if (typeof window === 'undefined' || !navigator.serviceWorker) return;

  // Already taken over from another tab: only this page is old.
  if (!swRegistration?.waiting) {
    window.location.reload();
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.location.reload();
  });
  swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
}

export function useServiceWorkerUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    const handleUpdate = () => {
      setUpdateAvailable(true);
    };

    window.addEventListener('hireflow:sw-update', handleUpdate);
    return () => {
      window.removeEventListener('hireflow:sw-update', handleUpdate);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    applyServiceWorkerUpdate();
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return { updateAvailable, applyUpdate, dismissUpdate };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
