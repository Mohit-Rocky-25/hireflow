// ============================================================
// HireFlow — AI evidence check panel (beta, shadow mode)
// Runs only when the user clicks. Shows what the AI found next to
// the deterministic V5 result; it never changes the V5 score.
// ============================================================

import React, { useState } from 'react';
import { Sparkles, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { requestAiEvidence, type AiEvidenceOutcome } from '@/lib/ai/aiExtractionClient';
import type { MatchStatus, RequirementPriority } from '@/lib/ai/extractionContract';

export interface AiEvidencePanelProps {
  resumeText: string;
  jdText: string;
  candidateName?: string | null;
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

export const AiEvidencePanel: React.FC<AiEvidencePanelProps> = ({ resumeText, jdText, candidateName, variant }) => {
  const s = STYLES[variant];
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState<AiEvidenceOutcome | null>(null);

  const run = async () => {
    setLoading(true);
    try {
      setOutcome(await requestAiEvidence(resumeText, jdText, { candidateName }));
    } finally {
      setLoading(false);
    }
  };

  const canRun = resumeText.trim().length >= 50 && jdText.trim().length >= 50 && !loading;

  const rows =
    outcome?.ok === true
      ? [...outcome.extraction.jdRequirements]
          .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
          .map((req) => ({
            req,
            match: outcome.extraction.matches.find((m) => m.requirement.toLowerCase() === req.requirement.toLowerCase()),
          }))
      : [];
  const mustRows = rows.filter((r) => r.req.priority === 'must');
  const mustShown = mustRows.filter((r) => r.match?.status === 'demonstrated').length;
  const softSkills = outcome?.ok === true ? outcome.extraction.resumeSkills.filter((x) => x.kind === 'soft') : [];

  return (
    <section className={s.card} aria-labelledby="ai-evidence-title" data-testid="ai-evidence-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <h3 id="ai-evidence-title" className={`${s.title} flex items-center gap-2`}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            AI evidence check (beta)
          </h3>
          <p className={s.body}>
            Reads your resume the way a recruiter would, so differently worded experience and soft skills are
            recognised. Every finding must quote your resume word for word; anything it cannot quote is removed.
          </p>
          <p className={`${s.muted} flex items-center gap-1`}>
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            Your name, email, phone and links are removed before the text is sent to Google Gemini. This check does
            not change your HireFlow score.
          </p>
        </div>
        <button type="button" className={s.button} onClick={run} disabled={!canRun} data-testid="ai-evidence-run">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
          {loading ? 'Checking…' : outcome?.ok ? 'Run again' : 'Run AI check'}
        </button>
      </div>

      {outcome && !outcome.ok && (
        <div className={`${s.error} flex items-start gap-2`} role="status">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{outcome.message}</span>
        </div>
      )}

      {outcome?.ok === true && (
        <div className="space-y-4">
          <p className={s.body} data-testid="ai-evidence-summary">
            {mustRows.length > 0
              ? `${mustShown} of ${mustRows.length} must-have requirements are shown in your work.`
              : 'No must-have requirements were found in this job description.'}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className={s.tableHead}>
                  <th scope="col" className="py-2 pr-3 font-semibold">Requirement</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Needed</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">AI verdict</th>
                  <th scope="col" className="py-2 font-semibold">Evidence from your resume</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ req, match }) => {
                  const status: MatchStatus = match?.status ?? 'missing';
                  // Background-only items are not requirements, so an absence is not a gap.
                  const notRequired = req.priority === 'context' && status === 'missing';
                  return (
                    <tr key={`${req.priority}-${req.requirement}`} className={s.row}>
                      <td className={`py-2 pr-3 ${s.body}`}>{req.requirement}</td>
                      <td className={`py-2 pr-3 ${s.muted}`}>{PRIORITY_LABEL[req.priority]}</td>
                      <td className={`py-2 pr-3 font-semibold ${notRequired ? s.muted : s.status[status]}`}>
                        {notRequired ? 'Not required' : STATUS_LABEL[status]}
                      </td>
                      <td className="py-2">
                        {match?.resumeQuote ? <span className={s.quote}>&ldquo;{match.resumeQuote}&rdquo;</span> : <span className={s.muted}>-</span>}
                        {match?.note && <div className={s.muted}>{match.note}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {softSkills.length > 0 && (
            <div className="space-y-2">
              <h4 className={s.title}>Soft skills shown in your resume</h4>
              <ul className="flex flex-wrap gap-1.5">
                {softSkills.map((sk) => (
                  <li key={sk.skill} className={s.chip} title={sk.resumeQuote}>
                    {sk.skill}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className={s.muted}>
            Model: {outcome.model}. {outcome.droppedClaims} unverifiable {outcome.droppedClaims === 1 ? 'claim was' : 'claims were'} removed
            {outcome.downgradedClaims > 0
              ? `, and ${outcome.downgradedClaims} skills-list-only ${outcome.downgradedClaims === 1 ? 'match was' : 'matches were'} moved to "Listed only"`
              : ''}
            .
            AI verdicts are a second opinion; your score above comes from HireFlow&apos;s rule-based engine.
          </p>
        </div>
      )}
    </section>
  );
};
