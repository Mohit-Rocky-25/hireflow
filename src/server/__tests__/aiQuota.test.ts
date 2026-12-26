import { beforeEach, describe, it, expect, vi } from 'vitest';
import { reserveAiCall, resetOwnQuota, scansUsedToday } from '../aiQuota';

const env = { UPSTASH_REDIS_REST_URL: 'https://example.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' };
const limits = { site: 1000, person: { scan: 5, rewrite: 10, line: 10 } };
const at = new Date('2026-12-26T10:00:00Z');
const D = 'hireflow:ai:2026-12-26';

/** A small stand-in for Upstash's REST pipeline, with real counters and sets. */
function redis() {
  const n = new Map<string, number>();
  const sets = new Map<string, Set<string>>();
  const sent: unknown[][][] = [];
  const f = vi.fn(async (_url: string, init: RequestInit) => {
    const commands = JSON.parse(init.body as string) as [string, string, string?][];
    sent.push(commands);
    const run = ([c, k, v]: [string, string, string?]): number => {
      const set = sets.get(k) ?? new Set<string>();
      if (c === 'INCR') n.set(k, (n.get(k) ?? 0) + 1);
      if (c === 'DECR') n.set(k, (n.get(k) ?? 0) - 1);
      if (c === 'INCR' || c === 'DECR') return n.get(k)!;
      if (c === 'SCARD') return set.size;
      if (c === 'SADD') { const had = set.has(v!); set.add(v!); sets.set(k, set); return had ? 0 : 1; }
      if (c === 'SREM') return set.delete(v!) ? 1 : 0;
      return 1;
    };
    return new Response(JSON.stringify(commands.map((c) => ({ result: run(c) }))), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, n, sets, sent };
}
beforeEach(() => resetOwnQuota());

describe.each(['shared store', 'one server alone'])('five AI scans a day: %s', (where) => {
  const setup = () => (where === 'shared store' ? { e: env, f: redis().f } : { e: {}, f: fetch });
  const scan = (s: ReturnType<typeof setup>, id: string, who = 'asha') => reserveAiCall(s.e, limits, who, { use: 'scan', scanId: id }, s.f, at);

  it('allows five different scans, stops the sixth, and leaves other people alone', async () => {
    const s = setup();
    for (let i = 1; i <= 5; i++) expect(await scan(s, `job${i}`)).toMatchObject({ allowed: true, scans: { used: i, limit: 5 } });
    const sixth = await scan(s, 'job6');
    expect(sixth).toMatchObject({ allowed: false, scope: 'visitor', scans: { used: 5, limit: 5 } });
    if (!sixth.allowed) expect(sixth.message).toMatch(/5 AI scans for today.*Resume Checker and TalentLens.*5:30 AM India time/);
    expect((await scan(s, 'job6', 'ravi')).allowed).toBe(true);
    expect(await scansUsedToday(s.e, limits, 'asha', s.f, at)).toEqual({ used: 5, limit: 5 });
  });

  it('counts the same resume and job once, even after the limit', async () => {
    const s = setup();
    for (const id of ['a', 'a', 'b', 'c', 'd', 'e']) await scan(s, id);
    expect(await scansUsedToday(s.e, limits, 'asha', s.f, at)).toEqual({ used: 5, limit: 5 });
    expect((await scan(s, 'a')).allowed).toBe(true);
    expect((await scan(s, 'new')).allowed).toBe(false);
  });

  it('a scan the AI could not read is given back', async () => {
    const s = setup();
    const d = await scan(s, 'a');
    if (d.allowed) await d.refund('both');
    expect(await scansUsedToday(s.e, limits, 'asha', s.f, at)).toEqual({ used: 0, limit: 5 });
  });

  it('rewrites and single lines have their own counts and never use up a scan', async () => {
    const s = setup();
    for (let i = 0; i < 10; i++) expect((await reserveAiCall(s.e, limits, 'asha', { use: 'line' }, s.f, at)).allowed).toBe(true);
    expect((await reserveAiCall(s.e, limits, 'asha', { use: 'line' }, s.f, at)).allowed).toBe(false);
    expect((await reserveAiCall(s.e, limits, 'asha', { use: 'rewrite' }, s.f, at)).allowed).toBe(true);
    expect(await scan(s, 'a')).toMatchObject({ allowed: true, scans: { used: 1, limit: 5 } });
  });
});

describe('the shared store', () => {
  it('keeps the site count, sends one request per call, and gives a refused call back', async () => {
    const r = redis();
    const small = { ...limits, site: 1 };
    await reserveAiCall(env, small, 'asha', { use: 'scan', scanId: 'a' }, r.f, at);
    expect(r.sent).toHaveLength(1);
    const d = await reserveAiCall(env, small, 'ravi', { use: 'scan', scanId: 'a' }, r.f, at);
    expect(d).toMatchObject({ allowed: false, scope: 'site' });
    expect(r.n.get(`${D}:site`)).toBe(1);
    expect(r.n.get(`${D}:scan:ravi`)).toBe(0);
    expect(r.sets.get(`${D}:scans:ravi`)!.size).toBe(0);
  });
  it('an answer that failed the checks used free quota, so only the person gets it back', async () => {
    const r = redis();
    const d = await reserveAiCall(env, limits, 'asha', { use: 'scan', scanId: 'a' }, r.f, at);
    if (d.allowed) await d.refund('person');
    expect(r.n.get(`${D}:site`)).toBe(1);
    expect(r.sets.get(`${D}:scans:asha`)!.size).toBe(0);
  });
  it('one pair cannot be read without end', async () => {
    const r = redis();
    let allowed = 0;
    for (let i = 0; i < 40; i++) if ((await reserveAiCall(env, limits, 'asha', { use: 'scan', scanId: 'a' }, r.f, at)).allowed) allowed++;
    expect(allowed).toBe(20);
  });
  it('accepts the Vercel KV variable names too', async () => {
    const r = redis();
    expect(await reserveAiCall({ KV_REST_API_URL: 'https://kv.example', KV_REST_API_TOKEN: 'x' }, limits, null, { use: 'scan' }, r.f)).toMatchObject({ allowed: true, shared: true });
  });
  it('when it is down, this server counts for itself and nothing throws', async () => {
    const down = vi.fn(async () => { throw new Error('down'); }) as unknown as typeof fetch;
    const d = await reserveAiCall(env, limits, 'asha', { use: 'scan', scanId: 'a' }, down, at);
    expect(d).toMatchObject({ allowed: true, shared: false, scans: { used: 1, limit: 5 } });
    if (d.allowed) await expect(d.refund('both')).resolves.toBeUndefined();
  });
});
