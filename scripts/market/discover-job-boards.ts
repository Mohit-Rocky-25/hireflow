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
import { CANDIDATES } from './boardCandidates';
import { ENTERPRISE_ATS, readEnterpriseBoard, type EnterpriseAts } from './enterpriseBoards';
import { REGISTRY_PATH, boardCompanyName, fetchRawPostings, isIndiaLocation, isTechRole, type AtsKind, type FlagshipRegistryEntry } from './sync-live-jobs';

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

/** Does this board belong to the employer? Board name match where the provider gives one. */
async function ownsBoard(ats: AtsKind, slug: string, companyName: string): Promise<boolean | null> {
  const key = norm(companyName.replace(/\(.*?\)/g, '').replace(STOP, ' '));
  if (!key) return false;
  const n = await boardCompanyName(ats, slug);
  if (n === null) return null; // provider has no board name: decide from posting text
  const nn = norm(n.replace(STOP, ' '));
  return !!nn && (nn.includes(key) || key.includes(nn));
}

async function probe(entry: { id: string; name: string }): Promise<{ ats: AtsKind; slug: string; india: number } | null> {
  const atsOrder: AtsKind[] = ['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workable', 'recruitee'];
  for (const slug of candidateSlugs(entry.id, entry.name)) {
    for (const ats of atsOrder) {
      let posts;
      try {
        posts = await fetchRawPostings(ats, slug);
      } catch {
        continue;
      }
      if (!posts.length) continue;
      const owned = await ownsBoard(ats, slug, entry.name);
      if (owned === false) continue;
      if (owned === null) {
        // Need the full employer name (not just its first word) in most postings.
        const key = entry.name.replace(/\(.*?\)/g, '').replace(STOP, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
        const mentions = posts.filter((p) => p.plain.toLowerCase().includes(key)).length;
        if (key.length < 4 || mentions < Math.max(1, posts.length * 0.5)) continue;
      }
      const india = posts.filter((p) => isIndiaLocation(p.location) && isTechRole(p.title, `${p.team || ''} ${p.department || ''}`)).length;
      if (india > 0) return { ats, slug, india };
      return null; // the employer's board exists but has no India tech roles right now
    }
  }
  return null;
}

/** Tests a few waiting candidates per run; a confirmed board joins the registry. */
async function testCandidates(known: Set<string>, max = 14): Promise<FlagshipRegistryEntry[]> {
  const found: FlagshipRegistryEntry[] = [];
  // A different part of the list each week, so slow days do not block the same employers forever.
  const week = Math.floor(Date.now() / (7 * 86_400_000));
  const waiting = CANDIDATES.filter((c) => !known.has(c.id));
  const start = waiting.length ? (week * max) % waiting.length : 0;
  for (const c of [...waiting.slice(start), ...waiting.slice(0, start)].slice(0, max)) {
    if (found.some((f) => f.id === c.id)) continue;
    try {
      const wanted = (t: string, l: string, d?: string) => isIndiaLocation(l) && isTechRole(t, d);
      const got = (ENTERPRISE_ATS as readonly string[]).includes(c.ats)
        ? await readEnterpriseBoard(c.ats as EnterpriseAts, c.slug, { wanted, maxDetails: 2, maxListed: 40 })
        : (await fetchRawPostings(c.ats, c.slug)).filter((p) => wanted(p.title, p.location));
      if (!got.length) { console.log(`  [none] ${c.name}: no India tech roles right now`); continue; }
      const own = (COMPANIES as any[]).find((x) => x.id === c.id);
      found.push({
        id: c.id, name: c.name, ats: c.ats, slug: c.slug, tier: own?.tier || 'MNC', sector: c.sector || own?.industry || 'Technology',
        headquarters: c.headquarters || own?.hq || 'India', website: c.website || own?.sourceUrl || '', ...(c.standalone ? { standalone: true } : {}),
      });
      console.log(`  [FOUND] ${c.name}: ${c.ats}/${c.slug}`);
    } catch (e) {
      console.log(`  [wait] ${c.name}: ${(e as Error).message}`);
    }
  }
  return found;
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
  found.push(...(await testCandidates(new Set([...known, ...found.map((f) => f.id)]))));
  const next = [...registry, ...found];
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(path.dirname(REGISTRY_PATH), 'discovery-report.json'), JSON.stringify({ checkedAt: new Date().toISOString(), added: found.length, results: report }, null, 2) + '\n', 'utf8');
  console.log(`[discover] added ${found.length} job boards; registry now ${next.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
