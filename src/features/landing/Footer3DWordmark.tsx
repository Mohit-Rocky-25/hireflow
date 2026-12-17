// The footer's sign-off: "HireFlow" as solid 3D letters. Each letter is a stack of copies pushed
// back in depth, so it reads as extruded metal. Letters flip up into place as the footer scrolls
// in, the whole word turns toward the cursor, and a letter lifts out of the word under the pointer.
// No WebGL: CSS 3D transforms only. Reduced motion shows the word still, at a slight angle.

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import './footer3d.css';

const WORD = 'HireFlow';

/** Colour of the i-th depth layer: from a lit edge just behind the face into near-black. */
function sideColour(i: number, total: number): string {
  // Lit sky-blue edge right behind the face, cooling into near-black at the back.
  const t = Math.pow(i / total, 0.7);
  const r = Math.round(96 - 86 * t);
  const g = Math.round(150 - 139 * t);
  const b = Math.round(190 - 178 * t);
  return `rgb(${r},${g},${b})`;
}

function useLayerCount(): number {
  // Fewer, wider-spaced layers keep the same depth for far less painting.
  const [n, setN] = useState(16);
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 640px)');
    const set = () => setN(narrow.matches ? 9 : 16);
    set();
    narrow.addEventListener('change', set);
    return () => narrow.removeEventListener('change', set);
  }, []);
  return n;
}

export function Footer3DWordmark() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const layers = useLayerCount();

  // Scroll: the word rises from lying flat to standing at a slight angle.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const settle = useTransform(scrollYProgress, [0, 1], [58, 14]);

  // Pointer: extra tilt toward the cursor, on top of the scroll angle.
  const px = useSpring(0, { stiffness: 90, damping: 16, mass: 0.6 });
  const py = useSpring(0, { stiffness: 90, damping: 16, mass: 0.6 });
  const rotateX = useTransform([settle, py] as never, ([s, y]: number[]) => s + y);
  const rotateY = useTransform(px, (x) => x);

  // The word follows the cursor anywhere in the window, not just over the letters.
  useEffect(() => {
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      px.set((e.clientX / window.innerWidth - 0.5) * 40);
      py.set(-(e.clientY / window.innerHeight - 0.5) * 22);
    };
    const onLeave = () => {
      px.set(0);
      py.set(0);
    };
    window.addEventListener('pointermove', onMove);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [reduce, px, py]);

  // Depth between layers scales with the letters, so phones and desktops get the same solid look.
  const depthStep = layers >= 16 ? 4.8 : 3.9;

  return (
    <div
      ref={ref}
      className="relative overflow-hidden select-none pt-16 pb-10 sm:pt-24 sm:pb-16"
      aria-label="HireFlow"
      role="img"
    >
      {/* Floor glow and shadow under the letters */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 bottom-[8%] h-[38%] w-[78%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(124,200,255,0.20),rgba(250,255,105,0.06),transparent)] blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 bottom-[12%] h-[10%] w-[70%] -translate-x-1/2 rounded-[50%] bg-black/80 blur-xl" />

      <div className="relative flex justify-center [perspective:1100px]">
        <motion.div
          aria-hidden="true"
          style={reduce ? { rotateX: 16, rotateY: -8 } : { rotateX, rotateY, willChange: 'transform' }}
          className="relative flex leading-none font-black tracking-[-0.055em] text-[21vw] sm:text-[19vw] xl:text-[260px] [transform-style:preserve-3d]"
        >
          {WORD.split('').map((ch, i) => (
            <motion.span
              key={i}
              className="relative inline-block [transform-style:preserve-3d] cursor-default"
              initial={reduce ? false : { rotateX: -90, y: '0.3em', opacity: 0 }}
              whileInView={{ rotateX: 0, y: 0, opacity: 1 }}
              // Starts just before the footer enters the screen, so it is already moving when seen.
              viewport={{ once: true, margin: '0px 0px 25% 0px' }}
              transition={{ type: 'spring', stiffness: 240, damping: 20, delay: reduce ? 0 : i * 0.035 }}
              whileHover={reduce ? undefined : { z: 60, y: '-0.06em', transition: { type: 'spring', stiffness: 300, damping: 15 } }}
            >
              {/* Extrusion: copies pushed back, darkening with depth */}
              {Array.from({ length: layers }, (_, k) => layers - k).map((k) => (
                <span
                  key={k}
                  className="absolute inset-0"
                  style={{ transform: `translateZ(${-k * depthStep}px)`, color: sideColour(k, layers) }}
                >
                  {ch}
                </span>
              ))}
              {/* Front face: brushed light metal with a sheen that sweeps across */}
              <span className="relative block hf3d-face" style={{ transform: 'translateZ(0.5px)' }}>
                {ch}
              </span>
            </motion.span>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
