// Campus programs. Only programs described on the employer's own page get details; for every other
// company there is just a link to its careers page. Opening a program adds a history step, so Back
// returns to the list.
import React, { useMemo } from 'react';
import { OpenLink as Link } from '../../held/OpenLink';
import { ArrowUpRight } from 'lucide-react';
import { careers, type FresherProgram } from '../../../careers-core';
import { officialCheckFor } from '../../../careers-core/derive/shownPrograms';
import { getVerifiedCompanyUrl } from '../../../data/market/verifiedCompanyUrls';
import { useUrlState } from '../../../lib/useUrlState';
import { Eyebrow, Section } from './ui';

const companyName = (id: string) => careers.companies.get(id)?.name ?? id;
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

function pay(p: FresherProgram): string | null {
  const { fixedMinLPA: low, fixedMaxLPA: high } = p.compensation;
  if (!low) return null;
  return high && high !== low ? `₹${low} to ₹${high} LPA` : `₹${low} LPA`;
}

export function CampusPrograms() {
  const url = useUrlState();
  const programId = url.get('program');
  const program = programId ? careers.programs.get(programId) : undefined;
  return program ? <ProgramDetail p={program} /> : <ProgramList />;
}

function ProgramList() {
  const url = useUrlState();
  const q = url.get('q');
  const { confirmed, others } = useMemo(() => {
    const all = careers.programs.query();
    const withDetails = all.filter((p) => careers.programs.isConfirmed(p.id));
    const known = new Set(withDetails.map((p) => p.companyId));
    const rest = [...new Set(all.map((p) => p.companyId))]
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: companyName(id), site: getVerifiedCompanyUrl(id) }))
      .filter((c): c is { id: string; name: string; site: string } => !!c.site)
      .sort((a, b) => a.name.localeCompare(b.name));
    return { confirmed: withDetails, others: rest };
  }, []);
  const s = q.trim().toLowerCase();
  const shown = confirmed.filter((p) => !s || [p.programName, p.roleTitle, companyName(p.companyId)].some((t) => t.toLowerCase().includes(s)));
  const links = others.filter((c) => !s || c.name.toLowerCase().includes(s));

  return (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => url.set({ q: e.target.value }, { replace: true })}
        aria-label="Search companies"
        placeholder="Search company or role"
        className="h-12 w-full rounded-xl border border-charcoal bg-black px-4 text-[15px] text-white placeholder:text-silver/60 focus:border-sky/60 focus:outline-none sm:max-w-md"
      />

      {shown.length > 0 && (
        <section className="mt-10" aria-labelledby="confirmed-programs">
          <h2 id="confirmed-programs" className="text-[26px] text-white">Described on the company&rsquo;s own page</h2>
          <ul className="mt-5 divide-y divide-charcoal overflow-hidden rounded-2xl border border-charcoal">
            {shown.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => url.set({ program: p.id })}
                  className="group grid w-full grid-cols-1 gap-2 bg-near-black px-5 py-5 text-left transition-colors hover:bg-[#13130f] sm:grid-cols-[1.4fr_auto] sm:items-center sm:gap-6 sm:px-6 cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="text-[17px] font-semibold text-white group-hover:text-volt">{p.programName}</span>
                    <span className="mt-0.5 block text-[14px] text-silver">{companyName(p.companyId)}, {p.roleTitle}</span>
                  </span>
                  <span className="text-[15px] text-white">{pay(p) ?? <span className="text-silver">Pay not stated</span>}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {links.length > 0 && (
        <section className="mt-12" aria-labelledby="other-companies">
          <h2 id="other-companies" className="text-[26px] text-white">Other companies that hire freshers</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-silver">
            HireFlow could not confirm their pay, cut-offs or rounds on an official page, so none are shown. Read the current notice on the company&rsquo;s own site.
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {links.map((c) => (
              <li key={c.id}>
                <a
                  href={c.site}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-charcoal bg-near-black px-4 py-3 text-[15px] font-semibold !text-white transition-colors hover:border-sky/50"
                >
                  {c.name}
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-silver" aria-hidden="true" />
                  <span className="sr-only">careers page (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {shown.length === 0 && links.length === 0 && (
        <p className="mt-10 text-[15px] text-silver">
          No company matches &ldquo;{q}&rdquo;.{' '}
          <button type="button" onClick={() => url.set({ q: null }, { replace: true })} className="font-semibold text-sky hover:underline cursor-pointer">Clear search</button>
        </p>
      )}
    </div>
  );
}

function ProgramDetail({ p }: { p: FresherProgram }) {
  const check = officialCheckFor(p.id);
  const e = p.eligibility;
  const name = companyName(p.companyId);
  const site = check?.url ?? getVerifiedCompanyUrl(p.companyId);
  const facts = ([
    ['Pay', pay(p)],
    ['Marks', e.minCgpa ? `${e.minCgpa} CGPA${e.minPercentage ? ` or ${e.minPercentage}%` : ''}` : null],
    ['Backlogs', e.backlogPolicy],
    ['Gap', e.gapYearPolicy],
    ['Batches', e.graduationYears.length ? e.graduationYears.join(', ') : null],
  ] as Array<[string, string | null]>).filter((x): x is [string, string] => !!x[1]);

  return (
    <div className="space-y-12">
      <header>
        <Eyebrow>{name}</Eyebrow>
        <h2 className="mt-2 text-[34px] leading-[1.08] text-white sm:text-[46px]">{p.programName}</h2>
        <p className="mt-3 text-[17px] text-silver">{p.roleTitle}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to={`/tools/resume-checker?company=${p.companyId}&role=${encodeURIComponent(p.roleTitle)}&program=${encodeURIComponent(p.id)}`}
            className="inline-flex h-12 items-center rounded-xl bg-black !text-white border border-white/25 hover:border-white/50 px-5 text-[15px] font-bold"
          >
            Check my resume for this role
          </Link>
          <Link to={`/demo/company/${p.companyId}`} className="inline-flex h-12 items-center rounded-xl border border-charcoal px-5 text-[15px] font-semibold text-white hover:border-sky/50">
            See {name} roles
          </Link>
        </div>
      </header>

      <Section eyebrow={check ? `Read on ${day(check.checkedOn)}` : 'Not confirmed'} title={check ? 'What the company’s page says' : 'No confirmed details'}>
        {check ? (
          <div className="max-w-3xl space-y-4 text-[16px] leading-relaxed">
            {check.closed && <p className="font-semibold text-pale-yellow">{check.closed}</p>}
            <p className="text-white">Confirmed: {check.confirms}.</p>
            {check.notStated && <p className="text-silver">The page does not state {check.notStated}, so HireFlow does not show them.</p>}
          </div>
        ) : (
          <p className="max-w-3xl text-[16px] leading-relaxed text-silver">HireFlow could not confirm this program&rsquo;s pay, cut-offs or rounds on an official page, so none are shown.</p>
        )}
        {facts.length > 0 && (
          <dl className="mt-7 grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="border-t border-charcoal pt-3">
                <dt className="text-[14px] text-silver">{k}</dt>
                <dd className="mt-1 text-[16px] text-white">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {site && (
          <a href={site} target="_blank" rel="noopener noreferrer" className="mt-7 inline-flex items-center gap-1.5 text-[15px] font-semibold text-sky hover:underline">
            Open the company&rsquo;s page <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </Section>
    </div>
  );
}
