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
import { aiProviderLabel, aiReadingSource } from '@/lib/ai/providerLabels';

export interface AiEvidencePanelProps {
  report?: EvidencePipelineReport;
  useAiReading: boolean;
  onToggleAiReading: (on: boolean) => void;
  /** Re-run the scan, e.g. right after turning the AI reading on. */
  onRescan?: () => void;
  variant: 'classic' | 'spruce';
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

const STYLES: Record<'classic' | 'spruce', Styles> = {
  classic: {
    card: 'rounded-xl border border-neutral-800 bg-neutral-950/60 p-5 space-y-4',
    title: 'text-sm font-bold text-white',
    body: 'text-xs text-neutral-300 leading-relaxed',
    muted: 'text-[11px] text-neutral-500',
    button:
      'inline-flex items-center gap-2 px-3 py-2 rounded border border-volt/60 text-volt text-xs font-mono uppercase tracking-[1px] hover:bg-volt/10 disabled:opacity-50 disabled:cursor-not-allowed',
    tableHead: 'text-[10px] uppercase tracking-wider text-neutral-500',
    row: 'border-t border-neutral-800 align-top',
    quote: 'text-[11px] text-neutral-400 italic',
    chip: 'px-2 py-0.5 rounded border border-neutral-700 text-[11px] text-neutral-300',
    status: {
      demonstrated: 'text-emerald-400',
      mentioned: 'text-amber-400',
      missing: 'text-red-400',
    },
    error: 'rounded border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300',
  },
  spruce: {
    card: 'rounded-xl border border-sp-hairline bg-sp-surface p-5 space-y-4',
    title: 'text-sm font-bold text-sp-ink',
    body: 'text-xs text-sp-body leading-relaxed',
    muted: 'text-[11px] text-sp-muted',
    button:
      'inline-flex items-center gap-2 px-3 py-2 rounded-full border border-sp-primary text-sp-primary-text text-xs font-semibold hover:bg-sp-mint-50 disabled:opacity-50 disabled:cursor-not-allowed',
    tableHead: 'text-[10px] uppercase tracking-wider text-sp-muted',
    row: 'border-t border-sp-hairline align-top',
    quote: 'text-[11px] text-sp-muted italic',
    chip: 'px-2 py-0.5 rounded border border-sp-hairline text-[11px] text-sp-ink',
    status: {
      demonstrated: 'text-sp-primary-text',
      mentioned: 'text-sp-ink',
      missing: 'text-sp-error-text',
    },
    error: 'rounded border border-sp-error-text bg-sp-error-bg p-3 text-xs text-sp-error-text',
  },
};

export const AiEvidencePanel: React.FC<AiEvidencePanelProps> = ({ report, useAiReading, onToggleAiReading, onRescan, variant }) => {
  const s = STYLES[variant];
  const usedAi = report?.mode === 'ai+rules';
  const softSet = new Set((report?.softSkills || []).map((x) => x.requirement));
  const other = [...(report?.otherRequirements || [])]
    .filter((o) => o.priority !== 'context' && !softSet.has(o.requirement))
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
            {report.upgraded.length} skill{report.upgraded.length === 1 ? '' : 's'} added from your wording ·{' '}
            {report.addedRequirements.length} JD requirement{report.addedRequirements.length === 1 ? '' : 's'} the rules missed ·{' '}
            {report.rejectedClaims} AI claim{report.rejectedClaims === 1 ? '' : 's'} thrown out (quote not in your resume)
          </p>

          {report.upgraded.length > 0 && (
            <div>
              <div className={s.tableHead}>Shown through your wording</div>
              <ul className="mt-1 space-y-2">
                {report.upgraded.map((u) => (
                  <li key={u.skillId} className={s.body}>
                    <span className={s.status[u.to === 'weak' ? 'mentioned' : 'demonstrated']}>
                      {u.canonical}: {u.to === 'weak' ? 'listed only' : 'shown in your work (partial credit, no keyword)'}
                    </span>
                    <div className={s.quote}>&ldquo;{u.quote}&rdquo;</div>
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
                Soft skills this JD asks for (adds {report.softSkillPoints > 0 ? `+${report.softSkillPoints}` : 'nothing'} to your score, capped at +2)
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

          {report.disagreements.length > 0 && (
            <div className={s.error}>
              <div className="flex items-center gap-1 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> Where the rules overruled the AI
              </div>
              <ul className="mt-1 space-y-1">
                {report.disagreements.map((d) => (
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
