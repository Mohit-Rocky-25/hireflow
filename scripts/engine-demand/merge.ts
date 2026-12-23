// Joins the groups, removes repeats and writes the totals.
import * as fs from 'node:fs';
import * as path from 'node:path';
const [src, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const files = fs.readdirSync(src, { recursive: true }).map(String);
const rows: any[] = files.filter((f) => f.endsWith('.posts.jsonl')).flatMap((f) => fs.readFileSync(path.join(src, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const before = path.join(out, 'posts.jsonl');
if (fs.existsSync(before) && !process.env.FRESH) rows.push(...fs.readFileSync(before, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
// The employer's own list wins over an aggregator's copy of the same post.
rows.sort((a, b) => Number(a.source === 'themuse') - Number(b.source === 'themuse') || String(a.id).localeCompare(String(b.id)));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const seen = new Set<string>();
const posts = rows.filter((r) => {
  const all = [...r.terms.required, ...r.terms.preferred, ...r.terms.duty, ...r.terms.other].map(norm).sort().join('|');
  const keys = [`u:${r.url}`, `t:${norm(r.company)}|${all}`];
  if (keys.some((k) => seen.has(k))) return false;
  keys.forEach((k) => seen.add(k));
  return true;
});
fs.writeFileSync(path.join(out, 'posts.jsonl'), posts.map((r) => JSON.stringify(r)).join('\n') + '\n');
const count = new Map<string, { name: string; posts: number; required: number; companies: Set<string> }>();
for (const r of posts) {
  const mine = new Map<string, [string, boolean]>();
  for (const tag of ['required', 'preferred', 'duty', 'other']) for (const t of r.terms[tag]) if (!mine.has(t.toLowerCase())) mine.set(t.toLowerCase(), [t, tag === 'required']);
  for (const [k, [t, req]] of mine) {
    const c = count.get(k) ?? { name: t, posts: 0, required: 0, companies: new Set<string>() };
    c.posts++; if (req) c.required++; c.companies.add(r.company); count.set(k, c);
  }
}
const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
fs.writeFileSync(path.join(out, 'terms.csv'), 'term,posts,required_in,companies\n' + [...count.values()].filter((c) => c.companies.size >= 2).sort((a, b) => b.posts - a.posts).map((c) => [q(c.name), c.posts, c.required, c.companies.size].join(',')).join('\n') + '\n');
const report = files.filter((f) => f.endsWith('.report.json')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8')));
const by = (k: string) => Object.fromEntries(Object.entries(posts.reduce((a: any, r) => { a[r[k]] = (a[r[k]] ?? 0) + 1; return a; }, {})).sort((a: any, b: any) => b[1] - a[1]));
const oldBoards = !process.env.FRESH && fs.existsSync(path.join(out, 'summary.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'summary.json'), 'utf8')).boards : [];
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ made: new Date().toISOString(), posts: posts.length, repeats_removed: rows.length - posts.length, by_source: by('source'), by_level: by('level'), by_company: by('company'), boards: [...oldBoards, ...report] }, null, 1));
for (const f of files.filter((x) => /(^|\/)lists\//.test(x) && /\.(csv|jsonl)$/.test(x))) { fs.mkdirSync(path.join(out, 'lists'), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(out, 'lists', path.basename(f))); }
console.log(`${posts.length} posts, ${rows.length - posts.length} repeats removed`);
