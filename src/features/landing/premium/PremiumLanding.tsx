// HireFlow landing page (owner brief, 17 Dec 2026): one design, motion that shows the product
// working. The hero reads a real sample resume; "How it works" pins and steps through the same
// scan; the tools slide past; everything respects reduced motion.

import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { MotionConfig, motion, useScroll, useSpring, useTransform } from 'motion/react';
import { PublicNavbar } from '@/components/common/PublicNavbar';
import { PLATFORM_DATA_META } from '@/data/meta';
import { Aurora, MagneticLink, MaskLines, EASE_OUT } from './primitives';
import { HeroVisual, type HeroVariant } from './HeroVisuals';
import { HowItWorks } from './HowItWorks';
import { EmployersBand, FinalCta, Manifesto, Principles, ToolsRail } from './Sections';
import { useLenis } from './useLenis';
import './premium.css';

const C = PLATFORM_DATA_META.companyCounts;

function ScrollMeter() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, originX: 0 }}
      className="fixed left-0 right-0 top-0 z-[70] h-[2px] bg-[linear-gradient(90deg,var(--lp-volt),var(--lp-sky))]"
    />
  );
}

function Hero({ variant }: { variant: HeroVariant }) {
  const { scrollY } = useScroll();
  const visualY = useTransform(scrollY, [0, 800], [0, -80]);
  const copyY = useTransform(scrollY, [0, 800], [0, 60]);
  const fade = useTransform(scrollY, [0, 600], [1, 0.2]);

  return (
    <section className="relative min-h-[100svh] flex items-center overflow-hidden pt-28 pb-20 lg:pt-24" aria-labelledby="lp-hero-title">
      <Aurora />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'linear-gradient(#1a1a16 1px, transparent 1px), linear-gradient(90deg, #1a1a16 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 30% 40%, black 10%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 30% 40%, black 10%, transparent 70%)',
        }}
      />
      <div className="relative w-full max-w-[1240px] mx-auto px-5 sm:px-8 grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-14 lg:gap-12 items-center">
        <motion.div style={{ y: copyY, opacity: fade }}>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--lp-line-strong)] bg-[var(--lp-surface)]/70 px-3.5 py-1.5 text-[13px] text-[var(--lp-body)]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping motion-reduce:animate-none rounded-full bg-[var(--lp-volt)] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--lp-volt)]" />
            </span>
            Free career tools for engineering freshers in India
          </motion.p>
          <MaskLines
            lines={['Your resume,', 'read the way', 'a screener reads it.']}
            delay={0.2}
            className="lp-display mt-7 lp-h-hero font-semibold"
            lineClassName=""
          />
          <span id="lp-hero-title" className="sr-only">HireFlow: your resume, read the way a screener reads it.</span>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.65 }}
            className="mt-7 lp-lead text-[var(--lp-body)] max-w-[46ch]"
          >
            Paste a job post. HireFlow quotes the line that proves each thing it asks for, scores your fit, and tells you what to fix first.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.8 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <MagneticLink
              to="/tools/resume-checker"
              className="inline-flex items-center h-14 px-7 rounded-full bg-[var(--lp-volt)] text-[#060606] text-[16px] font-bold shadow-[0_18px_50px_-14px_rgba(250,255,105,0.55)] hover:shadow-[0_22px_60px_-12px_rgba(250,255,105,0.7)] transition-shadow"
            >
              Check my resume
            </MagneticLink>
            <MagneticLink
              to="/demo"
              className="inline-flex items-center h-14 px-6 rounded-full border border-[var(--lp-line-strong)] bg-[var(--lp-surface)]/60 text-[16px] font-semibold text-[var(--lp-ink)] hover:border-[var(--lp-sky)] transition-colors"
            >
              Browse {C.totalPlatformListings} companies
            </MagneticLink>
          </motion.div>
        </motion.div>

        <motion.div
          style={{ y: visualY }}
          initial={{ opacity: 0, y: 40, rotateX: 10 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.35 }}
          className="relative [perspective:1200px]"
        >
          <div aria-hidden="true" className="absolute -inset-8 rounded-[40px] bg-[radial-gradient(closest-side,rgba(124,200,255,0.14),transparent)] blur-2xl" />
          <div className="relative">
            <HeroVisual variant={variant} />
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export function PremiumLanding() {
  useLenis();
  const [params] = useSearchParams();
  const h = params.get('hero');
  const variant: HeroVariant = h === 'b' || h === 'c' ? h : 'a';
  return (
    <MotionConfig reducedMotion="user">
      <div className="lp lp-grain min-h-screen font-sans overflow-x-clip">
        <ScrollMeter />
        <PublicNavbar />
        <main>
          <Hero variant={variant} />
          <EmployersBand />
          <Manifesto />
          <HowItWorks />
          <ToolsRail />
          <Principles />
        </main>
        <FinalCta />
      </div>
    </MotionConfig>
  );
}
