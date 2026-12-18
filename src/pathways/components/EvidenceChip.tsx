// ============================================================
// Pathways Architecture — Evidence Chip Component
// Constitution B4/H7: Every fact has an inspectable primary source.
// Zero UI arithmetic (Constitution E6).
// ============================================================

import React, { useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import type { EvidenceRef } from '../schema/types';
import { CAMPUS_FACTS_NOTE, STATUTORY_RULES_NOTE, confirmationFor, isEvidenceVerified } from '../dataStatus';

interface EvidenceChipProps {
  evidence?: EvidenceRef;
  label?: string;
}

export const EvidenceChip: React.FC<EvidenceChipProps> = ({ evidence, label }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!evidence) {
    return (
      <span className="inline-flex items-center text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
        {label || 'Unstated'}
      </span>
    );
  }

  const check = confirmationFor(evidence.rowId);

  // "differs" results are listed in the review report only: the AI can point at the wrong line of a
  // table, so a student is never shown "the official page differs" without a person checking it.
  // Data that was never confirmed on an official page shows no quote, no date and no
  // "official" link: only what is known about it (see ../dataStatus.ts).
  if (!isEvidenceVerified(evidence.subjectId, evidence.rowId)) {
    const note = evidence.subjectId?.startsWith('govt-') ? STATUTORY_RULES_NOTE : CAMPUS_FACTS_NOTE;
    return (
      <div className="relative inline-block text-left">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-1.5 text-xs font-mono px-2 py-0.5 rounded bg-amber-950/50 border border-amber-500/40 text-amber-200 hover:bg-amber-900/50 transition-colors cursor-pointer"
          title="This figure has not been verified"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span>Not verified</span>
        </button>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <div role="dialog" aria-label="About this figure" className="absolute z-50 left-0 mt-2 w-72 p-3.5 rounded-xl bg-zinc-950 border border-zinc-700 shadow-2xl text-left text-xs text-zinc-200">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                <span className="font-semibold text-amber-300 text-[12px]">Not verified</span>
                <button type="button" onClick={() => setIsOpen(false)} className="text-zinc-400 hover:text-white p-0.5 cursor-pointer" aria-label="Close">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 leading-relaxed text-zinc-300">{note}</p>
            </div>
          </>
        )}
      </div>
    );
  }

  // A fact confirmed by the live check shows that check's quote, page and date.
  const shown =
    check?.status === 'confirmed' && check.quote && check.url
      ? { snippet: check.quote, url: check.url, date: check.checkedOn, method: 'Quote found on the live page' }
      : { snippet: evidence.snippet, url: evidence.url, date: evidence.retrievedAt.slice(0, 10), method: `${evidence.extractedBy} (Deterministic Check)` };

  return (
    <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 text-xs font-mono px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60 transition-colors cursor-pointer"
        title="Click to view primary source evidence"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        <span>{check?.status === 'confirmed' ? 'Confirmed' : label || 'Sourced'}</span>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute z-50 left-0 mt-2 w-80 p-4 rounded-xl bg-zinc-950 border border-zinc-700 shadow-2xl text-left text-xs font-sans text-zinc-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
              <span className="font-semibold text-emerald-400 font-mono uppercase tracking-wider text-[11px]">
                Primary Source Evidence
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                aria-label="Close evidence"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 space-y-2">
              <div>
                <span className="text-[10px] text-zinc-400 uppercase font-mono block">Verbatim Sourced Snippet</span>
                <blockquote className="mt-1 p-2 rounded bg-zinc-900 border-l-2 border-emerald-500 italic text-zinc-300 font-mono text-[11px] leading-relaxed">
                  "{shown.snippet}"
                </blockquote>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-mono block">Publisher Type</span>
                  <span className="text-zinc-200 capitalize font-medium">{evidence.publisherType} ({evidence.sourceKind})</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-mono block">Extraction Method</span>
                  <span className="text-zinc-200 font-medium">{shown.method}</span>
                </div>
              </div>

              <div className="pt-1">
                <span className="text-[10px] text-zinc-400 uppercase font-mono block">Last Verified Date</span>
                <span className="text-zinc-300 font-mono text-[11px]">{shown.date}</span>
              </div>

              <div className="pt-2 border-t border-zinc-800/80">
                <a
                  href={shown.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] text-volt hover:underline font-mono"
                >
                  <span>Open Official Document / Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
