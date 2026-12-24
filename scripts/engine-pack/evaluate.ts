// Measures the engine on the engineering test pack.
// Run: npx tsx scripts/engine-pack/evaluate.ts <tune|final> [--show N] [--branch ME] [--out file] [--twins] [--rule]
// "final" cases are for the last check only: never tune on them.
import * as fs from 'node:fs';
import * as zlib from 'node:zlib';
import { runAtsEngine } from '../../src/features/ats/engine';
import { scanSkillMentions } from '../../src/features/ats/engine/jdSpecification';
import { WRITTEN_IN } from '../../src/config/impliedSkills';

export const loadPack = (name: string): any[] =>
  zlib.gunzipSync(fs.readFileSync(`tests/fixtures/engine-pack/${name}.jsonl.gz`)).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const split = args[0] ?? 'tune';
// Two ids for one need: the engine keeps one row for "Linux" and "Linux command line".
const TWINS = [['linux', 'linux_cli', 'linux_sysadmin'], ['monitoring_observability', 'infra_monitoring'], ['application_security', 'owasp_appsec'], ['android_development', 'android_sdk']];
const twinsOf = (id: string) => (args.includes('--twins') ? TWINS.find((t) => t.includes(id)) ?? [id] : [id]);
const rank: Record<string, number> = { work: 3, project: 2, listed: 1, missing: 0, contradicted: 0 };
const all = { n: 0, asked: 0, exact: 0, shownRight: 0, over: 0, under: 0 };
const branches = new Map<string, typeof all>();
const confusion = new Map<string, number>();
const notes: string[] = [];
const notAsked = new Map<string, number>();
const extra = new Map<string, number>();
let failed = 0;
for (const p of loadPack(`pairs.${split}`)) {
  if (opt('--branch') && p.branch !== opt('--branch')) continue;
  const o: any = runAtsEngine(p.resume, p.job);
  if (!o.success) { failed++; continue; }
  const rows = o.result.v6.requirements;
  const b = branches.get(p.branch) ?? { ...all, n: 0, asked: 0, exact: 0, shownRight: 0, over: 0, under: 0 };
  branches.set(p.branch, b);
  const ids = new Set(p.answers.map((a: any) => a.skill));
  for (const r of rows) if (!r.skillIds.some((i: string) => ids.has(i))) extra.set(r.skillIds[0], (extra.get(r.skillIds[0]) ?? 0) + 1);
  for (const a of p.answers) {
    for (const c of [all, b]) c.n++;
    const r = rows.find((x: any) => x.skillIds.includes(a.skill)) ?? rows.find((x: any) => x.skillIds.some((i: string) => twinsOf(a.skill).includes(i)));
    if (!r) { notAsked.set(a.skill, (notAsked.get(a.skill) ?? 0) + 1); continue; }
    const got = r.level === 'contradicted' ? 'missing' : r.level;
    // "Teamcenter or Windchill" is one row: any of them answers it, so the best of their answers is right.
    const right = r.skillIds.length > 1 ? p.answers.filter((x: any) => r.skillIds.includes(x.skill)).reduce((m: any, x: any) => (rank[x.level] > rank[m.level] ? x : m), a) : a;
    // "--rule": the labels call Python only listed beside "Trained in PyTorch"; the owner's rule calls it used.
    const byRule = args.includes('--rule') && rank[got] > rank[right.level] && r.resumeQuote &&
      scanSkillMentions(r.resumeQuote, undefined, { keepBrandTails: true }).some((m) => r.skillIds.some((i: string) => (WRITTEN_IN[i] ?? []).includes(m.skill.id)));
    if (byRule) right.level = got;
    for (const c of [all, b]) {
      c.asked++;
      if (got === right.level) c.exact++;
      if ((got === 'missing') === (right.level === 'missing')) c.shownRight++;
      if (rank[got] > rank[right.level]) c.over++;
      if (rank[got] < rank[right.level]) c.under++;
    }
    if (got !== right.level) {
      const k = `${right.level} -> ${got}`;
      confusion.set(k, (confusion.get(k) ?? 0) + 1);
      notes.push(`${p.id} ${a.skill} | right: ${right.level} (${(right.line ?? '').slice(0, 130)}) | engine: ${got} (${(r.resumeQuote ?? '').slice(0, 130)})`);
    }
  }
}
const pct = (x: number, n: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
const row = (name: string, c: typeof all) => `${name.padEnd(6)} answers ${String(c.n).padStart(5)} | read from the post ${pct(c.asked, c.n).padStart(6)} | shown or missing right ${pct(c.shownRight, c.asked).padStart(6)} | exact level ${pct(c.exact, c.asked).padStart(6)} | too high ${pct(c.over, c.asked).padStart(5)} | too low ${pct(c.under, c.asked).padStart(5)}`;
for (const [k, c] of [...branches].sort()) console.log(row(k, c));
console.log(row('ALL', all), failed ? `| ${failed} pairs not accepted` : '');
console.log([...confusion].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join(' | '));
const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => `${k} ${n}`).join(', ');
console.log('not read from the post:', top(notAsked));
console.log('asked by the engine only:', top(extra));
if (split === 'tune' && opt('--out')) fs.writeFileSync(opt('--out')!, notes.join('\n'));
