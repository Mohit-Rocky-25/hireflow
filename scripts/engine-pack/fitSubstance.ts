// Fits src/config/evidenceSubstance.ts on the labelled TUNE projects (the final split is never read here).
//   npx tsx scripts/engine-pack/fitSubstance.ts          shows cross-checked accuracy, groups kept apart
//   npx tsx scripts/engine-pack/fitSubstance.ts --write  also writes the weights
import fs from "node:fs";
import zlib from 'node:zlib';
import { SUBSTANCE_FEATURES, substanceFeatures } from '../../src/features/ats/v6/substance';

interface Project { group: string; version: string; level: number; text: string }
const rows: Project[] = zlib.gunzipSync(fs.readFileSync('tests/fixtures/engine-pack/projects.tune.jsonl.gz')).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const X = rows.map((r) => { const f = substanceFeatures(r.text); return [1, ...SUBSTANCE_FEATURES.map((k) => f[k])]; });
const RIDGE = 2;

function ridge(x: number[][], y: number[]): number[] {
  const n = x[0].length;
  const a = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j === n ? 0 : i === j && i > 0 ? RIDGE : 0)));
  x.forEach((row, r) => { for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) a[i][j] += row[i] * row[j]; a[i][n] += row[i] * y[r]; } });
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
    [a[i], a[p]] = [a[p], a[i]];
    for (let k = 0; k < n; k++) { if (k === i) continue; const m = a[k][i] / a[i][i]; for (let j = i; j <= n; j++) a[k][j] -= m * a[i][j]; }
  }
  return a.map((row, i) => row[n] / row[i]);
}
const dot = (w: number[], x: number[]) => w.reduce((s, v, i) => s + v * x[i], 0);

const level = rows.map((r) => r.level);
const claim = rows.map((r) => (r.version === 'flaunt' || r.version === 'named_only' ? 1 : 0));
const groups = [...new Set(rows.map((r) => r.group))];
const FOLDS = 10;
const pl = new Array(rows.length).fill(0), pc = new Array(rows.length).fill(0);
for (let k = 0; k < FOLDS; k++) {
  const held = new Set(groups.filter((_, i) => i % FOLDS === k));
  const tr = rows.map((r, i) => (held.has(r.group) ? -1 : i)).filter((i) => i >= 0);
  const wl = ridge(tr.map((i) => X[i]), tr.map((i) => level[i])), wc = ridge(tr.map((i) => X[i]), tr.map((i) => claim[i]));
  rows.forEach((r, i) => { if (held.has(r.group)) { pl[i] = dot(wl, X[i]); pc[i] = dot(wc, X[i]); } });
}
let ok = 0, all = 0; const RANK: Record<string, number> = { real: 3, honest_small: 2, tutorial: 1, flaunt: 1, named_only: 0 };
const pairs: Record<string, [number, number]> = {};
for (const g of groups) { const idx = rows.map((r, i) => (r.group === g ? i : -1)).filter((i) => i >= 0);
  for (const a of idx) for (const b of idx) if (RANK[rows[a].version] > RANK[rows[b].version]) { all++; const good = pl[a] > pl[b]; if (good) ok++; const k = `${rows[a].version} over ${rows[b].version}`; (pairs[k] ??= [0, 0])[1]++; if (good) pairs[k][0]++; } }
console.log('right order inside a group:', `${((100 * ok) / all).toFixed(1)}% of ${all}`);
for (const [k, [g, n]] of Object.entries(pairs)) console.log('  ', k, `${((100 * g) / n).toFixed(1)}% of ${n}`);
console.log('level within one step:', `${((100 * rows.filter((r, i) => Math.abs(pl[i] - r.level) <= 1).length) / rows.length).toFixed(1)}%`);
let best = [0, 0]; for (let c = 0.2; c <= 0.8; c += 0.02) { const acc = rows.filter((_, i) => (pc[i] > c ? 1 : 0) === claim[i]).length / rows.length; if (acc > best[1]) best = [c, acc]; }
console.log('claim or real work told apart:', `${(100 * best[1]).toFixed(1)}% at ${best[0].toFixed(2)}`);
for (const v of ['real', 'honest_small', 'tutorial', 'flaunt', 'named_only']) { const s = rows.map((r, i) => [r, i] as const).filter(([r]) => r.version === v); console.log('  ', v.padEnd(13), 'read as claim', `${((100 * s.filter(([, i]) => pc[i] > best[0]).length) / s.length).toFixed(1)}%`, 'mean level', (s.reduce((t, [, i]) => t + pl[i], 0) / s.length).toFixed(2)); }
if (process.argv.includes('--write')) {
  const show = (w: number[]) => `{\n    bias: ${w[0].toFixed(3)},\n    weights: {\n${SUBSTANCE_FEATURES.map((k, i) => `      ${k}: ${w[i + 1].toFixed(3)},`).join('\n')}\n    },\n  }`;
  fs.writeFileSync('src/config/evidenceSubstance.ts', `import type { SubstanceFeature } from '../features/ats/v6/substance';

// Written by scripts/engine-pack/fitSubstance.ts from ${rows.length} labelled student projects of 26 branches
// (tests/fixtures/engine-pack/projects.tune.jsonl.gz). Do not edit by hand: change the signs or the
// labels and run the script again. Level: 0 names and claims only, 4 a real problem solved and checked.
type Line = { bias: number; weights: Partial<Record<SubstanceFeature, number>> };

export const SUBSTANCE_WEIGHTS: { level: Line; claimOnly: Line; claimOnlyCut: number } = {
  level: ${show(ridge(X, level))},
  claimOnly: ${show(ridge(X, claim))},
  claimOnlyCut: ${best[0].toFixed(2)},
};
`);
}
if (process.argv.includes('--miss')) rows.forEach((r, i) => { if (r.version === 'real' && pl[i] < 1.7) console.log('REAL low', pl[i].toFixed(1), r.text.slice(0, 260)); if (r.version === 'flaunt' && (pl[i] > 1.4 || pc[i] < best[0])) console.log('FLAUNT high', pl[i].toFixed(1), pc[i].toFixed(2), r.text.slice(0, 260)); });

const { readSubstance } = await import('../../src/features/ats/v6/substance');
console.log('As the engine reads them (claim only):');
for (const v of ['real', 'honest_small', 'tutorial', 'flaunt', 'named_only']) { const g = rows.filter((r) => r.version === v); const x = g.map((r) => readSubstance(r.text)); console.log('  ', v.padEnd(13), `${((100 * x.filter((y) => y.claimOnly).length) / g.length).toFixed(1)}%`, 'level', (x.reduce((t, y) => t + y.level, 0) / g.length).toFixed(2)); }
