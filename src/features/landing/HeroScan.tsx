// The hero's right-hand piece: the example scan in a frame with a travelling light on its edge.
// The card leans toward the cursor, and a chip floats out of it with the resume line being read.
// Transforms and opacity only, so it stays smooth. Reduced motion shows the card flat and still.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion, useSpring } from 'motion/react';
import { EvidenceLedger, LEDGER_ROWS } from './EvidenceLedger';
import './hero.css';

export function HeroScan({ trackRef, play = true }: { trackRef: React.RefObject<HTMLElement | null>; play?: boolean }) {
  const reduce = useReducedMotion();
  // On phones the card sits below the fold: start reading when it is actually on screen.
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef, { once: true, margin: '0px 0px -12% 0px' });
  const rx = useSpring(0, { stiffness: 110, damping: 18, mass: 0.5 });
  const ry = useSpring(0, { stiffness: 110, damping: 18, mass: 0.5 });
  const [shown, setShown] = useState(0);
  const onProgress = useCallback((n: number) => setShown(n), []);

  // Lean toward the cursor while it is over the hero (mouse only; phones stay flat).
  useEffect(() => {
    const el = trackRef.current;
    if (!el || reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      ry.set(((e.clientX - r.left) / r.width - 0.5) * 12);
      rx.set(-((e.clientY - r.top) / r.height - 0.5) * 9);
    };
    const onLeave = () => {
      rx.set(0);
      ry.set(0);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [trackRef, reduce, rx, ry]);

  // Shows the line being read; it goes away once the scan is finished.
  const current = shown > 0 && shown < LEDGER_ROWS.length ? LEDGER_ROWS[shown - 1] : null;

  return (
    <div ref={boxRef} className="relative [perspective:1400px]">
      <motion.div
        style={reduce ? undefined : { rotateX: rx, rotateY: ry, willChange: 'transform' }}
        className="relative [transform-style:preserve-3d]"
      >
        {/* Soft glow behind the card */}
        <div aria-hidden="true" className="pointer-events-none absolute -inset-6 rounded-[40px] bg-[radial-gradient(closest-side,rgba(124,200,255,0.16),rgba(250,255,105,0.06),transparent)] blur-2xl" />

        {/* Frame: a light runs round the edge */}
        <div className="hf-hero-frame relative rounded-[25px] p-px">
          <div aria-hidden="true" className="hf-hero-beam" />
          <div className="relative">
            <EvidenceLedger startDelayMs={600} stepMs={430} onProgress={onProgress} paused={!play || !inView} />
          </div>
        </div>

        {/* The line being read floats out in front of the card */}
        <div className="pointer-events-none absolute left-4 sm:left-6 top-full mt-3 max-w-[calc(100%-2rem)] sm:max-w-[340px] [transform:translateZ(50px)]" aria-hidden="true">
          <AnimatePresence>
            {current && (
              <motion.div
                key="chip"
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.35, delay: 0.5 } }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-charcoal bg-black/85 backdrop-blur-md px-3.5 py-2.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]"
              >
                {/* Each new line pops in place while the chip stays put */}
                <motion.div
                  key={current.skill}
                  initial={reduce ? false : { opacity: 0.2, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                >
                  <p className="text-[11.5px] font-semibold text-sky">Reading: {current.skill}</p>
                  <p className="text-[12.5px] text-silver leading-snug line-clamp-2">
                    {current.quote ? `“${current.quote}”` : 'Not found anywhere in the resume'}
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
