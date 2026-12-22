// ============================================================
// HireFlow — "How we read your resume" panel.
// The AI reading now feeds the score itself (engine/aiEvidenceMerge.ts). This panel only reports what it
// did: the evidence source, skills it showed through your wording, JD lines it added, requirements that
// are shown but not scored, and where the rules overruled it. It makes no AI call of its own.
// ============================================================

import React from 'react';
import { Sparkles, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { MatchStatus, RequirementPriority } from '@/lib/ai/extractionContract';
import type { EvidencePipelineReport } from '@/features/ats/engine/aiEvidenceMerge';
import type { RequirementRow } from '@/features/ats/v6/types';
import { levelText } from '@/features/ats/v6/labels';
import { aiProviderLabel, aiReadingSource } from '@/lib/ai/providerLabels';

export interface AiEvidencePanelProps {
  /** The scored requirement rows, to show exactly what the AI reading changed. */
  rows?: RequirementRow[];
  report?: EvidencePipelineReport;
  useAiReading: boolean;
  onToggleAiReading: (on: boolean) => void;
  /** Re-run the scan, e.g. right after turning the AI reading on. */
  onRescan?: () => void;
  /** Kept for callers; there is one design. */
  variant?: 'classic';
}

const STATUS_LABEL: Record<MatchStatus, string> = {
  demonstrated: 'Shown in your work',
  mentioned: 'Listed only',
  missing: 'Not found',
};

const PRIORITY_LABEL: Record<RequirementPriority, string> = {
  must: 'Must-have',
  nice: 'Preferred',
  context: 'Background only',
};

const PRIORITY_ORDER: Record<RequirementPriority, number> = { must: 0, nice: 1, context: 2 };

interface Styles {
  card: string;
  title: string;
  body: string;
  muted: string;
  button: string;
  tableHead: string;
  row: string;
  quote: string;
  chip: string;
  status: Record<MatchStatus, string>;
  error: string;
}

const STYLES: Record<'classic', Styles> = {
  classic: {
    card: 'rounded-xl border border-charcoal bg-black/60 p-5 space-y-4',
    title: 'text-sm font-bold text-white',
    body: 'text-xs text-foreground leading-relaxed',
    muted: 'text-[11px] text-silver',
    button:
      'inline-flex items-center gap-2 px-3 py-2 rounded border border-white/25 !text-white text-xs font-mono uppercase tracking-[1px] hover:bg-hover-gray disabled:opacity-50 disabled:cursor-not-allowed bg-black font-bold',
    tableHead: 'text-[10px] uppercase tracking-wider text-silver',
    row: 'border-t border-charcoal align-top',
    quote: 'text-[11px] text-silver italic',
    chip: 'px-2 py-0.5 rounded border border-border-default text-[11px] text-foreground',
    status: {
      demonstrated: 'text-success-text',
      mentioned: 'text-warning-text',
      missing: 'text-danger-text',
    },
    error: 'rounded border border-danger-border/60 bg-danger-bg/30 p-3 text-xs text-danger-text',
  },
};

export const AiEvidencePanel: React.FC<AiEvidencePanelProps> = ({ report, rows = [], useAiReading, onToggleAiReading, onRescan }) => {
  const s = STYLES.classic;
  const usedAi = report?.mode === 'ai+rules';
  const softSet = new Set((report?.softSkills || []).map((x) => x.requirement));
  // What the AI changed in the Fit score, read from the scored rows themselves.
  const reworded = rows.filter((r) => r.source === 'ai_verified' && !r.aiRequirement && r.resumeQuote);
  const readByAi = rows.filter((r) => r.aiRequirement);
  // A line the scorer went on to count is not an overruled one.
  const countedIds = new Set(reworded.flatMap((r) => r.skillIds));
  const overruled = (report?.disagreements ?? []).filter((d) => !countedIds.has(d.skillId));
  const scoredLabels = new Set(readByAi.map((r) => r.label.toLowerCase()));
  const other = [...(report?.otherRequirements || [])]
    .filter((o) => o.priority !== 'context' && !softSet.has(o.requirement) && !scoredLabels.has(o.requirement.toLowerCase()))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  return (
    <section className={s.card} aria-labelledby="ai-evidence-title" data-testid="ai-evidence-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <h3 id="ai-evidence-title" className={`${s.title} flex items-center gap-2`}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            How we read your resume
          </h3>
          <p className={s.body}>
            {usedAi
              ? `AI (${aiReadingSource(report?.provider, report?.model)}) read your whole resume against every line of the job description, so differently worded experience counts. Every quote it gave was checked word for word against your resume before it touched the score; the rule engine's own evidence is never removed.`
              : report?.reason
                ? `Rule engine only for this scan: ${report.reason}`
                : 'Rule engine only for this scan.'}
          </p>
          <p className={`${s.muted} flex items-center gap-1`}>
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            Your name, email, phone and links are removed before any text is sent to {usedAi ? aiProviderLabel(report?.provider) : 'the AI service'}.
          </p>
        </div>
        <label className={`${s.chip} inline-flex items-center gap-2 cursor-pointer select-none`}>
          <input type="checkbox" checked={useAiReading} onChange={(e) => onToggleAiReading(e.target.checked)} />
          AI reading {useAiReading ? 'on' : 'off'} for next scan
        </label>
        {onRescan && useAiReading !== usedAi && (
          <button type="button" onClick={onRescan} className={s.button}>
            Scan again {useAiReading ? 'with' : 'without'} AI reading
          </button>
        )}
      </div>

      {usedAi && report && (
        <div className="space-y-4">
          <p className={s.muted}>
            {reworded.length} skill{reworded.length === 1 ? '' : 's'} counted from your wording ·{' '}
            {readByAi.length + report.addedRequirements.length} requirement{readByAi.length + report.addedRequirements.length === 1 ? '' : 's'} the rules missed ·{' '}
            {report.rejectedClaims} AI claim{report.rejectedClaims === 1 ? '' : 's'} thrown out (quote not in your resume)
          </p>

          {reworded.length > 0 && (
            <div>
              <div className={s.tableHead}>Counted from your wording (part credit until you name the skill)</div>
              <ul className="mt-1 space-y-2">
                {reworded.map((r) => (
                  <li key={r.id} className={s.body}>
                    <span className={s.status[r.level === 'listed' ? 'mentioned' : 'demonstrated']}>
                      {r.label}: {levelText(r)}
                    </span>
                    <div className={s.quote}>&ldquo;{r.resumeQuote}&rdquo;</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {readByAi.length > 0 && (
            <div>
              <div className={s.tableHead}>Requirements only the AI could read (now scored)</div>
              <ul className="mt-1 space-y-2">
                {readByAi.map((r) => (
                  <li key={r.id} className={s.body}>
                    <span className={s.status[r.level === 'missing' ? 'missing' : r.level === 'listed' ? 'mentioned' : 'demonstrated']}>
                      {r.label}: {levelText(r)}
                    </span>
                    {r.resumeQuote && <div className={s.quote}>&ldquo;{r.resumeQuote}&rdquo;</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.addedRequirements.length > 0 && (
            <div>
              <div className={s.tableHead}>JD requirements the rules missed (now scored)</div>
              <ul className="mt-1 space-y-1">
                {report.addedRequirements.map((r) => (
                  <li key={r.skillId} className={s.body}>
                    {r.canonical} ({r.required === 'must' ? 'must-have' : 'preferred'}) <span className={s.quote}>&ldquo;{r.jdQuote}&rdquo;</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(report.softSkills || []).length > 0 && (
            <div>
              <div className={s.tableHead}>
                Soft skills this JD asks for (shown, not part of the Fit score)
              </div>
              <ul className="mt-1 space-y-2">
                {report.softSkills.map((o, i) => (
                  <li key={`${o.requirement}-${i}`} className={s.body}>
                    <span className={s.status[o.status]}>{STATUS_LABEL[o.status]}</span> · {o.requirement}{' '}
                    <span className={s.muted}>({PRIORITY_LABEL[o.required]})</span>
                    {o.resumeQuote && <div className={s.quote}>&ldquo;{o.resumeQuote}&rdquo;</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {other.length > 0 && (
            <div>
              <div className={s.tableHead}>Other requirements (shown, not scored)</div>
              <ul className="mt-1 space-y-2">
                {other.map((o, i) => (
                  <li key={`${o.requirement}-${i}`} className={s.body}>
                    <span className={s.status[o.status]}>{STATUS_LABEL[o.status]}</span> · {o.requirement}{' '}
                    <span className={s.muted}>({PRIORITY_LABEL[o.priority]})</span>
                    {o.resumeQuote && <div className={s.quote}>&ldquo;{o.resumeQuote}&rdquo;</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {overruled.length > 0 && (
            <div className={s.error}>
              <div className="flex items-center gap-1 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> Where the rules overruled the AI
              </div>
              <ul className="mt-1 space-y-1">
                {overruled.map((d) => (
                  <li key={d.skillId}>
                    {d.canonical}: rules say {d.rules}; AI said {STATUS_LABEL[d.ai].toLowerCase()}. {d.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
