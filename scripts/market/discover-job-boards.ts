// ============================================================
// Find public job boards for TalentLens employers that aren't synced yet.
// For each employer it tries likely board names on Greenhouse, Lever, Ashby and SmartRecruiters,
// keeps a board only when it clearly belongs to that employer and has at least one open India tech
// role, and adds it to the sync registry. Runs in GitHub Actions (network access), never in the app.
// Usage: npx tsx scripts/market/discover-job-boards.ts
// ============================================================
import * as fs from 'node:fs';
import * as path from 'node:path';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { REGISTRY_PATH, fetchRawPostings, isIndiaLocation, isTechRole, type AtsKind, type FlagshipRegistryEntry } from './sync-live-jobs';

const norm = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const STOP = /\b(india|technologies|technology|tech|labs|limited|ltd|private|pvt|inc|global|software|services|solutions|group|corporation|corp|co)\b/gi;

function candidateSlugs(id: string, name: string): string[] {
  const core = name.replace(/\(.*?\)/g, '').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
  const words = core.split(' ').filter(Boolean);
  const set = new Set<string>([
    norm(id),
    id.toLowerCase(),
    norm(core),
    words.map((w) => w.toLowerCase()).join('-'),
    norm(words[0] || ''),
    norm(name),
  ]);
  return [...set].filter((s) => s.length >= 3);
}

async function json(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'HireFlow job-board discovery' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Does this board belong to the employer? Board name match, or the employer named in most postings. */
async function ownsBoard(ats: AtsKind, slug: string, companyName: string): Promise<boolean> {
  const key = norm(companyName.replace(/\(.*?\)/g, '').replace(STOP, ' '));
  if (!key) return false;
  if (ats === 'greenhouse') {
    const b = await json(`https://boards-api.greenhouse.io/v1/boards/${slug}`);
    return !!b?.name && (norm(b.name).includes(key) || key.includes(norm(b.name)));
  }
  if (ats === 'smartrecruiters') {
    const b = await json(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=5`);
    const n = b?.content?.[0]?.company?.name;
    return !!n && (norm(n).includes(key) || key.includes(norm(n)));
  }
  return true; // Lever and Ashby: checked against posting text below
}

async function probe(entry: { id: string; name: string }): Promise<{ ats: AtsKind; slug: string; india: number } | null> {
  const atsOrder: AtsKind[] = ['greenhouse', 'lever', 'ashby', 'smartrecruiters'];
  for (const slug of candidateSlugs(entry.id, entry.name)) {
    for (const ats of atsOrder) {
      let posts;
      try {
        posts = await fetchRawPostings(ats, slug);
      } catch {
        continue;
      }
      if (!posts.length) continue;
      if (!(await ownsBoard(ats, slug, entry.name))) continue;
      if (ats === 'lever' || ats === 'ashby') {
        const key = entry.name.replace(/\(.*?\)/g, '').replace(STOP, ' ').trim().split(' ')[0].toLowerCase();
        const mentions = posts.filter((p) => p.plain.toLowerCase().includes(key)).length;
        if (key.length < 3 || mentions < Math.max(1, posts.length * 0.4)) continue;
      }
      const india = posts.filter((p) => isIndiaLocation(p.location) && isTechRole(p.title, `${p.team || ''} ${p.department || ''}`)).length;
      if (india > 0) return { ats, slug, india };
      return null; // the employer's board exists but has no India tech roles right now
    }
  }
  return null;
}

async function main() {
  const registry: FlagshipRegistryEntry[] = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  const known = new Set(registry.map((r) => r.id));
  const todo = (COMPANIES as any[]).filter((c) => !known.has(c.id));
  console.log(`[discover] ${todo.length} employers without a synced job board`);
  const found: FlagshipRegistryEntry[] = [];
  const report: Record<string, string> = {};
  for (let i = 0; i < todo.length; i += 4) {
    const batch = todo.slice(i, i + 4);
    const res = await Promise.all(batch.map((c) => probe({ id: c.id, name: c.name })));
    batch.forEach((c, k) => {
      const r = res[k];
      if (r) {
        report[c.id] = `${r.ats}/${r.slug} (${r.india} India tech roles)`;
        found.push({
          id: c.id,
          name: c.name,
          ats: r.ats,
          slug: r.slug,
          tier: c.tier || 'MNC',
          sector: c.industry || 'Technology',
          headquarters: c.hq || 'India',
          website: c.sourceUrl || '',
        });
        console.log(`  [FOUND] ${c.name}: ${report[c.id]}`);
      } else report[c.id] = 'no public board with India tech roles';
    });
  }
  const next = [...registry, ...found];
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(path.dirname(REGISTRY_PATH), 'discovery-report.json'), JSON.stringify({ checkedAt: new Date().toISOString(), added: found.length, results: report }, null, 2) + '\n', 'utf8');
  console.log(`[discover] added ${found.length} job boards; registry now ${next.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
