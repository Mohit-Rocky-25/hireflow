// ============================================================
// AI key check: shows which free AI keys and models the server will use, without printing any key.
//   npm run ai:check            reads .env / .env.local and the shell environment, lists the slots
//   npm run ai:check -- --ping  also sends one tiny request through each key (uses one free request each)
// Keys appear only as a short fingerprint (first 10 hex characters of their SHA-256).
// ============================================================

import { createServer, loadEnv } from 'vite';

const ping = process.argv.includes('--ping');
const fileEnv = loadEnv('development', process.cwd(), '');

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true, hmr: false },
});
try {
  const { pickAiEnv } = await vite.ssrLoadModule('/src/server/ai/env.ts');
  const { readAiPipelineConfig, describeAiPipelineConfig } = await vite.ssrLoadModule('/src/server/ai/config.ts');
  const { callSlot } = await vite.ssrLoadModule('/src/server/ai/callProvider.ts');

  const env = { ...pickAiEnv(fileEnv), ...pickAiEnv(process.env) };
  const config = readAiPipelineConfig(env);
  console.log('AI providers, in the order they are tried:\n');
  for (const line of describeAiPipelineConfig(config)) console.log(`  ${line}`);
  console.log(`\n${config.slots.length} slot(s) (provider x model x key). Up to ${config.maxAttempts} tried per scan, ${config.instanceCallsPerMinute} scans per minute per server.`);

  if (ping && config.slots.length) {
    console.log('\nPinging each slot once (one free request each):\n');
    const schema = { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] };
    for (const slot of config.slots) {
      const t0 = Date.now();
      const out = await callSlot(slot, 'Reply with the JSON object {"ok": true} and nothing else.', {
        fetchImpl: fetch,
        timeoutMs: 20_000,
        now: Date.now,
        responseSchema: schema,
        maxOutputTokens: 512,
      });
      const what = out.kind === 'ok' ? 'ok' : out.kind === 'rate_limited' ? `rate limited (${out.daily ? 'daily quota' : 'per minute'})` : out.kind;
      console.log(`  ${slot.provider.id} / ${slot.model} / ${slot.keyFingerprint || 'local'}: ${what} in ${Date.now() - t0} ms`);
    }
  } else if (!ping && config.slots.length) {
    console.log('\nRun with --ping to test each key with one real request.');
  }
} finally {
  await vite.close();
}
