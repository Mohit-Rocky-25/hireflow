// ============================================================
// HireFlow — landing page story (everything below the employer strip).
// One set of words for both designs, so Classic and Spruce never say different things.
// Rules for this copy: every number comes from the data (src/data/meta.ts, checked by
// tests/unit/catalogCounts.test.ts), every claim describes something the product actually does
// today, and limits are stated plainly. The sample report is a fictional candidate scored by the
// real engine (eval pair 07).
// ============================================================

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CountUp, CursorGlow, EASE, Magnetic, MaskLines, Reveal, Stagger, StaggerItem, trackCursor, useSectionProgress } from './landingMotion';
import { useRef } from 'react';
import { useTransform } from 'motion/react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Minus, Quote, X } from 'lucide-react';
import { PLATFORM_DATA_META, formatCount } from '@/data/meta';
import { PATHWAYS_MANIFEST } from '@/pathways/facts/manifest.generated';

type Variant = 'classic' | 'spruce';

const C = PLATFORM_DATA_META.companyCounts;
const K = PLATFORM_DATA_META.catalogCounts;
const EMPLOYERS = C.totalPlatformListings;
const ROLES = formatCount(C.totalRoles);
const PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;

// ---- Style map: one structure, two skins -----------------------------------------------------
const STYLE = {
  classic: {
    section: 'bg-black border-t border-charcoal',
    sectionAlt: 'bg-[#070707] border-t border-charcoal',
    eyebrow: 'text-[13px] font-semibold text-sky',
    h2: 'lp-h2 text-[34px] font-semibold text-white leading-[1.08]',
    h3: 'text-[20px] font-semibold text-white',
    lead: 'text-[17px] sm:text-[18px] text-silver leading-relaxed',
    body: 'text-[14.5px] text-silver leading-relaxed',
    muted: 'text-[13px] text-silver/70',
    card: 'rounded-2xl bg-near-black border border-charcoal',
    cardHover: 'hover:border-sky/50 hover:-translate-y-1 transition-all duration-300',
    accent: 'lp-gradient-text',
    accentBg: 'bg-volt text-black',
    soft: 'bg-black border border-charcoal',
    rule: 'border-charcoal',
    btnPrimary:
      'inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-volt !text-black font-semibold text-[15px] border border-volt hover:bg-[var(--color-volt-hover)] transition-colors shadow-[0_18px_50px_-18px_var(--color-volt)]',
    btnGhost:
      'inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl border border-charcoal text-white font-semibold text-[15px] hover:border-sky/60 hover:text-sky transition-colors',
    num: 'font-mono text-sky',
    paper: 'rounded-2xl bg-[#0d0d0b] border border-charcoal',
    paperInk: 'text-white',
    paperBody: 'text-silver',
    paperRule: 'border-charcoal',
    paperAccent: 'text-[var(--color-volt)]',
    paperGood: 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30',
    paperMid: 'bg-sky/10 text-sky border border-sky/30',
    paperBad: 'bg-[#ff8a70]/10 text-[#ff8a70] border border-[#ff8a70]/30',
  },
  spruce: {
    section: 'bg-sp-canvas border-t border-sp-hairline',
    sectionAlt: 'bg-sp-canvas-soft border-t border-sp-hairline',
    eyebrow: 'sp-eyebrow text-sp-primary-text',
    h2: 'sp-h1 text-sp-ink',
    h3: 'sp-h3 text-sp-ink',
    lead: 'sp-body text-sp-body text-[17px] leading-relaxed',
    body: 'sp-body-sm text-sp-body leading-relaxed',
    muted: 'sp-caption text-sp-muted',
    card: 'rounded-sp-lg bg-sp-surface border border-sp-hairline',
    cardHover: 'hover:border-sp-primary-text hover:-translate-y-1 transition-all duration-300',
    accent: 'text-sp-primary-text',
    accentBg: 'bg-sp-primary text-sp-on-primary',
    soft: 'bg-sp-canvas-soft border border-sp-hairline',
    rule: 'border-sp-hairline',
    btnPrimary:
      'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-sp-pill bg-sp-primary text-sp-on-primary font-semibold text-[14px] hover:bg-sp-primary-hover transition-colors',
    btnGhost:
      'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-sp-pill border border-sp-hairline-strong text-sp-ink font-semibold text-[14px] hover:border-sp-primary-text transition-colors',
    num: 'font-mono text-sp-primary-text',
    // An intentional "paper" preview of a report (CLAUDE.md: bg-white + neutral ink, never sp-* ink).
    paper: 'rounded-sp-lg bg-white border border-neutral-200 shadow-sp-4',
    paperInk: 'text-neutral-900',
    paperBody: 'text-neutral-600',
    paperRule: 'border-neutral-200',
    // Fixed light colours: the paper stays white in Spruce Dark too.
    paperAccent: 'text-emerald-700',
    paperGood: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    paperMid: 'bg-amber-50 text-amber-800 border border-amber-200',
    paperBad: 'bg-rose-50 text-rose-700 border border-rose-200',
  },
} as const;

const GLOW = { classic: 'rgba(169,155,255,0.12)', spruce: 'rgba(16,185,129,0.10)' } as const;

function Wrap({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

function Heading({ v, eyebrow, title, lead, center = false }: { v: Variant; eyebrow: string; title: React.ReactNode; lead?: React.ReactNode; center?: boolean }) {
  const s = STYLE[v];
  return (
    <div className={`max-w-[760px] ${center ? 'mx-auto text-center' : ''}`}>
      <Reveal y={14}>
        <p className={s.eyebrow}>{eyebrow}</p>
      </Reveal>
      <h2 className={`${s.h2} mt-3`}>
        <MaskLines lines={[title]} delay={0.05} />
      </h2>
      {lead && (
        <Reveal y={18} delay={0.15}>
          <p className={`${s.lead} mt-4`}>{lead}</p>
        </Reveal>
      )}
    </div>
  );
}

// ---- Content ---------------------------------------------------------------------------------
const PROBLEMS = [
  {
    title: 'Your skills are in a list, not in your work.',
    body: 'A skills line says you know SQL. A bullet that says you queried 42,000 orders to find why returns spiked proves it. Screeners look for the second kind.',
  },
  {
    title: 'Your bullets hide what you did.',
    body: '"Worked on", "helped with" and "responsible for" tell a reader nothing about your part or the result. The work is there; the wording buries it.',
  },
  {
    title: 'You can\'t see what the job actually asks for.',
    body: 'Every posting mixes must-haves, nice-to-haves and filler. Without pulling them apart, you tune your resume to the wrong things.',
  },
];

const STEPS = [
  {
    tool: 'ATS Roaster',
    to: '/tools/resume-checker',
    title: 'Scan your resume against a real job',
    body: `Paste any job description. HireFlow pulls out each requirement, checks it against ${K.skillsRecognised} skills it can recognise, and shows the line from your resume that proves it, or says plainly that nothing does.`,
    proof: 'Fit score out of 100 with an A–D grade, Required items shown, and your own lines as evidence',
  },
  {
    tool: 'Rewrites and gaps',
    to: '/tools/resume-checker',
    title: 'See exactly what to fix, in order',
    body: 'Weak bullets come back restructured as action, method and result, using only your facts. Where only you know the number, you get a [bracket] to fill in, never an invented figure.',
    proof: 'Prioritised fixes and line-by-line rewrites',
  },
  {
    tool: 'Build Briefs · Opportunities',
    to: '/tools/build-briefs',
    title: 'Close the gaps with real proof',
    body: `For each missing skill, pick one of ${K.buildBriefs} project briefs that makes you build it, or one of ${K.opportunities} courses, certifications and programs that teaches it. Each skill gets its own learning plan.`,
    proof: 'A project or course for every gap',
  },
  {
    tool: 'My Space',
    to: '/my-space',
    title: 'Re-scan and watch it move',
    body: 'Every scan, saved job description, resume version and plan item stays in one place. Re-scan after each change and see the score move in points, against the same job.',
    proof: 'Your history, your plan, your progress',
  },
];

const PROMISES = [
  {
    title: 'Every verdict shows its proof',
    body: 'Each "shown in your work" quotes the exact line from your resume. Each "not found" means HireFlow could not find it in your resume; skills it does not know are listed separately.',
  },
  {
    title: 'Nothing is made up',
    body: 'Rewrites use your own facts. If a number or tool is not on your resume, HireFlow leaves a [bracket] for you to fill in, or to delete.',
  },
  {
    title: 'AI that has to show its work',
    body: 'For signed-in users, AI reads your whole resume against every line of the job. It can only point at lines: the rule engine checks every quote word for word, and a line counts for a skill only when it names that skill. You can turn it off.',
  },
  {
    title: 'Your resume stays yours',
    body: 'Sign in with Google to scan; parsing and scoring run in your browser. AI reading is for signed-in users: your name, email, phone and links are removed before anything is sent, and you can turn it off.',
  },
  {
    title: 'Built for Indian early careers',
    body: `${EMPLOYERS} employers from Indian startups to global firms, ${C.liveOpenings} live openings from official job boards, ${PROGRAMS} campus hiring programs, and pay estimates in INR labelled by how well each is sourced.`,
  },
  {
    title: 'Honest about its limits',
    body: 'Real employer ATS systems differ, and no score guarantees an interview. HireFlow measures how clearly your resume shows what a job asks for, and tells you how sure it is.',
  },
];

const TOOLKIT = [
  { name: 'ATS Roaster', to: '/tools/resume-checker', figure: `${K.skillsRecognised}`, unit: 'skills it can recognise', body: 'Fit score and grade, requirement-by-requirement proof, rewrites and a fix order for any job description.' },
  { name: 'TalentLens', to: '/demo', figure: ROLES, unit: `roles across ${EMPLOYERS} employers`, body: 'See how your resume lines up with real roles at the companies you want, and what each one expects.' },
  { name: 'Build Briefs', to: '/tools/build-briefs', figure: `${K.buildBriefs}`, unit: 'project briefs', body: 'Portfolio projects with scope, milestones and the skills they prove. Built to close a specific gap.' },
  { name: 'Opportunities', to: '/tools/credential-engine', figure: `${K.opportunities}`, unit: 'courses, certifications and programs', body: 'Filter by skill and cost in INR. Each listing links to its official source.' },
  { name: 'Pathways', to: '/tools/pathways', figure: `${PROGRAMS}`, unit: 'campus hiring programs', body: 'Eligibility, rounds and dates for the campus programs freshers apply to, each linked to its official page.' },
  { name: 'Career Path', to: '/tools/career-path', figure: '4', unit: 'views: levels, ladders, switches, roadmap', body: 'Levels, ladders and a year-by-year roadmap from campus to the role you want.' },
  { name: 'My Space', to: '/my-space', figure: '5', unit: 'views: home, scans, library, plan, account', body: 'Every scan, saved job description, resume version and plan item, linked back to the tool that made it.' },
];

const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** Counted from the toolkit list so the heading cannot drift from the cards. */
const TOOL_COUNT_WORD = NUMBER_WORDS[TOOLKIT.filter((t) => t.name !== 'My Space').length] ?? String(TOOLKIT.length - 1);

const AUDIENCES = [
  {
    who: 'Students and freshers',
    lines: ['Turn projects and internships into bullets that read as real work', 'Find out which skills a fresher role actually requires', 'Pick projects that prove what you are missing'],
  },
  {
    who: 'Switching roles',
    lines: ['See which of your existing experience already counts for the new role', 'Find the 2 or 3 gaps that matter most', 'Learn them with a plan, not a playlist'],
  },
  {
    who: 'Working professionals',
    lines: ['Tailor one resume to each job without rewriting it from scratch', 'Benchmark yourself against roles at specific companies', 'Track every application-ready version'],
  },
];

const FAQ = [
  {
    q: 'Is HireFlow really free?',
    a: 'Yes. Every tool on this page is free. Browsing needs no account; sign in with Google to scan your resume, use AI reading and keep everything in My Space, where your scans and plan are kept.',
  },
  {
    q: 'Is this what a real company ATS will see?',
    a: 'Not exactly, and nobody outside a company can promise that. Employer systems differ in how they parse and rank. HireFlow checks the thing they all depend on: how clearly your resume shows what the job description asks for.',
  },
  {
    q: 'What happens to my resume?',
    a: 'With AI reading off, it is processed in your browser and goes nowhere. With AI reading on, your name, email, phone number and links are replaced with placeholders before the text is sent to a free AI service (Google Gemini by default; Groq, Cerebras, Mistral or OpenRouter when Gemini is busy) to be read.',
  },
  {
    q: 'Does the AI write my resume for me?',
    a: 'No. The AI only reads. It finds where your resume shows each requirement, and every quote it returns is checked against your resume before it counts. Rewrites are built from your own lines, with brackets where only you know the answer.',
  },
  {
    q: 'Does a higher score mean I will get the interview?',
    a: 'No score can promise that. A higher score means your resume shows more of what this job asks for, with clearer proof. That is the part of the process you control.',
  },
];

// ---- Sections ---------------------------------------------------------------------------------
function Problem({ v }: { v: Variant }) {
  const s = STYLE[v];
  return (
    <section className={`${s.section} py-20 sm:py-28`} aria-labelledby="lp-problem">
      <Wrap>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <p className={s.eyebrow}>Why you are not hearing back</p>
            <h2 id="lp-problem" className={`${s.h2} mt-3`}>
              <MaskLines lines={[<>Most resumes don&apos;t fail on skill.</>, <>They fail on <span className={s.accent}>proof</span>.</>]} />
            </h2>
            <p className={`${s.lead} mt-5`}>
              You have done the work. The question a screener asks in a few seconds is whether your resume shows it, in the words this job uses.
            </p>
          </Reveal>
          <Stagger as="ol" className="lg:col-span-7 space-y-4" gap={0.12}>
            {PROBLEMS.map((p, i) => (
              <StaggerItem as="li" key={p.title} tilt={3} onMouseMove={trackCursor} className={`${s.card} ${s.cardHover} group relative overflow-hidden p-6 sm:p-7 flex gap-5`}>
                <CursorGlow color={GLOW[v]} />
                <span className={`${s.num} relative text-[13px] pt-1 shrink-0`}>0{i + 1}</span>
                <div className="relative">
                  <h3 className={s.h3}>{p.title}</h3>
                  <p className={`${s.body} mt-2`}>{p.body}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </Wrap>
    </section>
  );
}

function HowItWorks({ v }: { v: Variant }) {
  const s = STYLE[v];
  const stepsRef = useRef<HTMLDivElement>(null);
  const progress = useSectionProgress(stepsRef);
  const lineScale = useTransform(progress, [0, 1], [0, 1]);
  return (
    <section id="features" className={`${s.sectionAlt} py-20 sm:py-28`} aria-labelledby="lp-how">
      <Wrap>
        <Heading
          v={v}
          eyebrow="How HireFlow works"
          title={<span id="lp-how">From &ldquo;no reply&rdquo; to ready, in four steps.</span>}
          lead="Each step is a tool, and each tool hands its results to the next. You never start over."
        />
        <div ref={stepsRef} className="relative mt-14">
        {/* A line that fills from step 1 to step 4 as you scroll through them. */}
        <div aria-hidden="true" className="hidden xl:block absolute left-[12.5%] right-[12.5%] -top-6 h-[2px] rounded-full bg-[var(--color-charcoal,#24241c)] overflow-hidden">
          <motion.div className="h-full origin-left bg-[linear-gradient(90deg,var(--color-sky),var(--color-volt))]" style={{ scaleX: lineScale }} />
        </div>
        <Stagger as="ol" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5" gap={0.12}>
          {STEPS.map((st, i) => (
            <StaggerItem as="li" key={st.title} tilt={5} onMouseMove={trackCursor} className={`${s.card} ${s.cardHover} group relative overflow-hidden p-6 flex flex-col`}>
              <CursorGlow color={GLOW[v]} />
              <div className="relative flex items-center justify-between">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-[14px] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${s.accentBg}`}>{i + 1}</span>
                <span className={s.muted}>{st.tool}</span>
              </div>
              <h3 className={`${s.h3} relative mt-6`}>{st.title}</h3>
              <p className={`${s.body} relative mt-3 flex-1`}>{st.body}</p>
              <div className={`relative mt-6 pt-4 border-t ${s.rule} flex items-center justify-between gap-3`}>
                <span className={`${s.muted}`}>{st.proof}</span>
                <Link to={st.to} aria-label={`Open ${st.tool}`} className={`${s.accent} shrink-0`}>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
        </div>
      </Wrap>
    </section>
  );
}

function SampleReport({ v }: { v: Variant }) {
  const s = STYLE[v];
  const rows: Array<{ skill: string; status: 'good' | 'mid' | 'bad'; label: string; quote?: string; next?: { text: string; to: string } }> = [
    { skill: 'Python · Required', status: 'good', label: 'Used at work', quote: 'Built a model in Python that flagged customers likely to stop ordering' },
    { skill: 'Tableau or Power BI · Required', status: 'mid', label: 'Only listed', next: { text: 'Add one bullet that uses it', to: '/tools/build-briefs?q=Tableau' } },
    { skill: 'A/B testing · Required', status: 'bad', label: 'Missing', next: { text: 'Prove it with a project', to: '/tools/build-briefs?q=A%2FB%20testing' } },
  ];
  const chip = (st: 'good' | 'mid' | 'bad') => (st === 'good' ? s.paperGood : st === 'mid' ? s.paperMid : s.paperBad);
  return (
    <section className={`${s.section} py-20 sm:py-28`} aria-labelledby="lp-sample">
      <Wrap>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <Reveal className="lg:col-span-5">
            <p className={s.eyebrow}>What you actually get</p>
            <h2 id="lp-sample" className={`${s.h2} mt-3`}>
              <MaskLines lines={['A report that points', 'at your own lines.']} />
            </h2>
            <p className={`${s.lead} mt-5`}>
              Not a vague score and a list of buzzwords. For every requirement you see the exact proof, or the gap, and the next step to close it.
            </p>
            <Stagger as="ul" className="mt-8 space-y-3.5" gap={0.1}>
              {[
                'Every skill the job asks for, sorted into must-have and nice-to-have',
                'The line from your resume that proves each one',
                'Bullets rewritten with your own facts, in order of impact',
                'A project or course for each gap, one click away',
              ].map((t) => (
                <StaggerItem as="li" key={t} className="flex items-start gap-3">
                  <Check className={`w-4 h-4 mt-1 shrink-0 ${s.accent}`} aria-hidden="true" />
                  <span className={s.body}>{t}</span>
                </StaggerItem>
              ))}
            </Stagger>
          </Reveal>

          <motion.figure
            className="lg:col-span-7"
            initial={{ opacity: 0, y: 40, rotateX: 8 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.9, ease: EASE }}
            style={{ transformPerspective: 1200 }}
          >
            <div className={`${s.paper} overflow-hidden`}>
              <div className={`px-6 sm:px-7 py-5 border-b ${s.paperRule} flex items-start justify-between gap-4`}>
                <div>
                  <div className={`text-[11px] font-semibold uppercase tracking-[1.4px] ${s.paperBody}`}>ATS resume report</div>
                  <div className={`mt-1 text-[17px] font-bold ${s.paperInk}`}>Associate Data Analyst, Retail Analytics</div>
                  <div className={`mt-0.5 text-[12.5px] ${s.paperBody}`}>Kavya M. · fresher · B.Tech CSE</div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-[40px] leading-none font-bold tabular-nums ${s.paperInk}`}><CountUp value={41} from={0} duration={1.8} /></div>
                  <div className={`text-[11.5px] ${s.paperBody}`}>Fit score of 100 · Grade C</div>
                </div>
              </div>
              <Stagger as="ul" className={`divide-y ${v === 'spruce' ? 'divide-neutral-200' : 'divide-charcoal'}`} gap={0.18}>
                {rows.map((r) => (
                  <StaggerItem as="li" key={r.skill} className="px-6 sm:px-7 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[14.5px] font-semibold ${s.paperInk}`}>{r.skill}</span>
                      <span className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full ${chip(r.status)}`}>{r.label}</span>
                    </div>
                    {r.quote && (
                      <p className={`mt-2 text-[13px] leading-relaxed flex gap-2 ${s.paperBody}`}>
                        <Quote className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-60" aria-hidden="true" />
                        <span className="italic">{r.quote}</span>
                      </p>
                    )}
                    {r.next && (
                      <Link to={r.next.to} className={`mt-2 inline-flex items-center gap-1 text-[13px] font-semibold ${s.paperAccent}`}>
                        {r.next.text} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </StaggerItem>
                ))}
                <StaggerItem as="li" className="px-6 sm:px-7 py-5">
                  <div className={`text-[11px] font-semibold uppercase tracking-[1.4px] ${s.paperBody}`}>Rewrite</div>
                  <p className={`mt-2 text-[13px] ${s.paperBody}`}>
                    Before: Made a live dashboard of ticket sales by day and channel for the fest committee of 40 volunteers.
                  </p>
                  <p className={`mt-1.5 text-[13.5px] font-medium ${s.paperInk}`}>
                    After: Made a live dashboard of ticket sales by day and channel for the fest committee of 40 volunteers{' '}
                    <span className={s.paperAccent}>[using which tool?]</span>, <span className={s.paperAccent}>[result: e.g. cut manual effort by [X%], only if measured]</span>
                  </p>
                  <p className={`mt-1.5 text-[12px] ${s.paperBody}`}>The brackets are yours to fill in truthfully, or delete.</p>
                </StaggerItem>
              </Stagger>
            </div>
            <figcaption className={`${s.muted} mt-3`}>
              Fictional candidate, real HireFlow output (rules only, provisional V6 Fit score): shows 4 of 6 Required items. Shortened for this page.
            </figcaption>
          </motion.figure>
        </div>
      </Wrap>
    </section>
  );
}

function Promises({ v }: { v: Variant }) {
  const s = STYLE[v];
  return (
    <section className={`${s.sectionAlt} py-20 sm:py-28`} aria-labelledby="lp-promises">
      <Wrap>
        <Heading
          v={v}
          eyebrow="What we promise"
          title={<span id="lp-promises">Built on six promises, not on hype.</span>}
          lead="A career tool only helps if you can trust what it tells you. These are the rules HireFlow is built and tested against."
        />
        <Stagger className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px rounded-2xl overflow-hidden border border-transparent" gap={0.08}>
          {PROMISES.map((p, i) => (
            <StaggerItem key={p.title} onMouseMove={trackCursor} className={`${s.card} group relative overflow-hidden p-7 rounded-none sm:rounded-none`}>
              <CursorGlow color={GLOW[v]} />
              <span className={`${s.num} relative text-[12px]`}>{String(i + 1).padStart(2, '0')}</span>
              <h3 className={`${s.h3} relative mt-3`}>{p.title}</h3>
              <p className={`${s.body} relative mt-2.5`}>{p.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </Wrap>
    </section>
  );
}

function Toolkit({ v }: { v: Variant }) {
  const s = STYLE[v];
  return (
    <section className={`${s.section} py-20 sm:py-28`} aria-labelledby="lp-tools">
      <Wrap>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Heading
            v={v}
            eyebrow="Everything in one place"
            title={<span id="lp-tools">{TOOL_COUNT_WORD} tools and My Space, all linked.</span>}
            lead="Free, linked, and built around the same resume. A gap found in one tool opens the fix in the next."
          />
          <Link to="/tools" className={`${s.btnGhost} shrink-0`}>
            All tools <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <Stagger className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" gap={0.08}>
          {TOOLKIT.map((t) => (
            <StaggerItem key={t.name} tilt={5} className="h-full">
              <Link to={t.to} onMouseMove={trackCursor} className={`${s.card} ${s.cardHover} relative overflow-hidden h-full p-7 flex flex-col group`}>
                <CursorGlow color={GLOW[v]} />
                <div className="relative flex items-center justify-between">
                  <span className={`${s.h3}`}>{t.name}</span>
                  <ArrowUpRight className={`w-4 h-4 ${s.accent} opacity-60 transition-all duration-300 group-hover:opacity-100 group-hover:-translate-y-0.5 group-hover:translate-x-0.5`} aria-hidden="true" />
                </div>
                <div className="relative mt-6 flex items-baseline gap-2">
                  <span className={`text-[34px] font-bold leading-none tabular-nums ${v === 'spruce' ? 'text-sp-ink' : 'text-white'}`}><CountUp value={t.figure} /></span>
                  <span className={s.muted}>{t.unit}</span>
                </div>
                <p className={`${s.body} relative mt-4`}>{t.body}</p>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </Wrap>
    </section>
  );
}

function Audiences({ v }: { v: Variant }) {
  const s = STYLE[v];
  return (
    <section className={`${s.sectionAlt} py-20 sm:py-28`} aria-labelledby="lp-who">
      <Wrap>
        <Heading v={v} eyebrow="Who it is for" title={<span id="lp-who">Wherever you are starting from.</span>} />
        <Stagger className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5" gap={0.12}>
          {AUDIENCES.map((a) => (
            <StaggerItem key={a.who} onMouseMove={trackCursor} className={`${s.card} ${s.cardHover} group relative overflow-hidden p-7`}>
              <CursorGlow color={GLOW[v]} />
              <h3 className={`${s.h3} relative`}>{a.who}</h3>
              <ul className="relative mt-5 space-y-3">
                {a.lines.map((l) => (
                  <li key={l} className="flex items-start gap-3">
                    <Check className={`w-4 h-4 mt-1 shrink-0 ${s.accent}`} aria-hidden="true" />
                    <span className={s.body}>{l}</span>
                  </li>
                ))}
              </ul>
            </StaggerItem>
          ))}
        </Stagger>
      </Wrap>
    </section>
  );
}

function Faq({ v }: { v: Variant }) {
  const s = STYLE[v];
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className={`${s.section} py-20 sm:py-28`} aria-labelledby="lp-faq">
      <Wrap>
        <Heading v={v} eyebrow="Straight answers" title={<span id="lp-faq">Questions candidates ask us.</span>} />
        <div className={`mt-12 max-w-[880px] border-t ${s.rule}`}>
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={`border-b ${s.rule}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`lp-faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="w-full flex items-center justify-between gap-6 py-5 text-left cursor-pointer"
                >
                  <span className={`${s.h3} text-[17px]`}>{f.q}</span>
                  <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="shrink-0">
                    {isOpen ? <Minus className={`w-4 h-4 ${s.accent}`} /> : <ChevronDown className={`w-4 h-4 ${s.accent}`} />}
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="a"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p id={`lp-faq-${i}`} className={`${s.body} pb-6 pr-10`}>
                        {f.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </Wrap>
    </section>
  );
}

function FinalCta({ v }: { v: Variant }) {
  const s = STYLE[v];
  return (
    <section className={`${s.sectionAlt} py-20 sm:py-28`} aria-labelledby="lp-cta">
      <Wrap>
        <Reveal>
        <div onMouseMove={trackCursor} className={`${s.card} group relative overflow-hidden px-6 py-14 sm:px-14 sm:py-16`}>
          <CursorGlow color={GLOW[v]} size={560} />
          <div className="relative">
          <p className={s.eyebrow}>Free for students, with one Google sign-in</p>
          <h2 id="lp-cta" className={`${s.h2} mt-4 max-w-[760px]`}>
            <MaskLines lines={['Make your next application', <>your <span className={s.accent}>strongest</span> one.</>]} />
          </h2>
          <p className={`${s.lead} mt-5 max-w-[620px]`}>
            Bring one resume and one job you want. In a few minutes you will know what it shows, what it hides, and what to do next.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row sm:items-center gap-3">
            <Magnetic>
              <Link to="/tools/resume-checker" className={`${s.btnPrimary} group/btn`}>
                Scan my resume <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" />
              </Link>
            </Magnetic>
            <Magnetic>
              <Link to="/demo" className={s.btnGhost}>
                Explore TalentLens
              </Link>
            </Magnetic>
          </div>
          <p className={`${s.muted} mt-6 flex items-center gap-1.5`}>
            <X className="w-3.5 h-3.5" aria-hidden="true" /> No credit card. <X className="w-3.5 h-3.5 ml-2" aria-hidden="true" /> No forms: sign in with Google.
          </p>
          </div>
        </div>
        </Reveal>
      </Wrap>
    </section>
  );
}

/** Everything on the landing page below the employer strip. */
export function LandingStory({ variant }: { variant: Variant }) {
  return (
    <>
      <Problem v={variant} />
      <HowItWorks v={variant} />
      <SampleReport v={variant} />
      <Promises v={variant} />
      <Toolkit v={variant} />
      <Audiences v={variant} />
      <Faq v={variant} />
      <FinalCta v={variant} />
    </>
  );
}
