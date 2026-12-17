// ============================================================
// Motion for the landing page as it is laid out today: entrance reveals, staggered lists,
// counting numbers, a scroll progress bar and a cursor glow. Layout and copy are untouched.
// Everything honours the visitor's "reduce motion" setting (MotionConfig reducedMotion="user"
// switches transforms off; counters jump straight to their value).
// ============================================================
import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Fades and lifts its content the first time it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className = '',
  as = 'div',
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'li' | 'section' | 'p';
}) {
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}

/** Container whose direct <StaggerItem> children enter one after another. */
export function Stagger({
  children,
  className = '',
  gap = 0.08,
  as = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  gap?: number;
  as?: 'div' | 'ol' | 'ul';
}) {
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      initial="hide"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      variants={{ hide: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </Tag>
  );
}

export function StaggerItem({
  children,
  className = '',
  as = 'div',
  onMouseMove,
}: {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'li';
  onMouseMove?: (e: React.MouseEvent<HTMLElement>) => void;
}) {
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      onMouseMove={onMouseMove}
      variants={{
        hide: { opacity: 0, y: 26, scale: 0.98 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: EASE } },
      }}
    >
      {children}
    </Tag>
  );
}

/** Counts up to a number when it scrolls into view. Non-numeric values are shown as they are. */
export function CountUp({ value, from = 0, duration = 1.6, className = '' }: { value: string | number; from?: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const text = String(value);
  const target = Number(text.replace(/,/g, ''));
  const numeric = /^[\d,]+$/.test(text) && Number.isFinite(target);

  useEffect(() => {
    const el = ref.current;
    if (!el || !numeric) return;
    if (reduce) {
      el.textContent = text;
      return;
    }
    if (!inView) {
      el.textContent = from.toLocaleString('en-US');
      return;
    }
    const controls = animate(from, target, {
      duration,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = Math.round(v).toLocaleString('en-US');
      },
    });
    return () => controls.stop();
  }, [inView, numeric, target, text, duration, reduce, from]);

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

/**
 * True once the opening screen has gone (or straight away when it is not shown), so the hero's
 * entrance plays where people can see it instead of underneath the opening screen.
 */
export function useIntroDone(): boolean {
  const [done, setDone] = useState(() => typeof document === 'undefined' || !document.querySelector('.hf-loader:not(.is-leaving)'));
  useEffect(() => {
    if (done) return;
    const go = () => setDone(true);
    window.addEventListener('hf:intro-done', go);
    // Safety net: never hold the hero back for long.
    const t = window.setTimeout(go, 2500);
    if (!document.querySelector('.hf-loader:not(.is-leaving)')) go();
    return () => {
      window.removeEventListener('hf:intro-done', go);
      window.clearTimeout(t);
    };
  }, [done]);
  return done;
}

/** Words that rise into place one by one (hero headline). */
export function RiseWords({ text, className = '', delay = 0, play = true }: { text: string; className?: string; delay?: number; play?: boolean }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          className={`inline-block ${className}`}
          initial={{ opacity: 0, y: '0.6em', rotate: 3 }}
          animate={play ? { opacity: 1, y: 0, rotate: 0 } : undefined}
          transition={{ duration: 0.7, delay: delay + i * 0.07, ease: EASE }}
        >
          {w}
          {' '}
        </motion.span>
      ))}
    </>
  );
}

/** Thin volt bar at the top of the window that fills as the page is read. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  return (
    <motion.div aria-hidden="true" /* design-exception: reading-progress line at the top of the landing page */ className="fixed left-0 right-0 top-0 z-[70] h-[2px] origin-left bg-gradient-to-r from-volt to-sky" style={{ scaleX }} />
  );
}

/** Sets --mx/--my on the element so a CSS radial glow can follow the cursor. */
export function trackCursor(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - r.left}px`);
  el.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/** Absolutely positioned glow that follows the cursor inside a card using trackCursor. */
export function CursorGlow({ color = 'rgba(250,255,105,0.10)', size = 380 }: { color?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      style={{ background: `radial-gradient(${size}px circle at var(--mx, 50%) var(--my, 50%), ${color}, transparent 65%)` }}
    />
  );
}
