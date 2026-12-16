// The landing page's sections after the hero: employers band, the one-sentence problem, the tools
// rail, principles with questions, and the closing call to action with the footer.

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { PLATFORM_DATA_META, formatCount } from '@/data/meta';
import { PATHWAYS_MANIFEST } from '@/pathways/facts/manifest.generated';
import { LANDING_TOP_COMPANIES } from '@/data/landingCompanies';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { HireFlowLogo } from '@/components/brand/HireFlowLogo';
import { DataProvenanceModal } from '@/components/common/DataProvenanceModal';
import { CountTo, EASE_OUT, MagneticLink, MaskLines, Reveal, ScrollLitWords, TiltCard, VelocityMarquee } from './primitives';

const C = PLATFORM_DATA_META.companyCounts;
const K = PLATFORM_DATA_META.catalogCounts;
const PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;

/* ───────────────────────── Employers band ───────────────────────── */

export function EmployersBand() {
  const half = Math.ceil(LANDING_TOP_COMPANIES.length / 2);
  const rows = [LANDING_TOP_COMPANIES.slice(0, half), LANDING_TOP_COMPANIES.slice(half)];
  const stats = [
    { value: C.totalPlatformListings, label: 'employers, from Indian startups to global firms' },
    { value: C.totalRoles, label: 'entry-level roles you can score against' },
    { value: C.liveOpenings, label: 'live openings from official job boards' },
  ];
  return (
    <section aria-label="Employers on HireFlow" className="relative py-20 sm:py-28 border-y border-[var(--lp-line)]">
      <div className="space-y-3">
        {rows.map((row, ri) => (
          <VelocityMarquee key={ri} direction={ri === 0 ? 1 : -1} baseSpeed={ri === 0 ? 26 : 20}>
            {row.map((c) => (
              <Link
                key={c.id}
                to={`/demo/company/${c.id}`}
                className="shrink-0 inline-flex items-center gap-2.5 h-12 pl-2 pr-4 rounded-full border border-[var(--lp-line-strong)] bg-[var(--lp-surface)] text-[14px] font-medium text-[var(--lp-body)] hover:text-[var(--lp-ink)] hover:border-[var(--lp-sky)]/60 transition-colors"
              >
                <CompanyLogo company={c} size="xs" showBorder={false} interactive={false} />
                {c.name.replace(/ India$/, '')}
              </Link>
            ))}
          </VelocityMarquee>
        ))}
      </div>

      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 mt-16 sm:mt-20 grid grid-cols-1 sm:grid-cols-3 gap-y-10 sm:gap-x-10">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08}>
            <div className="lp-display lp-stat font-semibold tabular-nums">
              <CountTo value={s.value} />
            </div>
            <p className="mt-3 text-[15px] leading-snug text-[var(--lp-body)] max-w-[26ch]">{s.label}</p>
          </Reveal>
        ))}
      </div>
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-[var(--lp-muted)]">
        <span>
          {C.fullProfiles} detailed company profiles and {C.basicListings} directory listings, compiled from public sources.
        </span>
        <DataProvenanceModal
          triggerButtonText="Where the data comes from"
          triggerButtonClassName="text-[var(--lp-sky)] hover:text-[var(--lp-ink)] font-medium cursor-pointer"
        />
      </div>
    </section>
  );
}

/* ───────────────────────── The problem, in one sentence ───────────────────────── */

export function Manifesto() {
  return (
    <section aria-label="Why resumes get rejected" className="max-w-[1240px] mx-auto px-5 sm:px-8 py-28 sm:py-40">
      <ScrollLitWords
        className="lp-display lp-h-manifesto font-semibold max-w-[17ch] sm:max-w-[19ch]"
        text="Most resumes don't fail on skill. They fail on proof: the work is there, but not in the words the job uses."
      />
      <Reveal className="mt-10 grid sm:grid-cols-2 gap-6 max-w-[880px]" delay={0.1}>
        <p className="text-[16.5px] leading-relaxed text-[var(--lp-body)]">
          A skills line says you know SQL. A bullet that says you queried 42,000 orders to find why returns spiked proves it. Screeners look for the second kind.
        </p>
        <p className="text-[16.5px] leading-relaxed text-[var(--lp-body)]">
          HireFlow shows you which kind each of your lines is, for the exact job you want, and which line to change first.
        </p>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── Tools rail ───────────────────────── */

const TOOLS = [
  { name: 'ATS Roaster', to: '/tools/resume-checker', figure: K.skillsRecognised, unit: 'skills it recognises', body: 'Fit score and grade for any job post, with the line that proves each requirement and rewrites built from your own facts.', tone: 'volt' },
  { name: 'TalentLens', to: '/demo', figure: C.totalRoles, unit: `roles at ${C.totalPlatformListings} employers`, body: 'Score your resume against real roles at the companies you want, requirement by requirement.', tone: 'sky' },
  { name: 'Pathways', to: '/tools/pathways', figure: PROGRAMS, unit: 'campus hiring programs', body: 'Eligibility, rounds and dates for the campus programs freshers apply to, each linked to its official page.', tone: 'lilac' },
  { name: 'Build Briefs', to: '/tools/build-briefs', figure: K.buildBriefs, unit: 'project briefs', body: 'Portfolio projects with scope, milestones and the skills they prove, matched to the gaps in your resume.', tone: 'volt' },
  { name: 'Opportunities', to: '/tools/credential-engine', figure: K.opportunities, unit: 'courses and programs', body: 'Certifications, hackathons and fellowships with fees in INR and links to the official source.', tone: 'sky' },
  { name: 'Career Path', to: '/tools/career-path', figure: 4, unit: 'views of where a role leads', body: 'Levels, ladders, switches and a year-by-year roadmap from campus to the role you want.', tone: 'ember' },
] as const;

const TONE: Record<string, string> = { volt: 'var(--lp-volt)', sky: 'var(--lp-sky)', lilac: 'var(--lp-lilac)', ember: 'var(--lp-ember)' };

/** A small looping picture for each tool card: bars that settle, in the tool's colour. */
function ToolMotif({ tone, seed }: { tone: string; seed: number }) {
  const bars = [0.85, 0.55, 0.7, 0.35, 0.95, 0.5].map((h, i) => ((h + seed * 0.13 * (i + 1)) % 1) * 0.75 + 0.25);
  return (
    <div aria-hidden="true" className="flex items-end gap-1.5 h-16">
      {bars.map((h, i) => (
        <motion.span
          key={i}
          className="w-3 rounded-full"
          style={{ background: TONE[tone], opacity: 0.25 + h * 0.6 }}
          initial={{ height: '20%' }}
          whileInView={{ height: `${h * 100}%` }}
          viewport={{ once: false, amount: 0.6 }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.05 }}
        />
      ))}
    </div>
  );
}

function ToolCard({ t, i }: { t: (typeof TOOLS)[number]; i: number }) {
  return (
    <TiltCard className="h-full rounded-[28px]">
      <Link
        to={t.to}
        className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-[var(--lp-line-strong)] bg-[var(--lp-surface)] p-7 sm:p-8 transition-colors hover:border-[color-mix(in_srgb,var(--lp-volt)_45%,transparent)]"
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <h3 className="lp-display lp-h-card font-semibold">{t.name}</h3>
            <ToolMotif tone={t.tone} seed={i} />
          </div>
          <p className="mt-5 text-[15.5px] leading-relaxed text-[var(--lp-body)]">{t.body}</p>
        </div>
        <div className="mt-10 flex items-end justify-between gap-4">
          <div>
            <div className="lp-display lp-figure font-semibold tabular-nums" style={{ color: TONE[t.tone] }}>
              {formatCount(t.figure)}
            </div>
            <div className="mt-1.5 text-[13.5px] text-[var(--lp-muted)]">{t.unit}</div>
          </div>
          <span className="text-[14px] font-semibold text-[var(--lp-ink)] group-hover:translate-x-1 transition-transform">Open</span>
        </div>
      </Link>
    </TiltCard>
  );
}

export function ToolsRail() {
  const section = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);

  useLayoutEffect(() => {
    const measure = () => {
      if (!track.current) return;
      setDistance(Math.max(0, track.current.scrollWidth - window.innerWidth + 64));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const heading = (
    <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
      <MaskLines as="h2" lines={['Every tool you need', 'to get hired, in one place.']} className="lp-display lp-h-section font-semibold" />
      <p className="mt-5 lp-lead text-[var(--lp-body)] max-w-[52ch]">
        Each one hands its results to the next, so a gap found by the Roaster becomes a project, a course and a role to aim for.
      </p>
    </div>
  );

  return (
    <section aria-label="HireFlow tools" className="relative">
      {/* Large screens: the cards slide sideways while the page scrolls down. */}
      <div ref={section} className="relative hidden lg:block" style={{ height: reduce ? 'auto' : `calc(100vh + ${distance}px)` }}>
        <div className={`${reduce ? 'py-24' : 'sticky top-0 h-screen'} flex flex-col justify-center gap-12 overflow-hidden`}>
          {heading}
          <motion.div ref={track} style={reduce ? undefined : { x }} className={`flex gap-5 pl-8 pr-8 xl:pl-[max(2rem,calc((100vw-1240px)/2+2rem))] w-max ${reduce ? 'flex-wrap w-auto' : ''}`}>
            {TOOLS.map((t, i) => (
              <div key={t.name} className="w-[400px] h-[420px] shrink-0">
                <ToolCard t={t} i={i} />
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Phones and tablets: a swipeable row. */}
      <div className="lg:hidden py-24">
        {heading}
        <div className="mt-10 flex gap-4 overflow-x-auto snap-x snap-mandatory px-5 sm:px-8 pb-4 lp-hide-scrollbar">
          {TOOLS.map((t, i) => (
            <div key={t.name} className="snap-start shrink-0 w-[84vw] max-w-[380px] h-[400px]">
              <ToolCard t={t} i={i} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Principles and questions ───────────────────────── */

const PRINCIPLES = [
  { title: 'No score without proof.', body: 'Every requirement is matched to a line from your resume, quoted back to you, or marked missing.' },
  { title: 'AI can read. It cannot invent.', body: 'AI reading is optional. A quote it returns counts only if it is on your resume word for word and the engine finds the skill in it.' },
  { title: 'Honest labels.', body: 'The score model is marked provisional until it is checked against real screeners. Company data that is not yet audited says so.' },
];

const FAQ = [
  {
    q: 'Is HireFlow really free?',
    a: 'Yes. Browsing needs no account; sign in with Google to check your resume, use AI reading and keep everything in My Space.',
  },
  {
    q: 'Is this what a real company ATS will see?',
    a: 'Not exactly, and nobody outside a company can promise that. Employer systems differ. HireFlow checks what they all depend on: how clearly your resume shows what the job asks for.',
  },
  {
    q: 'What happens to my resume?',
    a: 'It is read and scored in your browser. With AI reading on, your name, email, phone number and links are removed before the rest is sent to a free AI service to be read; the service used is named on your result.',
  },
  {
    q: 'Does the AI write my resume for me?',
    a: 'No. The AI only reads. Rewrites are built from your own lines, with brackets where only you know the number.',
  },
  {
    q: 'Does a higher score mean I will get the interview?',
    a: 'No score can promise that. A higher score means your resume shows more of what this job asks for, with clearer proof. That part is in your hands.',
  },
];

export function Principles() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section aria-label="What HireFlow promises" className="max-w-[1240px] mx-auto px-5 sm:px-8 py-28 sm:py-40">
      <ul className="border-t border-[var(--lp-line-strong)]">
        {PRINCIPLES.map((p, i) => (
          <li key={p.title} className="border-b border-[var(--lp-line-strong)]">
            <Reveal className="grid lg:grid-cols-[1.2fr_1fr] gap-4 lg:gap-16 py-10 sm:py-12" delay={i * 0.05}>
              <h3 className="lp-display lp-h-principle font-semibold">{p.title}</h3>
              <p className="text-[16.5px] leading-relaxed text-[var(--lp-body)] lg:pt-3 max-w-[48ch]">{p.body}</p>
            </Reveal>
          </li>
        ))}
      </ul>

      <div className="mt-28 grid lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-16">
        <MaskLines as="h2" lines={['Questions,', 'answered.']} className="lp-display lp-h-section font-semibold" />
        <ul className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-6 py-6 text-left cursor-pointer group"
                >
                  <span className="lp-faq-q font-semibold group-hover:text-[var(--lp-volt)] transition-colors">{f.q}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: 0.35, ease: EASE_OUT }}
                    className="relative h-5 w-5 shrink-0"
                  >
                    <span className="absolute left-0 top-1/2 h-[2px] w-5 -translate-y-1/2 rounded bg-current" />
                    <span className="absolute left-1/2 top-0 h-5 w-[2px] -translate-x-1/2 rounded bg-current" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <p className="lp-lead pb-6 pr-10 text-[var(--lp-body)] max-w-[60ch]">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Closing call to action and footer ───────────────────────── */

export function FinalCta() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const wordY = useTransform(scrollYProgress, [0, 1], ['40%', '0%']);
  const glow = useTransform(scrollYProgress, [0, 1], [0.2, 1]);

  return (
    <footer ref={ref} className="relative overflow-hidden border-t border-[var(--lp-line)] pb-24 md:pb-0">
      <motion.div
        aria-hidden="true"
        style={{ opacity: reduce ? 1 : glow }}
        className="pointer-events-none absolute left-1/2 top-[38%] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(250,255,105,0.18),rgba(124,200,255,0.08),transparent)] blur-2xl"
      />
      <div className="relative max-w-[1240px] mx-auto px-5 sm:px-8 pt-32 sm:pt-44 text-center">
        <MaskLines
          as="h2"
          lines={['Know what your resume', 'proves. Before they do.']}
          className="lp-display lp-h-cta font-semibold"
        />
        <Reveal className="mt-8" delay={0.15}>
          <p className="text-[17px] text-[var(--lp-body)]">Free for students. One Google sign-in. Takes about a minute.</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <MagneticLink
              to="/tools/resume-checker"
              className="inline-flex items-center h-14 px-8 rounded-full bg-[var(--lp-volt)] text-[#060606] text-[16px] font-bold shadow-[0_20px_60px_-15px_rgba(250,255,105,0.55)] hover:shadow-[0_24px_70px_-12px_rgba(250,255,105,0.7)] transition-shadow"
            >
              Check my resume
            </MagneticLink>
            <MagneticLink
              to="/demo"
              className="inline-flex items-center h-14 px-7 rounded-full border border-[var(--lp-line-strong)] text-[16px] font-semibold text-[var(--lp-ink)] hover:border-[var(--lp-sky)] transition-colors"
            >
              Explore companies
            </MagneticLink>
          </div>
        </Reveal>
      </div>

      <nav aria-label="Footer" className="relative max-w-[1240px] mx-auto px-5 sm:px-8 mt-28 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-[14px]">
        <HireFlowLogo size={26} />
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-[var(--lp-muted)]">
          <Link to="/tools" className="hover:text-[var(--lp-ink)] transition-colors">All tools</Link>
          <Link to="/methodology" className="hover:text-[var(--lp-ink)] transition-colors">How scoring works</Link>
          <Link to="/data" className="hover:text-[var(--lp-ink)] transition-colors">Your data</Link>
          <Link to="/privacy" className="hover:text-[var(--lp-ink)] transition-colors">Privacy</Link>
          <Link to="/terms" className="hover:text-[var(--lp-ink)] transition-colors">Terms</Link>
          <a href="https://github.com/Mohit-Rocky-25/HireFlow" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--lp-ink)] transition-colors">GitHub</a>
        </div>
      </nav>
      <p className="relative max-w-[1240px] mx-auto px-5 sm:px-8 mt-6 text-[13px] text-[var(--lp-muted)]">© 2026 HireFlow. Free career tools for candidates.</p>

      <motion.div
        aria-hidden="true"
        style={{ y: reduce ? 0 : wordY }}
        className="lp-display relative mt-10 select-none text-center font-bold leading-[0.78] tracking-[-0.06em] text-[22.5vw] text-transparent bg-clip-text bg-[linear-gradient(180deg,rgba(244,244,236,0.14),rgba(244,244,236,0.02))]"
      >
        HireFlow
      </motion.div>
    </footer>
  );
}
