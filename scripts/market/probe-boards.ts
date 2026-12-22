// Tests candidate job boards for employers and finds new ones from their careers pages.
// Prints one BOARD_PROBE line per result; writes nothing. Runs in GitHub Actions.
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { readEnterpriseBoard, ENTERPRISE_ATS, type EnterpriseAts } from './enterpriseBoards';
import { fetchRawPostings, isIndiaLocation, isTechRole, boardCompanyName, type AtsKind } from './sync-live-jobs';
import { CANDIDATES, CAREERS_PAGES } from './boardCandidates';

const HOSTS = [
  [/https?:\/\/([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:wday\/cxs\/[^/"']+\/|[a-z]{2}-[A-Z]{2}\/)?([A-Za-z0-9_-]+)/g, 'workday'],
  [/https?:\/\/([a-z0-9.-]+oraclecloud\.com)\/hcmUI\/CandidateExperience\/[a-z-]+\/sites\/([A-Za-z0-9_-]+)/g, 'oracle'],
  [/https?:\/\/([a-z0-9-]+\.eightfold\.ai)/g, 'eightfold?'],
  [/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=)?([a-z0-9_-]+)/gi, 'greenhouse'],
  [/jobs(?:\.eu)?\.lever\.co\/([A-Za-z0-9_-]+)/g, 'lever'],
  [/jobs\.ashbyhq\.com\/([A-Za-z0-9_.-]+)/g, 'ashby'],
  [/(?:jobs|careers)\.smartrecruiters\.com\/([A-Za-z0-9_-]+)/g, 'smartrecruiters'],
  [/apply\.workable\.com\/([a-z0-9_-]+)/g, 'workable'],
  [/([a-z0-9-]+)\.(?:keka|darwinbox|zohorecruit|freshteam|turbohire|successfactors|phenompeople|icims|taleo|peoplestrong)\.(?:com|in|net|co)/g, 'other'],
] as const;

const line = (o: object) => console.log(`BOARD_PROBE ${JSON.stringify(o)}`);

async function detect(id: string, url: string) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'follow', headers: { 'User-Agent': 'HireFlow job-board discovery (https://hireflowco.vercel.app)' } });
    const html = `${res.url} ${(await res.text()).slice(0, 3_000_000).replace(/\\\//g, '/').replace(/\\u002F/g, '/')}`;
    const found = new Set<string>();
    for (const [re, ats] of HOSTS) for (const m of html.matchAll(re)) found.add(`${ats}:${m.slice(1).filter(Boolean).join('/')}`);
    line({ kind: 'page', id, url, status: res.status, found: [...found].slice(0, 12) });
  } catch (e) {
    line({ kind: 'page', id, url, error: (e as Error).message });
  }
}

async function test(id: string, name: string, ats: AtsKind | EnterpriseAts, slug: string) {
  try {
    const titles: string[] = [];
    if ((ENTERPRISE_ATS as readonly string[]).includes(ats)) {
      const wanted = (t: string, l: string, d?: string) => { const ok = isIndiaLocation(l) && isTechRole(t, d); if (ok) titles.push(t); return ok; };
      let total: number | undefined;
      const got = await readEnterpriseBoard(ats as EnterpriseAts, slug, { wanted, maxDetails: 2, maxListed: 60, onTotal: (n) => { total = n; } });
      line({ kind: 'board', id, name, ats, slug, india: total, tech: titles.length, titles: titles.slice(0, 12), sample: got.slice(0, 2).map((g) => ({ t: g.title, l: g.location, u: g.url, text: g.plain.length })) });
    } else {
      const got = await fetchRawPostings(ats as AtsKind, slug);
      const tech = got.filter((p) => isIndiaLocation(p.location) && isTechRole(p.title, `${p.team || ''} ${p.department || ''}`));
      line({ kind: 'board', id, name, ats, slug, all: got.length, tech: tech.length, board: await boardCompanyName(ats as AtsKind, slug), sample: tech.slice(0, 2).map((g) => ({ t: g.title, l: g.location, u: g.url, text: g.plain.length })) });
    }
  } catch (e) {
    line({ kind: 'board', id, name, ats, slug, error: (e as Error).message });
  }
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

async function main() {
  const pages = new Map<string, string>();
  if (process.env.PROBE_ALL_PAGES) for (const c of COMPANIES as any[]) if (/^https?:/.test(c.sourceUrl ?? '') && /career|job/i.test(c.sourceUrl)) pages.set(c.sourceUrl, c.id);
  for (const [id, urls] of Object.entries(CAREERS_PAGES)) for (const u of urls) pages.set(u, id);
  await pool([...pages], 8, ([u, id]) => detect(id, u));
  await pool(CANDIDATES, 8, (c) => test(c.id, c.name, c.ats, c.slug));
}
main().then(() => process.exit(0));
