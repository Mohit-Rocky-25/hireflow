// ============================================================
// HireFlow mark: an "H" on an ink tile. The left stem is volt (where you are), the right stem is
// sky (where you are going), and the crossbar rises from one to the other: the flow between them.
// The same geometry is used for the favicon (public/favicon.svg) and the app icons.
// ============================================================
import React, { useId } from 'react';

export const BRAND = {
  ink: '#0b0b09',
  volt: '#faff69',
  sky: '#7cc8ff',
} as const;

export function HireFlowMark({
  size = 32,
  className = '',
  title,
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={`hf-bar-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRAND.volt} />
          <stop offset="1" stopColor={BRAND.sky} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={BRAND.ink} />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1.5" />
      <rect x="15" y="14" width="10" height="36" rx="5" fill={BRAND.volt} />
      <rect x="39" y="14" width="10" height="36" rx="5" fill={BRAND.sky} />
      <path d="M21 37.5 L43 28.5" stroke={`url(#hf-bar-${id})`} strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}

/** Mark plus the word "HireFlow". */
export function HireFlowLogo({ size = 30, className = '', wordClassName = '' }: { size?: number; className?: string; wordClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <HireFlowMark size={size} />
      <span className={`font-serif text-[19px] font-semibold tracking-[-0.01em] text-white ${wordClassName}`}>
        Hire<span className="text-volt">Flow</span>
      </span>
    </span>
  );
}
