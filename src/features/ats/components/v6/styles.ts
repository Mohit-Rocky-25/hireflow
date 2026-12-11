// Class sets for the V6 report components. Classic uses the original dark palette; Spruce uses theme
// tokens only, so the same component works in Spruce Light and Spruce Dark.
import type { EvidenceLevel } from '../../v6/types';

export type V6Variant = 'classic' | 'spruce';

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
    body: 'text-sm text-neutral-300 leading-relaxed',
    muted: 'text-xs text-silver',
    figure: 'font-mono font-black text-white leading-none',
    quote: 'text-xs text-neutral-400 italic',
    divider: 'border-t border-charcoal',
    chip: 'px-2.5 py-1 rounded border border-charcoal text-xs text-neutral-300 hover:border-volt/60 cursor-pointer',
    chipActive: 'px-2.5 py-1 rounded border border-volt text-xs text-volt bg-volt/10 cursor-pointer',
    button:
      'inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[1.2px] text-volt py-1.5 px-3 rounded border border-volt/40 bg-black hover:bg-volt/10 transition-colors cursor-pointer',
    link: 'inline-flex items-center gap-1 text-xs font-semibold text-volt hover:underline',
    provisional: 'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[1.2px] border border-pale-yellow/60 text-pale-yellow',
    warn: 'p-3 rounded border border-amber-400/50 text-amber-200 text-sm',
    grade: 'px-3 py-1 rounded text-xs font-bold uppercase tracking-[1.2px] bg-black text-volt border border-volt/40',
    level: {
      work: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-emerald-500/50 text-emerald-300',
      project: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-teal-500/50 text-teal-300',
      listed: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-amber-500/50 text-amber-300',
      missing: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-red-500/50 text-red-300',
      contradicted: 'px-2 py-0.5 rounded text-[11px] font-semibold border border-red-500/50 text-red-300',
    },
    eligibility: {
      pass: 'px-2.5 py-1 rounded text-xs border border-emerald-500/50 text-emerald-300',
      check: 'px-2.5 py-1 rounded text-xs border border-amber-500/50 text-amber-300',
      fail: 'px-2.5 py-1 rounded text-xs border border-red-500/50 text-red-300',
    },
    bar: 'h-full bg-volt',
    barTrack: 'h-1.5 w-full rounded bg-charcoal overflow-hidden',
  },
  spruce: {
    card: 'rounded-xl border border-sp-hairline bg-sp-surface p-5 sm:p-6 space-y-4',
    inset: 'p-4 rounded-lg bg-sp-canvas-soft border border-sp-hairline',
    eyebrow: 'sp-eyebrow text-sp-muted',
    title: 'sp-h3 text-sp-ink',
    heading: 'sp-ui-label text-sp-ink',
    body: 'sp-body-sm text-sp-body',
    muted: 'sp-caption text-sp-muted',
    figure: 'font-black text-sp-ink leading-none',
    quote: 'sp-caption text-sp-muted italic',
    divider: 'border-t border-sp-hairline',
    chip: 'px-2.5 py-1 rounded-full border border-sp-hairline text-xs text-sp-ink hover:border-sp-primary cursor-pointer',
    chipActive: 'px-2.5 py-1 rounded-full border border-sp-primary text-xs text-sp-primary-text bg-sp-mint-50 cursor-pointer',
    button:
      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-sp-primary text-sp-primary-text text-xs font-semibold hover:bg-sp-mint-50 cursor-pointer',
    link: 'inline-flex items-center gap-1 text-xs font-semibold text-sp-link hover:underline',
    provisional: 'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sp-info-bg text-sp-info-text',
    warn: 'p-3 rounded-lg bg-sp-info-bg text-sp-info-text text-sm',
    grade: 'px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-sp-mint-50 text-sp-primary-text border border-sp-primary',
    level: {
      work: 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sp-mint-100 text-sp-primary-text',
      project: 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sp-mint-50 text-sp-primary-text',
      listed: 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sp-info-bg text-sp-info-text',
      missing: 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sp-error-bg text-sp-error-text',
      contradicted: 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sp-error-bg text-sp-error-text',
    },
    eligibility: {
      pass: 'px-2.5 py-1 rounded-full text-xs bg-sp-mint-100 text-sp-primary-text',
      check: 'px-2.5 py-1 rounded-full text-xs bg-sp-info-bg text-sp-info-text',
      fail: 'px-2.5 py-1 rounded-full text-xs bg-sp-error-bg text-sp-error-text',
    },
    bar: 'h-full bg-sp-primary',
    barTrack: 'h-1.5 w-full rounded-full bg-sp-hairline overflow-hidden',
  },
};
