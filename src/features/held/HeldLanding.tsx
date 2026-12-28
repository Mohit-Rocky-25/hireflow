// The desktop landing's sections while the ATS Roaster and TalentLens are held back (see config/heldTools.ts).
import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { CountUp, CursorGlow, EASE, Reveal, Stagger, StaggerItem, trackCursor } from '../landing/landingMotion';
import { OPEN_TOOLS } from './openTools';

const second = 'w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-7 rounded-xl text-[15px] font-semibold text-white border border-charcoal hover:bg-near-black hover:border-sky/60 hover:text-sky transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none';

export function HeldHeroCopy({ play }: { play: boolean }) {
  const rise = (delay: number) => ({ initial: { opacity: 0, y: 14 }, animate: play ? { opacity: 1, y: 0 } : undefined, transition: { duration: 0.6, delay, ease: EASE } });
  return (
    <>
      <motion.p {...rise(0.35)} className="text-[16px] sm:text-[18px] text-silver leading-relaxed mb-9 max-w-[560px] font-normal">
        Pick a project, finish it, and have something real to show. Find certifications and open source programs that fit, and plan the way to the role you want. Completely free.
      </motion.p>
      <motion.div {...rise(0.45)} className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full sm:w-auto">
        <Link
          to="/tools/build-briefs"
          /* design-exception: hero call to action stays white: the one bright button on the page */ className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-8 rounded-xl text-[15px] font-semibold !text-black bg-white hover:bg-white/90 border border-white transition-[transform,background-color] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-sky select-none"
        >
          Find a project
        </Link>
        <Link to="/tools/credential-engine" className={second}>See opportunities</Link>
        <Link to="/tools" className={second}>All tools</Link>
      </motion.div>
    </>
  );
}

export function HeldHeroCard() {
  return (
    <div className="rounded-2xl border border-charcoal bg-near-black p-7 text-left sm:p-8">
      <p className="text-[14px] font-semibold text-sky">Open now</p>
      <ul className="mt-3 divide-y divide-charcoal">
        {OPEN_TOOLS.map((t) => (
          <li key={t.to}>
            <Link to={t.to} className="group block py-4">
              <span className="block text-[20px] font-semibold text-white transition-colors group-hover:text-sky">{t.name}</span>
              <span className="mt-1 block text-[15px] text-silver">{t.note}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[14px] font-semibold text-silver">Coming soon</p>
      <p className="mt-2 text-[15px] leading-relaxed text-silver">
        <Link to="/tools/resume-checker" className="font-semibold text-white underline decoration-charcoal underline-offset-4 hover:text-sky">ATS Roaster</Link> and{' '}
        <Link to="/demo" className="font-semibold text-white underline decoration-charcoal underline-offset-4 hover:text-sky">TalentLens</Link>, when their results are good enough to trust.
      </p>
    </div>
  );
}

const STEPS = [
  { title: 'Pick one project', body: 'Choose by the skill you want to prove. Each brief says what to build, in which order, and what to leave out.', to: '/tools/build-briefs', cta: 'Browse projects' },
  { title: 'Finish it and check it', body: 'Every step has a check you can run yourself, so you know when it is done and what to say about it in an interview.', to: '/tools/build-briefs/method', cta: 'How briefs are made' },
  { title: 'Show it to more people', body: 'Take the same skill into a certification, a contest or an open source program, and link to the work.', to: '/tools/credential-engine', cta: 'Find a program' },
];

export function HeldSections() {
  return (
    <>
      <Stagger className="mt-16 sm:mt-24 max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-5 text-left" gap={0.1}>
        {OPEN_TOOLS.filter((t) => t.count !== null).map((t) => (
          <StaggerItem key={t.to} className="relative rounded-2xl bg-near-black border border-charcoal overflow-hidden hover:border-sky/40 transition-colors" onMouseMove={trackCursor}>
            <CursorGlow />
            <Link to={t.to} className="relative z-10 block p-8 sm:p-10">
              <span className="block text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none"><CountUp value={t.count ?? 0} /></span>
              <span className="mt-3 block font-serif text-[21px] font-semibold text-white">{t.name}</span>
              <span className="mt-2 block text-[15px] leading-relaxed text-silver">{t.note}</span>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
      <section className="mt-24 max-w-[1280px] mx-auto text-left" aria-labelledby="held-steps">
        <Reveal><h2 id="held-steps" className="max-w-[760px] text-[34px] sm:text-[46px] leading-[1.1] text-white">Proof is what gets a fresher noticed.</h2></Reveal>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-2xl border border-charcoal bg-near-black p-7">
              <span className="text-[14px] font-semibold text-sky">Step {i + 1}</span>
              <h3 className="mt-3 text-[22px] text-white">{s.title}</h3>
              <p className="mt-2.5 flex-1 text-[15px] leading-relaxed text-silver">{s.body}</p>
              <Link to={s.to} className="mt-6 text-[15px] font-semibold text-white underline decoration-charcoal underline-offset-4 hover:text-sky">{s.cta}</Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
