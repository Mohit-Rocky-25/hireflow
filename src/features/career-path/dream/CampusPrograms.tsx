// Campus programs for your branch: a scannable list, and a full page per program.
// Opening a program adds a history step, so Back returns to the list with its filters.
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Dropdown } from '../../../components/career-path/Dropdown';
import { DEGREE_BRANCH_CATALOG } from '../../../data/careerLadders/degreesAndBranches';
import { careers, type FresherProgram } from '../../../careers-core';
import { useUrlState } from '../../../lib/useUrlState';
import { EASE, Eyebrow, Pill, Section } from './ui';

const CATS = [
  { id: 'all', label: 'All' },
  { id: 'super-dream', label: 'Super dream' },
  { id: 'dream', label: 'Dream' },
  { id: 'mass', label: 'Mass hiring' },
] as const;

const catLabel = (c: FresherProgram['campusCategory']) =>
  c === 'super-dream' ? 'Super dream' : c === 'dream' ? 'Dream' : c === 'mass' ? 'Mass hiring' : 'Unclassified';

function pay(p: FresherProgram): string | null {
  const c = p.compensation;
  if (!c.fixedMinLPA) return null;
  return c.fixedMaxLPA && c.fixedMaxLPA !== c.fixedMinLPA ? `₹${c.fixedMinLPA}–${c.fixedMaxLPA} L` : `₹${c.fixedMinLPA} L`;
}
const companyName = (id: string) => careers.companies.get(id)?.name ?? id;

export function CampusPrograms() {
  const url = useUrlState();
  const programId = url.get('program');
  const program = programId ? careers.programs.get(programId) : undefined;
  return program ? <ProgramDetail p={program} /> : <ProgramList />;
}

function ProgramList() {
  const url = useUrlState();
  const branch = DEGREE_BRANCH_CATALOG.find((b) => b.id === url.get('branch')) ?? DEGREE_BRANCH_CATALOG[0];
  const cat = (CATS.find((c) => c.id === url.get('cat'))?.id ?? 'all') as (typeof CATS)[number]['id'];
  const q = url.get('q');

  const all = useMemo(() => {
    const byFamily = careers.programs.forBranch(branch.family);
    const byCode = careers.programs.forBranch(branch.id.replace(/^(btech|be)-/, ''));
    return Array.from(new Set([...byFamily, ...byCode])).sort((a, b) => (b.compensation.fixedMaxLPA ?? b.compensation.fixedMinLPA ?? 0) - (a.compensation.fixedMaxLPA ?? a.compensation.fixedMinLPA ?? 0));
  }, [branch]);
  const shown = all.filter((p) => {
    if (cat !== 'all' && p.campusCategory !== cat) return false;
    const s = q.trim().toLowerCase();
    return !s || [p.programName, p.roleTitle, p.companyId, companyName(p.companyId)].some((t) => t.toLowerCase().includes(s));
  });

  return (
    <div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full max-w-md">
          <p className="mb-1.5 text-[13px] text-silver">Your branch</p>
          <Dropdown
            searchable
            value={branch.id}
            onChange={(v) => url.set({ branch: String(v) }, { replace: true })}
            options={DEGREE_BRANCH_CATALOG.map((d) => ({ value: d.id, label: d.branchName, sublabel: `${d.degreeName} · ${d.programLength} years`, category: d.degreeGroup }))}
            placeholder="Choose your branch"
          />
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => url.set({ q: e.target.value }, { replace: true })}
          aria-label="Search programs"
          placeholder="Search company, role or program"
          className="h-12 w-full rounded-xl border border-charcoal bg-black px-4 text-[15px] text-white placeholder:text-silver/60 focus:border-sky/60 focus:outline-none lg:w-80"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Category">
        {CATS.map((c) => {
          const n = c.id === 'all' ? all.length : all.filter((p) => p.campusCategory === c.id).length;
          const on = c.id === cat;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => url.set({ cat: c.id === 'all' ? null : c.id }, { replace: true })}
              className={`rounded-full border px-4 py-2 text-[14px] transition-colors cursor-pointer ${on ? 'border-sky/60 bg-sky/10 text-sky' : 'border-charcoal text-silver hover:border-sky/40 hover:text-white'}`}
            >
              {c.label} <span className="text-silver/70">{n}</span>
            </button>
          );
        })}
      </div>

      <ul className="mt-8 divide-y divide-charcoal overflow-hidden rounded-2xl border border-charcoal">
        {shown.map((p, i) => (
          <motion.li key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.03, ease: EASE }}>
            <button
              type="button"
              onClick={() => url.set({ program: p.id })}
              className="group grid w-full grid-cols-1 gap-3 bg-near-black px-5 py-5 text-left transition-colors hover:bg-[#13130f] sm:grid-cols-[1.4fr_1fr_auto] sm:items-center sm:px-6 cursor-pointer"
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[17px] font-semibold text-white group-hover:text-volt">{companyName(p.companyId)}</span>
                  <Pill tone={p.campusCategory === 'super-dream' ? 'volt' : p.campusCategory === 'dream' ? 'sky' : 'muted'}>{catLabel(p.campusCategory)}</Pill>
                </span>
                <span className="mt-0.5 block truncate text-[14px] text-silver">
                  {p.programName} · {p.roleTitle}
                </span>
              </span>
              <span className="flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-silver">
                <span>{p.eligibility.minCgpa ? `CGPA ${p.eligibility.minCgpa}+` : 'No CGPA cut-off listed'}</span>
                <span>{p.training.bondMonths ? `${p.training.bondMonths}-month bond` : 'No bond listed'}</span>
                <span>{p.selectionProcess.length} rounds</span>
              </span>
              <span className="flex items-center justify-between gap-4 sm:justify-end">
                <span className="font-serif text-[20px] text-white">{pay(p) ?? <span className="text-[14px] text-silver">Pay not listed</span>}</span>
                <span aria-hidden="true" className="text-[18px] text-silver transition-transform group-hover:translate-x-1 group-hover:text-volt">→</span>
              </span>
            </button>
          </motion.li>
        ))}
        {shown.length === 0 && (
          <li className="bg-near-black px-6 py-10 text-center text-[15px] text-silver">
            No programs match.{' '}
            <button type="button" onClick={() => url.set({ q: null, cat: null }, { replace: true })} className="font-semibold text-sky hover:underline cursor-pointer">
              Clear filters
            </button>
          </li>
        )}
      </ul>
      <p className="mt-4 text-[13px] text-silver/80">Fixed pay per year as recorded by HireFlow from public sources, not yet checked against each company&rsquo;s official page. Open a program for its rules, rounds and sources.</p>
    </div>
  );
}

function ProgramDetail({ p }: { p: FresherProgram }) {
  const c = p.compensation;
  const prov = (p as FresherProgram & { provenance?: { sources?: { url: string; title: string; publisher?: string; type?: string; accessed?: string }[]; lastVerified?: string } }).provenance;
  const sources = prov?.sources ?? [];
  const first = p.trajectory[0];

  return (
    <div className="space-y-14">
      <header>
        <Eyebrow>
          {companyName(p.companyId)} · {catLabel(p.campusCategory)}
        </Eyebrow>
        <h2 className="mt-2 text-[34px] leading-[1.08] text-white sm:text-[46px]">{p.programName}</h2>
        <p className="mt-3 text-[17px] text-silver">
          {p.roleTitle}
          {p.locations?.length ? ` · ${p.locations.slice(0, 3).join(', ')}` : ''}
        </p>

        <div className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Fact label="Fixed pay per year" value={pay(p) ?? 'Not listed'} note={[c.variableLPA ? `+ ₹${c.variableLPA} L variable` : null, c.joiningBonusINR ? `₹${(c.joiningBonusINR / 100000).toFixed(1)} L joining bonus` : null].filter(Boolean).join(' · ') || undefined} tone="volt" />
          <Fact label="CGPA cut-off" value={p.eligibility.minCgpa ? `${p.eligibility.minCgpa}+` : 'None listed'} note={p.eligibility.minPercentage ? `or ${p.eligibility.minPercentage}%` : undefined} />
          <Fact label="Service bond" value={p.training.bondMonths ? `${p.training.bondMonths} months` : 'None listed'} note={p.training.bondAmountINR ? `₹${(p.training.bondAmountINR / 100000).toFixed(1)} L if you leave early` : undefined} />
          <Fact label="Training" value={p.training.durationMonths ? `${p.training.durationMonths} months` : 'Not listed'} note={p.training.notes ?? undefined} clamp />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to={`/tools/resume-checker?company=${p.companyId}&role=${encodeURIComponent(p.roleTitle)}&program=${encodeURIComponent(p.id)}`}
            className="inline-flex h-12 items-center rounded-xl bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 px-5 text-[15px] font-bold"
          >
            Check my resume for this role
          </Link>
          <Link to={`/demo/company/${p.companyId}`} className="inline-flex h-12 items-center rounded-xl border border-charcoal px-5 text-[15px] font-semibold text-white hover:border-sky/50">
            See {companyName(p.companyId)} roles
          </Link>
        </div>
      </header>

      <Section eyebrow="1 · Eligibility" title="Who can apply" lead="From public sources, not yet checked against the official page. Confirm with the company or your placement cell.">
        <dl className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
          {[
            ['Degrees', p.eligibility.degrees?.join(', ')],
            ['Graduating', p.eligibility.graduationYears?.join(', ')],
            ['Backlogs', p.eligibility.backlogPolicy],
            ['Gap years', p.eligibility.gapYearPolicy],
            ['Notes', p.eligibility.notes],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k as string} className="border-t border-charcoal pt-3">
                <dt className="text-[13px] text-silver">{k}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-white">{v}</dd>
              </div>
            ))}
        </dl>
      </Section>

      <Section eyebrow="2 · Selection" title={`${p.selectionProcess.length} rounds to an offer`} lead={p.testOrPortal ?? undefined}>
        <ol>
          {p.selectionProcess.map((s, i) => (
            <li key={i} className="flex gap-4">
              <div className="flex w-7 shrink-0 flex-col items-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-sky/60 bg-black font-mono text-[12px] text-sky">{i + 1}</span>
                {i < p.selectionProcess.length - 1 && <span aria-hidden="true" className="w-px flex-1 bg-charcoal" />}
              </div>
              <div className="mb-4 flex-1 rounded-2xl border border-charcoal bg-near-black p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[17px] font-semibold text-white">{s.stage}</p>
                  <span className="text-[13px] text-silver">
                    {[s.durationMin ? `${s.durationMin} min` : null, s.difficulty ? `${s.difficulty} difficulty` : null].filter(Boolean).join(' · ')}
                  </span>
                </div>
                {s.topics?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.topics.map((t) => (
                      <Pill key={t}>{t}</Pill>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {first && (
        <Section eyebrow="3 · After you join" title="Your first promotion" lead="Typical timing and what it takes, from the program's ladder data.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.4fr]">
            <div className="rounded-2xl border border-charcoal bg-near-black p-6">
              <p className="font-mono text-[15px] text-white">
                <span className="text-sky">{first.fromLevelCode}</span> → <span className="text-volt">{first.toLevelCode}</span>
              </p>
              <p className="mt-3 font-serif text-[30px] text-white">
                {first.typicalYearsMin}–{first.typicalYearsMax} yrs
              </p>
              {first.compensationLPAAfter && (
                <p className="mt-2 text-[14px] text-silver">
                  Pay after: ₹{first.compensationLPAAfter.min}–{first.compensationLPAAfter.max} L
                </p>
              )}
            </div>
            <div className="rounded-2xl border border-charcoal bg-near-black p-6">
              <p className="text-[13px] font-medium text-sky">What it takes</p>
              <ul className="mt-3 space-y-2.5">
                {(first.conditions ?? []).map((t) => (
                  <li key={t} className="flex gap-3 text-[14.5px] leading-relaxed text-white">
                    <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-volt" />
                    {t}
                  </li>
                ))}
              </ul>
              {first.fastTrackNote && <p className="mt-4 text-[14px] text-silver">{first.fastTrackNote}</p>}
            </div>
          </div>
        </Section>
      )}

      <Section eyebrow="Sources" title="Where this comes from">
        {sources.length > 0 ? (
          <ul className="space-y-2">
            {sources.map((s) => (
              <li key={s.url} className="text-[14.5px]">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky hover:underline">
                  {s.title}
                </a>
                <span className="text-silver">
                  {s.publisher ? ` · ${s.publisher}` : ''}
                  {s.type === 'official' ? ' · official page' : ''}
                  {s.accessed ? ` · checked ${s.accessed}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14.5px] text-silver">No source is attached to this program yet, so treat the details as unverified.</p>
        )}
      </Section>
    </div>
  );
}

function Fact({ label, value, note, tone, clamp }: { label: string; value: string; note?: string; tone?: 'volt'; clamp?: boolean }) {
  return (
    <div className="rounded-2xl border border-charcoal bg-near-black p-5">
      <p className="text-[13px] text-silver">{label}</p>
      <p className={`mt-2 font-serif text-[24px] leading-tight sm:text-[28px] ${tone === 'volt' ? 'text-volt' : 'text-white'}`}>{value}</p>
      {note && (
        <p className={`mt-2 text-[13px] leading-snug text-silver ${clamp ? 'line-clamp-3' : ''}`} title={clamp ? note : undefined}>
          {note}
        </p>
      )}
    </div>
  );
}
