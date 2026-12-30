// ============================================================
// HireFlow — live job sync (runs daily in GitHub Actions)
// Reads public job boards (Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Oracle, Eightfold and a
// few employers' own lists) for India tech roles.
// Copyright: only facts are kept (title, level, place, team, skills, years, degree) plus a link
// to the original posting; HireFlow writes its own summary. No posting text is stored.
// Closed postings drop out on the next successful sync; if a board can't be reached, the last
// good copy is kept and marked with its own sync date.
// ============================================================

import * as fs from 'node:fs';
import * as path from 'node:path';
import { postedDay, postedTooLongAgo } from './postedDate';
import { extractRoleFacts, htmlToText, writeSummary, type RoleFacts } from './roleFacts';
import { ENTERPRISE_ATS, readEnterpriseBoard, type EnterpriseAts } from './enterpriseBoards';
import { compactRole, hydrateCompany, type StoredCompanyData } from '../../src/data/market/liveRoleStore';

export type AtsKind = 'lever' | 'greenhouse' | 'ashby' | 'smartrecruiters' | 'workable' | 'recruitee' | EnterpriseAts;

export interface FlagshipRegistryEntry {
  id: string;
  name: string;
  ats: AtsKind;
  slug: string;
  tier: string;
  sector: string;
  headquarters: string;
  website: string;
  /** The employer is not in the curated catalogue: its profile is built from this board alone. */
  standalone?: boolean;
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
  /** Day the employer posted it, as its own board says. */
  posted?: string;
  confidence: 'high';
  status: 'verified';
  /** Hash of the posting at last read, to spot edits without storing the text. */
  contentHash: string;
  competencies: string[];
  requiredSkills: string[];
  preferredSkills?: string[];
  toolsAndTech: string[];
  /** Skills the posting names in so many words. Missing on roles read before 29 Dec 2026 and not opened again yet. */
  named?: string[];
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
  /** Roles stored here (at most MAX_ROLES_PER_EMPLOYER). */
  liveRoleCount: number;
  /** India tech roles open on the board, when that is more than we store. */
  boardRoleCount?: number;
  standalone?: boolean;
  /** Open postings that named no skill we can read, or were posted too long ago; kept so they are not opened again every day. */
  noSkillIds?: string[];
  status: 'verified';
  confidence: 'high';
  roles: LiveVerifiedRole[];
}

export interface LiveMarketIndex {
  lastSyncTimestamp: string;
  totalLiveRoles: number;
  companyCount: number;
  cadence: 'daily';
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

const NOT_SOFTWARE_RE =
  /\b(manufactur\w*|supplier|materials?|industrial engineer\w*|mechanical|civil|piping|hvac|supply chain|field service|plant|production engineer|process engineer|construction|structural|maintenance|co-?ordinator|management trainee|securities services|instrumentation|chemical|welding|tooling|sales engineer|data ?cent(er|re) (technician|operations)|electrical (design|maintenance)|safety engineer|project engineer|customer support)\b/;

const EARLY_TITLE_RE = /\b(intern|internship|trainee|apprentice|graduate|campus|new grad|student|university)\b/;
const EARLY_TECH_WORD_RE = /\b(technology|tech|it|information technology|security|product|ux|ui|user experience|business analyst|data|digital|analytics|computer|research)\b/;
const EARLY_TECH_DEPARTMENT_RE = /\b(engineering|technology|software|information technology|data|analytics|r&d|research|product|security|infrastructure)\b/;

export function isTechRole(title: string, department?: string): boolean {
  const ti = title.toLowerCase();
  if (/\b(sales|account executive|recruit|talent acquisition|marketing|legal|counsel|finance|accountant|accounting|tax|audit|payroll|customer success|business development|loss prevention|slp|facilit|procurement|human resources|\bhr\b|office|admin|receptionist|warehouse|store|field executive|delivery executive|foreman|quality associate|quality services)\b/.test(ti)) return false;
  // Factory, site and supply jobs with "engineer" in the title are not tech roles for this catalogue.
  if (NOT_SOFTWARE_RE.test(ti) && !/\b(software|sre|devops|cloud|data|full[- ]?stack|backend|frontend|python|java|machine learning)\b/.test(ti)) return false;
  // Titles alone decide most roles; the department only helps when the title is generic ("Lead", "Associate").
  if (/\b(software|engineer|engineering|developer|programmer|architect|backend|back-end|frontend|front-end|full[- ]?stack|platform|infrastructure|cloud|devops|sre|site reliability|machine learning|\bml\b|\bai\b|deep learning|data scien|data engineer|data analyst|analytics engineer|bi developer|appsec|cyber|security engineer|security analyst|security researcher|\bqa\b|quality engineer|sdet|test automation|automation tester|mobile|\bios\b|android|firmware|embedded|distributed systems|tech lead|technical lead|sde\b|sde[- ]?\d|sde i)/.test(ti)) return true;
  // Student and graduate titles are vaguer ("Technology Analyst - Campus", "Summer Intern 2027"): accept a
  // technology, product or design word in the title, or else a technical department.
  if (EARLY_TITLE_RE.test(ti) && !/\brecruit/.test(ti)) {
    if (EARLY_TECH_WORD_RE.test(ti)) return true;
    return EARLY_TECH_DEPARTMENT_RE.test((department || '').toLowerCase());
  }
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
  // Banks and consultancies use "Associate" for people with years of experience: the years decide.
  const experienced = typeof yearsMin === 'number' && yearsMin >= 3;
  if (/\b(ii|mid)\b|\bsde[- ]?2\b|\b(engineer|developer)\s*2\b/.test(t)) return 'Mid-Level';
  if (
    /\b(junior|jr\.?|entry|fresher|graduate|new grad|campus|university|batch)\b/.test(t) ||
    (/\bassociate\b/.test(t) && !experienced) ||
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

const CITIES: Array<[RegExp, string]> = [
  [/bengaluru|bangalore/i, 'Bengaluru'], [/hyderabad/i, 'Hyderabad'], [/\bpune\b/i, 'Pune'], [/gurugram|gurgaon/i, 'Gurugram'], [/noida/i, 'Noida'],
  [/mumbai/i, 'Mumbai'], [/chennai/i, 'Chennai'], [/delhi/i, 'Delhi'], [/kolkata/i, 'Kolkata'], [/ahmedabad/i, 'Ahmedabad'], [/gandhinagar/i, 'Gandhinagar'],
  [/kochi|cochin/i, 'Kochi'], [/coimbatore/i, 'Coimbatore'], [/jaipur/i, 'Jaipur'], [/chandigarh/i, 'Chandigarh'], [/thiruvananthapuram|trivandrum/i, 'Thiruvananthapuram'],
  [/vadodara|baroda/i, 'Vadodara'], [/indore/i, 'Indore'], [/nagpur/i, 'Nagpur'], [/mysuru|mysore/i, 'Mysuru'], [/sanand/i, 'Sanand'], [/visakhapatnam|vizag/i, 'Visakhapatnam'],
];

/** Large employers write places as office codes ("IN KA BANGALORE Home Office PTPP1"): keep the city. */
export function tidyLocation(raw: string): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  const cities = [...new Set(CITIES.filter(([re]) => re.test(text)).map(([, name]) => name))];
  if (cities.length) return `${cities.slice(0, 3).join(', ')}, India`;
  return /remote/i.test(text) ? 'Remote, India' : 'India';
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
  /** The board's own posting date, as it writes it. */
  posted?: unknown;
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
    posted: j.first_published,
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
      posted: p.createdAt,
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
      posted: j.publishedAt,
    };
  });
}

const SMARTRECRUITERS_MOST = 1000;
async function rawSmartRecruiters(slug: string): Promise<RawPosting[]> {
  const out: RawPosting[] = [];
  const listed: any[] = [];
  for (let offset = 0; offset < SMARTRECRUITERS_MOST; offset += 100) {
    const page = await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?country=in&limit=100&offset=${offset}`, 30000);
    if (!page) throw new Error('board not found');
    listed.push(...(page.content || []));
    if (listed.length >= (page.totalFound ?? 0) || !page.content?.length) break;
  }
  // Only postings that can be kept are opened: a tech title, and not years old.
  const nowIso = new Date().toISOString();
  const items = listed.filter((p) => isTechRole(p.name || '', p.department?.label || '') && !postedTooLongAgo(postedDay(p.releasedDate, nowIso), nowIso));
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
          posted: p.releasedDate,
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
      posted: j.published_on,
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
    posted: o.published_at,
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

const isEnterprise = (ats: AtsKind): ats is EnterpriseAts => (ENTERPRISE_ATS as readonly string[]).includes(ats);
const wantedRole = (title: string, location: string, department?: string) => isIndiaLocation(location) && isTechRole(title, department);

export async function fetchRawPostings(ats: AtsKind, slug: string): Promise<RawPosting[]> {
  if (ats === 'greenhouse') return rawGreenhouse(slug);
  if (ats === 'lever') return rawLever(slug);
  if (ats === 'ashby') return rawAshby(slug);
  if (ats === 'workable') return rawWorkable(slug);
  if (ats === 'recruitee') return rawRecruitee(slug);
  if (isEnterprise(ats)) return readEnterpriseBoard(ats, slug, { wanted: wantedRole });
  return rawSmartRecruiters(slug);
}

const ATS_LABEL: Record<AtsKind, string> = { greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby', smartrecruiters: 'SmartRecruiters', workable: 'Workable', recruitee: 'Recruitee', workday: 'Workday', oracle: 'Oracle Recruiting', eightfold: 'Eightfold', amazon: 'amazon.jobs', atlassian: 'careers' };

/** The page loads every stored role, so one large employer must not crowd out the rest. */
export const MAX_ROLES_PER_EMPLOYER = 80;

const LEVEL_ORDER = ['Intern', 'Entry / Fresher', 'Mid-Level', 'Unspecified', 'Senior', 'Lead', 'Staff', 'Engineering Manager', 'Principal', 'Director / Leadership'];

/**
 * Picks the roles to store when a board has more than the limit: early-career roles first, and one of
 * each title before repeats, so students see the widest choice. Order is stable between runs.
 */
export function chooseRoles(roles: LiveVerifiedRole[], max = MAX_ROLES_PER_EMPLOYER): LiveVerifiedRole[] {
  const unique = [...new Map(roles.map((r) => [r.id, r])).values()];
  if (unique.length <= max) return unique;
  const rank = (r: LiveVerifiedRole) => { const i = LEVEL_ORDER.indexOf(r.level); return i < 0 ? 3 : i; };
  const seen = new Map<string, number>();
  const sorted = unique.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
  const withRepeat = sorted.map((r) => {
    const key = r.title.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    // An early-career title may appear twice before others get a turn; anything else once.
    return { r, repeat: rank(r) <= 1 ? Math.max(0, n - 1) : n };
  });
  return withRepeat.sort((a, b) => a.repeat - b.repeat || rank(a.r) - rank(b.r) || a.r.id.localeCompare(b.r.id)).slice(0, max).map((x) => x.r);
}

const KEEP_UNOPENED_DAYS = 3;
/** Roles read before the postings' own skill words and dates were kept: a few are opened again each day, a different few every time. */
function toOpenAgain(previous: readonly LiveVerifiedRole[], nowIso: string, max: number): string[] {
  const old = previous.filter((r) => !r.named || !r.posted).map((r) => r.id).sort();
  const from = old.length > max ? (Math.floor(Date.parse(nowIso) / 86_400_000) * max) % old.length : 0;
  return [...old, ...old].slice(from, from + Math.min(max, old.length));
}

/** India tech postings from one board, as copyright-safe role facts. */
export async function fetchCompanyRoles(company: FlagshipRegistryEntry, nowIso: string, previous: LiveVerifiedRole[] = [], noSkillIds: string[] = []): Promise<LiveVerifiedRole[]> {
  const skipped = new Set(noSkillIds.splice(0));
  const before = new Map(previous.map((r) => [r.id, r]));
  const again = isEnterprise(company.ats) ? toOpenAgain(previous, nowIso, company.ats === 'workday' ? 4 : 20) : [];
  const raw = isEnterprise(company.ats)
    ? await readEnterpriseBoard(company.ats, company.slug, { wanted: wantedRole, known: new Set([...before.keys(), ...skipped].filter((id) => !again.includes(id))), maxDetails: company.ats === 'workday' ? 12 : MAX_ROLES_PER_EMPLOYER, maxListed: company.ats === 'workday' ? 400 : undefined })
    : await fetchRawPostings(company.ats, company.slug);
  const roles: LiveVerifiedRole[] = [];
  for (const p of raw) {
    // Still listed and already read on an earlier day: keep the facts, refresh the date.
    const seen = before.get(p.id);
    // A known job keeps the day it was read with: "Posted 3 Days Ago" shifts by a day with the hour of reading.
    const posted = (p.title ? undefined : seen?.posted) ?? postedDay(p.posted, nowIso) ?? seen?.posted;
    if (postedTooLongAgo(posted, nowIso)) {
      // Remembered, so its page is not opened again every day.
      if (isEnterprise(company.ats)) noSkillIds.push(p.id);
      continue;
    }
    if (!p.title) {
      if (seen) roles.push({ ...seen, posted, lastVerified: nowIso });
      else if (skipped.has(p.id)) noSkillIds.push(p.id);
      continue;
    }
    if (!p.title || !p.url) continue;
    if (!isIndiaLocation(p.location)) continue;
    if (!isTechRole(p.title, `${p.team || ''} ${p.department || ''}`)) continue;
    const ex = extractRoleFacts(p.title, p.plain, { employment: p.employment });
    // No skill could be read, so a resume cannot be matched to it. Remember it, to avoid opening it again.
    if (!ex.requiredSkills.length && !ex.preferredSkills.length) {
      if (isEnterprise(company.ats)) noSkillIds.push(p.id);
      continue;
    }
    const workplaceType = workplaceOf(p.workplaceHint, p.location);
    const level = extractSeniorityLevel(p.title, ex.facts?.yearsMin);
    const location = isEnterprise(company.ats) ? tidyLocation(p.location) : p.location.replace(/\s+/g, ' ').trim();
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
      posted,
      confidence: 'high',
      status: 'verified',
      contentHash: ex.contentHash,
      competencies: ex.competencies,
      requiredSkills: ex.requiredSkills,
      preferredSkills: ex.preferredSkills,
      toolsAndTech: [...ex.requiredSkills, ...ex.preferredSkills].slice(0, 15),
      named: ex.named,
      facts: ex.facts,
    });
  }
  // Asked for again but not opened this time: keep what is known, for a few days at most.
  const got = new Set(roles.map((r) => r.id));
  for (const id of again) {
    const old = before.get(id);
    if (old && !got.has(id) && Date.parse(nowIso) - Date.parse(old.lastVerified) < KEEP_UNOPENED_DAYS * 86_400_000) roles.push(old);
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
    "import type { StoredCompanyData } from '../liveRoleStore';",
    ...sorted.map((id) => `import ${safe(id)} from './${id}.json';`),
    '',
    'export const LIVE_COMPANY_FILES: Record<string, StoredCompanyData> = {',
    ...sorted.map((id) => `  ${JSON.stringify(id)}: ${safe(id)} as unknown as StoredCompanyData,`),
    '};',
    '',
  ];
  fs.writeFileSync(path.join(OUTPUT_DIR, 'manifest.generated.ts'), lines.join('\n'), 'utf8');
}

// ── Main ──

/** A board that could not be read for this long no longer counts as live, so its roles are hidden. */
export const STALE_AFTER_DAYS = 14;
export const isStale = (lastSyncedAt: string, nowIso: string) => Date.parse(nowIso) - Date.parse(lastSyncedAt) > STALE_AFTER_DAYS * 86_400_000;

const UNREAD_AFTER_HOURS = 12;
/** How far the front moves each half day. A prime above the number of Workday boards, so every one gets there. */
const TURN = 97;
class NotDue extends Error {}
export const isUnread = (readAt: string, nowIso: string) => !readAt || Date.parse(nowIso) - Date.parse(readAt) > UNREAD_AFTER_HOURS * 3_600_000;

/**
 * Longest-unread boards first. Workday often refuses the first few requests of a run and the rest of that server is
 * then left alone, so the boards still waiting take turns at the front: otherwise the same ones are refused every day.
 */
export function readingOrder<T extends { company: { id: string; ats: string }; readAt: string }>(boards: readonly T[], nowIso: string): T[] {
  const sorted = [...boards].sort((a, b) => a.readAt.localeCompare(b.readAt) || a.company.id.localeCompare(b.company.id));
  const waits = (b: T) => b.company.ats === 'workday' && Date.parse(nowIso) - (Date.parse(b.readAt) || 0) > 36 * 3_600_000;
  const waiting = sorted.filter(waits);
  const from = waiting.length ? (Math.floor(Date.parse(nowIso) / (12 * 3_600_000)) * TURN) % waiting.length : 0;
  const turns = [...waiting.slice(from), ...waiting.slice(0, from)];
  return sorted.map((b) => (waits(b) ? turns.shift()! : b));
}

export async function runLiveMarketSync(onlyUnread = process.env.MARKET_ONLY_UNREAD === '1'): Promise<LiveMarketIndex> {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const registry: FlagshipRegistryEntry[] = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  const nowIso = new Date().toISOString();
  console.log(`[HireFlow job sync] ${nowIso} · ${registry.length} job boards`);

  let totalLiveRoles = 0;
  const indexCompanies: LiveMarketIndex['companies'] = [];
  const written: string[] = [];

  // Boards on different systems are read side by side; Workday requests queue inside the reader.
  const readOne = async (company: FlagshipRegistryEntry) => {
    const file = path.join(OUTPUT_DIR, `${company.id}.json`);
    const stored: LiveCompanyData | null = fs.existsSync(file) ? (() => { try { return hydrateCompany(JSON.parse(fs.readFileSync(file, 'utf8')) as StoredCompanyData); } catch { return null; } })() : null;
    // Re-apply today's rules to roles read on earlier days, so an improved rule reaches them too.
    const cached = stored && { ...stored, roles: stored.roles.filter((r) => isTechRole(r.title, `${r.team || ''} ${r.department || ''}`) && r.requiredSkills.length + (r.preferredSkills?.length ?? 0) > 0).map((r) => ({ ...r, level: extractSeniorityLevel(r.title, r.facts?.yearsMin) })) };
    let roles: LiveVerifiedRole[];
    let syncedAt = nowIso;
    let onBoard = 0;
    const noSkillIds = [...(cached?.noSkillIds ?? [])];
    try {
      if (onlyUnread && !unread.has(company.id)) throw new NotDue();
      const all = await fetchCompanyRoles(company, nowIso, cached?.roles, noSkillIds);
      onBoard = all.length;
      roles = chooseRoles(all);
      // Keep the first-seen date of postings that are still open.
      const prev = new Map((cached?.roles || []).map((r) => [r.id, r]));
      roles = roles.map((r) => ({ ...r, firstSeen: prev.get(r.id)?.firstSeen || prev.get(r.id)?.lastVerified || r.firstSeen }));
      console.log(`  [OK] ${company.name} (${company.ats}/${company.slug}): ${roles.length} open India tech roles${onBoard > roles.length ? ` stored of ${onBoard}` : ''}`);
    } catch (err) {
      if (!(err instanceof NotDue)) console.error(`  [FAIL] ${company.name}: ${(err as Error).message}; keeping last good copy`);
      if (!cached) {
        // Never read yet: record the employer with no roles, dated far back so it goes first next time.
        syncedAt = '1970-01-01T00:00:00.000Z';
      }
      if (cached) syncedAt = cached.lastSyncedAt;
      // Too long without a reading: we can no longer say these roles are open.
      roles = !cached || isStale(cached.lastSyncedAt, nowIso) ? [] : cached.roles;
      onBoard = roles.length ? cached?.boardRoleCount ?? 0 : 0;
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
      ...(onBoard > roles.length ? { boardRoleCount: onBoard } : {}),
      ...(company.standalone ? { standalone: true } : {}),
      ...(noSkillIds.length ? { noSkillIds } : {}),
      status: 'verified',
      confidence: 'high',
      roles,
    };
    fs.writeFileSync(file, JSON.stringify({ ...data, roles: data.roles.map((r) => compactRole(r, data)) } satisfies StoredCompanyData, null, 2) + '\n', 'utf8');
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
  };
  // A later run on the same day only retries the boards that could not be read earlier.
  const readAt = (c: FlagshipRegistryEntry) => { try { return JSON.parse(fs.readFileSync(path.join(OUTPUT_DIR, `${c.id}.json`), 'utf8')).lastSyncedAt as string; } catch { return ''; } };
  const queue = readingOrder(registry.map((c) => ({ company: c, readAt: readAt(c) })), nowIso);
  const unread = new Set(queue.filter((q) => isUnread(q.readAt, nowIso)).map((q) => q.company.id));
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (next < queue.length) await readOne(queue[next++].company); }));
  indexCompanies.sort((a, b) => a.companyId.localeCompare(b.companyId));

  const index: LiveMarketIndex = { lastSyncTimestamp: nowIso, totalLiveRoles, companyCount: indexCompanies.length, cadence: 'daily', companies: indexCompanies };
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
