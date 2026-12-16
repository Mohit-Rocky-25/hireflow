// Motion building blocks for the landing page. Each one moves only transform and opacity, and each
// renders its finished state at once for people who ask for reduced motion.

import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  useAnimationFrame,
  animate,
  type MotionValue,
} from 'motion/react';

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

/** Lines of a headline that rise out of a mask, one after another. */
export function MaskLines({
  lines,
  className = '',
  lineClassName = '',
  delay = 0,
  stagger = 0.09,
  as: Tag = 'h1',
}: {
  lines: React.ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  stagger?: number;
  as?: 'h1' | 'h2' | 'p';
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
          <motion.span
            className={`block ${lineClassName}`}
            initial={reduce ? false : { y: '108%', rotate: 2 }}
            animate={inView ? { y: '0%', rotate: 0 } : undefined}
            transition={{ duration: 1.05, ease: EASE_OUT, delay: delay + i * stagger }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/** Fades and lifts its children into place once, when they scroll into view. */
export function Reveal({
  children,
  className = '',
  delay = 0,
  y = 28,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.9, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A button-shaped link that leans toward the cursor and springs back. */
export function MagneticLink({
  to,
  children,
  className = '',
  strength = 0.35,
}: {
  to: string;
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 260, damping: 18, mass: 0.4 });
  const y = useSpring(0, { stiffness: 260, damping: 18, mass: 0.4 });
  const innerX = useTransform(x, (v) => v * 0.4);
  const innerY = useTransform(y, (v) => v * 0.4);
  const onMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.span style={{ x, y }} className="inline-block">
      <Link to={to} onPointerMove={onMove} onPointerLeave={reset} className={className}>
        <motion.span style={{ x: innerX, y: innerY }} className="inline-flex items-center gap-2">
          {children}
        </motion.span>
      </Link>
    </motion.span>
  );
}

/** A number that counts up when it scrolls into view. */
export function CountTo({ value, className = '', duration = 1.6, format = (n: number) => n.toLocaleString('en-IN') }: {
  value: number;
  className?: string;
  duration?: number;
  format?: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, { duration, ease: EASE_OUT, onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [inView, reduce, value, duration]);
  return (
    <span ref={ref} className={`tabular-nums ${className}`} aria-label={format(value)}>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  );
}

/**
 * An endless band that drifts sideways and speeds up, and leans, with the page's scroll speed.
 * Children are rendered twice so the loop has no seam.
 */
export function VelocityMarquee({
  children,
  baseSpeed = 28,
  direction = 1,
  className = '',
}: {
  children: React.ReactNode;
  baseSpeed?: number;
  direction?: 1 | -1;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 300 });
  const boost = useTransform(velocity, [-2500, 0, 2500], [4, 0, 4], { clamp: false });
  const skew = useTransform(velocity, [-2500, 0, 2500], [6, 0, -6]);
  const dir = useRef(direction);

  useAnimationFrame((_, delta) => {
    if (reduce || !trackRef.current) return;
    const v = velocity.get();
    if (v < -40) dir.current = (-direction) as 1 | -1;
    else if (v > 40) dir.current = direction;
    const half = trackRef.current.scrollWidth / 2;
    if (half <= 0) return;
    let next = x.get() - dir.current * baseSpeed * (1 + Math.abs(boost.get())) * (delta / 1000);
    if (next <= -half) next += half;
    if (next > 0) next -= half;
    x.set(next);
  });

  return (
    <div className={`overflow-hidden ${className}`}>
      <motion.div ref={trackRef} style={{ x, skewX: reduce ? 0 : skew }} className="flex w-max gap-3 will-change-transform">
        {children}
        <div aria-hidden="true" className="flex gap-3">
          {children}
        </div>
      </motion.div>
    </div>
  );
}

/** Words that light up one by one as the paragraph scrolls through the screen. */
export function ScrollLitWords({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] });
  const words = text.split(' ');
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} reduce={!!reduce}>
          {w}
        </Word>
      ))}
    </p>
  );
}

function Word({ children, progress, range, reduce }: { children: string; progress: MotionValue<number>; range: [number, number]; reduce: boolean }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <motion.span style={reduce ? undefined : { opacity, y }} className="inline-block mr-[0.24em]">
      {children}
    </motion.span>
  );
}

/** Tilts toward the cursor and lights the spot under it. */
export function TiltCard({ children, className = '', max = 7 }: { children: React.ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  const mx = useMotionValue(50);
  const my = useMotionValue(50);
  const lit = useSpring(0, { stiffness: 200, damping: 30 });
  const glow = useTransform([mx, my] as MotionValue<number>[], ([a, b]) =>
    `radial-gradient(420px circle at ${a}% ${b}%, rgba(250,255,105,0.10), transparent 45%)`,
  );
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * 2 * max);
    rx.set(-(py - 0.5) * 2 * max);
    mx.set(px * 100);
    my.set(py * 100);
    lit.set(1);
  };
  const reset = () => {
    rx.set(0);
    ry.set(0);
    lit.set(0);
  };
  return (
    <motion.div
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className={`relative ${className}`}
    >
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] z-10" style={{ background: glow, opacity: lit }} />
      {children}
    </motion.div>
  );
}

/** Two soft colour fields that drift slowly behind a section. */
export function Aurora({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <motion.div
        className="absolute left-[8%] top-[-12%] h-[560px] w-[560px] rounded-full bg-[var(--lp-volt)] opacity-[0.09] blur-[140px]"
        animate={reduce ? undefined : { x: [0, 80, 0], y: [0, 50, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute right-[-6%] top-[18%] h-[620px] w-[620px] rounded-full bg-[var(--lp-sky)] opacity-[0.10] blur-[150px]"
        animate={reduce ? undefined : { x: [0, -70, 0], y: [0, -40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute left-[40%] bottom-[-20%] h-[420px] w-[420px] rounded-full bg-[var(--lp-lilac)] opacity-[0.06] blur-[140px]"
        animate={reduce ? undefined : { x: [0, 40, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

export const LEVEL_COLOR = {
  work: 'var(--lp-volt)',
  project: 'var(--lp-sky)',
  listed: 'var(--lp-lilac)',
  missing: 'var(--lp-ember)',
} as const;
