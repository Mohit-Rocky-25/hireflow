// One company, from its own open jobs: what is open, what it asks for and the titles it really uses at each step.
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { MIN_READ, STEPS, fieldName, skillsAsked, topOf, daysBetween, yearsAsked, type CareerCompany, type Careers } from '../../../features/careers/model';
import { BASE, Block, CareerShell, CompanyRow, Empty, HowItIsMade, JobList, Logo, Out, SkillBars, day, num } from '../../../features/careers/ui';
import { usePageTitle } from '../../../lib/usePageTitle';
import { useUrlState } from '../../../lib/useUrlState';

export function CompanyPage() {
  const { companyId = '' } = useParams();
  return (
    <CareerShell>
      {(careers) => {
        const company = careers.byId.get(companyId);
        return company ? <Company key={company.id} company={company} careers={careers} /> : <Empty>HireFlow has no company at this address. <Link to={`${BASE}/companies`} className="font-semibold !text-sky hover:underline">See all companies</Link></Empty>;
      }}
    </CareerShell>
  );
}

const FIRST = 12;
/** From this many days on, the page says its jobs may have closed since. */
const OLD_READING_DAYS = 3;
function Company({ company: c, careers }: { company: CareerCompany; careers: Careers }) {
  usePageTitle(`${c.name}: open tech jobs in India`);
  const url = useUrlState();
  const level = url.get('level');
  const list = level ? c.openings.filter((o) => o.step === level) : c.openings;
  const all = url.get('show') === 'all';
  const asked = skillsAsked(c.openings, 10);
  const steps = STEPS.map((s) => ({ ...s, own: c.openings.filter((o) => o.step === s.id) })).filter((s) => s.own.length > 0);
  const old = c.readOn !== null && daysBetween(c.readOn, careers.readOn) >= OLD_READING_DAYS;
  const jobsNote = [
    c.onBoard > c.openings.length && `Showing ${num(c.openings.length)} of ${num(c.onBoard)}. The rest are on the company’s page.`,
    old && `HireFlow last read this page on ${day(c.readOn!)}, so some of these may have closed.`,
  ].filter(Boolean).join(' ');
  const alike = careers.companies.filter((o) => o.field === c.field && o.id !== c.id && o.openings.length > 0).slice(0, 6);
  return (
    <>
      <Link to={`${BASE}/companies`} className="inline-flex min-h-11 items-center text-[14.5px] font-medium !text-silver hover:!text-white max-md:hidden">← All companies</Link>
      <header className="mt-2 flex flex-wrap items-start gap-5 max-md:mt-0">
        <Logo id={c.id} name={c.name} size="xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[34px] leading-[1.08] text-white sm:text-[44px]">{c.name}</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-silver">{c.sector}</p>
        </div>
      </header>
      <div className="mt-6 flex flex-wrap gap-3">
        <Out href={c.jobsUrl} strong>See all jobs at {c.name}</Out>
        {c.site && c.site !== c.jobsUrl && <Out href={c.site}>Company site</Out>}
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-charcoal py-5 sm:grid-cols-4">
        {[
          ['Open tech jobs in India', c.unknown ? 'See their page' : num(c.onBoard)],
          ['For freshers', c.unknown ? 'See their page' : c.freshers > 0 ? num(c.freshers) : old ? 'None when last read' : 'None today'],
          ['Cities', c.places.slice(0, 3).join(', ') || (c.unknown ? 'See their page' : 'Not stated')],
          ['Job page read on', c.readOn ? day(c.readOn) : 'Not yet'],
        ].map(([k, v]) => <div key={k}><dt className="text-[13.5px] text-silver">{k}</dt><dd className="mt-1 text-[17px] font-semibold text-white">{v}</dd></div>)}
      </dl>

      {c.openings.length === 0 ? <div className="mt-8"><Empty>{!c.unknown ? 'No tech job in India was open on this company’s page when it was last read.' : `HireFlow ${c.readOn ? `has not been able to read this company’s job page since ${day(c.readOn)}` : 'cannot read this company’s job page at the moment'}, so it cannot say what is open. The button above opens the page itself.`}</Empty></div> : (
        <>
          <Block id="jobs" title="Open jobs" lead={jobsNote || undefined}>
            {steps.length > 1 && (
              <div role="group" aria-label="Level" className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {[{ id: '', short: 'All', own: c.openings }, ...steps].map((s) => (
                  <button key={s.id} type="button" aria-pressed={level === s.id} onClick={() => url.set({ level: s.id, show: null }, { replace: true })} className={`min-h-11 shrink-0 rounded-xl border px-4 text-[14.5px] font-medium transition-colors cursor-pointer ${level === s.id ? 'border-sky/70 text-sky' : 'border-charcoal text-silver hover:text-white'}`}>{s.short} {s.own.length}</button>
                ))}
              </div>
            )}
            <JobList list={all ? list : list.slice(0, FIRST)} withCompany={false} />
            {!all && list.length > FIRST && <button type="button" onClick={() => url.set({ show: 'all' }, { replace: true })} className="mt-4 h-12 w-full rounded-xl border border-charcoal text-[15px] font-semibold text-white hover:border-sky/50 cursor-pointer">Show all {num(list.length)}</button>}
          </Block>

          <div className="grid gap-x-14 lg:grid-cols-2">
            <Block id="skills" title="What it asks for">
              {asked.read >= MIN_READ ? <SkillBars skills={asked.skills} read={asked.read} to={(s) => `${BASE}/jobs?q=${encodeURIComponent(s)}`} /> : <p className="max-w-md text-[15px] leading-relaxed text-silver">{asked.read === 0 ? 'The skills in these posts have not been read yet.' : `Only ${asked.read} of its posts ${asked.read === 1 ? 'has' : 'have'} been read for skills so far, which is too few to rank them.`} Each job above opens the full post.</p>}
            </Block>
            <Block id="steps" title="Titles at each step" lead="The names this company uses in its open jobs, and the years it asks for.">
              <ol className="space-y-5">
                {steps.filter((s) => s.id !== 'unsaid').map((s) => {
                  const y = yearsAsked(s.own);
                  return (
                    <li key={s.id} className="border-l-2 border-charcoal pl-4">
                      <p className="flex flex-wrap items-baseline gap-x-3 text-[16px] font-semibold text-white">{s.label}<span className="text-[14px] font-normal text-silver">{y ? (y.low === y.high ? `${y.middle}+ years` : `${y.low} to ${y.high}+ years`) : ''}</span></p>
                      <p className="mt-1 text-[14.5px] leading-relaxed text-silver">{topOf(s.own.map((o) => o.title)).slice(0, 4).map(([t]) => t).join('; ')}</p>
                    </li>
                  );
                })}
              </ol>
            </Block>
          </div>
        </>
      )}
      {alike.length > 0 && <Block id="alike" title={`More in ${fieldName(c.field).toLowerCase().replace(/^it /, 'IT ').replace(/^ai /, 'AI ')}`} more={{ to: `${BASE}/companies?field=${c.field}`, label: 'See all' }}><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{alike.map((o) => <CompanyRow key={o.id} company={o} />)}</ul></Block>}
      <HowItIsMade careers={careers} />
    </>
  );
}
