/**
 * JD corpus collector (runs on GitHub Actions; not part of the app bundle).
 *
 * Sources: the official public job-board APIs companies use to publish their openings
 *   Greenhouse  https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true
 *   Lever       https://api.lever.co/v0/postings/{slug}?mode=json
 *   Ashby       https://api.ashbyhq.com/posting-api/job-board/{slug}
 * No scraping of job portals. Requests are sequential and rate-limited. The text is used only as a
 * private evaluation corpus: the workflow encrypts it before anything is committed (the repo is public).
 *
 * Output (in OUT_DIR): corpus.jsonl (plain text, encrypted by the workflow), stats.json (counts only).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { classifyRoleFamily } from '../../src/config/roleFamilies';

const OUT_DIR = process.env.OUT_DIR || path.resolve('out');
const SLUG_LIMIT = Number(process.env.SLUG_LIMIT || 0); // >0 only for quick local dry runs
const DELAY_MS = Number(process.env.DELAY_MS || 250);
const MAX_PER_COMPANY_FAMILY = Number(process.env.MAX_PER_COMPANY_FAMILY || 6);
const MAX_PER_FAMILY = Number(process.env.MAX_PER_FAMILY || 80);
const MAX_TOTAL = Number(process.env.MAX_TOTAL || 2500);
const MIN_TEXT_CHARS = 400;
const USER_AGENT = 'HireFlow-research-collector/1.0 (+https://github.com/Mohit-Rocky-25/hireflow)';

const INDIA_LOCATION =
  /\b(?:india|bengaluru|bangalore|mumbai|navi\s+mumbai|pune|hyderabad|chennai|gurugram|gurgaon|noida|new\s+delhi|delhi|ncr|kolkata|ahmedabad|jaipur|kochi|cochin|thiruvananthapuram|trivandrum|coimbatore|indore|chandigarh|mohali|bhubaneswar|vadodara|surat|nagpur|mysuru|mysore|mangaluru|vizag|visakhapatnam|goa)\b/i;

interface CorpusRecord {
  id: string;
  source: 'greenhouse' | 'lever' | 'ashby';
  company: string;
  title: string;
  location: string;
  family: string;
  familyGroup: string;
  url: string;
  postedAt: string | null;
  text: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', bull: '•' };
function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** HTML -> readable text that keeps headings, bullets and paragraph breaks (what the JD parser relies on). */
export function htmlToText(html: string): string {
  let s = decodeEntities(html || ''); // Greenhouse content arrives entity-escaped
  s = s
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*li[^>]*>/gi, '\n- ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|h[1-6]|ul|ol|li|tr|section)\s*>/gi, '\n')
    .replace(/<\s*h[1-6][^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  return s
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fromGreenhouse(slug: string) {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
  if (!data || !Array.isArray(data.jobs)) return null;
  return data.jobs.map((j: any) => ({
    title: String(j.title || ''),
    location: String(j.location?.name || ''),
    url: String(j.absolute_url || ''),
    postedAt: j.updated_at || null,
    text: htmlToText(String(j.content || '')),
  }));
}

async function fromLever(slug: string) {
  const data = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
  if (!Array.isArray(data)) return null;
  return data.map((j: any) => {
    const lists = Array.isArray(j.lists)
      ? j.lists.map((l: any) => `${l.text || ''}:\n${htmlToText(String(l.content || ''))}`).join('\n\n')
      : '';
    const locations = [j.categories?.location, ...(j.categories?.allLocations || [])].filter(Boolean).join(' | ');
    return {
      title: String(j.text || ''),
      location: locations,
      url: String(j.hostedUrl || ''),
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      text: [j.descriptionPlain || htmlToText(String(j.description || '')), lists, j.additionalPlain || ''].filter(Boolean).join('\n\n').trim(),
    };
  });
}

async function fromAshby(slug: string) {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  if (!data || !Array.isArray(data.jobs)) return null;
  return data.jobs.map((j: any) => {
    const secondary = Array.isArray(j.secondaryLocations) ? j.secondaryLocations.map((l: any) => l.location || '').join(' | ') : '';
    const address = [j.address?.postalAddress?.addressLocality, j.address?.postalAddress?.addressCountry].filter(Boolean).join(', ');
    return {
      title: String(j.title || ''),
      location: [j.location, secondary, address].filter(Boolean).join(' | '),
      url: String(j.jobUrl || ''),
      postedAt: j.publishedAt || null,
      text: j.descriptionPlain ? String(j.descriptionPlain).trim() : htmlToText(String(j.descriptionHtml || '')),
    };
  });
}

const FETCHERS = { greenhouse: fromGreenhouse, lever: fromLever, ashby: fromAshby } as const;

async function main() {
  const companies = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'companies.json'), 'utf8')) as Record<string, string[]>;
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const records: CorpusRecord[] = [];
  const seen = new Set<string>();
  const perFamily = new Map<string, number>();
  const perCompanyFamily = new Map<string, number>();
  const boardsFound: Array<{ source: string; slug: string; postings: number; india: number; kept: number }> = [];
  let unclassified = 0;

  for (const source of Object.keys(FETCHERS) as Array<keyof typeof FETCHERS>) {
    const allSlugs = Array.from(new Set(companies[source] || []));
    const slugs = SLUG_LIMIT > 0 ? allSlugs.slice(0, SLUG_LIMIT) : allSlugs;
    for (const slug of slugs) {
      if (records.length >= MAX_TOTAL) break;
      const postings = await FETCHERS[source](slug);
      await sleep(DELAY_MS);
      if (!postings) continue;
      let india = 0;
      let kept = 0;
      for (const p of postings) {
        if (!INDIA_LOCATION.test(p.location)) continue;
        india++;
        if (p.text.length < MIN_TEXT_CHARS) continue;
        const fam = classifyRoleFamily(p.title);
        if (!fam) {
          unclassified++;
          continue;
        }
        const dedupeKey = crypto
          .createHash('sha256')
          .update(`${slug}|${p.title.toLowerCase()}|${p.text.slice(0, 400).toLowerCase().replace(/\s+/g, ' ')}`)
          .digest('hex');
        if (seen.has(dedupeKey)) continue;
        const cfKey = `${source}:${slug}:${fam.id}`;
        if ((perCompanyFamily.get(cfKey) || 0) >= MAX_PER_COMPANY_FAMILY) continue;
        if ((perFamily.get(fam.id) || 0) >= MAX_PER_FAMILY) continue;
        seen.add(dedupeKey);
        perCompanyFamily.set(cfKey, (perCompanyFamily.get(cfKey) || 0) + 1);
        perFamily.set(fam.id, (perFamily.get(fam.id) || 0) + 1);
        records.push({
          id: dedupeKey.slice(0, 16),
          source,
          company: slug,
          title: p.title,
          location: p.location,
          family: fam.id,
          familyGroup: fam.group,
          url: p.url,
          postedAt: p.postedAt,
          text: p.text,
        });
        kept++;
        if (records.length >= MAX_TOTAL) break;
      }
      boardsFound.push({ source, slug, postings: postings.length, india, kept });
      console.log(`${source}/${slug}: ${postings.length} postings, ${india} in India, kept ${kept}`);
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'corpus.jsonl'), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const stats = {
    collectedAt: new Date().toISOString(),
    total: records.length,
    unclassifiedIndiaPostings: unclassified,
    byFamily: Object.fromEntries([...perFamily.entries()].sort((a, b) => b[1] - a[1])),
    bySource: records.reduce<Record<string, number>>((acc, r) => ((acc[r.source] = (acc[r.source] || 0) + 1), acc), {}),
    boardsFound,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'stats.json'), JSON.stringify(stats, null, 2) + '\n');
  console.log(`\nKept ${records.length} JDs across ${perFamily.size} families from ${boardsFound.length} boards.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
