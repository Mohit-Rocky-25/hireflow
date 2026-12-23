// Shared building blocks for the Dream Job Roadmap (Classic: black, volt, sky; serif headings).
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { classifyLadderSources } from '../sourceQuality';
import { QUALITY_LABEL } from '../trajectoryData';

export const EASE = [0.22, 1, 0.36, 1] as const;

export function Eyebrow({ children, tone = 'sky' }: { children: React.ReactNode; tone?: 'sky' | 'volt' }) {
  return <p className={`text-[13.5px] font-medium ${tone === 'sky' ? 'text-sky' : 'text-volt'}`}>{children}</p>;
}

/** Section of a result page: serif heading on the left, content below. */
export function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, ease: EASE }}
      className="scroll-mt-28 border-t border-charcoal pt-10"
    >
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-1.5 text-[28px] leading-tight text-white sm:text-[34px]">{title}</h2>
      {lead && <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-silver">{lead}</p>}
      <div className="mt-7">{children}</div>
    </motion.section>
  );
}

/** A labelled question in a form. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[15px] font-semibold text-white">{label}</p>
      {hint && <p className="mt-0.5 text-[13px] text-silver">{hint}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

/** Single-choice pills; the selected one glows sky. */
export function Choice<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; note?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`rounded-xl border px-4 py-2.5 text-left transition-colors cursor-pointer ${
              on ? 'border-sky/70 bg-sky/10' : 'border-charcoal bg-black hover:border-sky/40'
            }`}
          >
            <span className={`block text-[14.5px] font-medium ${on ? 'text-sky' : 'text-white'}`}>{o.label}</span>
            {o.note && <span className="mt-0.5 block text-[12.5px] text-silver">{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Stat({ label, value, note, tone = 'white' }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: 'white' | 'volt' | 'sky' }) {
  const color = tone === 'volt' ? 'text-volt' : tone === 'sky' ? 'text-sky' : 'text-white';
  // "₹35 LPA – ₹44 LPA (crowdsourced estimate)": the bracket is a caveat, so phones print it smaller.
  const caveat = typeof value === 'string' ? /^(.*?)( \(.+\))$/.exec(value) : null;
  return (
    <div className="rounded-2xl border border-charcoal bg-near-black p-5 sm:p-6">
      <p className="text-[13px] text-silver">{label}</p>
      <p className={`mt-2 font-serif text-[30px] leading-none sm:text-[34px] ${color}`}>{caveat ? <>{caveat[1]}<span className="hm-paynote">{caveat[2]}</span></> : value}</p>
      {note && <p className="mt-2.5 text-[13px] leading-snug text-silver">{note}</p>}
    </div>
  );
}

export function Pill({ children, tone = 'muted' }: { children: React.ReactNode; tone?: 'volt' | 'sky' | 'amber' | 'muted' }) {
  const cls = {
    volt: 'border-volt/40 bg-volt/10 text-volt',
    sky: 'border-sky/40 bg-sky/10 text-sky',
    amber: 'border-[#ffb35c]/40 bg-[#ffb35c]/10 text-[#ffc785]',
    muted: 'border-charcoal bg-black text-silver',
  }[tone];
  return <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[12px] font-semibold ${cls}`}>{children}</span>;
}

/** Expandable row. The first one in a list usually starts open. */
export function Disclosure({
  header,
  children,
  defaultOpen = false,
}: {
  header: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`rounded-2xl border transition-colors ${open ? 'border-sky/40 bg-near-black' : 'border-charcoal bg-near-black/60 hover:border-sky/30'}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer sm:px-6"
      >
        <div className="min-w-0 flex-1">{header}</div>
        <span
          aria-hidden="true"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-charcoal text-[18px] text-silver transition-transform ${open ? 'rotate-45 border-sky/50 text-sky' : ''}`}
        >
          +
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="border-t border-charcoal px-5 pb-6 pt-5 sm:px-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 px-6 text-[15px] font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 cursor-pointer"
    >
      {children}
      <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
    </button>
  );
}

/** Journey line: stops from today to the goal, drawn left to right (top to bottom on phones). */
export function Journey({ stops }: { stops: { when: string; title: string; note?: string; tone?: 'volt' | 'sky' | 'muted' }[] }) {
  return (
    <>
      <ol aria-label="Your journey" className="hidden lg:grid" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
        {stops.map((s, i) => (
          <JourneyStop key={i} i={i} n={stops.length} stop={s} horizontal />
        ))}
      </ol>
      <ol aria-label="Your journey" className="grid lg:hidden">
        {stops.map((s, i) => (
          <JourneyStop key={i} i={i} n={stops.length} stop={s} />
        ))}
      </ol>
    </>
  );
}

function JourneyStop({
  i,
  n,
  stop,
  horizontal,
}: {
  i: number;
  n: number;
  stop: { when: string; title: string; note?: string; tone?: 'volt' | 'sky' | 'muted' };
  horizontal?: boolean;
}) {
  const last = i === n - 1;
  const dot = stop.tone === 'volt' ? 'bg-volt border-volt' : stop.tone === 'sky' ? 'bg-sky border-sky' : 'bg-black border-silver/50';
  const delay = 0.15 + i * 0.18;
  if (horizontal) {
    return (
      <li className="relative pr-4">
        <div className="relative flex h-6 items-center">
          {!last && (
            <motion.span
              aria-hidden="true"
              className="absolute left-3 right-0 top-1/2 h-[2px] origin-left bg-volt/70"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.5, delay, ease: EASE }}
            />
          )}
          <motion.span
            className={`relative z-10 h-4 w-4 rounded-full border-2 ${dot}`}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.35, delay: delay - 0.1 }}
          />
        </div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay }}>
          <p className="mt-4 text-[13px] font-medium text-sky">{stop.when}</p>
          <p className="mt-1 text-[16px] font-semibold leading-snug text-white">{stop.title}</p>
          {stop.note && <p className="mt-1 text-[13px] leading-snug text-silver">{stop.note}</p>}
        </motion.div>
      </li>
    );
  }
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      <div className="relative flex w-4 flex-col items-center">
        <span className={`relative z-10 mt-1 h-4 w-4 rounded-full border-2 ${dot}`} />
        {!last && <span aria-hidden="true" className="w-[2px] flex-1 bg-volt/50" />}
      </div>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-sky">{stop.when}</p>
        <p className="mt-0.5 text-[16px] font-semibold text-white">{stop.title}</p>
        {stop.note && <p className="mt-0.5 text-[13px] text-silver">{stop.note}</p>}
      </div>
    </li>
  );
}

/** Where a level's pay comes from: quality badge, source links and check date. */
export function LevelSources({ level }: { level: import('../../../data/careerLadders/types').CareerLevel }) {
  const q = classifyLadderSources(level.sources);
  const estimate = level.sources.some((s) => s.url.includes('hireflow.internal'));
  const label = estimate ? 'HireFlow estimate from job listings' : QUALITY_LABEL[q];
  const tone = q === 'page-sourced' ? 'volt' : q === 'crowdsourced-estimate' ? 'sky' : 'amber';
  const links = estimate ? [] : level.sources.slice(0, 3);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-silver">
      <Pill tone={tone}>{label}</Pill>
      {links.map((s, i) => (
        <React.Fragment key={s.url + i}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky hover:underline">
            {s.name.replace(/^Verified\s+/i, '').replace(/\s+(India|—|-|\(|Public|Verified|Engineering|IT|CTC).*$/, '')}
          </a>
        </React.Fragment>
      ))}
      <span>checked {level.lastVerified}</span>
    </span>
  );
}
