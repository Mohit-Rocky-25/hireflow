import React from 'react';

export interface EvidenceQuoteProps {
  phrase: string;
  section?: string | null;
  level?: number | string | null;
  className?: string;
}

export const EvidenceQuote: React.FC<EvidenceQuoteProps> = ({
  phrase,
  section,
  level,
  className = '',
}) => {
  return (
    <div
      className={`flex items-start gap-2.5 p-2.5 bg-near-black/60 border border-charcoal rounded-lg text-xs ${className}`}
    >
      <span className="text-silver font-serif text-base select-none leading-none">“</span>
      <div className="flex-1 space-y-1">
        <p className="text-foreground font-mono italic leading-relaxed break-words">
          {phrase}
        </p>
        <div className="flex items-center gap-2 pt-0.5">
          {section && (
            <span className="text-[10px] text-silver font-medium uppercase tracking-wider bg-hover-gray/80 px-1.5 py-0.5 rounded">
              Section: {section}
            </span>
          )}
          {level !== undefined && level !== null && (
            <span className="text-[10px] text-info-text font-medium uppercase tracking-wider bg-info-bg/50 border border-info-border/40 px-1.5 py-0.5 rounded">
              Evidence Level L{level}
            </span>
          )}
        </div>
      </div>
      <span className="text-silver font-serif text-base select-none leading-none">”</span>
    </div>
  );
};
