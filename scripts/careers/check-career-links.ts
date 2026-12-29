// Opens every careers link on the Career pages, the way a student would, and fails when one is dead.
// A site that answers but turns robots away (401, 403, 429) is there; a missing page or an unknown address is not.
import { LINK_ONLY } from '../../src/features/careers/directory';
import { buildCareers } from '../../src/features/careers/model';
import { LIVE_COMPANY_FILES } from '../../src/data/market/live-companies/manifest.generated';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TIMEOUT_MS = 25_000;
const TRIES = 2;
const PARALLEL = 12;

/** A link that ends on a homepage or an error page opened, but the careers page behind it is gone. */
function lostItsPage(asked: string, got: string): boolean {
  const [a, g] = [new URL(asked), new URL(got)];
  // A bot check: the site is there and is only turning robots away.
  if (/(?:^|\.)perfdrive\.com$/.test(g.hostname)) return false;
  if (/\/(?:error|404|not-found)\b/i.test(g.pathname)) return true;
  return a.pathname.length > 1 && g.pathname.length <= 1 && g.hash === '' && !/career|jobs?\b/i.test(g.hostname);
}

async function open(url: string): Promise<string> {
  let last = '';
  for (let i = 0; i < TRIES; i++) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': UA, Accept: 'text/html,*/*', 'Accept-Language': 'en-IN,en' } });
      await res.body?.cancel();
      if (res.status === 200 && lostItsPage(url, res.url)) return `LOST -> ${res.url}`;
      if (res.status < 500) return `${res.status}${res.url !== url ? ` -> ${res.url}` : ''}`;
      last = String(res.status);
    } catch (e) {
      const err = e as Error & { cause?: { code?: string } };
      last = err.cause?.code ?? err.name;
    }
  }
  return last;
}

const links = [
  ...LINK_ONLY.flatMap((c) => [{ who: c.id, url: c.url }, ...(c.campus ? [{ who: `${c.id} campus`, url: c.campus }] : [])]),
  ...buildCareers(LIVE_COMPANY_FILES).companies.map((c) => ({ who: `board ${c.id}`, url: c.jobsUrl })),
];
const DEAD = /^(404|410|ENOTFOUND|LOST)/;
let next = 0;
const rows: string[] = [];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  while (next < links.length) {
    const l = links[next++];
    rows.push(`${await open(l.url)}\t${l.who}\t${l.url}`);
  }
}));
rows.sort();
console.log(rows.join('\n'));
const dead = rows.filter((r) => DEAD.test(r));
console.log(`\n${links.length} links opened, ${dead.length} dead.`);
if (dead.length > 0) process.exit(1);
