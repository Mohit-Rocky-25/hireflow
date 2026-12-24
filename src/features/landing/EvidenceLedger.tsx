import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, animate } from 'motion/react';
import { ChevronDown, RotateCcw } from 'lucide-react';

/**
 * The landing hero's one moving piece: a sample scan that reads a fresher's resume against an
 * SDE-1 post, one requirement at a time, the way the Roaster's V6 engine does. Levels, credits and
 * weights are V6's (src/features/ats/v6/params.ts); ledgerFit() reproduces its Fit formula and a
 * unit test checks it against fitFromLevels. Sample data, labelled as such on screen.
 */

export type LedgerLevel = 'work' | 'project' | 'listed' | 'missing';

export interface LedgerRow {
  skill: string;
  tag: 'required' | 'preferred';
  level: LedgerLevel;
  quote: string | null;
}

export const LEDGER_ROWS: LedgerRow[] = [
  { skill: 'Java', tag: 'required', level: 'work', quote: 'Built REST APIs in Java and Spring Boot during my internship at LocalTech.' },
  { skill: 'SQL', tag: 'required', level: 'project', quote: 'Rewrote report queries on MySQL, cutting run time by 25%.' },
  { skill: 'Docker', tag: 'required', level: 'listed', quote: 'Skills: Docker, Git, Linux' },
  { skill: 'Kafka', tag: 'required', level: 'missing', quote: null },
  { skill: 'AWS', tag: 'preferred', level: 'listed', quote: 'Skills: AWS (EC2, S3)' },
];

export const LEDGER_CREDIT: Record<LedgerLevel, number> = { work: 1, project: 0.75, listed: 0.35, missing: 0 };
const WEIGHT = { required: 0.7, preferred: 0.2 } as const;

const LEVEL_TEXT: Record<LedgerLevel, string> = {
  work: 'Used at work',
  project: 'Used in a project',
  listed: 'Only listed',
  missing: 'Not found',
};

/** V6 Fit for the rows shown so far (groups with no rows drop out). */
export function ledgerFit(rows: LedgerRow[]): number {
  let num = 0;
  let den = 0;
  for (const tag of ['required', 'preferred'] as const) {
    const g = rows.filter((r) => r.tag === tag);
    if (g.length === 0) continue;
    num += WEIGHT[tag] * (g.reduce((s, r) => s + LEDGER_CREDIT[r.level], 0) / g.length);
    den += WEIGHT[tag];
  }
  return den === 0 ? 0 : Math.round((100 * num) / den);
}

export function ledgerGrade(fit: number): { letter: string; text: string } {
  if (fit >= 75) return { letter: 'A', text: 'Strong fit' };
  if (fit >= 55) return { letter: 'B', text: 'Good fit with gaps' };
  if (fit >= 35) return { letter: 'C', text: 'Partial fit' };
  return { letter: 'D', text: 'Weak fit' };
}

const STEP_MS = 650;

function barClass(level: LedgerLevel): string {
  switch (level) {
    case 'work':
      return 'bg-[var(--app-level-work)]';
    case 'project':
      return 'bg-[var(--app-level-project)]';
    case 'listed':
      return 'bg-[var(--app-level-listed)]';
    default:
      return 'bg-transparent';
  }
}

export function EvidenceLedger({
  startDelayMs = 500,
  stepMs = STEP_MS,
  onProgress,
  paused = false,
}: {
  startDelayMs?: number;
  stepMs?: number;
  /** Called with the number of rows read so far (used by the hero's floating quote chip). */
  onProgress?: (shown: number) => void;
  /** Hold the scan until the page is visible (the hero waits for the opening screen). */
  paused?: boolean;
} = {}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? LEDGER_ROWS.length : 0);
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [display, setDisplay] = useState(reduce ? ledgerFit(LEDGER_ROWS) : 0);

  // One orchestrated reveal: a row every STEP_MS, then the Fit score settles.
  useEffect(() => {
    if (reduce) {
      setShown(LEDGER_ROWS.length);
      return;
    }
    setShown(0);
    if (paused) return;
    const timers = LEDGER_ROWS.map((_, i) => window.setTimeout(() => setShown(i + 1), (run > 0 ? 300 : startDelayMs) + i * stepMs));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [run, reduce, startDelayMs, stepMs, paused]);

  useEffect(() => {
    onProgress?.(shown);
  }, [shown, onProgress]);

  const target = ledgerFit(LEDGER_ROWS.slice(0, shown));
  useEffect(() => {
    if (reduce) {
      setDisplay(target);
      return;
    }
    const controls = animate(display, target, { duration: 0.5, ease: 'easeOut', onUpdate: (v) => setDisplay(Math.round(v)) });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduce]);

  const done = shown >= LEDGER_ROWS.length;
  const grade = ledgerGrade(target);

  return (
    <figure
      className="relative w-full rounded-[24px] border border-[var(--app-line)] bg-[var(--app-surface)] shadow-lg overflow-hidden"
      aria-label="Example scan of a sample fresher resume against an SDE-1 job post"
    >
      <figcaption className="flex items-start justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--app-line)]">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-[var(--app-ink)]">SDE-1, backend</p>
          <p className="text-[13px] text-[var(--app-muted)]">Example scan of a sample fresher resume</p>
        </div>
        <div className="text-right shrink-0" aria-live="polite">
          <p className="leading-none">
            <span className="font-[family-name:var(--app-score-font)] text-[40px] sm:text-[44px] font-semibold text-[var(--app-ink)] tabular-nums">{display}</span>
            <span className="text-[13px] text-[var(--app-muted)] ml-1">Fit</span>
          </p>
          {done ? (
            <motion.p
              key={`grade-${run}`}
              initial={reduce ? false : { opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18 }}
              className="text-[13px] mt-1 text-[var(--app-accent-text)]"
            >
              Grade {grade.letter}: {grade.text.toLowerCase()}
            </motion.p>
          ) : (
            <p className="text-[13px] mt-1 text-[var(--app-muted)] flex items-center justify-end gap-1.5">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--app-info)] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--app-info)]" />
              </span>
              Reading resume
            </p>
          )}
        </div>
      </figcaption>

      <ul className="px-2 sm:px-3 py-2">
        {LEDGER_ROWS.map((row, i) => {
          const visible = i < shown;
          const isOpen = open === row.skill && row.quote !== null;
          const justRead = !reduce && i === shown - 1;
          return (
            <li key={row.skill} className="relative overflow-hidden rounded-xl border-b border-[var(--app-line)] last:border-b-0">
              {/* A light sweeps across the row the moment it is read */}
              {justRead && (
                <motion.span
                  key={`sweep-${run}-${i}`}
                  aria-hidden="true"
                  /* design-exception: one-off scan shimmer on the landing proof card */ className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-sky/25 to-transparent"
                  initial={{ x: '-100%', opacity: 1 }}
                  animate={{ x: '220%', opacity: 0.2 }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                />
              )}
              <button
                type="button"
                disabled={!visible || row.quote === null}
                aria-expanded={row.quote ? isOpen : undefined}
                onClick={() => setOpen(isOpen ? null : row.skill)}
                className="w-full text-left px-2 py-2.5 rounded-xl grid grid-cols-[4.75rem_1fr_auto] items-center gap-3 enabled:cursor-pointer enabled:hover:bg-[var(--app-surface-2)] focus-visible:outline-2 focus-visible:outline-[var(--app-accent-text)]"
              >
                <span className={`text-[15px] font-semibold truncate transition-colors duration-300 ${visible ? 'text-[var(--app-ink)]' : 'text-[var(--app-faint)]'}`}>
                  {row.skill}
                  {row.tag === 'preferred' && <span className="block text-[11px] text-[var(--app-muted)] font-medium">Preferred</span>}
                </span>
                <span
                  className={`relative h-2.5 rounded-full ${row.level === 'missing' && visible ? 'border border-dashed border-[var(--app-line-strong)]' : 'bg-[var(--app-surface-2)]'}`}
                  aria-hidden="true"
                >
                  <motion.span
                    className={`absolute inset-y-0 left-0 rounded-full ${barClass(row.level)}`}
                    initial={false}
                    animate={{ width: visible ? `${LEDGER_CREDIT[row.level] * 100}%` : '0%' }}
                    transition={reduce ? { duration: 0 } : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                </span>
                <span className="flex items-center gap-1 justify-end min-w-[7.5rem]">
                  <span
                    className={`text-[13px] transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'} ${
                      row.level === 'missing'
                        ? 'text-[var(--app-error)]'
                        : row.level === 'listed'
                        ? 'text-[var(--app-body)]'
                        : row.level === 'project'
                        ? 'text-[var(--app-info)]'
                        : 'text-[var(--app-accent-text)]'
                    }`}
                  >
                    {LEVEL_TEXT[row.level]}
                  </span>
                  {row.quote && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--app-muted)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ${visible ? 'opacity-100' : 'opacity-0'}`}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.p
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: reduce ? 0 : 0.2 }}
                    className="overflow-hidden"
                  >
                    <span className="block mx-2 mb-2.5 pl-3 border-l-2 border-[var(--app-accent)] text-sm text-[var(--app-body)] italic">
                      “{row.quote}”
                    </span>
                  </motion.p>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>

      <div className="px-4 sm:px-5 py-3 bg-[var(--app-accent-soft)] border-t border-[var(--app-line)] flex items-center justify-between gap-3 min-h-[52px]">
        <p className={`text-sm text-[var(--app-ink)] transition-opacity duration-500 ${done ? 'opacity-100' : 'opacity-0'}`}>
          <span className="font-semibold">Fix first:</span> add a project bullet that shows where you used Docker.
        </p>
        {!reduce && (
          <button
            type="button"
            onClick={() => {
              setOpen(null);
              setRun((r) => r + 1);
            }}
            aria-label="Replay the example scan"
            className={`shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-[var(--app-muted)] hover:text-[var(--app-accent-text)] hover:bg-[var(--app-surface)] focus-visible:outline-2 focus-visible:outline-[var(--app-accent-text)] transition-opacity ${
              done ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
    </figure>
  );
}
