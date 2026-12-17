// Writes the proposals from the daily check (date-proposals.json) into
// src/features/suite/credentials/data/dailyUpdates.json, and writes the pull request
// text to date-proposals.md. Used only on the proposal branch; the owner merges the PR.

import fs from 'node:fs';
import path from 'node:path';
import type { DateProposal } from './dailyCore';

const ROOT = process.cwd();
const IN = path.join(ROOT, process.argv[2] ?? 'date-proposals.json');
const UPDATES = path.join(ROOT, 'src/features/suite/credentials/data/dailyUpdates.json');

const proposals = JSON.parse(fs.readFileSync(IN, 'utf8')) as DateProposal[];
const updates = JSON.parse(fs.readFileSync(UPDATES, 'utf8')) as { windows: Record<string, Omit<DateProposal, 'id' | 'name'>> };

for (const p of proposals) {
  const { id, name: _name, ...rest } = p;
  updates.windows[id] = rest;
}
updates.windows = Object.fromEntries(Object.entries(updates.windows).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(UPDATES, `${JSON.stringify(updates, null, 2)}\n`);

const body = [
  'The daily check found new dates on these official pages. Each quote is copied from the page, and every date below is written in its quote (checked by `scripts/daily/dailyCore.ts`).',
  '',
  'Please open each link and confirm before merging. Merging updates the dates on the site.',
  '',
  ...proposals.flatMap((p) => [
    `### ${p.name}`,
    `- New window: **${p.label}** (opens ${p.opens ?? 'not stated'}, closes ${p.closes ?? 'not stated'})`,
    `- Quote: "${p.quote}"`,
    `- Page: ${p.source}`,
    '',
  ]),
].join('\n');
fs.writeFileSync(path.join(ROOT, 'date-proposals.md'), body);
console.log(`Applied ${proposals.length} proposal(s).`);
