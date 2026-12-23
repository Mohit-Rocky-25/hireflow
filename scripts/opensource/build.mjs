// Writes src/data/suite/open-source-projects.json from scripts/opensource/projects.txt.
// A project is kept only when its repository opens, it has had a commit in the last 6 months, and it
// has a contribution guide. Nothing is guessed: the commit date and the guide come from the repository.
//   npm run opensource:build
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const GUIDE = /^(?:\.github\/|docs\/|doc\/)?(?:contributing|contributing-docs|howto-contribute|hacking)(?:\.(?:md|rst|adoc|txt|html))?$/i;
const MAX_AGE_DAYS = 183;
const today = new Date().toISOString().slice(0, 10);
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', timeout: 90_000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6 }).trim();

const rows = readFileSync('scripts/opensource/projects.txt', 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
const out = [];
const dropped = [];
for (const row of rows) {
  const [repo, what, languages, skills, area] = row.split('|').map((x) => x.trim());
  const dir = mkdtempSync(path.join(tmpdir(), 'oss-'));
  try {
    git('clone', '-q', '--bare', '--depth', '1', '--filter=tree:0', `https://github.com/${repo}`, dir);
    const lastCommit = git('-C', dir, 'log', '-1', '--format=%cI').slice(0, 10);
    const names = git('-C', dir, 'ls-tree', '--name-only', 'HEAD').split('\n');
    const nested = ['.github', 'docs', 'doc'].filter((d) => names.includes(d)).flatMap((d) => git('-C', dir, 'ls-tree', '--name-only', 'HEAD', `${d}/`).split('\n'));
    const guide = [...names, ...nested].find((n) => GUIDE.test(n));
    const age = (Date.parse(today) - Date.parse(lastCommit)) / 86400000;
    if (!guide) { dropped.push(`${repo}: no contribution guide`); continue; }
    if (age > MAX_AGE_DAYS) { dropped.push(`${repo}: last commit ${lastCommit}`); continue; }
    out.push({ id: `oss-${repo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, repo, name: repo.split('/')[1], what, languages: list(languages), skills: list(skills), area, url: `https://github.com/${repo}`, guideUrl: `https://github.com/${repo}/blob/HEAD/${guide}`, lastCommit, checkedOn: today });
  } catch (e) {
    dropped.push(`${repo}: did not open (${String(e.stderr || e.message).trim().split('\n').pop().slice(0, 90)})`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
writeFileSync('src/data/suite/open-source-projects.json', JSON.stringify(out, null, 1) + '\n');
console.log(`Kept ${out.length} of ${rows.length}.`);
for (const d of dropped) console.log('  dropped', d);
