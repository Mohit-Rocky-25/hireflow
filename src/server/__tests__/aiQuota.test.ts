import { describe, it, expect, vi } from 'vitest';
import { refundAiCall, reserveAiCall } from '../aiQuota';

const env = { UPSTASH_REDIS_REST_URL: 'https://example.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' };
const limits = { site: 10, person: 3 };
const reply = (site: number, visitor: number) =>
  vi.fn(async () => new Response(JSON.stringify([{ result: site }, { result: 1 }, { result: visitor }, { result: 1 }]), { status: 200 }));

describe('shared daily AI cap', () => {
  it('allows calls under both limits and sends one pipelined request', async () => {
    const f = reply(5, 2);
    const d = await reserveAiCall(env, limits, 'abc', f as unknown as typeof fetch, new Date('2026-12-11T10:00:00Z'));
    expect(d).toEqual({ allowed: true, shared: true });
    expect(f).toHaveBeenCalledTimes(1);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body[0]).toEqual(['INCR', 'hireflow:ai:2026-12-11:site']);
    expect(body[2]).toEqual(['INCR', 'hireflow:ai:2026-12-11:v:abc']);
  });

  it('blocks when the site limit is passed', async () => {
    const d = await reserveAiCall(env, limits, 'abc', reply(11, 1) as unknown as typeof fetch);
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.scope).toBe('site');
  });

  it('blocks a visitor over their own limit', async () => {
    const d = await reserveAiCall(env, limits, 'abc', reply(4, 4) as unknown as typeof fetch);
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.scope).toBe('visitor');
  });

  it('accepts the Vercel KV variable names too', async () => {
    const f = reply(1, 1);
    const d = await reserveAiCall({ KV_REST_API_URL: 'https://kv.example', KV_REST_API_TOKEN: 'x' }, limits, null, f as unknown as typeof fetch);
    expect(d).toEqual({ allowed: true, shared: true });
  });

  it('falls back to the per-server guard when Redis is missing or failing', async () => {
    expect(await reserveAiCall({}, limits, 'abc')).toEqual({ allowed: true, shared: false });
    const broken = vi.fn(async () => {
      throw new Error('down');
    });
    expect(await reserveAiCall(env, limits, 'abc', broken as unknown as typeof fetch)).toEqual({ allowed: true, shared: false });
  });

  it('gives the count back when it refuses, so one person cannot use up the site', async () => {
    const f = reply(4, 4);
    await reserveAiCall(env, limits, 'abc', f as unknown as typeof fetch, new Date('2026-12-11T10:00:00Z'));
    const last = JSON.parse((f.mock.calls[1] as unknown as [string, RequestInit])[1].body as string);
    expect(last).toEqual([['DECR', 'hireflow:ai:2026-12-11:site'], ['DECR', 'hireflow:ai:2026-12-11:v:abc']]);
  });

  it('a refund never throws', async () => {
    const down = vi.fn(async () => {
      throw new Error('down');
    });
    await expect(refundAiCall(env, 'abc', down as unknown as typeof fetch)).resolves.toBeUndefined();
  });
});
