// ============================================================
// HireFlow — Classic landing page (black + volt), rebuilt around motion that means something:
// a live scan in the hero, a scroll-driven walk through the four steps, a report you can
// click through, and small physical responses on every card and button.
// Copy rules (unchanged from LandingStory): every number comes from src/data/meta.ts (checked by
// tests/unit/catalogCounts.test.ts), every claim describes what the product does today, and the
// sample is a fictional candidate scored by the real engine.
// ============================================================
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  FileSearch,
  Hammer,
  LayoutDashboard,
  Lock,
  Plus,
  Quote,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { PLATFORM_DATA_META, formatCount } from '@/data/meta';
import { PATHWAYS_MANIFEST } from '@/pathways/facts/manifest.generated';
import { LANDING_TOP_COMPANIES } from '@/data/landingCompanies';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { DataProvenanceModal } from '@/components/common/DataProvenanceModal';
import { EASE, Magnetic, Reveal, ScrollProgress, SpotlightCard, Tilt } from './motionKit';
import { Chip, LiveScan, REQUIREMENTS, RESUME_LINES } from './LiveScan';

const C = PLATFORM_DATA_META.companyCounts;
const K = PLATFORM_DATA_META.catalogCounts;
const EMPLOYERS = C.totalPlatformListings;
const ROLES = formatCount(C.totalRoles);
const PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;

function Wrap({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-semibold text-volt">{children}</p>;
}

const H2 = 'text-[34px] sm:text-[52px] font-black tracking-tight text-white leading-[1.02]';

// ---- Hero ------------------------------------------------------------------------------------

const HEADLINE = ['Show', 'the', 'proof.'];
const HEADLINE_2 = ['Get', 'the', 'call.'];

function Hero() {
  return (
    <section className="relative overflow-hidden pt-[120px] pb-20 sm:pt-[150px] sm:pb-28">
      {/* background: fine grid fading out, and one slow glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'linear-gradient(#282824 1px, transparent 1px), linear-gradient(90deg, #282824 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 50% 30%, black 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 30%, black 20%, transparent 75%)',
        }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-[-10%] h-[560px] w-[560px] rounded-full bg-volt/[0.07] blur-[120px]"
        animate={{ x: [0, -60, 0], y: [0, 40, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />

      <Wrap className="relative grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="inline-flex items-center gap-2 rounded-full border border-charcoal bg-near-black px-3 py-1.5 text-[12.5px] text-silver"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-volt opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-volt" />
            </span>
            Free resume checker · no sign-up to scan
          </motion.p>

          <h1 className="mt-6 !text-[52px] font-black !leading-[0.98] tracking-tight text-white sm:!text-[76px] lg:!text-[72px] xl:!text-[80px]">
            <span className="block">
              {HEADLINE.map((w, i) => (
                <motion.span
                  key={w + i}
                  className="mr-[0.22em] inline-block"
                  initial={{ opacity: 0, y: 40, rotate: 4 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease: EASE }}
                >
                  {w}
                </motion.span>
              ))}
            </span>
            <span className="block text-volt">
              {HEADLINE_2.map((w, i) => (
                <motion.span
                  key={w + i}
                  className="mr-[0.22em] inline-block"
                  initial={{ opacity: 0, y: 40, rotate: 4 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ duration: 0.8, delay: 0.42 + i * 0.08, ease: EASE }}
                >
                  {w}
                </motion.span>
              ))}
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.75, ease: EASE }}
            className="mt-7 max-w-[540px] text-[17px] leading-relaxed text-silver sm:text-[19px]"
          >
            HireFlow reads your resume against a real job and quotes the exact line that proves each skill. Where
            nothing does, it says so, and shows you how to fix it.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.9, ease: EASE }}
            className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Magnetic className="w-full sm:w-auto">
              <Link
                to="/tools/resume-checker"
                className="group inline-flex w-full sm:w-auto h-[52px] items-center justify-center gap-2 rounded-xl bg-volt px-7 text-[15px] font-bold !text-black transition-transform active:scale-[0.98]"
              >
                Scan my resume
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </Magnetic>
            <a
              href="#how"
              className="inline-flex h-[52px] items-center justify-center gap-2 rounded-xl border border-charcoal px-6 text-[15px] font-semibold text-white transition-colors hover:border-volt/50"
            >
              See how it works
            </a>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.1 }}
            className="mt-6 flex items-center gap-2 text-[13px] text-silver/70"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Scans run in your browser. Optional AI reading removes your contact details first.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1, delay: 0.35, ease: EASE }}
        >
          <Tilt>
            <LiveScan />
          </Tilt>
        </motion.div>
      </Wrap>
    </section>
  );
}

// ---- Employer marquee -------------------------------------------------------------------------

function LogoMarquee() {
  const half = Math.ceil(LANDING_TOP_COMPANIES.length / 2);
  const rows = [LANDING_TOP_COMPANIES.slice(0, half), LANDING_TOP_COMPANIES.slice(half)];
  return (
    <section className="border-y border-charcoal bg-[#070706] py-10" aria-label="Employers with role data">
      <Wrap className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-silver">
          Role expectations from public sources for <span className="font-bold text-white">{EMPLOYERS}</span> employers,
          from Indian startups to global firms.
        </p>
        <DataProvenanceModal triggerButtonText="Where the data comes from" />
      </Wrap>
      <div
        className="hf-marquee-mask space-y-3 overflow-hidden"
        style={{
          maskImage: 'linear-gradient(90deg, transparent, black 10%, black 90%, transparent)',
          WebkitMaskImage: 'linear-gradient(90deg, transparent, black 10%, black 90%, transparent)',
        }}
      >
        {rows.map((row, r) => (
          <div key={r} className={`hf-marquee flex w-max gap-3 ${r === 1 ? 'hf-marquee-reverse' : ''}`}>
            {[...row, ...row].map((company, i) => (
              <Link
                key={`${company.id}-${i}`}
                to={`/demo/company/${company.id}`}
                aria-hidden={i >= row.length ? true : undefined}
                tabIndex={i >= row.length ? -1 : undefined}
                className="inline-flex shrink-0 items-center gap-2.5 rounded-xl border border-charcoal bg-near-black px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:border-volt/50 hover:text-volt"
              >
                <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
                {company.name.replace(/ India$/, '')}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

// ---- How it works: scroll-driven ---------------------------------------------------------------

const STEPS = [
  {
    tool: 'ATS Roaster',
    title: 'Scan against a real job',
    body: `Paste any job description. HireFlow splits it into must-haves and nice-to-haves and checks each one against ${K.skillsRecognised} skills it recognises.`,
  },
  {
    tool: 'Rewrites',
    title: 'Fix what reads weak',
    body: 'Weak bullets come back as action, method and result, using only your facts. Where only you know the number, you get a [bracket] to fill in.',
  },
  {
    tool: 'Build Briefs',
    title: 'Close the gap with proof',
    body: `For a skill you can't show yet, pick one of ${K.buildBriefs} project briefs that makes you build it, or one of ${K.opportunities} courses that teaches it.`,
  },
  {
    tool: 'My Space',
    title: 'Re-scan and watch it move',
    body: 'Every scan stays in one place. Re-scan the same job after each change and see exactly which lines moved the score.',
  },
];

function StepVisual({ i }: { i: number }) {
  if (i === 0) {
    const rows = [
      ['SQL', 'Must-have', true],
      ['Python', 'Must-have', true],
      ['A/B testing', 'Must-have', true],
      ['Tableau or Power BI', 'Must-have', false],
      ['Stakeholder communication', 'Nice-to-have', true],
    ] as const;
    return (
      <div>
        <p className="text-[12px] text-silver/70">Associate Data Analyst · what the job asks for</p>
        <ul className="mt-4 space-y-2">
          {rows.map(([s, kind, ok], k) => (
            <motion.li
              key={s}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: k * 0.09, duration: 0.45, ease: EASE }}
              className="flex items-center justify-between rounded-lg border border-charcoal bg-black/40 px-3.5 py-2.5"
            >
              <span className="text-[14px] text-white">{s}</span>
              <span className="flex items-center gap-2">
                <span className="text-[11.5px] text-silver/70">{kind}</span>
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.5 + k * 0.09, type: 'spring', stiffness: 400, damping: 18 }}
                  className={`h-2.5 w-2.5 rounded-full ${ok ? 'bg-volt' : 'bg-[#ffb35c]'}`}
                />
              </span>
            </motion.li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] text-silver/60">Volt: shown in the resume · amber: not shown yet</p>
      </div>
    );
  }
  if (i === 1) {
    return (
      <div>
        <p className="text-[12px] text-silver/70">One bullet, rewritten</p>
        <div className="relative mt-4 rounded-lg border border-charcoal bg-black/40 p-4">
          <p className="text-[11px] font-semibold text-silver/60">Before</p>
          <p className="relative mt-1 inline text-[14px] text-silver">
            Made a live dashboard of ticket sales for the fest committee
            <motion.span
              aria-hidden="true"
              className="absolute left-0 top-1/2 h-px w-full origin-left bg-silver/70"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.5, duration: 0.6, ease: EASE }}
            />
          </p>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1, duration: 0.6, ease: EASE }}
          className="mt-3 rounded-lg border border-volt/40 bg-volt/[0.06] p-4"
        >
          <p className="text-[11px] font-semibold text-volt">After</p>
          <p className="mt-1 text-[14px] leading-relaxed text-white">
            Made a live dashboard of ticket sales by day and channel for the fest committee of 40 volunteers{' '}
            <span className="rounded bg-volt/20 px-1 text-volt">[using which tool?]</span>,{' '}
            <span className="rounded bg-volt/20 px-1 text-volt">[result: e.g. cut manual effort by X%]</span>
          </p>
        </motion.div>
        <p className="mt-4 text-[12px] text-silver/60">The brackets are yours to fill in truthfully, or to delete.</p>
      </div>
    );
  }
  if (i === 2) {
    return (
      <div>
        <p className="text-[12px] text-silver/70">Example gap → a project that proves it</p>
        <div className="mt-4 flex items-center justify-between rounded-lg border border-charcoal bg-black/40 px-3.5 py-2.5">
          <span className="text-[14px] text-white">Data quality checks</span>
          <Chip tone="warn">Not found</Chip>
        </div>
        <motion.div
          aria-hidden="true"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: 0.35, duration: 0.4 }}
          className="mx-auto my-2 h-8 w-px origin-top bg-volt/60"
        />
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.6, duration: 0.55, ease: EASE }}
          className="rounded-xl border border-volt/40 bg-near-black p-4"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold text-volt">
            <Hammer className="h-3.5 w-3.5" aria-hidden="true" /> Build Brief · intermediate · about 55 h
          </p>
          <p className="mt-2 text-[15px] font-bold leading-snug text-white">
            Declarative Data Quality Checker with DuckDB and Drift Detection
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['Data contract design', 'SQL for validation rules', '5 milestones'].map((t, k) => (
              <motion.span
                key={t}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.95 + k * 0.1 }}
                className="rounded-md border border-charcoal px-2 py-0.5 text-[11.5px] text-silver"
              >
                {t}
              </motion.span>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[12px] text-silver/70">Same resume, same job, two scans</p>
      <div className="mt-5 space-y-4">
        {[
          { label: 'Scan 1 · rules only', v: 40 },
          { label: 'Scan 2 · AI reading on', v: 62 },
        ].map((s, k) => (
          <div key={s.label}>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="text-silver">{s.label}</span>
              <span className={`font-bold ${k === 1 ? 'text-volt' : 'text-white'}`}>{s.v}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-charcoal">
              <motion.div
                className={`h-full rounded-full ${k === 1 ? 'bg-volt' : 'bg-silver/60'}`}
                initial={{ width: 0 }}
                animate={{ width: `${s.v}%` }}
                transition={{ delay: 0.2 + k * 0.35, duration: 1, ease: EASE }}
              />
            </div>
          </div>
        ))}
      </div>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.3 }}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-volt/10 px-3 py-1 text-[13px] font-semibold text-volt"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> +22 from lines it could now read as proof
      </motion.p>
    </div>
  );
}

function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(3, Math.max(0, Math.floor(v * 4)))));

  return (
    <section id="how" ref={ref} className="relative lg:h-[340vh]" aria-labelledby="lp-how">
      <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center">
        <Wrap className="w-full py-20 lg:py-0">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <Eyebrow>How it works</Eyebrow>
              <h2 id="lp-how" className={`${H2} mt-3`}>
                From no reply to ready, in four steps.
              </h2>
              <ol className="mt-10 space-y-2">
                {STEPS.map((s, i) => {
                  const on = i === active;
                  return (
                    <li key={s.title}>
                      <button
                        type="button"
                        onClick={() => {
                          const el = ref.current;
                          if (!el) return;
                          const top = el.getBoundingClientRect().top + window.scrollY;
                          window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * ((i + 0.5) / 4), behavior: 'smooth' });
                          setActive(i);
                        }}
                        className="relative w-full rounded-xl px-5 py-4 text-left"
                      >
                        {on && (
                          <motion.span
                            layoutId="step-bg"
                            className="absolute inset-0 rounded-xl border border-charcoal bg-near-black"
                            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                          />
                        )}
                        <span className="relative flex gap-4">
                          <span className={`pt-0.5 font-mono text-[13px] ${on ? 'text-volt' : 'text-silver/50'}`}>0{i + 1}</span>
                          <span>
                            <span className={`block text-[19px] font-bold transition-colors ${on ? 'text-white' : 'text-silver/60'}`}>
                              {s.title}
                            </span>
                            <AnimatePresence initial={false}>
                              {on && (
                                <motion.span
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.35, ease: EASE }}
                                  className="block overflow-hidden"
                                >
                                  <span className="mt-2 block text-[14.5px] leading-relaxed text-silver">{s.body}</span>
                                  <span className="mt-2 block text-[12px] font-semibold text-volt">{s.tool}</span>
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="relative">
              <div className="rounded-2xl border border-charcoal bg-[#0b0b09] p-6 sm:p-8 lg:min-h-[380px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active}
                    initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    <StepVisual i={active} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-4 flex justify-center gap-2" aria-hidden="true">
                {STEPS.map((s, i) => (
                  <span key={s.title} className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-8 bg-volt' : 'w-1.5 bg-charcoal'}`} />
                ))}
              </div>
            </div>
          </div>
        </Wrap>
      </div>
    </section>
  );
}

// ---- Clickable report: pick a skill, see its proof ---------------------------------------------

function ProofExplorer() {
  const [sel, setSel] = useState(0);
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (touched || reduce) return;
    const id = window.setInterval(() => setSel((s) => (s + 1) % REQUIREMENTS.length), 2600);
    return () => window.clearInterval(id);
  }, [touched, reduce]);
  const req = REQUIREMENTS[sel];

  return (
    <section className="border-t border-charcoal bg-[#070706] py-24 sm:py-32" aria-labelledby="lp-proof">
      <Wrap>
        <Reveal className="max-w-[720px]">
          <Eyebrow>What you get</Eyebrow>
          <h2 id="lp-proof" className={`${H2} mt-3`}>
            Every verdict points at <span className="text-volt">your own line</span>.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-silver">
            Not a vague score and a list of buzzwords. Pick a skill and see the exact line that proves it, or the gap and
            the next step to close it.
          </p>
        </Reveal>

        <Reveal delay={0.1} className="mt-12">
          <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-charcoal bg-near-black lg:grid-cols-[1fr_1.2fr]">
            <div className="border-b border-charcoal p-4 sm:p-6 lg:border-b-0 lg:border-r">
              <p className="px-2 text-[12px] text-silver/70">The job asks for</p>
              <ul className="mt-3 space-y-1.5" role="listbox" aria-label="Requirements">
                {REQUIREMENTS.map((r, i) => (
                  <li key={r.skill}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={sel === i}
                      onClick={() => {
                        setSel(i);
                        setTouched(true);
                      }}
                      onMouseEnter={() => {
                        setSel(i);
                        setTouched(true);
                      }}
                      className="relative flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-left"
                    >
                      {sel === i && (
                        <motion.span
                          layoutId="proof-sel"
                          className="absolute inset-0 rounded-xl border border-volt/40 bg-volt/[0.06]"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        />
                      )}
                      <span className={`relative text-[15px] font-semibold ${sel === i ? 'text-white' : 'text-silver'}`}>{r.skill}</span>
                      <span className="relative">
                        <Chip tone={r.tone}>{r.verdict}</Chip>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-6 sm:p-8">
              <p className="text-[12px] text-silver/70">Kavya M. · resume</p>
              <ul className="mt-4 space-y-2">
                {RESUME_LINES.map((l, i) => {
                  const on = req.line === i;
                  return (
                    <li key={l.text} className="relative rounded-lg px-3 py-2.5">
                      {on && (
                        <motion.span
                          layoutId="proof-line"
                          className="absolute inset-0 rounded-lg border border-volt/40 bg-volt/10"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        />
                      )}
                      <span className={`relative flex gap-2 text-[14px] leading-snug transition-colors ${on ? 'text-white' : 'text-silver/60'}`}>
                        {on && <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt" aria-hidden="true" />}
                        {l.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <AnimatePresence mode="wait">
                <motion.div
                  key={sel}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.3 }}
                  className="mt-5 rounded-xl border border-charcoal bg-black/40 p-4 text-[14px] leading-relaxed text-silver"
                >
                  {sel === 0 && 'Counts as proof: the line shows Python used in real work, with what it did.'}
                  {sel === 1 && 'Counts as proof: "split test" is A/B testing in plain words, so the meaning is matched, not just the keyword.'}
                  {sel === 2 && (
                    <>
                      Only in the skills list, so a screener can't see it used.{' '}
                      <Link to="/tools/build-briefs?q=Tableau" className="font-semibold text-volt hover:underline">
                        Prove it with a project →
                      </Link>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <p className="mt-3 text-[12px] text-silver/60">Fictional candidate, real HireFlow output: rule engine 40, then 62 with AI reading on.</p>
        </Reveal>
      </Wrap>
    </section>
  );
}

// ---- Promises --------------------------------------------------------------------------------

const PROMISES = [
  {
    icon: Quote,
    title: 'Every verdict quotes your resume',
    body: 'Each "shown in your work" points at your exact line. Each gap is real, and you can check it yourself.',
  },
  {
    icon: ShieldCheck,
    title: 'Nothing is made up',
    body: 'Rewrites use only your facts. Where a number is missing, you get a [bracket], never an invented figure.',
  },
  {
    icon: Lock,
    title: 'Your resume stays yours',
    body: 'No account to scan. With AI reading on, your name, email, phone and links are removed before anything is sent.',
  },
];

function Promises() {
  return (
    <section className="border-t border-charcoal py-24 sm:py-32" aria-labelledby="lp-promise">
      <Wrap>
        <Reveal className="max-w-[720px]">
          <Eyebrow>Our promise</Eyebrow>
          <h2 id="lp-promise" className={`${H2} mt-3`}>
            Built to be trusted, not to impress.
          </h2>
        </Reveal>
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          {PROMISES.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.1}>
              <SpotlightCard className="h-full p-7">
                <motion.span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-charcoal bg-black text-volt"
                  whileHover={{ rotate: -8, scale: 1.08 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                >
                  <p.icon className="h-5 w-5" aria-hidden="true" />
                </motion.span>
                <h3 className="mt-5 text-[19px] font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-silver">{p.body}</p>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.2}>
          <p className="mt-6 text-[14px] text-silver/70">
            No score can promise an interview, and real company systems differ. HireFlow measures how clearly your resume
            shows what a job asks for.{' '}
            <Link to="/methodology" className="font-semibold text-white hover:text-volt">
              How scoring works
            </Link>
          </p>
        </Reveal>
      </Wrap>
    </section>
  );
}

// ---- Tools -----------------------------------------------------------------------------------

const TOOLS = [
  { icon: FileSearch, name: 'ATS Roaster', to: '/tools/resume-checker', note: `${K.skillsRecognised} skills recognised`, body: 'Score, proof for every requirement, rewrites and a fix order.', wide: true },
  { icon: Users, name: 'TalentLens', to: '/demo', note: `${ROLES} roles · ${EMPLOYERS} employers`, body: 'See how you line up with real roles at the companies you want.' },
  { icon: Hammer, name: 'Build Briefs', to: '/tools/build-briefs', note: `${K.buildBriefs} project briefs`, body: 'Projects with milestones, built to close one specific gap.' },
  { icon: BookOpen, name: 'Opportunities', to: '/tools/credential-engine', note: `${K.opportunities} courses and programs`, body: 'Filter by skill and cost in INR, each linked to its official source.' },
  { icon: Compass, name: 'Career Path', to: '/tools/career-path', note: `${PROGRAMS} campus programs`, body: 'Levels, eligibility and a year-by-year roadmap to your target role.' },
  { icon: LayoutDashboard, name: 'My Space', to: '/my-space', note: 'Scans, library and plan', body: 'Every scan, saved job and plan item, linked back to its tool.', full: true },
];

function Tools() {
  return (
    <section className="border-t border-charcoal bg-[#070706] py-24 sm:py-32" aria-labelledby="lp-tools">
      <Wrap>
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[640px]">
            <Eyebrow>Everything in one place</Eyebrow>
            <h2 id="lp-tools" className={`${H2} mt-3`}>
              Six tools. One resume. No dead ends.
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-silver">A gap found in one tool opens the fix in the next.</p>
          </div>
          <Link to="/tools" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-white hover:text-volt">
            All tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          {TOOLS.map((t, i) => (
            <Reveal key={t.name} delay={(i % 3) * 0.08} className={t.full ? 'md:col-span-3' : t.wide ? 'md:col-span-2' : ''}>
              <Link to={t.to} className="block h-full">
                <SpotlightCard className="h-full p-7">
                  <div className="flex items-start justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-charcoal bg-black text-volt">
                      <t.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="h-5 w-5 text-silver/50 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-volt"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-6 text-[21px] font-bold text-white">{t.name}</h3>
                  <p className="mt-2 max-w-[460px] text-[14.5px] leading-relaxed text-silver">{t.body}</p>
                  <p className="mt-5 text-[12.5px] font-semibold text-volt/90">{t.note}</p>
                </SpotlightCard>
              </Link>
            </Reveal>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

// ---- Who it's for: tabs ----------------------------------------------------------------------

const AUDIENCES = [
  {
    who: 'Students and freshers',
    lines: [
      'Turn projects and internships into bullets that read as real work',
      'Find out which skills a fresher role actually requires',
      'Pick projects that prove what you are missing',
    ],
  },
  {
    who: 'Switching roles',
    lines: [
      'See which of your existing experience already counts for the new role',
      'Find the two or three gaps that matter most',
      'Learn them with a plan, not a playlist',
    ],
  },
  {
    who: 'Working professionals',
    lines: [
      'Tailor one resume to each job without rewriting it from scratch',
      'Benchmark yourself against roles at specific companies',
      'Keep every application-ready version in one place',
    ],
  },
];

function Audiences() {
  const [tab, setTab] = useState(0);
  return (
    <section className="border-t border-charcoal py-24 sm:py-32" aria-labelledby="lp-who">
      <Wrap>
        <Reveal className="text-center">
          <Eyebrow>Who it's for</Eyebrow>
          <h2 id="lp-who" className={`${H2} mt-3`}>
            Wherever you're starting from.
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="mx-auto mt-10 max-w-[820px]">
          <div role="tablist" aria-label="Who it's for" className="mx-auto flex w-fit flex-wrap justify-center gap-1 rounded-2xl border border-charcoal bg-near-black p-1.5">
            {AUDIENCES.map((a, i) => (
              <button
                key={a.who}
                role="tab"
                aria-selected={tab === i}
                type="button"
                onClick={() => setTab(i)}
                className={`relative rounded-xl px-4 py-2.5 text-[14px] font-semibold transition-colors ${tab === i ? 'text-black' : 'text-silver hover:text-white'}`}
              >
                {tab === i && (
                  <motion.span layoutId="aud-tab" className="absolute inset-0 rounded-xl bg-volt" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                )}
                <span className="relative">{a.who}</span>
              </button>
            ))}
          </div>
          <div className="mt-8 min-h-[200px]" role="tabpanel">
            <AnimatePresence mode="wait">
              <motion.ul
                key={tab}
                className="space-y-3"
                initial="hide"
                animate="show"
                exit="hide"
                variants={{ show: { transition: { staggerChildren: 0.07 } }, hide: {} }}
              >
                {AUDIENCES[tab].lines.map((l) => (
                  <motion.li
                    key={l}
                    variants={{ hide: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="flex items-center gap-4 rounded-xl border border-charcoal bg-near-black px-5 py-4 text-[15.5px] text-white"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full bg-volt" aria-hidden="true" />
                    {l}
                  </motion.li>
                ))}
              </motion.ul>
            </AnimatePresence>
          </div>
        </Reveal>
      </Wrap>
    </section>
  );
}

// ---- FAQ -------------------------------------------------------------------------------------

const FAQ = [
  {
    q: 'Is HireFlow really free?',
    a: 'Yes. Every tool on this page is free, and scanning a resume needs no account. An account only adds My Space, where your scans and plan are kept.',
  },
  {
    q: 'Is this what a real company ATS will see?',
    a: "Not exactly, and nobody outside a company can promise that. Employer systems differ. HireFlow checks the thing they all depend on: how clearly your resume shows what the job description asks for.",
  },
  {
    q: 'What happens to my resume?',
    a: 'With AI reading off, it is processed in your browser and goes nowhere. With AI reading on, your name, email, phone number and links are replaced with placeholders before the text is sent to Google Gemini to be read.',
  },
  {
    q: 'Does the AI write my resume for me?',
    a: 'No. The AI only reads. Every quote it returns is checked against your resume before it counts. Rewrites are built from your own lines, with brackets where only you know the answer.',
  },
  {
    q: 'Does a higher score mean I will get the interview?',
    a: 'No score can promise that. A higher score means your resume shows more of what this job asks for, with clearer proof. That is the part you control.',
  },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="border-t border-charcoal bg-[#070706] py-24 sm:py-32" aria-labelledby="lp-faq">
      <Wrap className="max-w-[860px]">
        <Reveal className="text-center">
          <Eyebrow>Straight answers</Eyebrow>
          <h2 id="lp-faq" className={`${H2} mt-3`}>
            Questions candidates ask.
          </h2>
        </Reveal>
        <div className="mt-12 space-y-3">
          {FAQ.map((f, i) => {
            const on = open === i;
            return (
              <Reveal key={f.q} delay={i * 0.05}>
                <div className={`rounded-2xl border transition-colors ${on ? 'border-volt/40 bg-near-black' : 'border-charcoal bg-near-black/60'}`}>
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setOpen(on ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <span className="text-[16.5px] font-semibold text-white">{f.q}</span>
                    <motion.span animate={{ rotate: on ? 45 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                      <Plus className={`h-5 w-5 ${on ? 'text-volt' : 'text-silver'}`} aria-hidden="true" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-6 text-[15px] leading-relaxed text-silver">{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </Wrap>
    </section>
  );
}

// ---- Final call ------------------------------------------------------------------------------

function FinalCta() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <section className="border-t border-charcoal py-24 sm:py-32">
      <Wrap>
        <Reveal>
          <div
            ref={ref}
            onMouseMove={(e) => {
              const r = ref.current?.getBoundingClientRect();
              if (!r) return;
              ref.current!.style.setProperty('--mx', `${e.clientX - r.left}px`);
              ref.current!.style.setProperty('--my', `${e.clientY - r.top}px`);
            }}
            className="relative overflow-hidden rounded-3xl border border-charcoal bg-near-black px-6 py-20 text-center sm:px-12"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(520px circle at var(--mx, 50%) var(--my, 30%), rgba(250,255,105,0.12), transparent 60%)' }}
            />
            <div className="relative">
              <h2 className="mx-auto max-w-[760px] text-[36px] font-black leading-[1.02] tracking-tight text-white sm:text-[60px]">
                Make your next application your <span className="text-volt">strongest</span> one.
              </h2>
              <p className="mx-auto mt-6 max-w-[560px] text-[17px] leading-relaxed text-silver">
                One resume, one job. In a few minutes you'll know what it shows, what it hides, and what to do next.
              </p>
              <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Magnetic>
                  <Link
                    to="/tools/resume-checker"
                    className="group inline-flex h-[54px] items-center justify-center gap-2 rounded-xl bg-volt px-8 text-[16px] font-bold !text-black active:scale-[0.98]"
                  >
                    Scan my resume
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                </Magnetic>
                <Link to="/demo" className="inline-flex h-[54px] items-center justify-center rounded-xl border border-charcoal px-7 text-[15px] font-semibold text-white hover:border-volt/50">
                  Explore TalentLens
                </Link>
              </div>
              <p className="mt-6 text-[13px] text-silver/60">Free · no sign-up to scan</p>
            </div>
          </div>
        </Reveal>
      </Wrap>
    </section>
  );
}

export function ClassicLanding() {
  return (
    <MotionConfig reducedMotion="user">
      <ScrollProgress />
      <Hero />
      <LogoMarquee />
      <HowItWorks />
      <ProofExplorer />
      <Promises />
      <Tools />
      <Audiences />
      <Faq />
      <FinalCta />
    </MotionConfig>
  );
}
