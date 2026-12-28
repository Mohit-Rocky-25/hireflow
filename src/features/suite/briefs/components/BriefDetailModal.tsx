// ============================================================
// Build Brief — reading view (HireFlow Brief Method v3).
// Section order:
//   1. Why this is worth building (anchor + official links, demand, interview concepts, badge)
//   2. What you build (summary, problem, where used)
//   3. Milestones (with linked interview concepts)
//   4. Architecture, pinned stack, hard parts + concept references
//   5. Self-check rubric & stretch goals
//   6. Honest resume bullet with blanks
//   7. Safety note & provenance footer
// ============================================================
import { HIREFLOW_VERSION } from '@/config/release';
import { useIsPhone } from '../../../mobile/useIsPhone';
// Opened from reports that live only in their page, so every link here opens in a new tab.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { OpenLink as Link } from '../../../held/OpenLink';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, ExternalLink, ArrowRight } from 'lucide-react';
import { DialogNav } from '../../../../components/common/DialogNav';
import {
  ProjectBrief,
  BriefDemandEntry,
  getBriefHoursRange,
  getBriefEvidenceLevel,
} from '../briefCore';
import { buildBriefText } from './briefHelpers';

const EASE = [0.22, 1, 0.36, 1] as const;

type Section = { id: string; title: string; render: () => React.ReactNode };

export function BriefDetailModal({
  brief,
  demand,
  onClose,
  isSaved,
  onToggleSave,
}: {
  brief: ProjectBrief;
  demand?: BriefDemandEntry;
  onClose: () => void;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
}) {
  const [copiedBullet, setCopiedBullet] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [active, setActive] = useState<string>('worth');
  const isPhone = useIsPhone();
  const bodyRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const hours = getBriefHoursRange(brief);
  const evidence = getBriefEvidenceLevel(brief, demand);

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
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    setActive('worth');
  }, [brief.id]);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => { document.body.style.overflow = original; };
  }, []);

  const conceptsByMilestone = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const ic of brief.interviewConcepts || []) {
      const list = map.get(ic.whereYouMeetIt) || [];
      list.push(ic.concept);
      map.set(ic.whereYouMeetIt, list);
    }
    return map;
  }, [brief.interviewConcepts]);

  const sections: Section[] = useMemo(() => {
    const list: Section[] = [];
    const anchor = brief.realWorldAnchor;

    // 0. The brief in everyday words, before any technical detail
    if (brief.plainIntro) {
      list.push({
        id: 'simple',
        title: 'In simple words',
        render: () => <p className="text-[15px] leading-relaxed text-white">{brief.plainIntro}</p>,
      });
    }

    // 1. Why this is worth building (FIRST per v3)
    list.push({
      id: 'worth',
      title: 'Why this is worth building',
      render: () => (
        <div className="space-y-6 rounded-xl border border-charcoal bg-near-black p-5">
          {/* Evidence badge + How we check link */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal pb-3">
            <div className="flex items-center gap-2">
              {evidence === 'anchored-demand-backed' ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-sky/40 bg-sky/10 px-2.5 py-1 text-xs font-bold text-sky">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Anchored · Demand-backed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded border border-charcoal bg-black px-2.5 py-1 text-xs font-bold text-silver">
                  <ExternalLink className="w-3.5 h-3.5" /> Anchored
                </span>
              )}
              {brief.tier && (
                <span className="rounded border border-charcoal bg-black px-2 py-1 text-[11px] font-bold uppercase text-white">
                  {brief.tier}
                </span>
              )}
            </div>
            <Link to="/tools/build-briefs/method" target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-sky hover:underline">
              How we check this
            </Link>
          </div>

          {/* Real-world anchor + official links */}
          {anchor && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-silver">Real-world version</p>
              <p className="text-[15px] font-semibold text-white">{anchor.system}</p>
              <p className="text-sm leading-relaxed text-silver">{anchor.howThisMirrorsIt}</p>
              <ul className="space-y-1.5 pt-1">
                {anchor.sources.map((s) => (
                  <li key={s.url} className="text-sm">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sky hover:underline"
                    >
                      <span>{s.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <span className="text-xs text-silver"> — {s.publisher}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Computed job demand */}
          <div className="grid grid-cols-1 gap-4 border-t border-charcoal pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-silver">Job demand (live-verified)</p>
              <p className="mt-1 text-sm text-white">
                Its specific skills appear in <strong>{demand?.liveRoleCount ?? 0}</strong> live-verified roles across{' '}
                <strong>{demand?.employerCount ?? 0}</strong> employers
              </p>
              {demand?.skillRoleCounts && Object.keys(demand.skillRoleCounts).length > 0 && (
                <p className="mt-1 text-xs text-silver">
                  {Object.entries(demand.skillRoleCounts)
                    .slice(0, 4)
                    .map(([skill, n]) => `${skill} (${n})`)
                    .join(', ')}{' '}
                  · computed {demand.computedAt}
                </p>
              )}
              {demand?.generalSkills && demand.generalSkills.length > 0 && (
                <p className="mt-1 text-xs text-silver">
                  Not counted, because almost every role lists them: {demand.generalSkills.join(', ')}
                </p>
              )}
              <Link
                to="/demo"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky hover:underline"
              >
                Explore roles in TalentLens <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-silver">Effort & prerequisites</p>
              <p className="mt-1 text-sm text-white">{hours.label}</p>
              <p className="mt-1 text-xs text-silver">Free open-source tools · runs on a 4 vCPU / 8 GB laptop</p>
            </div>
          </div>

          {/* Interview concepts */}
          {brief.interviewConcepts && brief.interviewConcepts.length > 0 && (
            <div className="border-t border-charcoal pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-silver mb-2">Interview concepts you practise</p>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-sm text-silver">
                {brief.interviewConcepts.map((ic, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
                    <span>
                      <span className="text-white">{ic.concept}</span>{' '}
                      <span className="font-mono text-[11px] text-silver">({ic.whereYouMeetIt})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ),
    });

    // 2. What you build
    // Real projects people have already built, so students can see the idea is real and study working code
    if (brief.similarProjects && brief.similarProjects.length > 0) {
      list.push({
        id: 'built',
        title: 'Projects people have already built',
        render: () => (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-silver">
              Real open-source projects that do something similar. Read their code to see how others solved the same problems.
            </p>
            <ul className="space-y-2.5">
              {brief.similarProjects!.map((p) => (
                <li key={p.url} className="rounded-lg border border-charcoal bg-near-black px-4 py-3">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky hover:underline"
                  >
                    <span>{p.name}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <p className="mt-0.5 text-sm text-silver">{p.description}</p>
                  {p.checkedAt && <p className="mt-1 text-[11px] text-silver">Link checked {p.checkedAt}</p>}
                </li>
              ))}
            </ul>
          </div>
        ),
      });
    }

    list.push({
      id: 'what',
      title: 'What you build',
      render: () => (
        <div className="space-y-5">
          {brief.summary && <p className="brief-prose text-white">{brief.summary}</p>}
          <p className="brief-prose">{brief.problemStatement}</p>
          {brief.prerequisites?.length ? (
            <div>
              <p className="mb-2 text-sm font-bold text-white">Before you start</p>
              <Bullets items={brief.prerequisites} />
            </div>
          ) : null}
          {brief.useCaseList?.length ? (
            <div>
              <p className="mb-2 text-sm font-bold text-white">Where this pattern appears</p>
              <Bullets items={brief.useCaseList} />
            </div>
          ) : null}
        </div>
      ),
    });

    // 3. Milestones with linked interview concepts
    if (brief.milestones?.length) {
      list.push({
        id: 'milestones',
        title: 'Build it in milestones',
        render: () => (
          <ol className="relative">
            <span aria-hidden="true" className="absolute bottom-3 left-[13px] top-3 w-px bg-charcoal" />
            {brief.milestones!.map((m, i) => {
              const mId = m.id || `m${m.stepNumber || i + 1}`;
              const linkedConcepts = conceptsByMilestone.get(mId) || [];
              return (
                <li key={mId} className="relative flex gap-5 pb-7 last:pb-0">
                  <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky/50 bg-black text-[12.5px] font-semibold text-sky">
                    {m.stepNumber || i + 1}
                  </span>
                  <div className="pt-0.5 space-y-1.5 min-w-0">
                    <h4 className="text-[16px] text-white">
                      {m.title}
                      {typeof m.hours === 'number' && (
                        <span className="ml-2 text-[12.5px] font-normal text-silver">about {m.hours} h</span>
                      )}
                    </h4>
                    {m.description && <p className="text-[15px] leading-relaxed text-silver">{m.description}</p>}
                    <p className="text-[14px] leading-relaxed text-sky">
                      <span className="font-semibold">Done when </span>
                      {m.doneWhen}
                    </p>
                    {m.guide && (
                      <div className="mt-2 space-y-3 rounded-lg border border-charcoal bg-near-black p-4 text-[14px] leading-relaxed">
                        <p className="text-white">
                          <span className="font-semibold">Start here: </span>
                          <span className="text-silver">{m.guide.startHere}</span>
                        </p>
                        {m.guide.keyIdeas.length > 0 && (
                          <div>
                            <p className="font-semibold text-white">Key ideas</p>
                            <ul className="mt-1 space-y-1">
                              {m.guide.keyIdeas.map((k) => (
                                <li key={k.term} className="text-silver">
                                  <span className="font-semibold text-white/90">{k.term}:</span> {k.meaning}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="text-white">
                          <span className="font-semibold">If you are stuck: </span>
                          <span className="text-silver">{m.guide.ifStuck}</span>
                        </p>
                        <p className="text-white">
                          <span className="font-semibold">How to check it works: </span>
                          <span className="text-silver">{m.guide.howToCheck}</span>
                        </p>
                      </div>
                    )}
                    {linkedConcepts.length > 0 && (
                      <p className="text-[12.5px] text-silver">
                        <span className="font-semibold text-white/80">Interview concept: </span>
                        {linkedConcepts.join(' · ')}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        ),
      });
    }

    // 4. Architecture, stack & hard parts with concept references
    list.push({
      id: 'architecture',
      title: 'Architecture, stack & hard parts',
      render: () => (
        <div className="space-y-7">
          {brief.architectureDetail && (
            <>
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
                  <p className="mb-3 text-[13px] font-medium text-sky">Data flow, in order</p>
                  <ol className="space-y-2">
                    {brief.architectureDetail.dataFlow.map((step, i) => (
                      <li key={i} className="flex gap-4 text-[14.5px] leading-relaxed text-silver">
                        <span className="w-5 shrink-0 pt-px text-right font-mono text-[13px] text-sky">{i + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}

          {brief.hardParts?.length ? (
            <div>
              <p className="mb-2 text-sm font-bold text-white">The hard parts</p>
              <Bullets items={brief.hardParts} />
            </div>
          ) : null}

          {brief.conceptReferences?.length ? (
            <div className="rounded-lg border border-charcoal bg-near-black p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-silver">Official concept references</p>
              <ul className="space-y-2.5 text-sm">
                {brief.conceptReferences.map((ref, i) => (
                  <li key={i} className="space-y-0.5">
                    <p className="font-semibold text-white">{ref.concept}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {ref.sources.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
                        >
                          {s.title} <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {brief.starterDirectory && (
            <div>
              <p className="mb-2 text-sm font-bold text-white">Suggested folder layout</p>
              <pre className="overflow-x-auto rounded-xl border border-charcoal bg-black p-4 font-code text-[13px] leading-relaxed text-silver">{brief.starterDirectory}</pre>
            </div>
          )}
        </div>
      ),
    });

    // 5. Self-check rubric & stretch goals
    list.push({
      id: 'checks',
      title: 'Self-check rubric & stretch goals',
      render: () => (
        <div className="space-y-6">
          <p className="brief-prose">
            Run these checks in your own repository before calling the project complete. This is a <strong className="text-white">self-check rubric</strong> — HireFlow does not run or grade your code.
          </p>
          {brief.selfChecks?.length ? (
            <div className="divide-y divide-charcoal border-y border-charcoal">
              {brief.selfChecks.map((c, i) => (
                <div key={i} className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-[200px_1fr] sm:gap-6">
                  <p className="text-[15px] font-semibold text-white">{c.check}</p>
                  <div className="space-y-1 text-[14.5px] leading-relaxed">
                    <p className="text-silver">{c.howToVerify}</p>
                    <p className="text-sky">Passes when {lowerFirst(c.passWhen)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {brief.suggestedTargets?.length ? (
            <div>
              <p className="mb-2 text-sm font-bold text-white">Suggested targets (adjust to your hardware)</p>
              <Bullets items={brief.suggestedTargets} />
            </div>
          ) : null}
          {brief.stretchGoals?.length ? (
            <div>
              <p className="mb-2 text-sm font-bold text-white">Stretch goals</p>
              <Bullets items={brief.stretchGoals} />
            </div>
          ) : null}
        </div>
      ),
    });

    // 6. Resume bullet with blanks
    list.push({
      id: 'bullet',
      title: 'Honest resume line',
      render: () => (
        <figure className="rounded-xl border border-charcoal bg-near-black p-5">
          <blockquote className="font-serif text-[18px] leading-relaxed text-white">{brief.portfolioBulletFormula}</blockquote>
          <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-silver">
            <span>Replace every bracketed blank with numbers you actually measured on your machine.</span>
            <button
              type="button"
              onClick={() => copy(brief.portfolioBulletFormula, setCopiedBullet)}
              className="rounded-lg border border-white/25 bg-black px-3 py-1.5 text-xs font-bold text-white hover:border-white/60 transition-colors"
            >
              {copiedBullet ? 'Copied' : 'Copy line'}
            </button>
          </figcaption>
        </figure>
      ),
    });

    return list;
  }, [brief, demand, evidence, hours.label, conceptsByMilestone, copiedBullet, onClose]);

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
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            ref={sheetRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`brief-title-${brief.id}`}
            initial={isPhone ? { y: '100%' } : { opacity: 0, y: 40, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="relative flex h-[92vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-t-2xl border border-charcoal bg-black shadow-2xl focus:outline-none sm:h-[min(86vh,880px)] sm:rounded-2xl"
          >
            <div id={`modal-close-${brief.id}`} className="absolute right-4 top-4 z-20">
              <DialogNav onClose={onClose} closeLabel="Close brief" />
            </div>

            <div ref={bodyRef} className="flex-1 overflow-y-auto">
              <header className="border-b border-charcoal px-6 pb-6 pt-16 sm:px-10 sm:pt-12">
                <p className="text-[13px] font-medium text-sky">
                  {brief.domain}{brief.tier ? ` · ${capitalise(brief.tier)}` : ''} · Build Brief
                </p>
                <h2 id={`brief-title-${brief.id}`} className="mt-2 max-w-[760px] text-[24px] leading-[1.2] text-white sm:text-[30px]">
                  {brief.title}
                </h2>
                {brief.whoItsFor && (
                  <p className="mt-3 max-w-[760px] text-[14.5px] leading-relaxed text-silver">
                    <span className="text-white font-medium">Good fit for </span>
                    {lowerFirst(brief.whoItsFor)}
                  </p>
                )}
              </header>

              <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1fr)_270px]">
                <article className="px-6 py-8 sm:px-10">
                  {sections.map((s, i) => (
                    <section key={s.id} id={`brief-${s.id}`} className="mb-10 max-w-[680px] scroll-mt-6 last:mb-6">
                      <div className="mb-4 flex items-baseline gap-3">
                        <span className="font-mono text-[12px] text-silver">{String(i + 1).padStart(2, '0')}</span>
                        <h3 className="text-[20px] leading-tight text-white">{s.title}</h3>
                      </div>
                      {s.render()}
                    </section>
                  ))}

                  {brief.safetyNote && (
                    <p className="mb-6 max-w-[680px] border-l-2 border-danger/60 pl-4 text-[14px] leading-relaxed text-silver">
                      <strong className="text-white">Safety & lawful use: </strong>{brief.safetyNote}
                    </p>
                  )}

                  {/* Honest provenance footer */}
                  <footer className="max-w-[680px] border-t border-charcoal pt-5 text-xs leading-relaxed text-silver space-y-1.5">
                    <p>
                      Drafted with {brief.provenance?.draftedWith === 'human' ? 'human authoring' : 'AI assistance'}, checked against{' '}
                      <Link to="/tools/build-briefs/method" target="_blank" rel="noopener noreferrer" className="text-sky hover:underline">
                        the {HIREFLOW_VERSION} brief rules
                      </Link>{' '}
                      on <span className="text-white">{brief.provenance?.lastChecked ?? brief.lastReviewed}</span>.
                    </p>
                    {brief.provenance?.humanReviews && brief.provenance.humanReviews.length > 0 && (
                      <p>
                        Human reviews:{' '}
                        {brief.provenance.humanReviews.map((r) => `${r.name} (${r.role}, ${r.date})`).join('; ')}
                      </p>
                    )}
                    {brief.provenance?.referenceBuilds && brief.provenance.referenceBuilds.length > 0 && (
                      <p>
                        Reference builds:{' '}
                        {brief.provenance.referenceBuilds.map((rb) => rb.url).join(', ')}
                      </p>
                    )}
                  </footer>
                </article>

                <aside className="border-t border-charcoal px-6 py-8 lg:border-l lg:border-t-0 lg:px-6">
                  <div className="space-y-6 lg:sticky lg:top-6">
                    <dl className="space-y-3.5 text-[13.5px]">
                      <Fact label="Level" value={capitalise(brief.difficulty)} />
                      <Fact label="Time" value={hours.label} hint={hours.assumption} />
                      <Fact label="Cost" value="Free tools, local laptop" />
                    </dl>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleSave(brief.id)}
                        className="h-11 w-full rounded-xl border border-white/25 bg-black text-[14px] font-bold text-white transition-colors hover:border-white/60 hover:bg-hover-gray"
                      >
                        {isSaved ? 'In your build plan' : 'Add to Plan'}
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => copy(buildBriefText(brief), setCopiedFull)}
                          className="h-10 rounded-xl border border-charcoal bg-black text-[13px] font-bold text-white transition-colors hover:border-white/50"
                        >
                          {copiedFull ? 'Copied' : 'Copy brief'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="h-10 rounded-xl border border-charcoal bg-black text-[13px] font-bold text-white transition-colors hover:border-white/50"
                        >
                          Download
                        </button>
                      </div>
                    </div>

                    <nav aria-label="Brief contents" className="hidden lg:block">
                      <p className="mb-2.5 text-[12px] font-bold uppercase tracking-wider text-silver">Contents</p>
                      <ul className="space-y-0.5 border-l border-charcoal">
                        {sections.map((s) => {
                          const on = active === s.id;
                          return (
                            <li key={s.id} className="relative">
                              {on && <span className="absolute -left-px top-0 h-full w-[2px] bg-sky" />}
                              <button
                                type="button"
                                onClick={() => goTo(s.id)}
                                className={`block w-full py-1.5 pl-3.5 text-left text-[13px] transition-colors ${on ? 'text-white font-semibold' : 'text-silver hover:text-white'}`}
                              >
                                {s.title}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </nav>

                    <div>
                      <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-silver">Canonical skills</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(brief.canonicalSkills || brief.coveredSkills).map((skill) => (
                          <span key={skill} className="rounded-md border border-sky/25 bg-sky/[0.06] px-2 py-0.5 text-[12px] text-sky">
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-silver">Pinned tech stack</p>
                      <p className="text-[13.5px] leading-relaxed text-white">{brief.techStack.join(' · ')}</p>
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
    <div className="flex items-baseline justify-between gap-4 border-b border-charcoal pb-2.5">
      <dt className="text-silver">{label}</dt>
      <dd className="text-right text-white" title={hint}>{value}</dd>
    </div>
  );
}

function Bullets({ items }: { items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <ul className="space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-[1.6] text-silver">
          <span aria-hidden="true" className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-sky/80" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

function lowerFirst(s: string) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
function capitalise(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
