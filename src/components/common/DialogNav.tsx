// ============================================================
// The two ways out of any dialog, drawer or panel, styled the same everywhere:
// "Back" (returns you to where you were, the page underneath) and a clearly visible "Close".
// Both call the dialog's own close handler; Escape keeps working through each dialog's listener.
// ============================================================
import React from 'react';
import { ArrowLeft, X } from 'lucide-react';

export function DialogNav({
  onClose,
  closeLabel = 'Close',
  showBack = true,
  className = '',
}: {
  onClose: () => void;
  closeLabel?: string;
  showBack?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 shrink-0 ${className}`}>
      {showBack && (
        <button
          type="button"
          onClick={onClose}
          className="max-md:hidden h-9 pl-2.5 pr-3.5 rounded-full border border-[#34342a] bg-[#16160f] text-[13px] font-medium text-[#e4e4dc] hover:text-white hover:border-sky/60 flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        title="Close (Esc)"
        className="h-9 w-9 rounded-full border border-[#3a3a2f] bg-[#232319] text-white hover:bg-black hover:!text-white hover:border-white/40 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-volt"
      >
        <X className="w-[18px] h-[18px]" strokeWidth={2.25} aria-hidden="true" />
      </button>
    </div>
  );
}
