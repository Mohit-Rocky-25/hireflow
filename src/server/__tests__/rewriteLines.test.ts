import { beforeEach, describe, expect, it } from 'vitest';
import { handleAiRequest, resetAtsExtractServerState } from '../atsExtractHandler';
import { readAiPipelineConfig, writerConfig } from '../ai/config';
import { clearRewriteCache, requestRewrites } from '../../lib/ai/rewriteClient';

beforeEach(() => {
  resetAtsExtractServerState();
  clearRewriteCache();
});
const env = { GEMINI_API_KEY: 'server-key', GROQ_API_KEY: 'gsk_test', VISITOR_KEY: 'asha' };
const body = { task: 'rewrite_lines', role: 'QA Engineer', asks: ['JIRA', 'Selenium'], targets: [{ line: 'Involved in defect tracking using JIRA', heading: 'Test Analyst' }] };
const answer = (lines: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ lines }) }] } }] }), { status: 200 });
const recorder = (reply: (url: string) => Response) => {
  const sent: Array<{ url: string; body: string }> = [];
  return { sent, f: (async (url: string, init: RequestInit) => { sent.push({ url: String(url), body: String(init.body) }); return reply(String(url)); }) as unknown as typeof fetch };
};
const GOOD = [{ id: 'L1', leave: false, a: 'Tracked defects using JIRA', b: 'Used JIRA to track defects', tip: '' }];

describe('AI rewrites on the server', () => {
  it('asks Flash Lite first, sends only the lines, and returns what passed the fact check', async () => {
    const { sent, f } = recorder(() => answer([{ ...GOOD[0], b: 'Tracked 200 defects using JIRA and Selenium' }]));
    const out = await handleAiRequest(body, env, f);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toContain('gemini-3.5-flash-lite');
    expect(out.body).toMatchObject({ available: true, model: 'gemini-3.5-flash-lite', lines: [{ id: 'L1', versions: [{ text: 'Tracked defects using JIRA' }] }] });
  });
  it('moves to the next writer when an answer adds facts, and says so when all do', async () => {
    const { sent, f } = recorder((url) => (url.includes('gemini-3.1') ? answer(GOOD) : answer([{ id: 'L1', leave: false, a: 'Led QA for 10 apps', b: '', tip: '' }])));
    expect((await handleAiRequest(body, env, f)).body).toMatchObject({ available: true, model: 'gemini-3.1-flash-lite' });
    expect(sent.map((x) => /gemini-3\.\d/.exec(x.url)![0])).toEqual(['gemini-3.5', 'gemini-3.1']);
    const none = await handleAiRequest(body, { GEMINI_API_KEY: 'k' }, recorder(() => answer([{ id: 'L1', leave: false, a: 'Led QA for 10 apps', b: '', tip: '' }])).f);
    expect(none.body).toMatchObject({ available: false, reason: 'invalid_model_output' });
  });
  it('gives the writer time to think, and nothing else', async () => {
    const { sent, f } = recorder(() => answer(GOOD));
    await handleAiRequest(body, env, f);
    expect(JSON.parse(sent[0].body).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'medium' });
  });
  it('tries a line again with the reason when its versions were thrown away, and keeps the rest', async () => {
    const two = { ...body, targets: [...body.targets, { line: 'Worked on login page testing in Selenium', heading: '' }] };
    const { sent, f } = recorder(() => (sent.length === 1
      ? answer([GOOD[0], { id: 'L2', leave: false, a: 'Tested 40 login pages in Selenium', b: '', tip: 'What did you check?' }])
      : answer([{ id: 'L2', leave: false, a: 'Tested the login page in Selenium', b: '', tip: '' }])));
    const out = await handleAiRequest(two, env, f);
    expect(sent).toHaveLength(2);
    expect(sent[1].body).toContain('it changes, adds or drops a number');
    expect(sent[1].body).not.toContain('defect tracking');
    expect(out.body).toMatchObject({ available: true, lines: [{ id: 'L1', versions: [{ text: 'Tracked defects using JIRA' }, {}] }, { id: 'L2', versions: [{ text: 'Tested the login page in Selenium' }] }] });
  });
  it('a second try that fails takes nothing away', async () => {
    const two = { ...body, targets: [...body.targets, { line: 'Worked on login page testing in Selenium', heading: '' }] };
    const { sent, f } = recorder(() => (sent.length === 1 ? answer([GOOD[0], { id: 'L2', leave: false, a: 'Tested 40 login pages', b: '', tip: 'What did you check?' }]) : new Response('', { status: 503 })));
    const out = await handleAiRequest(two, env, f);
    expect(out.body).toMatchObject({ available: true, lines: [{ id: 'L1' }, { id: 'L2', versions: [], tip: 'What did you check?' }] });
  });
  it('removes contact details even when called directly, and refuses a bad request without calling AI', async () => {
    const { sent, f } = recorder(() => answer(GOOD));
    await handleAiRequest({ ...body, targets: [{ line: 'Involved in defect tracking using JIRA, write to asha@example.com', heading: '+91 98765 43210' }] }, env, f);
    expect(sent[0].body).not.toMatch(/asha@example|98765/);
    const bad = recorder(() => answer(GOOD));
    expect((await handleAiRequest({ ...body, targets: [] }, env, bad.f)).status).toBe(400);
    expect(bad.sent).toHaveLength(0);
  });
  it('does not use up a scan, and stops after ten a day', async () => {
    const { f } = recorder(() => answer(GOOD));
    for (let i = 0; i < 10; i++) expect((await handleAiRequest(body, env, f)).body).toMatchObject({ available: true });
    expect((await handleAiRequest(body, env, f)).body).toMatchObject({ available: false, reason: 'daily_limit' });
    expect((await handleAiRequest({ task: 'scans_today' }, env, f)).body).toEqual({ scans: { used: 0, limit: 5 } });
  });
  it('the writing order can be changed without code, and keeps every other model as a spare', () => {
    const e = { ...env, AI_WRITER_ORDER: 'groq:openai/gpt-oss-120b' };
    const all = readAiPipelineConfig(e);
    const w = writerConfig(all, e);
    expect(w.slots[0].model).toBe('openai/gpt-oss-120b');
    expect(w.slots).toHaveLength(all.slots.length);
  });
});

describe('AI rewrites in the browser', () => {
  const input = { role: 'QA Engineer', asks: ['JIRA'], resumeText: 'Asha Verma\nasha@example.com', lines: [{ originalBullet: 'Asha Verma was involved in defect tracking using JIRA' }] };
  it('hides the name, checks every version again and puts the name back', async () => {
    let sent = '';
    const f = (async (_u: string, init: RequestInit) => { sent = String(init.body); return new Response(JSON.stringify({ available: true, provider: 'gemini', model: 'm', lines: [{ id: 'L1', leave: false, tip: '', versions: [{ text: 'Tracked defects using JIRA', checks: [] }, { text: 'Tracked defects using JIRA and Jenkins', checks: [] }] }] })); }) as unknown as typeof fetch;
    const out = await requestRewrites(input, { fetchImpl: f, accessToken: null });
    expect(sent).not.toContain('Asha');
    expect(out).toMatchObject({ ok: true, lines: { [input.lines[0].originalBullet]: { versions: [{ text: 'Tracked defects using JIRA' }] } } });
  });
  it('passes on a plain reason when AI is off', async () => {
    const f = (async () => new Response(JSON.stringify({ available: false, reason: 'daily_limit', message: 'Used up' }))) as unknown as typeof fetch;
    expect(await requestRewrites(input, { fetchImpl: f, accessToken: null })).toEqual({ ok: false, reason: 'daily_limit', message: 'Used up' });
  });
});
