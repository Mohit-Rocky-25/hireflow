// Builds the suggestion engine's input from a report on screen, or from the newest saved scan.
import { useEffect, useMemo, useState } from 'react';
import type { AuditEntry } from '../../domain/types';
import { cloudRepository, getCachedSnapshotInMemory } from '../../lib/cloud/cloudRepository';
import { useAuthStore } from '../auth/useAuthStore';
import { useAuditStore } from '../journal/useAuditStore';
import type { RoasterReportV6 } from '../ats/v6/types';
import type { SuggestInput } from './suggest';

export interface JobContext { roleTitle?: string; jobText: string; resumeText: string; about?: string }

export function inputFromReport(report: Pick<RoasterReportV6, 'requirements'>, ctx: JobContext, year = new Date().getFullYear()): SuggestInput {
  return {
    roleTitle: ctx.roleTitle && ctx.roleTitle !== 'Target Role' ? ctx.roleTitle : '',
    jobText: ctx.jobText,
    resumeText: ctx.resumeText,
    about: ctx.about,
    year,
    needs: report.requirements.filter((r) => !r.notScored).map((r) => ({ label: r.label, skillIds: r.skillIds, tag: r.tag, level: r.level, quote: r.jdQuote, ...(r.held ? { held: true } : {}), ...(r.optionNames ? { names: r.optionNames, shownId: r.shownId } : {}) })),
  };
}

const reportOf = (a: AuditEntry): RoasterReportV6 | null => {
  const f = a.findingsJson as { v6?: RoasterReportV6; result?: { v6?: RoasterReportV6 }; engineResult?: { v6?: RoasterReportV6 } } | null;
  const v6 = f?.v6 ?? f?.result?.v6 ?? f?.engineResult?.v6;
  return v6?.requirements?.length ? v6 : null;
};

export interface LatestScan { entry: AuditEntry; input: SuggestInput; jobName: string }

/** The newest scan, ready for suggestions; null when there is none. */
export function useLatestScan(): LatestScan | null {
  const entries = useAuditStore((s) => s.entries);
  const userId = useAuthStore((s) => s.userId);
  const isDemo = useAuthStore((s) => s.isDemo);
  const latest = useMemo(() => {
    for (const entry of Object.values(entries).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const report = reportOf(entry);
      if (report) return { entry, report };
    }
    return null;
  }, [entries]);
  const [loaded, setLoaded] = useState<Record<string, string>>({});
  const hashes = latest ? [latest.entry.resume.snapshotHash, latest.entry.jd.snapshotHash] : [];
  const key = hashes.join('|');

  useEffect(() => {
    if (!userId || isDemo) return;
    let live = true;
    // A scan from another day: its text is in the user's own account, not in this tab.
    for (const h of key.split('|').filter((x) => x && !getCachedSnapshotInMemory(x))) {
      cloudRepository.fetchSnapshot(h, userId).then((s) => { if (live && s) setLoaded((m) => ({ ...m, [h]: s.text })); }).catch(() => undefined);
    }
    return () => { live = false; };
  }, [key, userId, isDemo]);

  return useMemo(() => {
    if (!latest) return null;
    const { entry, report } = latest;
    const text = (h: string) => getCachedSnapshotInMemory(h)?.text ?? loaded[h];
    // Without the full text, the report's own quotes still say what the post asks and the resume shows.
    const resumeText = text(entry.resume.snapshotHash) ?? [...new Set(report.requirements.map((r) => r.resumeQuote).filter(Boolean))].join('\n');
    const jobText = text(entry.jd.snapshotHash) ?? [...new Set(report.requirements.map((r) => r.jdQuote))].join('\n');
    const role = entry.jd.roleTitle ?? '';
    return { entry, input: inputFromReport(report, { roleTitle: role, jobText, resumeText }), jobName: [role || 'your last job post', entry.jd.company].filter(Boolean).join(' at ') };
  }, [latest, loaded]);
}
