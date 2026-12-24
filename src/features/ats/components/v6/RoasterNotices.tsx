// Read-quality and domain notices shown above the V6 Fit score.
import React from 'react';
import type { AtsEngineResult } from '../../engine/types';
import { roasterNotices } from './notices';
import { V6_STYLES, type V6Variant } from './styles';

export const RoasterNotices: React.FC<{ result: AtsEngineResult; variant: V6Variant }> = ({ result, variant }) => {
  const s = V6_STYLES[variant];
  const notices = roasterNotices(result);
  if (notices.length === 0) return null;
  return (
    <div className="space-y-2" data-testid="roaster-notices">
      {notices.map((n) => (
        <p key={n.id} className={s.warn} data-testid={n.id === 'ai_fallback' ? 'ai-fallback-notice' : undefined}>
          <strong>{n.title}</strong>
          {n.text}
          {n.extra.map((x) => (
            <span key={x} className="block mt-1">
              {x}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
};
