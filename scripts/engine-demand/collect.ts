// Collects what engineering job posts in India ask for, from public job lists that need no login.
// Kept per post: company, title, place, link, level and short skill words. Post text is never written.
// Run: npx tsx scripts/engine-demand/collect.ts <group>
import * as fs from 'node:fs';
import { fetchRawPostings, isIndiaLocation, extractSeniorityLevel, tidyLocation, type AtsKind } from '../market/sync-live-jobs';
import { ENTERPRISE_ATS, readEnterpriseBoard, type EnterpriseAts } from '../market/enterpriseBoards';
import { htmlToText, readYears } from '../market/roleFacts';
import { allBoards } from './boards';
import { termsOf } from './terms';

const group = process.argv[2] ?? 'open';
const OUT = 'engine-demand-out';
fs.mkdirSync(OUT, { recursive: true });
const UA = 'HireFlow skill demand study (public job boards; https://hireflowco.vercel.app)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const BUDGET_MS = Number(process.env.BUDGET_MIN ?? 80) * 60_000;
const late = () => Date.now() - started > BUDGET_MS;

const NOT_ENGINEERING =
  /\b(sales (?:executive|manager|representative|associate)|account (?:executive|manager)|recruit|talent acquisition|marketing|legal|counsel|accountant|accounts? payable|accounts? receivable|payroll|human resources|\bhr\b|receptionist|store manager|store associate|cashier|barista|relationship manager|loan officer|tele ?caller|content writer|copywriter|customer (?:success|service) (?:manager|associate|representative)|director|vice president|\bvp\b|head of|chief|president|\bdriver\b|security guard)\b/i;
const ENGINEERING =
  /\b(engineer\w*|developer|programmer|technician|technologist|technical|trainee|apprentice|intern(ship)?|graduate|scientist|analyst|architect|design\w*|drafts(?:man|person)|cad|cae|fea|cfd|bim|surveyor|estimat\w*|quantity|plann(?:er|ing)|maintenance|production|manufactur\w*|process|quality|qa|qc|test\w*|validation|calibration|commissioning|operator|supervisor|site|project|safety|ehs|environment\w*|embedded|firmware|vlsi|rtl|asic|fpga|layout|verification|semiconductor|hardware|electrical|electronics?|mechanical|civil|structural|chemical|instrument\w*|automation|robot\w*|plc|scada|hvac|piping|weld\w*|metallurg\w*|material|mining|geolog\w*|petroleum|drilling|reservoir|aerospace|aircraft|avionics|automotive|vehicle|battery|power|energy|solar|wind|chemist|microbiolog\w*|biotech\w*|bioprocess|laboratory|lab|research|r&d|formulation|regulatory|validation|food|packaging|textile|data|software|cloud|devops|security|network|system\w*|database|machine learning|\bai\b|\bml\b|product|support|specialist|associate engineer|consultant)\b/i;
export const wanted = (title: string, place: string) => isIndiaLocation(place) && !NOT_ENGINEERING.test(title) && ENGINEERING.test(title);

interface Raw { id: string; title: string; location: string; department?: string; url: string; plain: string }
const rows: unknown[] = [];
const report: Array<Record<string, unknown>> = [];

function keep(company: string, system: string, p: Raw) {
  if (!p.title || !p.url || !wanted(p.title, p.location) || p.plain.length < 150) return false;
  const terms = termsOf(p.plain);
  if (terms.required.length + terms.preferred.length + terms.duty.length + terms.other.length < 3) return false;
  const years = readYears(p.plain);
  rows.push({ id: p.id, url: p.url, company, title: p.title.trim(), department: p.department, place: tidyLocation(p.location), level: extractSeniorityLevel(p.title, years.yearsMin), years_min: years.yearsMin, source: system, seen: new Date().toISOString().slice(0, 10), terms });
  return true;
}

async function getJson(url: string, tries = 3): Promise<any> {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(40_000) }).catch(() => null);
    if (res?.ok) return res.json();
    if (res && [401, 403, 404, 422].includes(res.status)) throw new Error(`HTTP ${res.status}`);
    if (i + 1 >= tries) throw new Error(res ? `HTTP ${res.status}` : 'no answer');
    await sleep(res?.status === 429 ? 45_000 : 2000 * (i + 1));
  }
}

async function smartRecruiters(slug: string): Promise<Raw[]> {
  const base = `https://api.smartrecruiters.com/v1/companies/${slug}/postings`;
  const items: any[] = [];
  for (let offset = 0; offset < 1500; offset += 100) {
    const page = await getJson(`${base}?country=in&limit=100&offset=${offset}`);
    items.push(...(page.content ?? []));
    if ((page.content ?? []).length < 100) break;
  }
  const picks = items.filter((p) => wanted(p.name ?? '', `${p.location?.city ?? ''}, India`)).slice(0, 350);
  const out: Raw[] = [];
  for (let i = 0; i < picks.length && !late(); i += 4) {
    const got = await Promise.all(picks.slice(i, i + 4).map(async (p) => {
      const s = (await getJson(`${base}/${p.id}`).catch(() => null))?.jobAd?.sections ?? {};
      const block = (h: string, x: any) => (x?.text ? `${h}\n${htmlToText(x.text)}` : '');
      return { id: `sr-${p.id}`, title: p.name, location: `${p.location?.city ?? ''}, India`, department: p.department?.label, url: `https://jobs.smartrecruiters.com/${slug}/${p.id}`, plain: [block('Job description', s.jobDescription), block('Qualifications', s.qualifications)].join('\n') };
    }));
    out.push(...got);
    await sleep(250);
  }
  return out;
}

const MUSE_PLACES = ['Bangalore', 'Pune', 'Hyderabad', 'Chennai', 'Mumbai', 'New Delhi', 'Gurgaon', 'Noida', 'Kolkata', 'Ahmedabad', 'Coimbatore', 'Vadodara', 'Nagpur', 'Jaipur', 'Kochi', 'Indore', 'Chandigarh', 'Mysore', 'Visakhapatnam', 'Bhubaneswar', 'Navi Mumbai', 'Nashik', 'Aurangabad', 'Hosur', 'Thane', 'Faridabad'];
/** The Muse publishes a documented public API (https://www.themuse.com/developers/api/v2). */
async function muse() {
  for (const city of MUSE_PLACES) {
    let n = 0;
    try {
      for (let page = 1; page <= 40 && !late(); page++) {
        const data = await getJson(`https://www.themuse.com/api/public/jobs?page=${page}&location=${encodeURIComponent(`${city}, India`)}`);
        for (const j of data.results ?? []) {
          const place = (j.locations ?? []).map((l: any) => l.name).find((x: string) => /india/i.test(x)) ?? `${city}, India`;
          if (keep(j.company?.name ?? 'Unknown', 'themuse', { id: `muse-${j.id}`, title: j.name ?? '', location: place, department: (j.categories ?? []).map((c: any) => c.name).join(', '), url: j.refs?.landing_page ?? '', plain: htmlToText(j.contents ?? '') })) n++;
        }
        if (page >= (data.page_count ?? 1)) break;
        await sleep(8000); // the public limit is 500 requests an hour
      }
      report.push({ company: `The Muse: ${city}`, kept: n });
    } catch (e) { report.push({ company: `The Muse: ${city}`, kept: n, error: (e as Error).message }); }
    save();
  }
}

/** Openly licensed skill lists: O*NET (CC BY 4.0, USDOL/ETA) and ESCO (European Commission, free reuse with credit). */
async function openLists() {
  fs.mkdirSync(`${OUT}/lists`, { recursive: true });
  for (const f of ['software_skills', 'tools_used', 'occupation_data']) {
    const res = await fetch(`https://www.onetcenter.org/dl_files/database/db_31_1_csv/${f}.csv`, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (res?.ok) fs.writeFileSync(`${OUT}/lists/onet_${f}.csv`, await res.text());
    report.push({ company: `O*NET ${f}`, kept: res?.ok ? 1 : 0, error: res?.ok ? undefined : `HTTP ${res?.status}` });
  }
  const skills: unknown[] = [];
  try {
    for (let offset = 0; !late(); offset++) {
      const page = await getJson(`https://ec.europa.eu/esco/api/search?language=en&type=skill&text=&limit=100&offset=${offset}&full=true`);
      const got = page?._embedded?.results ?? [];
      for (const s of got) skills.push({ name: s.preferredLabel?.en ?? s.title, names: s.alternativeLabel?.en ?? [], type: s._links?.hasSkillType?.[0]?.title, reuse: s._links?.hasReuseLevel?.[0]?.title, uri: s.uri });
      if (got.length < 100) break;
      await sleep(400);
    }
    report.push({ company: 'ESCO', kept: skills.length });
  } catch (e) { report.push({ company: 'ESCO', kept: skills.length, error: (e as Error).message }); }
  if (skills.length) fs.writeFileSync(`${OUT}/lists/esco_skills.jsonl`, skills.map((s) => JSON.stringify(s)).join('\n'));
}

function save() {
  fs.writeFileSync(`${OUT}/${group}.posts.jsonl`, rows.map((r) => JSON.stringify(r)).join('\n'));
  fs.writeFileSync(`${OUT}/${group}.report.json`, JSON.stringify(report, null, 1));
}

async function boards(match: (ats: string, slug: string) => boolean) {
  for (const b of allBoards().filter((x) => match(x.ats, x.slug))) {
    if (late()) { report.push({ company: b.name, system: b.ats, slug: b.slug, kept: 0, error: 'out of time' }); continue; }
    try {
      const raw: Raw[] = b.ats === 'smartrecruiters'
        ? await smartRecruiters(b.slug)
        : (ENTERPRISE_ATS as readonly string[]).includes(b.ats)
          ? await readEnterpriseBoard(b.ats as EnterpriseAts, b.slug, { wanted: (t, l) => wanted(t, l), maxDetails: b.ats === 'workday' ? 70 : 200, maxListed: 600 })
          : await fetchRawPostings(b.ats as AtsKind, b.slug);
      let n = 0;
      for (const p of raw) { if (n >= 350) break; if (keep(b.name, b.ats, p)) n++; }
      report.push({ company: b.name, system: b.ats, slug: b.slug, read: raw.length, kept: n });
      console.log(`${b.name}: ${n}`);
    } catch (e) { report.push({ company: b.name, system: b.ats, slug: b.slug, kept: 0, error: (e as Error).message.slice(0, 120) }); }
    save();
  }
}

const server = (slug: string) => slug.split('/')[1];
if (group === 'muse') await muse();
else if (group === 'lists') await openLists();
else if (group.startsWith('workday-')) {
  const s = group.slice(8);
  await boards((a, slug) => a === 'workday' && (s === 'other' ? !['wd1', 'wd3', 'wd5'].includes(server(slug)) : server(slug) === s));
} else if (group === 'enterprise') await boards((a) => (ENTERPRISE_ATS as readonly string[]).includes(a) && a !== 'workday');
else await boards((a) => !(ENTERPRISE_ATS as readonly string[]).includes(a));
save();
console.log(`${group}: ${rows.length} posts, ${Math.round((Date.now() - started) / 60000)} min`);
