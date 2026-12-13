// ============================================================
// One-time consent for the AI reading. Off until the user turns it on; while off, the resume never
// leaves the browser and the scan runs on the rule engine alone.
// ============================================================

import React from 'react';
import { Sparkles } from 'lucide-react';

export interface AiReadingToggleProps {
  checked: boolean;
  onChange: (on: boolean) => void;
  variant: 'classic' | 'spruce';
}

export const AiReadingToggle: React.FC<AiReadingToggleProps> = ({ checked, onChange, variant }) => {
  const box =
    variant === 'spruce'
      ? 'border-sp-hairline bg-sp-canvas-soft text-sp-body'
      : 'border-charcoal bg-near-black/60 text-silver';
  const strong = variant === 'spruce' ? 'text-sp-ink' : 'text-white';
  return (
    <label className={`flex items-start gap-3 rounded-lg border p-3 text-xs leading-relaxed cursor-pointer select-none ${box}`}>
      <input
        type="checkbox"
        className="mt-0.5"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby="ai-reading-help"
      />
      <span>
        <span className={`inline-flex items-center gap-1.5 font-semibold ${strong}`}>
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Let AI read every line (recommended)
        </span>
        <span id="ai-reading-help" className="block mt-0.5">
          Catches experience you describe in your own words and soft skills. Your name, email, phone and links are
          removed, then the text goes to a free AI service (Google Gemini by default). Every quote it returns is checked against your resume before it
          counts. Leave this off to keep your resume in this browser.
        </span>
      </span>
    </label>
  );
};
