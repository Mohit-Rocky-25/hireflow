import React from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Copy,
  Check,
  Download,
} from 'lucide-react';
import { ProjectBrief, getBriefHoursRange , asList } from '../briefCore';
import { domainColor, DIFFICULTY_BADGE, buildBriefText } from './briefHelpers';
import { loadFullBrief } from '../briefIndex';

export function BriefCard({
  brief,
  index,
  isSaved,
  coverageSkills,
  onOpen,
  onToggleSave,
  onCopyBullet,
  copied,
  showIndex,
}: {
  brief: ProjectBrief;
  index?: number;
  isSaved: boolean;
  coverageSkills?: string[];
  onOpen: () => void;
  onToggleSave: (id: string) => void;
  onCopyBullet: (id: string, text: string) => void;
  copied: boolean;
  showIndex?: boolean;
}) {
  const dc = domainColor(brief.domain);

  return (
    <div
      className="shiny-edge-card group relative bg-black border border-charcoal rounded-lg p-4 sm:p-5 flex flex-col justify-between hover:border-volt transition-colors cursor-pointer space-y-3 sm:space-y-4"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}
    >
      {/* Top row */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap gap-1.5">
            {showIndex && index !== undefined && (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-near-black text-volt border border-charcoal">
                #{index + 1}
              </span>
            )}
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${dc.bg} ${dc.text} ${dc.border}`}>
              {brief.domain}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${DIFFICULTY_BADGE[brief.difficulty]}`}>
              {brief.difficulty}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border bg-near-black text-silver border-charcoal">
              {getBriefHoursRange(brief).label}
            </span>
          </div>
          <button
            id={`save-brief-${brief.id}`}
            onClick={(e) => { e.stopPropagation(); onToggleSave(brief.id); }}
            className="text-silver hover:text-volt transition-colors p-1 shrink-0 z-10"
            title={isSaved ? 'Saved to plan' : 'Save to build plan'}
          >
            {isSaved
              ? <BookmarkCheck className="w-4 h-4 text-volt" />
              : <Bookmark className="w-4 h-4" />}
          </button>
        </div>

        <h3 className="text-sm font-black text-white leading-snug mb-2 group-hover:text-volt transition-colors">
          {brief.title}
        </h3>
        <p className="hidden sm:block text-xs text-silver leading-relaxed line-clamp-3">
          {brief.problemStatement}
        </p>
      </div>

      {/* Covered skills & Tech stack (responsive 2-col inside card to prevent lengthy stretching) */}
      <div className="pt-3 border-t border-charcoal grid grid-cols-1 sm:grid-cols-2 gap-3">
        {coverageSkills && coverageSkills.length > 0 ? (
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-silver">Target Skills Addressed:</span>
            <div className="flex flex-wrap gap-1">
              {coverageSkills.map((skill, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-near-black text-volt font-bold border border-charcoal inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-volt shrink-0" aria-hidden="true" />
                  <span>{skill}</span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="hidden sm:block space-y-1.5">
            <span className="text-[11px] font-semibold text-silver">Estimated Commitment:</span>
            <div className="text-xs text-white font-medium">{getBriefHoursRange(brief).label}</div>
          </div>
        )}

        <div className="hidden sm:block space-y-1.5">
          <span className="text-[11px] font-semibold text-silver">Tech Stack:</span>
          <div className="flex flex-wrap gap-1">
            {brief.techStack.slice(0, 5).map((tech, i) => (
              <span key={i} className={`text-[10px] px-2 py-0.5 rounded border font-medium ${dc.bg} ${dc.text} ${dc.border}`}>
                {tech}
              </span>
            ))}
            {brief.techStack.length > 5 && (
              <span className="text-[10px] px-2 py-0.5 rounded border bg-black border-charcoal text-silver font-medium">
                +{brief.techStack.length - 5}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Scale target (clamped to prevent lengthy card overflow) */}
      {(brief.summary || brief.scaleTargets) && (
        <div className="hidden sm:block bg-near-black p-2.5 rounded border border-charcoal text-[11px] text-silver leading-snug">
          <strong className="text-white">{brief.summary ? 'What you build: ' : 'Suggested target: '}</strong>
          <span className="line-clamp-2">{brief.summary ?? asList(brief.scaleTargets)[0]}</span>
        </div>
      )}

      {/* Bottom actions */}
      <div className="pt-2 border-t border-charcoal flex items-center gap-2">
        <button
          onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="flex-1 min-h-[44px] sm:min-h-0 py-2 text-xs font-bold rounded bg-near-black hover:bg-hover-gray text-white hover:text-volt border border-charcoal transition-colors flex items-center justify-center gap-1.5"
        >
          View Full Brief <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onCopyBullet(brief.id, brief.portfolioBulletFormula); }}
          className="p-2 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded bg-near-black hover:bg-hover-gray text-silver hover:text-volt border border-charcoal transition-colors"
          title="Copy portfolio bullet formula"
        >
          {copied ? <Check className="w-4 h-4 text-volt" /> : <Copy className="w-4 h-4" />}
        </button>
        <button
          onClick={async (e) => { e.stopPropagation(); const full = (await loadFullBrief(brief.id)) ?? brief; const blob = new Blob([buildBriefText(full)], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `brief-${brief.id}.txt`; a.click(); URL.revokeObjectURL(url); }}
          className="p-2 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded bg-near-black hover:bg-hover-gray text-silver hover:text-volt border border-charcoal transition-colors"
          title="Download full brief"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
