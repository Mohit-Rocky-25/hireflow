// Re-level the stored live roles offline with the current extractSeniorityLevel (D12) and rewrite
// each role's summary so it names the new level. No network: reads and writes the stored JSON only.
// Usage: npx tsx scripts/market/relevel-live.ts
import * as fs from 'node:fs';
import * as path from 'node:path';
import { writeSummary } from './roleFacts';
import { OUTPUT_DIR, extractSeniorityLevel, type LiveCompanyData } from './sync-live-jobs';

const before: Record<string, number> = {};
const after: Record<string, number> = {};
let changed = 0;
for (const f of fs.readdirSync(OUTPUT_DIR).filter((n) => n.endsWith('.json'))) {
  const file = path.join(OUTPUT_DIR, f);
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as LiveCompanyData;
  let touched = false;
  if (!Array.isArray(data.roles)) continue;
  data.roles = data.roles.map((r) => {
    before[r.level] = (before[r.level] || 0) + 1;
    const level = extractSeniorityLevel(r.title, r.facts?.yearsMin);
    after[level] = (after[level] || 0) + 1;
    if (level === r.level) return r;
    touched = true;
    changed++;
    const desc = r.facts
      ? writeSummary({ companyName: data.companyName, title: r.title, level, location: r.location, workplaceType: r.workplaceType, team: r.team, department: r.department, requiredSkills: r.requiredSkills, facts: r.facts })
      : r.desc;
    return { ...r, level, desc };
  });
  if (touched) fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
console.log(JSON.stringify({ changed, before, after }, null, 2));
