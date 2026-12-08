import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  Home,
  Clock,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Target,
  Code2,
  Terminal,
  ShieldCheck,
  X,
  Download,
  Zap,
  TrendingUp,
  AlertCircle,
  Globe,
  CheckCircle2,
  FolderTree,
  BookOpen,
  Layers,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { ProjectBrief, getBriefHoursRange, asList } from '../bundleBriefs';
import { domainColor, DIFFICULTY_BADGE, buildBriefText } from './briefHelpers';

export function BriefDetailModal({
  brief,
  onClose,
  isSaved,
  onToggleSave,
}: {
  brief: ProjectBrief;
  onClose: () => void;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [copiedBullet, setCopiedBullet] = useState(false);
  const [copiedFull, setCopiedFull]     = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const dc = domainColor(brief.domain);

  const bodyRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const handleCopyBullet = () => {
    navigator.clipboard.writeText(brief.portfolioBulletFormula);
    setCopiedBullet(true);
    setTimeout(() => setCopiedBullet(false), 2200);
  };

  const handleCopyFull = () => {
    navigator.clipboard.writeText(buildBriefText(brief));
    setCopiedFull(true);
    setTimeout(() => setCopiedFull(false), 2200);
  };

  const handleDownload = () => {
    const blob = new Blob([buildBriefText(brief)], { type: 'text/plain;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `brief-${brief.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // Guaranteed scroll to the very top on open & whenever brief changes
  useLayoutEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [brief.id]);

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus modal container so browser doesn't scroll to bottom buttons
    modalRef.current?.focus();

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setShowScrollTop(e.currentTarget.scrollTop > 220);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5 overflow-hidden animate-fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-near-black border border-charcoal rounded-lg max-w-3xl w-full shadow-2xl flex flex-col h-[90vh] max-h-[850px] overflow-hidden focus:outline-none"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-charcoal rounded-t-lg shrink-0 bg-black">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border ${dc.bg} ${dc.text} ${dc.border}`}>
                  {brief.domain}
                </span>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border ${DIFFICULTY_BADGE[brief.difficulty]}`}>
                  {brief.difficulty}
                </span>
                <span className="text-[10px] font-semibold text-silver flex items-center gap-1" title={getBriefHoursRange(brief).assumption}>
                  <Clock className="w-3 h-3 text-silver" /> {getBriefHoursRange(brief).label}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-emerald-500/40 text-emerald-400 bg-emerald-950/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" /> Evidence: Verified
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-charcoal text-silver bg-black">
                  Zero INR Cost · 100% Local Run
                </span>
              </div>
              <h2 className="text-xl font-black text-white leading-snug">{brief.title}</h2>
              <p className="text-[11px] text-silver mt-0.5 italic">{getBriefHoursRange(brief).assumption}</p>
            </div>

            {/* Navigation & Close Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-near-black border border-charcoal text-silver hover:text-white hover:border-volt hover:bg-hover-gray transition-colors cursor-pointer"
                title="Back to all briefs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); navigate('/'); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-near-black border border-charcoal text-silver hover:text-white hover:border-volt hover:bg-hover-gray transition-colors cursor-pointer"
                title="Go Home"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
              <button
                id={`modal-close-${brief.id}`}
                onClick={onClose}
                className="w-8 h-8 rounded flex items-center justify-center bg-near-black border border-charcoal text-silver hover:text-white hover:border-volt hover:bg-hover-gray transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Action buttons row */}
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <button
              onClick={handleCopyFull}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-black border border-charcoal hover:border-volt text-silver hover:text-white transition-colors cursor-pointer"
              title="Copy complete brief to clipboard"
            >
              {copiedFull ? <Check className="w-3.5 h-3.5 text-volt" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedFull ? 'Copied!' : 'Copy Full Brief'}
            </button>
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-black border border-charcoal hover:border-volt text-silver hover:text-white transition-colors cursor-pointer"
              title="Download as .txt file"
            >
              <Download className="w-3.5 h-3.5 text-silver" />
              Download .txt
            </button>
            <button
              onClick={() => onToggleSave(brief.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-near-black border-volt text-volt'
                  : 'bg-black border-charcoal text-silver hover:border-volt hover:text-white'
              }`}
            >
              {isSaved ? <BookmarkCheck className="w-3.5 h-3.5 text-volt" /> : <Bookmark className="w-3.5 h-3.5" />}
              {isSaved ? 'In Build Plan' : 'Add to Plan'}
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div
          ref={bodyRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 relative focus:outline-none bg-near-black"
        >
          {/* Summary */}
          {(brief.summary || brief.whoItsFor) && (
            <section className="space-y-1.5">
              {brief.summary && <p className="text-base text-white leading-relaxed">{brief.summary}</p>}
              {brief.whoItsFor && <p className="text-sm text-silver"><span className="font-bold text-volt">Good fit for: </span>{brief.whoItsFor}</p>}
            </section>
          )}

          <BriefSection icon={<AlertCircle className="w-3.5 h-3.5 text-volt" />} title="The problem">
            <p className="text-sm text-silver leading-relaxed bg-black p-4 rounded border border-charcoal">{brief.problemStatement}</p>
          </BriefSection>

          <BriefList icon={<BookOpen className="w-3.5 h-3.5 text-volt" />} title="Before you start" items={brief.prerequisites} />
          <BriefList icon={<Globe className="w-3.5 h-3.5 text-volt" />} title="Where this is used" items={brief.useCaseList ?? asList(brief.useCases)} />
          <BriefList icon={<Zap className="w-3.5 h-3.5 text-pale-yellow" />} title="The hard parts" items={brief.hardParts ?? asList(brief.problemItSolves)} />

          {/* Architecture */}
          <BriefSection icon={<Code2 className="w-3.5 h-3.5 text-volt" />} title="Architecture">
            {brief.architectureDetail ? (
              <div className="space-y-3 bg-black p-4 rounded border border-charcoal">
                <p className="text-sm text-silver leading-relaxed">{brief.architectureDetail.overview}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {brief.architectureDetail.components.map((c) => (
                    <div key={c.name} className="p-2.5 rounded border border-charcoal bg-near-black">
                      <p className="text-xs font-bold text-white">{c.name}</p>
                      <p className="text-xs text-silver leading-relaxed">{c.responsibility}</p>
                    </div>
                  ))}
                </div>
                {brief.architectureDetail.dataFlow.length > 0 && (
                  <ol className="space-y-1 list-decimal list-inside text-xs text-silver">
                    {brief.architectureDetail.dataFlow.map((step, i) => <li key={i}>{step}</li>)}
                  </ol>
                )}
              </div>
            ) : (
              <p className="text-sm text-silver leading-relaxed bg-black p-4 rounded border border-charcoal">{brief.architecture}</p>
            )}
          </BriefSection>

          {/* Tech Stack */}
          <BriefSection icon={<Layers className="w-3.5 h-3.5 text-volt" />} title="Tech stack">
            <div className="flex flex-wrap gap-2">
              {brief.techStack.map((tech, i) => (
                <span key={i} className="text-xs font-mono px-2.5 py-1 rounded bg-black border border-charcoal text-silver">{tech}</span>
              ))}
            </div>
          </BriefSection>

          {/* Milestones */}
          {brief.milestones && brief.milestones.length > 0 && (
            <BriefSection icon={<CheckCircle2 className="w-3.5 h-3.5 text-volt" />} title="Build it in milestones">
              <div className="space-y-2">
                {brief.milestones.map((m, i) => (
                  <div key={i} className="bg-black p-3.5 rounded border border-charcoal space-y-1.5 text-xs">
                    <span className="font-bold text-volt">{m.stepNumber || i + 1}. {m.title}</span>
                    {m.description && <p className="text-silver leading-relaxed">{m.description}</p>}
                    <p className="text-emerald-400"><span className="font-bold text-emerald-300">Done when: </span>{m.doneWhen}</p>
                  </div>
                ))}
              </div>
            </BriefSection>
          )}

          {/* Self-checks */}
          {brief.selfChecks && brief.selfChecks.length > 0 ? (
            <BriefSection icon={<ShieldCheck className="w-3.5 h-3.5 text-volt" />} title="Check your own work">
              <p className="text-xs text-silver">Run these in your repo before you call it done. They are checks for you, not something HireFlow runs.</p>
              <div className="space-y-2">
                {brief.selfChecks.map((c, i) => (
                  <div key={i} className="bg-black p-3 rounded border border-charcoal text-xs space-y-1">
                    <p className="font-bold text-white">{c.check}</p>
                    <p className="text-silver"><span className="font-bold text-volt">How: </span>{c.howToVerify}</p>
                    <p className="text-emerald-400"><span className="font-bold text-emerald-300">Pass when: </span>{c.passWhen}</p>
                  </div>
                ))}
              </div>
            </BriefSection>
          ) : (
            <BriefList icon={<ShieldCheck className="w-3.5 h-3.5 text-volt" />} title="Check your own work" items={brief.verificationRubric} />
          )}

          <BriefList icon={<TrendingUp className="w-3.5 h-3.5 text-pale-yellow" />} title="Suggested targets (adjust to your hardware)" items={brief.suggestedTargets ?? asList(brief.scaleTargets)} />
          <BriefList icon={<Sparkles className="w-3.5 h-3.5 text-volt" />} title="Stretch goals" items={brief.stretchGoals} />
          <BriefList icon={<MessageSquare className="w-3.5 h-3.5 text-volt" />} title="Be ready to explain in interviews" items={brief.interviewTalkingPoints} />
          <BriefList icon={<TrendingUp className="w-3.5 h-3.5 text-volt" />} title="What a recruiter sees in your repo" items={brief.recruiterSignalList ?? asList(brief.recruiterSignal)} />

          {/* Starter directory */}
          {brief.starterDirectory && (
            <BriefSection icon={<FolderTree className="w-3.5 h-3.5 text-volt" />} title="Suggested folder layout">
              <pre className="text-xs text-silver font-mono bg-black p-4 rounded border border-charcoal overflow-x-auto">{brief.starterDirectory}</pre>
            </BriefSection>
          )}

          {brief.safetyNote && (
            <p className="text-xs text-amber-400 bg-black p-3 rounded border border-amber-500/30"><span className="font-bold">Safety: </span>{brief.safetyNote}</p>
          )}

          {/* Portfolio Bullet Formula */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
                <Terminal className="w-3.5 h-3.5 text-volt" /> Resume Bullet Formula
              </h3>
              <button
                onClick={handleCopyBullet}
                className="text-xs text-volt hover:underline flex items-center gap-1 transition-colors cursor-pointer font-bold"
              >
                {copiedBullet ? <Check className="w-3 h-3 text-volt" /> : <Copy className="w-3 h-3" />}
                {copiedBullet ? 'Copied!' : 'Copy Bullet'}
              </button>
            </div>
            <div className="p-4 rounded bg-black border border-charcoal font-mono text-sm text-volt leading-relaxed">
              &quot;{brief.portfolioBulletFormula}&quot;
            </div>
          </section>

          {/* Covered Skills */}
          <section className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-silver">Skills Demonstrated</h3>
            <div className="flex flex-wrap gap-1.5">
              {brief.coveredSkills.map((skill, i) => (
                <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-black border border-charcoal text-silver font-medium">
                  {skill}
                </span>
              ))}
            </div>
          </section>

          {/* Floating Back to Top Button */}
          {showScrollTop && (
            <div className="sticky bottom-2 flex justify-end z-20 pointer-events-none">
              <button
                type="button"
                onClick={() => bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-black border border-charcoal shadow-xl text-xs font-bold text-silver hover:text-volt hover:border-volt transition-colors cursor-pointer"
                title="Scroll back to top of brief"
              >
                <ArrowUp className="w-3.5 h-3.5 text-volt" />
                <span>Back to Top</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-charcoal flex items-center justify-between gap-3 rounded-b-lg bg-black shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded border border-charcoal bg-near-black hover:bg-hover-gray text-silver hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Project Briefs
            </button>
            <button
              onClick={() => { onClose(); navigate('/'); }}
              className="px-3 py-2 text-xs font-bold rounded border border-charcoal bg-near-black hover:bg-hover-gray text-silver hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" /> Home
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded border border-charcoal bg-near-black hover:bg-hover-gray text-silver hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-silver" /> Download Brief
            </button>
            <button
              onClick={() => { onToggleSave(brief.id); onClose(); }}
              className="px-4 py-2 text-xs font-black rounded bg-volt hover:bg-[#1d1d1d] text-[#151515] hover:text-white border border-volt transition-colors cursor-pointer"
            >
              {isSaved ? 'Remove from Build Plan' : '+ Add to My Build Plan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BriefSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">{icon} {title}</h3>
      {children}
    </section>
  );
}

function BriefList({ icon, title, items }: { icon: React.ReactNode; title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <BriefSection icon={icon} title={title}>
      <ul className="space-y-1.5 bg-black p-4 rounded border border-charcoal">
        {items.map((it, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-silver leading-relaxed">
            <span className="text-volt mt-0.5">•</span><span>{it}</span>
          </li>
        ))}
      </ul>
    </BriefSection>
  );
}
