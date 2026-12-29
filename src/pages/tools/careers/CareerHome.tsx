// The first Career page: one search, one line for each kind of visitor, and what is open today.
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ROLE_KINDS, findJobs, skillsAsked, type Careers } from '../../../features/careers/model';
import { LINK_ONLY } from '../../../features/careers/directory';
import { BASE, Block, CareerShell, CompanyRow, HowItIsMade, JobList, Logo, SearchBox, day, jobs, num } from '../../../features/careers/ui';

export function CareerHome() {
  return <CareerShell>{(careers) => <Home careers={careers} />}</CareerShell>;
}

function Home({ careers }: { careers: Careers }) {
  const freshers = careers.openings.filter((o) => o.step === 'fresher');
  const hiring = careers.companies.filter((c) => c.openings.length > 0);
  return (
    <>
      <header className="max-w-3xl">
        <h1 className="text-[38px] leading-[1.06] text-white sm:text-[56px]">See who is hiring and what they ask for</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-silver">
          {num(careers.openings.length)} open tech jobs in India, taken from the job pages of {num(hiring.length)} companies. Last updated {day(careers.readOn)}. Each one opens the company&rsquo;s own post.
        </p>
      </header>
      <Finder careers={careers} />

      <ul className="mt-9 grid gap-3 sm:grid-cols-3">
        {[
          { to: `${BASE}/freshers`, title: 'I’m a student or fresher', text: `${num(freshers.length)} jobs and internships that ask for a year or less` },
          { to: `${BASE}/roles`, title: 'I’m choosing a role', text: 'The skills and years each role asks for, step by step' },
          { to: `${BASE}/companies`, title: 'I have a company in mind', text: `${num(careers.companies.length + LINK_ONLY.length)} employers with their own careers pages` },
        ].map((c) => (
          <li key={c.to}>
            <Link to={c.to} className="group flex h-full items-center justify-between gap-4 rounded-2xl border border-charcoal bg-near-black p-5 transition-colors hover:border-volt/60">
              <span><span className="block text-[18px] font-semibold text-white">{c.title}</span><span className="mt-1 block text-[14.5px] leading-snug text-silver">{c.text}</span></span>
              <ArrowRight className="h-5 w-5 shrink-0 text-volt transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      <Block id="new-freshers" title="New for freshers" more={{ to: `${BASE}/freshers`, label: `See all ${num(freshers.length)}` }}>
        <JobList list={onePerCompany(freshers).slice(0, 5)} />
      </Block>

      <Block id="hiring" title="Hiring the most right now" more={{ to: `${BASE}/companies`, label: 'All companies' }}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hiring.slice(0, 9).map((c) => <CompanyRow key={c.id} company={c} />)}</ul>
      </Block>

      <Block id="roles" title="What each role asks for" lead="The skills named most often in the open jobs for that role." more={{ to: `${BASE}/roles`, label: 'Compare roles' }}>
        <ul className="divide-y divide-charcoal overflow-hidden rounded-2xl border border-charcoal bg-near-black">
          {ROLE_KINDS.map((k) => ({ k, own: careers.openings.filter((o) => o.kind === k.id) })).sort((a, b) => b.own.length - a.own.length).slice(0, 6).map(({ k, own }) => {
            return (
              <li key={k.id}>
                <Link to={`${BASE}/roles/${k.id}`} className="grid gap-x-6 gap-y-1 px-4 py-4 transition-colors hover:bg-hover-gray sm:grid-cols-[1.1fr_2fr_auto] sm:items-center sm:px-5">
                  <span className="text-[16.5px] font-semibold text-white">{k.name}</span>
                  <span className="text-[14.5px] text-silver">{skillsAsked(own, 4).skills.map((s) => s.skill).join(', ')}</span>
                  <span className="text-[14.5px] text-silver sm:text-right">{jobs(own.length)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Block>

      <Block id="ready" title="Get ready for them">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { to: '/tools/build-briefs', name: 'Projects to build', text: 'Show a skill you have not used at work' },
            { to: '/tools/credential-engine', name: 'Courses and contests', text: 'With costs in rupees and dates' },
            { to: '/tools/cgpa-calculator', name: 'CGPA calculator', text: 'What you need in the semesters left' },
            { to: '/tools/offer-calculator', name: 'Offer calculator', text: 'Monthly take-home from any CTC' },
          ].map((c) => (
            <li key={c.to}><Link to={c.to} className="block h-full rounded-2xl border border-charcoal p-5 transition-colors hover:border-sky/50"><span className="block text-[16px] font-semibold text-white">{c.name}</span><span className="mt-1 block text-[14px] leading-snug text-silver">{c.text}</span></Link></li>
          ))}
        </ul>
      </Block>
      <HowItIsMade careers={careers} />
    </>
  );
}

function onePerCompany<T extends { companyId: string }>(list: readonly T[]): T[] {
  const seen = new Set<string>();
  const first = list.filter((o) => !seen.has(o.companyId) && seen.add(o.companyId));
  return [...first, ...list.filter((o) => !first.includes(o))];
}

/** Finds a company, a role or jobs from the same box. */
function Finder({ careers }: { careers: Careers }) {
  const [q, setQ] = useState('');
  const go = useNavigate();
  const s = q.trim().toLowerCase();
  const companies = s ? careers.companies.filter((c) => c.name.toLowerCase().split(/[\s(]+/).some((w) => w.startsWith(s)) || c.name.toLowerCase().startsWith(s)).slice(0, 4) : [];
  const elsewhere = s ? LINK_ONLY.filter((c) => c.name.toLowerCase().split(/[\s(]+/).some((w) => w.startsWith(s))).slice(0, 2) : [];
  const roles = s ? ROLE_KINDS.filter((k) => k.name.toLowerCase().includes(s)).slice(0, 2) : [];
  const found = s ? findJobs(careers, { q }).length : 0;
  const all = `${BASE}/jobs?q=${encodeURIComponent(q.trim())}`;
  const line = 'flex min-h-[52px] items-center gap-3 px-4 text-[15px] !text-white transition-colors hover:bg-hover-gray';
  return (
    <div className="mt-8 max-w-xl">
      <SearchBox value={q} onChange={setQ} label="Search a company, role or skill" placeholder="Company, role or skill" onSubmit={() => s && go(all)} />
      {!s && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 text-[14.5px] text-silver">
          {['Java', 'Data analyst', 'Bengaluru', 'Amazon'].map((x) => <button key={x} type="button" onClick={() => setQ(x)} className="min-h-11 font-medium text-sky hover:underline cursor-pointer">{x}</button>)}
        </p>
      )}
      {s && (
        <ul className="mt-2 divide-y divide-charcoal overflow-hidden rounded-xl border border-charcoal bg-near-black" aria-label="Matches">
          {companies.map((c) => <li key={c.id}><Link className={line} to={`${BASE}/companies/${c.id}`}><Logo id={c.id} name={c.name} size="sm" /><span className="flex-1">{c.name}</span><span className="text-[14px] text-silver">{jobs(c.onBoard)}</span></Link></li>)}
          {elsewhere.map((c) => <li key={c.id}><a className={line} href={c.url} target="_blank" rel="noopener noreferrer"><Logo id={c.id} name={c.name} size="sm" /><span className="flex-1">{c.name}</span><span className="text-[14px] text-silver">Careers page ↗</span></a></li>)}
          {roles.map((k) => <li key={k.id}><Link className={line} to={`${BASE}/roles/${k.id}`}><span className="flex-1">{k.name}</span><span className="text-[14px] text-silver">Role</span></Link></li>)}
          <li><Link className={line} to={all}><span className="flex-1">{found === 0 ? 'No open job matches' : `Show ${jobs(found)}`}{found > 0 && <> for &ldquo;{q.trim()}&rdquo;</>}</span><ArrowRight className="h-4 w-4 text-sky" aria-hidden="true" /></Link></li>
        </ul>
      )}
    </div>
  );
}
