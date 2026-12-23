// CGPA calculator: what a student needs to average in the semesters left to reach a cut-off.
// Runs in the browser; nothing is stored or sent.
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { cgpaGap } from '../../lib/cgpaGap';

const field = 'h-12 w-full rounded-xl border border-charcoal bg-black px-4 text-[17px] text-white focus:border-sky/60 focus:outline-none';
const COURSES: ReadonlyArray<[number, string]> = [[8, '4 years, 8 semesters'], [6, '3 years, 6 semesters'], [4, '2 years, 4 semesters'], [10, '5 years, 10 semesters']];

function parse(text: string): number | null {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 10 ? n : null;
}

function Num({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const bad = value.trim() !== '' && parse(value) === null;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[15px] font-semibold text-white">{label}</label>
      <input id={id} inputMode="decimal" className={field} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad} aria-describedby={bad ? `${id}-help` : undefined} />
      {bad && <p id={`${id}-help`} className="mt-1.5 text-[14px] text-danger-text">Enter a number from 0 to 10.</p>}
    </div>
  );
}

export function CgpaCalculatorPage() {
  const [current, setCurrent] = useState('6.5');
  const [target, setTarget] = useState('7');
  const [total, setTotal] = useState(8);
  const [done, setDone] = useState(4);
  const ids = { total: useId(), done: useId() };
  const now = parse(current);
  const goal = parse(target);
  const gap = now === null || goal === null ? null : cgpaGap(now, done, total, goal);
  const left = total - done;
  const sems = `${left} semester${left === 1 ? '' : 's'}`;

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <main id="main-content" className="mx-auto max-w-[920px] px-4 pb-24 pt-[76px] sm:px-6 md:pt-32">
        <PhoneHead title="CGPA calculator" lead="What you need to average from here to reach a cut-off." />
        <header className="max-md:hidden">
          <h1 className="text-[44px] leading-[1.06] text-white">CGPA calculator</h1>
          <p className="mt-3 max-w-xl text-[17px] leading-relaxed text-silver">What you need to average in the semesters left to reach a company&rsquo;s cut-off.</p>
        </header>

        <div className="mt-6 grid grid-cols-1 gap-5 md:mt-10 md:grid-cols-2 md:gap-6">
          <Num label="Your CGPA now" value={current} onChange={setCurrent} />
          <Num label="CGPA you want" value={target} onChange={setTarget} />
          <div>
            <label htmlFor={ids.total} className="mb-2 block text-[15px] font-semibold text-white">Your course</label>
            <select id={ids.total} className={field} value={total} onChange={(e) => { const n = Number(e.target.value); setTotal(n); setDone((d) => Math.min(d, n - 1)); }}>
              {COURSES.map(([n, name]) => <option key={n} value={n}>{name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={ids.done} className="mb-2 block text-[15px] font-semibold text-white">Semesters finished</label>
            <select id={ids.done} className={field} value={done} onChange={(e) => setDone(Number(e.target.value))}>
              {Array.from({ length: total - 1 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        <section aria-live="polite" className="mt-8 rounded-2xl border border-charcoal bg-near-black p-6 sm:p-8" data-testid="cgpa-result">
          {gap === null && <p className="text-[16px] text-silver">Enter both numbers to see the result.</p>}
          {gap?.kind === 'possible' && (
            <>
              <p className="font-serif text-[52px] leading-none text-volt sm:text-[64px]">{gap.needed.toFixed(2)}</p>
              <p className="mt-3 text-[17px] text-white">Average this in each of the {sems} left to finish at {goal!.toFixed(2)}.</p>
              {gap.needed > 9 && <p className="mt-2 text-[15px] text-silver">That is a hard average to hold. Projects and internships can carry you at companies without a cut-off.</p>}
            </>
          )}
          {gap?.kind === 'reached' && (
            <>
              <p className="font-serif text-[34px] leading-tight text-success-text sm:text-[42px]">You are already there</p>
              <p className="mt-3 text-[17px] text-white">Average at least {gap.keep.toFixed(2)} in the {sems} left and you still finish at {goal!.toFixed(2)} or more.</p>
            </>
          )}
          {gap?.kind === 'impossible' && (
            <>
              <p className="font-serif text-[34px] leading-tight text-white sm:text-[42px]">Out of reach by marks alone</p>
              <p className="mt-3 text-[17px] text-white">With 10 in every semester left you would finish at {gap.best.toFixed(2)}. Look for companies with a lower cut-off, or none.</p>
            </>
          )}
        </section>

        <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-silver">
          This treats every semester the same. If your college weighs semesters by credits, the real number can differ a little, so check with your exam cell.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
          <Link to="/tools/offer-calculator" className="font-semibold text-sky hover:underline">Work out take-home pay</Link>
          <Link to="/tools/career-path/dream-job-roadmap" className="font-semibold text-sky hover:underline">Plan a dream job</Link>
        </p>
      </main>
    </div>
  );
}
