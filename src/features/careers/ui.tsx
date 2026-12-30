// Shared parts of the Career pages: one frame with the same five tabs, and one way to show a job, a company and a skill.
import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { CompanyLogo } from '../../components/common/CompanyLogo';
import { fieldName, stepLabel, type CareerCompany, type Careers, type Opening, type SkillCount } from './model';
import { useCareers } from './useCareers';

export const BASE = '/tools/career-path';
const TABS = [
  { to: BASE, label: 'Overview', end: true },
  { to: `${BASE}/jobs`, label: 'Jobs' },
  { to: `${BASE}/companies`, label: 'Companies' },
  { to: `${BASE}/roles`, label: 'Roles' },
  { to: `${BASE}/freshers`, label: 'Freshers' },
];

/** The company's real mark, or its initials. */
export const Logo = ({ id, name, size = 'md' }: { id: string; name: string; size?: 'sm' | 'md' | 'xl' }) => <CompanyLogo company={{ id, name }} size={size} interactive={false} realOnly />;

export const num = (n: number) => n.toLocaleString('en-IN');
export const jobs = (n: number) => `${num(n)} open ${n === 1 ? 'job' : 'jobs'}`;
export const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function years(o: Pick<Opening, 'yearsMin' | 'yearsMax'>): string | null {
  if (o.yearsMin === null) return null;
  if (o.yearsMin === 0 && !o.yearsMax) return 'No experience asked';
  if (o.yearsMax !== null && o.yearsMax !== o.yearsMin) return `${o.yearsMin} to ${o.yearsMax} years`;
  return `${o.yearsMin}+ ${o.yearsMin === 1 ? 'year' : 'years'}`;
}

/** Frame of every Career page. `children` gets the data once it is there. */
export function CareerShell({ children }: { children: (careers: Careers) => React.ReactNode }) {
  const { careers, failed } = useCareers();
  return (
    <div className="min-h-screen bg-black text-white selection:bg-volt selection:text-black">
      <PublicNavbar />
      <div className="mx-auto max-w-6xl px-4 pb-28 pt-28 max-md:pt-4 sm:px-6 lg:px-8">
        <nav aria-label="Career pages" className="-mx-4 overflow-x-auto border-b border-charcoal px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <ul className="flex gap-6 max-md:justify-between max-md:gap-3">
            {TABS.map((t) => (
              <li key={t.to} className="shrink-0">
                <NavLink to={t.to} end={t.end} className={({ isActive }) => `flex min-h-12 items-center border-b-2 text-[15px] max-md:text-[14.5px] font-semibold transition-colors ${isActive ? 'border-volt !text-white' : 'border-transparent !text-silver hover:!text-white'}`}>
                  {t.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main-content" className="pt-10 max-md:pt-7">
          {careers ? children(careers) : failed ? (
            <p role="alert" className="text-[16px] text-silver">The job list did not load. <button type="button" onClick={() => window.location.reload()} className="font-semibold text-sky hover:underline cursor-pointer">Try again</button></p>
          ) : (
            <Waiting />
          )}
        </main>
      </div>
    </div>
  );
}

function Waiting() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading open jobs</span>
      <div className="h-11 w-2/3 rounded-lg bg-near-black" />
      <div className="h-5 w-1/2 rounded bg-near-black" />
      {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-20 rounded-xl bg-near-black" />)}
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="max-w-3xl">
      <h1 className="text-[36px] leading-[1.08] text-white sm:text-[48px]">{title}</h1>
      {children && <p className="mt-3 text-[16.5px] leading-relaxed text-silver">{children}</p>}
    </header>
  );
}

export function Block({ id, title, lead, more, children }: { id: string; title: string; lead?: React.ReactNode; more?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-14 max-md:mt-11">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-[25px] leading-tight text-white sm:text-[29px]">{title}</h2>
        {more && <Link to={more.to} className="inline-flex min-h-11 items-center text-[15px] font-semibold !text-sky hover:underline">{more.label}</Link>}
      </div>
      {lead && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-silver">{lead}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function SearchBox({ value, onChange, label, placeholder, onSubmit }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; onSubmit?: () => void }) {
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }} className="relative w-full max-w-xl">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-silver" aria-hidden="true" />
      <input type="text" enterKeyHint="search" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder}
        className="h-[52px] w-full rounded-xl border border-charcoal bg-near-black pl-11 pr-11 text-[16px] text-white placeholder:text-silver/70 focus:border-sky/60 focus:outline-none" />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-silver hover:text-white cursor-pointer"><X className="h-4 w-4" /></button>}
    </form>
  );
}

export function Pick({ label, value, onChange, options, any }: { label: string; value: string; onChange: (v: string) => void; options: ReadonlyArray<{ id: string; name: string }>; any?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[13px] text-silver">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`h-12 w-full cursor-pointer rounded-xl border bg-near-black px-3 text-[15px] focus:border-sky/60 focus:outline-none ${value ? 'border-sky/60 text-sky' : 'border-charcoal text-white'}`}>
        {any && <option value="">{any}</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}

/** "Posted 4 Dec", with the year once it is not this year's. The day we found it only when its board gives no date. */
export const when = (job: Pick<Opening, 'posted' | 'added'>, today = new Date()) => {
  if (!job.posted) return `Found ${day(job.added)}`;
  return `Posted ${day(job.posted)}${job.posted.slice(0, 4) === String(today.getFullYear()) ? '' : ` ${job.posted.slice(0, 4)}`}`;
};

const SHOWN_SKILLS = 5;
/** One open job. The whole row opens the company's own post. */
export function JobRow({ job, withCompany = true }: { job: Opening; withCompany?: boolean }) {
  const facts = [withCompany ? job.company : null, job.places.length > 0 ? job.places.slice(0, 3).join(', ') : 'India', years(job) ?? (job.step === 'unsaid' ? null : stepLabel(job.step))].filter(Boolean);
  return (
    <li>
      <a href={job.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-4 px-4 py-4 transition-colors hover:bg-hover-gray sm:px-5">
        {withCompany && <Logo id={job.companyId} name={job.company} />}
        <span className="min-w-0 flex-1">
          <span className="block text-[16.5px] font-semibold leading-snug text-white">{job.title}</span>
          <span className="mt-1 block text-[14px] leading-snug text-silver">{facts.join(' · ')}<span className="sm:hidden"> · {when(job)}</span></span>
          {job.skills.length > 0 && <span className="mt-1.5 block text-[14px] leading-snug text-silver"><span className="sr-only">Asks for </span><span className="text-white/85">{job.skills.slice(0, SHOWN_SKILLS).join(', ')}</span>{job.skills.length > SHOWN_SKILLS && ` and ${job.skills.length - SHOWN_SKILLS} more`}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5 text-[13.5px] text-silver">
          <span className="inline-flex items-center gap-1 font-semibold text-sky"><span className="max-sm:sr-only">See the post</span><ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
          <span className="max-sm:hidden">{when(job)}</span>
        </span>
        <span className="sr-only">(opens the company&rsquo;s site in a new tab)</span>
      </a>
    </li>
  );
}

export function JobList({ list, withCompany }: { list: readonly Opening[]; withCompany?: boolean }) {
  return <ul className="divide-y divide-charcoal overflow-hidden rounded-2xl border border-charcoal bg-near-black">{list.map((j) => <JobRow key={`${j.companyId}-${j.id}`} job={j} withCompany={withCompany} />)}</ul>;
}

export function CompanyRow({ company, freshers = false }: { company: CareerCompany; /** Count only its fresher jobs. */ freshers?: boolean }) {
  const count = freshers ? company.freshers : company.onBoard;
  return (
    <li>
      <Link to={`${BASE}/companies/${company.id}`} className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-charcoal bg-near-black px-4 py-3.5 transition-colors hover:border-sky/50">
        <Logo id={company.id} name={company.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold text-white">{company.name}</span>
          <span className="block truncate text-[13.5px] text-silver">{fieldName(company.field)}{company.places.length > 0 && ` · ${company.places.slice(0, 2).join(', ')}`}</span>
        </span>
        <span className="shrink-0 text-right text-[14px] text-silver"><span className="block text-[17px] font-semibold text-white">{num(count)}</span>{count === 1 ? 'job' : 'jobs'}</span>
      </Link>
    </li>
  );
}

/** Bars sized by the share of posts that name the skill; the count beside it is what the bar stands for. */
export function SkillBars({ skills, read, to }: { skills: readonly SkillCount[]; read: number; to?: (skill: string) => string }) {
  const most = skills[0]?.share ?? 1;
  return (
    <ul className="space-y-3.5">
      {skills.map((s) => (
        <li key={s.skill} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5">
          <span className="text-[15.5px] text-white">{to ? <Link to={to(s.skill)} className="!text-white underline decoration-charcoal underline-offset-4 hover:decoration-sky">{s.skill}</Link> : s.skill}</span>
          <span className="text-[14px] tabular-nums text-silver">{num(s.jobs)} of {num(read)} posts</span>
          <span aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-charcoal"><span className="block h-full rounded-full bg-sky" style={{ width: `${Math.max(2, (s.share / most) * 100)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Out({ href, children, strong }: { href: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-5 text-[15px] font-semibold !text-white transition-colors ${strong ? 'border-white/40 bg-black hover:border-white/70' : 'border-charcoal hover:border-sky/50'}`}>
      {children}<ArrowUpRight className="h-4 w-4 text-silver" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function ShowMore({ left, step, onClick }: { left: number; step: number; onClick: () => void }) {
  if (left <= 0) return null;
  return <button type="button" onClick={onClick} className="mt-5 h-12 w-full rounded-xl border border-charcoal text-[15px] font-semibold text-white transition-colors hover:border-sky/50 cursor-pointer">Show {num(Math.min(step, left))} more</button>;
}

export function Empty({ children, onClear }: { children: React.ReactNode; onClear?: () => void }) {
  return <p className="rounded-2xl border border-charcoal px-5 py-8 text-[16px] text-silver">{children}{onClear && <> <button type="button" onClick={onClear} className="font-semibold text-sky hover:underline cursor-pointer">Clear all filters</button></>}</p>;
}

export function HowItIsMade({ careers }: { careers: Careers }) {
  return (
    <p className="mt-14 max-w-3xl border-t border-charcoal pt-5 text-[14px] leading-relaxed text-silver">
      Every number here counts open tech jobs in India on the companies&rsquo; own job pages, last updated {day(careers.readOn)}. A skill is counted only when the post names it. Pay is left out because these posts rarely state it.
    </p>
  );
}
