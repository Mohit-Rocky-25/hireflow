// How many AI scans the signed-in person has used today, as the server last said. Null until it is known.
import { create } from 'zustand';

export interface ScanCount { used: number; limit: number }
export const useScanCount = create<{ count: ScanCount | null }>(() => ({ count: null }));

export function noteScanCount(count: unknown): void {
  const c = count as ScanCount | null | undefined;
  if (c && Number.isFinite(c.used) && Number.isFinite(c.limit) && c.limit > 0) useScanCount.setState({ count: { used: Math.min(c.used, c.limit), limit: c.limit } });
}

export const scansLeftText = ({ used, limit }: ScanCount): string =>
  used >= limit
    ? `You have used your ${limit} AI scans for today. They come back at 5:30 AM India time.`
    : `${limit - used} of ${limit} AI scans left today, for the Resume Checker and TalentLens together. The same resume and job counts once.`;

/** Asks the server for today's count. Silent when signed out or when no server answers. */
export async function refreshScanCount(): Promise<void> {
  try {
    const { currentAccessToken } = await import('./aiExtractionClient');
    const token = await currentAccessToken();
    if (!token) return;
    const res = await fetch('/api/ats/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ task: 'scans_today' }),
    });
    noteScanCount(((await res.json()) as { scans?: unknown }).scans);
  } catch {
    // The count is only a note on the page.
  }
}
