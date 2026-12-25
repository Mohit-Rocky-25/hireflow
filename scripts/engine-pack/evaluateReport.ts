// Measures the report itself on the engineering test pack (owner request, 24 Dec 2026): rewrites, repeats, first look.
// Run: npx tsx scripts/engine-pack/evaluateReport.ts <tune|final> [--scores file.json]
// "final" cases are for the last check only: never tune on them.
// --scores writes the Fit and Resume quality scores per pair, so two branches can be compared.
import * as fs from 'node:fs';
import { runAtsEngine } from '../../src/features/ats/engine';
import { FIELD_PROOF, ANY_FIELD } from '../../src/config/fieldProof';
import { fillDraft } from '../../src/features/ats/v6/joinAnswer';
import { firstLookFixes } from '../../src/features/ats/v6/firstLook';
import { buildRoasterDocument } from '../../src/features/dossier/roasterDoc/build';
import { roasterMarkdown } from '../../src/features/dossier/roasterDoc/text';
import { DEFAULT_FACTORS } from '../../src/components/common/realityFactors';
import * as zlib from 'node:zlib';

// evaluate.ts runs when imported, so the loader is repeated here.
const loadPack = (name: string): any[] =>
  zlib.gunzipSync(fs.readFileSync(`tests/fixtures/engine-pack/${name}.jsonl.gz`)).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));

const args = process.argv.slice(2);
const split = args[0] ?? 'tune';
const scoresOut = args.includes('--scores') ? args[args.indexOf('--scores') + 1] : undefined;
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const words = (t: string) => new Set(t.toLowerCase().match(/[a-z0-9]+(?:\.\d+)?%?/g) ?? []);
const JOINING = new Set(['with', 'and', 'the']);
const byId = new Map([...FIELD_PROOF, ANY_FIELD].map((f) => [f.id, f] as const));
/** Examples a blank may show: the line's own field, or the X-Y-Z examples that are not tied to one field. */
const fieldHints = (id: string) => {
  const f = byId.get(id);
  return f ? new Set([f.did, ...Object.values(f.parts).map((p) => p.hint)]) : new Set<string>();
};

const t = { pairs: 0, rewrites: 0, unchanged: 0, invented: 0, slots: 0, otherFieldHints: 0, sentences: 0, repeated: 0, mdLines: 0, firstLookFixes: 0, postTerms: 0 };
const asks = new Map<string, number>();
const scores: Record<string, { fit: number; quality: number }> = {};
const examples: string[] = [];
for (const p of loadPack(`pairs.${split}`)) {
  const o: any = runAtsEngine(p.resume, p.job, { today: new Date('2026-12-24T00:00:00Z') });
  if (!o.success || !o.result.v6) continue;
  const v6 = o.result.v6;
  t.pairs++;
  scores[p.id] = { fit: v6.fit.value, quality: v6.quality.value };
  for (const rw of v6.learning.rewrites ?? []) {
    t.rewrites++;
    if (!rw.draft?.slots.length && norm(rw.structuredRewrite ?? '') === norm(rw.originalBullet)) t.unchanged++;
    const own = words(rw.originalBullet);
    const stem = (w: string) => w.slice(0, Math.min(3, w.length));
    if ([...words(fillDraft(rw.draft ?? { parts: [rw.originalBullet], slots: [] }))].some((w) => !JOINING.has(w) && !own.has(w) && ![...own].some((o) => o.startsWith(stem(w))))) t.invented++;
    const hints = fieldHints(rw.field ?? 'any');
    for (const s of rw.draft?.slots ?? []) {
      t.slots++;
      asks.set(s.ask, (asks.get(s.ask) ?? 0) + 1);
      // A blank that asks about a measure or a change uses the X-Y-Z examples, which are not tied to one field.
      if (s.part === 'did' || s.part === 'how' || s.part === 'scope' ? false : !hints.has(s.hint) && !/measured|before and after|held-back|days taken/.test(s.hint)) t.otherFieldHints++;
    }
    if (examples.length < 12 && rw.draft?.slots.length) examples.push(`${rw.originalBullet}\n    -> ${fillDraft(rw.draft, [], 'show')}`);
  }
  t.firstLookFixes += firstLookFixes(v6.firstLook ?? []).length;
  t.postTerms += (v6.postTerms ?? []).length;
  const doc = buildRoasterDocument({ result: o.result, resumeText: p.resume, jobText: p.job, candidate: 'X', roleTitle: 'Role', generatedAt: '2026-12-24T00:00:00Z', suggestions: null, factors: DEFAULT_FACTORS, site: 'https://hireflowco.vercel.app' });
  const md = roasterMarkdown(doc);
  t.mdLines += md.split('\n').length;
  const text = md.split('\n').filter((l) => !l.startsWith('|') && !/^\*\*[^*]+\*\*$/.test(l.trim())).join('\n');
  const seen = new Map<string, number>();
  for (const s of text.split(/(?<=[.!?])\s+|\n+/)) {
    const k = norm(s.replace(/[#>*|`_-]/g, ''));
    if (k.split(' ').length < 6) continue;
    t.sentences++;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  for (const n of seen.values()) if (n > 1) t.repeated += n - 1;
}
const pct = (a: number, b: number) => `${b ? ((100 * a) / b).toFixed(1) : '0.0'}%`;
const top = Math.max(0, ...asks.values());
console.log(`pairs ${t.pairs} | lines to improve ${t.rewrites} | unchanged ${t.unchanged} | invented words ${t.invented} | blanks ${t.slots}`);
console.log(`questions: ${asks.size} different, most common asked ${pct(top, t.slots)} of the time | examples from another field ${t.otherFieldHints}`);
console.log(`download: repeated sentences ${pct(t.repeated, t.sentences)} | average ${Math.round(t.mdLines / Math.max(1, t.pairs))} Markdown lines`);
console.log(`first-look fixes ${t.firstLookFixes} | post terms ${t.postTerms}`);
console.log('\nSample drafts:\n' + examples.join('\n'));
if (scoresOut) fs.writeFileSync(scoresOut, JSON.stringify(scores));
