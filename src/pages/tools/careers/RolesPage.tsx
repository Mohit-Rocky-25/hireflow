// Roles, from the open jobs: how one grows from a first job to lead, and what moving to another takes.
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROLE_KINDS, compareKinds, roleKind, roleLadder, skillsAsked, stepLabel, topOf, type Careers, type LadderStep, type RoleKind } from '../../../features/careers/model';
import { BASE, Block, CareerShell, Empty, HowItIsMade, JobList, Logo, PageTitle, Pick, SkillBars, jobs, num } from '../../../features/careers/ui';
import { usePageTitle } from '../../../lib/usePageTitle';
import { useUrlState } from '../../../lib/useUrlState';

const of = (careers: Careers, id: string) => careers.openings.filter((o) => o.kind === id);

export function RolesPage() {
  return (
    <CareerShell>
      {(careers) => (
        <>
          <PageTitle title="Roles">Pick one to see how it grows from a first job to lead, the skills companies ask for at each step and who is hiring.</PageTitle>
          <ul className="mt-8 grid gap-3 md:grid-cols-2">
            {ROLE_KINDS.map((k) => ({ k, own: of(careers, k.id) })).sort((a, b) => b.own.length - a.own.length).map(({ k, own }) => (
              <li key={k.id}>
                <Link to={`${BASE}/roles/${k.id}`} className="block h-full rounded-2xl border border-charcoal bg-near-black p-5 transition-colors hover:border-sky/50 sm:p-6">
                  <span className="flex items-baseline justify-between gap-4"><span className="font-display text-[21px] text-white">{k.name}</span><span className="shrink-0 text-[14px] text-silver">{jobs(own.length)}</span></span>
                  <span className="mt-1.5 block text-[15px] leading-relaxed text-silver">{k.about}</span>
                  <span className="mt-3 block text-[14.5px] text-white/85">{skillsAsked(own, 5).skills.map((s) => s.skill).join(', ')}</span>
                </Link>
              </li>
            ))}
          </ul>
          <HowItIsMade careers={careers} />
        </>
      )}
    </CareerShell>
  );
}

export function RolePage() {
  const { roleId = '' } = useParams();
  const kind = roleKind(roleId);
  return <CareerShell>{(careers) => (kind ? <Role key={kind.id} kind={kind} careers={careers} /> : <Empty>HireFlow has no role at this address. <Link to={`${BASE}/roles`} className="font-semibold !text-sky hover:underline">See all roles</Link></Empty>)}</CareerShell>;
}

function Role({ kind, careers }: { kind: RoleKind; careers: Careers }) {
  usePageTitle(`${kind.name}: skills and jobs`);
  const own = of(careers, kind.id);
  const ladder = roleLadder(own);
  const asked = skillsAsked(own, 10);
  const companies = topOf(own.map((o) => o.companyId)).slice(0, 12).map(([id, n]) => ({ c: careers.byId.get(id)!, n }));
  const first = own.filter((o) => o.step === 'fresher' || o.step === 'mid');
  return (
    <>
      <Link to={`${BASE}/roles`} className="inline-flex min-h-11 items-center text-[14.5px] font-medium !text-silver hover:!text-white max-md:hidden">← All roles</Link>
      <div className="mt-1"><PageTitle title={kind.name}>{kind.about} {jobs(own.length)} at {num(new Set(own.map((o) => o.companyId)).size)} companies.</PageTitle></div>

      <Block id="ladder" title="How it grows" lead="The years and skills in the posts at each step. “New here” skills are asked for clearly more often than one step below.">
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-charcoal bg-charcoal lg:grid-cols-4">{ladder.map((s) => <Step key={s.id} step={s} kind={kind.id} />)}</ol>
      </Block>

      <div className="grid gap-x-14 lg:grid-cols-2">
        <Block id="learn" title="Learn these first" lead="The skills named most often for this role, at any level.">
          <SkillBars skills={asked.skills} read={asked.read} to={(s) => `${BASE}/jobs?role=${kind.id}&q=${encodeURIComponent(s)}`} />
          <p className="mt-6 flex flex-wrap gap-x-6 text-[15px]">
            <Link to={`/tools/build-briefs?q=${encodeURIComponent(asked.skills[0]?.skill ?? '')}`} className="inline-flex min-h-11 items-center font-semibold !text-sky hover:underline">Find a project to build</Link>
            <Link to="/tools/credential-engine" className="inline-flex min-h-11 items-center font-semibold !text-sky hover:underline">Find a course</Link>
          </p>
        </Block>
        <Switch kind={kind} careers={careers} />
      </div>

      <Block id="who" title="Who is hiring" more={{ to: `${BASE}/jobs?role=${kind.id}`, label: `All ${num(own.length)} jobs` }}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {companies.map(({ c, n }) => (
            <li key={c.id}><Link to={`${BASE}/companies/${c.id}`} className="flex min-h-[60px] items-center gap-3 rounded-xl border border-charcoal px-3 py-2.5 transition-colors hover:border-sky/50"><Logo id={c.id} name={c.name} size="sm" /><span className="min-w-0"><span className="block truncate text-[15px] font-semibold text-white">{c.name}</span><span className="block text-[13px] text-silver">{jobs(n)}</span></span></Link></li>
          ))}
        </ul>
      </Block>
      {first.length > 0 && <Block id="start" title="Jobs to start with" lead="Fresher and mid-level posts, newest first."><JobList list={[...first.filter((o) => o.step === 'fresher'), ...first.filter((o) => o.step === 'mid')].slice(0, 6)} /></Block>}
      <HowItIsMade careers={careers} />
    </>
  );
}

function Step({ step: s, kind }: { step: LadderStep; kind: string }) {
  return (
    <li className="flex flex-col bg-near-black p-5">
      <h3 className="text-[18px] text-white">{stepLabel(s.id)}</h3>
      <p className="mt-1 text-[14.5px] text-silver">{s.years ? (s.years.low === s.years.high ? `Most ask for ${s.years.middle}+ years` : `Most ask for ${s.years.low} to ${s.years.high}+ years`) : 'Years rarely stated'}</p>
      {s.skills.length > 0 ? (
        <ul className="mt-4 space-y-1.5 text-[15px] text-white">{s.skills.map((x) => <li key={x.skill} className="flex justify-between gap-3">{x.skill}<span className="tabular-nums text-silver">{Math.round(x.share * 100)}%</span></li>)}</ul>
      ) : <p className="mt-4 text-[14.5px] leading-relaxed text-silver">Too few of these posts have been read for skills to rank them.</p>}
      {s.grows.length > 0 && <p className="mt-4 text-[14px] leading-relaxed text-silver"><span className="font-semibold text-volt">New here:</span> {s.grows.join(', ')}</p>}
      {s.openings.length > 0 && <Link to={`${BASE}/jobs?role=${kind}&level=${s.id}`} className="mt-auto inline-flex min-h-11 items-center pt-3 text-[14.5px] font-semibold !text-sky hover:underline">{jobs(s.openings.length)}</Link>}
    </li>
  );
}

function Switch({ kind, careers }: { kind: RoleKind; careers: Careers }) {
  const url = useUrlState();
  // Starts on the most common other role, so the comparison is there to read before anything is chosen.
  const chosen = roleKind(url.get('from'));
  const from = chosen && chosen.id !== kind.id ? chosen : roleKind(kind.id === 'software' ? 'support' : 'software');
  const moved = from ? compareKinds(of(careers, from.id), of(careers, kind.id)) : null;
  return (
    <Block id="switch" title="Moving from another role?" lead="What both roles ask for, and what this one adds.">
      <div className="max-w-xs"><Pick label="What you do now" value={from?.id ?? ''} onChange={(v) => url.set({ from: v }, { replace: true })} options={ROLE_KINDS.filter((k) => k.id !== kind.id)} /></div>
      {moved && (
        <div className="mt-6 grid gap-6 sm:grid-cols-2" aria-live="polite">
          <div><h3 className="text-[17px] text-white">Asked for in both</h3><ul className="mt-2 space-y-1.5 text-[15px] text-silver">{moved.shared.slice(0, 8).map((s) => <li key={s.skill}>{s.skill}</li>)}</ul></div>
          <div><h3 className="text-[17px] text-white">To add</h3>{moved.add.length > 0 ? <ul className="mt-2 space-y-1.5 text-[15px] text-white">{moved.add.slice(0, 8).map((s) => <li key={s.skill} className="flex justify-between gap-3">{s.skill}<span className="tabular-nums text-silver">{Math.round(s.share * 100)}%</span></li>)}</ul> : <p className="mt-2 text-[15px] text-silver">Nothing among the most asked-for skills.</p>}</div>
        </div>
      )}
    </Block>
  );
}
