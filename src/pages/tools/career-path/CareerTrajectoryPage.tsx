// ============================================================
// Career trajectory — four views on one page:
//   Role ladders · Company ladders · My trajectory · Switch paths
// Every number comes from features/career-path/trajectoryData.ts and shows what it rests on
// (how many roles, how many companies, which sources, when they were checked).
// ============================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TOOLS_HELD } from '../../../config/heldTools';
import { NavLink, useSearchParams } from 'react-router-dom';
import { OpenLink as Link } from '../../../features/held/OpenLink';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { PublicNavbar } from '@/components/common/PublicNavbar';
import { useUrlState } from '@/lib/useUrlState';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { usePlanToggle } from '@/features/my-space/useMySpaceStore';
import {
  FAMILIES,
  LADDER_COMPANIES,
  QUALITY_LABEL,
  STEPS,
  companyLadderRows,
  competencyKeywords,
  familyFromTitle,
  familyMeta,
  lakhs,
  roleLadder,
  switchPath,
  type LadderStep,
  type PayBand,
  type StepIndex,
} from '@/features/career-path/trajectoryData';
import type { LadderSourceQuality } from '@/features/career-path/sourceQuality';

const LatestJobSuggestions = React.lazy(() => import('@/features/suggest/LatestJobSuggestions').then((m) => ({ default: m.LatestJobSuggestions })));

export type TrajectoryView = 'role-ladders' | 'company-ladders' | 'my-trajectory' | 'switch-paths';

const EASE = [0.22, 1, 0.36, 1] as const;
const MIN_ROLES = 5; // below this a step has too few real profiles to describe

const VIEWS: { id: TrajectoryView; label: string; lead: string }[] = [
  { id: 'role-ladders', label: 'Role ladders', lead: 'From fresher to senior in each kind of role: the skills, years and pay at every step.' },
  { id: 'company-ladders', label: 'Company ladders', lead: 'Level names and pay at each company, lined up so you can compare them side by side.' },
  { id: 'my-trajectory', label: 'My trajectory', lead: TOOLS_HELD ? 'Pick your role and step, then see the next step and what to build to get there.' : 'Where your latest scan puts you, the next step, and what to build to get there.' },
  { id: 'switch-paths', label: 'Switch paths', lead: 'Moving between roles: what you already bring, and what you would need to add.' },
];

export function CareerTrajectoryPage({ view }: { view: TrajectoryView }) {
  const meta = VIEWS.find((v) => v.id === view)!;
  // Phones scroll the views sideways: keep the open one in sight.
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.clientWidth) / 2;
  }, [view]);
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-black text-white">
        <PublicNavbar />
        <div className="relative mx-auto max-w-[1200px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute right-0 top-10 h-[320px] w-[440px] rounded-full bg-sky/[0.06] blur-[120px]" />
          <header className="relative max-w-3xl">
            <p className="max-md:hidden text-[14px] font-medium text-sky">
              <Link to="/tools/career-path" className="hover:underline">Career Path</Link> · India, pay in INR
            </p>
            <h1 className="mt-3 text-[36px] leading-[1.06] text-white sm:text-[50px]">{meta.label}</h1>
            <p className="mt-4 text-[17px] leading-relaxed text-silver">{meta.lead}</p>
          </header>

          <nav ref={tabsRef} aria-label="Career trajectory views" className="hm-switcher relative mt-8 flex flex-wrap gap-1 rounded-2xl border border-charcoal bg-near-black p-1.5 w-fit">
            {VIEWS.map((v) => (
              <NavLink
                key={v.id}
                to={`/tools/career-path/${v.id}`}
                className={({ isActive }) =>
                  `relative rounded-xl px-4 py-2.5 text-[14px] font-bold transition-colors ${isActive ? '!text-white' : 'text-silver hover:text-white'}`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="traj-tab" className="absolute inset-0 rounded-xl bg-black border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{v.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="relative mt-10">
            {view === 'role-ladders' && <RoleLadders />}
            {view === 'company-ladders' && <CompanyLadders />}
            {view === 'my-trajectory' && (
              <>
                <MyTrajectory />
                <React.Suspense fallback={null}><LatestJobSuggestions className="mt-8" /></React.Suspense>
              </>
            )}
            {view === 'switch-paths' && <SwitchPaths />}
          </div>

          <p className="mt-16 max-w-3xl text-[13.5px] leading-relaxed text-silver/80">
            How this is built: skills come from {FAMILIES.length} role families across HireFlow's public role profiles; pay comes only from company ladder levels with an external source (Levels.fyi, AmbitionBox and similar, India offices, total yearly CTC). Ladders HireFlow had to estimate are marked "HireFlow estimate" and never used in pay figures. Numbers are guides, not offers.
          </p>
        </div>
      </div>
    </MotionConfig>
  );
}

// ---- shared bits --------------------------------------------------------------------------

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`relative rounded-full border px-4 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
        on ? 'border-sky/60 bg-sky/10 text-sky' : 'border-charcoal text-silver hover:border-sky/40 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function PlanButton({ inPlan, onClick }: { inPlan: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={inPlan}
      className={`rounded-lg border px-2.5 py-1 text-[13px] font-bold transition-colors cursor-pointer ${
        inPlan ? 'border-white/25 bg-black !text-white' : 'border-charcoal text-white hover:border-white/50 hover:!text-white'
      }`}
    >
      {inPlan ? 'In your plan' : 'Add to plan'}
    </button>
  );
}

function QualityBadge({ q }: { q: LadderSourceQuality }) {
  const cls =
    q === 'page-sourced'
      ? 'border-volt/40 text-volt bg-volt/10'
      : q === 'crowdsourced-estimate'
        ? 'border-sky/40 text-sky bg-sky/10'
        : 'border-[#ffb35c]/40 text-[#ffc785] bg-[#ffb35c]/10';
  return <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${cls}`}>{QUALITY_LABEL[q]}</span>;
}

/** Short, de-duplicated source names: "Levels.fyi India — SWE" and "Levels.fyi" show once. */
function sourceLinks(sources: { name: string; url: string }[]) {
  const seen = new Set<string>();
  const out: { label: string; url: string }[] = [];
  for (const s of sources) {
    const label = s.name.replace(/^Verified\s+/i, '').replace(/\s+(India|—|-|\(|Public|Verified|Engineering|IT|CTC).*$/, '').trim() || s.name;
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ label, url: s.url });
  }
  return out.slice(0, 3);
}

function PayLine({ pay, note }: { pay: PayBand; note?: string }) {
  return (
    <div>
      <p className="text-[13px] text-silver">Total yearly pay (CTC), middle half</p>
      <p className="mt-1 font-serif text-[22px] text-white">
        {lakhs(pay.p25)} – {lakhs(pay.p75)}
      </p>
      <p className="mt-1 text-[12.5px] text-silver/80">
        Median {lakhs(pay.p50)} · {pay.companies} companies · checked {pay.latest}
      </p>
      <p className="mt-1 text-[12.5px] text-silver/80">
        Sources:{' '}
        {sourceLinks(pay.sources).map((s, i) => (
          <React.Fragment key={s.label}>
            {i > 0 && ', '}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky hover:underline">
              {s.label}
            </a>
          </React.Fragment>
        ))}
      </p>
      {note && <p className="mt-1 text-[12px] text-silver/60">{note}</p>}
    </div>
  );
}

function SkillBars({ step }: { step: LadderStep }) {
  return (
    <ul className="space-y-2.5">
      {step.skills.slice(0, 5).map((s, i) => (
        <li key={s.id}>
          <div className="flex justify-between gap-3 text-[13.5px]">
            <span className="text-white">{s.name}</span>
            <span className="shrink-0 text-silver">{Math.round(s.share * 100)}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-charcoal">
            <motion.div
              className="h-full rounded-full bg-sky"
              initial={{ width: 0 }}
              whileInView={{ width: `${Math.round(s.share * 100)}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.1 + i * 0.06, ease: EASE }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---- 1. Role ladders ------------------------------------------------------------------------

function RoleLadders() {
  const [params, setParams] = useSearchParams();
  const family = params.get('role') && familyMeta(params.get('role')!) ? params.get('role')! : 'sde-product';
  const ladder = useMemo(() => roleLadder(family), [family]);
  const shown = ladder.filter((s) => s.roles >= MIN_ROLES);
  const thin = ladder.filter((s) => s.roles < MIN_ROLES);

  return (
    <section>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a role">
        {FAMILIES.map((f) => (
          <Chip key={f.id} on={f.id === family} onClick={() => setParams({ role: f.id })}>
            {f.short}
          </Chip>
        ))}
      </div>
      <p className="mt-5 max-w-2xl text-[15.5px] text-silver">{familyMeta(family)?.blurb}</p>

      <AnimatePresence mode="wait">
        <motion.ol
          key={family}
          initial="hide"
          animate="show"
          exit={{ opacity: 0 }}
          variants={{ show: { transition: { staggerChildren: 0.1 } }, hide: {} }}
          className={`relative mt-10 grid grid-cols-1 gap-5 ${shown.length >= 4 ? 'lg:grid-cols-4' : shown.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}
        >
          <span aria-hidden="true" className="absolute left-0 right-0 top-[22px] hidden h-px bg-volt/40 lg:block" />
          {shown.map((s) => (
            <motion.li
              key={s.step.index}
              variants={{ hide: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}
              className="relative"
            >
              <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-volt/50 bg-black font-mono text-[14px] text-volt">
                {s.step.index + 1}
              </span>
              <div className="mt-4 rounded-2xl border border-charcoal bg-near-black p-6 transition-colors hover:border-sky/40">
                <h2 className="text-[24px] text-white">{s.step.label}</h2>
                <p className="mt-1 text-[13.5px] text-silver">
                  Usually {s.yoe} · {s.roles} roles at {s.companies} companies
                </p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-silver/90">
                  e.g. {s.exampleTitles.slice(0, 3).join(', ')}
                </p>
                <div className="mt-5 border-t border-charcoal pt-5">
                  <p className="mb-3 text-[13px] font-medium text-sky">Skills roles at this step ask for</p>
                  <SkillBars step={s} />
                </div>
                <div className="mt-5 border-t border-charcoal pt-5">
                  {s.pay ? (
                    <PayLine pay={s.pay} note="Engineering ladder pay at the same companies and level." />
                  ) : (
                    <p className="text-[13.5px] text-silver">Not enough sourced pay data at this step yet.</p>
                  )}
                </div>
              </div>
            </motion.li>
          ))}
        </motion.ol>
      </AnimatePresence>
      {thin.length > 0 && (
        <p className="mt-6 text-[13.5px] text-silver/80">
          {thin.map((s) => s.step.label).join(' and ')}: fewer than {MIN_ROLES} role profiles in HireFlow's data for this role, so we don't describe {thin.length === 1 ? 'it' : 'them'} yet.
        </p>
      )}
    </section>
  );
}

// ---- 2. Company ladders ---------------------------------------------------------------------

const DEFAULT_COMPANIES = ['google', 'flipkart', 'tcs'];

function CompanyLadders() {
  const url = useUrlState();
  const defaults = useMemo(
    () => DEFAULT_COMPANIES.map((d) => LADDER_COMPANIES.find((c) => c.id.toLowerCase() === d || c.id.toLowerCase().startsWith(d))?.id).filter(Boolean) as string[],
    [],
  );
  const fromUrl = url.params.get('companies');
  const picked = (fromUrl === null ? defaults : fromUrl.split(',').filter(Boolean)).filter((id) => LADDER_COMPANIES.some((c) => c.id === id));
  const setPicked = (ids: string[]) => url.set({ companies: ids.join(',') || 'none' });
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return LADDER_COMPANIES.filter((c) => c.name.toLowerCase().includes(q) && !picked.includes(c.id)).slice(0, 8);
  }, [query, picked]);

  const columns = picked.map((id) => ({ company: LADDER_COMPANIES.find((c) => c.id === id)!, rows: companyLadderRows(id) }));

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        {columns.map(({ company }) => (
          <span key={company.id} className="inline-flex items-center gap-2 rounded-full border border-sky/40 bg-sky/10 py-1.5 pl-4 pr-1.5 text-[14px] text-sky">
            {company.name}
            <button
              type="button"
              aria-label={`Remove ${company.name}`}
              onClick={() => setPicked(picked.filter((p) => p !== company.id))}
              className="flex h-6 w-6 items-center justify-center rounded-full text-sky hover:bg-sky/20 cursor-pointer"
            >
              ×
            </button>
          </span>
        ))}
        {picked.length < 4 && (
          <div className="relative">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Add a company…"
              aria-label="Add a company to compare"
              className="h-10 w-64 rounded-full border border-charcoal bg-near-black px-4 text-[14px] text-white placeholder:text-silver/60 focus:border-sky/60 focus:outline-none"
            />
            {matches.length > 0 && (
              <ul className="absolute left-0 top-12 z-20 w-80 rounded-xl border border-charcoal bg-[#0f0f0c] p-1.5 shadow-2xl">
                {matches.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPicked([...picked, c.id]);
                        setQuery('');
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[14px] text-white hover:bg-[#1a1a14] cursor-pointer"
                    >
                      <span>{c.name}</span>
                      <span className={`text-[12px] ${c.sourced ? 'text-sky' : 'text-[#ffc785]'}`}>{c.sourced ? 'Sourced' : 'Estimate'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {columns.length === 0 ? (
        <p className="mt-10 text-[15px] text-silver">Add up to four companies to compare their ladders.</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-charcoal">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-charcoal bg-near-black">
                <th className="w-[140px] px-5 py-4 text-[13px] font-medium text-silver">Step</th>
                {columns.map(({ company }) => (
                  <th key={company.id} className="px-5 py-4 align-bottom">
                    <span className="font-serif text-[18px] font-semibold text-white">{company.name}</span>
                    <span className="block text-[12.5px] font-normal text-silver">{company.segment}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STEPS.map((step) => (
                <motion.tr
                  key={step.group}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: step.index * 0.06, ease: EASE }}
                  className="border-b border-charcoal last:border-b-0 align-top"
                >
                  <td className="px-5 py-5">
                    <span className="text-[15px] font-semibold text-white">{step.label}</span>
                  </td>
                  {columns.map(({ company, rows }) => {
                    const lvls = rows.filter((r) => r.group === step.group);
                    return (
                      <td key={company.id} className="px-5 py-5">
                        {lvls.length === 0 ? (
                          <span className="text-[13.5px] text-silver/60">No level listed</span>
                        ) : (
                          lvls.map((r) => (
                            <div key={r.levelCode} className="mb-3 last:mb-0">
                              <p className="text-[15px] text-white">
                                <span className="font-mono text-volt">{r.levelCode}</span> · {r.title}
                              </p>
                              <p className="mt-0.5 text-[13px] text-silver">{r.yoe}</p>
                              <p className="mt-1.5 font-serif text-[18px] text-white">{lakhs(r.p50)}</p>
                              <p className="text-[12.5px] text-silver/80">
                                range {lakhs(r.p25)} – {lakhs(r.p75)}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
                                <QualityBadge q={r.quality} />
                                {r.source && r.quality !== 'needs-recheck' ? (
                                  <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="text-sky hover:underline">
                                    {sourceLinks([r.source])[0]?.label}, {r.source.retrievedAt}
                                  </a>
                                ) : (
                                  <span className="text-silver/70">Built from job listings, not a published ladder</span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </td>
                    );
                  })}
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-[13px] text-silver/80">
        Steps line up levels that companies treat as equivalent (for example Google L4, Amazon SDE-2 and Flipkart SDE-2 are all mid-level). Pay is total yearly CTC for India offices.
      </p>
    </section>
  );
}

// ---- 3. My trajectory -----------------------------------------------------------------------

function MyTrajectory() {
  const entries = useAuditStore((s) => s.entries);
  const latest = useMemo(
    () => Object.values(entries).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0],
    [entries],
  );
  const guessed = latest ? familyFromTitle(latest.jd.roleTitle || '') : null;
  const url = useUrlState();
  const family = familyMeta(url.get('role')) ? url.get('role') : guessed ?? 'sde-product';
  const step = Math.min(2, Math.max(0, Number(url.get('step', '0')) || 0)) as StepIndex;
  const setFamily = (id: string) => url.set({ role: id });
  const setStep = (i: StepIndex) => url.set({ step: i || null });
  const briefPlan = usePlanToggle('build_brief');
  const skillPlan = usePlanToggle('credential');

  const ladder = useMemo(() => roleLadder(family), [family]);
  const next = ladder.slice(step + 1).find((s) => s.roles >= MIN_ROLES) ?? null;
  const haystack = latest ? latest.strengths.join(' \n ').toLowerCase() : '';
  const skillsNext = next?.skills.filter((s) => s.share >= 0.3) ?? [];
  const shownSkills = skillsNext.filter((s) => latest && competencyKeywords(s.id).some((k) => k.length > 2 && haystack.includes(k)));
  const gapSkills = skillsNext.filter((s) => !shownSkills.includes(s));

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.3fr]">
      <div className="space-y-6">
        <div className="rounded-2xl border border-charcoal bg-near-black p-6">
          <p className="text-[13px] font-medium text-sky">Where you are</p>
          {latest ? (
            <>
              <h2 className="mt-2 text-[24px] text-white">
                {latest.overallScore} of 100 for {latest.jd.roleTitle || 'your target role'}
                {latest.jd.company ? ` at ${latest.jd.company}` : ''}
              </h2>
              <p className="mt-1 text-[13.5px] text-silver">From your latest scan on {latest.createdAt.slice(0, 10)}.</p>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-[24px] text-white">No scan yet</h2>
              <p className="mt-1 text-[14.5px] leading-relaxed text-silver">
                {TOOLS_HELD
                  ? 'Resume scans are coming soon. For now, pick your role and step below.'
                  : 'Scan your resume once and this page will check which next-step skills your resume already shows. Until then, pick your role and step below.'}
              </p>
              <Link to="/tools/resume-checker" className="mt-4 inline-flex h-10 items-center rounded-xl bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 px-4 text-[14px] font-bold">
                Check my resume
              </Link>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-charcoal bg-near-black p-6">
          <p className="text-[13px] font-medium text-sky">Your role{guessed ? ' (read from your scan)' : ''}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {FAMILIES.map((f) => (
              <Chip key={f.id} on={f.id === family} onClick={() => setFamily(f.id)}>
                {f.short}
              </Chip>
            ))}
          </div>
          <p className="mt-6 text-[13px] font-medium text-sky">Your step today</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {STEPS.slice(0, 3).map((s) => (
              <Chip key={s.index} on={s.index === step} onClick={() => setStep(s.index)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${family}-${step}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="rounded-2xl border border-charcoal bg-near-black p-6 sm:p-8"
        >
          {next ? (
            <>
              <p className="text-[13px] font-medium text-sky">Your next step</p>
              <h2 className="mt-2 text-[30px] text-white">
                {next.step.label} {familyMeta(family)?.short.toLowerCase()}
              </h2>
              <p className="mt-1 text-[14px] text-silver">
                Usually {next.yoe} of experience · based on {next.roles} roles at {next.companies} companies
              </p>

              {latest && shownSkills.length > 0 && (
                <div className="mt-7">
                  <p className="mb-3 text-[14px] font-semibold text-white">Already in your resume</p>
                  <div className="flex flex-wrap gap-2">
                    {shownSkills.map((s) => (
                      <span key={s.id} className="rounded-md border border-volt/40 bg-volt/10 px-2.5 py-1 text-[13px] text-volt">
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-7">
                <p className="mb-3 text-[14px] font-semibold text-white">{latest ? 'To build next' : 'What this step asks for'}</p>
                <ul className="divide-y divide-charcoal border-y border-charcoal">
                  {(latest ? gapSkills : skillsNext).map((s) => {
                    const q = competencyKeywords(s.id)[1] ?? s.name;
                    return (
                      <li key={s.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-[15px] text-white">{s.name}</p>
                          <p className="text-[12.5px] text-silver">Asked for in {Math.round(s.share * 100)}% of these roles</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-[13.5px]">
                          <Link to={`/tools/build-briefs?q=${encodeURIComponent(q)}`} className="font-semibold text-sky hover:underline">
                            Find a project
                          </Link>
                          <Link to={`/tools/credential-engine?q=${encodeURIComponent(q)}`} className="font-semibold text-sky hover:underline">
                            Find a course
                          </Link>
                          <PlanButton inPlan={skillPlan.isInPlan(`learn:${s.id}`)} onClick={() => skillPlan.toggle(`learn:${s.id}`, `Learn ${s.name}`)} />
                        </div>
                      </li>
                    );
                  })}
                  {latest && gapSkills.length === 0 && (
                    <li className="py-3.5 text-[14.5px] text-silver">Your resume already shows the core skills for this step. The usual gap now is scope: bigger ownership, measured impact.</li>
                  )}
                </ul>
              </div>

              <div className="mt-7 border-t border-charcoal pt-6">
                {next.pay ? <PayLine pay={next.pay} /> : <p className="text-[13.5px] text-silver">Not enough sourced pay data for this step yet.</p>}
              </div>
              {briefPlan.count > 0 && (
                <p className="mt-6 text-[13.5px] text-silver">
                  You have {briefPlan.count} {briefPlan.count === 1 ? 'project' : 'projects'} in your plan.{' '}
                  <Link to="/my-space" className="text-sky hover:underline">Open My Space</Link>
                </p>
              )}
            </>
          ) : (
            <p className="text-[15px] text-silver">HireFlow doesn't have enough role profiles above this step for this role yet.</p>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

// ---- 4. Switch paths ------------------------------------------------------------------------

function SwitchPaths() {
  const url = useUrlState();
  const from = familyMeta(url.get('from')) ? url.get('from') : 'qa-test';
  const rawTo = familyMeta(url.get('to')) ? url.get('to') : 'sde-product';
  const to = rawTo === from ? FAMILIES.find((f) => f.id !== from)!.id : rawTo;
  const pickFrom = (id: string) => url.set({ from: id, to: id === to ? FAMILIES.find((f) => f.id !== id)!.id : to });
  const setTo = (id: string) => url.set({ to: id });
  const path = useMemo(() => switchPath(from, to), [from, to]);
  const skillPlan = usePlanToggle('credential');

  return (
    <section>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-3 text-[13px] font-medium text-sky">From</p>
          <div className="flex flex-wrap gap-2">
            {FAMILIES.map((f) => (
              <Chip key={f.id} on={f.id === from} onClick={() => pickFrom(f.id)}>
                {f.short}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-3 text-[13px] font-medium text-sky">To</p>
          <div className="flex flex-wrap gap-2">
            {FAMILIES.filter((f) => f.id !== from).map((f) => (
              <Chip key={f.id} on={f.id === to} onClick={() => setTo(f.id)}>
                {f.short}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {path ? (
          <motion.div
            key={`${from}-${to}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="mt-10 rounded-2xl border border-charcoal bg-near-black p-6 sm:p-8"
          >
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="text-[28px] leading-tight text-white">
                {path.from.short} <span className="text-silver">→</span> <span className="text-volt">{path.to.short}</span>
              </h2>
              <div className="min-w-[220px]">
                <p className="text-[13px] text-silver">Core skills you already bring</p>
                <p className="font-serif text-[34px] text-white">{Math.round(path.overlap * 100)}%</p>
                <div className="h-2 overflow-hidden rounded-full bg-charcoal">
                  <motion.div
                    className="h-full rounded-full bg-volt"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.round(path.overlap * 100)}%` }}
                    transition={{ duration: 0.9, ease: EASE }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div>
                <p className="mb-3 text-[14px] font-semibold text-white">Carries over</p>
                {path.carryOver.length ? (
                  <ul className="space-y-2">
                    {path.carryOver.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-volt/25 bg-volt/[0.05] px-3.5 py-2.5">
                        <span className="text-[14.5px] text-white">{s.name}</span>
                        <span className="text-[12.5px] text-silver">{Math.round(s.toShare * 100)}% of {path.to.short} roles</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[14px] text-silver">Few core skills overlap. Expect to rebuild most of the profile.</p>
                )}
              </div>
              <div>
                <p className="mb-3 text-[14px] font-semibold text-white">To add</p>
                {path.toAdd.length ? (
                  <ul className="space-y-2">
                    {path.toAdd.map((s) => {
                      const q = competencyKeywords(s.id)[1] ?? s.name;
                      return (
                        <li key={s.id} className="flex flex-col gap-1.5 rounded-lg border border-sky/25 bg-sky/[0.05] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <span className="text-[14.5px] text-white">{s.name}</span>
                          <span className="flex items-center gap-3 text-[13px]">
                            <span className="text-silver">{Math.round(s.toShare * 100)}% of roles</span>
                            <Link to={`/tools/build-briefs?q=${encodeURIComponent(q)}`} className="font-semibold text-sky hover:underline">
                              Project
                            </Link>
                            <PlanButton inPlan={skillPlan.isInPlan(`learn:${s.id}`)} onClick={() => skillPlan.toggle(`learn:${s.id}`, `Learn ${s.name}`)} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-[14px] text-silver">Nothing major to add: the core skills already overlap.</p>
                )}
              </div>
            </div>
            <p className="mt-6 text-[12.5px] text-silver/80">
              Based on {path.fromRoles} {path.from.short} and {path.toRoles} {path.to.short} role profiles. "Core" means listed in at least 30% of a role's profiles.
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
