// "How it works" as one pinned scene: on large screens the stage stays in place while scrolling
// moves the sample scan through its four steps. On phones and tablets the steps stack, each with
// its own picture, so nothing is pinned on a small screen.

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { EASE_OUT, LEVEL_COLOR, MaskLines, Reveal } from './primitives';
import {
  LEVEL_LABEL,
  SAMPLE_FIX,
  SAMPLE_FIT,
  SAMPLE_GRADE,
  SAMPLE_REQUIREMENTS,
  SAMPLE_RESUME_LINES,
  SAMPLE_SUMMARY,
  SAMPLE_ROLE,
} from './sampleScan';
import { LevelChip, ScoreRing } from './HeroVisuals';
import { PLATFORM_DATA_META } from '@/data/meta';

const SKILLS = PLATFORM_DATA_META.catalogCounts.skillsRecognised;

const STEPS = [
  {
    title: 'Read every line',
    body: 'Your PDF or DOCX is read in your browser. Sections, roles and bullet lines are pulled apart, so each one can be quoted back to you.',
  },
  {
    title: 'Pull out what the job asks',
    body: 'Every sentence of the job post becomes Required, Preferred, a duty or context. Eligibility, like batch year, is checked on its own.',
  },
  {
    title: 'Find the proof',
    body: `${SKILLS} skills with their other names. A line from real work counts most, a project less, a skills list a little. Missing means no line shows it.`,
  },
  {
    title: 'Score it and say what to fix',
    body: 'A Fit score out of 100 and a grade, worked out only from that evidence, with the change that moves it most at the top.',
  },
];

const JD_LINES = [
  { text: 'Strong SQL for querying transactional data.', tag: 'Required' },
  { text: 'Python (pandas) for analysis.', tag: 'Required' },
  { text: 'Experience designing and reading A/B tests.', tag: 'Required' },
  { text: 'Basic machine learning for churn or demand prediction.', tag: 'Required' },
  { text: 'Dashboarding in Tableau or Power BI.', tag: 'Required' },
  { text: 'Experience working in a startup or fast-paced team.', tag: 'Context' },
];

function StageRead() {
  return (
    <div className="space-y-4">
      {['EXPERIENCE', 'PROJECTS', 'SKILLS'].map((section, si) => {
        const start = SAMPLE_RESUME_LINES.findIndex((l) => l.text === section);
        const next = SAMPLE_RESUME_LINES.findIndex((l, i) => i > start && l.section === 'head');
        const body = SAMPLE_RESUME_LINES.slice(start + 1, next === -1 ? undefined : next);
        return (
          <motion.div
            key={section}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: si * 0.12 }}
            className="rounded-2xl border border-[var(--lp-line)] bg-[#0a0a09] p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-[0.14em] text-[var(--lp-muted)]">{section}</span>
              <span className="text-[11px] text-[var(--lp-muted)]">{body.length} {body.length === 1 ? 'line' : 'lines'}</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {body.map((l) => (
                <li key={l.text} className={`text-[13px] leading-snug ${l.section === 'role' ? 'font-semibold text-[var(--lp-ink)]' : 'text-[var(--lp-body)]'}`}>
                  {l.text}
                </li>
              ))}
            </ul>
          </motion.div>
        );
      })}
    </div>
  );
}

function StageTag() {
  return (
    <div className="rounded-2xl border border-[var(--lp-line)] bg-[#0a0a09] p-4 sm:p-5">
      <div className="text-[13px] font-semibold">{SAMPLE_ROLE}</div>
      <ul className="mt-3 space-y-2.5">
        {JD_LINES.map((l, i) => (
          <motion.li
            key={l.text}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: i * 0.07 }}
            className="flex items-start justify-between gap-3"
          >
            <span className="text-[13.5px] leading-snug text-[var(--lp-body)]">{l.text}</span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                l.tag === 'Required' ? 'bg-[var(--lp-sky)]/12 text-[var(--lp-sky)]' : 'bg-[var(--lp-surface-2)] text-[var(--lp-muted)]'
              }`}
            >
              {l.tag}
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function StageProof() {
  return (
    <ul className="space-y-2">
      {SAMPLE_REQUIREMENTS.map((r, i) => (
        <motion.li
          key={r.skill}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay: i * 0.07 }}
          className="rounded-2xl border border-[var(--lp-line)] bg-[#0a0a09] px-4 py-3"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] font-semibold">{r.skill}</span>
            <span className="text-[11.5px] font-semibold" style={{ color: LEVEL_COLOR[r.level] }}>
              {LEVEL_LABEL[r.level]}
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[var(--lp-line)] overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: LEVEL_COLOR[r.level] }}
              initial={{ width: 0 }}
              animate={{ width: `${{ work: 100, project: 75, listed: 35, missing: 3 }[r.level]}%` }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.2 + i * 0.07 }}
            />
          </div>
          <p className={`mt-2 text-[12.5px] leading-snug ${r.quote ? 'text-[var(--lp-body)]' : 'text-[var(--lp-ember)]'}`}>
            {r.quote ? `“${r.quote}”` : 'No line in the resume shows this.'}
          </p>
        </motion.li>
      ))}
    </ul>
  );
}

function StageScore() {
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[var(--lp-line)] bg-[#0a0a09] p-5 flex items-center gap-5">
        <div className="relative shrink-0">
          <ScoreRing value={SAMPLE_FIT} size={124} stroke={10} show />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="lp-display text-[40px] leading-none font-bold tabular-nums">{SAMPLE_FIT}</span>
            <span className="text-[11px] text-[var(--lp-muted)]">of 100</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-[var(--lp-volt)] px-2 py-0.5 text-[15px] font-bold text-[#060606]">{SAMPLE_GRADE}</span>
            <span className="text-[15px] font-semibold">Grade {SAMPLE_GRADE} · Partial fit</span>
          </div>
          <p className="mt-2 text-[13px] leading-snug text-[var(--lp-body)]">{SAMPLE_SUMMARY}</p>
        </div>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
        className="rounded-2xl border border-[var(--lp-ember)]/40 bg-[var(--lp-ember)]/[0.06] p-4"
      >
        <div className="text-[12px] font-semibold text-[var(--lp-ember)]">Fix first</div>
        <p className="mt-1 text-[14px] leading-snug text-[var(--lp-ink)]">{SAMPLE_FIX}</p>
      </motion.div>
      <div className="flex flex-wrap gap-1.5">
        {SAMPLE_REQUIREMENTS.map((r) => (
          <LevelChip key={r.skill} skill={r.skill} level={r.level} compact />
        ))}
      </div>
    </div>
  );
}

const STAGES = [StageRead, StageTag, StageProof, StageScore];

function StepRail({ active, progress }: { active: number; progress: MotionValue<number> }) {
  return (
    <ol className="space-y-7">
      {STEPS.map((s, i) => (
        <StepItem key={s.title} index={i} active={active} progress={progress} title={s.title} body={s.body} />
      ))}
    </ol>
  );
}

function StepItem({ index, active, progress, title, body }: { index: number; active: number; progress: MotionValue<number>; title: string; body: string }) {
  const fill = useTransform(progress, [index / 4, (index + 1) / 4], ['0%', '100%']);
  const on = index === active;
  return (
    <li className="relative pl-6">
      <span className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-[var(--lp-line-strong)] overflow-hidden">
        <motion.span className="absolute inset-x-0 top-0 bg-[var(--lp-volt)]" style={{ height: fill }} />
      </span>
      <motion.div animate={{ opacity: on ? 1 : 0.35 }} transition={{ duration: 0.4 }}>
        <div className="text-[13px] font-semibold text-[var(--lp-muted)] tabular-nums">Step {index + 1}</div>
        <h3 className="lp-display mt-1 lp-h-step font-semibold">{title}</h3>
        <motion.p
          initial={false}
          animate={{ height: on ? 'auto' : 0, opacity: on ? 1 : 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="overflow-hidden text-[15.5px] leading-relaxed text-[var(--lp-body)] max-w-[44ch]"
        >
          <span className="block pt-2">{body}</span>
        </motion.p>
      </motion.div>
    </li>
  );
}

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(3, Math.max(0, Math.floor(v * 4 + 0.0001)))));
  const Stage = STAGES[active];

  return (
    <section id="how" aria-labelledby="lp-how" className="relative">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36">
        <MaskLines
          as="h2"
          lines={['From a PDF to a plan,', 'in four steps.']}
          className="lp-display lp-h-section font-semibold"
        />
        <p className="mt-5 lp-lead text-[var(--lp-body)] max-w-[56ch]">
          One real example, start to finish: a fresher applying for a data analyst role. Every number below is what the engine gives for her resume.
        </p>
        <span id="lp-how" className="sr-only">How HireFlow checks a resume</span>
      </div>

      {/* Large screens: pinned scene, 4 screens tall */}
      <div ref={ref} className="relative hidden lg:block" style={{ height: reduce ? 'auto' : '420vh' }}>
        <div className={`${reduce ? '' : 'sticky top-0 h-screen'} flex items-center`}>
          <div className="max-w-[1240px] w-full mx-auto px-8 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-16 items-center">
            <StepRail active={active} progress={scrollYProgress} />
            <div className="relative min-h-[560px] flex items-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  className="w-full"
                  initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -30, filter: 'blur(8px)' }}
                  transition={{ duration: 0.55, ease: EASE_OUT }}
                >
                  <Stage />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Phones and tablets: stacked steps */}
      <div className="lg:hidden max-w-[720px] mx-auto px-5 sm:px-8 pt-12 pb-8 space-y-16">
        {STEPS.map((s, i) => {
          const S = STAGES[i];
          return (
            <Reveal key={s.title}>
              <div className="text-[13px] font-semibold text-[var(--lp-volt)] tabular-nums">Step {i + 1}</div>
              <h3 className="lp-display mt-1 lp-h-step font-semibold">{s.title}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-[var(--lp-body)]">{s.body}</p>
              <div className="mt-5">
                <S />
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
