// ============================================================
// Legacy "?my=<section>" overlay links. There is now one My Space, at /my-space; any old link that
// opened the overlay is sent there (with ?audit= kept), so there are never two versions of it.
// ============================================================

import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const SECTION_PATH: Record<string, string> = {
  overview: '/my-space',
  scans: '/my-space/scans',
  plan: '/my-space/plan',
  targets: '/my-space/library?tab=targets',
  resumes: '/my-space/library?tab=resumes',
  profile: '/my-space/account',
};

export function mySpacePathForLegacyParam(my: string | null, auditId: string | null): string | null {
  if (!my) return null;
  if (auditId) return `/my-space/scans?audit=${encodeURIComponent(auditId)}`;
  return SECTION_PATH[my] || '/my-space';
}

export const MySpaceSheet: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const target = mySpacePathForLegacyParam(searchParams.get('my'), searchParams.get('audit'));

  useEffect(() => {
    if (target) navigate(target, { replace: true });
  }, [target, navigate]);

  return null;
};
