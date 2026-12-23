import { describe, expect, it } from 'vitest';
import {
  mayPass,
  classifyLink,
  dateAppearsIn,
  dateLines,
  fingerprint,
  htmlToText,
  isRollingStart,
  mergeLinkProblems,
  newLines,
  quoteIsOnPage,
  rejectProposal,
  type DateProposal,
} from '../../scripts/daily/dailyCore';
import { applyDailyUpdate } from '../../src/features/suite/credentials/data/catalogNormalize';
import { ALL_OPPORTUNITIES } from '../../src/features/suite/credentials/data/opportunitiesData';
import { computeOpportunityWindows } from '../../src/features/suite/credentials/engine/timelineEngine';
import { brokenLink } from '../../src/lib/linkHealth/linkHealth';
import DAILY from '../../src/features/suite/credentials/data/dailyUpdates.json';

const PAGE = `<html><head><style>.x{}</style><script>var d="1 Jan 2027"</script></head><body>
<h1>Google Summer of Code</h1>
<p>Contributor applications open 15 March 2027 and close 30 March 2027.</p>
<p>Join our community &amp; mentors.</p>
<li>Results announced on May 4</li>
<footer>© 2026 Google</footer></body></html>`;

describe('page text and date lines', () => {
  it('drops scripts and styles and keeps one line per block', () => {
    const text = htmlToText(PAGE);
    expect(text).not.toContain('var d');
    expect(text).toContain('Join our community & mentors.');
    expect(text.split('\n')).toContain('Contributor applications open 15 March 2027 and close 30 March 2027.');
  });

  it('keeps dated deadline lines and ignores the rest', () => {
    const lines = dateLines(htmlToText(PAGE), 2026);
    expect(lines).toContain('Contributor applications open 15 March 2027 and close 30 March 2027.');
    expect(lines).toContain('Results announced on May 4');
    expect(lines.some((l) => l.includes('community'))).toBe(false);
  });

  it('fingerprints only the dated text, so layout changes are not reported', () => {
    const a = dateLines(htmlToText(PAGE), 2026);
    const b = dateLines(htmlToText(PAGE.replace('<h1>Google Summer of Code</h1>', '<h2>GSoC</h2><p>New banner</p>')), 2026);
    expect(fingerprint(a)).toBe(fingerprint(b));
    const c = dateLines(htmlToText(PAGE.replace('30 March 2027', '2 April 2027')), 2026);
    expect(fingerprint(c)).not.toBe(fingerprint(a));
  });

  it('lists new lines, ones naming a future year first', () => {
    expect(newLines(['Old line 2026 deadline'], ['Old line 2026 deadline', 'Apply by 3 Jan 2026', 'Registrations open 2027'], 2026)).toEqual([
      'Registrations open 2027',
      'Apply by 3 Jan 2026',
    ]);
  });
});

describe('date-line noise (seen in the 17 Dec run)', () => {
  it('ignores review dates, clocks and "may" used as a verb', () => {
    const text = [
      '· Reviewed on Oct 16, 2025',
      'Server time: Dec/17/2026 17:54:43 (i1).',
      'Current time: 1797518521852 | Dec 17, 2026, 9:42:01 AM',
      'We are performing maintenance. Some features, including submitting an application, may be temporarily unavailable.',
      '© 2026 Google',
    ].join('\n');
    expect(dateLines(text, 2026)).toEqual([]);
  });

  it('still keeps real window lines, including May as a month', () => {
    const text = ['Registrations close on 4 May 2027', 'Results announced May 20', 'Applications open 15 March 2027'].join('\n');
    expect(dateLines(text, 2026)).toEqual(['Applications open 15 March 2027', 'Registrations close on 4 May 2027', 'Results announced May 20']);
  });
});

describe('link health', () => {
  it('asks again only when a link may still be fine: no answer or a server error', () => {
    expect([undefined, 500, 502, 503, 504].map(mayPass)).toEqual([true, true, true, true, true]);
    expect([200, 301, 401, 403, 404, 410, 429].map(mayPass)).toEqual([false, false, false, false, false, false, false]);
  });

  it('only calls a link broken when the page or domain is gone', () => {
    expect(classifyLink({ status: 200 })).toBe('ok');
    expect(classifyLink({ status: 301 })).toBe('ok');
    expect(classifyLink({ status: 404 })).toBe('broken');
    expect(classifyLink({ status: 410 })).toBe('broken');
    expect(classifyLink({ status: 403 })).toBe('blocked');
    expect(classifyLink({ status: 429 })).toBe('blocked');
    expect(classifyLink({ status: 500 })).toBe('error');
    expect(classifyLink({ errorCode: 'ENOTFOUND' })).toBe('broken');
    expect(classifyLink({ errorCode: 'TimeoutError' })).toBe('error');
  });

  it('counts consecutive failures and forgets a link once it works', () => {
    const day1 = mergeLinkProblems({}, { 'https://a.in/x': { status: 404 }, 'https://b.in': { status: 200 } }, '2026-12-18');
    expect(day1).toEqual({ 'https://a.in/x': { state: 'broken', httpStatus: 404, firstFailedOn: '2026-12-18', failCount: 1 } });
    const day2 = mergeLinkProblems(day1, { 'https://a.in/x': { status: 404 } }, '2026-12-19');
    expect(day2['https://a.in/x']).toMatchObject({ firstFailedOn: '2026-12-18', failCount: 2 });
    expect(mergeLinkProblems(day2, { 'https://a.in/x': { status: 200 } }, '2026-12-20')).toEqual({});
  });

  it('shows the site note only after two broken checks in a row', () => {
    const problems = {
      'https://gone.in': { state: 'broken' as const, httpStatus: 404, firstFailedOn: '2026-12-18', failCount: 2 },
      'https://new.in': { state: 'broken' as const, httpStatus: 404, firstFailedOn: '2026-12-19', failCount: 1 },
      'https://blocked.in': { state: 'blocked' as const, httpStatus: 403, firstFailedOn: '2026-12-01', failCount: 9 },
    };
    expect(brokenLink('https://gone.in', problems)).toEqual({ since: '2026-12-18', reason: 'page not found (404)' });
    expect(brokenLink('https://new.in', problems)).toBeNull();
    expect(brokenLink('https://blocked.in', problems)).toBeNull();
    expect(brokenLink(undefined, problems)).toBeNull();
  });
});

describe('truth gate for proposed dates', () => {
  const text = htmlToText(PAGE);
  const good: DateProposal = {
    id: 'opp-gsoc',
    name: 'GSoC',
    label: 'GSoC 2027 contributor applications 15–30 Mar 2027',
    opens: '2027-03-15',
    closes: '2027-03-30',
    source: 'https://summerofcode.withgoogle.com/',
    quote: 'Contributor applications open 15 March 2027 and close 30 March 2027.',
    foundOn: '2026-12-18',
  };

  it('accepts dates written in a quote that is on the page', () => {
    expect(rejectProposal(good, text, '2026-12-18')).toBeNull();
  });

  it('rejects a quote that is not on the page', () => {
    expect(rejectProposal({ ...good, quote: 'Applications open 15 March 2027 and close 31 March 2027.' }, text, '2026-12-18')).toBe('quote is not on the page');
  });

  it('rejects a date that the quote does not state', () => {
    expect(rejectProposal({ ...good, closes: '2027-03-31' }, text, '2026-12-18')).toBe('2027-03-31 is not written in the quote');
    expect(rejectProposal({ ...good, opens: '2027-03-14' }, text, '2026-12-18')).toBe('2027-03-14 is not written in the quote');
  });

  it('rejects past, missing and reversed dates', () => {
    expect(rejectProposal({ ...good, opens: null, closes: null }, text, '2026-12-18')).toBe('no date');
    expect(rejectProposal(good, text, '2027-04-01')).toBe('dates already passed');
    expect(rejectProposal({ ...good, opens: '2027-03-30', closes: '2027-03-15' }, text, '2026-12-18')).toBe('opens after it closes');
  });

  it('treats a course button that moves forward every day as rolling, not a deadline', () => {
    for (const line of ['Enroll for free Starts Dec 22', 'Starts Dec 22', 'Enroll Starts 22 Dec', 'Enroll now: Starts Jan 5, 2027']) {
      expect(isRollingStart(line), line).toBe(true);
    }
    for (const line of [
      'Registration starts 5 January 2027 and closes 30 January 2027',
      'Hackathon registration starts Jan 5',
      'Applications open 22 Dec',
      'Starts Dec 22, apply by Dec 30',
    ]) {
      expect(isRollingStart(line), line).toBe(false);
    }
    expect(dateLines('Enroll for free Starts Dec 22\nApplications close Dec 30', 2026)).toEqual(['Applications close Dec 30']);
    const rolling = { ...good, quote: 'Enroll for free Starts Dec 22', opens: '2026-12-22', closes: null };
    expect(rejectProposal(rolling, 'Enroll for free Starts Dec 22', '2026-12-22')).toBe('rolling start date, not a deadline');
  });

  it('reads common Indian date formats', () => {
    expect(dateAppearsIn('Last date: 05/01/2027', '2027-01-05')).toBe(true);
    expect(dateAppearsIn('Registrations close on 5th Jan', '2027-01-05')).toBe(true);
    expect(dateAppearsIn('Registrations close on Jan 5, 2027', '2027-01-05')).toBe(true);
    expect(dateAppearsIn('Registrations close on Jan 5, 2026', '2027-01-05')).toBe(false);
    expect(dateAppearsIn('Registrations close on Feb 5', '2027-01-05')).toBe(false);
    expect(quoteIsOnPage('short', 'short')).toBe(false);
  });
});

describe('approved daily dates', () => {
  it('replace the window and keep the quote as evidence', () => {
    const gsoc = ALL_OPPORTUNITIES.find((o) => o.id === 'opp-gsoc')!;
    const updated = applyDailyUpdate(gsoc, {
      'opp-gsoc': {
        label: 'GSoC 2027 contributor applications 15–30 Mar 2027',
        opens: '2027-03-15',
        closes: '2027-03-30',
        source: 'https://summerofcode.withgoogle.com/',
        quote: 'Contributor applications open 15 March 2027 and close 30 March 2027.',
        foundOn: '2026-12-18',
      },
    });
    expect(updated.windows).toHaveLength(1);
    expect(computeOpportunityWindows(updated, '2026-12-18')[0].status).toBe('upcoming');
    expect(computeOpportunityWindows(updated, '2027-03-20')[0].status).toBe('closing_soon');
    expect(computeOpportunityWindows(updated, '2027-04-01')[0].status).toBe('closed');
    expect(updated.lastVerified).toBe('2026-12-18');
    expect(updated.verification?.notes).toContain('15 March 2027');
    expect(updated.richDetails?.sources?.[0].url).toBe('https://summerofcode.withgoogle.com/');
    expect(applyDailyUpdate(gsoc, {})).toBe(gsoc);
  });

  it('every stored update names a real opportunity and passes the same date checks', () => {
    const ids = new Set(ALL_OPPORTUNITIES.map((o) => o.id));
    for (const [id, u] of Object.entries((DAILY as { windows: Record<string, Omit<DateProposal, 'id' | 'name'>> }).windows)) {
      expect(ids.has(id), id).toBe(true);
      expect(!u.closes && isRollingStart(u.quote), `${id}: rolling start stored as a deadline`).toBe(false);
      for (const d of [u.opens, u.closes]) if (d) expect(dateAppearsIn(u.quote, d), `${id} ${d}`).toBe(true);
    }
  });
});
