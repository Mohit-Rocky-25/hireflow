// ============================================================
// Blind trial of the AI writers: the same weak resume lines go to each free model, and every answer passes the same
// fact check as the live site. Used to choose AI_PIPELINE.writers.
//   npm run ai:trial -- path\to\cases.json          all models
//   npm run ai:trial -- path\to\cases.json --quick  the first 3 resumes only
// Keys come from .env.local (or the shell) on this computer and are never printed or saved.
// The cases and results are resume text: both stay out of git (see .gitignore), next to the cases file.
// A stopped run carries on from where it was.
// ============================================================

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, loadEnv } from 'vite';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!file || !existsSync(file)) {
  console.error('Give the cases file, for example: npm run ai:trial -- C:\\Users\\you\\Downloads\\rewrite-trial-cases.json');
  process.exit(1);
}
const quick = process.argv.includes('--quick');
const WRITERS = ['gemini:gemini-3.5-flash-lite'];
/** Seconds between two calls to one model, inside every free per-minute limit. */
const GAP_MS = { gemini: 6_000 };
const outFile = file.replace(/\.json$/i, '') + '-results.json';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { middlewareMode: true, hmr: false } });
try {
  const { pickAiEnv } = await vite.ssrLoadModule('/src/server/ai/env.ts');
  const { readAiPipelineConfig } = await vite.ssrLoadModule('/src/server/ai/config.ts');
  const { callSlot } = await vite.ssrLoadModule('/src/server/ai/callProvider.ts');
  const { parseModelJson } = await vite.ssrLoadModule('/src/lib/ai/extractionContract.ts');
  const { redactPii } = await vite.ssrLoadModule('/src/lib/ai/piiRedaction.ts');
  const { AI_PIPELINE } = await vite.ssrLoadModule('/src/config/aiPipeline.ts');
  const { buildRewritePrompt, verifyRewrites, REWRITE_SCHEMA, REWRITE_PROMPT_VERSION } = await vite.ssrLoadModule('/src/lib/ai/rewriteContract.ts');
  const config = readAiPipelineConfig({ ...pickAiEnv(loadEnv('development', process.cwd(), '')), ...pickAiEnv(process.env) });
  // One key per model is enough, and keeps the trial inside one project's limits.
  const slots = WRITERS.map((w) => config.slots.find((s) => `${s.provider.id}:${s.model}` === w)).filter(Boolean);
  if (slots.length === 0) throw new Error('No Gemini or Groq key was found in .env.local. See docs/AI_PIPELINE.md.');
  console.log(`Models: ${slots.map((s) => s.model).join(', ')}`);

  const cases = JSON.parse(readFileSync(file, 'utf8')).slice(0, quick ? 3 : undefined);
  const saved = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : { promptVersion: REWRITE_PROMPT_VERSION, results: [] };
  if (saved.promptVersion !== REWRITE_PROMPT_VERSION) Object.assign(saved, { promptVersion: REWRITE_PROMPT_VERSION, results: [] });
  const isDone = (id, model) => saved.results.some((r) => r.id === id && r.model === model && r.kind === 'ok');
  const safe = (t) => redactPii(t).text;

  await Promise.all(slots.map(async (slot) => {
    let failedInARow = 0;
    for (const c of cases) {
      if (isDone(c.id, slot.model)) continue;
      const request = { role: safe(c.role), asks: c.asks, targets: c.targets.map((t, i) => ({ id: `L${i + 1}`, heading: safe(t.heading ?? ''), line: safe(t.line) })) };
      let out;
      let ms = 0;
      for (let attempt = 1; attempt <= 3; attempt++) {
        const t0 = Date.now();
        out = await callSlot(slot, buildRewritePrompt(request), { fetchImpl: fetch, timeoutMs: 45_000, now: Date.now, responseSchema: REWRITE_SCHEMA, maxOutputTokens: 8_000, thinking: AI_PIPELINE.writeThinking });
        ms = Date.now() - t0;
        if (out.kind === 'ok' || (out.kind === 'rate_limited' && out.daily) || ['auth', 'model_missing', 'bad_request'].includes(out.kind)) break;
        console.log(`${slot.model}  ${c.id}  try ${attempt}: ${out.kind} after ${(ms / 1000).toFixed(0)}s${attempt < 3 ? ', trying again' : ''}`);
        if (attempt < 3) await wait(20_000);
      }
      const checked = out.kind === 'ok' ? verifyRewrites(parseModelJson(out.text), request) : null;
      saved.results = saved.results.filter((r) => !(r.id === c.id && r.model === slot.model));
      saved.results.push({ id: c.id, model: slot.model, kind: out.kind, ms, raw: out.kind === 'ok' ? out.text : null, checked });
      writeFileSync(outFile, JSON.stringify(saved, null, 1));
      const kept = (checked ?? []).reduce((n, l) => n + l.versions.length, 0);
      console.log(`${slot.model}  ${c.id}  ${out.kind}  ${(ms / 1000).toFixed(1)}s  ${kept} of ${request.targets.length * 2} versions passed the fact check`);
      if (out.kind === 'auth' || out.kind === 'model_missing' || (out.kind === 'rate_limited' && out.daily)) {
        console.log(`${slot.model}: stopped (${out.kind === 'auth' ? 'the key was refused, check it in .env.local' : out.kind}). Run the same command later to carry on.`);
        return;
      }
      failedInARow = out.kind === 'ok' ? 0 : failedInARow + 1;
      if (failedInARow === 3) {
        console.log(`${slot.model}: stopped after 3 resumes in a row without an answer (${out.kind}).`);
        return;
      }
      await wait(GAP_MS[slot.provider.id] ?? 10_000);
    }
  }));
  console.log(`\nSaved ${outFile}\nSend that file to Claude.`);
} finally {
  await vite.close();
}
