// One-time notice for guests: plans live in this browser, scans only in this tab (useMySpaceStore,
// journal/useAuditStore). Dismissing it stores an acknowledgement so it does not come back.
import React, { useState } from 'react';
import { Info } from 'lucide-react';

export const LOCAL_SAVE_ACK_KEY = 'hireflow:notice:local-save-ack';
export const LOCAL_SAVE_NOTICE_TEXT =
  'Saved in this browser only. Scans are not kept after you close the tab. Sign in with Google to keep them.';

export function hasAckedLocalSave(): boolean {
  try {
    return window.localStorage.getItem(LOCAL_SAVE_ACK_KEY) === '1';
  } catch {
    return false;
  }
}

export function ackLocalSave(): void {
  try {
    window.localStorage.setItem(LOCAL_SAVE_ACK_KEY, '1');
  } catch {
    // Storage blocked: the notice simply shows again next time.
  }
}

export const LocalSaveNotice: React.FC<{ isGuest: boolean }> = ({ isGuest }) => {
  const [acked, setAcked] = useState(() => (typeof window === 'undefined' ? false : hasAckedLocalSave()));
  if (!isGuest || acked) return null;
  return (
    <div className="border-b border-[var(--ms-hairline)] bg-[var(--ms-surface)]" data-testid="local-save-notice" role="status">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <span className="flex items-center gap-2 text-[var(--ms-body)]">
          <Info className="w-4 h-4 text-[var(--ms-accent-text)] shrink-0" />
          {LOCAL_SAVE_NOTICE_TEXT}
        </span>
        <button
          type="button"
          className="font-semibold text-[var(--ms-accent-text)] hover:underline cursor-pointer"
          onClick={() => {
            ackLocalSave();
            setAcked(true);
          }}
        >
          Got it
        </button>
      </div>
    </div>
  );
};
