// Signed-in user's avatar, drawn from their name. Google profile photos are not loaded: the
// Content-Security-Policy keeps images same-origin, and a blocked photo showed as a broken-file icon.

import React from 'react';

/** Up to two initials from a display name or email ("Mohit Sai" → "MS", "mohit@x.com" → "M"). */
export function initialsFor(name?: string | null, email?: string | null): string {
  const source = (name || '').trim() || (email || '').split('@')[0] || '';
  const words = source
    .replace(/[^\p{L}\p{N}\s._-]/gu, ' ')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (words.length === 0) return 'H';
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
  return (first + last).toUpperCase();
}

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  /** Pixel size of the circle. */
  size?: number;
  className?: string;
}

/** A volt-to-sky ring around the user's initials on near-black. Decorative: the name is announced by its button. */
export const UserAvatar: React.FC<UserAvatarProps> = ({ name, email, size = 28, className = '' }) => {
  const initials = initialsFor(name, email);
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full p-[2px] bg-[conic-gradient(from_210deg,#faff69,#7cc8ff,#faff69)] ${className}`}
      style={{ width: size, height: size }}
    >
      <span
        className="flex h-full w-full items-center justify-center rounded-full bg-[#11110d] font-bold tracking-tight text-[#faff69] select-none"
        style={{ fontSize: Math.max(10, Math.round(size * 0.38)) }}
      >
        {initials}
      </span>
    </span>
  );
};
