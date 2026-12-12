// ============================================================
// Live AI reading eval: sends every synthetic resume + JD pair in
// src/features/ats/__tests__/fixtures/eval-pairs to the local AI endpoint and saves the raw readings.
//   1. npm run dev        (in another terminal; needs at least one AI key in .env.local, see docs/AI_PIPELINE.md)
//   2. npm run ai:eval    (writes ai-eval-results.json, which is git-ignored)
// The pairs are fictional, so nothing personal is sent. Pairs run one at a time, a few seconds apart,
// to stay inside the Gemini free-tier rate limit. Pass pair numbers to run only some: npm run ai:eval -- 07 08
// ============================================================

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.HIREFLOW_URL || 'http://localhost:5173';
const DIR = 'src/features/ats/__tests__/fixtures/eval-pairs';
const GAP_MS = Number(process.env.AI_EVAL_GAP_MS || 5000);
const only = process.argv.slice(2);

const files = readdirSync(DIR);
// Two naming styles: "07_Resume_x.txt" + "07_JD_y.txt", and "Resume1_x.txt" + "JD1_y.txt" (run as "R1").
const pairs = [
  ...files.filter((f) => /^\d+_Resume_/.test(f)).map((f) => {
    const n = f.split('_')[0];
    return { n, resume: f, jd: files.find((x) => x.startsWith(`${n}_JD_`)) };
  }),
  ...files.filter((f) => /^Resume\d+_/.test(f)).map((f) => {
    const k = f.match(/^Resume(\d+)_/)[1];
    return { n: `R${k}`, resume: f, jd: files.find((x) => x.startsWith(`JD${k}_`)) };
  }),
]
  .filter((p) => p.jd && (only.length === 0 || only.includes(p.n)))
  .sort((a, b) => a.n.localeCompare(b.n));

const out = { generatedAt: new Date().toISOString(), base: BASE, results: [] };
for (const [i, p] of pairs.entries()) {
  const resumeText = readFileSync(join(DIR, p.resume), 'utf8');
  const jdText = readFileSync(join(DIR, p.jd), 'utf8');
  const t0 = Date.now();
  let body;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${BASE}/api/ats/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText, jdText }),
      });
      body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    } catch (e) {
      console.error(`\nCould not reach ${BASE}. Is "npm run dev" running?`);
      process.exit(1);
    }
    // Gemini overload or the per-minute guard: wait and try the same pair again (up to 3 times).
    if (body?.available || !['upstream_error', 'rate_limited', 'timeout'].includes(body?.reason)) break;
    if (attempt < 3) {
      console.log(`${p.n}  busy (${body.reason}), retrying in 20s...`);
      await new Promise((r) => setTimeout(r, 20000));
    }
  }
  const ms = Date.now() - t0;
  out.results.push({ pair: p.n, resume: p.resume, jd: p.jd, ms, response: body });
  const ok = body?.available ? `ok (${body.provider || "gemini"}/${body.model}, ${body.extraction?.matches?.length ?? 0} matches)` : `NOT USED: ${body?.reason || body?.error} ${body?.message || ''}`;
  console.log(`${p.n}  ${ok}  ${(ms / 1000).toFixed(1)}s`);
  if (i < pairs.length - 1) await new Promise((r) => setTimeout(r, GAP_MS));
}
writeFileSync('ai-eval-results.json', JSON.stringify(out, null, 2));
console.log(`\nSaved ai-eval-results.json (${out.results.length} pairs). Send it to Claude, or say "done".`);
