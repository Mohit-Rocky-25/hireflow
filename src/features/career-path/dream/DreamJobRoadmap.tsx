// ============================================================
// Dream Job Roadmap (/tools/career-path/dream-job-roadmap)
// Three ways in: still in college, campus programs for your branch, already working.
// Each level of depth (which path → answers → plan / program) is a URL step, so Back walks out of it.
// ============================================================
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import { useUrlState } from '../../../lib/useUrlState';
import { careers } from '../../../careers-core';
import { getAllCompanies } from '../../../data/careerLadders';
import { StudentPlan } from './StudentPlan';
import { WorkingPlan } from './WorkingPlan';
import { CampusPrograms } from './CampusPrograms';
import { EASE } from './ui';

type Path = 'student' | 'campus' | 'working';

const PATHS: { id: Path; title: string; lead: string; gets: string[]; cta: string }[] = [
  {
    id: 'student',
    title: "I'm in college",
    lead: 'Pick your dream company and level. See how to get in, what it pays, and the years in between.',
    gets: ['Ranked ways in for your college and CGPA', 'Pay at every level on the way', 'What to do this semester'],
    cta: 'Plan from college',
  },
  {
    id: 'campus',
    title: 'Campus programs',
    lead: 'Every fresher hiring program open to your branch: pay, cut-offs, bonds and rounds, with sources.',
    gets: ['Filter by super dream, dream, mass', 'Each round and what it tests', 'First promotion after joining'],
    cta: 'Browse programs',
  },
  {
    id: 'working',
    title: "I'm already working",
    lead: 'From your current level to the one you want, at your company or another one.',
    gets: ['Promotions and switches, step by step', 'What each step asks of you', 'Your likely raise'],
    cta: 'Plan my next move',
  },
];

const PATH_LABEL: Record<Path, string> = { student: "I'm in college", campus: 'Campus programs', working: "I'm already working" };

export function DreamJobRoadmap() {
  const url = useUrlState();
  const raw = url.get('for');
  const path = (PATHS.some((p) => p.id === raw) ? raw : null) as Path | null;
  const view = url.get('view');
  const program = url.get('program');

  // A new level of depth starts at the top; filter and answer changes keep their scroll position.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [path, view, program]);

  const crumbs: { label: string; patch?: Record<string, null> }[] = [{ label: 'Dream Job Roadmap', patch: {} }];
  if (path) crumbs.push({ label: PATH_LABEL[path], patch: { view: null, program: null } });
  if (path && view === 'plan') crumbs.push({ label: path === 'working' ? 'Your plan' : 'Your roadmap' });
  if (path === 'campus' && program) crumbs.push({ label: careers.programs.get(program)?.programName ?? 'Program' });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-black text-white">
        <PublicNavbar />
        <div className="relative mx-auto max-w-[1200px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute -top-10 right-0 h-[360px] w-[520px] rounded-full bg-sky/[0.06] blur-[130px]" />
          <div aria-hidden="true" className="pointer-events-none absolute left-[-120px] top-[380px] h-[300px] w-[380px] rounded-full bg-volt/[0.035] blur-[120px]" />

          <nav aria-label="Breadcrumb" className="max-md:hidden relative flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
            <Link to="/tools/career-path" className="text-silver hover:text-white">
              Career Path
            </Link>
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return (
                <React.Fragment key={c.label}>
                  <span aria-hidden="true" className="text-silver/50">/</span>
                  {last ? (
                    <span aria-current="page" className="text-sky">{c.label}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (i === 0 ? url.set({}, { clear: true }) : url.set(c.patch ?? {}))}
                      className="text-silver hover:text-white cursor-pointer"
                    >
                      {c.label}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {!path && <Chooser onPick={(p) => url.set({ for: p }, { clear: true })} />}

          {path && view !== 'plan' && !program && (
            <motion.header key={path} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="relative mb-12 mt-6 max-w-3xl">
              <h1 className="text-[36px] leading-[1.06] text-white sm:text-[48px]">
                {path === 'student' ? 'Plan your path from college' : path === 'campus' ? 'Campus programs for your branch' : 'Plan your next move'}
              </h1>
              <p className="mt-4 text-[17px] leading-relaxed text-silver">{PATHS.find((p) => p.id === path)!.lead}</p>
            </motion.header>
          )}
          {path && (view === 'plan' || program) && <div className="mt-8" />}

          <div className="relative">
            {path === 'student' && <StudentPlan />}
            {path === 'campus' && <CampusPrograms />}
            {path === 'working' && <WorkingPlan />}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

function Chooser({ onPick }: { onPick: (p: Path) => void }) {
  const programs = careers.programs.query().length;
  const companies = getAllCompanies().length;
  return (
    <div className="relative">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="mt-6 max-w-3xl">
        <h1 className="text-[40px] leading-[1.04] text-white sm:text-[60px]">
          From where you are <span className="text-volt">to the job you want.</span>
        </h1>
        <p className="mt-5 text-[18px] leading-relaxed text-silver">
          How to get in, what it pays at each level, and how long it usually takes. Built on {companies} company ladders and {programs} campus programs, India pay in INR.
        </p>
      </motion.header>

      <p className="mt-14 text-[15px] font-semibold text-white">Where are you today?</p>
      <ol className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PATHS.map((p, i) => (
          <motion.li key={p.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.15 + i * 0.1, ease: EASE }}>
            <button
              type="button"
              onClick={() => onPick(p.id)}
              className="group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-charcoal bg-near-black p-7 text-left transition-all hover:-translate-y-1 hover:border-sky/50 cursor-pointer"
            >
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-sky/0 blur-3xl transition-colors duration-500 group-hover:bg-sky/15" />
              <span className={`font-mono text-[13px] ${i === 1 ? 'text-sky' : 'text-volt'}`}>0{i + 1}</span>
              <span className="mt-4 font-serif text-[30px] leading-tight text-white">{p.title}</span>
              <span className="mt-3 text-[15px] leading-relaxed text-silver">{p.lead}</span>
              <ul className="mt-6 flex-1 space-y-2 border-t border-charcoal pt-5">
                {p.gets.map((g) => (
                  <li key={g} className="flex gap-3 text-[14px] text-white">
                    <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
                    {g}
                  </li>
                ))}
              </ul>
              <span className="mt-7 inline-flex items-center gap-2 text-[15px] font-semibold text-volt">
                {p.cta} <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
              </span>
            </button>
          </motion.li>
        ))}
      </ol>
      <p className="mt-10 max-w-3xl text-[13.5px] leading-relaxed text-silver/80">
        Timelines and chances are HireFlow estimates from public ladder data, not guarantees. Every pay figure shows where it comes from.
      </p>
    </div>
  );
}
