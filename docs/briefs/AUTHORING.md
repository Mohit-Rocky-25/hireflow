# HireFlow Build Briefs — Authoring & Maintenance Guide (v3)

This guide defines how to add, migrate, and verify project briefs under **HireFlow Brief Method v3** (`docs/briefs/STANDARD.md`).

---

## 1. Required Fields (Canonical v3 Schema)

Every brief in `src/data/suite/project-briefs.json` uses the canonical fields defined in `src/features/suite/briefs/briefCore.ts`:

- **Identity & placement:** `id`, `title`, `track` (canonical track id), `domain` (track display label), `tier` (`'foundation' | 'core' | 'signature'`), `difficulty`, `estimatedHours`, `prerequisiteBriefIds`
- **Problem & design:** `summary`, `whoItsFor`, `problemStatement`, `prerequisites`, `useCaseList`, `hardParts`, `architectureDetail` (`overview`, `components`, `dataFlow`), `techStack` (pinned versions), `milestones` (4–8 steps with `id` / `stepNumber`, `title`, `description`, `doneWhen`), `starterDirectory`
- **Evidence & trust (v3):**
  - `realWorldAnchor`: `{ system, howThisMirrorsIt, sources: SourceLink[] }` (2–4 live official links)
  - `conceptReferences`: `Array<{ concept, sources: SourceLink[] }>` (official references for hard parts)
  - `interviewConcepts`: `Array<{ concept, whereYouMeetIt }>` (4–6 concepts linked to milestone IDs)
  - `canonicalSkills`: 3–8 exact canonical names from `src/data/ats/skills-taxonomy.json`
  - `coveredSkills`: human-readable skill labels aligned with the project
  - `provenance`: `{ draftedWith, method: 'HireFlow Brief Method v3', gateResults: { G1..G6 }, lastChecked, humanReviews: [], referenceBuilds: [] }`
- **Honest proof:** `selfChecks` (observable outcomes run by the student), `suggestedTargets` (bounded with hardware baseline), `stretchGoals`, `recruiterSignalList`, `interviewTalkingPoints`, `portfolioBulletFormula` (blanks for measured numbers, no absolutes), `safetyNote`, `safetyLegal`, `lastReviewed`, `reviewBy`

Legacy duplicate fields (`useCases`, `recruiterSignal`, `problemItSolves`, `architecture`, `scaleTargets`, `verificationRubric`) are removed in v3.

---

## 2. Verification Workflow

After adding or editing any brief:

```powershell
# 1. Recompute live-role demand counts (never edit brief-demand.generated.json by hand)
npm run briefs:demand

# 2. Rebuild the lightweight list index
npm run briefs:index

# 3. Verify all brief source links return live 200 responses
npx tsx scripts/daily/run-daily-check.ts --briefs-only

# 4. Run linter and v3 quality gate
npm run briefs:lint
npm run briefs:gate -- --v3-strict

# 5. Run brief tests
npx vitest run --maxWorkers=1 tests/briefs/
```

Do **not** populate `provenance.humanReviews` unless a real named person reviewed the brief, and do **not** populate `provenance.referenceBuilds` unless a working public repo exists.

---

## 3. Daily Link Health Integration

Brief source links (`realWorldAnchor.sources` and `conceptReferences[].sources`) are checked automatically every morning by `.github/workflows/daily-data-check.yml` via `scripts/daily/run-daily-check.ts`, alongside opportunity and campus-program links.
