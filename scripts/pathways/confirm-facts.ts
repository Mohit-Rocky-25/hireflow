// ============================================================
// Pathways fact confirmation job. Runs on GitHub Actions (internet + GEMINI_API_KEY):
//   npx tsx scripts/pathways/confirm-facts.ts
//
// 1. Fetches every page in docs/pathways/sources.json, live. The real HTTP status of each
//    fetch is logged to docs/pathways/evidence/fetch-log.real.jsonl.
// 2. Gives Gemini the fetched text and asks, WITHOUT showing HireFlow's values, what the page
//    states for each fact, with a short word-for-word quote.
// 3. Confirms a fact only if that quote is on the fetched page and states HireFlow's value
//    (scripts/pathways/confirmCore.ts). Everything else stays "not verified".
// 4. Writes src/pathways/facts/confirmations.generated.json and a report for review.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { htmlToText } from '../daily/dailyCore';
import { DEFAULT_GEMINI_MODEL } from '../../src/server/ai/providers';
import { IDENTITY_FIELDS, judgeFinding, MAX_QUOTE_WORDS, type AiFinding, type PageText, type RowConfirmation, type RowValue } from './confirmCore';

const ROOT = process.cwd();
const LEDGER_DIR = path.join(ROOT, 'docs', 'pathways', 'ledger');
const SOURCES = path.join(ROOT, 'docs', 'pathways', 'sources.json');
const OUT_JSON = path.join(ROOT, 'src', 'pathways', 'facts', 'confirmations.generated.json');
const FETCH_LOG = path.join(ROOT, 'docs', 'pathways', 'evidence', 'fetch-log.real.jsonl');
const REPORT = path.join(ROOT, 'pathways-confirm-report.md');
const CACHE_DIR = path.join(ROOT, '.evidence-cache');

const UA = 'HireFlowFactCheck/1.0 (+https://hireflowco.vercel.app; checks public career and government pages)';
const TIMEOUT_MS = 25_000;
const MAX_PAGE_CHARS = 40_000;
const today = new Date().toISOString().slice(0, 10);

interface LedgerRow {
  rowId: string;
  subjectId: string;
  field: string;
  value: RowValue;
}

/** What each field means, so the AI can look for it without being told HireFlow's value. */
const FIELD_HELP: Record<string, string> = {
  'eligibility.cgpaMin': 'minimum CGPA required',
  'eligibility.cgpaScale': 'the scale the CGPA is out of (e.g. 10)',
  'eligibility.percentAggregateMin': 'minimum aggregate percentage in the degree',
  'eligibility.percent10Min': 'minimum percentage in Class 10',
  'eligibility.percent12Min': 'minimum percentage in Class 12',
  'eligibility.maxActiveBacklogs': 'maximum active (uncleared) backlogs allowed',
  'eligibility.backlogHistoryRule': 'rule about past backlogs',
  'eligibility.maxGapMonths': 'maximum allowed gap in education',
  'eligibility.branches': 'eligible branches or streams',
  'eligibility.degrees': 'eligible degrees',
  'eligibility.batchYears': 'eligible year(s) of passing / batches',
  'stage.name': 'a stage of the selection process',
  bondMonths: 'service agreement or bond duration',
  bondAmount: 'service agreement or bond amount in rupees',
  stipend: 'stipend or pay during training',
  'tax.standardDeduction': 'standard deduction for salaried people under the new tax regime',
  'tax.rebate87A.threshold': 'income up to which the section 87A rebate applies under the new regime',
  'tax.rebate87A.maxRebate': 'maximum section 87A rebate under the new regime',
  'tax.cessRate': 'health and education cess rate',
  'epf.employeeRate': 'employee EPF contribution rate',
  'epf.wageCeiling': 'EPF wage ceiling per month',
  'labour.wageDefinition.minRatio': "share of total pay that 'wages' must be at least (wage definition under the labour codes)",
  'labour.wageDefinition.gratuityDays': "days' wages paid as gratuity for each completed year",
  'labour.wageDefinition.gratuityDivisor': 'number of days the monthly wage is divided by for gratuity',
  'labour.wageDefinition.gratuityVestingYears': 'years of continuous service needed for gratuity',
};

function helpFor(field: string): string {
  if (FIELD_HELP[field]) return FIELD_HELP[field];
  const slab = field.match(/^tax\.newRegime\.slab(\d)(Max|Rate)$/);
  if (slab) return slab[2] === 'Max' ? `upper limit of income slab ${slab[1]} under the new tax regime` : `tax rate for income slab ${slab[1]} under the new tax regime`;
  return field;
}

function readLedger(): LedgerRow[] {
  const rows: LedgerRow[] = [];
  for (const f of fs.readdirSync(LEDGER_DIR).filter((x) => x.endsWith('.json'))) {
    rows.push(...(JSON.parse(fs.readFileSync(path.join(LEDGER_DIR, f), 'utf8')) as LedgerRow[]));
  }
  return rows;
}

// ── Fetching ──────────────────────────────────────────────────

interface FetchResult {
  url: string;
  status?: number;
  error?: string;
  text?: string;
}

async function pdfToText(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, disableFontFace: true }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, 60); i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    parts.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
  }
  return parts.join('\n');
}

async function fetchPage(url: string): Promise<FetchResult> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': UA, Accept: 'text/html,application/pdf;q=0.9,*/*;q=0.5', 'Accept-Language': 'en-IN,en;q=0.9' },
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { url, status: res.status };
    }
    const type = res.headers.get('content-type') ?? '';
    let text: string;
    if (/pdf/i.test(type) || /\.pdf($|\?)/i.test(url)) text = await pdfToText(await res.arrayBuffer());
    else text = htmlToText(await res.text());
    return { url, status: res.status, text: text.slice(0, MAX_PAGE_CHARS) };
  } catch (e) {
    const err = e as { name?: string; message?: string; cause?: { code?: string } };
    return { url, error: err.cause?.code ?? err.name ?? err.message ?? 'ERROR' };
  }
}

// ── Gemini ────────────────────────────────────────────────────

async function askGemini(subjectId: string, rows: LedgerRow[], pages: PageText[]): Promise<AiFinding[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const facts = rows.map((r) => `- ${r.rowId}: ${helpFor(r.field)}${r.field === 'stage.name' ? ' (list each stage the page names)' : ''}`).join('\n');
  const pageBlock = pages.map((p, i) => `[PAGE ${i + 1}] ${p.url}\n${p.text}`).join('\n\n');
  const prompt = [
    `You are checking facts about "${subjectId}" against official pages. Today is ${today}.`,
    'For each fact id below, say whether the pages state it. If they do, copy the shortest sentence or phrase that states it, word for word',
    `(at most ${MAX_QUOTE_WORDS - 5} words, no ellipses, no changes), give the page number, and write the value as the page states it.`,
    'If the pages do not state it, set stated=false. Never infer, estimate or use outside knowledge.',
    '',
    'Facts:',
    facts,
    '',
    pageBlock,
  ].join('\n');
  const schema = {
    type: 'OBJECT',
    properties: {
      results: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            rowId: { type: 'STRING' },
            stated: { type: 'BOOLEAN' },
            page: { type: 'INTEGER', nullable: true },
            quote: { type: 'STRING', nullable: true },
            value: { type: 'STRING', nullable: true },
          },
          required: ['rowId', 'stated'],
        },
      },
    },
    required: ['results'],
  };
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(120_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: schema },
      }),
    });
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 15_000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '{"results":[]}';
    return (JSON.parse(raw) as { results: AiFinding[] }).results;
  }
  throw new Error('Gemini unavailable after retries');
}

// ── Main ──────────────────────────────────────────────────────

async function main() {
  const sources = JSON.parse(fs.readFileSync(SOURCES, 'utf8')) as Record<string, string[] | string>;
  const ledger = readLedger();
  const subjects = [...new Set(ledger.map((r) => r.subjectId))].sort();
  fs.mkdirSync(path.dirname(FETCH_LOG), { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const fetched = new Map<string, FetchResult>();
  const rowsOut: Record<string, RowConfirmation & { checkedOn: string }> = {};
  const report: string[] = [`# Pathways fact confirmation (${today})`, '', 'A fact is confirmed only when its quote is on the live official page and states the same value. Nothing here was assumed.', ''];
  let aiErrors = 0;

  for (const subjectId of subjects) {
    const urls = Array.isArray(sources[subjectId]) ? (sources[subjectId] as string[]) : [];
    const pages: PageText[] = [];
    for (const url of urls) {
      if (!fetched.has(url)) {
        const r = await fetchPage(url);
        fetched.set(url, r);
        fs.appendFileSync(FETCH_LOG, JSON.stringify({ url, subjectId, httpStatus: r.status ?? null, error: r.error ?? null, chars: r.text?.length ?? 0, timestamp: new Date().toISOString() }) + '\n');
        if (r.text) fs.writeFileSync(path.join(CACHE_DIR, `${Buffer.from(url).toString('base64url').slice(0, 120)}.txt`), r.text);
        await new Promise((res) => setTimeout(res, 1500));
      }
      const r = fetched.get(url)!;
      if (r.text && r.text.length > 200) pages.push({ url, text: r.text });
    }

    const rows = ledger.filter((r) => r.subjectId === subjectId);
    const factRows = rows.filter((r) => !IDENTITY_FIELDS.has(r.field));
    for (const r of rows.filter((x) => IDENTITY_FIELDS.has(x.field))) rowsOut[r.rowId] = { status: 'skipped', checkedOn: today };

    let findings: AiFinding[] = [];
    if (pages.length && factRows.length) {
      try {
        findings = await askGemini(subjectId, factRows, pages);
      } catch (e) {
        aiErrors++;
        console.warn(`${subjectId}: ${(e as Error).message}`);
      }
    }
    // Stay under the free Gemini rate limit.
    if (pages.length && factRows.length) await new Promise((res) => setTimeout(res, 6000));
    const byId = new Map(findings.map((f) => [f.rowId, f]));
    const counts: Record<string, number> = {};
    for (const r of factRows) {
      const c = judgeFinding(r.value, byId.get(r.rowId), pages);
      rowsOut[r.rowId] = { ...c, checkedOn: today };
      counts[c.status] = (counts[c.status] ?? 0) + 1;
    }

    const pageLine = urls.map((u) => {
      const f = fetched.get(u)!;
      return `${f.text ? 'loaded' : f.status ? `HTTP ${f.status}` : f.error} ${u}`;
    });
    report.push(`## ${subjectId}`, '', `Pages: ${pageLine.join(' · ') || 'none listed'}`, '', `Facts: ${Object.entries(counts).map(([k, v]) => `${v} ${k.replace('_', ' ')}`).join(', ') || 'none'}`, '');
    for (const r of factRows) {
      const c = rowsOut[r.rowId];
      if (c.status === 'confirmed') report.push(`- ✅ \`${r.field}\` = ${JSON.stringify(r.value)}: "${c.quote}" (${c.url})`);
      else if (c.status === 'differs') report.push(`- ⚠️ \`${r.field}\`: HireFlow has ${JSON.stringify(r.value)}, page says "${c.quote}" (${c.url})`);
    }
    report.push('');
  }

  const out = {
    generatedAt: new Date().toISOString(),
    model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    rows: rowsOut,
  };
  fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 2) + '\n');

  const all = Object.values(rowsOut);
  const tally = (s: string) => all.filter((r) => r.status === s).length;
  report.splice(3, 0, `**Totals:** ${tally('confirmed')} confirmed, ${tally('differs')} differ from the page, ${tally('not_stated')} not stated on the pages, ${tally('page_unavailable')} with no page that loaded, ${tally('skipped')} names/links skipped.${aiErrors ? ` AI errors for ${aiErrors} subject(s).` : ''}`, '');
  fs.writeFileSync(REPORT, report.join('\n') + '\n');
  console.log(report.slice(0, 5).join('\n'));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
