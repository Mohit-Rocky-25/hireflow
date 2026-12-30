// ============================================================
// Readers for the public careers sites large employers use: Workday, Oracle Recruiting, Eightfold,
// amazon.jobs and Atlassian. Each reads the same public job list the careers page itself loads:
// no login, no key, and only when the site's robots.txt allows the path.
// Slugs:
//   workday    tenant/wdN/site              e.g. nvidia/wd5/NVIDIAExternalCareerSite
//   oracle     host/siteNumber              e.g. jpmc.fa.oraclecloud.com/CX_1001
//   eightfold  host/domain                  e.g. explore.jobs.netflix.net/netflix.com
//   amazon     IND                          (country code)
//   atlassian  all
// ============================================================
import { htmlToText } from './roleFacts';

export type EnterpriseAts = 'workday' | 'oracle' | 'eightfold' | 'amazon' | 'atlassian';
export const ENTERPRISE_ATS: readonly EnterpriseAts[] = ['workday', 'oracle', 'eightfold', 'amazon', 'atlassian'];

export interface EnterprisePosting {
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

export interface ReadOptions {
  /** Decides from the title and place whether a posting is worth opening in full. */
  wanted: (title: string, location: string, department?: string) => boolean;
  /** Postings already read on an earlier day: their full page is not opened again. */
  known?: Set<string>;
  /** Most postings to open in full in one run. The rest are picked up on the next runs. */
  maxDetails?: number;
  /** Most postings to list. Used by the board tester, which only needs a sample. */
  maxListed?: number;
  /** Told how many India postings the board reports in total, where it says. */
  onTotal?: (n: number) => void;
}

const UA = 'HireFlow job sync (public job boards; https://hireflowco.vercel.app)';
const PAUSE_MS = 250;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Workday serves every employer from shared servers and asks busy readers to slow down (HTTP 429).
 * So all Workday requests go one at a time with a gap, however many employers are being read.
 */
const WORKDAY_GAP_MS = 1500;
let workdayQueue: Promise<unknown> = Promise.resolve();
function inWorkdayQueue<T>(run: () => Promise<T>): Promise<T> {
  const next = workdayQueue.then(async () => {
    try {
      return await run();
    } finally {
      await sleep(WORKDAY_GAP_MS);
    }
  });
  workdayQueue = next.catch(() => {});
  return next;
}

async function request(url: string, init: RequestInit = {}, tries = 3): Promise<any> {
  let last: unknown = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(30_000),
        headers: { 'User-Agent': UA, Accept: 'application/json', ...(init.headers ?? {}) },
      });
      // A refusal is an answer: never retry it or work around it.
      if ([401, 403, 404, 422].includes(res.status)) throw Object.assign(new Error(`HTTP ${res.status}`), { final: true });
      if (res.status === 429) {
        // Asked to slow down: wait as long as the site says, then try once more.
        const wait = Number(res.headers.get('retry-after')) || 45;
        if (i > 0 || wait > 180) throw Object.assign(new Error('HTTP 429'), { final: true });
        await sleep(wait * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      if ((e as { final?: boolean }).final) break;
      await sleep(2 ** (i + 1) * 700);
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

// ── robots.txt ──

/** Whether robots.txt lets a general crawler ("*") read a path. Longest matching rule wins; Allow wins a tie. */
export function robotsAllows(robots: string, pathName: string): boolean {
  const rules: Array<{ allow: boolean; path: string }> = [];
  let applies = false;
  let inAgents = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!inAgents) applies = false;
      inAgents = true;
      if (value === '*') applies = true;
      continue;
    }
    inAgents = false;
    if (applies && (key === 'allow' || key === 'disallow') && value) rules.push({ allow: key === 'allow', path: value });
  }
  const matches = (p: string) =>
    new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')}`).test(pathName);
  const hit = rules
    .filter((r) => matches(r.path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
  return hit ? hit.allow : true;
}

const robotsCache = new Map<string, Promise<string>>();
async function assertAllowed(url: string): Promise<void> {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    robotsCache.set(
      u.origin,
      fetch(`${u.origin}/robots.txt`, { signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': UA } })
        .then(async (r) => (r.ok && !/html/i.test(r.headers.get('content-type') ?? '') ? r.text() : ''))
        .catch(() => ''),
    );
  }
  if (!robotsAllows(await robotsCache.get(u.origin)!, u.pathname + u.search)) {
    throw new Error(`robots.txt does not allow ${u.origin}${u.pathname}`);
  }
}

// ── Workday ──

function workdayParts(slug: string) {
  const [tenant, server, site] = slug.split('/');
  if (!tenant || !server || !site) throw new Error(`bad Workday slug "${slug}"`);
  const origin = `https://${tenant}.${server}.myworkdayjobs.com`;
  return { origin, site, api: `${origin}/wday/cxs/${tenant}/${site}` };
}

/** The facet value that limits a Workday search to India, when the employer offers a country filter. */
export function indiaFacet(facets: any[] | undefined): Record<string, string[]> | null {
  const visit = (list: any[]): Record<string, string[]> | null => {
    for (const f of list ?? []) {
      const india = (f.values ?? []).find((v: any) => /^india$/i.test(String(v.descriptor ?? '').trim()) && v.id);
      if (india && f.facetParameter) return { [f.facetParameter]: [india.id] };
      const nested = visit((f.values ?? []).filter((v: any) => v.values));
      if (nested) return nested;
    }
    return null;
  };
  return visit(facets ?? []);
}

/** Workday server groups (wd1, wd3 ...) that told us to slow down twice in a row: left alone for the rest of the run. */
const busyServers = new Map<string, number>();

async function readWorkday(slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const server = slug.split('/')[1];
  if ((busyServers.get(server) ?? 0) >= 2) throw new Error(`skipped: Workday ${server} asked us to slow down today`);
  try {
    const got = await readWorkdayBoard(slug, o);
    busyServers.set(server, 0);
    return got;
  } catch (e) {
    if ((e as Error).message === 'HTTP 429') busyServers.set(server, (busyServers.get(server) ?? 0) + 1);
    throw e;
  }
}

async function readWorkdayBoard(slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const { origin, site, api } = workdayParts(slug);
  await assertAllowed(`${api}/jobs`);
  const search = (body: unknown) =>
    inWorkdayQueue(() => request(`${api}/jobs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

  const first = await search({ appliedFacets: {}, limit: 20, offset: 0, searchText: '' });
  const facet = indiaFacet(first.facets);
  const query = facet ? { appliedFacets: facet, searchText: '' } : { appliedFacets: {}, searchText: 'India' };
  const listed: any[] = [];
  let total = Infinity;
  for (let offset = 0; offset < Math.min(total, o.maxListed ?? 2000); offset += 20) {
    const page = await search({ ...query, limit: 20, offset });
    if (offset === 0) o.onTotal?.((total = page.total ?? 0)); // later pages report 0
    const items = page.jobPostings ?? [];
    listed.push(...items);
    if (items.length < 20) break;
    await sleep(PAUSE_MS);
  }

  const seen = new Set<string>();
  const picks = listed.filter((p) => {
    if (!p?.title || !p.externalPath || seen.has(p.externalPath)) return false;
    seen.add(p.externalPath);
    // "3 Locations" hides the place, so the country filter (or the full page) decides.
    const place = facet ? `${p.locationsText ?? ''}, India` : /^\d+ locations?$/i.test(p.locationsText ?? '') ? 'India' : p.locationsText ?? '';
    return o.wanted(p.title, place);
  });
  return withDetails(
    picks,
    (p) => `wd-${slug.split('/')[0]}-${String(p.externalPath).split('_').pop()}`,
    async (p, id) => {
      const d = (await inWorkdayQueue(() => request(`${api}${p.externalPath}`)))?.jobPostingInfo;
      if (!d) return null;
      const places = [d.location, ...(d.additionalLocations ?? [])].filter(Boolean) as string[];
      const country = String(d.country?.descriptor ?? '');
      // Without a country filter the search word may match the text only: keep it when the place says India.
      const inIndia = places.filter((x) => /\bindia\b|\bIND\b|^IN[-, ]/i.test(x));
      if (!facet && !inIndia.length && !/^india$/i.test(country)) return null;
      return {
        id,
        title: d.title ?? p.title,
        location: withIndia(inIndia.length ? inIndia.slice(0, 3).join('; ') : places.slice(0, 3).join('; '), !!facet || /^india$/i.test(country)),
        url: d.externalUrl || `${origin}/${site}${p.externalPath}`,
        plain: htmlToText(d.jobDescription ?? ''),
        workplaceHint: d.remoteType,
        employment: d.timeType,
        posted: d.startDate ?? p.postedOn,
      };
    },
    o,
    (p) => p.postedOn,
  );
}

const withIndia = (place: string, known: boolean) => (known && !/\bindia\b/i.test(place) ? `${place ? `${place}, ` : ''}India` : place);

// ── Oracle Recruiting Cloud ──

async function readOracle(slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const [host, site] = slug.split('/');
  const base = `https://${host}/hcmRestApi/resources/latest`;
  await assertAllowed(`${base}/recruitingCEJobRequisitions`);
  const listed: any[] = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const finder = `findReqs;siteNumber=${site},facetsList=LOCATIONS,limit=100,offset=${offset},keyword=India,sortBy=POSTING_DATES_DESC`;
    const page = await request(`${base}/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=${finder}`);
    const items = page?.items?.[0]?.requisitionList ?? [];
    listed.push(...items);
    if (items.length < 100) break;
    await sleep(PAUSE_MS);
  }
  const placeOf = (r: any) => {
    const all = [r.PrimaryLocation, ...(r.secondaryLocations ?? []).map((s: any) => s.Name)].filter(Boolean) as string[];
    return all.find((x) => /\bindia\b/i.test(x)) ?? (r.PrimaryLocationCountry === 'IN' ? withIndia(all[0] ?? '', true) : all[0] ?? '');
  };
  return withDetails(
    listed.filter((r) => r?.Id && r.Title && o.wanted(r.Title, placeOf(r))),
    (r) => `orc-${host.split('.')[0]}-${r.Id}`,
    async (r, id) => {
      const d = (await request(`${base}/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${encodeURIComponent(r.Id)}%22,siteNumber=${site}`))?.items?.[0];
      return {
        id,
        title: r.Title,
        location: placeOf(r),
        url: `https://${host}/hcmUI/CandidateExperience/en/sites/${site}/job/${r.Id}`,
        plain: [d?.ExternalDescriptionStr, d?.ExternalResponsibilitiesStr, d?.ExternalQualificationsStr].filter(Boolean).map(htmlToText).join('\n'),
        department: r.JobFamily || d?.Category || undefined,
        workplaceHint: r.WorkplaceType || undefined,
        employment: d?.JobSchedule || undefined,
        posted: r.PostedDate ?? d?.ExternalPostedStartDate,
      };
    },
    o,
    (r) => r.PostedDate,
  );
}

// ── Eightfold ──

const seconds = (t: unknown) => (typeof t === 'number' ? t * 1000 : undefined);
async function readEightfold(slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const [host, domain] = slug.split('/');
  const base = `https://${host}/api/apply/v2/jobs`;
  await assertAllowed(`${base}?domain=${domain}`);
  const listed: any[] = [];
  let total = Infinity;
  for (let start = 0; start < Math.min(total, 2000); ) {
    const page = await request(`${base}?domain=${domain}&location=India&start=${start}&num=10&sort_by=timestamp`);
    total = page.count ?? 0;
    const items = page.positions ?? [];
    if (!items.length) break;
    listed.push(...items);
    start += items.length;
    await sleep(PAUSE_MS);
  }
  const placeOf = (p: any) => ([p.location, ...(p.locations ?? [])].filter(Boolean) as string[]).find((x) => /\bindia\b|,\s*IND?$/i.test(x)) ?? p.location ?? '';
  const place = (p: any) => withIndia(placeOf(p), /,\s*IND?$/.test(placeOf(p)));
  return withDetails(
    listed.filter((p) => p?.id && p.name && o.wanted(p.name, place(p), p.department)),
    (p) => `ef-${domain.split('.')[0]}-${p.id}`,
    async (p, id) => {
      const d = p.job_description ? p : await request(`${base}/${p.id}?domain=${domain}`);
      return {
        id,
        title: p.name,
        location: place(p),
        department: p.department || undefined,
        url: p.canonicalPositionUrl || `https://${host}/careers/job/${p.id}?domain=${domain}`,
        plain: htmlToText(d?.job_description ?? ''),
        workplaceHint: p.work_location_option || undefined,
        posted: seconds(p.t_create),
      };
    },
    o,
    (p) => seconds(p.t_create),
  );
}

// ── Employers with their own public list ──

async function readAmazon(country: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const base = 'https://www.amazon.jobs/en/search.json';
  await assertAllowed(base);
  const out: EnterprisePosting[] = [];
  let hits = Infinity;
  for (let offset = 0; offset < Math.min(hits, 3000); offset += 100) {
    const page = await request(`${base}?normalized_country_code%5B%5D=${country}&result_limit=100&offset=${offset}&sort=recent`);
    hits = page.hits ?? 0;
    const jobs = page.jobs ?? [];
    for (const j of jobs) {
      const location = withIndia(j.normalized_location || j.location || '', j.country_code === 'IND');
      // Amazon files operations and assistant jobs under technical categories, so only the title counts.
      if (!j.id_icims || !o.wanted(j.title ?? '', location)) continue;
      out.push({
        id: `amzn-${j.id_icims}`,
        title: j.title,
        location,
        department: j.job_category || undefined,
        url: `https://www.amazon.jobs${j.job_path}`,
        plain: htmlToText(`${j.description ?? ''}<br/>Basic qualifications<br/>${j.basic_qualifications ?? ''}<br/>Preferred qualifications<br/>${j.preferred_qualifications ?? ''}`),
        employment: j.job_schedule_type || undefined,
        posted: j.posted_date,
      });
    }
    if (jobs.length < 100) break;
    await sleep(PAUSE_MS);
  }
  return out;
}

async function readAtlassian(_slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  const url = 'https://www.atlassian.com/endpoint/careers/listings';
  await assertAllowed(url);
  const jobs = (await request(url)) as any[];
  return (Array.isArray(jobs) ? jobs : [])
    .map((j) => {
      const places = (j.locations ?? []) as string[];
      return {
        id: `atl-${j.id}`,
        title: j.title ?? '',
        location: places.find((p) => /\bindia\b|bengaluru/i.test(p)) ?? places[0] ?? '',
        department: j.category || undefined,
        url: j.portalJobPost?.portalUrl || `https://www.atlassian.com/company/careers/details/${j.id}`,
        plain: htmlToText([j.overview, j.responsibilities, j.qualifications].filter(Boolean).join('<br/>')),
        employment: j.type || undefined,
      };
    })
    .filter((p) => p.title && o.wanted(p.title, p.location, p.department));
}

// ── Shared ──

const EARLY_CAREER = /\b(intern(ship)?|trainee|apprentice|graduate|fresher|entry|campus|university|new grad|junior|associate|engineer i|sde[- ]?(1|i))\b/i;

/** Opens the full page of new postings only, early-career ones first; known ones return with an empty text. */
async function withDetails<T extends { title?: string; name?: string; Title?: string }>(
  picks: T[],
  idOf: (p: T) => string,
  read: (p: T, id: string) => Promise<EnterprisePosting | null>,
  o: ReadOptions,
  /** The posting date the list itself gives, so a known posting gets it without being opened. */
  postedOf?: (p: T) => unknown,
): Promise<EnterprisePosting[]> {
  const out: EnterprisePosting[] = [];
  const fresh: T[] = [];
  for (const p of picks) {
    const id = idOf(p);
    if (o.known?.has(id)) out.push({ id, title: '', location: '', url: '', plain: '', posted: postedOf?.(p) });
    else fresh.push(p);
  }
  const titleOf = (p: T) => p.title ?? p.name ?? p.Title ?? '';
  fresh.sort((a, b) => Number(EARLY_CAREER.test(titleOf(b))) - Number(EARLY_CAREER.test(titleOf(a))));
  const now = fresh.slice(0, o.maxDetails ?? 60);
  if (now.length < fresh.length) console.log(`    ${fresh.length - now.length} more new postings left for the next run`);
  for (let i = 0; i < now.length; i += 3) {
    const got = await Promise.all(now.slice(i, i + 3).map((p) => read(p, idOf(p)).catch(() => null)));
    for (const g of got) if (g) out.push(g);
    await sleep(PAUSE_MS);
  }
  return out;
}

export async function readEnterpriseBoard(ats: EnterpriseAts, slug: string, o: ReadOptions): Promise<EnterprisePosting[]> {
  if (ats === 'workday') return readWorkday(slug, o);
  if (ats === 'oracle') return readOracle(slug, o);
  if (ats === 'eightfold') return readEightfold(slug, o);
  if (ats === 'amazon') return readAmazon(slug, o);
  return readAtlassian(slug, o);
}
