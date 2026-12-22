import React from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Copy,
  Check,
  Download,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import {
  ProjectBrief,
  BriefDemandEntry,
  getBriefHoursRange,
  getBriefEvidenceLevel,
} from '../briefCore';
import { domainColor, buildBriefText } from './briefHelpers';
import { loadFullBrief } from '../briefIndex';

const TIER_LABEL: Record<string, string> = {
  foundation: 'Foundation',
  core: 'Core',
  signature: 'Signature',
};

export function BriefCard({
  brief,
  demand,
  isSaved,
  coverageSkills,
  reasonLine,
  prerequisiteTitles,
  onOpen,
  onToggleSave,
  onCopyBullet,
  copied,
}: {
  brief: ProjectBrief;
  demand?: BriefDemandEntry;
  index?: number;
  isSaved: boolean;
  coverageSkills?: string[];
  reasonLine?: string;
  prerequisiteTitles?: string[];
  onOpen: () => void;
  onToggleSave: (id: string) => void;
  onCopyBullet: (id: string, text: string) => void;
  copied: boolean;
  showIndex?: boolean;
}) {
  const dc = domainColor(brief.domain);
  const evidence = getBriefEvidenceLevel(brief, demand);
  const liveCount = demand?.liveRoleCount ?? 0;

  return (
    <div
      className="shiny-edge-card group relative bg-black border border-charcoal rounded-lg p-4 sm:p-5 flex flex-col justify-between hover:border-white/40 transition-colors cursor-pointer space-y-3"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
    >
      <div className="space-y-2.5">
        {/* Badges row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {brief.tier && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-charcoal bg-near-black text-white">
                {TIER_LABEL[brief.tier] ?? brief.tier}
              </span>
            )}
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${dc.bg} ${dc.text} ${dc.border}`}>
              {brief.domain}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded border bg-near-black text-silver border-charcoal">
              {getBriefHoursRange(brief).label}
            </span>
          </div>
          <button
            id={`save-brief-${brief.id}`}
            onClick={(e) => { e.stopPropagation(); onToggleSave(brief.id); }}
            className="text-silver hover:text-white transition-colors p-1 shrink-0 z-10"
            title={isSaved ? 'Saved to plan' : 'Save to build plan'}
            aria-label={isSaved ? 'Remove from build plan' : 'Save to build plan'}
          >
            {isSaved
              ? <BookmarkCheck className="w-4 h-4 text-sky" />
              : <Bookmark className="w-4 h-4" />}
          </button>
        </div>

        {/* Title */}
        <h3 className="text-sm font-black text-white leading-snug group-hover:text-sky transition-colors">
          {brief.title}
        </h3>

        {/* The brief in everyday words */}
        {brief.plainIntro && (
          <p className="text-xs text-silver leading-relaxed line-clamp-3">{brief.plainIntro}</p>
        )}

        {/* One-line real-world anchor */}
        {brief.realWorldAnchor?.system && (
          <p className="text-xs text-silver leading-snug">
            <span className="text-white/80 font-medium">Real-world version: </span>
            {brief.realWorldAnchor.system}
          </p>
        )}

        {/* Reason line when suggested */}
        {reasonLine && (
          <p className="text-[11px] text-sky leading-snug border-l-2 border-sky/50 pl-2">
            {reasonLine}
          </p>
        )}

        {/* Prerequisites label in path view */}
        {prerequisiteTitles && prerequisiteTitles.length > 0 && (
          <p className="text-[11px] text-silver leading-snug">
            <span className="text-white/75 font-medium">Builds on: </span>
            {prerequisiteTitles.join(', ')}
          </p>
        )}
      </div>

      {/* Facts row: Demand + Evidence badge */}
      <div className="pt-2.5 border-t border-charcoal space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-silver">
            specific skills in <strong className="text-white">{liveCount}</strong> live-verified roles
          </span>
          {evidence === 'anchored-demand-backed' ? (
            <span className="inline-flex items-center gap-1 rounded border border-sky/40 bg-sky/10 px-1.5 py-0.5 text-[10px] font-bold text-sky">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              Demand-backed
            </span>
          ) : evidence === 'anchored' ? (
            <span className="inline-flex items-center gap-1 rounded border border-charcoal bg-near-black px-1.5 py-0.5 text-[10px] font-bold text-silver">
              <ExternalLink className="w-3 h-3 shrink-0" />
              Anchored
            </span>
          ) : null}
        </div>

        {/* Matched gaps or top canonical skills */}
        {coverageSkills && coverageSkills.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {coverageSkills.slice(0, 4).map((skill, i) => (
              <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-near-black text-sky font-bold border border-sky/30 inline-flex items-center gap-1">
                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{skill}</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="hidden sm:flex flex-wrap gap-1">
            {(brief.canonicalSkills || brief.techStack || []).slice(0, 4).map((item, i) => (
              <span key={i} className="text-[10px] px-2 py-0.5 rounded border bg-near-black border-charcoal text-silver font-medium">
                {item}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom actions — black bold white text per HireFlow UI rule */}
      <div className="pt-2 border-t border-charcoal flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="flex-1 min-h-[44px] sm:min-h-0 py-2 text-xs font-bold rounded bg-black text-white border border-white/25 hover:border-white/60 hover:bg-hover-gray transition-colors flex items-center justify-center gap-1.5"
        >
          View Full Brief <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onCopyBullet(brief.id, brief.portfolioBulletFormula); }}
          className="p-2 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded bg-black text-white border border-charcoal hover:border-white/50 hover:bg-hover-gray transition-colors"
          title="Copy resume bullet template"
          aria-label="Copy resume bullet template"
        >
          {copied ? <Check className="w-4 h-4 text-sky" /> : <Copy className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={async (e) => {
            e.stopPropagation();
            const full = (await loadFullBrief(brief.id)) ?? brief;
            const blob = new Blob([buildBriefText(full)], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `brief-${brief.id}.txt`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          className="p-2 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded bg-black text-white border border-charcoal hover:border-white/50 hover:bg-hover-gray transition-colors"
          title="Download full brief"
          aria-label="Download full brief"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
