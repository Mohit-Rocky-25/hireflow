/**
 * HireFlow v4: Annotated Resume View Component (D16)
 * Renders candidate text with character-span highlights (Red/Amber/Green),
 * side-rail inspect drawer, rewrite suggestions, and view mode toggles.
 */

import React, { useState, useMemo } from 'react';
import {
  FileText,
  Eye,
  Code,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Check,
  ArrowRight,
  X,
  Binary,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { generateResumeAnnotations, ResumeAnnotationSpan } from '../lib/annotateResume';
import { MetricFeedbackWidget } from '../../../components/common/MetricFeedbackWidget';
import { parseResume } from '../../../lib/ats/parseResume';

export interface AnnotatedResumeViewProps {
  resumeText: string;
  targetSkills?: string[];
  onApplyRewrite?: (originalText: string, rewriteText: string) => void;
  className?: string;
}

export function AnnotatedResumeView({
  resumeText,
  targetSkills = [],
  onApplyRewrite,
  className = '',
}: AnnotatedResumeViewProps) {
  const [viewMode, setViewMode] = useState<'annotated' | 'clean' | 'raw' | 'ats_stream'>('annotated');
  const [activeAnnotation, setActiveAnnotation] = useState<ResumeAnnotationSpan | null>(null);

  const parsedResume = useMemo(() => {
    return parseResume(resumeText);
  }, [resumeText]);

  const annotations = useMemo(() => {
    return generateResumeAnnotations(resumeText, targetSkills);
  }, [resumeText, targetSkills]);

  const redCount = annotations.filter((a) => a.severity === 'red').length;
  const amberCount = annotations.filter((a) => a.severity === 'amber').length;
  const greenCount = annotations.filter((a) => a.severity === 'green').length;

  // Render annotated text by slicing non-overlapping spans
  const renderAnnotatedContent = () => {
    if (!resumeText) return null;

    const elements: React.ReactNode[] = [];
    let lastIndex = 0;

    for (const ann of annotations) {
      if (ann.start < lastIndex) continue; // Skip overlapping
      if (ann.start > lastIndex) {
        elements.push(
          <span key={`text_${lastIndex}`}>{resumeText.slice(lastIndex, ann.start)}</span>
        );
      }

      const styleClasses =
        ann.severity === 'red'
          ? 'underline decoration-wavy decoration-rose-500 bg-danger-text/10 text-danger-text cursor-pointer hover:bg-danger-text/20'
          : ann.severity === 'amber'
          ? 'underline decoration-amber-500 bg-warning-text/10 text-warning-text cursor-pointer hover:bg-warning-text/20'
          : 'bg-success-text/10 text-success-text font-medium cursor-pointer hover:bg-success-text/20 border-b border-success-text/40';

      elements.push(
        <mark
          key={ann.id}
          onClick={() => setActiveAnnotation(ann)}
          className={`px-1 py-0.5 rounded transition-colors ${styleClasses}`}
          title={`${ann.title} (Click to inspect)`}
        >
          {resumeText.slice(ann.start, ann.end)}
        </mark>
      );

      lastIndex = ann.end;
    }

    if (lastIndex < resumeText.length) {
      elements.push(
        <span key={`text_end`}>{resumeText.slice(lastIndex)}</span>
      );
    }

    return elements;
  };

  const handleApplyRewrite = () => {
    if (activeAnnotation && activeAnnotation.suggestedRewrite && onApplyRewrite) {
      onApplyRewrite(activeAnnotation.text, activeAnnotation.suggestedRewrite);
      setActiveAnnotation(null);
    }
  };

  return (
    <div className={`rounded-xl border border-charcoal bg-near-black/60 overflow-hidden ${className}`}>
      {/* View Header with Mode Toggles & Summary Badges */}
      <div className="border-b border-charcoal bg-black/70 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-success-text" />
          <span className="font-bold text-white uppercase tracking-wider text-[11px]">
            Annotated Resume Scanner (D16)
          </span>

          {/* Counts */}
          <div className="flex items-center gap-1.5 ml-2">
            {redCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger-text/10 text-danger-text border border-danger-text/20 text-[10px] font-bold">
                <XCircle className="h-3 w-3" /> {redCount} Weak
              </span>
            )}
            {amberCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-text/10 text-warning-text border border-warning-text/20 text-[10px] font-bold">
                <AlertTriangle className="h-3 w-3" /> {amberCount} Amber
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-text/10 text-success-text border border-success-text/20 text-[10px] font-bold">
              <CheckCircle2 className="h-3 w-3" /> {greenCount} Strong
            </span>
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center p-0.5 bg-near-black border border-charcoal rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('annotated')}
            className={`px-3 py-1 rounded text-xs font-medium transition ${
              viewMode === 'annotated' ? 'bg-black text-white font-bold' : 'text-silver hover:text-white'
            } border border-white/25`}
          >
            Annotated View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('clean')}
            className={`px-3 py-1 rounded text-xs font-medium transition ${
              viewMode === 'clean' ? 'bg-black text-white font-bold' : 'text-silver hover:text-white'
            } border border-white/25`}
          >
            Clean Text
          </button>
          <button
            type="button"
            onClick={() => setViewMode('raw')}
            className={`px-3 py-1 rounded text-xs font-medium transition ${
              viewMode === 'raw' ? 'bg-black text-white font-bold' : 'text-silver hover:text-white'
            } border border-white/25`}
          >
            Raw Source
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ats_stream')}
            className={`px-3 py-1 rounded text-xs font-medium transition flex items-center gap-1.5 ${
              viewMode === 'ats_stream' ? 'bg-black text-white font-bold' : 'text-silver hover:text-white'
            } border border-white/25`}
          >
            <Binary className="w-3.5 h-3.5" />
            What ATS Sees
          </button>
        </div>
      </div>

      {/* Main Container Split: Text View & Side Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
        {/* Text View Area */}
        <div className={`p-5 overflow-y-auto max-h-[600px] font-mono text-xs leading-relaxed text-foreground whitespace-pre-wrap ${
          activeAnnotation ? 'lg:col-span-8 border-r border-charcoal' : 'lg:col-span-12'
        }`}>
          {viewMode === 'annotated' && renderAnnotatedContent()}
          {viewMode === 'clean' && resumeText}
          {viewMode === 'raw' && (
            <pre className="text-silver font-mono text-[11px] leading-relaxed">
              {resumeText}
            </pre>
          )}
          {viewMode === 'ats_stream' && (
            <div className="space-y-4 font-sans text-xs">
              {/* ATS Ingestion Header & Verification Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-black/80 border border-charcoal">
                <div>
                  <div className="text-xs text-silver font-bold uppercase tracking-wider">Candidate Name</div>
                  <div className="text-base font-bold text-success-text truncate mt-1">
                    {parsedResume.contact.name || 'Not Detected'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-silver font-bold uppercase tracking-wider">Contact Extracted</div>
                  <div className="text-xs font-bold text-foreground mt-1">
                    <span>{parsedResume.contact.email ? 'Email Found' : 'Email Missing'}</span>
                    <span> · </span>
                    <span>{parsedResume.contact.phone ? 'Phone Found' : 'Phone Missing'}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-silver font-bold uppercase tracking-wider">Token Count</div>
                  <div className="text-base font-mono font-bold text-foreground mt-1">
                    {resumeText.split(/\s+/).filter(Boolean).length} tokens
                  </div>
                </div>
                <div>
                  <div className="text-xs text-silver font-bold uppercase tracking-wider">Parsing Status</div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-success-text mt-1">
                    <ShieldCheck className="w-4 h-4 text-success-text" /> Linear Single-Column
                  </div>
                </div>
              </div>

              {/* Detected Sections Matrix */}
              <div className="p-3.5 rounded-lg bg-black/50 border border-charcoal">
                <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2.5">
                  Resume Section Mapping (how HireFlow read your sections)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {[
                    { id: 'summary', label: 'Summary', found: Boolean(parsedResume.sections.summary && parsedResume.sections.summary.trim()) },
                    { id: 'skills', label: 'Skills', found: Boolean(parsedResume.sections.skills && parsedResume.sections.skills.length > 0) },
                    { id: 'experience', label: 'Experience', found: Boolean(parsedResume.sections.experience && parsedResume.sections.experience.length > 0) },
                    { id: 'projects', label: 'Projects', found: Boolean(parsedResume.sections.projects && parsedResume.sections.projects.length > 0) },
                    { id: 'education', label: 'Education', found: Boolean(parsedResume.sections.education && parsedResume.sections.education.length > 0) },
                    { id: 'certifications', label: 'Certifications', found: Boolean(parsedResume.sections.rawSections?.certifications) },
                  ].map((sec) => (
                    <div
                      key={sec.id}
                      className={`p-2.5 rounded border text-center ${
                        sec.found
                          ? 'bg-success-text/10 border-success-text/25 text-success-text'
                          : 'bg-near-black border-charcoal text-silver'
                      }`}
                    >
                      <div className="text-xs font-bold">{sec.label}</div>
                      <div className="text-[11px] font-semibold mt-0.5">{sec.found ? 'Parsed' : 'Missing'}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Raw Parsed Stream */}
              <div className="p-3.5 rounded-lg bg-black/60 border border-charcoal font-mono text-xs text-foreground">
                <div className="text-xs font-bold uppercase tracking-wider text-silver font-sans mb-2">
                  Raw Parsed Token Stream (Exactly how ATS engines index your text)
                </div>
                <pre className="max-h-[340px] overflow-y-auto whitespace-pre-wrap leading-relaxed text-success-text/90 text-xs">
                  {resumeText
                    .split('\n')
                    .map((line, idx) => `[TOKEN_${String(idx + 1).padStart(3, '0')}] ${line}`)
                    .join('\n')}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Side Rail: Finding Inspector & Rewrite */}
        {activeAnnotation && (
          <div className="lg:col-span-4 bg-black/80 p-4 flex flex-col justify-between space-y-4 text-xs">
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-silver tracking-wider">
                    Rule Triggered: {activeAnnotation.ruleId}
                  </span>
                  <h3 className="text-sm font-bold text-white mt-0.5">{activeAnnotation.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAnnotation(null)}
                  className="rounded p-1 text-silver hover:text-white hover:bg-hover-gray"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Original snippet */}
              <div className="rounded-lg border border-charcoal bg-near-black/60 p-3">
                <span className="text-[10px] uppercase font-semibold text-silver block mb-1">
                  Target Text:
                </span>
                <p className="font-mono text-white text-xs bg-black p-2 rounded border border-charcoal/80">
                  "{activeAnnotation.text}"
                </p>
              </div>

              {/* Explanation */}
              <div>
                <span className="text-[10px] uppercase font-semibold text-silver block mb-1">
                  Why this matters:
                </span>
                <p className="text-foreground leading-relaxed text-xs">
                  {activeAnnotation.message}
                </p>
              </div>

              {/* Suggested Rewrite */}
              {activeAnnotation.suggestedRewrite && (
                <div className="rounded-lg border border-success-text/30 bg-success-bg/20 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-success-text font-semibold text-xs">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Suggested High-Impact Rewrite</span>
                  </div>
                  <p className="font-mono text-success-text text-xs bg-black/80 p-2 rounded border border-success-text/20">
                    "{activeAnnotation.suggestedRewrite}"
                  </p>
                  {onApplyRewrite && (
                    <button
                      type="button"
                      onClick={handleApplyRewrite}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white hover:bg-hover-gray transition-colors shadow-sm border border-white/25"
                    >
                      <span>Apply Rewrite to Resume</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Per-finding feedback widget */}
            <div className="pt-3 border-t border-charcoal">
              <MetricFeedbackWidget ruleId={activeAnnotation.ruleId} targetKind="finding" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
