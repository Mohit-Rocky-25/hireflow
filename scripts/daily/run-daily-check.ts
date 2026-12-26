// ============================================================
// Daily data check (run by .github/workflows/daily-data-check.yml, or by hand:
// `npx tsx scripts/daily/run-daily-check.ts`).
//
// 1. Opens every link HireFlow shows for opportunities and campus programs and
//    records the ones that fail in src/data/linkHealth.generated.json.
// 2. Watches the dated text on each opportunity's official page
//    (data/daily/page-snapshots.json) and lists the pages whose dates changed.
// 3. With GEMINI_API_KEY set, asks Gemini to read changed pages of opportunities
//    that have no open or upcoming dates and propose the next cycle's dates.
//    A proposal is kept only if its quote is on the page and every date is written
//    in the quote. Kept proposals go to date-proposals.json; the workflow opens a
//    pull request from them. Nothing here changes dates on the live site by itself.
// 4. Writes daily-report.md for the workflow to post.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { ALL_OPPORTUNITIES } from '../../src/features/suite/credentials/data/opportunitiesData';
import { PLATFORM_FRESHER_PROGRAMS } from '../../src/careers-core/data/fresherPrograms';
import { computeOpportunityWindows } from '../../src/features/suite/credentials/engine/timelineEngine';
import { SKILL_CARDS } from '../../src/features/ats/knowledge/cards';
import { DEFAULT_GEMINI_MODEL } from '../../src/server/ai/providers';
import {
  dateLines,
  fingerprint,
  htmlToText,
  mayPass,
  mergeLinkProblems,
  newLines,
  rejectProposal,
  type DateProposal,
  type FetchOutcome,
  type LinkProblem,
} from './dailyCore';

const ROOT = process.cwd();
const LINK_HEALTH_FILE = path.join(ROOT, 'src/data/linkHealth.generated.json');
const SNAPSHOT_FILE = path.join(ROOT, 'data/daily/page-snapshots.json');
const REPORT_FILE = path.join(ROOT, 'daily-report.md');
const PROPOSALS_FILE = path.join(ROOT, 'date-proposals.json');

const UA = 'HireFlowDailyCheck/1.0 (+https://hireflowco.vercel.app; checks that public links still work)';
const TIMEOUT_MS = 20_000;
const HOST_GAP_MS = 900; // one request at a time per site, with a pause between them
const PARALLEL_HOSTS = 8;
const MAX_BODY = 1_500_000;
const MAX_AI_PAGES = 25; // keeps the daily run inside the free Gemini tier
const MAX_FAIL_SHARE = 0.3; // above this, today's run is treated as a network problem

const today = new Date().toISOString().slice(0, 10);
const thisYear = Number(today.slice(0, 4));

interface Snapshot { hash: string; lines: string[]; checkedOn: string }
interface LinkHealthFile { checkedOn: string | null; checked: number; problems: Record<string, LinkProblem> }

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

const isHttp = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\//i.test(u);

// ── What to check ─────────────────────────────────────────────

const linkOwners = new Map<string, Set<string>>(); // url -> names that show it
const watch = new Map<string, { id: string; name: string; needsDates: boolean }[]>(); // page url -> opportunities

function addLink(url: unknown, owner: string) {
  if (!isHttp(url)) return;
  const u = url.trim();
  if (!linkOwners.has(u)) linkOwners.set(u, new Set());
  linkOwners.get(u)!.add(owner);
}

for (const o of ALL_OPPORTUNITIES) {
  const portal = o.directPortalUrl || o.officialUrl;
  for (const u of [o.officialUrl, o.directPortalUrl, o.syllabusUrl, o.sourceUrl, ...(o.richDetails?.sources ?? []).map((s) => s.url)]) addLink(u, o.name);
  if (isHttp(portal)) {
    const needsDates = !computeOpportunityWindows(o, today).some((w) => ['open_now', 'closing_soon', 'upcoming'].includes(w.status));
    const list = watch.get(portal.trim()) ?? [];
    list.push({ id: o.id, name: o.name, needsDates });
    watch.set(portal.trim(), list);
  }
}
// Campus programs shown on company pages (careers-core, 60 programs): their cited source pages.
for (const p of PLATFORM_FRESHER_PROGRAMS) {
  for (const src of p.provenance?.sources ?? []) addLink(src.url, `Company campus program: ${p.programName}`);
}
for (const card of SKILL_CARDS.values()) {
  for (const s of card.steps) if (s.read) addLink(s.read.url, `Skill card: ${card.id}`);
  addLink(card.openSource.url, `Skill card open source: ${card.id}`);
}
const BRIEFS_PATH = path.join(ROOT, 'src/data/suite/project-briefs.json');
const BRIEFS_ONLY = process.argv.includes('--briefs-only');
const briefLinkOwners = new Map<string, Set<string>>();

function addBriefLink(url: unknown, owner: string) {
  if (!isHttp(url)) return;
  const u = url.trim();
  if (!briefLinkOwners.has(u)) briefLinkOwners.set(u, new Set());
  briefLinkOwners.get(u)!.add(owner);
  addLink(u, owner);
}

if (fs.existsSync(BRIEFS_PATH)) {
  const briefs = readJson<Array<{
    id: string;
    realWorldAnchor?: { sources?: Array<{ url?: string }> };
    conceptReferences?: Array<{ sources?: Array<{ url?: string }> }>;
    similarProjects?: Array<{ url?: string }>;
  }>>(BRIEFS_PATH, []);
  for (const b of briefs) {
    for (const s of b.realWorldAnchor?.sources ?? []) addBriefLink(s.url, `Brief anchor: ${b.id}`);
    for (const ref of b.conceptReferences ?? []) {
      for (const s of ref.sources ?? []) addBriefLink(s.url, `Brief ref: ${b.id}`);
    }
    for (const p of b.similarProjects ?? []) addBriefLink(p.url, `Brief similar project: ${b.id}`);
  }
}

/** Skill card links are checked as strictly: a plan that opens a dead page is worse than no link. */
for (const card of SKILL_CARDS.values()) {
  for (const step of card.steps) if (step.read) addBriefLink(step.read.url, `Skill card: ${card.id}`);
  addBriefLink(card.openSource.url, `Skill card open source: ${card.id}`);
}

/** Waits before asking an unsure brief link again: long enough for a short outage to pass. */
const BRIEF_RECHECK_SECONDS = [30, 90, 180];

// ── Fetching ──────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchOne(url: string, wantBody: boolean): Promise<FetchOutcome & { text?: string; finalUrl?: string }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'en-IN,en;q=0.9' },
      });
      let text: string | undefined;
      if (wantBody && res.ok && /html|text/i.test(res.headers.get('content-type') ?? '')) {
        text = (await res.text()).slice(0, MAX_BODY);
      } else {
        await res.body?.cancel().catch(() => {});
      }
      // Rate limited: wait and ask once more before reporting a failure.
      if (res.status === 429 && attempt === 0) {
        await sleep(8000);
        continue;
      }
      return { status: res.status, text, finalUrl: res.url };
    } catch (e) {
      const err = e as { code?: string; name?: string; cause?: { code?: string } };
      const code = err.cause?.code ?? err.code ?? err.name ?? 'ERROR';
      if (attempt === 0 && !/ENOTFOUND|EAI_NONAME/.test(code)) {
        await sleep(2000);
        continue;
      }
      return { errorCode: code };
    }
  }
  return { errorCode: 'ERROR' };
}

async function fetchAll(urls: string[], bodyFor: Set<string>) {
  const byHost = new Map<string, string[]>();
  for (const u of urls) {
    let host = 'invalid';
    try { host = new URL(u).host; } catch { /* counted as broken below */ }
    byHost.set(host, [...(byHost.get(host) ?? []), u]);
  }
  const outcomes: Record<string, FetchOutcome> = {};
  const bodies = new Map<string, string>();
  const hosts = [...byHost.keys()];
  let next = 0;
  async function worker() {
    while (next < hosts.length) {
      const host = hosts[next++];
      for (const u of byHost.get(host)!) {
        if (host === 'invalid') { outcomes[u] = { errorCode: 'ERR_INVALID_URL' }; continue; }
        const r = await fetchOne(u, bodyFor.has(u));
        outcomes[u] = { status: r.status, errorCode: r.errorCode };
        if (r.text) bodies.set(u, r.text);
        await sleep(HOST_GAP_MS);
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_HOSTS }, worker));
  return { outcomes, bodies };
}

// ── Gemini (optional) ─────────────────────────────────────────

async function proposeDates(name: string, url: string, lines: string[]): Promise<Omit<DateProposal, 'id' | 'name' | 'source' | 'foundOn'> | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const excerpt = lines.join('\n').slice(0, 6000);
  const prompt = [
    `Today is ${today}. Below are the dated lines from the official page of "${name}" (${url}).`,
    'Find the application or registration window for the NEXT cycle that has not ended yet.',
    'Copy one sentence or line from the text, word for word, as "quote"; the dates you return must be written in that quote.',
    'Return found=false if the text does not state such dates. Never guess or infer a date.',
    '',
    excerpt,
  ].join('\n');
  const schema = {
    type: 'OBJECT',
    properties: {
      found: { type: 'BOOLEAN' },
      label: { type: 'STRING', description: 'Short plain label, e.g. "GSoC 2027 contributor applications 15–30 Mar 2027"' },
      opens: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD or null' },
      closes: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD or null' },
      quote: { type: 'STRING' },
    },
    required: ['found', 'label', 'quote'],
  };
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(45_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: schema },
      }),
    });
    if (!res.ok) {
      console.warn(`Gemini ${res.status} for ${name}`);
      return null;
    }
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    const out = JSON.parse(raw) as { found: boolean; label: string; opens?: string | null; closes?: string | null; quote: string };
    if (!out.found) return null;
    return { label: out.label, opens: out.opens || null, closes: out.closes || null, quote: out.quote };
  } catch (e) {
    console.warn(`Gemini failed for ${name}: ${(e as Error).message}`);
    return null;
  }
}

/** Whether Google accepts the key (a model lookup, which costs no tokens). */
async function geminiKeyStatus(): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return 'off (add a GEMINI_API_KEY repository secret to turn on)';
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, {
      signal: AbortSignal.timeout(20_000),
      headers: { 'x-goog-api-key': key },
    });
    if (res.ok) return `on (Gemini key works, model ${model})`;
    return `**the Gemini key was rejected (HTTP ${res.status})**. Check or replace the GEMINI_API_KEY secret; no dates can be drafted until then`;
  } catch (e) {
    return `could not reach Gemini today (${(e as Error).name})`;
  }
}

// ── Run ───────────────────────────────────────────────────────

async function main() {
  if (BRIEFS_ONLY) {
    const urls = [...briefLinkOwners.keys()];
    console.log(`Strict brief link check: ${urls.length} unique brief source URLs.`);
    let failed = 0;
    /** No answer or a server error (5xx): often a bad moment, so these are asked again before they count. */
    let unsure: string[] = [];
    const byHost = new Map<string, string[]>();
    for (const u of urls) {
      let host = 'invalid';
      try { host = new URL(u).host; } catch { /* handled below */ }
      byHost.set(host, [...(byHost.get(host) ?? []), u]);
    }
    const hosts = [...byHost.keys()];
    let next = 0;
    async function checkBriefLink(u: string): Promise<'settled' | 'unsure'> {
      const r = await fetchOne(u, false);
      const okStatus = r.status !== undefined && r.status >= 200 && r.status < 400;
      const reqHost = new URL(u).hostname.replace(/^www\./, '');
      const finalHost = r.finalUrl ? new URL(r.finalUrl).hostname.replace(/^www\./, '') : reqHost;
      const sameDomain = finalHost === reqHost || finalHost.endsWith(`.${reqHost}`) || reqHost.endsWith(`.${finalHost}`);
      // One machine-readable line per URL, so a reviewer (or a script) can record each link's real status.
      console.log(`BRIEF_LINK_RESULT ${JSON.stringify({ url: u, status: r.status ?? null, finalUrl: r.finalUrl ?? null, ok: okStatus && sameDomain })}`);
      if (r.status === 429) {
        // The site answered but asked us to slow down: it is up, so warn instead of calling it broken.
        console.warn(`RATE-LIMITED 429 ${u} (not counted as broken; re-check later)`);
        return 'settled';
      }
      if (okStatus && sameDomain) return 'settled';
      if (mayPass(r.status)) {
        console.warn(`UNSURE ${r.status ?? r.errorCode} ${u}`);
        return 'unsure';
      }
      failed++;
      console.error(`FAIL ${r.status ?? r.errorCode} ${u}${!sameDomain ? ` -> ${r.finalUrl}` : ''} (${[...(briefLinkOwners.get(u) ?? [])].join(', ')})`);
      return 'settled';
    }
    async function briefWorker() {
      while (next < hosts.length) {
        const host = hosts[next++];
        for (const u of byHost.get(host)!) {
          if (host === 'invalid') { failed++; console.error(`FAIL invalid URL: ${u}`); continue; }
          if ((await checkBriefLink(u)) === 'unsure') unsure.push(u);
          await sleep(250);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(12, Math.max(1, hosts.length)) }, briefWorker));
    for (const seconds of BRIEF_RECHECK_SECONDS) {
      if (!unsure.length) break;
      console.log(`Asking ${unsure.length} unsure link(s) again in ${seconds} s.`);
      await sleep(seconds * 1000);
      const again = unsure;
      unsure = [];
      for (const u of again) if ((await checkBriefLink(u)) === 'unsure') unsure.push(u);
    }
    for (const u of unsure) {
      failed++;
      console.error(`FAIL no good answer in ${BRIEF_RECHECK_SECONDS.length + 1} rounds ${u} (${[...(briefLinkOwners.get(u) ?? [])].join(', ')})`);
    }
    console.log(`Brief link check done: ${urls.length - failed}/${urls.length} live, ${failed} failed.`);
    process.exit(failed > 0 ? 1 : 0);
  }

  const urls = [...linkOwners.keys()];
  console.log(`Checking ${urls.length} links; watching ${watch.size} official pages.`);
  const { outcomes, bodies } = await fetchAll(urls, new Set(watch.keys()));

  // 1. Link health
  const prevHealth = readJson<LinkHealthFile>(LINK_HEALTH_FILE, { checkedOn: null, checked: 0, problems: {} });
  const merged = mergeLinkProblems(prevHealth.problems ?? {}, outcomes, today);
  // If most links fail at once, the checker's own network is the problem, not the sites:
  // keep yesterday's results so a network outage never marks links broken on the site.
  const failedNow = Object.values(merged).filter((p) => p.state === 'broken' || p.state === 'error').length;
  const unreliable = urls.length > 20 && failedNow / urls.length > MAX_FAIL_SHARE;
  const problems = unreliable ? (prevHealth.problems ?? {}) : merged;
  if (!unreliable) writeJson(LINK_HEALTH_FILE, { checkedOn: today, checked: urls.length, problems });

  // 2. Page watch
  const prevSnaps = readJson<Record<string, Snapshot>>(SNAPSHOT_FILE, {});
  const firstRun = Object.keys(prevSnaps).length === 0;
  const snaps: Record<string, Snapshot> = {};
  const changed: { url: string; owners: { id: string; name: string; needsDates: boolean }[]; added: string[]; text: string; lines: string[] }[] = [];
  let thin = 0;
  for (const [url, owners] of watch) {
    const body = bodies.get(url);
    if (!body) {
      if (prevSnaps[url]) snaps[url] = prevSnaps[url]; // keep the last good reading
      continue;
    }
    const text = htmlToText(body);
    const lines = dateLines(text, thisYear);
    if (lines.length === 0) thin++;
    const hash = fingerprint(lines);
    snaps[url] = { hash, lines: lines.slice(0, 40), checkedOn: today };
    const prev = prevSnaps[url];
    if (prev && prev.hash !== hash) {
      const added = newLines(prev.lines, lines, thisYear);
      if (added.length) changed.push({ url, owners, added, text, lines });
    }
  }
  writeJson(SNAPSHOT_FILE, Object.fromEntries(Object.entries(snaps).sort(([a], [b]) => a.localeCompare(b))));

  // 3. Proposals for pages that changed and belong to opportunities without current dates
  const proposals: DateProposal[] = [];
  const rejected: string[] = [];
  const keyStatus = await geminiKeyStatus();
  const aiOn = keyStatus.startsWith('on');
  if (aiOn) {
    for (const c of changed.filter((x) => x.owners.some((o) => o.needsDates)).slice(0, MAX_AI_PAGES)) {
      const owner = c.owners.find((o) => o.needsDates)!;
      const draft = await proposeDates(owner.name, c.url, c.lines);
      if (!draft) continue;
      for (const o of c.owners.filter((x) => x.needsDates)) {
        const p: DateProposal = { id: o.id, name: o.name, source: c.url, foundOn: today, ...draft };
        const why = rejectProposal(p, c.text, today);
        if (why) rejected.push(`${o.name}: ${why}`);
        else proposals.push(p);
      }
      await sleep(4500); // free-tier pacing
    }
  }
  if (proposals.length) writeJson(PROPOSALS_FILE, proposals);
  else if (fs.existsSync(PROPOSALS_FILE)) fs.rmSync(PROPOSALS_FILE);

  // 4. Report
  const counts = { ok: 0, broken: 0, blocked: 0, error: 0 };
  for (const u of urls) {
    const p = merged[u];
    if (!p) counts.ok++;
    else counts[p.state]++;
  }
  const confirmedBroken = Object.entries(problems).filter(([, p]) => p.state === 'broken' && p.failCount >= 2);
  const newlyBroken = Object.entries(problems).filter(([, p]) => p.state === 'broken' && p.failCount === 1);
  const ownersOf = (u: string) => [...(linkOwners.get(u) ?? [])].slice(0, 3).join(', ');

  const md: string[] = [];
  md.push(`## Daily data check: ${today}`, '');
  if (unreliable) {
    md.push(`> **Today's link results were not saved:** ${failedNow} of ${urls.length} links failed at once, which points to a network problem on GitHub's side. Yesterday's results stay in place.`, '');
  }
  md.push(`**Links:** ${urls.length} checked, ${counts.ok} working, ${counts.broken} broken, ${counts.blocked} blocked our checker (not necessarily broken), ${counts.error} timed out or errored.`);
  md.push(`**Official pages watched:** ${watch.size}. ${firstRun ? 'First run: saved today\'s dated text as the baseline, so changes show from tomorrow.' : `${changed.length} changed their dates since the last check.`} ${thin} have no readable dates (pages built by scripts, or no dates published).`);
  md.push(`**Gemini:** ${keyStatus}.`);
  md.push(`**Date proposals:** ${aiOn ? `${proposals.length} passed the checks${rejected.length ? `, ${rejected.length} rejected` : ''}.` : 'none (Gemini is not available).'}`, '');
  if (confirmedBroken.length) {
    md.push('### Broken two days running (the site now shows a note on these)');
    for (const [u, p] of confirmedBroken) md.push(`- ${u} (${p.httpStatus ?? 'domain not found'}, since ${p.firstFailedOn}): ${ownersOf(u)}`);
    md.push('');
  }
  if (newlyBroken.length) {
    md.push('### Broken today for the first time');
    for (const [u, p] of newlyBroken) md.push(`- ${u} (${p.httpStatus ?? 'domain not found'}): ${ownersOf(u)}`);
    md.push('');
  }
  if (changed.length) {
    md.push('### Official pages with new dated text');
    for (const c of changed) {
      md.push(`- **${c.owners.map((o) => o.name).join(' / ')}**${c.owners.some((o) => o.needsDates) ? ' (no current dates on HireFlow)' : ''}: ${c.url}`);
      for (const l of c.added) md.push(`  - "${l}"`);
    }
    md.push('');
  }
  if (rejected.length) {
    md.push('### Proposals rejected by the checks');
    for (const r of rejected) md.push(`- ${r}`);
    md.push('');
  }
  fs.writeFileSync(REPORT_FILE, `${md.join('\n')}\n`);
  console.log(md.slice(0, 4).join('\n'));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
