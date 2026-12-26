// ============================================================
// TalentLens: optional AI reading of one resume against one role.
// Uses the same server route as ATS Roaster (/api/ats/extract): contact details removed before
// sending, every quote checked word for word against the resume, shared daily limit on the server.
// The role is then scored again with that reading by the same engine and the same checks as the Resume
// Checker (features/ats/v6/aiRows.ts), so both tools give one answer.
// ============================================================
import React, { useState } from 'react';
import { requestAiEvidence, type AiEvidenceOutcome } from '../../../lib/ai/aiExtractionClient';
import type { AiEvidenceInput } from '../../../features/ats/engine/aiEvidenceMerge';
import type { AiRequirementMatch } from '../../../lib/ai/extractionContract';
import { repairResumeText } from '../../../features/ats/engine/pastedText';
import { ScansLeft } from '../../../features/ats/components/AiReadingToggle';
import { aiReadingSource } from '../../../lib/ai/providerLabels';

const STATUS: Record<AiRequirementMatch['status'], { label: string; cls: string }> = {
  demonstrated: { label: 'Shown in your work', cls: 'border-volt/50 bg-volt/10 text-volt' },
  mentioned: { label: 'Listed only', cls: 'border-sky/50 bg-sky/10 text-sky' },
  missing: { label: 'Not found', cls: 'border-[#ffb35c]/50 bg-[#ffb35c]/10 text-[#ffc785]' },
};

const THEME = {
  classic: {
    box: 'mb-5 rounded-xl border border-sky/30 bg-[#0d1116] p-5 sm:p-6',
    eyebrow: 'text-sky', title: 'text-white', body: 'text-silver', btn: 'bg-sky !text-black',
    tile: 'border-charcoal bg-black', tileNum: 'text-white', list: 'divide-charcoal border-charcoal bg-black', req: 'text-white', quote: 'border-sky/50 text-foreground', link: 'text-sky',
  },
} as const;

interface TalentLensAiPanelProps {
  resumeText: string;
  /** The same role text the engine scores, so every quote can be placed. */
  jdText: string;
  roleTitle: string;
  /** The Fit score on screen, or null when the role is not scored. */
  score: number | null;
  onReading: (reading: AiEvidenceInput) => void;
}

export function TalentLensAiPanel({ resumeText, jdText, roleTitle, score, onReading }: TalentLensAiPanelProps) {
  const t = THEME.classic;
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [outcome, setOutcome] = useState<AiEvidenceOutcome | null>(null);
  const [before, setBefore] = useState<number | null>(null);

  const run = async () => {
    setState('loading');
    const o = await requestAiEvidence(repairResumeText(resumeText), jdText);
    setBefore(score);
    if (o.ok) onReading({ provider: o.provider, model: o.model, extraction: o.extraction });
    setOutcome(o);
    setState('done');
  };

  const ok = outcome && outcome.ok ? outcome : null;
  const matches = ok ? ok.extraction.matches : [];
  const order: AiRequirementMatch['status'][] = ['missing', 'mentioned', 'demonstrated'];
  const sorted = [...matches].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const count = (s: AiRequirementMatch['status']) => matches.filter((m) => m.status === s).length;

  return (
    <section aria-labelledby="tl-ai-heading" className={t.box}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className={`text-[13px] font-medium ${t.eyebrow}`}>Optional · AI reading</p>
          <h3 id="tl-ai-heading" className={`mt-1 text-[22px] ${t.title}`}>
            Read this match with AI
          </h3>
          <p className={`mt-1.5 text-[14px] leading-relaxed ${t.body}`}>
            A free AI service (Google Gemini by default) reads your resume against every requirement of {roleTitle} and quotes the line that proves each one. Your name, email, phone and links are removed before sending. Your score is then worked out again with the lines it found, and AI writes a clearer version of your weakest lines.
          </p>
          <ScansLeft className={`mt-2 block text-[13px] font-semibold ${t.title}`} />
        </div>
        {state !== 'done' && (
          <button
            type="button"
            onClick={run}
            disabled={state === 'loading'}
            className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-[14.5px] font-semibold disabled:opacity-60 cursor-pointer ${t.btn}`}
          >
            {state === 'loading' ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" aria-hidden="true" /> Reading…
              </>
            ) : (
              'Read with AI'
            )}
          </button>
        )}
      </div>

      {state === 'done' && outcome && !outcome.ok && (
        <div role="status" className={`mt-5 rounded-lg border p-4 text-[14px] ${t.tile} ${t.body}`}>
          {outcome.message}
          {outcome.reason !== 'daily_limit' && (
            <button type="button" onClick={run} className={`ml-2 font-semibold hover:underline cursor-pointer ${t.link}`}>
              Try again
            </button>
          )}
        </div>
      )}

      {ok && (
        <div className="mt-6">
          <p role="status" className={`mb-4 text-[15px] ${t.title}`}>
            {score === null
              ? 'This role still cannot be scored fairly.'
              : before === null
                ? `With the AI reading, this role can be scored: ${score} out of 100.`
                : before === score
                  ? `The AI reading agrees with your score: ${score} out of 100.`
                  : `Your score was ${before}. With the AI reading it is ${score} out of 100.`}
          </p>
          <div className="grid grid-cols-3 gap-3">
            {(['demonstrated', 'mentioned', 'missing'] as const).map((s) => (
              <div key={s} className={`rounded-lg border p-4 ${t.tile}`}>
                <p className={`text-[12.5px] ${t.body}`}>{STATUS[s].label}</p>
                <p className={`mt-1 font-serif text-[28px] ${t.tileNum}`}>{count(s)}</p>
              </div>
            ))}
          </div>
          <ul className={`mt-5 divide-y rounded-lg border ${t.list}`}>
            {sorted.map((m, i) => (
              <li key={`${m.requirement}-${i}`} className="px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={`text-[15px] font-medium ${t.req}`}>{m.requirement}</span>
                  <span className={`rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>
                </div>
                {m.resumeQuote && <p className={`mt-1.5 border-l-2 pl-3 text-[13.5px] italic ${t.quote}`}>“{m.resumeQuote}”</p>}
                {m.note && <p className={`mt-1.5 text-[13.5px] ${t.body}`}>{m.note}</p>}
              </li>
            ))}
          </ul>
          <p className={`mt-4 text-[12.5px] leading-relaxed ${t.body}`}>
            AI reading by {aiReadingSource(ok.provider, ok.model)}. Every quote was checked word for word against your resume
            {ok.droppedClaims > 0 ? `; ${ok.droppedClaims} claim${ok.droppedClaims > 1 ? 's' : ''} that didn't match were dropped` : ''}
            {ok.downgradedClaims > 0 ? `, and ${ok.downgradedClaims} backed only by your skills list were marked "Listed only"` : ''}. AI can still misread. On computer science roles a skill counts when your resume names it, so name each skill in the line where you used it.
          </p>
        </div>
      )}
    </section>
  );
}
