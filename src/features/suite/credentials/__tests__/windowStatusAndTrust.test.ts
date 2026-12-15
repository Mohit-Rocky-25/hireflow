// ============================================================
// CE-02 / CE-03 / CE-09 — computed window status & effective trust badges
// Uses a fixed `today` so results never depend on the wall clock.
// ============================================================

import { describe, it, expect } from 'vitest';
import { ALL_OPPORTUNITIES } from '../data/opportunitiesData';
import {
  computeOpportunityWindows,
  computeWindowStatus,
  getVerifiedTimeline,
  hasEffectiveFlag,
} from '../engine/timelineEngine';
import { getEffectiveTrustBadge, isVerified } from '../engine/trustBadge';
import type { OpportunityRecord } from '../types';

const TODAY = '2026-12-04';

describe('CE-03 — window status is computed from dates vs injected today', () => {
  it('no computed open_now / closing_soon window has closes before today (and every one has a close date)', () => {
    const offenders: string[] = [];
    for (const opp of ALL_OPPORTUNITIES) {
      for (const w of computeOpportunityWindows(opp, TODAY)) {
        if (w.status === 'open_now' || w.status === 'closing_soon') {
          if (!w.closes || w.closes < TODAY) offenders.push(`${opp.id} | ${w.label} | closes=${w.closes}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('records whose stored status is open_now are not reported open on 2026-12-04', () => {
    const stillOpen = ALL_OPPORTUNITIES.filter((o) =>
      (o.windows || []).some((w) => w.status === 'open_now')
    ).filter((o) => hasEffectiveFlag(o, 'open_now', TODAY));
    expect(stillOpen.map((o) => o.id)).toEqual([]);
  });

  it('a single past date (Hacktoberfest 2026-10-01) is past, not open', () => {
    const w = computeWindowStatus({ label: 'Hacktoberfest 2026', date: '2026-10-01', status: 'open_now' }, TODAY);
    expect(w.status).toBe('past');
  });

  it('month-name-only windows make no open/closed claim and read "Typically …"', () => {
    const w = computeWindowStatus({ label: 'Contributor Proposals Open', date: 'March – April Annually', status: 'open_now' }, TODAY);
    expect(w.status).toBe('typical');
    expect(w.statusText).toBe('Typically March – April Annually');
    expect(w.dated).toBe(false);
  });

  it('opens/closes range containing today is open_now; outside it is closed/upcoming', () => {
    expect(computeWindowStatus({ label: 'x', opens: '2026-11-01', closes: '2027-01-31', status: 'closed' }, TODAY).status).toBe('open_now');
    expect(computeWindowStatus({ label: 'x', opens: '2026-11-01', closes: '2026-12-10', status: 'closed' }, TODAY).status).toBe('closing_soon');
    expect(computeWindowStatus({ label: 'x', opens: '2026-06-01', closes: '2026-07-01', status: 'open_now' }, TODAY).status).toBe('closed');
    expect(computeWindowStatus({ label: 'x', opens: '2027-02-01', closes: '2027-03-01', status: 'open_now' }, TODAY).status).toBe('upcoming');
  });

  it('timeline phases for curated flagships never claim open_now from month names', () => {
    for (const opp of ALL_OPPORTUNITIES) {
      const t = getVerifiedTimeline(opp, TODAY);
      for (const p of t.phases) {
        if (p.status === 'open_now' || p.status === 'closing_soon') {
          // only allowed when a dated computed window backs it
          expect(t.computedWindows.some((w) => w.status === p.status && w.closes && w.closes >= TODAY)).toBe(true);
        }
      }
    }
  });

  it('timeline text never defaults to fabricated verification claims', () => {
    for (const opp of ALL_OPPORTUNITIES) {
      const t = getVerifiedTimeline(opp, TODAY);
      expect(t.currentStatusText).not.toMatch(/verified/i);
      expect(t.verifiedAuditDate).not.toBe('October 2026');
      expect(t.verifiedAuditDate).toBe(opp.lastVerified ?? null);
    }
  });
});

describe('CE-09 — on-demand certification copy only for rolling listings without dated windows', () => {
  it('NPTEL (dated exam windows) does not get the 24/7 on-demand timeline', () => {
    const nptel = ALL_OPPORTUNITIES.find((o) => o.id === 'cert-nptel');
    expect(nptel).toBeDefined();
    const t = getVerifiedTimeline(nptel as OpportunityRecord, TODAY);
    expect(t.annualCycle).not.toMatch(/on-demand|24\/7/i);
    expect(t.phases.some((p) => /pearson|webassessor/i.test(p.description + p.label))).toBe(false);
  });
});

describe('CE-02 — effective trust badge is capped by verificationStatus', () => {
  const base = { trust: 'verified_official' as const, confidence: 'high' as const };

  it('needs-recheck can never render a "verified" badge', () => {
    const b = getEffectiveTrustBadge({ ...base, verificationStatus: 'needs-recheck' });
    expect(b.level).toBe('needs_recheck');
    expect(b.label).not.toMatch(/^verified/i);
  });

  it('checked-manually / verified keep the claimed trust; unverified / expired are labelled as such', () => {
    expect(getEffectiveTrustBadge({ ...base, verificationStatus: 'checked-manually' }).level).toBe('verified_official');
    expect(getEffectiveTrustBadge({ ...base, verificationStatus: 'verified' }).level).toBe('verified_official');
    expect(getEffectiveTrustBadge({ ...base, verificationStatus: 'unverified' }).level).toBe('unverified_recurring');
    expect(getEffectiveTrustBadge({ ...base, verificationStatus: 'expired' }).level).toBe('expired');
  });

  it('no catalogue record shows a verified badge unless isVerified() agrees', () => {
    const contradictions = ALL_OPPORTUNITIES.filter((o) => getEffectiveTrustBadge(o).tone === 'verified' && !isVerified(o));
    expect(contradictions.map((o) => o.id)).toEqual([]);
  });

  it('"Hide unverified" (!isVerified) hides every needs-recheck record', () => {
    const recheck = ALL_OPPORTUNITIES.filter((o) => o.verificationStatus === 'needs-recheck');
    expect(recheck.every((o) => !isVerified(o))).toBe(true);
  });
});

import { isClosedOpportunity, sortByWindowOpenness } from '../engine/timelineEngine';
import { generateExamCalendarIcs } from '../calendarGenerator';

describe('closed opportunities (D10)', () => {
  const TODAY = '2026-12-15';
  const opp = (id: string, opens: string, closes: string) => ({ id, windows: [{ label: 'Apply', opens, closes }] }) as any;
  const closed = opp('closed', '2026-01-01', '2026-02-01');
  const open = opp('open', '2026-12-01', '2027-02-01');
  const soon = opp('soon', '2026-12-01', '2026-12-18');
  const upcoming = opp('upcoming', '2027-03-01', '2027-04-01');

  it('marks an opportunity whose windows have all closed as closed', () => {
    expect(isClosedOpportunity(closed, TODAY)).toBe(true);
    expect(isClosedOpportunity(open, TODAY)).toBe(false);
  });

  it('sorts open and closing soon first and closed last', () => {
    const ids = sortByWindowOpenness([closed, upcoming, open, soon], TODAY).map((o: any) => o.id);
    expect(ids[ids.length - 1]).toBe('closed');
    expect(ids.indexOf('upcoming')).toBeGreaterThan(Math.max(ids.indexOf('open'), ids.indexOf('soon')));
  });
});

describe('calendar export (RFC 5545)', () => {
  it('escapes commas, semicolons and backslashes and folds long lines', () => {
    const ics = generateExamCalendarIcs({ examName: 'GATE, CSE; 2027', examDate: '2027-02-06', description: 'a\\b ' + 'x'.repeat(120) });
    expect(ics).toContain(String.raw`SUMMARY:GATE\, CSE\; 2027 Examination`);
    expect(ics).toMatch(/a\\\\b/);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
