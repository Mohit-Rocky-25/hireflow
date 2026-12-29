import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { LINK_ONLY } from '../../../features/careers/directory';
import { FIELDS, fieldName, topOf, type Careers } from '../../../features/careers/model';
import { Block, CareerShell, CompanyRow, Empty, HowItIsMade, Logo, PageTitle, Pick, SearchBox, ShowMore, num } from '../../../features/careers/ui';
import { useUrlState } from '../../../lib/useUrlState';

const PAGE = 18;
export function CompaniesPage() {
  return <CareerShell>{(careers) => <Companies careers={careers} />}</CareerShell>;
}

function Companies({ careers }: { careers: Careers }) {
  const url = useUrlState();
  const [q, field, place, level] = ['q', 'field', 'city', 'level'].map((k) => url.get(k));
  const [shown, sites] = ['show', 'sites'].map((k) => Math.max(PAGE, Number(url.get(k)) || PAGE));
  const s = q.trim().toLowerCase();
  const places = useMemo(() => topOf(careers.companies.flatMap((c) => c.places)).map(([p]) => ({ id: p, name: p })), [careers]);
  const named = (name: string) => !s || name.toLowerCase().includes(s);
  const list = careers.companies.filter((c) => named(c.name) && (!field || c.field === field) && (!place || c.places.includes(place)) && (!level || c.freshers > 0));
  const open = list.filter((c) => c.openings.length > 0);
  const quiet = list.filter((c) => c.openings.length === 0 && c.readOn);
  const unread = list.filter((c) => !c.readOn);
  // Their jobs are not read, so a city or a level cannot be promised for them.
  const links = place || level ? [] : LINK_ONLY.filter((c) => named(c.name) && (!field || c.field === field));
  const set = (patch: Record<string, string>, typing = false) => url.set({ ...patch, show: null, sites: null }, { replace: typing });
  return (
    <>
      <PageTitle title="Companies">{num(careers.companies.length + LINK_ONLY.length)} employers that hire tech people in India. Open one to see its jobs, the skills it asks for and its careers page.</PageTitle>
      <div className="mt-7"><SearchBox value={q} onChange={(v) => set({ q: v }, true)} label="Search companies" placeholder="Company name" /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Pick label="Kind of company" any="Any company" value={field} onChange={(v) => set({ field: v })} options={FIELDS} />
        <Pick label="City" any="Anywhere in India" value={place} onChange={(v) => set({ city: v })} options={places} />
        <Pick label="Hiring" any="Any level" value={level} onChange={(v) => set({ level: v })} options={[{ id: 'fresher', name: 'Freshers and interns' }]} />
      </div>
      {open.length > 0 && (
        <Block id="open-now" title={`Hiring now (${num(open.length)})`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{open.slice(0, shown).map((c) => <CompanyRow key={c.id} company={c} freshers={level !== ''} />)}</ul>
          <ShowMore left={open.length - shown} step={PAGE} onClick={() => url.set({ show: shown + PAGE }, { replace: true })} />
        </Block>
      )}
      {links.length > 0 && (
        <Block id="own-site" title={`Look on their own site (${num(links.length)})`} lead="HireFlow cannot read these job pages, so it shows no jobs or skills for them. Each link opens the company’s careers page.">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {links.slice(0, sites).map((c) => (
              <li key={c.id}>
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[68px] items-center gap-4 rounded-2xl border border-charcoal px-4 py-3 transition-colors hover:border-sky/50">
                  <Logo id={c.id} name={c.name} size="md" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[16px] font-semibold text-white">{c.name}</span><span className="block truncate text-[13.5px] text-silver">{fieldName(c.field)}</span></span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-silver" aria-hidden="true" /><span className="sr-only">careers page (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <ShowMore left={links.length - sites} step={PAGE * 2} onClick={() => url.set({ sites: sites + PAGE * 2 }, { replace: true })} />
        </Block>
      )}
      {[{ id: 'unread', title: 'Job pages not read yet', own: unread }, { id: 'quiet', title: 'No tech job open in India when last read', own: quiet }].map(({ id, title, own }) => own.length > 0 && (
        <Block key={id} id={id} title={title}>
          <ul className="flex flex-wrap gap-x-5">{own.map((c) => <li key={c.id}><a href={c.jobsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[15px] font-medium !text-sky hover:underline">{c.name}<span className="sr-only"> job page (opens in a new tab)</span></a></li>)}</ul>
        </Block>
      ))}
      {list.length + links.length === 0 && <div className="mt-8"><Empty onClear={() => url.set({}, { clear: true })}>No company matches all of that.</Empty></div>}
      <HowItIsMade careers={careers} />
    </>
  );
}
