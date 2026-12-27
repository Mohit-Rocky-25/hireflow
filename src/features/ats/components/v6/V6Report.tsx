// ============================================================
// ATS Resume Roaster V6 — report components
// Every number comes from RoasterReportV6; nothing here computes a score.
// ============================================================

import React from 'react';
import type { EvidenceLevel, RequirementRow, RoasterReportV6, ScoredTag } from '../../v6/types';
import {
  ELIGIBILITY_LABEL,
  ELIGIBILITY_STATUS_LABEL,
  FIT_SCORE_NAME,
  LEVEL_HINT,
  LEVEL_LABEL, levelText,
  LEVEL_ORDER,
  QUALITY_FIX,
  QUALITY_SCORE_NAME,
  TAG_HINT,
  TAG_LABEL,
  TAG_ORDER,
  fitMethodLines,
  gradeLabel,
  provisionalText,
  rangeText,
  fitScoreText,
  fitWithheld,
  NOT_SCORED,
  FIX_RULE_LABEL,
  requiredShown,
  requiredShownNote,
  firstName,
  quoteLine,
  throughText,
} from '../../v6/labels';
import { CopyLine, RewriteCard } from '../RewriteCard';
import { GET_REWRITES, REWRITES_IDLE, REWRITES_LOADING, REWRITES_NOTE, type RewriteState } from '../../aiRewrites';
import { skillLine } from '../../v6/skillLine';
import { LEVEL_RANK } from '../../v6/levels';
import { MAX_QUESTIONS } from '../../v6/questions';
import { V6_STYLES, type V6Variant } from './styles';
import { firstLookFixes, FIRST_LOOK_NOTE, FIRST_LOOK_TITLE } from '../../v6/firstLook';
import { POST_TERM_LABEL } from '../../v6/postTerms';
import { HIREFLOW_VERSION } from '../../../../config/release';
import { ReportErrorModal } from '../../../../components/common/ReportErrorModal';

interface BaseProps {
  report: RoasterReportV6;
  variant: V6Variant;
}

/** Answers one of the report's Yes / No questions; the report is then worked out again. */
export type AnswerUse = (key: string, yes: boolean) => void;

const YesNo: React.FC<{ skill: string; onAnswer: (yes: boolean) => void; className: string }> = ({ skill, onAnswer, className }) => (
  <div className="flex gap-2 shrink-0" role="group" aria-label={`Did you use ${skill}?`}>
    <button type="button" className={className} onClick={() => onAnswer(true)} data-testid="v6-answer-yes">
      Yes
    </button>
    <button type="button" className={className} onClick={() => onAnswer(false)} data-testid="v6-answer-no">
      No
    </button>
  </div>
);

// ── Quick check: lines that show a skill without naming it ──
export const V6Questions: React.FC<BaseProps & { onAnswer?: AnswerUse }> = ({ report, variant, onAnswer }) => {
  const s = V6_STYLES[variant];
  const open = report.questions ?? [];
  if (!onAnswer || open.length === 0) return null;
  return (
    <section className={s.card} data-testid="v6-questions" aria-label="Quick check">
      <div>
        <h2 className={s.title}>Quick check</h2>
        <p className={`${s.muted} mt-1`}>These lines look like skills the job asks for, but they never name them. Your answer updates the score.</p>
      </div>
      <ul className="space-y-3">
        {open.slice(0, MAX_QUESTIONS).map((q) => (
          <li key={q.key} className={`${s.inset} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
            <div className="space-y-1">
              <p className={s.heading}>{q.text}</p>
              <p className={s.quote}>&ldquo;{q.line}&rdquo;</p>
            </div>
            <YesNo skill={q.skill} className={s.quiet} onAnswer={(yes) => onAnswer(q.key, yes)} />
          </li>
        ))}
      </ul>
      {open.length > MAX_QUESTIONS && <p className={s.muted}>{open.length - MAX_QUESTIONS} more after these.</p>}
    </section>
  );
};

export { requiredShown };

// ── "This looks wrong": an email the person sends themselves, with the score but no resume or job text ──
export const V6ReportWrong: React.FC<{ report: RoasterReportV6; targetRole?: string | null; className?: string; email?: string | null }> = ({ report, targetRole, className, email }) => (
  <ReportErrorModal
    about={targetRole ? `Resume check for ${targetRole}` : 'Resume check'}
    kind="result"
    facts={[`Result: ${fitScoreText(report)}`, `Version: ${HIREFLOW_VERSION}`]}
    triggerButtonText="Something looks wrong? Tell us"
    {...(className ? { triggerButtonClassName: className } : {})}
    {...(email !== undefined ? { email } : {})}
  />
);

// ── Fit header: score, range, grade, summary, eligibility, quality ──
export const V6FitHeader: React.FC<BaseProps & { children?: React.ReactNode; targetRole?: string | null }> = ({ report, variant, children, targetRole }) => {
  const s = V6_STYLES[variant];
  const prov = provisionalText(report);
  const req = requiredShown(report);
  const pref = report.counts.preferred;
  const prefTotal = LEVEL_ORDER.reduce((n, l) => n + pref[l], 0);
  const withheld = fitWithheld(report);
  return (
    <section className={s.card} data-testid="v6-fit-header" aria-label="Fit score">
      {children}
      <div className="flex flex-col lg:flex-row gap-6 lg:items-center">
        <div className={`${s.inset} lg:w-[240px] shrink-0 text-center`}>
          <div className={s.eyebrow}>{FIT_SCORE_NAME}</div>
          {withheld ? (
            <>
              <div className={`${s.figure} text-[32px] mt-3`} data-testid="v6-fit-score">
                {NOT_SCORED}
              </div>
              <div className={`${s.muted} mt-2`} data-testid="v6-fit-withheld">
                No number is shown, because it would not be fair.
              </div>
            </>
          ) : (
            <>
              <div className={`${s.figure} text-[56px] mt-1`} data-testid="v6-fit-score">
                {report.fit.value}
                <span className={`${s.muted} text-base font-normal`}> / 100</span>
              </div>
              <div className={`${s.muted} mt-1`} data-testid="v6-fit-range">
                Range {rangeText(report.fit)}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span className={s.grade} data-testid="v6-grade">
                  Grade {report.fit.grade}
                </span>
                {prov && <span className={s.provisional} data-testid="v6-provisional">{prov}</span>}
              </div>
            </>
          )}
        </div>

        <div className="flex-1 space-y-3">
          <div>
            <div className={s.eyebrow}>How well this resume shows what the post asks for</div>
            {targetRole && <div className={`${s.muted} mt-0.5`} data-testid="v6-target-role">Target role: {targetRole}</div>}
            <h2 className={`${s.title} mt-1`}>{gradeLabel(report)}</h2>
            <p className={`${s.body} mt-1`} data-testid="v6-summary">{report.summary}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={s.inset}>
              <div className={s.eyebrow}>Required shown</div>
              <div className={`${s.figure} text-2xl mt-1`}>{req.total ? `${req.shown} / ${req.total}` : '—'}</div>
              <div className={s.muted}>{requiredShownNote(report)}</div>
            </div>
            <div className={s.inset}>
              <div className={s.eyebrow}>Preferred shown</div>
              <div className={`${s.figure} text-2xl mt-1`}>
                {prefTotal ? `${pref.work + pref.project + pref.listed} / ${prefTotal}` : '—'}
              </div>
              <div className={s.muted}>{prefTotal ? 'Nice-to-have items' : 'None in this post'}</div>
            </div>
            <div className={s.inset}>
              <div className={s.eyebrow}>{QUALITY_SCORE_NAME}</div>
              <div className={`${s.figure} text-2xl mt-1`} data-testid="v6-quality-score">
                {report.quality.value} <span className={`${s.muted} text-sm font-normal`}>/ 100</span>
              </div>
              <div className={s.muted}>Format and bullets, scored separately</div>
            </div>
          </div>
        </div>
      </div>

      <V6EligibilityStrip report={report} variant={variant} />

      <details className={s.inset}>
        <summary className={`${s.heading} cursor-pointer`}>How the Fit score works</summary>
        <ul className={`${s.body} mt-2 list-disc pl-5 space-y-1`}>
          {fitMethodLines().map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {report.limits.length > 0 && (
          <>
            <div className={`${s.eyebrow} mt-3`}>Limits of this report</div>
            <ul className={`${s.muted} mt-1 list-disc pl-5 space-y-1`} data-testid="v6-limits">
              {report.limits.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
      </details>
      <V6ReportWrong report={report} targetRole={targetRole} className={s.link} />
    </section>
  );
};

// ── Eligibility strip ──
export const V6EligibilityStrip: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  if (report.eligibility.length === 0) return null;
  return (
    <div data-testid="v6-eligibility">
      <div className={s.eyebrow}>Eligibility the post states</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {report.eligibility.map((e, i) => (
          <span
            key={`${e.kind}-${i}`}
            className={s.eligibility[e.status]}
            title={[`Post: ${quoteLine(e.jdQuote)}`, e.resumeQuote ? `Resume: ${e.resumeQuote}` : '', e.note].filter(Boolean).join('\n')}
          >
            {e.headline ?? `${ELIGIBILITY_LABEL[e.kind]}: ${ELIGIBILITY_STATUS_LABEL[e.status]}`}
          </span>
        ))}
      </div>
      {report.eligibility
        .filter((e) => e.kind === 'years' && e.status !== 'pass')
        .map((e) => (
          <p key="years-note" className={`${s.body} mt-2`} data-testid="v6-years-note">
            {e.note}
          </p>
        ))}
      {report.fit.notEligible && (
        <p className={`${s.warn} mt-2`}>
          Your resume does not meet a condition the post states, so the grade is D. If the resume is wrong about this, fix it there first.
        </p>
      )}
    </div>
  );
};

// ── Project Brief links (D6): open in a new tab so the report is never lost ──
const briefHref = (label: string) => `/tools/build-briefs?skill=${encodeURIComponent(firstName(label))}`;
const needsProof = (level: string) => level !== 'work' && level !== 'project';

const BriefLink: React.FC<{ label: string; className: string }> = ({ label, className }) => (
  <a href={briefHref(label)} target="_blank" rel="noopener noreferrer" className={className} data-testid="v6-brief-link">
    Project Brief for {label} (opens in a new tab)
  </a>
);

// ── Fix first ──
const RULE_LABEL = FIX_RULE_LABEL;

export const V6FixFirst: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  if (report.fixFirst.length === 0) return null;
  return (
    <section className={s.card} data-testid="v6-fix-first" aria-label="Fix first">
      <div className="flex items-center justify-between gap-2">
        <h2 className={s.title}>Fix first</h2>
        <span className={s.muted}>In order of what helps most; no points promised</span>
      </div>
      <ol className="grid md:grid-cols-3 gap-3">
        {report.fixFirst.map((f, i) => {
          const row = f.rowId ? report.requirements.find((r) => r.id === f.rowId) : undefined;
          return (
            <li key={i} className={`${s.inset} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className={s.eyebrow}>#{i + 1}</span>
                <span className={s.chip}>{RULE_LABEL[f.rule]}</span>
              </div>
              <p className={s.body}>{f.text}</p>
              {row && needsProof(row.level) && !row.notScored && <BriefLink label={row.label} className={s.link} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

// ── The first look: the line a recruiter reads first under each entry (shown, not scored) ──
export const V6FirstLook: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  const fixes = firstLookFixes(report.firstLook ?? []);
  if (fixes.length === 0) return null;
  return (
    <section className={s.card} data-testid="v6-first-look" aria-label={FIRST_LOOK_TITLE}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={s.title}>{FIRST_LOOK_TITLE}</h2>
        <span className={s.muted}>Not scored</span>
      </div>
      <p className={s.muted}>{FIRST_LOOK_NOTE}</p>
      <ul className="space-y-2">
        {fixes.map((e) => (
          <li key={e.title} className={`${s.inset} space-y-1.5`}>
            <span className={s.heading}>{e.title}</span>
            {e.moveUp && (
              <>
                <p className={s.body}>Move this line to the top:</p>
                <p className={s.quote}>&ldquo;{e.moveUp}&rdquo;</p>
                <p className={s.muted}>It is read before &ldquo;{e.first}&rdquo;, which says less.</p>
              </>
            )}
            {e.tooMany && <p className={s.body}>{e.lines} lines under one entry: keep the {MANY_LINES_SHOWN} that say most, and cut the rest.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
};
const MANY_LINES_SHOWN = 5;

// ── Terms the post states beyond skills (shown, not scored) ──
export const V6PostTerms: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  const terms = report.postTerms ?? [];
  if (terms.length === 0) return null;
  return (
    <section className={s.card} data-testid="v6-post-terms" aria-label="Other terms in the post">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={s.title}>Other terms in the post</h2>
        <span className={s.muted}>Not scored</span>
      </div>
      <ul className="space-y-2">
        {terms.map((t) => (
          <li key={t.kind} className={`${s.inset} space-y-1`}>
            <span className={s.heading}>{POST_TERM_LABEL[t.kind]}</span>
            <p className={s.muted}>The post says: &ldquo;{quoteLine(t.jdQuote)}&rdquo;</p>
            {t.resumeQuote && <p className={s.muted}>Your resume says: &ldquo;{t.resumeQuote}&rdquo;</p>}
            <p className={s.body}>{t.advice}</p>
          </li>
        ))}
      </ul>
    </section>
  );
};

// ── Post lines no skill was read from (shown, not scored) ──
export const V6UncheckedAsks: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  const asks = report.uncheckedAsks ?? [];
  if (asks.length === 0) return null;
  return (
    <section className={s.card} data-testid="v6-unchecked-asks" aria-label="The post also asks for">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={s.title}>The post also asks for</h2>
        <span className={s.muted}>HireFlow cannot check these · Not scored</span>
      </div>
      <ul className="space-y-2">
        {asks.map((a) => (
          <li key={a.text} className={`${s.inset} space-y-1`}>
            <span className={s.heading}>{a.text}</span>
            <span className={`${s.muted} ml-2`}>{TAG_LABEL[a.tag]}</span>
            {a.resumeQuote && <p className={s.muted}>Closest line in your resume: &ldquo;{a.resumeQuote}&rdquo;</p>}
            <p className={s.body}>
              {a.soft
                ? 'An interview judges this. Have one real example ready.'
                : a.resumeQuote
                  ? 'Check that this line plainly shows it, in the post’s own words.'
                  : 'If you have done this, add a line that says so. If not, it is a gap.'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};

// ── Level breakdown per tag (Overview) ──
export const V6LevelBreakdown: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  const tags = TAG_ORDER.filter((t) => LEVEL_ORDER.some((l) => report.counts[t][l] > 0));
  if (tags.length === 0) {
    return (
      <section className={s.card}>
        <p className={s.body}>No skills were found in this job post, so there is nothing to score against.</p>
      </section>
    );
  }
  return (
    <section className={s.card} data-testid="v6-level-breakdown" aria-label="Evidence by group">
      <h3 className={s.title}>What the post asks for, and what your resume shows</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className={s.eyebrow}>
              <th className="py-2 pr-3">Group</th>
              {LEVEL_ORDER.map((l) => (
                <th key={l} className="py-2 px-2" title={LEVEL_HINT[l]}>
                  {LEVEL_LABEL[l]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tags.map((t) => (
              <tr key={t} className={s.divider}>
                <td className="py-2 pr-3">
                  <div className={s.heading}>{TAG_LABEL[t]}</div>
                  <div className={s.muted}>{TAG_HINT[t]}</div>
                </td>
                {LEVEL_ORDER.map((l) => (
                  <td key={l} className={`py-2 px-2 ${s.figure} text-lg`}>
                    {report.counts[t][l] || <span className={s.muted}>0</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={s.muted}>
        Read the job post as {report.readMode === 'rules_plus_ai' ? 'rules plus AI reading (every AI quote checked against your resume)' : 'rules only'}.
        {report.jdUnsectioned ? ' The post had no section headings, so every skill was treated as Required.' : ''}
      </p>
    </section>
  );
};

// ── Requirement table (Skills) ──
type Filter = 'all' | ScoredTag;

export const V6RequirementTable: React.FC<BaseProps & { onAnswer?: AnswerUse }> = ({ report, variant, onAnswer }) => {
  const s = V6_STYLES[variant];
  const [filter, setFilter] = React.useState<Filter>('all');
  const present = TAG_ORDER.filter((t) => report.requirements.some((r) => r.tag === t));
  const rows = report.requirements.filter((r) => filter === 'all' || r.tag === filter);
  return (
    <section className={s.card} data-testid="v6-requirements" aria-label="Requirements">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className={s.title}>Requirements from the job post</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by group">
          {(['all', ...present] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              data-testid={`v6-filter-${f}`}
              className={filter === f ? s.chipActive : s.chip}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? `All (${report.requirements.length})` : `${TAG_LABEL[f]} (${report.requirements.filter((r) => r.tag === f).length})`}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className={s.body}>No skills were found in this part of the post.</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <V6RequirementItem key={r.id} row={r} variant={variant} onAnswer={onAnswer} />
          ))}
        </ul>
      )}
    </section>
  );
};

const V6RequirementItem: React.FC<{ row: RequirementRow; variant: V6Variant; onAnswer?: AnswerUse }> = ({ row, variant, onAnswer }) => {
  const s = V6_STYLES[variant];
  return (
    <li className={`${s.divider} py-3 space-y-1.5`} data-testid="v6-requirement-row" data-level={row.level} data-tag={row.tag}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className={s.heading}>{row.label}</span>
          <span className={`${s.muted} ml-2`}>{TAG_LABEL[row.tag]}</span>
          {row.notScored && <span className={`${s.muted} ml-2`}>· not counted in Fit</span>}
          {row.skillIds.length > 1 && (
            <span className={`${s.muted} ml-2`}>
              (any one of {row.options ? row.options.filter((o) => !/^or_/.test(o)).join(', ') : row.skillIds.length})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {row.source === 'ai_verified' && (row.aiRequirement || row.resumeQuote) && (
            <span className={s.muted} title={row.aiRequirement ? 'AI read this requirement in the post; HireFlow has no entry of its own for it.' : 'AI linked this line to the skill; HireFlow checked that the line is in your resume.'}>
              read by AI
            </span>
          )}
          {row.confirmed && <span className={s.muted}>confirmed by you</span>}
          <span className={s.level[row.level]} title={LEVEL_HINT[row.level]}>
            {levelText(row)}
          </span>
        </div>
      </div>
      <p className={s.muted}>Post: &ldquo;{quoteLine(row.jdQuote)}&rdquo;</p>
      {row.resumeQuote && <p className={s.quote}>Your resume: &ldquo;{row.resumeQuote}&rdquo;</p>}
      {row.resumeQuote && row.through && <p className={s.muted}>{throughText(row)}</p>}
      {row.ask && onAnswer && (
        <div className="flex flex-wrap items-center gap-3">
          <p className={s.heading}>{row.ask.text}</p>
          <YesNo skill={row.ask.skill} className={s.quiet} onAnswer={(yes) => onAnswer(row.ask!.key, yes)} />
        </div>
      )}
      {row.advice.map((a, i) => (
        <p key={i} className={s.muted}>
          {a.kind === 'implied' ? 'Implied: ' : 'Transferable: '}
          {a.text}
        </p>
      ))}
      {row.fix && <p className={s.body}>{row.fix}</p>}
      {needsProof(row.level) && !row.notScored && <BriefLink label={row.label} className={s.link} />}
    </li>
  );
};

// ── Quality checks (Resume Audit) ──
export const V6QualityChecks: React.FC<BaseProps> = ({ report, variant }) => {
  const s = V6_STYLES[variant];
  return (
    <section className={s.card} data-testid="v6-quality-checks" aria-label="Resume quality">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={s.title}>
          {QUALITY_SCORE_NAME}: {report.quality.value} / 100
        </h3>
        <span className={s.muted}>{report.qualityChecks.length} checks; what your lines say counts most. It does not change the Fit score.</span>
      </div>
      <ul className="space-y-3">
        {report.qualityChecks.map((c) => {
          const pct = Math.round(c.score * 100);
          return (
            <li key={c.id} className={`${s.inset} space-y-1.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className={s.heading}>{c.label}</span>
                <span className={`${s.figure} text-sm`}>{c.kind === 'pass_fail' ? (c.score >= 1 ? 'Pass' : 'Fix') : `${pct}%`}</span>
              </div>
              <div className={s.barTrack} aria-hidden="true">
                <div className={s.bar} style={{ width: `${pct}%` }} />
              </div>
              <p className={s.muted}>{c.detail}</p>
              {c.score < 1 && <p className={s.body}>{QUALITY_FIX[c.id].action}</p>}
              {c.score < 1 && c.id === 'skills_used' && c.examples.length > 0 ? (
                <p className={s.muted}>{QUALITY_FIX[c.id].examplesLabel}: {c.examples.join(', ')}</p>
              ) : (
                c.score < 1 &&
                c.examples.slice(0, 2).map((e, i) => (
                  <p key={i} className={s.quote}>{QUALITY_FIX[c.id].examplesLabel}: &ldquo;{e}&rdquo;</p>
                ))
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

// ── What to change in your resume (Overview) ──
// Concrete edits, in order: rewrite weak bullets, show skills the post asks for, fix format, state eligibility.
// Every suggestion is built from the candidate's own lines; [brackets] mark what only they can fill in.

const MAX_REWRITES = 3;
const MAX_SKILL_CHANGES = 6;

/** Where a fresh scan's AI rewrites stand. Saved reports pass none and show what was saved. */
export interface Rewriting extends RewriteState {
  onGet: () => void;
}

/** The weak lines of a resume with their AI versions; the Resume Checker and TalentLens show the same block. */
export const V6RewriteLines: React.FC<BaseProps & { rewriting?: Rewriting; role?: string | null }> = ({ report, variant, rewriting, role }) => {
  const s = V6_STYLES[variant];
  const [allLines, setAllLines] = React.useState(false);
  const rewrites = [...(report.learning.rewrites ?? [])].sort((a, b) => a.score - b.score);
  return (
    <>
      {rewriting?.status === 'loading' && <p className={s.body} role="status">{REWRITES_LOADING}</p>}
      {(rewriting?.status === 'failed' || rewriting?.status === 'idle') && (
        <div className="flex flex-wrap items-center gap-3" role={rewriting.status === 'failed' ? 'status' : undefined} data-testid="v6-get-rewrites">
          <button type="button" className={s.quiet} onClick={rewriting.onGet}>
            {GET_REWRITES}
          </button>
          <span className={s.muted}>{rewriting.message || REWRITES_IDLE}</span>
        </div>
      )}
      {rewrites.slice(0, allLines ? undefined : MAX_REWRITES).map((rw) => (
        <RewriteCard key={rw.originalBullet} rewrite={rw} role={role} waiting={rewriting && (rewriting.status === 'loading' ? 'loading' : 'stopped')} />
      ))}
      <p className={s.muted}>
        {rewrites.some((rw) => rw.ai) ? REWRITES_NOTE : 'Lines that already say what you did are left alone. A percentage is never needed; write only what is true.'}
      </p>
      {rewrites.length > MAX_REWRITES && !allLines && (
        <button type="button" className={s.quiet} onClick={() => setAllLines(true)}>
          Show all {rewrites.length} lines
        </button>
      )}
    </>
  );
};

export const V6ChangesPanel: React.FC<BaseProps & { onShowAll?: (tab: 'skills' | 'audit' | 'learning_path') => void; rewriting?: Rewriting; role?: string | null }> = ({
  report,
  variant,
  onShowAll,
  rewriting,
  role,
}) => {
  const s = V6_STYLES[variant];
  const rewrites = [...(report.learning.rewrites ?? [])].sort((a, b) => a.score - b.score);
  const exampleFor = new Map(report.learning.items.map((i) => [i.skillId, i.exampleBullet] as const));
  const tagRank: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
  const skillChanges = report.requirements
    .filter((r) => needsProof(r.level) || r.advice.length > 0)
    .sort((a, b) => tagRank[a.tag] - tagRank[b.tag] || LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
  const formatFixes = report.qualityChecks.filter((c) => c.score < 1).sort((a, b) => a.score - b.score);
  const toState = report.eligibility.filter((e) => e.status !== 'pass');

  const total = Math.min(rewrites.length, MAX_REWRITES) + skillChanges.length + formatFixes.length + toState.length;

  return (
    <section className={s.card} data-testid="v6-changes" aria-label="What to change in your resume">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={s.title}>What to change in your resume</h3>
        <span className={s.muted} data-testid="v6-changes-count">
          {rewrites.length} line{rewrites.length === 1 ? '' : 's'} to improve · {skillChanges.length} skill
          {skillChanges.length === 1 ? '' : 's'} to show · {formatFixes.length} format fix{formatFixes.length === 1 ? '' : 'es'}
        </span>
      </div>
      {total === 0 && <p className={s.body}>Nothing to change for this post: every item it asks for is shown in a work or project bullet.</p>}

      {rewrites.length > 0 && (
        <div className="space-y-3" data-testid="v6-changes-rewrites">
          <div className={s.eyebrow}>Make these lines clearer</div>
          <V6RewriteLines report={report} variant={variant} rewriting={rewriting} role={role} />
        </div>
      )}

      {skillChanges.length > 0 && (
        <div className="space-y-3" data-testid="v6-changes-skills">
          <div className={s.eyebrow}>Show what the post asks for</div>
          {/* The advice is the same for every skill of a kind, so it is said once here, not in each card. */}
          {skillChanges.some((r) => r.level === 'listed') && (
            <p className={s.muted}>For a skill you list but never show: add one bullet under a job or project where you used it, saying what you did, where, and what came of it.</p>
          )}
          {skillChanges.some((r) => r.level === 'missing' && !r.advice[0]) && (
            <p className={s.muted}>For a skill not on your resume: if you have used it, add a bullet; if not, the Learning tab shows how to build proof first.</p>
          )}
          {skillChanges.slice(0, MAX_SKILL_CHANGES).map((r) => {
            const example =
              r.skillIds.map((id) => exampleFor.get(id)).find(Boolean) ?? skillLine(r.label, report.computerScience);
            const notUsedYet = r.level === 'missing' || r.level === 'learning' || r.level === 'contradicted';
            return (
              <div key={r.id} className={`${s.inset} space-y-1.5`} data-testid="v6-change-skill">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={s.heading}>
                    {r.label} <span className={s.muted}>· {TAG_LABEL[r.tag]}</span>
                  </span>
                  <span className={s.level[r.level]}>{levelText(r)}</span>
                </div>
                {(r.level === 'listed' || r.level === 'learning') && r.resumeQuote && (
                  <p className={s.quote}>Your resume only says: &ldquo;{r.resumeQuote}&rdquo;</p>
                )}
                {(r.level === 'contradicted' || r.level === 'learning' || r.advice[0]) && (
                  <p className={s.body}>
                    {r.level === 'contradicted' ? `Your resume says you have not used ${r.label} yet. Do not claim it until you have built something with it.` : r.level === 'learning' ? r.fix : r.advice[0]!.text}
                  </p>
                )}
                {example && r.level === 'listed' && (
                  <div className="flex items-start justify-between gap-2">
                    <p className={s.muted}>Line to adapt: {example}</p>
                    <CopyLine text={example} />
                  </div>
                )}
                {notUsedYet && example && <p className={s.muted}>Resume line once it is true: {example}</p>}
              </div>
            );
          })}
          {skillChanges.length > MAX_SKILL_CHANGES && onShowAll && (
            <button type="button" className={s.link} onClick={() => onShowAll('skills')}>
              See all {skillChanges.length} in Skills
            </button>
          )}
        </div>
      )}

      {formatFixes.length > 0 && (
        <div className="space-y-2" data-testid="v6-changes-format">
          <div className={s.eyebrow}>Fix the format</div>
          <ul className="space-y-2">
            {formatFixes.map((c) => (
              <li key={c.id} className={s.inset}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className={s.heading}>{c.label}</span>
                  <span className={s.muted}>{c.detail}</span>
                </div>
                <p className={s.body}>{QUALITY_FIX[c.id].action}</p>
                {c.examples.length > 0 &&
                  !(rewrites.length > 0 && (c.id === 'clear_bullets' || c.id === 'measured_results')) &&
                  (c.id === 'skills_used' ? (
                    <p className={s.muted}>
                      {QUALITY_FIX[c.id].examplesLabel}: {c.examples.join(', ')}
                    </p>
                  ) : (
                    c.examples.map((e) => (
                      <p key={e} className={s.quote}>
                        {QUALITY_FIX[c.id].examplesLabel}: &ldquo;{e}&rdquo;
                      </p>
                    ))
                  ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {toState.length > 0 && (
        <div className="space-y-2" data-testid="v6-changes-eligibility">
          <div className={s.eyebrow}>State these clearly</div>
          <ul className="space-y-2">
            {toState.map((e, i) => (
              <li key={`${e.kind}-${i}`} className={s.inset}>
                <span className={s.heading}>
                  {e.headline ?? `${ELIGIBILITY_LABEL[e.kind]}: ${ELIGIBILITY_STATUS_LABEL[e.status]}`}
                </span>
                <p className={s.muted}>The post says: &ldquo;{quoteLine(e.jdQuote)}&rdquo;</p>
                {e.note && <p className={s.body}>{e.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
