import React, { useMemo } from 'react';
import { FIELDS, ROLE_KINDS, STEPS, findJobs, topOf, type Careers } from '../../../features/careers/model';
import { CareerShell, Empty, HowItIsMade, JobList, PageTitle, Pick, SearchBox, ShowMore, jobs } from '../../../features/careers/ui';
import { useUrlState } from '../../../lib/useUrlState';

const PAGE = 30;

export function JobsPage() {
  return <CareerShell>{(careers) => <Jobs careers={careers} />}</CareerShell>;
}

function Jobs({ careers }: { careers: Careers }) {
  const url = useUrlState();
  const [q, kind, step, place, field] = ['q', 'role', 'level', 'city', 'field'].map((k) => url.get(k));
  const shown = Math.max(PAGE, Number(url.get('show')) || PAGE);
  const list = useMemo(() => findJobs(careers, { q, kind, step, place, field }), [careers, q, kind, step, place, field]);
  const places = useMemo(() => topOf(careers.openings.flatMap((o) => o.places)).map(([p]) => ({ id: p, name: p })), [careers]);
  const set = (patch: Record<string, string>, typing = false) => url.set({ ...patch, show: null }, { replace: typing });
  return (
    <>
      <PageTitle title="Open tech jobs in India">Newest first. Each job opens the company&rsquo;s own post, where you apply.</PageTitle>
      <div className="mt-7"><SearchBox value={q} onChange={(v) => set({ q: v }, true)} label="Search jobs" placeholder="Job title, company or skill" /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Pick label="Role" any="Any role" value={kind} onChange={(v) => set({ role: v })} options={ROLE_KINDS} />
        <Pick label="Level" any="Any level" value={step} onChange={(v) => set({ level: v })} options={STEPS.map((s) => ({ id: s.id, name: s.label }))} />
        <Pick label="City" any="Anywhere in India" value={place} onChange={(v) => set({ city: v })} options={places} />
        <Pick label="Kind of company" any="Any company" value={field} onChange={(v) => set({ field: v })} options={FIELDS} />
      </div>
      <p className="mb-4 mt-8 flex flex-wrap items-center gap-x-4 text-[15px] text-silver" aria-live="polite">
        <span className="font-semibold text-white">{jobs(list.length)}</span>
        {(q || kind || step || place || field) && <button type="button" onClick={() => url.set({}, { clear: true })} className="min-h-11 font-semibold text-sky hover:underline cursor-pointer">Clear all filters</button>}
      </p>
      {list.length === 0 ? <Empty onClear={() => url.set({}, { clear: true })}>No open job matches all of that. Try one filter less.</Empty> : <JobList list={list.slice(0, shown)} />}
      <ShowMore left={list.length - shown} step={PAGE} onClick={() => url.set({ show: shown + PAGE }, { replace: true })} />
      <HowItIsMade careers={careers} />
    </>
  );
}
