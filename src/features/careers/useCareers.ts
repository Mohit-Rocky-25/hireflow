// The job data is loaded once, the first time a Career page opens.
import { useEffect, useState } from 'react';
import type { Careers } from './model';

let ready: Careers | null = null;
let loading: Promise<Careers> | null = null;
export function loadCareers(): Promise<Careers> {
  loading ??= Promise.all([import('./model'), import('../../data/market/live-companies/manifest.generated')]).then(([m, files]) => (ready = m.buildCareers(files.LIVE_COMPANY_FILES)));
  return loading;
}

export function useCareers(): { careers: Careers | null; failed: boolean } {
  const [careers, setCareers] = useState(ready);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (careers) return;
    let on = true;
    loadCareers().then((c) => on && setCareers(c), () => { loading = null; if (on) setFailed(true); });
    return () => { on = false; };
  }, [careers]);
  return { careers, failed };
}
