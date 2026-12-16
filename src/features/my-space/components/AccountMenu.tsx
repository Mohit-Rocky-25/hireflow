// The signed-in user's avatar in the My Space bar. Opens a small menu with who is signed in,
// where their work is kept, a link to Account, and Sign out.

import React, { useEffect, useRef, useState } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';

interface AccountMenuProps {
  displayName?: string | null;
  email?: string | null;
  isDemo?: boolean;
  onAccount: () => void;
  onSignOut: () => void;
}

export const AccountMenu: React.FC<AccountMenuProps> = ({ displayName, email, isDemo, onAccount, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const name = displayName || 'Candidate';

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${name}`}
        className="flex items-center rounded-full p-0.5 hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ms-accent)] transition-transform motion-reduce:transition-none cursor-pointer"
      >
        <UserAvatar name={displayName} email={email} size={36} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] w-[264px] rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] z-50"
        >
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            <UserAvatar name={displayName} email={email} size={44} />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">{name}</div>
              {email && <div className="text-[12px] text-[var(--ms-muted)] truncate">{email}</div>}
            </div>
          </div>
          <div className="mx-3 mb-2 rounded-xl bg-[var(--ms-surface-2)] px-3 py-2 text-[12px] leading-snug text-[var(--ms-body)]">
            {isDemo ? 'Demo session: kept in this browser tab only.' : 'Signed in with Google. Your work syncs to your account.'}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onAccount();
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl text-[13.5px] font-medium text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)] cursor-pointer"
          >
            Account and data
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl text-[13.5px] font-medium text-[var(--ms-body)] hover:text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)] cursor-pointer"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
};
