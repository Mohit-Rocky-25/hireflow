// ============================================================
// ATS Resume Roaster — Resume Rewrites Section (Stage 6)
// Before/after with diff, labelled breakdown, no-new-facts guard,
// and honest label: "AI suggestion: check every fact before using"
// ============================================================

import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import { WeakBulletRewrite } from '../engine/types';
import { RewriteCard } from './RewriteCard';
import { sanitizeAndGuardRewrite } from '../../../lib/ats/noNewFactsGuard';

interface ResumeRewritesSectionProps {
  rewrites: WeakBulletRewrite[];
  resumeRawText?: string;
}

export const ResumeRewritesSection: React.FC<ResumeRewritesSectionProps> = ({
  rewrites,
  resumeRawText = '',
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (rewrites.length === 0) return null;
  // Reports since 24 Dec 2026: the person's own line, one question from their field, no score on the line.
  if (rewrites.every((r) => r.question)) {
    return (
      <div className="bg-near-black rounded-lg p-5 sm:p-6 border border-charcoal space-y-4">
        <div>
          <h3 className="text-base font-bold text-white tracking-tight">Lines to make clearer</h3>
          <p className="text-xs text-silver mt-1">Answer one question about each line. Only your own words are used, and lines that already say enough are left alone.</p>
        </div>
        {rewrites.map((r) => <RewriteCard key={r.originalBullet} rewrite={r} />)}
      </div>
    );
  }

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="bg-near-black rounded-lg p-6 border border-charcoal shadow-level-1 space-y-6">
      {/* Header with Mandatory Honesty Label */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-charcoal">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white uppercase tracking-tight">Bullet Rewrites</h3>
          </div>
          <p className="text-xs text-silver mt-1">
            Your own facts, restructured as action, what, how and result. Nothing is added that you did not write: brackets mark what only you can fill in.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold uppercase tracking-[1px] bg-black text-silver border border-charcoal shrink-0">
          <HelpCircle className="w-3.5 h-3.5 text-silver stroke-[1.5px]" />
          <span>Rule-based template: check every fact</span>
        </div>
      </div>

      <div className="space-y-6">
        {rewrites.map((rw, idx) => {
          const key = `rewrite_${idx}`;

          // Run deterministic No-New-Facts Guard on the recommended rewrite.
          const recommended = rw.structuredRewrite || rw.templateRewrite;
          const guardResult = sanitizeAndGuardRewrite(recommended, rw.originalBullet, resumeRawText);
          const ifTrue = rw.rewriteIfTrue
            ? sanitizeAndGuardRewrite(rw.rewriteIfTrue, rw.originalBullet, resumeRawText).guardedRewrite
            : null;
          const issues = rw.issues && rw.issues.length > 0 ? rw.issues : [rw.weakness];

          const copyButton = (text: string, k: string, label: string) => (
            <button
              type="button"
              onClick={() => handleCopy(text, k)}
              className="text-[11px] font-bold text-volt hover:underline flex items-center gap-1 cursor-pointer uppercase tracking-[1px]"
            >
              {copiedKey === k ? (
                <>
                  <Check className="w-3 h-3 text-volt stroke-[1.5px]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 stroke-[1.5px]" /> {label}
                </>
              )}
            </button>
          );

          return (
            <div
              key={idx}
              className="p-4 sm:p-5 rounded-lg bg-black border border-charcoal space-y-4 hover:border-volt/60 transition-colors"
            >
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="font-bold text-danger uppercase tracking-[1px] text-[10px] bg-black px-2 py-0.5 rounded border border-danger/60">
                  Bullet quality: {rw.score} / 100
                </span>
                <span className="text-[11px] text-silver">#{idx + 1} of {rewrites.length}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded bg-near-black border border-charcoal space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[1.4px] text-silver block">Your bullet</span>
                  <p className="text-silver text-[12px] leading-relaxed">{rw.originalBullet}</p>
                </div>
                <div className="p-3.5 rounded bg-near-black border border-volt/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[1.4px] text-volt">Suggested rewrite</span>
                    {copyButton(guardResult.guardedRewrite, key, 'Copy')}
                  </div>
                  <p className="text-white text-[12px] leading-relaxed font-semibold">{guardResult.guardedRewrite}</p>
                  <p className="text-[10px] text-silver">Fill every [bracket] with what you actually did, or delete it.</p>
                </div>
              </div>

              {ifTrue && (
                <div className="p-3 rounded bg-near-black border border-charcoal text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[1.4px] text-white">Stronger version, only if you did this yourself</span>
                    {copyButton(ifTrue, `${key}_strong`, 'Copy')}
                  </div>
                  <p className="text-silver text-[12px] leading-relaxed">{ifTrue}</p>
                </div>
              )}

              <div className="bg-near-black p-3 rounded border border-charcoal text-xs space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[1.4px] text-silver block">What to fix</span>
                <ul className="space-y-1 text-[11px] text-silver list-disc pl-4">
                  {issues.map((iss, i) => (
                    <li key={i}>{iss}</li>
                  ))}
                </ul>
                {rw.keywordSwaps && rw.keywordSwaps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rw.keywordSwaps.map((ks, i) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 rounded border border-volt/60 text-volt">
                        {ks.from} → {ks.to}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {guardResult.plausibilityWarning && (
                <div className="p-2.5 bg-black border border-pale-yellow/60 rounded text-[11px] text-pale-yellow flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 stroke-[1.5px]" />
                  <span>{guardResult.plausibilityWarning}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
