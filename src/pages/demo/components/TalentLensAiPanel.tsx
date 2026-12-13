// ============================================================
// TalentLens: optional AI reading of one resume against one role.
// Uses the same server route as ATS Roaster (/api/ats/extract): contact details removed before
// sending, every quote checked word for word against the resume, shared daily limit on the server.
// It explains the match; the TalentLens score is still computed by the rules and is not changed.
// ============================================================
import React, { useState } from 'react';
import { requestAiEvidence, type AiEvidenceOutcome } from '../../../lib/ai/aiExtractionClient';
import type { AiRequirementMatch } from '../../../lib/ai/extractionContract';
import { aiReadingSource } from '../../../lib/ai/providerLabels';

const STATUS: Record<AiRequirementMatch['status'], { label: string; cls: string; sp: string }> = {
  demonstrated: { label: 'Shown in your work', cls: 'border-volt/50 bg-volt/10 text-volt', sp: 'border-sp-mint-200 bg-sp-mint-50 text-sp-primary-text' },
  mentioned: { label: 'Listed only', cls: 'border-sky/50 bg-sky/10 text-sky', sp: 'border-sp-hairline bg-sp-info-bg text-sp-info-text' },
  missing: { label: 'Not found', cls: 'border-[#ffb35c]/50 bg-[#ffb35c]/10 text-[#ffc785]', sp: 'border-sp-hairline bg-sp-error-bg text-sp-error-text' },
};

const THEME = {
  classic: {
    box: 'mb-5 rounded-xl border border-sky/30 bg-[#0d1116] p-5 sm:p-6',
    eyebrow: 'text-sky', title: 'text-white', body: 'text-silver', btn: 'bg-sky !text-black',
    tile: 'border-charcoal bg-black', tileNum: 'text-white', list: 'divide-charcoal border-charcoal bg-black', req: 'text-white', quote: 'border-sky/50 text-neutral-300', link: 'text-sky',
  },
  spruce: {
    box: 'rounded-sp-lg border border-sp-hairline bg-sp-canvas-soft p-6',
    eyebrow: 'text-sp-primary-text', title: 'text-sp-ink', body: 'text-sp-muted', btn: 'bg-sp-primary text-sp-on-primary',
    tile: 'border-sp-hairline bg-sp-surface', tileNum: 'text-sp-ink', list: 'divide-sp-hairline border-sp-hairline bg-sp-surface', req: 'text-sp-ink', quote: 'border-sp-primary/50 text-sp-ink', link: 'text-sp-primary-text',
  },
} as const;

export function TalentLensAiPanel({ resumeText, jdText, roleTitle, variant = 'classic' }: { resumeText: string; jdText: string; roleTitle: string; variant?: 'classic' | 'spruce' }) {
  const t = THEME[variant];
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [outcome, setOutcome] = useState<AiEvidenceOutcome | null>(null);

  const run = async () => {
    setState('loading');
    const o = await requestAiEvidence(resumeText, jdText);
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
            A free AI service (Google Gemini by default) reads your resume against every requirement of {roleTitle} and quotes the line that proves each one. Your name, email, phone and links are removed before sending. Your TalentLens score doesn&apos;t change.
          </p>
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
          <button type="button" onClick={run} className={`ml-2 font-semibold hover:underline cursor-pointer ${t.link}`}>
            Try again
          </button>
        </div>
      )}

      {ok && (
        <div className="mt-6">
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
                  <span className={`rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${variant === 'spruce' ? STATUS[m.status].sp : STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>
                </div>
                {m.resumeQuote && <p className={`mt-1.5 border-l-2 pl-3 text-[13.5px] italic ${t.quote}`}>“{m.resumeQuote}”</p>}
                {m.note && <p className={`mt-1.5 text-[13.5px] ${t.body}`}>{m.note}</p>}
              </li>
            ))}
          </ul>
          <p className={`mt-4 text-[12.5px] leading-relaxed ${t.body}`}>
            AI reading by {aiReadingSource(ok.provider, ok.model)}. Every quote was checked word for word against your resume
            {ok.droppedClaims > 0 ? `; ${ok.droppedClaims} claim${ok.droppedClaims > 1 ? 's' : ''} that didn't match were dropped` : ''}
            {ok.downgradedClaims > 0 ? `, and ${ok.downgradedClaims} backed only by your skills list were marked "Listed only"` : ''}. AI can still misread; the rule-based score above is the one TalentLens uses.
          </p>
        </div>
      )}
    </section>
  );
}
