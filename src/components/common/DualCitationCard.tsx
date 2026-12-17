// ============================================================
// HireFlow — Dual Citation Card Component (Stage 1B)
// Clearly separates verbatim text found in resume from AI interpretation
// ============================================================

import React from 'react';
import { FileText, Sparkles, CheckCircle2, HelpCircle } from 'lucide-react';

interface Props {
  verbatimQuote?: string;
  sourceLocation?: string;
  interpretationTitle: string;
  interpretationBody: string;
  whyItMatters?: string;
  actionableFix?: string;
  severity?: number;
}

export const DualCitationCard: React.FC<Props> = ({
  verbatimQuote,
  sourceLocation,
  interpretationTitle,
  interpretationBody,
  whyItMatters,
  actionableFix,
  severity,
}) => {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3.5 shadow-2xs">
      {/* 1. Grounded Source: Found in your resume */}
      {verbatimQuote ? (
        <div className="p-3 rounded-lg bg-near-black/80 border border-border-default/60 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-success-text">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Found in your resume text (verbatim check passed)
            </span>
            {sourceLocation && (
              <span className="text-silver font-mono text-[10px]">{sourceLocation}</span>
            )}
          </div>
          <blockquote className="italic font-mono text-foreground border-l-2 border-success-text/60 pl-2.5 my-1 text-[11px] leading-relaxed">
            "{verbatimQuote}"
          </blockquote>
          <div className="text-[10px] text-silver">
            Note: This confirms the phrase appears in your resume. It does not verify whether the claim is true or how an interviewer will interpret it.
          </div>
        </div>
      ) : (
        <div className="p-2.5 rounded-lg bg-near-black/40 border border-border/50 text-[11px] text-silver flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-silver shrink-0" />
          <span>General requirement gap (no matching phrase identified in your resume text)</span>
        </div>
      )}

      {/* 2. AI Interpretation (Check it yourself) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Deterministic Interpretation (Inspect directly)
            </span>
          </div>
          {severity !== undefined && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-silver bg-near-black">
              Severity {severity}/5
            </span>
          )}
        </div>

        <h4 className="text-sm font-bold text-foreground leading-snug">
          {interpretationTitle}
        </h4>

        <p className="text-xs text-foreground leading-relaxed">
          {interpretationBody}
        </p>

        {whyItMatters && (
          <div className="text-xs text-silver pt-1">
            <span className="font-semibold text-foreground">Why it matters: </span>
            {whyItMatters}
          </div>
        )}

        {actionableFix && (
          <div className="p-2.5 rounded-lg bg-near-black/60 border border-primary/20 text-xs text-foreground space-y-1">
            <span className="font-semibold text-primary block text-[11px]">Suggested Action:</span>
            <span>{actionableFix}</span>
          </div>
        )}
      </div>
    </div>
  );
};
