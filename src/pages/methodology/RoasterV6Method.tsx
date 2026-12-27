// ============================================================
// How scoring works: the live score of the resume checker and TalentLens
// Every value shown here is read from V6_PARAMS and the V6 labels, so this page cannot drift
// from the engine.
// ============================================================

import React from 'react';
import { Target } from 'lucide-react';
import { HIREFLOW_VERSION } from '@/config/release';
import { V6_PARAMS } from '@/features/ats/v6/params';
import { fitFromLevels, fitWithRange, gradeFor } from '@/features/ats/v6/score';
import { LEVEL_HINT, LEVEL_LABEL, LEVEL_ORDER, TAG_HINT, TAG_LABEL, TAG_ORDER, ELIGIBILITY_LABEL, fitMethodLines, rangeText } from '@/features/ats/v6/labels';
import type { EvidenceLevel, RequirementRow, ScoredTag } from '@/features/ats/v6/types';

const ex = (tag: ScoredTag, level: EvidenceLevel, unsure = false): RequirementRow => ({
  id: `${tag}-${level}-${Math.random()}`,
  tag,
  jdQuote: '',
  skillIds: [],
  label: '',
  level,
  resumeQuote: null,
  source: 'rules',
  unsure,
  advice: [],
  fix: null,
});

// The worked example from the plan: 8 Required, 3 Preferred, 4 Duties, one Required row waiting for an answer.
const WORKED: RequirementRow[] = [
  ex('required', 'work'), ex('required', 'work'), ex('required', 'work'), ex('required', 'work'),
  ex('required', 'project', true), ex('required', 'project'), ex('required', 'listed'), ex('required', 'missing'),
  ex('preferred', 'project'), ex('preferred', 'missing'), ex('preferred', 'missing'),
  ex('duties', 'work'), ex('duties', 'work'), ex('duties', 'missing'), ex('duties', 'missing'),
];

export function RoasterV6Method() {
  const p = V6_PARAMS;
  const credit: Record<EvidenceLevel, number | string> = { work: 1, project: `${p.thetaProjectThin} to ${p.thetaProjectDeep}`, listed: p.thetaListed, learning: p.thetaLearning, missing: 0, contradicted: 0 };
  const worked = fitWithRange(WORKED)!;
  const workedFit = fitFromLevels(WORKED)!;
  const weights: Record<ScoredTag, number> = { required: 1 - p.wPreferred - p.wDuties, preferred: p.wPreferred, duties: p.wDuties };

  return (
    <section className="space-y-6" id="fit-score" data-testid="methodology-v6">
      <div className="flex flex-wrap items-center gap-2">
        <Target className="h-5 w-5 text-volt" />
        <h2 className="text-xl font-bold text-white uppercase tracking-wider">Fit score and Resume quality score</h2>
        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold border border-pale-yellow/60 text-pale-yellow">
          {p.calibrated ? HIREFLOW_VERSION : `Provisional · ${HIREFLOW_VERSION}`}
        </span>
      </div>
      <p className="text-sm text-foreground leading-relaxed max-w-4xl">
        Every check gives two separate numbers. The <strong className="text-white">Fit score</strong> (0–100, with an A–D grade and a range)
        says how much of this job post your resume shows, with a quoted line for each item. The{' '}
        <strong className="text-white">Resume quality score</strong> (0–100) checks the resume itself and never changes the Fit score.
        There are no hidden bonuses: your college, a company name or a percentage on its own adds nothing.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-md border border-charcoal bg-surface p-5 space-y-3">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">1. The post is read in its own groups</h3>
          <ul className="text-xs text-foreground space-y-1.5">
            {TAG_ORDER.map((t) => (
              <li key={t}>
                <strong className="text-white">{TAG_LABEL[t]}</strong> ({t === 'required' ? '' : 'up to '}{Math.round(weights[t] * 100)}% of the score): {TAG_HINT[t]}
              </li>
            ))}
            <li><strong className="text-white">Eligibility</strong> ({Object.values(ELIGIBILITY_LABEL).join(', ')}): checked as meets / check / does not meet, never scored. Failing one makes the grade D.</li>
            <li><strong className="text-white">Company context</strong> (&ldquo;our teams use…&rdquo;): never scored.</li>
          </ul>
          <p className="text-[11px] text-silver">A post with no headings is read as all Required, and the report says so.</p>
        </div>

        <div className="rounded-md border border-charcoal bg-surface p-5 space-y-3">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">2. Each item gets one evidence level</h3>
          <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-foreground">
            <thead className="text-silver uppercase font-mono text-[10px]">
              <tr><th className="py-1">Level</th><th className="py-1">Credit</th><th className="py-1">Meaning</th></tr>
            </thead>
            <tbody className="divide-y divide-charcoal">
              {LEVEL_ORDER.map((l) => (
                <tr key={l}>
                  <td className="py-1.5 font-semibold text-white">{LEVEL_LABEL[l]}</td>
                  <td className="py-1.5 font-mono text-volt">{credit[l]}</td>
                  <td className="py-1.5">{LEVEL_HINT[l]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="text-[11px] text-silver">
            &ldquo;Any of&rdquo; lists (Kafka or RabbitMQ) take the best one you show, and so do lists of examples (&ldquo;tools such as Jenkins or GoCD&rdquo;).
            When the post adds &ldquo;or similar&rdquo;, another tool of the same kind meets it too. A skill your resume only implies, or a
            related tool, becomes advice on the row, never credit. When a line shows a
            skill without naming it, HireFlow asks you one Yes or No question, and your answer settles it.
          </p>
        </div>
      </div>

      <div className="rounded-md border border-charcoal bg-surface p-5 space-y-3">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">3. How the numbers are worked out</h3>
        <ul className="text-xs text-foreground list-disc pl-5 space-y-1">
          {fitMethodLines().map((l) => <li key={l}>{l}</li>)}
        </ul>
        <div className="mt-3 rounded border border-charcoal bg-black p-4 text-xs text-foreground space-y-1 font-mono">
          <div className="text-silver">Worked example: 8 Required (4 work, 2 project with one waiting for your answer, 1 listed, 1 not found), 3 Preferred, 4 Duties</div>
          <div>Fit score = <span className="text-white font-bold">{workedFit}</span> · Grade <span className="text-white font-bold">{gradeFor(workedFit, false)}</span> · Range {rangeText(worked)}</div>
        </div>
      </div>

      <div className="rounded-md border border-charcoal bg-surface p-5 space-y-2">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">4. What is still provisional</h3>
        <p className="text-xs text-foreground leading-relaxed">
          {p.calibrated
            ? 'The level credits, group weights and grade cut-offs were fitted to decisions by human screeners on a labelled set.'
            : `The values above (project ${p.thetaProjectThin} to ${p.thetaProjectDeep}, listed ${p.thetaListed}, Preferred ${p.wPreferred}, Duties ${p.wDuties}, grade cut-offs ${p.cutA}/${p.cutB}/${p.cutC}) are starting values. They will be fitted to decisions by human screeners on a labelled set of resume and job pairs; until then every report is marked provisional.`}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-md border border-charcoal bg-surface p-5 space-y-2">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">5. When there is no score</h3>
          <p className="text-xs text-foreground leading-relaxed">
            Some job posts say too little to be fair to you: a tech job that names no skill or only one, or a post where most
            requirements could not be read. The report then says &ldquo;Not scored&rdquo; and gives the reason, instead of a number
            that would mislead you.
          </p>
        </div>
        <div className="rounded-md border border-charcoal bg-surface p-5 space-y-2">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">6. What AI does, and does not do</h3>
          <p className="text-xs text-foreground leading-relaxed">
            AI reads your resume against the job, points to lines and suggests clearer wording for weak ones. Every line it points to
            is checked word for word against your resume, and wording that adds a tool, number or claim you did not write is dropped. AI
            never gives the score.
          </p>
        </div>
        <div className="rounded-md border border-charcoal bg-surface p-5 space-y-2">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">7. Older saved scans</h3>
          <p className="text-xs text-foreground leading-relaxed">
            Scans saved before 11 Dec 2026 keep the score they got from the older rules, so the two should not be compared. Check the
            resume again to get a score from the rules on this page.
          </p>
        </div>
      </div>
    </section>
  );
}
