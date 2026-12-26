// ============================================================
// HireFlow — Fresher Checks & Layout Honesty Panel (Stage 4)
// Evaluates Indian campus conventions, projects as primary evidence,
// toy-project elevation advice, and parser-friendliness heuristics
// ============================================================

import React, { useState } from 'react';
import {
  GraduationCap,
  FileCheck2,
  Trash2,
  Code2,
  Lightbulb,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { auditFresherText, FresherAuditResult } from '../../lib/ats/fresherAuditor';

interface FresherChecksPanelProps {
  resumeText: string;
  className?: string;
}

export function FresherChecksPanel({ resumeText, className = '' }: FresherChecksPanelProps) {
  const [isOpen, setIsOpen] = useState(true);

  if (!resumeText || !resumeText.trim()) return null;

  const auditResult: FresherAuditResult = auditFresherText(resumeText);

  return (
    <div className={`bg-near-black border border-charcoal rounded-lg p-4 sm:p-5 shadow-level-1 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-black border border-charcoal text-volt flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 stroke-[1.5px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-tight">Checks for students and freshers</h3>
            </div>
            <p className="text-xs text-silver mt-0.5">
              What to remove, what to link, and how to make your projects stand out.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsOpen((prev) => !prev)}
          className="text-silver hover:text-white p-1 rounded hover:bg-hover-gray transition-colors cursor-pointer"
        >
          {isOpen ? <ChevronUp className="w-4 h-4 stroke-[1.5px]" /> : <ChevronDown className="w-4 h-4 stroke-[1.5px]" />}
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 space-y-4 pt-3 border-t border-charcoal animate-fade-in text-xs">
          {/* 1. Parser-Friendliness & Layout Honesty (F13) */}
          <div className="bg-black border border-charcoal rounded p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-1.5 uppercase tracking-[1px]">
                <FileCheck2 className="w-3.5 h-3.5 text-volt stroke-[1.5px]" />
                Check your PDF by eye
              </span>
            </div>
            <p className="text-[11px] text-silver leading-relaxed">
              We read the text, so we cannot see columns or text boxes. Open your PDF: it should have one column, and you should be able to select and copy the text.
            </p>
          </div>

          {/* 2. Omittable Indian Campus Conventions */}
          {auditResult.omittableItemsFound.length > 0 ? (
            <div className="bg-black border border-pale-yellow/60 rounded p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-pale-yellow font-bold uppercase tracking-[1px]">
                <Trash2 className="w-3.5 h-3.5 shrink-0 stroke-[1.5px]" />
                <span>You can remove these ({auditResult.omittableItemsFound.length})</span>
              </div>
              <p className="text-[11px] text-silver">
                They take up space and do not help with a tech job:
              </p>
              <ul className="space-y-1.5 pl-1">
                {auditResult.checks
                  .filter((c) => c.category === 'indian_specific')
                  .map((c) => (
                    <li key={c.id} className="text-[11px] text-silver flex items-start gap-1.5">
                      <span className="text-pale-yellow font-bold">•</span>
                      <span>
                        <strong className="text-white">{c.title.replace('Optional to Remove: ', '')}:</strong> {c.suggestedAction}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <div className="bg-black border border-volt/60 rounded p-3 text-[11px] text-volt flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-volt shrink-0 stroke-[1.5px]" />
              <span>No declaration or extra personal details found. Good.</span>
            </div>
          )}

          {/* 3. GitHub & Live Link Provenance */}
          <div className="bg-black border border-charcoal rounded p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-white uppercase tracking-[1px]">
              <Code2 className="w-3.5 h-3.5 text-volt shrink-0 stroke-[1.5px]" />
              <span>Project links</span>
            </div>
            {auditResult.liveLinksDetected.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-silver">
                  Links found in your resume. Open each one to be sure it works:
                </p>
                {auditResult.liveLinksDetected.map((l, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-near-black p-2 rounded border border-charcoal font-mono text-[11px]">
                    <span className="text-volt truncate max-w-[280px]">{l.url}</span>
                    <span className="text-[10px] text-silver">{l.note}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-silver leading-relaxed">
                No GitHub or live project link found. For a student, a link to code you wrote is one of the best things to add.
              </p>
            )}
          </div>

          {/* 4. Toy-Project Elevation Suggestions */}
          {auditResult.distinctiveSuggestions.length > 0 && (
            <div className="bg-black border border-charcoal rounded p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-white font-bold uppercase tracking-[1px]">
                <Lightbulb className="w-3.5 h-3.5 text-volt shrink-0 stroke-[1.5px]" />
                <span>Make common projects stand out</span>
              </div>
              <p className="text-[11px] text-silver">
                Many students have these projects. You lose nothing for them, but these additions set yours apart:
              </p>
              <div className="space-y-2 pt-1">
                {auditResult.distinctiveSuggestions.map((sug, i) => {
                  const [title, desc] = sug.split(': ');
                  return (
                    <div key={i} className="bg-near-black p-2.5 rounded border border-charcoal">
                      <span className="font-bold text-white block text-[11px] mb-0.5 uppercase tracking-[1px]">{title}</span>
                      <p className="text-[11px] text-silver">{desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
