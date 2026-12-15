// Read-quality and domain notices shown above the V6 Fit score (Classic and Spruce).
import React from 'react';
import type { AtsEngineResult } from '../../engine/types';
import { V6_STYLES, type V6Variant } from './styles';

export const RoasterNotices: React.FC<{ result: AtsEngineResult; variant: V6Variant }> = ({ result, variant }) => {
  const s = V6_STYLES[variant];
  const limited =
    (result.domainCapability && result.domainCapability.tier !== 'supported') ||
    (result.jdState && result.jdState !== 'supported_technical');
  const lowRead = result.confidence !== 'High' && Boolean(result.confidenceReason);
  // AI reading was asked for but did not run (quota, outage, no key): say so next to the score.
  const pipeline = (result as any).evidencePipeline as { mode?: string; reason?: string } | undefined;
  const aiFellBack = Boolean(pipeline && pipeline.mode !== 'ai+rules' && pipeline.reason);
  if (!limited && !lowRead && !aiFellBack) return null;
  return (
    <div className="space-y-2" data-testid="roaster-notices">
      {aiFellBack && (
        <p className={s.warn} data-testid="ai-fallback-notice">
          <strong>Rule engine only for this scan: </strong>
          {pipeline!.reason}
        </p>
      )}
      {lowRead && (
        <p className={s.warn}>
          <strong>Reading notice ({result.confidence} confidence): </strong>
          {result.confidenceReason}
        </p>
      )}
      {limited && (
        <p className={s.warn}>
          <strong>
            {result.domainCapability?.label || 'Domain coverage'} ({result.domainCapability?.tier || 'limited'}):{' '}
          </strong>
          {result.jdState === 'preferred_only'
            ? `Preferred-only JD: the post lists no Required skills, so the Fit score comes from its Preferred and Duties items. ${result.domainCapability?.reason || ''}`.trim()
            : result.domainCapability?.reason || 'HireFlow can read only part of this post.'}
          {result.applicationGuidance === 'Insufficient evidence to evaluate' && (
            <span className="block mt-1">Insufficient evidence to evaluate this post reliably; treat the Fit score as a rough guide.</span>
          )}
          {result.jobAnalysis?.unresolvedRequirements && result.jobAnalysis.unresolvedRequirements.length > 0 && (
            <span className="block mt-1">
              Clauses HireFlow could not map: {result.jobAnalysis.unresolvedRequirements.map((u) => u.rawText).join('; ')}
            </span>
          )}
        </p>
      )}
    </div>
  );
};
