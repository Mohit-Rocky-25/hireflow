// First-page bundle check: every JS file dist/index.html loads up front (entry, runtime and
// modulepreload chunks) must stay within the gzip budget and must not contain code that has to be
// lazy-loaded (Supabase client, PDF tooling, Portal, Inspector). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const distDir = path.resolve(process.cwd(), 'dist');
const htmlPath = path.join(distDir, 'index.html');
if (!fs.existsSync(htmlPath)) {
  console.error('Error: dist/index.html not found. Run npm run build first.');
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');
const firstPage = [...new Set([...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]))];
if (firstPage.length === 0) {
  console.error('Error: dist/index.html loads no JS from assets/.');
  process.exit(1);
}

/** First-page gzip budget: about 175 KB (fix plan, Phase 7), plus 5%. */
const BASELINE_GZIP = 175 * 1024;
const MAX_ALLOWED_GZIP = Math.floor(BASELINE_GZIP * 1.05);

const forbiddenMarkers = [
  { name: '@supabase/supabase-js', pattern: /\bcreateClient\(|GoTrueClient|supabase-js/ },
  { name: '@react-pdf', pattern: /@react-pdf/ },
  { name: 'PortalPage', pattern: /PortalPage/ },
  { name: 'HistoricalResumeInspector', pattern: /HistoricalResumeInspector/ },
];

let failed = false;
let totalGzip = 0;
for (const rel of firstPage) {
  const buf = fs.readFileSync(path.join(distDir, rel));
  const gz = zlib.gzipSync(buf).length;
  totalGzip += gz;
  console.log(`  ${rel.padEnd(48)} ${(buf.length / 1024).toFixed(1).padStart(8)} KB raw ${(gz / 1024).toFixed(1).padStart(8)} KB gzip`);
  const text = buf.toString('utf8');
  for (const m of forbiddenMarkers) {
    if (m.pattern.test(text)) {
      console.error(`FAIL: first-page chunk ${rel} contains ${m.name}; it must be lazy-loaded.`);
      failed = true;
    }
  }
}

console.log(`First-page JS: ${firstPage.length} files, ${(totalGzip / 1024).toFixed(1)} KB gzip (budget ${(MAX_ALLOWED_GZIP / 1024).toFixed(1)} KB)`);
if (totalGzip > MAX_ALLOWED_GZIP) {
  console.error(`FAIL: first-page JS gzip (${totalGzip}) exceeds the budget (${MAX_ALLOWED_GZIP}).`);
  failed = true;
}

if (failed) {
  process.exit(1);
} else {
  console.log('PASS: Bundle check passed successfully.');
}
