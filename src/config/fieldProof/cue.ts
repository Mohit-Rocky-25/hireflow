// A list of words to look for, compiled only when a line could hold one of them.
import { beginnings, splitTop } from '../wordStarts';

export interface Cue { re: () => RegExp; mayMatch: (starts: ReadonlySet<string>) => boolean }

export function cue(list: string): Cue | null {
  if (!list) return null;
  const keys = [...new Set(splitTop(list).flatMap(beginnings))];
  const anything = keys.includes('');
  let re: RegExp | undefined;
  return {
    re: () => (re ??= new RegExp(`(?<![a-z0-9])(?:${list})(?:s|es)?(?![a-z0-9])`, 'gi')),
    mayMatch: (starts) => anything || keys.some((k) => starts.has(k)),
  };
}
