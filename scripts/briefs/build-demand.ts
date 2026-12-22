/**
 * Computes live-role job demand for every Build Brief from HireFlow's synced
 * live-verified ATS job postings (src/data/market/live-companies/*.json).
 *
 *   npm run briefs:demand            regenerate src/data/suite/brief-demand.generated.json
 *   npm run briefs:demand:check      exit 1 if the generated file is out of date
 *
 * Never edit the output JSON by hand. Demand counts come strictly from
 * isLiveVerified roles synced into src/data/market/live-companies/.
 */
import fs from 'node:fs';
import path from 'node:path';

interface TaxEntry {
  canonical: string;
  aliases?: string[];
}

interface LiveRoleRaw {
  requiredSkills?: string[];
  preferredSkills?: string[];
  toolsAndTech?: string[];
}

interface LiveCompanyRaw {
  companyId?: string;
  companyName?: string;
  roles?: LiveRoleRaw[];
}

export interface BriefDemandEntry {
  /** Live-verified roles that ask for at least one of the brief's specific skills. */
  liveRoleCount: number;
  employerCount: number;
  /** Specific skills with live demand, most-requested first. */
  topMatchedSkills: string[];
  /** Live-verified roles per specific skill. */
  skillRoleCounts: Record<string, number>;
  /** General skills the brief also uses; listed for context, never counted in liveRoleCount. */
  generalSkills: string[];
  computedAt: string;
}

/**
 * Skills too general to say anything about one project's demand: programming languages, cloud
 * providers and broad areas. Python alone appears in about half of all live roles, so counting it
 * would make every brief look in demand. These are shown but never counted.
 */
export const GENERAL_SKILLS = new Set([
  'Python', 'Java', 'Go', 'JavaScript', 'TypeScript', 'C', 'C++', 'C#', 'Rust', 'Kotlin', 'Ruby', 'Scala', 'Swift', 'Dart', 'PHP',
  'AWS', 'Azure', 'GCP',
  'Machine Learning', 'Generative AI', 'System Design', 'Distributed Systems', 'Computer Science Fundamentals',
  'Algorithms', 'Data Structures', 'Object-Oriented Design', 'Object-Oriented Programming', 'Data Modeling', 'SQL',
  'Git', 'Linux', 'Docker', 'REST APIs', 'Unit Testing', 'Microservices', 'Root Cause Analysis & Debugging',
  'High Availability & Fault Tolerance', 'Concurrency & Multithreading', 'Cybersecurity', 'Operating Systems',
  'Shell Scripting', 'Technical Leadership & Mentorship', 'Cross-Functional Collaboration', 'Jira & Agile',
]);

const ROOT = process.cwd();
const BRIEFS_PATH = path.join(ROOT, 'src/data/suite/project-briefs.json');
const TAX_PATH = path.join(ROOT, 'src/data/ats/skills-taxonomy.json');
const LIVE_DIR = path.join(ROOT, 'src/data/market/live-companies');
const LIVE_INDEX_PATH = path.join(LIVE_DIR, 'index.json');
const OUT_PATH = path.join(ROOT, 'src/data/suite/brief-demand.generated.json');

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/[-_.\s]/g, '');
}

export function buildBriefDemand(): Record<string, BriefDemandEntry> {
  const briefs = JSON.parse(fs.readFileSync(BRIEFS_PATH, 'utf8')) as Array<{
    id: string;
    canonicalSkills?: string[];
    coveredSkills?: string[];
  }>;
  const taxonomy = JSON.parse(fs.readFileSync(TAX_PATH, 'utf8')) as TaxEntry[];
  const liveIndex = JSON.parse(fs.readFileSync(LIVE_INDEX_PATH, 'utf8')) as {
    lastSyncTimestamp?: string;
  };
  const computedAt = (liveIndex.lastSyncTimestamp || new Date().toISOString()).slice(0, 10);

  const aliasToCanon = new Map<string, string>();
  for (const entry of taxonomy) {
    for (const raw of [entry.canonical, ...(entry.aliases || [])]) {
      aliasToCanon.set(raw.trim().toLowerCase(), entry.canonical);
      aliasToCanon.set(norm(raw), entry.canonical);
    }
  }

  // Load every live-verified role once with its canonical skill set and companyId.
  const files = fs
    .readdirSync(LIVE_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();

  const roles: Array<{ companyId: string; skills: Set<string> }> = [];
  for (const file of files) {
    const company = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, file), 'utf8')) as LiveCompanyRaw;
    const companyId = company.companyId || file.replace(/\.json$/, '');
    for (const r of company.roles || []) {
      const skills = new Set<string>();
      for (const raw of [...(r.requiredSkills || []), ...(r.preferredSkills || []), ...(r.toolsAndTech || [])]) {
        const key = String(raw).trim().toLowerCase();
        const canon = aliasToCanon.get(key) || aliasToCanon.get(norm(raw));
        if (canon) skills.add(canon);
      }
      roles.push({ companyId, skills });
    }
  }

  // Precompute per-skill role counts for topMatchedSkills ordering.
  const skillRoleCounts = new Map<string, number>();
  for (const r of roles) {
    for (const s of r.skills) {
      skillRoleCounts.set(s, (skillRoleCounts.get(s) || 0) + 1);
    }
  }

  const out: Record<string, BriefDemandEntry> = {};
  for (const brief of briefs) {
    const briefSkills = new Set<string>();
    const sourceList =
      brief.canonicalSkills && brief.canonicalSkills.length > 0
        ? brief.canonicalSkills
        : brief.coveredSkills || [];
    for (const s of sourceList) {
      const key = String(s).trim().toLowerCase();
      const canon = aliasToCanon.get(key) || aliasToCanon.get(norm(s));
      if (canon) briefSkills.add(canon);
    }

    const specific = [...briefSkills].filter((s) => !GENERAL_SKILLS.has(s));
    const generalSkills = [...briefSkills].filter((s) => GENERAL_SKILLS.has(s));
    let liveRoleCount = 0;
    const employers = new Set<string>();
    for (const r of roles) {
      let matched = false;
      for (const bs of specific) {
        if (r.skills.has(bs)) {
          matched = true;
          break;
        }
      }
      if (matched) {
        liveRoleCount++;
        employers.add(r.companyId);
      }
    }

    const ranked = specific
      .map((s) => ({ s, n: skillRoleCounts.get(s) || 0 }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || a.s.localeCompare(b.s));
    const skillRoleCountsOut: Record<string, number> = {};
    for (const x of ranked) skillRoleCountsOut[x.s] = x.n;

    out[brief.id] = {
      liveRoleCount,
      employerCount: employers.size,
      topMatchedSkills: ranked.slice(0, 4).map((x) => x.s),
      skillRoleCounts: skillRoleCountsOut,
      generalSkills: generalSkills.sort(),
      computedAt,
    };
  }

  return out;
}

if (process.argv[1] && process.argv[1].endsWith('build-demand.ts')) {
  const result = buildBriefDemand();
  const payload = `${JSON.stringify(result, null, 2)}\n`;
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : '';
    if (current !== payload) {
      console.error('src/data/suite/brief-demand.generated.json is out of date. Run: npm run briefs:demand');
      process.exit(1);
    }
    console.log(`src/data/suite/brief-demand.generated.json is up to date (${Object.keys(result).length} briefs).`);
  } else {
    fs.writeFileSync(OUT_PATH, payload, 'utf8');
    console.log(`Wrote src/data/suite/brief-demand.generated.json (${Object.keys(result).length} briefs).`);
  }
}
