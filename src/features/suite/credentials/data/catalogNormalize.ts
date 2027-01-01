// ============================================================
// Credential & Opportunity Engine — catalogue normaliser
// Runs once when the catalogue is assembled so every record shown in the UI
// follows the same honesty rules, whichever data file it came from:
//  - an unknown fee is shown as unknown, never as "Free"
//  - confidence follows how the record was actually verified
//  - salary / CTC numbers the organiser does not publish are removed
//  - the same programme listed twice becomes one record
// ============================================================

import type { ConfidenceLevel, OpportunityFlag, OpportunityRecord, OpportunityWindow, TrustLevel } from '../types';
import { USD_TO_INR_EXCHANGE_RATE } from '../types';
import { VERIFIED_CORRECTIONS, VERIFIED_ON, type VerifiedCorrection } from './verifiedCorrections';
import DAILY_UPDATES from './dailyUpdates.json';

export const UNKNOWN_FEE_TEXT = 'Fee not published here, check the official site';

const UNKNOWN_FEE_PATTERN = /check (the )?(official )?portal|typically expensive|price: check|fee not published/i;
// "(₹26–32 LPA CTC)", "₹24+ LPA", "(₹15–18 LPA)" ...
const CTC_PATTERN = /\s*\(?\s*₹\s?[\d.,]+\s*(?:[–-]\s*[\d.,]+)?\+?\s*LPA(?:\s*CTC)?\s*\)?/gi;

const TRUST_TO_CONFIDENCE: Record<TrustLevel, ConfidenceLevel> = {
  verified_official: 'high',
  verified_multi_source: 'high',
  reported_single_source: 'medium',
  unverified_recurring: 'low',
};

/** Same programme under two names in different source files: the key is folded into the value. */
const DUPLICATE_PROGRAMMES: Readonly<Record<string, string>> = {
  'google summer of code 2027': 'google summer of code',
  'smart india hackathon 2026 (9th edition)': 'smart india hackathon',
  'outreachy internships': 'outreachy',
  'hacktoberfest 2026': 'hacktoberfest',
  'flipkart grid 8.0': 'flipkart grid (campus tech challenge)',
  'amazon ml challenge': 'amazon ml challenge (india)',
  'walmart sparkathon / codehers': 'walmart sparkathon & codehers (india)',
  'microsoft imagine cup': 'microsoft imagine cup (india & global)',
  'c4gt dedicated mentoring programme (dmp)': 'code for govtech (c4gt) india fellowship',
};

function stripCtc(text: string | undefined): string | undefined {
  if (!text) return text;
  return text.replace(CTC_PATTERN, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.;)])/g, '$1').trim();
}

function feeIsUnknown(o: OpportunityRecord): boolean {
  const usd = o.feeDisplay?.usd;
  if (typeof usd === 'number') return false;
  return UNKNOWN_FEE_PATTERN.test(o.cost ?? '') || UNKNOWN_FEE_PATTERN.test(o.studentDiscountNote ?? '');
}

/** Rupee amounts written into the catalogue next to a dollar price, such as "$180 (~₹15,624)", follow today's one rate. */
const DOLLARS_THEN_RUPEES = /(\$\s?([\d,]+(?:\.\d+)?)[^$₹]{0,12}~\s?₹\s?)([\d,]+)(?![\d.]*\s?(?:k|L|lakh|crore)\b)/gi;
const ALREADY_CLOSE = 0.1;
export const withCurrentRate = (text: string): string =>
  text.replace(DOLLARS_THEN_RUPEES, (all, before: string, usd: string, inr: string) => {
    const now = Math.round(Number(usd.replace(/,/g, '')) * USD_TO_INR_EXCHANGE_RATE);
    // A very different amount is not this price in rupees (tax added, or another item): leave it as written.
    return Math.abs(Number(inr.replace(/,/g, '')) / now - 1) <= ALREADY_CLOSE ? `${before}${now.toLocaleString('en-IN')}` : all;
  });

export function atCurrentRate<T>(value: T): T {
  if (typeof value === 'string') return withCurrentRate(value) as T;
  if (Array.isArray(value)) return value.map(atCurrentRate) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, atCurrentRate(v)])) as T;
  return value;
}

export function normaliseRecord(o: OpportunityRecord): OpportunityRecord {
  const r: OpportunityRecord = { ...o };

  if (feeIsUnknown(r)) {
    r.costInr = UNKNOWN_FEE_TEXT;
    r.feeDisplay = { ...(r.feeDisplay ?? { usd: null }), usd: null, priceConfidence: 'unknown' };
    r.flags = (r.flags ?? []).filter((f): f is OpportunityFlag => f !== 'free');
  }

  if (r.trust) {
    r.confidence = TRUST_TO_CONFIDENCE[r.trust] ?? r.confidence;
  }
  // A record that is itself marked "needs recheck" is never shown as high confidence.
  if (r.verificationStatus === 'needs-recheck' && r.confidence === 'high' && r.trust !== 'verified_official') {
    r.confidence = 'medium';
  }

  r.costInr = stripCtc(r.costInr);
  r.ppoOffered = stripCtc(r.ppoOffered);
  if (r.rewardDisplay?.headline) {
    r.rewardDisplay = { ...r.rewardDisplay, headline: stripCtc(r.rewardDisplay.headline) };
  }
  if (r.stipendDisplay?.headline) {
    r.stipendDisplay = { ...r.stipendDisplay, headline: stripCtc(r.stipendDisplay.headline) };
  }
  if (Array.isArray(r.benefits)) r.benefits = r.benefits.map((b) => stripCtc(b) ?? b);
  return r;
}

const key = (name: string) => name.toLowerCase().trim();

/**
 * Folds duplicate programmes into one record. The first record keeps its id and
 * text; the newer record contributes its windows and sources when it was checked
 * more recently, so the merged entry shows the latest dates.
 */
export function mergeDuplicates(records: OpportunityRecord[]): OpportunityRecord[] {
  const byKey = new Map<string, OpportunityRecord>();
  const order: string[] = [];
  for (const rec of records) {
    const k = DUPLICATE_PROGRAMMES[key(rec.name)] ?? key(rec.name);
    const existing = byKey.get(k);
    if (!existing) {
      byKey.set(k, rec);
      order.push(k);
      continue;
    }
    const newer = (rec.lastVerifiedAt ?? '') > (existing.lastVerifiedAt ?? '');
    const sources = [
      ...(existing.richDetails?.sources ?? []),
      ...(rec.richDetails?.sources ?? []).filter(
        (s) => !(existing.richDetails?.sources ?? []).some((e) => e.url === s.url),
      ),
    ];
    byKey.set(k, {
      ...existing,
      windows: newer && rec.windows?.length ? rec.windows : existing.windows,
      lastVerifiedAt: newer ? rec.lastVerifiedAt : existing.lastVerifiedAt,
      lastVerified: newer ? rec.lastVerified : existing.lastVerified,
      richDetails: existing.richDetails || rec.richDetails
        ? { ...(rec.richDetails ?? {}), ...(existing.richDetails ?? {}), sources }
        : undefined,
    });
  }
  return order.map((k) => byKey.get(k)!);
}

const CORRECTIONS = new Map(VERIFIED_CORRECTIONS.map((c) => [c.id, c]));
const WINDOW_STATUSES = new Set(['open', 'open_now', 'closing_soon', 'closed', 'expected', 'upcoming', 'in_progress', 'check_official', 'past']);

function removeClaims(text: string | undefined, claims: string[]): string | undefined {
  if (!text) return text;
  let out = text;
  for (const c of claims) out = out.split(c).join('');
  out = out.replace(/\s*·\s*(·\s*)+/g, ' · ').replace(/^\s*[·+,]\s*|\s*[·+,]\s*$/g, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  return out;
}

function feeText(fee: NonNullable<VerifiedCorrection['fee']>): string {
  if (fee.isFree) return 'Free';
  if (typeof fee.inr === 'number' && fee.inr > 0) return `₹${fee.inr.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(fee.inr) ? 0 : 2, maximumFractionDigits: 2 })}`;
  if (typeof fee.usd === 'number' && fee.usd > 0) return `$${fee.usd} (~₹${Math.round(fee.usd * USD_TO_INR_EXCHANGE_RATE).toLocaleString('en-IN')})`;
  return UNKNOWN_FEE_TEXT;
}

/**
 * Applies the December 2026 fact-check (verifiedCorrections.ts): corrected official
 * links, fees, stipends and dates, unconfirmed claims removed, sources added.
 */
export function applyVerifiedCorrection(o: OpportunityRecord): OpportunityRecord {
  const c = CORRECTIONS.get(o.id);
  if (!c) return o;
  const r: OpportunityRecord = { ...o };
  const claims = c.removeClaims;

  if (c.officialUrl) {
    r.officialUrl = c.officialUrl;
    r.directPortalUrl = c.officialUrl;
    r.sourceUrl = c.officialUrl;
  }

  for (const k of ['cost', 'costInr', 'studentDiscountNote', 'stipendAmount', 'ppoOffered', 'suitabilityNotes', 'whatItIs', 'typicalWindow'] as const) {
    (r as any)[k] = removeClaims((r as any)[k], claims);
  }
  if (Array.isArray(r.benefits)) r.benefits = r.benefits.map((b) => removeClaims(b, claims) ?? b).filter(Boolean);

  if (c.fee) {
    const text = feeText(c.fee);
    r.cost = text;
    r.costInr = text;
    if (c.fee.note) r.studentDiscountNote = c.fee.note;
    r.feeDisplay = {
      usd: c.fee.isFree ? 0 : c.fee.usd,
      inr_official: c.fee.isFree ? 0 : c.fee.inr,
      priceConfidence: c.fee.confidence === 'verified' ? 'verified' : c.fee.confidence === 'reported' ? 'reported' : 'unknown',
      ...(c.fee.note ? { note: c.fee.note } : {}),
    };
    if (!c.fee.isFree) r.flags = (r.flags ?? []).filter((f) => f !== 'free');
  }

  if (c.reward) {
    const target = o.kind === 'open_source' ? 'stipendDisplay' : 'rewardDisplay';
    if (c.reward.headline) {
      (r as any)[target] = { headline: c.reward.headline, confidence: c.reward.confidence === 'verified' ? 'verified' : c.reward.confidence === 'reported' ? 'reported' : 'unknown' };
      if (o.kind === 'open_source') r.stipendAmount = c.reward.headline;
    } else {
      delete (r as any)[target];
      if (o.kind === 'open_source') delete r.stipendAmount;
    }
  } else {
    if (r.rewardDisplay?.headline) r.rewardDisplay = { ...r.rewardDisplay, headline: removeClaims(r.rewardDisplay.headline, claims) };
    if (r.stipendDisplay?.headline) r.stipendDisplay = { ...r.stipendDisplay, headline: removeClaims(r.stipendDisplay.headline, claims) };
  }

  if (c.window) {
    const w: OpportunityWindow = {
      label: c.window.label ?? 'Next cycle',
      opens: c.window.opens ?? null,
      closes: c.window.closes ?? null,
      status: (WINDOW_STATUSES.has(String(c.window.status)) ? c.window.status : 'check_official') as OpportunityWindow['status'],
      confidence: 'medium',
    };
    // A listing that had dated cycles keeps a cycle-based recurrence even when the
    // next cycle's dates are not published yet (it is not an on-demand exam).
    if (r.recurrence === 'rolling' && (o.windows ?? []).some((x) => /^\d{4}-\d{2}-\d{2}/.test(String(x.opens ?? x.closes ?? x.date ?? '')))) {
      r.recurrence = 'annual';
    }
    r.windows = [w];
    r.typicalWindow = w.label;
    if (r.richDetails) r.richDetails = { ...r.richDetails, timeline: [w] };
  }

  if (c.sources.length) {
    const existing = r.richDetails?.sources ?? [];
    const add = c.sources
      .filter((s) => !existing.some((e) => e.url === s.url))
      .map((s) => ({ title: s.title, url: s.url, type: (s.type === 'official' ? 'official' : 'secondary') as 'official' | 'secondary', retrieved: VERIFIED_ON, supports: [] as string[] }));
    r.richDetails = { ...(r.richDetails ?? {}), sources: [...add, ...existing] };
    if (c.sources.some((s) => s.type === 'official')) r.trust = 'verified_official';
  }

  r.lastVerified = VERIFIED_ON;
  r.lastVerifiedAt = VERIFIED_ON;
  r.verificationStatus = c.status === 'discontinued' ? 'expired' : 'verified';
  r.verification = { status: r.trust ?? 'reported_single_source', lastChecked: VERIFIED_ON, basis: 'December 2026 fact-check', notes: c.notes };
  if (c.status === 'discontinued') {
    r.flags = [...new Set([...(r.flags ?? []), 'closed_this_year' as OpportunityFlag])];
    r.suitabilityNotes = `No longer offered: ${c.notes} ${r.suitabilityNotes ?? ''}`.trim();
    r.windows = [{ label: 'Discontinued', status: 'closed', confidence: 'high' }];
  }
  return r;
}

/** A next-cycle window found by the daily check and approved by the owner in a pull request. */
export interface DailyWindowUpdate {
  label: string;
  opens: string | null;
  closes: string | null;
  source: string;
  quote: string;
  foundOn: string;
}

const DAILY_WINDOWS = (DAILY_UPDATES as { windows: Record<string, DailyWindowUpdate> }).windows;

/**
 * Applies dates from dailyUpdates.json (scripts/daily). Runs after the December fact-check,
 * so a newer approved window replaces an older one. The quote it was found in stays
 * with the record as its evidence.
 */
export function applyDailyUpdate(o: OpportunityRecord, updates: Record<string, DailyWindowUpdate> = DAILY_WINDOWS): OpportunityRecord {
  const u = updates[o.id];
  if (!u) return o;
  const w: OpportunityWindow = { label: u.label, opens: u.opens, closes: u.closes, status: 'upcoming', confidence: 'medium' };
  const r: OpportunityRecord = { ...o, windows: [w], typicalWindow: u.label };
  if (r.recurrence === 'rolling') r.recurrence = 'annual';
  const existing = r.richDetails?.sources ?? [];
  const source = { title: 'Official page (daily check)', url: u.source, type: 'official' as const, retrieved: u.foundOn, supports: ['dates'] };
  r.richDetails = {
    ...(r.richDetails ?? {}),
    timeline: [w],
    sources: [source, ...existing.filter((e) => e.url !== u.source)],
  };
  r.lastVerified = u.foundOn;
  r.lastVerifiedAt = u.foundOn;
  r.verificationStatus = 'verified';
  r.verification = {
    status: 'verified_official',
    lastChecked: u.foundOn,
    basis: 'Daily official-page check, confirmed by the owner',
    notes: `Dates from the official page: "${u.quote}"`,
  };
  return r;
}
