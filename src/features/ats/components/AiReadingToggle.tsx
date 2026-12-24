// ============================================================
// AI reading on the scan form (owner decision, 24 Dec 2026): every scan is read by AI, so there is no
// switch, only a plain notice of what is sent. When the AI cannot answer, the scan stops and this card
// offers the two ways on: try the AI again, or run this scan on the rule engine alone.
// ============================================================

import React from 'react';
import { Sparkles } from 'lucide-react';
import { AI_NOTICE, PAUSE_BODY, PAUSE_TITLE, RETRY_BUTTON, RULES_ONLY_BUTTON, type AiPause } from '../aiPause';

export interface AiReadingProps {
  pause: AiPause | null;
  onRulesOnly: () => void;
  onRetry: () => void;
}

export const AiReadingNotice: React.FC = () => (
  <p className="flex items-start gap-3 rounded-lg border border-charcoal bg-near-black/60 p-3 text-xs leading-relaxed text-silver" data-testid="ai-reading-notice">
    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
    <span>{AI_NOTICE}</span>
  </p>
);

const BTN =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-black px-4 text-[13.5px] font-bold !text-white border transition-colors cursor-pointer hover:bg-hover-gray';

export const AiPauseCard: React.FC<AiReadingProps & { pause: AiPause }> = ({ pause, onRulesOnly, onRetry }) => (
  <section role="alert" className="rounded-lg border border-white/20 bg-near-black p-4 text-left space-y-2" data-testid="ai-pause">
    <h3 className="text-[15px] font-bold text-white">{PAUSE_TITLE}</h3>
    <p className="text-[13px] text-white">{pause.message}</p>
    <p className="text-[12.5px] leading-relaxed text-silver">{PAUSE_BODY}</p>
    <div className="flex flex-wrap gap-2 pt-1">
      <button type="button" className={`${BTN} border-white/50`} onClick={onRetry}>
        {RETRY_BUTTON}
      </button>
      <button type="button" className={`${BTN} border-white/25`} onClick={onRulesOnly}>
        {RULES_ONLY_BUTTON}
      </button>
    </div>
  </section>
);
