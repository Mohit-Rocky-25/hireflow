// "I'm already working": where you are, where you want to be, then the plan in steps.
import React, { useMemo, useState } from 'react';
import { TOOLS_HELD } from '../../../config/heldTools';
import { OpenLink as Link } from '../../held/OpenLink';
import { getCompanyLadder, getLevel, getLevelsForCompanyAndTrack } from '../../../data/careerLadders';
import type { CareerTrack } from '../../../data/careerLadders/types';
import {
  resolvePath,
  formatINR,
  formatINRRange,
  formatINRChange,
  formatPctChange,
  type PerformanceBracket,
} from '../../../lib/careerEngine';
import { useUrlState } from '../../../lib/useUrlState';
import { TargetPicker, type TargetValue } from './TargetPicker';
import { PayChart } from './PayChart';
import { ChangeAnswers, StepDetail, rangeOnly } from './StudentPlan';
import { Choice, Disclosure, Eyebrow, Field, Journey, LevelSources, Pill, PrimaryButton, Section, Stat } from './ui';
import { payDisplay } from '../sourceQuality';

const PERF: { value: PerformanceBracket; label: string; note: string }[] = [
  { value: 'MEETS', label: 'Meets', note: 'Typical pace' },
  { value: 'EXCEEDS', label: 'Exceeds', note: 'Faster than most' },
  { value: 'CONSISTENTLY_EXCEEDS', label: 'Top performer', note: 'Fastest track' },
];

function readTarget(url: ReturnType<typeof useUrlState>, prefix: string, fallback: TargetValue): TargetValue {
  const track = (url.get(`${prefix}trk`) || fallback.track) as CareerTrack;
  const companyId = getCompanyLadder(url.get(`${prefix}co`)) ? url.get(`${prefix}co`) : fallback.companyId;
  const levels = getLevelsForCompanyAndTrack(companyId, track);
  const levelCode = levels.some((l) => l.levelCode === url.get(`${prefix}lvl`))
    ? url.get(`${prefix}lvl`)
    : companyId === fallback.companyId && levels.some((l) => l.levelCode === fallback.levelCode)
      ? fallback.levelCode
      : levels[0]?.levelCode ?? '';
  return { companyId, levelCode, track };
}

function useWorkingAnswers() {
  const url = useUrlState();
  const from = readTarget(url, 'from', { companyId: 'amazon', levelCode: 'L5', track: 'SWE' });
  const to = readTarget(url, 'to', { companyId: 'google', levelCode: 'L5', track: 'SWE' });
  const perf = (PERF.find((p) => p.value === url.get('perf'))?.value ?? 'MEETS') as PerformanceBracket;
  const years = Math.min(15, Math.max(0, Number(url.get('yrs', '1.5')) || 0));
  const ctc = url.get('ctc');
  return { url, from, to, perf, years, ctc };
}
type Answers = ReturnType<typeof useWorkingAnswers>;

export function WorkingPlan() {
  const a = useWorkingAnswers();
  return a.url.get('view') === 'plan' ? <WorkingResult a={a} /> : <WorkingForm a={a} />;
}

function WorkingForm({ a }: { a: Answers }) {
  const set = (patch: Record<string, string | number | null>) => a.url.set(patch, { replace: true });
  const [ctcDraft, setCtcDraft] = useState(a.ctc);
  const fromLevel = getLevel(a.from.companyId, a.from.levelCode, a.from.track);
  const toLevel = getLevel(a.to.companyId, a.to.levelCode, a.to.track);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-12">
        <section aria-labelledby="now">
          <Eyebrow tone="volt">Step 1 of 3</Eyebrow>
          <h2 id="now" className="mt-1.5 text-[28px] text-white">Where you are now</h2>
          <div className="mt-6">
            <TargetPicker
              label="Current job"
              searchPlaceholder="Search, e.g. Amazon SDE II, Infosys Senior Systems Engineer"
              value={a.from}
              onChange={(v) => set({ fromco: v.companyId, fromlvl: v.levelCode, fromtrk: v.track === 'SWE' ? null : v.track })}
            />
          </div>
        </section>

        <section aria-labelledby="goal">
          <Eyebrow tone="volt">Step 2 of 3</Eyebrow>
          <h2 id="goal" className="mt-1.5 text-[28px] text-white">Where you want to be</h2>
          <div className="mt-6">
            <TargetPicker
              label="Goal job"
              searchPlaceholder="Search, e.g. Google L5, Flipkart SDE-3, Meta E6"
              value={a.to}
              onChange={(v) => set({ toco: v.companyId, tolvl: v.levelCode, totrk: v.track === 'SWE' ? null : v.track })}
            />
          </div>
        </section>

        <section aria-labelledby="about">
          <Eyebrow tone="volt">Step 3 of 3</Eyebrow>
          <h2 id="about" className="mt-1.5 text-[28px] text-white">A little about your track record</h2>
          <div className="mt-7 space-y-8">
            <Field label="Your last performance rating">
              <Choice label="Performance rating" value={a.perf} onChange={(v) => set({ perf: v === 'MEETS' ? null : v })} options={PERF} />
            </Field>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <Field label="Years at your current level">
                <div className="inline-flex items-center rounded-xl border border-charcoal bg-black">
                  <button type="button" aria-label="Fewer years" onClick={() => set({ yrs: Math.max(0, a.years - 0.5) })} className="h-12 w-12 text-[20px] text-silver hover:text-white cursor-pointer">−</button>
                  <span className="w-20 text-center font-serif text-[22px] text-white" aria-live="polite">{a.years}</span>
                  <button type="button" aria-label="More years" onClick={() => set({ yrs: Math.min(15, a.years + 0.5) })} className="h-12 w-12 text-[20px] text-silver hover:text-white cursor-pointer">+</button>
                </div>
              </Field>
              <Field label="Current yearly CTC (optional)" hint="In lakhs, e.g. 42. Used only to show your raise.">
                <input
                  inputMode="decimal"
                  aria-label="Current yearly CTC in lakhs"
                  value={ctcDraft}
                  onChange={(e) => setCtcDraft(e.target.value.replace(/[^0-9.]/g, ''))}
                  onBlur={() => set({ ctc: ctcDraft || null })}
                  placeholder="e.g. 42"
                  className="h-12 w-40 rounded-xl border border-charcoal bg-black px-4 text-[16px] text-white placeholder:text-silver/60 focus:border-sky/60 focus:outline-none"
                />
              </Field>
            </div>
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-charcoal bg-near-black p-6">
          <p className="text-[13px] text-silver">From</p>
          <p className="mt-1 text-[17px] text-white">
            {getCompanyLadder(a.from.companyId)?.name} <span className="font-mono text-sky">{a.from.levelCode}</span>
          </p>
          <p className="text-[13px] text-silver">{fromLevel?.title}</p>
          <p aria-hidden="true" className="my-3 text-[20px] text-silver">↓</p>
          <p className="text-[13px] text-silver">To</p>
          <p className="mt-1 text-[17px] text-white">
            {getCompanyLadder(a.to.companyId)?.name} <span className="font-mono text-volt">{a.to.levelCode}</span>
          </p>
          <p className="text-[13px] text-silver">{toLevel?.title}</p>
          {toLevel && (
            <div className="mt-5 border-t border-charcoal pt-5">
              <p className="text-[13px] text-silver">Pay at the goal level (middle half)</p>
              <p className="mt-1 font-serif text-[22px] text-white">{payDisplay(toLevel).text}</p>
              <div className="mt-2">
                <LevelSources level={toLevel} />
              </div>
            </div>
          )}
          <div className="mt-6">
            <PrimaryButton
              disabled={!fromLevel || !toLevel}
              onClick={() => a.url.set({ view: 'plan', ctc: ctcDraft || null }, { state: { fromForm: true } })}
            >
              Build my plan
            </PrimaryButton>
          </div>
        </div>
      </aside>
    </div>
  );
}

const STATUS_COPY: Record<string, string> = {
  SAME_LEVEL: 'These two jobs are at the same level. Pick a goal one level up to see a promotion plan, or compare them in Company ladders.',
  TARGET_JUNIOR: 'The goal you picked is below your current level. Pick a higher level to see a plan.',
  UNREACHABLE: 'HireFlow could not find a path between these two levels in its ladder data.',
  TRACK_SWITCH_ONLY: 'This is a change of track rather than a promotion. HireFlow does not model track changes yet.',
};

function WorkingResult({ a }: { a: Answers }) {
  const plan = useMemo(() => {
    try {
      const ctc = parseFloat(a.ctc);
      return resolvePath(a.from, a.to, {
        performanceBracket: a.perf,
        yearsInCurrentLevel: a.years,
        currentAnnualCTC: !isNaN(ctc) && ctc > 0 ? Math.round(ctc * 100000) : undefined,
      });
    } catch {
      return null;
    }
  }, [a.from, a.to, a.perf, a.years, a.ctc]);
  const [showTemplate, setShowTemplate] = useState(false);

  if (!plan || plan.status !== 'SUCCESS') {
    return (
      <div className="max-w-2xl rounded-2xl border border-charcoal bg-near-black p-8">
        <ChangeAnswers />
        <h2 className="text-[26px] text-white">No plan for this pair yet</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-silver">{(plan && STATUS_COPY[plan.status]) ?? plan?.message ?? 'Something went wrong building this plan.'}</p>
        <Link to="/tools/career-path/company-ladders" className="mt-5 inline-block text-[14.5px] font-semibold text-sky hover:underline">
          Compare company ladders →
        </Link>
      </div>
    );
  }

  const fromName = getCompanyLadder(plan.sourceLevel.companyId)?.name ?? plan.sourceLevel.companyId;
  const toName = getCompanyLadder(plan.targetLevel.companyId)?.name ?? plan.targetLevel.companyId;
  const switches = plan.steps.filter((s) => s.isCompanySwitch);
  const pct = formatPctChange(plan.compJump.from, plan.compJump.to);
  const senior = ['SENIOR', 'STAFF', 'PRINCIPAL', 'DISTINGUISHED', 'L5_SENIOR', 'L6_STAFF'].includes(plan.targetLevel.equivalenceGroup);
  const now = new Date().getFullYear();

  const stops = [
    { when: 'Today', title: `${fromName} ${plan.sourceLevel.levelCode}`, note: plan.sourceLevel.title, tone: 'muted' as const },
    ...plan.steps.map((s, i) => ({
      when: `~${now + Math.round(s.cumulativeYears)}`,
      title: `${s.isCompanySwitch ? 'Switch to ' : ''}${getCompanyLadder(s.toLevel.companyId)?.name.replace(/ India$/, '') ?? ''} ${s.toLevel.levelCode}`,
      note: s.isCompanySwitch ? 'Interview and join' : `Promotion after ~${s.durationYears.likely} yrs`,
      tone: i === plan.steps.length - 1 ? ('volt' as const) : ('sky' as const),
    })),
  ];

  return (
    <div className="space-y-14">
      <header>
        <ChangeAnswers />
        <Eyebrow>Your plan</Eyebrow>
        <h2 className="mt-2 max-w-4xl text-[34px] leading-[1.08] text-white sm:text-[46px]">
          {fromName} {plan.sourceLevel.levelCode} <span className="text-silver">→</span> <span className="text-volt">{toName} {plan.targetLevel.levelCode}</span>
        </h2>
        <p className="mt-4 max-w-3xl text-[16.5px] leading-relaxed text-silver">
          {plan.steps.length} step{plan.steps.length === 1 ? '' : 's'}: {plan.steps.length - switches.length} promotion{plan.steps.length - switches.length === 1 ? '' : 's'} and {switches.length} company switch{switches.length === 1 ? '' : 'es'}. Usually {plan.totalTime.min}–{plan.totalTime.max} years, assuming a "{PERF.find((p) => p.value === a.perf)?.label}" rating.
        </p>

        <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat
            label="Pay change (estimate)"
            value={formatINRChange(plan.compJump.diff)}
            note={`${a.ctc ? 'Your pay' : `Typical ${plan.sourceLevel.levelCode} pay`} ${formatINR(plan.compJump.from)} → ${formatINR(plan.compJump.to)}${pct ? ` (${pct})` : ''}`}
            tone={plan.compJump.diff >= 0 ? 'volt' : 'white'}
          />
          <Stat label={`Pay at ${toName.replace(/ India$/, '')} ${plan.targetLevel.levelCode}`} value={payDisplay(plan.targetLevel).text} note="Middle half of reported pay" tone="sky" />
          <Stat label="Time" value={`${plan.totalTime.likely} yrs`} note={`Range ${plan.totalTime.min}–${plan.totalTime.max} yrs · ladder estimate`} />
        </div>

        <div className="mt-12">
          <Journey stops={stops} />
        </div>
      </header>

      <Section eyebrow="1 · Steps" title="What each step asks of you" lead="Promotions follow the ladder's own criteria. For company switches, HireFlow shows the level you'd interview for; it can't model the interview bar itself.">
        <div className="space-y-3">
          {plan.steps.map((s, i) => (
            <Disclosure
              key={s.stepIndex}
              defaultOpen={i === 0}
              header={
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5">
                  <span className="flex flex-wrap items-center gap-3 text-[17px] font-semibold text-white">
                    <span>
                      <span className="font-mono text-sky">{s.fromLevel.levelCode}</span> → <span className="font-mono text-volt">{s.toLevel.levelCode}</span>
                    </span>
                    <Pill tone={s.isCompanySwitch ? 'sky' : 'muted'}>{s.isCompanySwitch ? 'Company switch' : 'Promotion'}</Pill>
                  </span>
                  <span className="text-[14px] text-silver">
                    {s.durationYears.min}–{s.durationYears.max} yrs · about {s.durationYears.likely}
                  </span>
                </div>
              }
            >
              <StepDetail step={s} />
            </Disclosure>
          ))}
        </div>
      </Section>

      <Section eyebrow="2 · Pay" title="Pay along the way" lead="Total yearly CTC at each level, India offices.">
        <PayChart points={plan.compTimeline} caption={`Estimated total yearly pay from ${fromName} ${plan.sourceLevel.levelCode} to ${toName} ${plan.targetLevel.levelCode}.`} />
        <div className="mt-4">
          <LevelSources level={plan.targetLevel} />
        </div>
      </Section>

      {senior && (
        <Section eyebrow="3 · Choice ahead" title="At this level, the road forks" lead="From senior onwards you can grow as an engineer or as a manager. Pay bands are broadly similar.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              ['Engineer (IC)', 'Staff and principal roles: system design, technical direction across teams, multi-quarter technical bets.'],
              ['Manager', 'Engineering manager and above: hiring, growing people, delivery across a team, partnering with product.'],
            ].map(([t, b]) => (
              <div key={t} className="rounded-2xl border border-charcoal bg-near-black p-6">
                <p className="text-[20px] text-white">{t}</p>
                <p className="mt-2 text-[14.5px] leading-relaxed text-silver">{b}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section eyebrow={senior ? '4 · Now' : '3 · Now'} title="What to do next">
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ['Grow your scope', `Take ownership of a project bigger than your current level, the kind ${plan.steps[0]?.toLevel.levelCode ?? 'the next level'} is judged on.`],
            ['Keep the numbers', 'Write down the impact of each piece of work as you go: speed, cost, errors, revenue.'],
            ['Line up the case', 'Agree the promotion criteria with your manager about six months before the review cycle.'],
          ].map(([t, b], i) => (
            <li key={t} className="rounded-2xl border border-charcoal bg-near-black p-6">
              <span className="font-mono text-[13px] text-volt">0{i + 1}</span>
              <p className="mt-2 text-[19px] text-white">{t}</p>
              <p className="mt-2 text-[14.5px] leading-relaxed text-silver">{b}</p>
            </li>
          ))}
        </ol>
        {!TOOLS_HELD && switches.length > 0 && (
          <p className="mt-6 text-[15px] text-silver">
            Switching companies? <Link to="/tools/resume-checker" className="font-semibold text-sky hover:underline">Check your resume against a {toName.replace(/ India$/, '')} job post</Link>.
          </p>
        )}
      </Section>

      <div className="border-t border-charcoal pt-6">
        <button type="button" onClick={() => setShowTemplate(!showTemplate)} aria-expanded={showTemplate} className="text-[14px] font-semibold text-sky hover:underline cursor-pointer">
          {showTemplate ? 'Hide how timing is estimated' : 'How timing is estimated'}
        </button>
        {showTemplate && (
          <div className="mt-4 max-w-3xl space-y-3 text-[14px] leading-relaxed text-silver">
            <p>
              Each step's timing comes from the ladder's typical time in level, adjusted for your rating and the years you've already spent at your level. The per-level "stall rates" below are template estimates, not measured promotion data, so HireFlow does not turn them into a success percentage.
            </p>
            <div className="flex flex-wrap gap-2">
              {plan.probability.levelStallRates.map((r) => (
                <Pill key={r.companyId + r.levelCode}>
                  {getCompanyLadder(r.companyId)?.name.replace(/ India$/, '') ?? r.companyId} {r.levelCode}: ~{r.stallRate}% stall (template)
                </Pill>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
