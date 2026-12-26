// ============================================================
// Multi-key, multi-provider AI router. Every provider is mocked: these tests check rotation,
// fallback, rests after failures, free-only rules, shared (Upstash) state and that key text
// never reaches a response, a message or a log line.
// ============================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleAtsExtract, resetAtsExtractServerState } from '../../atsExtractHandler';
import { readAiPipelineConfig, describeAiPipelineConfig } from '../config';
import { routeAiRequest } from '../router';
import { localCooldownLeftMs, resetSlotState, type SharedSlotStore } from '../slotState';
import { pickAiEnv } from '../env';
import { parseModelJson } from '../../../lib/ai/extractionContract';

beforeEach(() => resetAtsExtractServerState());

const RESUME = `Riya Nair
Professional Experience
Security Operations Analyst, Farsight Digital Services | July 2025 - Present
- Reviewed an average of 35-45 alerts per shift in Microsoft Sentinel and wrote KQL queries.
- Created Python helpers to enrich IP and hash indicators during initial triage.
Education
B.Sc. Computer Science | 2020 - 2023`;

const JD = `Security Operations Analyst (L1/L2)
What We're Looking For
- Hands-on experience with Microsoft Sentinel or Splunk.
- Use threat intelligence to enrich investigations.`;

const GOOD = {
  jdRequirements: [
    { requirement: 'Microsoft Sentinel', kind: 'hard', priority: 'must', jdQuote: 'Hands-on experience with Microsoft Sentinel or Splunk' },
  ],
  matches: [{ requirement: 'Microsoft Sentinel', status: 'demonstrated', resumeQuote: 'alerts per shift in Microsoft Sentinel', note: null }],
  resumeSkills: [{ skill: 'KQL', kind: 'hard', resumeQuote: 'wrote KQL queries' }],
};

const KEY_A = 'AIzaSyKEY-AAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const KEY_B = 'AIzaSyKEY-BBBBBBBBBBBBBBBBBBBBBBBBBBBB';
const GROQ_KEY = 'gsk_GROQSECRET1234567890abcdef';
const OR_KEY = 'fake-openrouter-test-value';
const CEREBRAS_KEY = 'fake-cerebras-test-value';
const EVIL_KEY = 'fake-remote-test-value';
/** Tests about keys and providers use one model each, so every slot is one key. */
const ONE_MODEL = { GEMINI_MODEL: 'gemini-3.5-flash-lite', GROQ_MODEL: 'openai/gpt-oss-120b' };
const ALL_SECRETS = [KEY_A, KEY_B, GROQ_KEY];

const geminiOk = (payload: unknown = GOOD) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status: 200 });
const chatOk = (payload: unknown = GOOD) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }), { status: 200 });

type Call = { url: string; headers: Record<string, string>; body: any };
function recorder(respond: (call: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
    const call = { url: String(url), headers: (init.headers || {}) as Record<string, string>, body: JSON.parse(String(init.body || 'null')) };
    calls.push(call);
    return respond(call, calls.length);
  });
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch };
}
const keyOf = (c: Call) => c.headers['x-goog-api-key'] || (c.headers.Authorization || '').replace(/^Bearer /, '');
const req = { resumeText: RESUME, jdText: JD };
const req2 = { resumeText: `${RESUME}\nRotated on-call duty weekly.`, jdText: JD };
const req3 = { resumeText: `${RESUME}\nMentored two new analysts.`, jdText: JD };

function expectNoSecrets(value: unknown) {
  const text = JSON.stringify(value);
  for (const s of ALL_SECRETS) expect(text).not.toContain(s);
}

describe('config: keys, models and free-only rules', () => {
  it('collects keys from _API_KEY, _API_KEYS and numbered _API_KEY_N, without duplicates', () => {
    const cfg = readAiPipelineConfig({
      ...ONE_MODEL,
      GEMINI_API_KEY: KEY_A,
      GEMINI_API_KEYS: `${KEY_A}, ${KEY_B}`,
      GEMINI_API_KEY_3: 'AIzaSyKEY-CCCCCCCCCCCCCCCCCCCC',
      GROQ_API_KEYS: `${GROQ_KEY}\ngsk_SECOND_KEY_ABCDEFGH`,
    });
    expect(cfg.slots.filter((s) => s.provider.id === 'gemini')).toHaveLength(3);
    expect(cfg.slots.filter((s) => s.provider.id === 'groq')).toHaveLength(2);
    expect(cfg.providers).toEqual(['gemini', 'groq']);
    expectNoSecrets(describeAiPipelineConfig(cfg));
    expectNoSecrets(cfg.slots.map((s) => s.id));
  });

  it('refuses paid OpenRouter models and keeps only ":free" ones', () => {
    const cfg = readAiPipelineConfig({ OPENROUTER_API_KEY: OR_KEY, OPENROUTER_MODELS: 'openai/gpt-5, meta-llama/llama-3.3-70b-instruct:free' });
    expect(cfg.slots.map((s) => s.model)).toEqual(['meta-llama/llama-3.3-70b-instruct:free']);
    expect(cfg.warnings.join(' ')).toMatch(/openai\/gpt-5/);
  });

  it('skips OpenRouter when keys are set but no free model is named', () => {
    const cfg = readAiPipelineConfig({ OPENROUTER_API_KEY: OR_KEY });
    expect(cfg.slots).toHaveLength(0);
    expect(cfg.warnings.join(' ')).toMatch(/OPENROUTER/);
  });

  it('honours AI_PROVIDER_ORDER and AI_PROVIDERS_DISABLED', () => {
    const env = { GEMINI_API_KEY: KEY_A, GROQ_API_KEY: GROQ_KEY, CEREBRAS_API_KEY: CEREBRAS_KEY };
    expect(readAiPipelineConfig({ ...env, AI_PROVIDER_ORDER: 'groq,gemini' }).providers).toEqual(['groq', 'gemini', 'cerebras']);
    expect(readAiPipelineConfig({ ...env, AI_PROVIDERS_DISABLED: 'gemini' }).providers).toEqual(['groq', 'cerebras']);
  });

  it('adds owner-defined OpenAI-compatible providers, keyless only on localhost', () => {
    const local = readAiPipelineConfig({ AI_PROVIDER_OLLAMA_BASE_URL: 'http://localhost:11434/v1', AI_PROVIDER_OLLAMA_MODEL: 'qwen3:8b' });
    expect(local.slots).toHaveLength(1);
    expect(local.slots[0].provider.id).toBe('ollama');
    const remoteHttp = readAiPipelineConfig({ AI_PROVIDER_EVIL_BASE_URL: 'http://example.com/v1', AI_PROVIDER_EVIL_API_KEY: EVIL_KEY, AI_PROVIDER_EVIL_MODEL: 'm1' });
    expect(remoteHttp.slots).toHaveLength(0);
    const remoteNoKey = readAiPipelineConfig({ AI_PROVIDER_FREEAPI_BASE_URL: 'https://api.example.com/v1', AI_PROVIDER_FREEAPI_MODEL: 'm1' });
    expect(remoteNoKey.slots).toHaveLength(0);
  });

  it('passes only AI settings from the server environment', () => {
    const picked = pickAiEnv({ GEMINI_API_KEY: 'x', GROQ_API_KEYS: 'y', SUPABASE_SERVICE_ROLE_KEY: 'nope', VITE_GEMINI_API_KEY: 'nope', UPSTASH_REDIS_REST_URL: 'https://u', AI_DAILY_LIMIT: '900' });
    expect(Object.keys(picked).sort()).toEqual(['AI_DAILY_LIMIT', 'GEMINI_API_KEY', 'GROQ_API_KEYS', 'UPSTASH_REDIS_REST_URL']);
  });
});

describe('router: rotation and fallback', () => {
  it('spreads requests over the keys of one provider', async () => {
    const { calls, fetchImpl } = recorder(() => geminiOk());
    const env = { GEMINI_API_KEYS: `${KEY_A},${KEY_B}` };
    await handleAtsExtract(req, env, fetchImpl);
    await handleAtsExtract(req2, env, fetchImpl);
    await handleAtsExtract(req3, env, fetchImpl);
    expect(calls.map(keyOf)).toEqual([KEY_A, KEY_B, KEY_A]);
  });

  it('moves to the next key on a 429 and rests the limited key', async () => {
    const { calls, fetchImpl } = recorder((c) =>
      keyOf(c) === KEY_A ? new Response('{"error":{"status":"RESOURCE_EXHAUSTED"}}', { status: 429, headers: { 'retry-after': '40' } }) : geminiOk()
    );
    const env = { GEMINI_API_KEYS: `${KEY_A},${KEY_B}` };
    const first = await handleAtsExtract(req, env, fetchImpl);
    expect(first.body).toMatchObject({ available: true, provider: 'gemini' });
    expect(calls.map(keyOf)).toEqual([KEY_A, KEY_B]);
    const slotA = readAiPipelineConfig(env).slots.find((s) => s.key === KEY_A)!;
    const left = localCooldownLeftMs(slotA.id, Date.now());
    expect(left).toBeGreaterThan(30_000);
    expect(left).toBeLessThanOrEqual(40_000);
    // While it rests, key A is not called at all, even when it is its turn.
    await handleAtsExtract(req2, env, fetchImpl);
    await handleAtsExtract(req3, env, fetchImpl);
    expect(calls.slice(2).map(keyOf)).toEqual([KEY_B, KEY_B]);
    expectNoSecrets(first.body);
  });

  it('rests a key until the provider resets its day after a daily-quota 429', async () => {
    const { fetchImpl } = recorder((c) =>
      keyOf(c) === KEY_A
        ? new Response('{"error":{"message":"Quota exceeded for metric generate_content_free_tier_requests, limit: GenerateRequestsPerDayPerProjectPerModel-FreeTier"}}', { status: 429 })
        : geminiOk()
    );
    const env = { GEMINI_API_KEYS: `${KEY_A},${KEY_B}` };
    await handleAtsExtract(req, env, fetchImpl);
    const slotA = readAiPipelineConfig(env).slots.find((s) => s.key === KEY_A)!;
    expect(localCooldownLeftMs(slotA.id, Date.now())).toBeGreaterThan(60_000);
  });

  it('falls through to the next provider (OpenAI-compatible) when every Gemini key is limited', async () => {
    const { calls, fetchImpl } = recorder((c) => (c.url.includes('generativelanguage') ? new Response('quota', { status: 429 }) : chatOk()));
    const res = await handleAtsExtract(req, { ...ONE_MODEL, GEMINI_API_KEYS: `${KEY_A},${KEY_B}`, GROQ_API_KEY: GROQ_KEY }, fetchImpl);
    expect(res.body).toMatchObject({ available: true, provider: 'groq', model: 'openai/gpt-oss-120b' });
    const groq = calls[2];
    expect(groq.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(groq.headers.Authorization).toBe(`Bearer ${GROQ_KEY}`);
    expect(groq.body.response_format).toEqual({ type: 'json_object' });
    expect(groq.body.temperature).toBe(0);
    expect(groq.body.messages[0].content).toMatch(/JSON schema/);
    expectNoSecrets(res.body);
  });

  it('skips a bad key (401) for hours and still answers from the next one', async () => {
    const { calls, fetchImpl } = recorder((c) => (keyOf(c) === KEY_A ? new Response('{"error":"API key not valid"}', { status: 400 }) : geminiOk()));
    const env = { GEMINI_API_KEYS: `${KEY_A},${KEY_B}` };
    const res = await handleAtsExtract(req, env, fetchImpl);
    expect(res.body).toMatchObject({ available: true });
    expect(calls.map(keyOf)).toEqual([KEY_A, KEY_B]);
    const slotA = readAiPipelineConfig(env).slots.find((s) => s.key === KEY_A)!;
    expect(localCooldownLeftMs(slotA.id, Date.now())).toBeGreaterThan(3_600_000);
  });

  it('tries the next provider when an answer is not usable JSON', async () => {
    const { fetchImpl } = recorder((c) => (c.url.includes('generativelanguage') ? new Response('{"candidates":[{"content":{"parts":[{"text":"not json at all"}]}}]}') : chatOk()));
    const res = await handleAtsExtract(req, { GEMINI_API_KEY: KEY_A, GROQ_API_KEY: GROQ_KEY }, fetchImpl);
    expect(res.body).toMatchObject({ available: true, provider: 'groq' });
  });

  it('a model the provider does not know (404) is skipped for every key of that model', async () => {
    const { calls, fetchImpl } = recorder((c) => (c.url.includes('generativelanguage') ? new Response('not found', { status: 404 }) : chatOk()));
    const res = await handleAtsExtract(req, { ...ONE_MODEL, GEMINI_API_KEYS: `${KEY_A},${KEY_B}`, GROQ_API_KEY: GROQ_KEY }, fetchImpl);
    expect(res.body).toMatchObject({ available: true, provider: 'groq' });
    expect(calls.filter((c) => c.url.includes('generativelanguage'))).toHaveLength(1);
  });

  it('does not send a long resume + JD to a provider whose free tier cannot take it', async () => {
    const long = { resumeText: `${RESUME}\n${'- Investigated phishing alerts and documented each case in the tracker.\n'.repeat(260)}`, jdText: JD };
    const { calls, fetchImpl } = recorder((c) => (c.url.includes('groq') ? chatOk() : geminiOk()));
    const res = await handleAtsExtract(long, { GROQ_API_KEY: GROQ_KEY, GEMINI_API_KEY: KEY_A, AI_PROVIDER_ORDER: 'groq,gemini' }, fetchImpl);
    expect(calls.some((c) => c.url.includes('groq'))).toBe(false);
    expect(res.body).toMatchObject({ available: true, provider: 'gemini' });
  });

  it('paces each key under its own per-minute limit before the provider has to refuse', async () => {
    const { calls, fetchImpl } = recorder(() => geminiOk());
    const env = { ...ONE_MODEL, GEMINI_API_KEY: KEY_A, GEMINI_RPM: '1', GROQ_API_KEY: GROQ_KEY };
    const { fetchImpl: chatFetch } = recorder(() => chatOk());
    await handleAtsExtract(req, env, fetchImpl);
    const second = await handleAtsExtract(req2, env, (async (u: string, i: RequestInit) =>
      (String(u).includes('groq') ? (chatFetch as any)(u, i) : fetchImpl(u, i))) as unknown as typeof fetch);
    expect(calls).toHaveLength(1);
    expect(second.body).toMatchObject({ available: true, provider: 'groq' });
  });
});

describe('router: when nothing is left, the scan uses rules alone', () => {
  it('returns rate_limited when every key of every provider is limited', async () => {
    const { calls, fetchImpl } = recorder(() => new Response('quota', { status: 429 }));
    const env = { ...ONE_MODEL, GEMINI_API_KEYS: `${KEY_A},${KEY_B}`, GROQ_API_KEY: GROQ_KEY };
    const res = await handleAtsExtract(req, env, fetchImpl);
    expect(res.body).toMatchObject({ available: false, reason: 'rate_limited' });
    expect(calls).toHaveLength(3);
    // Every key is now resting: the next scan answers at once, without calling anyone.
    const again = await handleAtsExtract(req2, env, fetchImpl);
    expect(again.body).toMatchObject({ available: false, reason: 'rate_limited' });
    expect(calls).toHaveLength(3);
    expectNoSecrets([res.body, again.body]);
  });

  it('never makes more than AI_MAX_ATTEMPTS calls for one scan', async () => {
    const keys = Array.from({ length: 8 }, (_, i) => `AIzaSyKEY-${i}${'x'.repeat(20)}`).join(',');
    const { calls, fetchImpl } = recorder(() => new Response('quota', { status: 429 }));
    await handleAtsExtract(req, { GEMINI_API_KEYS: keys, AI_MAX_ATTEMPTS: '3' }, fetchImpl);
    expect(calls).toHaveLength(3);
  });

  it('reports not_configured with no keys, without calling anyone', async () => {
    const { calls, fetchImpl } = recorder(() => geminiOk());
    const res = await handleAtsExtract(req, {}, fetchImpl);
    expect(res.body).toMatchObject({ available: false, reason: 'not_configured' });
    expect(calls).toHaveLength(0);
  });

  it('keeps provider error text and keys out of the message', async () => {
    const { fetchImpl } = recorder(() => new Response(`{"error":"bad key ${KEY_A} at internal-host-7"}`, { status: 500 }));
    const res = await handleAtsExtract(req, { GEMINI_API_KEY: KEY_A, AI_RETRY_DELAY_MS: '0' }, fetchImpl);
    expect(res.body).toMatchObject({ available: false, reason: 'upstream_error' });
    expect(JSON.stringify(res.body)).not.toContain('internal-host-7');
    expectNoSecrets(res.body);
  });
});

describe('router: shared state across server instances (Upstash)', () => {
  function memoryStore(): SharedSlotStore & { cooled: string[]; counted: string[]; cooling: Set<string> } {
    const s = {
      cooled: [] as string[],
      counted: [] as string[],
      cooling: new Set<string>(),
      async read() {
        return { cooling: new Set(s.cooling), dayCounts: new Map<string, number>() };
      },
      async cool(slot: { id: string }) {
        s.cooled.push(slot.id);
        s.cooling.add(slot.id);
      },
      async count(slot: { id: string }) {
        s.counted.push(slot.id);
      },
    };
    return s;
  }

  it('skips a key another instance marked as resting, and shares its own rests', async () => {
    const cfg = readAiPipelineConfig({ ...ONE_MODEL, GEMINI_API_KEYS: `${KEY_A},${KEY_B}` });
    const store = memoryStore();
    const slotA = cfg.slots.find((s) => s.key === KEY_A)!;
    const slotB = cfg.slots.find((s) => s.key === KEY_B)!;
    store.cooling.add(slotA.id);
    const { calls, fetchImpl } = recorder(() => new Response('quota', { status: 429 }));
    const out = await routeAiRequest(cfg, { prompt: 'p', responseSchema: {}, accept: () => ({}), fetchImpl, store });
    expect(out.ok).toBe(false);
    expect(calls.map(keyOf)).toEqual([KEY_B]);
    expect(store.cooled).toEqual([slotB.id]);
    expect(store.counted).toEqual([slotB.id]);
    expectNoSecrets([store.cooled, store.counted, out]);
  });

  it('uses the Upstash REST pipeline with slot ids, never keys', async () => {
    resetSlotState();
    const bodies: string[] = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      if (String(url).startsWith('https://redis.example')) {
        bodies.push(String(init.body));
        const cmds = JSON.parse(String(init.body)) as unknown[][];
        return new Response(JSON.stringify(cmds.map((c) => ({ result: c[0] === 'MGET' ? [null, null, null, null] : 1 }))));
      }
      return new Response('quota', { status: 429 });
    }) as unknown as typeof fetch;
    await handleAtsExtract(req, { GEMINI_API_KEYS: `${KEY_A},${KEY_B}`, UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'tok' }, fetchImpl);
    const all = bodies.join('\n');
    expect(all).toMatch(/"SET","hireflow:ai:slot:gemini:gemini-3\.5-flash-lite:[0-9a-f]{10}:cool"/);
    expectNoSecrets(all);
  });
});

describe('daily limits follow the keys', () => {
  const geminiKeys = (n: number) => Array.from({ length: n }, (_, i) => `AIzaSyKEY-${i}${'x'.repeat(20)}`).join(',');

  it('adding a key raises the site limit; one person always gets five scans a day', () => {
    const one = readAiPipelineConfig({ GEMINI_API_KEYS: geminiKeys(1) });
    const three = readAiPipelineConfig({ GEMINI_API_KEYS: geminiKeys(3), GROQ_API_KEY: GROQ_KEY });
    // Per key: two Flash Lite models x 500, plus two Gemma models counted at 1,000 each.
    expect([one.daily.site, one.daily.person.scan]).toEqual([2700, 5]); // 3000 x 90%
    expect([three.daily.site, three.daily.person.scan]).toEqual([8194, 5]); // (9000 + 105) x 90%
  });

  it("a number set by the owner wins; 'auto' goes back to following the keys", () => {
    const env = { GEMINI_API_KEYS: geminiKeys(3) };
    const fixed = readAiPipelineConfig({ ...env, AI_DAILY_LIMIT: '400', AI_SCANS_PER_PERSON: '3' });
    expect([fixed.daily.site, fixed.daily.person.scan]).toEqual([400, 3]);
    const auto = readAiPipelineConfig({ ...env, AI_DAILY_LIMIT: 'auto', AI_DAILY_LIMIT_PER_VISITOR: '40' });
    // The older per-visitor setting (it counted calls, not scans) no longer raises the five.
    expect([auto.daily.site, auto.daily.person.scan]).toEqual([8100, 5]);
    expect(auto.warnings.join(' ')).toContain('AI_SCANS_PER_PERSON');
  });

  it('uses the second Gemini model when the first has no quota left on any key', async () => {
    const { calls, fetchImpl } = recorder((c) => (c.url.includes('gemini-3.5-flash-lite') ? new Response('PerDay', { status: 429 }) : geminiOk()));
    const res = await handleAtsExtract(req, { GEMINI_API_KEYS: `${KEY_A},${KEY_B}` }, fetchImpl);
    expect(calls).toHaveLength(3);
    expect(res.body).toMatchObject({ available: true, provider: 'gemini', model: 'gemini-3.1-flash-lite' });
  });

  it('falls back to Gemma when both Flash Lite models are used up, with the schema in the prompt', async () => {
    const { calls, fetchImpl } = recorder((c) => (c.url.includes('flash-lite') ? new Response('PerDay', { status: 429 }) : geminiOk()));
    const res = await handleAtsExtract(req, { GEMINI_API_KEY: KEY_A }, fetchImpl);
    expect(res.body).toMatchObject({ available: true, provider: 'gemini', model: 'gemma-4-31b-it' });
    const gemma = calls.find((c) => c.url.includes('gemma-4-31b-it'))!;
    expect(gemma.body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'minimal' });
    expect(gemma.body.generationConfig.responseSchema).toBeUndefined();
    expect(gemma.body.generationConfig.responseFormat).toBeUndefined();
    expect(gemma.body.contents[0].parts[0].text).toMatch(/^Reply with one JSON object only/);
  });

  it('keeps Gemma at its own free limits, even when the Gemini-wide numbers are raised', () => {
    const cfg = readAiPipelineConfig({ GEMINI_API_KEY: KEY_A, GEMINI_RPM: '15' });
    const gemma = cfg.slots.filter((x) => x.model.startsWith('gemma-'));
    expect(gemma.map((x) => x.model)).toEqual(['gemma-4-31b-it', 'gemma-4-26b-a4b-it']);
    expect(gemma.every((x) => x.rpm === 2 && x.maxRequestTokens === 15_000 && x.readingsPerDay === 1_000)).toBe(true);
    expect(cfg.slots.filter((x) => x.model.includes('flash-lite')).every((x) => x.rpm === 15)).toBe(true);
    // Gemma comes after both Flash Lite models.
    expect(cfg.slots.map((x) => x.model).indexOf('gemma-4-31b-it')).toBeGreaterThan(cfg.slots.map((x) => x.model).lastIndexOf('gemini-3.1-flash-lite'));
  });

  it('reads only the answer, not the thinking parts', async () => {
    const thinking = () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Let me think about this {', thought: true }, { text: JSON.stringify(GOOD) }] } }] }), { status: 200 });
    const { fetchImpl } = recorder(() => thinking());
    const res = await handleAtsExtract(req, { GEMINI_API_KEY: KEY_A }, fetchImpl);
    expect(res.body).toMatchObject({ available: true });
  });

  it('asks Qwen on Groq not to spend tokens on hidden reasoning', async () => {
    const { calls, fetchImpl } = recorder((c) => (c.body.model.startsWith('qwen/') ? chatOk() : new Response('quota', { status: 429 })));
    const res = await handleAtsExtract(req, { GROQ_API_KEY: GROQ_KEY }, fetchImpl);
    expect(res.body).toMatchObject({ available: true, model: 'qwen/qwen3.8-27b' });
    expect(calls.map((c) => c.body.reasoning_effort)).toEqual(['low', 'none']);
  });

  async function countedAfter(ai: () => Response): Promise<number> {
    let count = 0;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      if (!String(url).startsWith('https://redis.example')) return ai();
      const cmds = JSON.parse(String(init.body)) as unknown[][];
      return new Response(JSON.stringify(cmds.map((c) => {
        if (c[0] === 'MGET') return { result: c.slice(1).map(() => null) };
        if (String(c[1]).endsWith(':site')) {
          if (c[0] === 'INCR') count += 1;
          if (c[0] === 'DECR') count -= 1;
        }
        return { result: 1 };
      })));
    }) as unknown as typeof fetch;
    await handleAtsExtract(req, { GEMINI_API_KEY: KEY_A, VISITOR_KEY: 'v1', UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'tok' }, fetchImpl);
    return count;
  }

  it('counts a reading only when an AI service answered', async () => {
    expect(await countedAfter(() => geminiOk())).toBe(1);
    resetAtsExtractServerState();
    expect(await countedAfter(() => new Response('quota', { status: 429 }))).toBe(0);
    resetAtsExtractServerState();
    expect(await countedAfter(() => new Response('{"candidates":[{"content":{"parts":[{"text":"not json"}]}}]}'))).toBe(1);
  });
});

describe('reading model text', () => {
  it('drops reasoning blocks and prose around the JSON object', () => {
    expect(parseModelJson('<think>let me see {not this}</think>\nHere it is: {"a":1} done')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseModelJson('no json here')).toBeNull();
  });
});
