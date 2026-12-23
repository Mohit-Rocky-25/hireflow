// Writes src/data/suite/project-briefs.index.json: the fields the Build Briefs list, search, path
// view and bundle logic use, so that page loads ~1/5 of the full catalogue. Run after editing
// project-briefs.json:
//   npm run briefs:index
// tests/briefs/briefIndex.test.ts fails if the two files fall out of step.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BRIEF_LIST_FIELDS = [
  'id',
  'title',
  'domain',
  'track',
  'tier',
  'prerequisiteBriefIds',
  'estimatedHours',
  'difficulty',
  'coveredSkills',
  'canonicalSkills',
  'techStack',
  'problemStatement',
  'summary',
  'plainIntro',
  'portfolioBulletFormula',
  'realWorldAnchor',
  'provenance',
];

export function toIndex(briefs) {
  return briefs.map((b) => {
    const out = {};
    for (const k of BRIEF_LIST_FIELDS) {
      if (b[k] === undefined) continue;
      if (k === 'realWorldAnchor' && b[k]) {
        out.realWorldAnchor = {
          system: b[k].system,
          howThisMirrorsIt: b[k].howThisMirrorsIt,
          sources: (b[k].sources || []).map((s) => ({
            title: s.title,
            url: s.url,
            publisher: s.publisher,
            type: s.type,
            checkedAt: s.checkedAt,
            httpStatus: s.httpStatus,
          })),
        };
      } else if (k === 'provenance' && b[k]) {
        out.provenance = {
          draftedWith: b[k].draftedWith,
          method: b[k].method,
          gateResults: b[k].gateResults,
          lastChecked: b[k].lastChecked,
          humanReviews: b[k].humanReviews ?? [],
          referenceBuilds: b[k].referenceBuilds ?? [],
        };
      } else {
        out[k] = b[k];
      }
    }
    return out;
  });
}

/** Step titles of each brief, so a suggestion can say which step fits a job post without the full catalogue. */
export function toSteps(briefs) {
  return Object.fromEntries(briefs.map((b) => [b.id, (b.milestones || []).map((m) => m.title)]));
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const full = JSON.parse(readFileSync('src/data/suite/project-briefs.json', 'utf8'));
  writeFileSync('src/data/suite/project-briefs.index.json', JSON.stringify(toIndex(full)) + '\n');
  writeFileSync('src/data/suite/project-briefs.steps.json', JSON.stringify(toSteps(full)) + '\n');
  console.log(`Wrote ${full.length} brief summaries.`);
}
