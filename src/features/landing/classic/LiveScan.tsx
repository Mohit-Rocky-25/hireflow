// ============================================================
// Hero demo: a resume being read against a job, on a loop.
// The words and the 40 -> 62 move are the real HireFlow output for a fictional candidate
// (eval pair 07: rule engine 40, then 62 with AI reading on). Nothing here is made up beyond
// the candidate herself, and the card says so.
// The loop runs only while the card is on screen, and shows its end state when the
// visitor has asked their device to reduce motion.
// ============================================================
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { EASE } from './motionKit';

export const RESUME_LINES = [
  { text: 'Built a model in Python that flagged customers likely to stop ordering', req: 0 },
  { text: 'Ran a two-week split test of two checkout page versions on 18,000 visitors', req: 1 },
  { text: 'Made a live dashboard of ticket sales for the fest committee of 40 volunteers', req: -1 },
  { text: 'Skills: Python, SQL, Excel, Tableau, Power BI', req: 2 },
] as const;

export const REQUIREMENTS = [
  { skill: 'Python', verdict: 'Shown in your work', tone: 'good' as const, line: 0 },
  { skill: 'A/B testing', verdict: 'Shown through your wording', tone: 'good' as const, line: 1 },
  { skill: 'Tableau or Power BI', verdict: 'Listed only', tone: 'warn' as const, line: 3 },
];

const STEP_MS = 1150;
const LAST = 6; // 0 idle, 1 reading, 2-4 one requirement each, 5 score moves, 6 hold
const R = 46;
const CIRC = 2 * Math.PI * R;

export function Chip({ tone, children }: { tone: 'good' | 'warn'; children: React.ReactNode }) {
  const cls =
    tone === 'good'
      ? 'bg-volt/10 text-volt border-volt/30'
      : 'bg-[#ffb35c]/10 text-[#ffc785] border-[#ffb35c]/30';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${cls}`}>
      {children}
    </span>
  );
}

export function LiveScan() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-10%' });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? LAST : 0);

  useEffect(() => {
    if (reduce) {
      setStep(LAST);
      return;
    }
    if (!inView) return;
    const id = window.setTimeout(
      () => setStep((s) => (s >= LAST ? 0 : s + 1)),
      step === LAST ? 3200 : step === 0 ? 700 : STEP_MS,
    );
    return () => window.clearTimeout(id);
  }, [step, inView, reduce]);

  const score = useMotionValue(40);
  const rounded = useTransform(score, (v) => Math.round(v));
  const offset = useTransform(score, (v) => CIRC * (1 - v / 100));
  useEffect(() => {
    const target = step >= 5 ? 62 : 40;
    const controls = animate(score, target, { duration: step >= 5 ? 1.4 : 0.4, ease: EASE });
    return () => controls.stop();
  }, [step, score]);

  const reading = step >= 1 && step < 5;
  const shownReqs = Math.max(0, Math.min(3, step - 1));
  const activeLine = step >= 2 && step <= 4 ? REQUIREMENTS[step - 2].line : -1;

  return (
    <div
      ref={ref}
      className="relative rounded-2xl border border-charcoal bg-[#0b0b09]/90 shadow-[0_40px_120px_-40px_rgba(250,255,105,0.25)] backdrop-blur"
      aria-label="Example: HireFlow reading a resume against a job description"
      role="img"
    >
      {/* window bar */}
      <div className="flex items-center justify-between border-b border-charcoal px-4 py-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-charcoal" />
          <span className="h-2.5 w-2.5 rounded-full bg-charcoal" />
          <span className="h-2.5 w-2.5 rounded-full bg-charcoal" />
        </div>
        <p className="text-[12px] text-silver">
          kavya_resume.pdf <span className="text-silver/50">vs</span> Associate Data Analyst
        </p>
        <span className="flex items-center gap-1.5 text-[11px] text-silver">
          <span className={`h-1.5 w-1.5 rounded-full ${reading ? 'bg-volt animate-pulse' : 'bg-silver/40'}`} />
          {reading ? 'Reading' : step >= 5 ? 'Done' : 'Ready'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-0 sm:grid-cols-[1.25fr_1fr]">
        {/* resume */}
        <div className="relative overflow-hidden border-b border-charcoal p-5 sm:border-b-0 sm:border-r">
          <p className="text-[11px] font-semibold text-silver/70">Your resume</p>
          <p className="mt-2 text-[14px] font-bold text-white">Kavya M.</p>
          <p className="text-[11.5px] text-silver/70">B.Tech CSE · fresher</p>
          <ul className="mt-4 space-y-2.5">
            {RESUME_LINES.map((l, i) => (
              <li key={l.text} className="relative rounded-md px-2 py-1.5 text-[12.5px] leading-snug text-silver">
                {activeLine === i && (
                  <motion.span
                    layoutId="hero-line"
                    className="absolute inset-0 rounded-md border border-volt/40 bg-volt/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span className={`relative ${activeLine === i ? 'text-white' : ''}`}>{l.text}</span>
              </li>
            ))}
          </ul>
          <AnimatePresence>
            {reading && (
              <motion.span
                key="beam"
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 h-16 bg-gradient-to-b from-transparent via-volt/[0.08] to-transparent"
                initial={{ top: '-15%', opacity: 0 }}
                animate={{ top: ['-15%', '100%'], opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ top: { duration: 2.2, repeat: Infinity, ease: 'linear' }, opacity: { duration: 0.3 } }}
              />
            )}
          </AnimatePresence>
        </div>

        {/* result */}
        <div className="p-5">
          <div className="flex items-center gap-4">
            <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
              <circle cx="52" cy="52" r={R} fill="none" stroke="#282824" strokeWidth="8" />
              <motion.circle
                cx="52"
                cy="52"
                r={R}
                fill="none"
                stroke="#faff69"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                style={{ strokeDashoffset: offset }}
                transform="rotate(-90 52 52)"
              />
              <motion.text x="52" y="58" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800">
                {rounded}
              </motion.text>
            </svg>
            <div>
              <p className="text-[11px] text-silver/70">Match score</p>
              <AnimatePresence mode="wait">
                {step >= 5 ? (
                  <motion.p
                    key="up"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-[13px] font-semibold text-volt"
                  >
                    +22 with AI reading
                  </motion.p>
                ) : (
                  <motion.p key="rules" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] text-silver">
                    Rules only
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {REQUIREMENTS.map((r, i) => (
              <li key={r.skill} className="min-h-[46px]">
                <AnimatePresence>
                  {i < shownReqs && (
                    <motion.div
                      initial={{ opacity: 0, x: 14, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.5, ease: EASE }}
                      className="rounded-lg border border-charcoal bg-black/40 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-white">{r.skill}</span>
                        <Chip tone={r.tone}>{r.verdict}</Chip>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="border-t border-charcoal px-5 py-2.5 text-[11px] text-silver/60">
        Fictional candidate, real HireFlow output. Shortened.
      </p>
    </div>
  );
}
