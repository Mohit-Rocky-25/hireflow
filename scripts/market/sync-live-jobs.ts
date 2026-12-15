// ============================================================
// HireFlow — live job sync (runs in GitHub Actions every 3 days)
// Reads public job boards (Greenhouse, Lever, Ashby, SmartRecruiters) for India tech roles.
// Copyright: only facts are kept (title, level, place, team, skills, years, degree) plus a link
// to the original posting; HireFlow writes its own summary. No posting text is stored.
// Closed postings drop out on the next successful sync; if a board can't be reached, the last
// good copy is kept and marked with its own sync date.
// ============================================================

import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractRoleFacts, htmlToText, writeSummary, type RoleFacts } from './roleFacts';

export type AtsKind = 'lever' | 'greenhouse' | 'ashby' | 'smartrecruiters' | 'workable' | 'recruitee';

export interface FlagshipRegistryEntry {
  id: string;
  name: string;
  ats: AtsKind;
  slug: string;
  tier: string;
  sector: string;
  headquarters: string;
  website: string;
}

export interface LiveVerifiedRole {
  id: string;
  title: string;
  level: string;
  /** HireFlow's own summary written from the facts below (not the employer's text). */
  desc: string;
  location: string;
  workplaceType: 'remote' | 'hybrid' | 'on-site' | 'unspecified';
  team?: string;
  department?: string;
  source: string;
  /** Link to the original posting on the employer's job board. */
  sourceUrl: string;
  /** Last sync that saw this posting open. */
  lastVerified: string;
  /** First sync that saw it. */
  firstSeen?: string;
  confidence: 'high';
  status: 'verified';
  /** Hash of the posting at last read, to spot edits without storing the text. */
  contentHash: string;
  competencies: string[];
  requiredSkills: string[];
  preferredSkills?: string[];
  toolsAndTech: string[];
  facts?: RoleFacts;
  /** Older syncs stored copied text here; no longer written. Kept optional for type compatibility. */
  responsibilities?: string[];
  requiredQualifications?: string[];
  fullText?: string;
}

export interface LiveCompanyData {
  companyId: string;
  companyName: string;
  ats: AtsKind;
  slug: string;
  tier: string;
  sector: string;
  headquarters: string;
  website: string;
  lastSyncedAt: string;
  liveRoleCount: number;
  status: 'verified';
  confidence: 'high';
  roles: LiveVerifiedRole[];
}

export interface LiveMarketIndex {
  lastSyncTimestamp: string;
  totalLiveRoles: number;
  companyCount: number;
  cadence: '3-days';
  companies: Array<{
    companyId: string;
    companyName: string;
    ats: AtsKind;
    liveRoleCount: number;
    lastSyncedAt: string;
    topSkills: string[];
  }>;
}

// ── Filters ──

const INDIA_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|gurgaon|gurugram|noida|mumbai|navi mumbai|delhi|new delhi|chennai|kolkata|ahmedabad|kochi|coimbatore|jaipur|chandigarh|karnataka|telangana|maharashtra|haryana|tamil nadu|kerala)\b/i;

export function isIndiaLocation(loc: string | null | undefined): boolean {
  if (!loc) return false;
  return INDIA_RE.test(loc) || /\bremote\s*[-–,(]\s*(?:india|apac|global|worldwide|anywhere)\b/i.test(loc);
}

export function isTechRole(title: string, department?: string): boolean {
  const ti = title.toLowerCase();
  if (/\b(sales|account executive|recruit|talent acquisition|marketing|legal|counsel|finance|accountant|accounting|tax|audit|payroll|customer success|business development|loss prevention|slp|facilit|procurement|human resources|\bhr\b|office|admin|receptionist|warehouse|store|field executive|delivery executive)\b/.test(ti)) return false;
  // Titles alone decide most roles; the department only helps when the title is generic ("Lead", "Associate").
  if (/\b(software|engineer|engineering|developer|programmer|architect|backend|back-end|frontend|front-end|full[- ]?stack|platform|infrastructure|cloud|devops|sre|site reliability|machine learning|\bml\b|\bai\b|deep learning|data scien|data engineer|data analyst|analytics engineer|bi developer|appsec|cyber|security engineer|security analyst|security researcher|\bqa\b|quality engineer|sdet|test automation|automation tester|mobile|\bios\b|android|firmware|embedded|distributed systems|tech lead|technical lead|sde\b|sde[- ]?\d|sde i)/.test(ti)) return true;
  const t = `${ti} ${(department || '').toLowerCase()}`;
  return /\b(data scientist|analytics)\b/.test(ti) || (/\b(lead|associate|specialist|consultant)\b/.test(ti) && /\b(engineering|technology|data science|r&d|product development)\b/.test(t));
}

/**
 * Seniority for a live posting (D12): an explicit title word wins; otherwise the minimum years the
 * post asks for (Entry if 1 or less, Mid if 4 or less, else Senior); otherwise Unspecified.
 */
export function extractSeniorityLevel(title: string, yearsMin?: number): string {
  const t = title.toLowerCase();
  if (/\b(intern|internship|trainee|apprentice)\b/.test(t)) return 'Intern';
  if (/\b(principal|distinguished|fellow)\b/.test(t)) return 'Principal';
  if (/\b(director|vp|vice president|head of)\b/.test(t)) return 'Director / Leadership';
  if (/\b(engineering manager|manager)\b/.test(t)) return 'Engineering Manager';
  if (/\b(staff|architect)\b/.test(t)) return 'Staff';
  if (/\b(lead|tech lead|team lead)\b/.test(t)) return 'Lead';
  if (/\b(senior|sr\.?|iii)\b/.test(t)) return 'Senior';
  if (/\b(ii|mid)\b|\bsde[- ]?2\b|\b(engineer|developer)\s*2\b/.test(t)) return 'Mid-Level';
  if (
    /\b(junior|jr\.?|associate|entry|fresher|graduate|new grad|campus|university|batch)\b/.test(t) ||
    /\bsde[- ]?(1|i)\b/.test(t) ||
    /\b(engineer|developer)\s*(1|i)\b/.test(t)
  ) {
    return 'Entry / Fresher';
  }
  if (typeof yearsMin === 'number') {
    if (yearsMin <= 1) return 'Entry / Fresher';
    if (yearsMin <= 4) return 'Mid-Level';
    return 'Senior';
  }
  return 'Unspecified';
}

function workplaceOf(...hints: (string | undefined | null)[]): LiveVerifiedRole['workplaceType'] {
  const h = hints.filter(Boolean).join(' ').toLowerCase();
  if (/remote/.test(h)) return 'remote';
  if (/hybrid/.test(h)) return 'hybrid';
  if (/on-?site|in[- ]office|office/.test(h)) return 'on-site';
  return 'unspecified';
}

// ── Fetching ──

async function getJson(url: string, timeoutMs = 20000, tries = 3): Promise<any | null> {
  let last: unknown = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'HireFlow job sync (public job boards)' } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 2 ** (i + 1) * 500));
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

interface RawPosting {
  id: string;
  title: string;
  location: string;
  team?: string;
  department?: string;
  url: string;
  plain: string;
  workplaceHint?: string;
  employment?: string;
}

async function rawGreenhouse(slug: string): Promise<RawPosting[]> {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`, 30000);
  if (!data) throw new Error('board not found');
  return (data.jobs || []).map((j: any) => ({
    id: `gh-${j.id}`,
    title: j.title || '',
    location: j.location?.name || '',
    department: (j.departments || []).map((d: any) => d.name).join(', ') || undefined,
    url: j.absolute_url,
    plain: htmlToText(j.content || ''),
    workplaceHint: j.location?.name,
  }));
}

async function rawLever(slug: string): Promise<RawPosting[]> {
  const data = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`, 30000);
  if (!data) throw new Error('board not found');
  return (data as any[]).map((p) => {
    const lists = (p.lists || []).map((l: any) => `${l.text || ''}\n${htmlToText(l.content || '')}`).join('\n');
    return {
      id: `lever-${p.id}`,
      title: p.text || '',
      location: p.categories?.location || (p.categories?.allLocations || []).join(', ') || '',
      team: p.categories?.team || undefined,
      department: p.categories?.department || undefined,
      url: p.hostedUrl || p.applyUrl,
      plain: [p.descriptionPlain || '', lists, p.additionalPlain || ''].join('\n'),
      workplaceHint: `${p.workplaceType || ''} ${p.categories?.commitment || ''}`,
      employment: p.categories?.commitment || undefined,
    };
  });
}

async function rawAshby(slug: string): Promise<RawPosting[]> {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=false`, 30000);
  if (!data) throw new Error('board not found');
  return (data.jobs || []).map((j: any) => {
    const places = [j.location, ...(j.secondaryLocations || []).map((s: any) => s.location)].filter(Boolean);
    const india = places.find((p: string) => INDIA_RE.test(p)) || (j.address?.postalAddress?.addressCountry === 'India' ? j.location || 'India' : null);
    return {
      id: `ashby-${j.id}`,
      title: j.title || '',
      location: india || places.join(', '),
      team: j.team || undefined,
      department: j.department || undefined,
      url: j.jobUrl || j.applyUrl,
      plain: j.descriptionPlain || htmlToText(j.descriptionHtml || ''),
      workplaceHint: `${j.workplaceType || ''} ${j.isRemote ? 'remote' : ''}`,
      employment: j.employmentType || undefined,
    };
  });
}

async function rawSmartRecruiters(slug: string): Promise<RawPosting[]> {
  const list = await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?country=in&limit=100`, 30000);
  if (!list) throw new Error('board not found');
  const out: RawPosting[] = [];
  const items: any[] = list.content || [];
  for (let i = 0; i < items.length; i += 5) {
    const chunk = await Promise.all(
      items.slice(i, i + 5).map(async (p) => {
        const d = await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings/${p.id}`, 20000).catch(() => null);
        const sec = d?.jobAd?.sections || {};
        const plain = [sec.jobDescription?.text, sec.qualifications?.text, sec.additionalInformation?.text].filter(Boolean).map(htmlToText).join('\n');
        const loc = [p.location?.city, p.location?.region, p.location?.country === 'in' ? 'India' : p.location?.country].filter(Boolean).join(', ');
        return {
          id: `sr-${p.id}`,
          title: p.name || '',
          location: loc,
          department: p.department?.label || undefined,
          url: `https://jobs.smartrecruiters.com/${slug}/${p.id}`,
          plain,
          workplaceHint: p.location?.remote ? 'remote' : p.location?.hybrid ? 'hybrid' : '',
          employment: p.typeOfEmployment?.label || undefined,
        } as RawPosting;
      }),
    );
    out.push(...chunk);
  }
  return out;
}

async function rawWorkable(slug: string): Promise<RawPosting[]> {
  const data = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${slug}?details=true`, 30000);
  if (!data) throw new Error('board not found');
  return (data.jobs || []).map((j: any) => {
    const places = (j.locations || []).map((l: any) => [l.city, l.region, l.country].filter(Boolean).join(', '));
    const loc = places.find((p: string) => INDIA_RE.test(p)) || [j.city, j.state, j.country].filter(Boolean).join(', ');
    return {
      id: `wk-${j.shortcode}`,
      title: j.title || '',
      location: loc,
      department: j.department || undefined,
      url: j.url || j.shortlink,
      plain: htmlToText(j.description || ''),
      workplaceHint: j.telecommuting ? 'remote' : '',
      employment: j.employment_type || undefined,
    };
  });
}

async function rawRecruitee(slug: string): Promise<RawPosting[]> {
  const data = await getJson(`https://${slug}.recruitee.com/api/offers/`, 30000);
  if (!data) throw new Error('board not found');
  return (data.offers || []).map((o: any) => ({
    id: `rc-${o.id}`,
    title: o.title || '',
    location: [o.city, o.country].filter(Boolean).join(', ') || o.location || '',
    department: o.department || undefined,
    url: o.careers_url,
    plain: htmlToText(`${o.description || ''}\n${o.requirements || ''}`),
    workplaceHint: o.remote ? 'remote' : o.hybrid ? 'hybrid' : '',
    employment: o.employment_type_code || undefined,
  }));
}

/** Board-level company name where the provider exposes one (used to confirm a discovered board). */
export async function boardCompanyName(ats: AtsKind, slug: string): Promise<string | null> {
  try {
    if (ats === 'greenhouse') return (await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}`, 12000, 1))?.name ?? null;
    if (ats === 'smartrecruiters') return (await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=5`, 12000, 1))?.content?.[0]?.company?.name ?? null;
    if (ats === 'workable') return (await getJson(`https://apply.workable.com/api/v1/widget/accounts/${slug}`, 12000, 1))?.name ?? null;
    if (ats === 'recruitee') return (await getJson(`https://${slug}.recruitee.com/api/offers/`, 12000, 1))?.offers?.[0]?.company_name ?? null;
  } catch {
    return null;
  }
  return null;
}

export async function fetchRawPostings(ats: AtsKind, slug: string): Promise<RawPosting[]> {
  if (ats === 'greenhouse') return rawGreenhouse(slug);
  if (ats === 'lever') return rawLever(slug);
  if (ats === 'ashby') return rawAshby(slug);
  if (ats === 'workable') return rawWorkable(slug);
  if (ats === 'recruitee') return rawRecruitee(slug);
  return rawSmartRecruiters(slug);
}

const ATS_LABEL: Record<AtsKind, string> = { greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby', smartrecruiters: 'SmartRecruiters', workable: 'Workable', recruitee: 'Recruitee' };

/** India tech postings from one board, as copyright-safe role facts. */
export async function fetchCompanyRoles(company: FlagshipRegistryEntry, nowIso: string): Promise<LiveVerifiedRole[]> {
  const raw = await fetchRawPostings(company.ats, company.slug);
  const roles: LiveVerifiedRole[] = [];
  for (const p of raw) {
    if (!p.title || !p.url) continue;
    if (!isIndiaLocation(p.location)) continue;
    if (!isTechRole(p.title, `${p.team || ''} ${p.department || ''}`)) continue;
    const ex = extractRoleFacts(p.title, p.plain, { employment: p.employment });
    const workplaceType = workplaceOf(p.workplaceHint, p.location);
    const level = extractSeniorityLevel(p.title, ex.facts?.yearsMin);
    const location = p.location.replace(/\s+/g, ' ').trim();
    roles.push({
      id: p.id,
      title: p.title.trim(),
      level,
      desc: writeSummary({ companyName: company.name, title: p.title.trim(), level, location, workplaceType, team: p.team, department: p.department, requiredSkills: ex.requiredSkills, facts: ex.facts }),
      location,
      workplaceType,
      team: p.team,
      department: p.department,
      source: `Official ${company.name} ${ATS_LABEL[company.ats]} job board`,
      sourceUrl: p.url,
      lastVerified: nowIso,
      firstSeen: nowIso,
      confidence: 'high',
      status: 'verified',
      contentHash: ex.contentHash,
      competencies: ex.competencies,
      requiredSkills: ex.requiredSkills,
      preferredSkills: ex.preferredSkills,
      toolsAndTech: [...ex.requiredSkills, ...ex.preferredSkills].slice(0, 15),
      facts: ex.facts,
    });
  }
  return roles;
}

// ── Output helpers ──

const ROOT = process.cwd();
export const REGISTRY_PATH = path.join(ROOT, 'src', 'data', 'market', 'registry', 'flagshipRegistry.json');
export const OUTPUT_DIR = path.join(ROOT, 'src', 'data', 'market', 'live-companies');

/** A static import per company file, so both Vite and tsx scripts can load the data. */
export function writeManifest(ids: string[]): void {
  const safe = (id: string) => `c_${id.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const sorted = [...ids].sort();
  const lines = [
    '// GENERATED by scripts/market/sync-live-jobs.ts. Do not edit by hand.',
    "import type { LiveCompanyData } from '../../../../scripts/market/sync-live-jobs';",
    ...sorted.map((id) => `import ${safe(id)} from './${id}.json';`),
    '',
    'export const LIVE_COMPANY_FILES: Record<string, LiveCompanyData> = {',
    ...sorted.map((id) => `  ${JSON.stringify(id)}: ${safe(id)} as unknown as LiveCompanyData,`),
    '};',
    '',
  ];
  fs.writeFileSync(path.join(OUTPUT_DIR, 'manifest.generated.ts'), lines.join('\n'), 'utf8');
}

// ── Main ──

export async function runLiveMarketSync(): Promise<LiveMarketIndex> {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const registry: FlagshipRegistryEntry[] = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  const nowIso = new Date().toISOString();
  console.log(`[HireFlow job sync] ${nowIso} · ${registry.length} job boards`);

  let totalLiveRoles = 0;
  const indexCompanies: LiveMarketIndex['companies'] = [];
  const written: string[] = [];

  for (const company of registry) {
    const file = path.join(OUTPUT_DIR, `${company.id}.json`);
    const cached: LiveCompanyData | null = fs.existsSync(file) ? (() => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } })() : null;
    let roles: LiveVerifiedRole[];
    let syncedAt = nowIso;
    try {
      roles = await fetchCompanyRoles(company, nowIso);
      // Keep the first-seen date of postings that are still open.
      const prev = new Map((cached?.roles || []).map((r) => [r.id, r]));
      roles = roles.map((r) => ({ ...r, firstSeen: prev.get(r.id)?.firstSeen || prev.get(r.id)?.lastVerified || r.firstSeen }));
      console.log(`  [OK] ${company.name} (${company.ats}/${company.slug}): ${roles.length} open India tech roles`);
    } catch (err) {
      console.error(`  [FAIL] ${company.name}: ${(err as Error).message}; keeping last good copy`);
      if (!cached) continue;
      roles = cached.roles;
      syncedAt = cached.lastSyncedAt;
    }

    const data: LiveCompanyData = {
      companyId: company.id,
      companyName: company.name,
      ats: company.ats,
      slug: company.slug,
      tier: company.tier,
      sector: company.sector,
      headquarters: company.headquarters,
      website: company.website,
      lastSyncedAt: syncedAt,
      liveRoleCount: roles.length,
      status: 'verified',
      confidence: 'high',
      roles,
    };
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
    written.push(company.id);

    const freq = new Map<string, number>();
    for (const r of roles) for (const s of r.requiredSkills) freq.set(s, (freq.get(s) || 0) + 1);
    indexCompanies.push({
      companyId: company.id,
      companyName: company.name,
      ats: company.ats,
      liveRoleCount: roles.length,
      lastSyncedAt: syncedAt,
      topSkills: [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s]) => s),
    });
    totalLiveRoles += roles.length;
  }

  const index: LiveMarketIndex = { lastSyncTimestamp: nowIso, totalLiveRoles, companyCount: indexCompanies.length, cadence: '3-days', companies: indexCompanies };
  fs.writeFileSync(path.join(OUTPUT_DIR, 'index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
  writeManifest(written);
  console.log(`[HireFlow job sync] ${totalLiveRoles} roles across ${indexCompanies.length} employers`);
  return index;
}

if (process.argv[1] && process.argv[1].includes('sync-live-jobs')) {
  runLiveMarketSync()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Fatal sync failure:', err);
      process.exit(1);
    });
}
