// One-off migration: rewrite the stored live-company files to the copyright-safe shape.
// Reads facts from the text older syncs copied, writes HireFlow's own summary, then drops the copied text.
// Usage: npx tsx scripts/market/strip-posting-text.ts
import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractRoleFacts, writeSummary } from './roleFacts';
import { OUTPUT_DIR, REGISTRY_PATH, writeManifest, extractSeniorityLevel, type LiveCompanyData, type FlagshipRegistryEntry } from './sync-live-jobs';

const registry: FlagshipRegistryEntry[] = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
const ids: string[] = [];
let roles = 0;
for (const entry of registry) {
  const file = path.join(OUTPUT_DIR, `${entry.id}.json`);
  if (!fs.existsSync(file)) continue;
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as LiveCompanyData;
  data.roles = data.roles.map((r) => {
    if (!r.fullText && !r.responsibilities && r.facts) return r; // already migrated
    const text = [r.fullText, r.desc, ...(r.responsibilities || []), ...(r.requiredQualifications || [])].filter(Boolean).join('\n');
    const ex = extractRoleFacts(r.title, text);
    const level = extractSeniorityLevel(r.title);
    const required = ex.requiredSkills.length ? ex.requiredSkills : r.requiredSkills;
    const { fullText: _f, responsibilities: _r, requiredQualifications: _q, ...rest } = r;
    roles++;
    return {
      ...rest,
      level,
      desc: writeSummary({ companyName: data.companyName, title: r.title, level, location: r.location, workplaceType: r.workplaceType, team: r.team, department: r.department, requiredSkills: required, facts: ex.facts }),
      source: r.source.replace(/ ATS Feed$/, ' job board'),
      requiredSkills: required,
      preferredSkills: ex.preferredSkills,
      toolsAndTech: [...required, ...ex.preferredSkills].slice(0, 15),
      competencies: ex.competencies,
      facts: ex.facts,
      firstSeen: r.firstSeen || r.lastVerified,
    };
  });
  data.ats = entry.ats;
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  ids.push(entry.id);
}
writeManifest(ids);
console.log(`Rewrote ${roles} roles in ${ids.length} files; manifest written.`);
