// ============================================================
// Trial of the whole-document reading (src/lib/ai/matchContract.ts): each pair goes to the free Gemini model the site
// uses, every quote is checked, and the four questions are answered by our own code.
//   npm run ai:match-trial -- path\to\match-trial-cases.json           all pairs
//   npm run ai:match-trial -- path\to\match-trial-cases.json --quick   the first 3 only
// Keys come from .env.local, .env or the shell on this computer and are never printed or saved.
// Cases and results are resume text: both stay out of git (see .gitignore). A stopped run carries on from where it was.
// ============================================================

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, loadEnv } from 'vite';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!file || !existsSync(file)) {
  console.error('Give the cases file, for example: npm run ai:match-trial -- C:\\Users\\you\\Downloads\\match-trial-cases.json');
  process.exit(1);
}
const quick = process.argv.includes('--quick');
const GAP_MS = 6_000;
const TRIES = 3;
const FATAL = ['auth', 'payment', 'model_missing', 'bad_request'];
const outFile = file.replace(/\.json$/i, '') + '-results.json';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { middlewareMode: true, hmr: false } });
try {
  const load = (p) => vite.ssrLoadModule(p);
  const { pickAiEnv } = await load('/src/server/ai/env.ts');
  const { readAiPipelineConfig } = await load('/src/server/ai/config.ts');
  const { callSlot } = await load('/src/server/ai/callProvider.ts');
  const { DEFAULT_GEMINI_MODEL } = await load('/src/server/ai/providers.ts');
  const { parseModelJson } = await load('/src/lib/ai/extractionContract.ts');
  const { redactPii } = await load('/src/lib/ai/piiRedaction.ts');
  const { buildMatchPrompt, verifyMatch, MATCH_SCHEMA, MATCH_PROMPT_VERSION } = await load('/src/lib/ai/matchContract.ts');
  const { decideMatch } = await load('/src/features/ats/match/decide.ts');

  const config = readAiPipelineConfig({ ...pickAiEnv(loadEnv('development', process.cwd(), '')), ...pickAiEnv(process.env) });
  const slots = config.slots.filter((s) => s.provider.id === 'gemini' && s.model === DEFAULT_GEMINI_MODEL);
  if (slots.length === 0) throw new Error(`No Gemini key for ${DEFAULT_GEMINI_MODEL} was found on this computer. See docs/AI_PIPELINE.md.`);

  const cases = JSON.parse(readFileSync(file, 'utf8')).slice(0, quick ? 3 : undefined);
  const saved = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : null;
  const out = saved?.promptVersion === MATCH_PROMPT_VERSION ? saved : { promptVersion: MATCH_PROMPT_VERSION, model: DEFAULT_GEMINI_MODEL, results: [] };
  console.log(`Model: ${DEFAULT_GEMINI_MODEL}, ${cases.length} pairs, about ${Math.ceil((cases.length * 12) / 60)} minutes.`);

  let key = 0;
  let failedInARow = 0;
  for (const [n, c] of cases.entries()) {
    if (out.results.some((r) => r.id === c.id && r.reading)) continue;
    const resume = redactPii(c.resume).text;
    const post = redactPii(c.post).text;
    let answer = { kind: 'not_run' };
    let verified = null;
    let ms = 0;
    for (let attempt = 1; attempt <= TRIES && !verified; attempt++) {
      const started = Date.now();
      answer = await callSlot(slots[key % slots.length], buildMatchPrompt(resume, post), { fetchImpl: fetch, timeoutMs: 60_000, now: Date.now, responseSchema: MATCH_SCHEMA, maxOutputTokens: 12_000, thinking: 'medium' });
      ms = Date.now() - started;
      verified = answer.kind === 'ok' ? verifyMatch(parseModelJson(answer.text), resume, post) : null;
      if (verified) break;
      // Another key may still have free calls left.
      if (slots.length > 1) key += 1;
      if (slots.length === 1 && (FATAL.includes(answer.kind) || (answer.kind === 'rate_limited' && answer.daily))) break;
      if (attempt < TRIES) await wait(answer.kind === 'ok' ? GAP_MS : 15_000);
    }
    const decision = verified ? decideMatch(verified.reading, { asOf: new Date(`${c.asOf}T00:00:00Z`) }) : null;
    out.results = out.results.filter((r) => r.id !== c.id);
    out.results.push({ id: c.id, kind: answer.kind, ms, raw: answer.kind === 'ok' ? answer.text : null, reading: verified?.reading ?? null, dropped: verified?.dropped ?? null, decision });
    writeFileSync(outFile, JSON.stringify(out, null, 1));
    console.log(`${n + 1} of ${cases.length}  ${c.id}  ${verified ? 'read' : `no answer (${answer.kind})`}  ${(ms / 1000).toFixed(1)}s`);
    failedInARow = verified ? 0 : failedInARow + 1;
    if (failedInARow === 3) {
      console.log('Stopped after 3 pairs in a row without an answer. Run the same command later to carry on.');
      break;
    }
    await wait(GAP_MS);
  }
  console.log(`\nSaved ${outFile}\nSend that file to Claude.`);
} finally {
  await vite.close();
}
