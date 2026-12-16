// ============================================================
// Motion for the landing page as it is laid out today: entrance reveals, staggered lists,
// counting numbers, a scroll progress bar and a cursor glow. Layout and copy are untouched.
// Everything honours the visitor's "reduce motion" setting (MotionConfig reducedMotion="user"
// switches transforms off; counters jump straight to their value).
// ============================================================
import React, { useEffect, useRef } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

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
  tilt = 0,
}: {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'li';
  onMouseMove?: (e: React.MouseEvent<HTMLElement>) => void;
  /** Degrees the card leans toward the cursor (0 = flat). Mouse only; off for reduced motion. */
  tilt?: number;
}) {
  const Tag = motion[as] as typeof motion.div;
  const t = useTilt(tilt);
  return (
    <Tag
      className={className}
      onMouseMove={onMouseMove}
      onPointerMove={t.onPointerMove}
      onPointerLeave={t.onPointerLeave}
      style={tilt ? { rotateX: t.rotateX, rotateY: t.rotateY, transformPerspective: 1000 } : undefined}
      variants={{
        hide: { opacity: 0, y: 34, scale: 0.97, filter: 'blur(6px)' },
        show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
      }}
    >
      {children}
    </Tag>
  );
}

/** Springs that lean an element toward the cursor by up to `max` degrees. */
export function useTilt(max: number) {
  const reduce = useReducedMotion();
  const rotateX = useSpring(0, { stiffness: 180, damping: 18, mass: 0.5 });
  const rotateY = useSpring(0, { stiffness: 180, damping: 18, mass: 0.5 });
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!max || reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - r.left) / r.width - 0.5) * 2 * max);
    rotateX.set(-((e.clientY - r.top) / r.height - 0.5) * 2 * max);
  };
  const onPointerLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };
  return { rotateX, rotateY, onPointerMove, onPointerLeave };
}

/** Leans its content toward the cursor (for blocks that are not StaggerItems). */
export function Tilt({ children, max = 6, className = '' }: { children: React.ReactNode; max?: number; className?: string }) {
  const t = useTilt(max);
  return (
    <motion.div
      className={className}
      onPointerMove={t.onPointerMove}
      onPointerLeave={t.onPointerLeave}
      style={{ rotateX: t.rotateX, rotateY: t.rotateY, transformPerspective: 1100 }}
    >
      {children}
    </motion.div>
  );
}

/** Pulls its child toward the cursor while hovered, then springs back. */
export function Magnetic({ children, strength = 0.3, className = '' }: { children: React.ReactNode; strength?: number; className?: string }) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 250, damping: 17, mass: 0.4 });
  const y = useSpring(0, { stiffness: 250, damping: 17, mass: 0.4 });
  return (
    <motion.div
      className={`inline-flex ${className}`}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** A heading whose lines rise out of a mask when it scrolls into view. Pass lines as an array. */
export function MaskLines({ lines, delay = 0 }: { lines: React.ReactNode[]; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  return (
    <span ref={ref} className="block">
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
          <motion.span
            className="block"
            initial={{ y: '110%', rotate: 1.5 }}
            animate={inView ? { y: '0%', rotate: 0 } : undefined}
            transition={{ duration: 1, ease: EASE, delay: delay + i * 0.1 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Moves its content vertically at a different speed from the page while it scrolls past. */
export function Parallax({ children, distance = 60, className = '' }: { children: React.ReactNode; distance?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  return (
    <motion.div ref={ref} className={className} style={{ y }}>
      {children}
    </motion.div>
  );
}

/** Scroll progress of an element through the screen, for lines that draw as you read. */
export function useSectionProgress(ref: React.RefObject<HTMLElement | null>, offset: ['start end' | 'start center' | 'start 80%', 'end center' | 'end start' | 'end 60%'] = ['start 80%', 'end 60%']): MotionValue<number> {
  const { scrollYProgress } = useScroll({ target: ref, offset });
  return useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
}

/** Eased wheel scrolling on the landing page only; touch scrolling stays native. */
export function useLenis(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);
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

/** Words that rise into place one by one (hero headline). */
export function RiseWords({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          className={`inline-block ${className}`}
          initial={{ opacity: 0, y: '0.6em', rotate: 3, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, rotate: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.85, delay: delay + i * 0.09, ease: EASE }}
        >
          {w}
          {' '}
        </motion.span>
      ))}
    </>
  );
}

/** Thin accent bar at the top of the window that fills as the page is read. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  return (
    <motion.div aria-hidden="true" className="fixed left-0 right-0 top-0 z-[70] h-[2px] origin-left bg-gradient-to-r from-volt to-sky" style={{ scaleX }} />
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
export function CursorGlow({ color = 'var(--card-glow, rgba(250,255,105,0.10))', size = 380 }: { color?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      style={{ background: `radial-gradient(${size}px circle at var(--mx, 50%) var(--my, 50%), ${color}, transparent 65%)` }}
    />
  );
}
