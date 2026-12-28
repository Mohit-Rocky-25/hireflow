// "I'm in college": a short form, then the roadmap from today to the dream level.
// Every answer lives in the URL; "Build my roadmap" adds a history step, so Back returns to the answers.
import React, { useMemo } from 'react';
import { TOOLS_HELD } from '../../../config/heldTools';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Dropdown } from '../../../components/career-path/Dropdown';
import { DEGREE_BRANCH_CATALOG } from '../../../data/careerLadders/degreesAndBranches';
import { getGraduationYearOptions, snapToNearestGradYear, calculateYearOfStudy } from '../../../lib/academicCalendar';
import { getCompanyLadder, getLevel, getLevelsForCompanyAndTrack } from '../../../data/careerLadders';
import type { CareerTrack } from '../../../data/careerLadders/types';
import { resolveStudentPath, formatINR, formatINRRange, type StudentProfile } from '../../../lib/careerEngine';
import { useAtsToolStore } from '../../../store/tools/atsStore';
import { usePlanToggle } from '../../my-space/useMySpaceStore';
import { useUrlState } from '../../../lib/useUrlState';
import { TargetPicker } from './TargetPicker';
import { PayChart } from './PayChart';
import { Choice, Disclosure, Eyebrow, Field, Journey, LevelSources, Pill, PrimaryButton, Section, Stat } from './ui';
import { payDisplay } from '../sourceQuality';

const TIERS: { value: StudentProfile['collegeTier']; label: string; note: string }[] = [
  { value: 'Tier 1', label: 'Tier 1', note: 'IIT, NIT, IIIT, BITS' },
  { value: 'Tier 2', label: 'Tier 2', note: 'VIT, Manipal, Thapar, RVCE…' },
  { value: 'Tier 3', label: 'Tier 3', note: 'State and private colleges' },
  { value: 'Other', label: 'Other', note: 'Distance, autonomous, other' },
];
const CGPA: { value: StudentProfile['cgpaBracket']; label: string }[] = [
  { value: 'above_8', label: '8.0 or above' },
  { value: '7_to_8', label: '7.0 – 8.0' },
  { value: '6_to_7', label: '6.0 – 7.0' },
  { value: 'below_6', label: 'Below 6.0' },
];
const INTERN: { value: StudentProfile['internshipStatus']; label: string }[] = [
  { value: 'none', label: 'Not yet' },
  { value: 'completed', label: 'Done one' },
  { value: 'ppo', label: 'Have a PPO' },
];

function useStudentAnswers() {
  const url = useUrlState();
  const branch = DEGREE_BRANCH_CATALOG.find((b) => b.id === url.get('branch')) ?? DEGREE_BRANCH_CATALOG[0];
  const gradOpts = getGraduationYearOptions(branch.degreeName);
  const defaultGrad = (gradOpts.find((o) => o.status === 'final') ?? gradOpts[0]).gradYear;
  const gradRaw = Number(url.get('grad'));
  const grad = gradOpts.some((o) => o.gradYear === gradRaw) ? gradRaw : defaultGrad;
  const tier = (TIERS.find((t) => t.value === url.get('tier'))?.value ?? 'Tier 2') as StudentProfile['collegeTier'];
  const cgpa = (CGPA.find((c) => c.value === url.get('cgpa'))?.value ?? '7_to_8') as StudentProfile['cgpaBracket'];
  const intern = (INTERN.find((c) => c.value === url.get('intern'))?.value ?? 'none') as StudentProfile['internshipStatus'];
  const track = (url.get('trk') || 'SWE') as CareerTrack;
  const companyId = getCompanyLadder(url.get('co')) ? url.get('co') : 'google';
  const levels = getLevelsForCompanyAndTrack(companyId, track);
  const levelCode = levels.some((l) => l.levelCode === url.get('lvl')) ? url.get('lvl') : levels[Math.min(2, levels.length - 1)]?.levelCode ?? '';
  return { url, branch, gradOpts, grad, tier, cgpa, intern, track, companyId, levelCode };
}

export function StudentPlan() {
  const a = useStudentAnswers();
  return a.url.get('view') === 'plan' ? <StudentResult a={a} /> : <StudentForm a={a} />;
}

type Answers = ReturnType<typeof useStudentAnswers>;

function StudentForm({ a }: { a: Answers }) {
  const { url } = a;
  // Answers replace the current entry: changing a pill is not a step you'd want Back to undo.
  const set = (patch: Record<string, string | number | null>) => url.set(patch, { replace: true });
  const target = getLevel(a.companyId, a.levelCode, a.track);
  const company = getCompanyLadder(a.companyId);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-12">
        <section aria-labelledby="about-you">
          <Eyebrow tone="volt">Step 1 of 2</Eyebrow>
          <h2 id="about-you" className="mt-1.5 text-[28px] text-white">About you</h2>
          <div className="mt-7 space-y-8">
            <Field label="Degree and branch">
              <div className="max-w-md">
                <Dropdown
                  searchable
                  value={a.branch.id}
                  onChange={(v) => {
                    const b = DEGREE_BRANCH_CATALOG.find((d) => d.id === v);
                    if (b) set({ branch: b.id, grad: snapToNearestGradYear(a.grad, b.degreeName) });
                  }}
                  options={DEGREE_BRANCH_CATALOG.map((d) => ({
                    value: d.id,
                    label: d.branchName,
                    sublabel: `${d.degreeName} · ${d.programLength} years`,
                    category: d.degreeGroup,
                  }))}
                  placeholder="Choose your branch"
                />
              </div>
            </Field>
            <Field label="When do you graduate?">
              <Choice
                label="Graduation year"
                value={a.grad}
                onChange={(v) => set({ grad: v })}
                options={a.gradOpts.map((o) => ({ value: o.gradYear, label: String(o.gradYear), note: o.shortLabel }))}
              />
            </Field>
            <Field label="Your college">
              <Choice label="College tier" value={a.tier} onChange={(v) => set({ tier: v })} options={TIERS} />
            </Field>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <Field label="CGPA">
                <Choice label="CGPA" value={a.cgpa} onChange={(v) => set({ cgpa: v })} options={CGPA} />
              </Field>
              <Field label="Internship">
                <Choice label="Internship" value={a.intern} onChange={(v) => set({ intern: v })} options={INTERN} />
              </Field>
            </div>
          </div>
        </section>

        <section aria-labelledby="dream-job">
          <Eyebrow tone="volt">Step 2 of 2</Eyebrow>
          <h2 id="dream-job" className="mt-1.5 text-[28px] text-white">Your dream job</h2>
          <p className="mt-2 text-[15px] text-silver">The company and the level you want to reach, not just your first job.</p>
          <div className="mt-6">
            <TargetPicker
              label="Dream job"
              searchPlaceholder="Search, e.g. Google L5, Flipkart SDE-3, TCS Digital"
              value={{ companyId: a.companyId, levelCode: a.levelCode, track: a.track }}
              onChange={(v) => set({ co: v.companyId, lvl: v.levelCode, trk: v.track === 'SWE' ? null : v.track })}
            />
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-charcoal bg-near-black p-6">
          <p className="text-[13px] text-silver">Your roadmap to</p>
          <p className="mt-1 font-serif text-[24px] leading-tight text-white">{company?.name ?? 'your dream company'}</p>
          {target && (
            <>
              <p className="mt-1 text-[15px] text-volt">
                {target.levelCode} · {target.title}
              </p>
              <p className="mt-4 text-[13px] text-silver">Pay at this level (total yearly, middle half)</p>
              <p className="mt-1 font-serif text-[22px] text-white">{payDisplay(target).text}</p>
              <div className="mt-2">
                <LevelSources level={target} />
              </div>
            </>
          )}
          <ul className="mt-6 space-y-1.5 border-t border-charcoal pt-5 text-[14px] text-silver">
            <li>{a.branch.branchName}</li>
            <li>
              Graduating {a.grad} · {a.tier}
            </li>
            <li>
              CGPA {CGPA.find((c) => c.value === a.cgpa)?.label} · internship: {INTERN.find((c) => c.value === a.intern)?.label.toLowerCase()}
            </li>
          </ul>
          <div className="mt-6">
            <PrimaryButton onClick={() => url.set({ view: 'plan' }, { state: { fromForm: true } })} disabled={!target}>
              Build my roadmap
            </PrimaryButton>
          </div>
        </div>
      </aside>
    </div>
  );
}

function StudentResult({ a }: { a: Answers }) {
  const missingSkills = useAtsToolStore((s) => s.latestMissingSkills);
  const skillPlan = usePlanToggle('credential');
  const plan = useMemo(() => {
    try {
      const yos = calculateYearOfStudy(a.grad, a.branch.degreeName);
      return resolveStudentPath({
        degreeAndBranch: a.branch.label,
        collegeTier: a.tier,
        currentYearOfStudy: yos.label,
        yearOfStudy: yos.yearOfStudy,
        branchFamily: a.branch.family,
        expectedGraduationYear: a.grad,
        cgpaBracket: a.cgpa,
        internshipStatus: a.intern,
        dreamCompanyId: a.companyId,
        dreamLevelCode: a.levelCode,
        track: a.track,
      });
    } catch {
      return null;
    }
  }, [a.grad, a.branch, a.tier, a.cgpa, a.intern, a.companyId, a.levelCode, a.track]);

  if (!plan || plan.status !== 'SUCCESS') {
    return (
      <div className="max-w-2xl rounded-2xl border border-charcoal bg-near-black p-8">
        <h2 className="text-[26px] text-white">We couldn't build this roadmap</h2>
        <p className="mt-2 text-[15px] text-silver">{plan?.message ?? 'This company and level combination is not in HireFlow\'s ladder data yet.'}</p>
        <ChangeAnswers />
      </div>
    );
  }

  const company = plan.dreamCompany.name;
  const t = plan.totalTimeFromGraduation;
  const reachYear = a.grad + Math.round(t.likely);
  const firstOffer = plan.entryRoutes[0]?.expectedOfferINR ?? (payDisplay(plan.entryLevel).showMedian ? plan.entryLevel.comp.total.p50 : null);
  const w = plan.eligibilityWindows;

  const stops = [
    { when: 'Today', title: w?.currentStatus.replace(/\s*\(.*\)$/, '') ?? 'In college', note: w && w.remainingSemesters > 0 ? `${w.remainingSemesters} semesters left` : undefined, tone: 'muted' as const },
    ...(w && a.intern === 'none' && w.yearOfStudy < w.programLength && w.yearOfStudy > 0 ? [{ when: 'Internship season', title: 'Land a summer internship', note: w.internshipWindow.replace(/^ACTIVE NOW:\s*/i, 'Open now: '), tone: 'muted' as const }] : []),
    { when: `Graduate ${a.grad}`, title: `Join ${company} as ${plan.entryLevel.levelCode}`, note: plan.entryLevel.title, tone: 'sky' as const },
    ...plan.steps.map((s, i) => ({
      when: `By about ${a.grad + Math.round(s.cumulativeYears)}`,
      title: `${s.toLevel.levelCode} · ${s.toLevel.title}`,
      note: `About ${s.durationYears.likely} yrs at ${s.fromLevel.levelCode}`,
      tone: i === plan.steps.length - 1 ? ('volt' as const) : ('sky' as const),
    })),
  ];

  return (
    <div className="space-y-14">
      <header>
        <ChangeAnswers />
        <Eyebrow>Your roadmap · {a.branch.branchName.replace(/\s*\(.*\)$/, '')}, class of {a.grad}</Eyebrow>
        <h2 className="mt-2 max-w-4xl text-[34px] leading-[1.08] text-white sm:text-[46px]">
          {company}, <span className="text-volt">{plan.targetLevel.title}</span> by about {reachYear}
        </h2>
        <p className="mt-4 max-w-3xl text-[16.5px] leading-relaxed text-silver">
          Join as {plan.entryLevel.levelCode} when you graduate in {a.grad}, then {plan.steps.length === 0 ? 'you are already at the level you picked' : `${plan.steps.length} promotion${plan.steps.length > 1 ? 's' : ''} to reach ${plan.targetLevel.levelCode}`}. Usually {t.min}–{t.max} years after graduating.
        </p>

        <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat label="First-year pay (estimate)" value={firstOffer ? formatINR(firstOffer) : payDisplay(plan.entryLevel).text} note={`${company} ${plan.entryLevel.levelCode}, total yearly CTC`} tone="sky" />
          <Stat label={`Pay at ${plan.targetLevel.levelCode}`} value={payDisplay(plan.targetLevel).text} note="Middle half of reported pay" tone="volt" />
          <Stat label="Time after graduating" value={`${t.likely} yrs`} note={`Range ${t.min}–${t.max} yrs · ladder estimate`} />
        </div>

        <div className="mt-12">
          <Journey stops={stops} />
        </div>

        <nav aria-label="On this page" className="mt-12 flex flex-wrap gap-2 text-[14px]">
          {[
            ['get-in', 'How to get in'],
            ['pay', 'Pay over time'],
            ['promotions', 'Each promotion'],
            ['first-years', 'First two years'],
            ['next', 'What to do now'],
            ...(plan.alternateSteppingStones.length ? [['backup', 'Backup routes']] : []),
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-charcoal px-3.5 py-1.5 text-silver transition-colors hover:border-sky/50 hover:text-white">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <Section
        id="get-in"
        eyebrow="1 · Getting in"
        title={`How to get into ${company}`}
        lead={
          <>
            Ranked for a {a.tier} student with CGPA {CGPA.find((c) => c.value === a.cgpa)?.label}. Chances are HireFlow templates by college tier and CGPA, not measured odds.
          </>
        }
      >
        {w && (
          <div className="mb-6 rounded-2xl border border-sky/30 bg-sky/[0.05] p-5 text-[15px] leading-relaxed text-white">
            <span className="font-semibold text-sky">Focus now: </span>
            {w.recommendedFocus}
          </div>
        )}
        <ol className="space-y-3">
          {plan.entryRoutes.map((r, i) => (
            <li key={r.name}>
              <Disclosure
                defaultOpen={i === 0}
                header={
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span className="font-mono text-[14px] text-silver">0{i + 1}</span>
                    <span className="text-[16.5px] font-semibold text-white">{r.name}</span>
                    <Pill tone={r.adjustedLikelihood === 'High' ? 'volt' : r.adjustedLikelihood === 'Medium' ? 'sky' : 'amber'}>
                      {r.adjustedLikelihood} chance
                    </Pill>
                  </div>
                }
              >
                <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1fr]">
                  <div>
                    <p className="text-[15px] leading-relaxed text-silver">{r.likelihoodReason}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-4 text-[14px]">
                      <div>
                        <dt className="text-silver">Typical offer</dt>
                        <dd className="mt-0.5 font-serif text-[20px] text-white">{formatINR(r.expectedOfferINR)}</dd>
                      </div>
                      <div>
                        <dt className="text-silver">CGPA cut-off</dt>
                        <dd className="mt-0.5 font-serif text-[20px] text-white">{r.eligibility.cgpaMin}+</dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-sky">Rounds</p>
                    <ol className="mt-2 space-y-2">
                      {r.selectionRounds.map((round, k) => (
                        <li key={k} className="flex gap-3 text-[14.5px] text-white">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-charcoal font-mono text-[11px] text-silver">{k + 1}</span>
                          {round}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </Disclosure>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="pay" eyebrow="2 · Pay" title="What you could earn on the way" lead="Total yearly CTC at each level you reach, from HireFlow's India ladder data.">
        <PayChart points={plan.compTimeline} caption={`Estimated total yearly pay from ${plan.entryLevel.levelCode} to ${plan.targetLevel.levelCode} at ${company}.`} />
        <div className="mt-4">
          <LevelSources level={plan.targetLevel} />
        </div>
      </Section>

      {plan.steps.length > 0 && (
        <Section id="promotions" eyebrow="3 · Promotions" title="What each promotion asks of you" lead="Scope, impact and influence the ladder expects, and the things that most often hold people back.">
          <div className="space-y-3">
            {plan.steps.map((s, i) => (
              <Disclosure
                key={s.stepIndex}
                defaultOpen={i === 0}
                header={
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <span className="text-[17px] font-semibold text-white">
                      <span className="font-mono text-sky">{s.fromLevel.levelCode}</span> → <span className="font-mono text-volt">{s.toLevel.levelCode}</span>{' '}
                      <span className="font-normal text-silver">{s.toLevel.title}</span>
                    </span>
                    <span className="text-[14px] text-silver">
                      {s.calendarYearWindow ?? `${s.durationYears.min}–${s.durationYears.max} yrs`} · about {s.durationYears.likely} yrs
                    </span>
                  </div>
                }
              >
                <StepDetail step={s} />
              </Disclosure>
            ))}
          </div>
        </Section>
      )}

      <Section id="first-years" eyebrow="4 · First two years" title={`Your first two years at ${plan.entryLevel.levelCode}`} lead="General guidance for new engineers, not specific to this company.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            ['Year 1', 'Ship and learn the system', ['Ship your first change within about a month; learn the team’s deploys, tests and review standards.', 'Join the on-call rotation as a shadow and write down how you fixed what you handled.']],
            ['Year 2', 'Own a piece end to end', ['Write the design for one feature or improvement and drive it to launch.', `Measure what changed (speed, cost, errors). That number is the core of your case for ${plan.steps[0]?.toLevel.levelCode ?? 'promotion'}.`]],
          ].map(([yr, title, items]) => (
            <div key={yr as string} className="rounded-2xl border border-charcoal bg-near-black p-6">
              <p className="text-[13px] font-medium text-sky">{yr}</p>
              <p className="mt-1 text-[20px] text-white">{title}</p>
              <ul className="mt-4 space-y-3">
                {(items as string[]).map((t) => (
                  <li key={t} className="flex gap-3 text-[14.5px] leading-relaxed text-silver">
                    <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-volt" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section id="next" eyebrow="5 · Now" title="What to do this semester">
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ...(TOOLS_HELD ? [] : [{ t: 'Know where you stand', b: 'Run your resume against a real job post to see which skills it already proves.', to: '/tools/resume-checker', cta: 'Check my resume' }]),
            { t: 'Build proof', b: 'Two solid projects that show the skills this company screens for.', to: '/tools/build-briefs', cta: 'Find projects' },
            { t: 'Prepare for the rounds', b: `Timed coding and core CS for the ${plan.entryRoutes[0]?.selectionRounds.length ?? 'usual'} rounds of your top route${plan.entryRoutes[0] ? ` (${plan.entryRoutes[0].name})` : ''}.`, to: '/tools/credential-engine', cta: 'Find courses' },
          ].map((x, i) => (
            <li key={x.t} className="flex flex-col rounded-2xl border border-charcoal bg-near-black p-6">
              <span className="font-mono text-[13px] text-volt">0{i + 1}</span>
              <p className="mt-2 text-[19px] text-white">{x.t}</p>
              <p className="mt-2 flex-1 text-[14.5px] leading-relaxed text-silver">{x.b}</p>
              <Link to={x.to} className="mt-5 text-[14.5px] font-semibold text-sky hover:underline">
                {x.cta} →
              </Link>
            </li>
          ))}
        </ol>

        {missingSkills.length > 0 && (
          <div className="mt-8">
            <p className="text-[15px] font-semibold text-white">Skills your last resume scan couldn't find</p>
            <ul className="mt-3 divide-y divide-charcoal border-y border-charcoal">
              {missingSkills.slice(0, 8).map((skill) => {
                const ref = `learn:${skill.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                const inPlan = skillPlan.isInPlan(ref);
                return (
                  <li key={skill} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="text-[15px] text-white">{skill}</span>
                    <span className="flex items-center gap-4 text-[14px]">
                      <Link to={`/tools/build-briefs?q=${encodeURIComponent(skill)}`} className="font-semibold text-sky hover:underline">
                        Find a project
                      </Link>
                      <button
                        type="button"
                        aria-pressed={inPlan}
                        onClick={() => skillPlan.toggle(ref, `Learn ${skill}`)}
                        className={`rounded-lg border px-2.5 py-1 font-bold transition-colors cursor-pointer ${inPlan ? 'border-white/25 bg-black !text-white' : 'border-charcoal text-white hover:border-white/50'}`}
                      >
                        {inPlan ? 'In your plan' : 'Add to plan'}
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Section>

      {plan.alternateSteppingStones.length > 0 && (
        <Section id="backup" eyebrow="6 · Plan B" title={`Other ways into ${company}`} lead="Companies people often join first, then switch after a few years.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {plan.alternateSteppingStones.map((s) => (
              <div key={s.company.id} className="rounded-2xl border border-charcoal bg-near-black p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[20px] text-white">{s.company.name}</p>
                  <span className="text-[13px] text-silver">~{s.typicalDurationYears} yrs there</span>
                </div>
                <p className="mt-1 text-[14.5px] text-sky">
                  {s.entryRole} · {formatINR(s.entryOfferINR)}
                </p>
                <p className="mt-3 text-[14.5px] leading-relaxed text-silver">{s.rationale}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      <p className="max-w-3xl border-t border-charcoal pt-6 text-[13px] leading-relaxed text-silver/80">
        How this is built: entry routes, chances and timelines are HireFlow templates built from public ladder data and your answers. They are not offers or guarantees. Pay comes from the level's own sources, shown next to each figure.
      </p>
    </div>
  );
}

/** "₹1.15–1.52 Cr": compact range without the "(estimate)" suffix (callers label it). */
export function rangeOnly(lo: number, hi: number): string {
  const a = formatINR(lo), b = formatINR(hi);
  const unit = (x: string) => x.replace(/^[^A-Za-z]*/, '');
  return unit(a) === unit(b) ? `${a.replace(/\s*[A-Za-z]+$/, '')}–${b.replace(/^₹/, '')}` : `${a} – ${b}`;
}

export function StepDetail({ step }: { step: import('../../../lib/careerEngine').PromotionPlanStep }) {
  // Blockers describe promotion committees; they don't apply to interviewing for a new company.
  const showBlockers = !step.isCompanySwitch;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          ['Scope', step.requirements.scope],
          ['Impact', step.requirements.impact],
          ['Influence', step.requirements.influence],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-charcoal bg-black p-4">
            <p className="text-[13px] font-medium text-sky">{k}</p>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-white">{v}</p>
          </div>
        ))}
      </div>
      {step.process?.cadence && (
        <p className="text-[14px] text-silver">
          <span className="text-white">{step.isCompanySwitch ? 'How hiring is decided:' : "How it's decided:"}</span> {step.process.cadence}. {step.process.decider}.
        </p>
      )}
      {showBlockers && step.blockers.length > 0 && (
        <div>
          <p className="text-[15px] font-semibold text-white">What usually holds people back</p>
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {step.blockers.slice(0, 4).map((b) => (
              <li key={b.title} className="rounded-xl border border-charcoal bg-black p-4">
                <p className="text-[15px] font-semibold text-white">{b.title}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-silver">{b.whyItBlocks}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-white">
                  <span className="text-volt">Show instead: </span>
                  {b.evidenceToCounter}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Back to the answers: one history step if there is one, otherwise drop the result from the URL. */
export function ChangeAnswers() {
  const url = useUrlState();
  const navigate = useNavigate();
  const cameFromForm = (useLocation().state as { fromForm?: boolean } | null)?.fromForm;
  return (
    <button
      type="button"
      onClick={() => {
        if (cameFromForm) navigate(-1);
        else url.set({ view: null }, { replace: true });
      }}
      className="mb-6 inline-flex items-center gap-2 rounded-full border border-charcoal px-4 py-2 text-[14px] text-white transition-colors hover:border-sky/50 cursor-pointer"
    >
      <span aria-hidden="true">←</span> Change answers
    </button>
  );
}
