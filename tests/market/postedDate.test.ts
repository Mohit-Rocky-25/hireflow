import { afterEach, describe, expect, it, vi } from 'vitest';
import { postedDay, postedTooLongAgo } from '../../scripts/market/postedDate';
import { fetchCompanyRoles, isUnread, readingOrder, type FlagshipRegistryEntry, type LiveVerifiedRole } from '../../scripts/market/sync-live-jobs';

const NOW = '2026-12-30T07:00:00.000Z';

describe('the day an employer posted a job', () => {
  it.each([
    ['2018-03-01T10:15:00-05:00', '2018-03-01'],
    ['2026-12-04', '2026-12-04'],
    ['December  4, 2026', '2026-12-04'],
    [Date.UTC(2026, 11, 4, 9), '2026-12-04'],
    ['Posted Today', '2026-12-30'],
    ['Posted Yesterday', '2026-12-29'],
    ['Posted 12 Days Ago', '2026-12-18'],
    // No exact day, no day at all, or an impossible one: nothing is claimed.
    ['Posted 30+ Days Ago', undefined],
    ['', undefined], [null, undefined], ['soon', undefined], ['1970-01-01', undefined], ['2031-01-01', undefined],
  ])('reads %j as %j', (written, day) => expect(postedDay(written, NOW)).toBe(day));

  it('calls a post old after a year, and never one without a date', () => {
    expect([postedTooLongAgo('2025-12-29', NOW), postedTooLongAgo('2026-01-02', NOW), postedTooLongAgo(undefined, NOW)]).toEqual([true, false, false]);
  });
});

describe('job sync', () => {
  afterEach(() => vi.unstubAllGlobals());
  const acme = { id: 'acme', name: 'Acme', ats: 'greenhouse', slug: 'acme' } as FlagshipRegistryEntry;
  const post = (id: number, first_published?: string) => ({ id, title: 'Software Engineer', location: { name: 'Pune, India' }, departments: [], absolute_url: `https://x.test/${id}`, content: 'You will write Java and SQL.', first_published });
  it('keeps the posting day and leaves out posts over a year old', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ jobs: [post(1, '2026-12-04T00:00:00Z'), post(2, '2018-03-01T00:00:00Z'), post(3)] })));
    const roles: LiveVerifiedRole[] = await fetchCompanyRoles(acme, NOW);
    expect(roles.map((r) => [r.id, r.posted])).toEqual([['gh-1', '2026-12-04'], ['gh-3', undefined]]);
  });

  const board = (id: string, readAt: string, ats = 'workday') => ({ company: { id, ats }, readAt });
  const waiting = ['a', 'b', 'c', 'd', 'e'].map((id) => board(id, '2026-12-23T06:00:00Z'));
  it('lets the boards that were refused take turns at the front', () => {
    const boards = [...waiting, board('fresh', '2026-12-30T00:00:00Z', 'lever'), board('g', '2026-12-29T00:00:00Z', 'greenhouse')];
    for (const many of [5, 6, 24, 25]) {
      const list = Array.from({ length: many }, (_, i) => board(`w${i}`, '2026-12-23T06:00:00Z'));
      const firsts = new Set(list.map((_, i) => readingOrder(list, new Date(Date.parse(NOW) + i * 43_200_000).toISOString())[0].company.id));
      expect(firsts.size).toBe(many);
    }
    const order = readingOrder(boards, NOW).map((b) => b.company.id);
    expect(order.slice(5)).toEqual(['g', 'fresh']);
    expect([...order].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'fresh', 'g']);
  });
  it('retries later in the day only what was not read in the morning', () => {
    expect([isUnread('2026-12-30T06:35:00Z', '2026-12-30T17:00:00Z'), isUnread('2026-12-29T06:35:00Z', '2026-12-30T17:00:00Z'), isUnread('1970-01-01T00:00:00.000Z', NOW), isUnread('', NOW)]).toEqual([false, true, true, true]);
  });
});
