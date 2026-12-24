import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleAiRequest, resetAtsExtractServerState } from '../atsExtractHandler';
import { improveLine } from '../../lib/ai/improveLineClient';

beforeEach(() => resetAtsExtractServerState());
const reply = (payload: unknown) =>
  (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as unknown as typeof fetch;
const body = { task: 'improve_line', line: 'Modelled a bracket in SolidWorks', answer: 'checked the stress by hand, 8% difference' };
const env = { GEMINI_API_KEY: 'server-key' };

describe('Improve this line, on the server', () => {
  it('returns only versions made of the person\'s own facts', async () => {
    const good = 'Modelled a bracket in SolidWorks and checked the stress by hand with 8% difference';
    const out = await handleAiRequest(body, env, reply({ versions: ['Modelled a bracket in SolidWorks, cutting cost by 40%', good] }));
    expect(out.body).toEqual({ available: true, versions: [good] });
  });
  it('returns nothing when every version adds a fact', async () => {
    const out = await handleAiRequest(body, env, reply({ versions: ['Led a team of 5 to model a bracket, 8% difference'] }));
    expect(out.body).toMatchObject({ available: false, reason: 'invalid_model_output' });
  });
  it('refuses empty or very long input without calling the AI', async () => {
    const spy = vi.fn();
    expect((await handleAiRequest({ ...body, line: 'x' }, env, spy as never)).status).toBe(400);
    expect((await handleAiRequest({ ...body, line: 'x'.repeat(500) }, env, spy as never)).status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });
  it('says so when no key is set', async () => {
    expect((await handleAiRequest(body, {}, reply({}))).body).toMatchObject({ available: false, reason: 'not_configured' });
  });
  it('sends no contact details upstream', async () => {
    const seen = vi.fn(async (_u: unknown, init?: RequestInit) => {
      seen.mock.calls.length;
      return reply({ versions: [] })(String(_u), init);
    });
    await handleAiRequest({ ...body, answer: 'mail me at asha@example.com or 9876543210' }, env, seen as unknown as typeof fetch);
    const sent = JSON.stringify(seen.mock.calls);
    expect(sent).not.toContain('asha@example.com');
    expect(sent).not.toContain('9876543210');
  });
});

describe('Improve this line, in the browser', () => {
  const server = (payload: unknown) => (async () => new Response(JSON.stringify(payload), { status: 200 })) as unknown as typeof fetch;
  it('checks the answer again', async () => {
    const out = await improveLine({ line: body.line, answer: body.answer }, { accessToken: null, fetchImpl: server({ available: true, versions: ['Modelled a bracket in ANSYS'] }) });
    expect(out).toMatchObject({ ok: false, reason: 'invalid_model_output' });
  });
  it('passes on a plain reason when AI is off', async () => {
    const out = await improveLine({ line: body.line, answer: body.answer }, { accessToken: null, fetchImpl: server({ available: false, reason: 'sign_in_required', message: 'Sign in' }) });
    expect(out).toEqual({ ok: false, reason: 'sign_in_required', message: 'Sign in' });
  });
});
