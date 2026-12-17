// Decides when the privacy pop-up appears: once, after the opening screen, for visitors who
// have not chosen yet, and again whenever "Privacy choices" is clicked. The pop-up itself is
// lazy-loaded so returning visitors never download it.
import React, { Suspense, useEffect, useState } from 'react';
import { OPEN_PRIVACY_EVENT, loadPrivacyChoices } from './privacyChoices';

const PrivacyChoicesPopup = React.lazy(() => import('./PrivacyChoicesPopup'));

/** Automated browsers (end-to-end tests) skip the first-visit pop-up unless the URL has ?privacy=show. */
function suppressedForAutomation(): boolean {
  try {
    return navigator.webdriver === true && !new URLSearchParams(window.location.search).has('privacy');
  } catch {
    return false;
  }
}

export function PrivacyChoicesGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const open = () => setShow(true);
    window.addEventListener(OPEN_PRIVACY_EVENT, open);
    if (loadPrivacyChoices() || suppressedForAutomation()) return () => window.removeEventListener(OPEN_PRIVACY_EVENT, open);

    // First visit: wait for the opening screen to leave, then a short beat.
    let t = 0;
    const appear = () => {
      window.clearTimeout(t);
      t = window.setTimeout(open, 700);
    };
    if (document.querySelector('.hf-loader:not(.is-leaving)')) {
      window.addEventListener('hf:intro-done', appear, { once: true });
      t = window.setTimeout(open, 3200); // safety net
    } else {
      appear();
    }
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('hf:intro-done', appear);
      window.removeEventListener(OPEN_PRIVACY_EVENT, open);
    };
  }, []);

  if (!show) return null;
  return (
    <Suspense fallback={null}>
      <PrivacyChoicesPopup onClose={() => setShow(false)} />
    </Suspense>
  );
}

/** Usage counts load only for visitors who have not turned them off. */
export function useAnalyticsAllowed(): boolean {
  const [allowed, setAllowed] = useState(() => loadPrivacyChoices()?.analytics !== false);
  useEffect(() => {
    const update = () => setAllowed(loadPrivacyChoices()?.analytics !== false);
    window.addEventListener('hireflow:privacy-change', update);
    return () => window.removeEventListener('hireflow:privacy-change', update);
  }, []);
  return allowed;
}
