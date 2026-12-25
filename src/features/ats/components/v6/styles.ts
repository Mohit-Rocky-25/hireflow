// Class sets for the V6 report components (one design: the original dark palette).
import type { EvidenceLevel } from '../../v6/types';

export type V6Variant = 'classic';

export interface V6Styles {
  card: string;
  inset: string;
  eyebrow: string;
  title: string;
  heading: string;
  body: string;
  muted: string;
  figure: string;
  quote: string;
  divider: string;
  chip: string;
  chipActive: string;
  button: string;
  /** A plain answer or a side action. */
  quiet: string;
  link: string;
  provisional: string;
  warn: string;
  grade: string;
  level: Record<EvidenceLevel, string>;
  eligibility: Record<'pass' | 'check' | 'fail', string>;
  bar: string;
  barTrack: string;
}

export const V6_STYLES: Record<V6Variant, V6Styles> = {
  classic: {
    card: 'bg-near-black rounded-lg p-5 sm:p-6 border border-charcoal space-y-4',
    inset: 'p-4 rounded bg-black border border-charcoal',
    eyebrow: 'text-[11px] font-semibold uppercase tracking-[1.4px] text-silver',
    title: 'text-[20px] sm:text-[22px] font-bold text-white tracking-tight',
    heading: 'text-sm font-bold text-white',
    body: 'text-sm text-foreground leading-relaxed',
    muted: 'text-xs text-silver',
    figure: 'font-mono font-black text-white leading-none',
    quote: 'text-xs text-silver italic',
    divider: 'border-t border-charcoal',
    chip: 'px-2.5 py-1 rounded border border-charcoal text-xs text-foreground hover:border-volt/60 cursor-pointer',
    chipActive: 'px-2.5 py-1 rounded border border-volt text-xs text-volt bg-volt/10 cursor-pointer',
    quiet: 'px-3 py-1.5 rounded border border-charcoal bg-near-black text-sm font-semibold text-white hover:border-silver cursor-pointer disabled:opacity-60',
    button:
      'inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[1.2px] text-volt py-1.5 px-3 rounded border border-volt/40 bg-black hover:bg-volt/10 transition-colors cursor-pointer',
    link: 'inline-flex items-center gap-1 text-xs font-semibold text-volt hover:underline',
    provisional: 'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[1.2px] border border-pale-yellow/60 text-pale-yellow',
    warn: 'p-3 rounded border border-warning-text/50 text-warning-text text-sm',
    grade: 'px-3 py-1 rounded text-xs font-bold uppercase tracking-[1.2px] bg-black text-volt border border-volt/40',
    level: {
      work: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-success-text/50 text-success-text',
      project: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-success-text/50 text-success-text',
      listed: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-warning-text/50 text-warning-text',
      learning: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-warning-text/50 text-warning-text',
      missing: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-danger-text/50 text-danger-text',
      contradicted: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-danger-text/50 text-danger-text',
    },
    eligibility: {
      pass: 'px-2.5 py-1 rounded text-xs border border-success-text/50 text-success-text',
      check: 'px-2.5 py-1 rounded text-xs border border-warning-text/50 text-warning-text',
      fail: 'px-2.5 py-1 rounded text-xs border border-danger-text/50 text-danger-text',
    },
    bar: 'h-full bg-volt',
    barTrack: 'h-1.5 w-full rounded bg-charcoal overflow-hidden',
  },
};
