// ============================================================
// Build Brief — reading view.
// An editorial sheet: the brief reads top to bottom like a well-set document, with a rail on the
// side that keeps the facts (level, time, skills) and the actions (plan, copy, download) in reach,
// and a contents list that follows you as you scroll. No boxes around every paragraph, no badges
// that claim more than the brief says.
// ============================================================
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { X } from 'lucide-react';
import { ProjectBrief, getBriefHoursRange, asList } from '../bundleBriefs';
import { buildBriefText } from './briefHelpers';

const EASE = [0.22, 1, 0.36, 1] as const;

type Section = { id: string; title: string; render: () => React.ReactNode };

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
  const [copiedBullet, setCopiedBullet] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [active, setActive] = useState<string>('overview');
  const bodyRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const hours = getBriefHoursRange(brief);

  const copy = (text: string, done: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    done(true);
    setTimeout(() => done(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([buildBriefText(brief)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brief-${brief.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    setActive('overview');
  }, [brief.id]);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  const sections: Section[] = useMemo(() => {
    const list: Section[] = [];
    const useCases = brief.useCaseList ?? asList(brief.useCases);
    const hard = brief.hardParts ?? asList(brief.problemItSolves);
    const targets = brief.suggestedTargets ?? asList(brief.scaleTargets);
    const recruiter = brief.recruiterSignalList ?? asList(brief.recruiterSignal);

    list.push({
      id: 'overview',
      title: 'The problem',
      render: () => <p className="brief-prose">{brief.problemStatement}</p>,
    });
    if (brief.prerequisites?.length) list.push({ id: 'before', title: 'Before you start', render: () => <Bullets items={brief.prerequisites} /> });
    if (useCases?.length) list.push({ id: 'where', title: 'Where this is used', render: () => <Bullets items={useCases} /> });
    if (hard?.length) list.push({ id: 'hard', title: 'The hard parts', render: () => <Bullets items={hard} /> });
    list.push({
      id: 'architecture',
      title: 'How it fits together',
      render: () =>
        brief.architectureDetail ? (
          <div className="space-y-7">
            <p className="brief-prose">{brief.architectureDetail.overview}</p>
            <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {brief.architectureDetail.components.map((c) => (
                <div key={c.name} className="border-t border-charcoal py-3.5">
                  <dt className="text-[15px] font-semibold text-white">{c.name}</dt>
                  <dd className="mt-1 text-[14.5px] leading-relaxed text-silver">{c.responsibility}</dd>
                </div>
              ))}
            </dl>
            {brief.architectureDetail.dataFlow.length > 0 && (
              <div>
                <p className="mb-3 text-[13px] font-medium text-sky">What happens, in order</p>
                <ol className="space-y-2.5">
                  {brief.architectureDetail.dataFlow.map((step, i) => (
                    <li key={i} className="flex gap-4 text-[15px] leading-relaxed text-silver">
                      <span className="w-5 shrink-0 pt-px text-right font-mono text-[13px] text-sky">{i + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        ) : (
          <p className="brief-prose">{brief.architecture}</p>
        ),
    });
    if (brief.milestones?.length) {
      list.push({
        id: 'milestones',
        title: 'Build it in milestones',
        render: () => (
          <ol className="relative">
            <span aria-hidden="true" className="absolute bottom-3 left-[13px] top-3 w-px bg-charcoal" />
            {brief.milestones!.map((m, i) => (
              <li key={i} className="relative flex gap-5 pb-7 last:pb-0">
                <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-volt/50 bg-black text-[12.5px] font-semibold text-volt">
                  {m.stepNumber || i + 1}
                </span>
                <div className="pt-0.5">
                  <h4 className="text-[16px] text-white">{m.title}</h4>
                  {m.description && <p className="mt-1.5 text-[15px] leading-relaxed text-silver">{m.description}</p>}
                  <p className="mt-2 text-[14px] leading-relaxed text-sky">
                    <span className="font-semibold">Done when </span>
                    {m.doneWhen}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ),
      });
    }
    if (brief.selfChecks?.length) {
      list.push({
        id: 'checks',
        title: 'Check your own work',
        render: () => (
          <div>
            <p className="brief-prose mb-5">Run these in your own repo before you call it done. They are checks for you, not something HireFlow runs.</p>
            <div className="divide-y divide-charcoal border-y border-charcoal">
              {brief.selfChecks!.map((c, i) => (
                <div key={i} className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-[200px_1fr] sm:gap-6">
                  <p className="text-[15px] font-semibold text-white">{c.check}</p>
                  <div className="space-y-1 text-[14.5px] leading-relaxed">
                    <p className="text-silver">{c.howToVerify}</p>
                    <p className="text-sky">Passes when {lowerFirst(c.passWhen)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ),
      });
    } else if (brief.verificationRubric?.length) {
      list.push({ id: 'checks', title: 'Check your own work', render: () => <Bullets items={brief.verificationRubric} /> });
    }
    if (targets?.length) list.push({ id: 'targets', title: 'Targets to aim for', render: () => <Bullets items={targets} note="Adjust to your own laptop." /> });
    if (brief.stretchGoals?.length) list.push({ id: 'stretch', title: 'If you want more', render: () => <Bullets items={brief.stretchGoals} /> });
    if (brief.interviewTalkingPoints?.length) list.push({ id: 'interview', title: 'Be ready to explain', render: () => <Bullets items={brief.interviewTalkingPoints} /> });
    if (recruiter?.length) list.push({ id: 'recruiter', title: 'What a recruiter sees', render: () => <Bullets items={recruiter} /> });
    if (brief.starterDirectory) {
      list.push({
        id: 'layout',
        title: 'Suggested folder layout',
        render: () => (
          <pre className="overflow-x-auto rounded-xl border border-charcoal bg-black p-5 font-code text-[13px] leading-relaxed text-silver">{brief.starterDirectory}</pre>
        ),
      });
    }
    list.push({
      id: 'bullet',
      title: 'Your resume line',
      render: () => (
        <figure className="rounded-xl border border-volt/30 bg-volt/[0.04] p-5">
          <blockquote className="font-serif text-[18px] leading-relaxed text-white">{brief.portfolioBulletFormula}</blockquote>
          <figcaption className="mt-4 flex items-center justify-between gap-3 text-[13.5px] text-silver">
            <span>Fill in your own numbers once you have measured them.</span>
            <button type="button" onClick={() => copy(brief.portfolioBulletFormula, setCopiedBullet)} className="shrink-0 font-semibold text-volt hover:underline">
              {copiedBullet ? 'Copied' : 'Copy line'}
            </button>
          </figcaption>
        </figure>
      ),
    });
    return list;
  }, [brief, copiedBullet]);

  // Contents follows the reader.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace('brief-', ''));
      },
      { root, rootMargin: '0px 0px -65% 0px' },
    );
    root.querySelectorAll('section[id^="brief-"]').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [sections]);

  const goTo = (id: string) => {
    const root = bodyRef.current;
    const el = root?.querySelector(`#brief-${id}`) as HTMLElement | null;
    if (root && el) root.scrollTo({ top: el.offsetTop - 24, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={sheetRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`brief-title-${brief.id}`}
            initial={{ opacity: 0, y: 40, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="relative flex h-[94vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-t-2xl border border-charcoal bg-[#0c0c0a] shadow-2xl focus:outline-none sm:h-[90vh] sm:rounded-2xl"
          >
            <button
              id={`modal-close-${brief.id}`}
              type="button"
              onClick={onClose}
              aria-label="Close brief"
              title="Close (Esc)"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-charcoal bg-black/70 text-silver transition-colors hover:border-sky/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div ref={bodyRef} className="flex-1 overflow-y-auto">
              {/* Title block */}
              <header className="border-b border-charcoal px-6 pb-8 pt-10 sm:px-12 sm:pt-12">
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1, duration: 0.5, ease: EASE }}
                  className="text-[14px] font-medium text-sky"
                >
                  {brief.domain} · Build Brief
                </motion.p>
                <motion.h2
                  id={`brief-title-${brief.id}`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.16, duration: 0.6, ease: EASE }}
                  className="mt-3 max-w-[820px] pr-10 text-[30px] leading-[1.15] text-white sm:text-[40px]"
                >
                  {brief.title}
                </motion.h2>
                {brief.summary && (
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.24, duration: 0.6, ease: EASE }}
                    className="mt-5 max-w-[760px] font-serif text-[18px] leading-[1.65] text-[#dcdcd6]"
                  >
                    {brief.summary}
                  </motion.p>
                )}
                {brief.whoItsFor && (
                  <p className="mt-4 max-w-[760px] text-[15px] leading-relaxed text-silver">
                    <span className="text-white">Good fit for </span>
                    {lowerFirst(brief.whoItsFor)}
                  </p>
                )}
              </header>

              <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1fr)_300px]">
                {/* Reading column */}
                <article className="px-6 py-10 sm:px-12">
                  {sections.map((s, i) => (
                    <motion.section
                      key={s.id}
                      id={`brief-${s.id}`}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, root: bodyRef, margin: '-40px' }}
                      transition={{ duration: 0.55, ease: EASE }}
                      className="mb-14 max-w-[720px] scroll-mt-6 last:mb-4"
                    >
                      <div className="mb-5 flex items-baseline gap-3">
                        <span className="font-mono text-[13px] text-silver/60">{String(i + 1).padStart(2, '0')}</span>
                        <h3 className="text-[24px] leading-tight text-white">{s.title}</h3>
                      </div>
                      {s.render()}
                    </motion.section>
                  ))}
                  {brief.safetyNote && (
                    <p className="max-w-[720px] border-l-2 border-[#ffb35c]/60 pl-4 text-[14.5px] leading-relaxed text-[#ffc785]">
                      {brief.safetyNote}
                    </p>
                  )}
                </article>

                {/* Rail */}
                <aside className="border-t border-charcoal px-6 py-8 sm:px-12 lg:border-l lg:border-t-0 lg:px-7 lg:pb-10 lg:pt-16">
                  <div className="space-y-8 lg:sticky lg:top-14">
                    <dl className="space-y-4 text-[14px]">
                      <Fact label="Level" value={capitalise(brief.difficulty)} />
                      <Fact label="Time" value={hours.label} hint={hours.assumption} />
                      <Fact label="Cost" value="Free tools, runs on your laptop" />
                    </dl>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleSave(brief.id)}
                        className={`h-11 w-full rounded-xl text-[14.5px] font-semibold transition-colors ${
                          isSaved ? 'border border-volt/50 bg-volt/10 text-volt' : 'bg-volt !text-black hover:bg-[#ebf059]'
                        }`}
                      >
                        {isSaved ? 'In your build plan' : 'Add to Plan'}
                      </button>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => copy(buildBriefText(brief), setCopiedFull)}
                          className="h-10 rounded-xl border border-charcoal text-[13.5px] font-medium text-white transition-colors hover:border-sky/50 hover:text-sky"
                        >
                          {copiedFull ? 'Copied' : 'Copy brief'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="h-10 rounded-xl border border-charcoal text-[13.5px] font-medium text-white transition-colors hover:border-sky/50 hover:text-sky"
                        >
                          Download
                        </button>
                      </div>
                    </div>

                    <nav aria-label="Brief contents" className="hidden lg:block">
                      <p className="mb-3 text-[13px] font-medium text-silver">Contents</p>
                      <ul className="space-y-0.5 border-l border-charcoal">
                        {sections.map((s) => {
                          const on = active === s.id;
                          return (
                            <li key={s.id} className="relative">
                              {on && <motion.span layoutId="brief-toc" className="absolute -left-px top-0 h-full w-[2px] bg-sky" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
                              <button
                                type="button"
                                onClick={() => goTo(s.id)}
                                className={`block w-full py-1.5 pl-4 text-left text-[13.5px] transition-colors ${on ? 'text-white' : 'text-silver/70 hover:text-white'}`}
                              >
                                {s.title}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </nav>

                    <div>
                      <p className="mb-3 text-[13px] font-medium text-silver">Skills it proves</p>
                      <div className="flex flex-wrap gap-1.5">
                        {brief.coveredSkills.map((skill) => (
                          <span key={skill} className="rounded-md border border-sky/25 bg-sky/[0.06] px-2 py-1 text-[12.5px] text-sky">
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-3 text-[13px] font-medium text-silver">Tech stack</p>
                      <p className="text-[14px] leading-relaxed text-white">{brief.techStack.join(' · ')}</p>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-charcoal pb-3">
      <dt className="text-silver">{label}</dt>
      <dd className="text-right text-white" title={hint}>
        {value}
      </dd>
    </div>
  );
}

function Bullets({ items, note }: { items?: string[]; note?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <ul className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3.5 text-[16px] leading-[1.65] text-[#d4d4ce]">
            <span aria-hidden="true" className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-sky/80" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-3 text-[13.5px] text-silver/80">{note}</p>}
    </div>
  );
}

function lowerFirst(s: string) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
function capitalise(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
