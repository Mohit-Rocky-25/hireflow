// For students and new graduates: jobs open now, campus programmes the employer itself describes, and other places to look.
import React from 'react';
import { Link } from 'react-router-dom';
import { SHOWN_PROGRAMS, officialCheckFor } from '../../../careers-core/derive/shownPrograms';
import type { FresherProgram } from '../../../careers-core/schema/types';
import type { CampusOfficialCheck } from '../../../careers-core/data/campusOfficialChecks';
import { ROLE_KINDS, topOf, type Careers } from '../../../features/careers/model';
import { LINK_ONLY } from '../../../features/careers/directory';
import { BASE, Block, CareerShell, CompanyRow, Empty, HowItIsMade, JobList, Logo, Out, PageTitle, Pick, ShowMore, day, num } from '../../../features/careers/ui';
import { useUrlState } from '../../../lib/useUrlState';

const CHECKED = SHOWN_PROGRAMS.flatMap((p) => { const check = officialCheckFor(p.id); return check ? [{ p, check }] : []; });
const OWNER: Record<string, string> = { tcs: 'TCS', infosys: 'Infosys', cognizant: 'Cognizant', capgemini: 'Capgemini', hcltech: 'HCLTech' };
/** Programmes read from the same official page sit together, so TCS shows once with its three roles. */
const PAGES = [...new Set(CHECKED.map((c) => c.check.url))].map((url) => {
  const own = CHECKED.filter((c) => c.check.url === url);
  return { url, own, id: own[0].p.id.split('-')[0], check: own[0].check };
});

const PAGE = 12;
function pay(p: FresherProgram): string | null {
  const { fixedMinLPA: low, fixedMaxLPA: high } = p.compensation;
  if (!low) return null;
  return high && high !== low ? `₹${low} to ₹${high} LPA` : `from ₹${low} LPA`;
}
function rules(c: CampusOfficialCheck): Array<[string, string]> {
  const r = c.states?.rules;
  return ([
    ['Batches', r?.graduationYears?.join(', ')],
    ['Marks', r?.minPercentage ? `${r.minPercentage}% or an equal CGPA throughout` : undefined],
    ['Backlogs', r?.backlogPolicy],
    ['Gap', r?.gapYearPolicy],
  ] as Array<[string, string | undefined]>).filter((x): x is [string, string] => !!x[1]);
}

export function FreshersPage() {
  return <CareerShell>{(careers) => <Freshers careers={careers} />}</CareerShell>;
}

function Freshers({ careers }: { careers: Careers }) {
  const url = useUrlState();
  const [kind, place] = [url.get('role'), url.get('city')];
  const shown = Math.max(PAGE, Number(url.get('show')) || PAGE);
  const all = careers.openings.filter((o) => o.step === 'fresher');
  const list = all.filter((o) => (!kind || o.kind === kind) && (!place || o.places.includes(place)));
  const hiring = careers.companies.filter((c) => c.freshers > 0).sort((a, b) => b.freshers - a.freshers);
  const campus = LINK_ONLY.filter((c) => c.campus || c.field === 'services');
  return (
    <>
      <PageTitle title="Freshers and internships">{num(all.length)} tech jobs and internships open in India for people with a year of experience or less.</PageTitle>
      <div className="mt-6 grid max-w-xl grid-cols-2 gap-3">
        <Pick label="Role" any="Any role" value={kind} onChange={(v) => url.set({ role: v, show: null })} options={ROLE_KINDS.filter((k) => all.some((o) => o.kind === k.id))} />
        <Pick label="City" any="Anywhere in India" value={place} onChange={(v) => url.set({ city: v, show: null })} options={topOf(all.flatMap((o) => o.places)).map(([p]) => ({ id: p, name: p }))} />
      </div>
      <div className="mt-6">{list.length > 0 ? <><JobList list={list.slice(0, shown)} /><ShowMore left={list.length - shown} step={PAGE} onClick={() => url.set({ show: shown + PAGE }, { replace: true })} /></> : <Empty onClear={() => url.set({}, { clear: true })}>No fresher job matches both of those today.</Empty>}</div>

      <Block id="campus" title="Campus programmes" lead="Only what each employer’s own page says. Anything it leaves out is not guessed here.">
        <ul className="grid gap-4 lg:grid-cols-2">
          {PAGES.map(({ url: page, own, id, check }) => (
            <li key={page} className="flex flex-col rounded-2xl border border-charcoal bg-near-black p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <Logo id={id} name={OWNER[id] ?? id} size="md" />
                <div className="min-w-0"><h3 className="text-[20px] text-white">{OWNER[id] ?? id}</h3><p className="text-[14px] text-silver">Page read on {day(check.checkedOn)}</p></div>
              </div>
              {check.closed && <p className="mt-4 text-[14.5px] leading-relaxed text-pale-yellow">{check.closed}</p>}
              <ul className="mt-4 divide-y divide-charcoal">
                {own.map(({ p }) => <li key={p.id} className="flex items-baseline justify-between gap-4 py-2.5 text-[15.5px] text-white">{p.programName}{pay(p) && <span className="shrink-0 text-silver">{pay(p)}</span>}</li>)}
              </ul>
              {rules(check).length > 0 ? (
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[14.5px]">{rules(check).map(([k, v]) => <React.Fragment key={k}><dt className="text-silver">{k}</dt><dd className="text-white">{v}</dd></React.Fragment>)}</dl>
              ) : <p className="mt-3 text-[14.5px] leading-relaxed text-silver">{check.confirms.charAt(0).toUpperCase() + check.confirms.slice(1)}.</p>}
              {check.notStated && <p className="mt-3 text-[14.5px] leading-relaxed text-silver">The page does not state {check.notStated}.</p>}
              <div className="mt-auto pt-5"><Out href={page}>Open the official page</Out></div>
            </li>
          ))}
        </ul>
      </Block>

      {hiring.length > 0 && <Block id="who" title="Companies with fresher jobs now" more={{ to: `${BASE}/companies?level=fresher`, label: `All ${num(hiring.length)}` }}><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hiring.slice(0, 9).map((c) => <CompanyRow key={c.id} company={c} freshers />)}</ul></Block>}

      <Block id="official" title="Large IT employers" lead="They hire through their own portals. Check these for the next campus drive." more={{ to: `${BASE}/companies`, label: 'All companies' }}>
        <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
          {campus.map((c) => <li key={c.id}><a href={c.campus ?? c.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 py-1.5 text-[15px] font-medium !text-white hover:underline"><Logo id={c.id} name={c.name} size="sm" /><span className="min-w-0">{c.name.replace('Tata Consultancy Services (TCS)', 'TCS')}</span><span className="sr-only">(opens in a new tab)</span></a></li>)}
        </ul>
      </Block>

      <Block id="next" title="Before you apply">
        <p className="flex flex-wrap gap-x-7 text-[15.5px]">
          {[['/tools/build-briefs', 'Build a project'], ['/tools/credential-engine', 'Find a course or contest'], ['/tools/cgpa-calculator', 'Work out your CGPA'], ['/tools/offer-calculator', 'Check an offer']].map(([to, label]) => <Link key={to} to={to} className="inline-flex min-h-11 items-center font-semibold !text-sky hover:underline">{label}</Link>)}
        </p>
      </Block>
      <HowItIsMade careers={careers} />
    </>
  );
}
