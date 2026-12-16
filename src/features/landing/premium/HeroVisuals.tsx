// Three takes on the hero's moving picture, all driven by the same real sample scan
// (sampleScan.ts). The page shows one; ?hero=b or ?hero=c previews the others.
//   A  Scan:    the resume is read top to bottom and each proving line lights up.
//   B  Threads: each requirement in the job post is tied to the line that proves it.
//   C  Ring:    the Fit score is built from six requirement segments.

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  LEVEL_LABEL,
  SAMPLE_CANDIDATE,
  SAMPLE_FIT,
  SAMPLE_GRADE,
  SAMPLE_REQUIREMENTS,
  SAMPLE_RESUME_LINES,
  SAMPLE_ROLE,
  sampleFit,
  type SampleLevel,
} from './sampleScan';
import { EASE_OUT, LEVEL_COLOR, CountTo } from './primitives';

export type HeroVariant = 'a' | 'b' | 'c';

/** Steps through 0..last on a timer, once; jumps to the end for reduced motion. */
function useTimeline(last: number, stepMs: number, startMs: number, runKey = 0): number {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? last : 0);
  useEffect(() => {
    if (reduce) {
      setStep(last);
      return;
    }
    setStep(0);
    const timers: number[] = [];
    for (let i = 1; i <= last; i++) timers.push(window.setTimeout(() => setStep(i), startMs + (i - 1) * stepMs));
    return () => timers.forEach(clearTimeout);
  }, [reduce, last, stepMs, startMs, runKey]);
  return step;
}

function ScoreRing({ value, size = 112, stroke = 9, show }: { value: number; size?: number; stroke?: number; show: boolean }) {
  const r = (size - stroke) / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lp-line-strong)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--lp-volt)"
        strokeWidth={stroke}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: show ? value / 100 : 0 }}
        transition={{ duration: 1.4, ease: EASE_OUT }}
      />
    </svg>
  );
}

function GradeFlip({ show }: { show: boolean }) {
  return (
    <span className="relative inline-flex h-[30px] w-[30px] items-center justify-center overflow-hidden rounded-lg bg-[var(--lp-volt)] text-[#060606] text-[16px] font-bold [perspective:400px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={show ? 'g' : 'q'}
          initial={{ rotateX: -90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={{ rotateX: 90, opacity: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        >
          {show ? SAMPLE_GRADE : '?'}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function LevelChip({ skill, level, compact = false }: { skill: string; level: SampleLevel; compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${compact ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-[12.5px]'} font-semibold whitespace-nowrap`}
      style={{
        color: LEVEL_COLOR[level],
        borderColor: `color-mix(in srgb, ${LEVEL_COLOR[level]} 35%, transparent)`,
        background: `color-mix(in srgb, ${LEVEL_COLOR[level]} 9%, transparent)`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[level] }} />
      {skill}
      {!compact && <span className="font-medium opacity-70">· {LEVEL_LABEL[level]}</span>}
    </span>
  );
}

function CardFrame({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="relative rounded-[28px] border border-[var(--lp-line-strong)] bg-[linear-gradient(180deg,rgba(20,20,17,0.92),rgba(9,9,8,0.96))] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5">
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold text-[var(--lp-ink)] truncate">{SAMPLE_ROLE}</div>
          <div className="text-[12px] text-[var(--lp-muted)] truncate">{SAMPLE_CANDIDATE}</div>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--lp-line-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--lp-muted)]">
          Sample scan
        </span>
      </div>
      {children}
      {footer}
    </div>
  );
}

function ScoreFooter({ show, action }: { show: boolean; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-t border-[var(--lp-line)] px-5 sm:px-6 py-4">
      <div className="relative">
        <ScoreRing value={SAMPLE_FIT} size={76} stroke={7} show={show} />
        <div className="absolute inset-0 flex items-center justify-center text-[22px] font-bold tabular-nums lp-display">
          {show ? <CountTo value={SAMPLE_FIT} duration={1.2} /> : '0'}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5">
          <GradeFlip show={show} />
          <span className="text-[14px] font-semibold">Fit score · Partial fit</span>
        </div>
        <p className="mt-1 text-[12.5px] leading-snug text-[var(--lp-muted)]">
          4 of 6 requirements shown; 2 in real work, 2 only listed, 2 missing.
        </p>
      </div>
      {action}
    </div>
  );
}

/* ───────────────────────── A · Scan ───────────────────────── */

function HeroScan() {
  const lines = SAMPLE_RESUME_LINES;
  const [run, setRun] = useState(0);
  // steps: 1..lines.length reveal+scan each line, then +1 chips, +1 score
  const total = lines.length + 2;
  const step = useTimeline(total, 380, 900, run);
  const reduce = useReducedMotion();
  const scanned = Math.min(step, lines.length);
  const showScore = step >= total;
  const req = (skill?: string) => SAMPLE_REQUIREMENTS.find((r) => r.skill === skill);

  return (
    <CardFrame
      footer={
        <ScoreFooter
          show={showScore}
          action={
            !reduce && showScore ? (
              <button
                type="button"
                onClick={() => setRun((n) => n + 1)}
                className="self-start shrink-0 rounded-full border border-[var(--lp-line-strong)] px-3 py-1 text-[11.5px] font-semibold text-[var(--lp-muted)] hover:text-[var(--lp-ink)] cursor-pointer"
              >
                Replay
              </button>
            ) : null
          }
        />
      }
    >
      <div className="relative mx-5 sm:mx-6 mt-4 mb-4 rounded-2xl border border-[var(--lp-line)] bg-[#0a0a09] px-4 py-3.5">
        {/* scan beam */}
        {!reduce && step > 0 && step <= lines.length && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 h-14 -mt-7 bg-[linear-gradient(180deg,transparent,rgba(250,255,105,0.16),transparent)]"
            style={{ top: 0 }}
            animate={{ top: `${(scanned / lines.length) * 100}%` }}
            transition={{ duration: 0.38, ease: 'linear' }}
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--lp-volt)] opacity-70 shadow-[0_0_14px_2px_rgba(250,255,105,0.5)]" />
          </motion.div>
        )}
        <ul className="space-y-[7px]">
          {lines.map((l, i) => {
            const visible = i < scanned || reduce;
            const hit = l.hit ? req(l.hit) : undefined;
            const lit = visible && hit;
            return (
              <motion.li
                key={i}
                initial={false}
                animate={{ opacity: visible ? 1 : 0.14, x: visible ? 0 : -6 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className={`relative rounded-md px-2 -mx-2 py-[3px] ${
                  l.section === 'head'
                    ? 'pt-2 text-[10.5px] font-bold tracking-[0.14em] text-[var(--lp-muted)]'
                    : l.section === 'role'
                      ? 'text-[12.5px] font-semibold text-[var(--lp-ink)]'
                      : 'text-[12.5px] text-[var(--lp-body)]'
                }`}
              >
                {lit && (
                  <motion.span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-md"
                    initial={{ opacity: 0, scaleX: 0.2 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    style={{ originX: 0, background: `color-mix(in srgb, ${LEVEL_COLOR[hit.level]} 13%, transparent)`, boxShadow: `inset 2px 0 0 ${LEVEL_COLOR[hit.level]}` }}
                    transition={{ duration: 0.5, ease: EASE_OUT }}
                  />
                )}
                <span className="relative line-clamp-1">{l.text}</span>
              </motion.li>
            );
          })}
        </ul>
      </div>
      <div className="px-5 sm:px-6 pb-4 flex flex-wrap gap-1.5 min-h-[64px]">
        {SAMPLE_REQUIREMENTS.map((r, i) => (
          <motion.span
            key={r.skill}
            initial={false}
            animate={step >= lines.length + 1 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 10, scale: 0.9 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: reduce ? 0 : i * 0.06 }}
          >
            <LevelChip skill={r.skill} level={r.level} compact />
          </motion.span>
        ))}
      </div>
    </CardFrame>
  );
}

/* ───────────────────────── B · Threads ───────────────────────── */

function HeroThreads() {
  const reqs = SAMPLE_REQUIREMENTS;
  const step = useTimeline(reqs.length + 1, 520, 1000);
  const W = 560;
  const rowH = 44;
  const top = 18;
  const H = top * 2 + rowH * reqs.length;
  const leftX = 150;
  const rightX = 300;
  return (
    <CardFrame footer={<ScoreFooter show={step > reqs.length} />}>
      <div className="px-3 sm:px-4 pt-3 pb-2">
        <div className="flex justify-between px-2 text-[11px] font-semibold text-[var(--lp-muted)]">
          <span>The job asks for</span>
          <span>Your resume shows</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Each requirement tied to the resume line that proves it">
          {reqs.map((r, i) => {
            const y = top + rowH * i + rowH / 2;
            const on = step > i;
            const color = LEVEL_COLOR[r.level];
            const quote = r.quote ? (r.quote.length > 34 ? r.quote.slice(0, 33) + '…' : r.quote) : 'No line shows this';
            return (
              <g key={r.skill}>
                <rect x={4} y={y - 15} width={leftX - 10} height={30} rx={15} fill="#121210" stroke={on ? color : 'var(--lp-line-strong)'} strokeOpacity={on ? 0.7 : 1} />
                <text x={18} y={y + 4.5} fontSize="12.5" fontWeight="600" fill={on ? color : 'var(--lp-muted)'}>
                  {r.skill}
                </text>
                {r.quote ? (
                  <motion.path
                    d={`M ${leftX - 6} ${y} C ${leftX + 60} ${y}, ${rightX - 60} ${y}, ${rightX} ${y}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
                    transition={{ duration: 0.6, ease: EASE_OUT }}
                  />
                ) : (
                  <motion.path
                    d={`M ${leftX - 6} ${y} L ${leftX + 46} ${y}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    strokeDasharray="3 5"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
                    transition={{ duration: 0.4 }}
                  />
                )}
                <motion.g initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.4, delay: on ? 0.35 : 0 }}>
                  <circle cx={r.quote ? rightX : leftX + 52} cy={y} r={4} fill={color} />
                  <text x={r.quote ? rightX + 12 : leftX + 64} y={y + 4} fontSize="11.5" fill={r.quote ? 'var(--lp-body)' : color} fontStyle={r.quote ? 'normal' : 'italic'}>
                    {r.quote ? quote : 'No line shows this'}
                  </text>
                </motion.g>
              </g>
            );
          })}
        </svg>
      </div>
    </CardFrame>
  );
}

/* ───────────────────────── C · Ring ───────────────────────── */

function HeroRing() {
  const reqs = SAMPLE_REQUIREMENTS;
  const step = useTimeline(reqs.length + 1, 480, 1000);
  const size = 300;
  const cx = size / 2;
  const r = 118;
  const seg = 360 / reqs.length;
  const gap = 6;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [cx + r * Math.cos(((a - 90) * Math.PI) / 180), cx + r * Math.sin(((a - 90) * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const shown = reqs.slice(0, Math.min(step, reqs.length));
  const fit = step > reqs.length ? SAMPLE_FIT : sampleFit(shown);
  return (
    <CardFrame footer={<ScoreFooter show={step > reqs.length} />}>
      <div className="relative flex justify-center py-4">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-[78%] max-w-[320px] h-auto" aria-hidden="true">
          {reqs.map((q, i) => {
            const a0 = i * seg + gap / 2;
            const a1 = (i + 1) * seg - gap / 2;
            const on = step > i;
            const filled = (a1 - a0) * (on ? Math.max(0.08, (q.level === 'work' ? 1 : q.level === 'project' ? 0.75 : q.level === 'listed' ? 0.35 : 0.06)) : 0);
            return (
              <g key={q.skill}>
                <path d={arc(a0, a1)} fill="none" stroke="var(--lp-line-strong)" strokeWidth={16} strokeLinecap="round" />
                <motion.path
                  d={arc(a0, a0 + Math.max(filled, 0.01))}
                  fill="none"
                  stroke={LEVEL_COLOR[q.level]}
                  strokeWidth={16}
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: on ? 1 : 0 }}
                  transition={{ duration: 0.7, ease: EASE_OUT }}
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.div key={fit} initial={{ y: 8, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="lp-display text-[68px] leading-none font-bold tabular-nums">
            {fit}
          </motion.div>
          <div className="mt-1 text-[12px] text-[var(--lp-muted)]">Fit out of 100</div>
        </div>
      </div>
      <div className="px-5 sm:px-6 pb-4 flex flex-wrap justify-center gap-1.5 min-h-[34px]">
        {reqs.map((q, i) => (
          <motion.span key={q.skill} initial={false} animate={{ opacity: step > i ? 1 : 0.2 }} transition={{ duration: 0.4 }}>
            <LevelChip skill={q.skill} level={q.level} compact />
          </motion.span>
        ))}
      </div>
    </CardFrame>
  );
}

export function HeroVisual({ variant }: { variant: HeroVariant }) {
  if (variant === 'b') return <HeroThreads />;
  if (variant === 'c') return <HeroRing />;
  return <HeroScan />;
}

export { LevelChip, ScoreRing };
