// Writes src/data/suite/project-briefs.index.json: the fields the Build Briefs list, search and bundle
// logic use, so that page loads ~1/8 of the full catalogue. Run after editing project-briefs.json:
//   npm run briefs:index
// tests/briefs/briefIndex.test.ts fails if the two files fall out of step.
import { readFileSync, writeFileSync } from 'node:fs';

export const BRIEF_LIST_FIELDS = [
  'id', 'title', 'domain', 'estimatedHours', 'difficulty', 'coveredSkills', 'techStack',
  'problemStatement', 'summary', 'scaleTargets', 'portfolioBulletFormula',
];

export function toIndex(briefs) {
  return briefs.map((b) => Object.fromEntries(BRIEF_LIST_FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const full = JSON.parse(readFileSync('src/data/suite/project-briefs.json', 'utf8'));
  writeFileSync('src/data/suite/project-briefs.index.json', JSON.stringify(toIndex(full)) + '\n');
  console.log(`Wrote ${full.length} brief summaries.`);
}
