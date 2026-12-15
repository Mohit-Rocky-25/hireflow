# HireFlow

A free, candidate-side career platform for Indian B.Tech freshers: check a resume against a real job,
see where you fit at the companies you want, and plan what to build and learn next.

Live: https://hireflow-six-iota.vercel.app

## Tools

| Tool | Route | What it does |
|---|---|---|
| ATS Resume Roaster | `/tools/resume-checker` | Fit score (0–100), A–D grade and range, a separate Resume quality score, eligibility checks, requirement-by-requirement evidence quoted from your resume, Fix first, and rewrites. Exports to PDF, DOCX and Markdown. |
| TalentLens | `/demo`, `/demo/company/:slug` | Your resume against real roles at the companies in the catalogue (live job-board openings, campus programs and representative profiles), scored with the same V6 engine as the Roaster. |
| Pathways | `/tools/pathways` | Campus hiring programs: eligibility, rounds and dates, each linked to its official page. |
| Career Path | `/tools/career-path/*` | Company levels, role ladders, switch paths and a dream-job roadmap. Pay is shown by how well each figure is sourced. |
| Build Briefs | `/tools/build-briefs` | A fixed catalogue of portfolio project briefs, filterable by skill. |
| Opportunities | `/tools/credential-engine` | Courses, certifications, hackathons and programs with official links; closed windows are hidden by default. |
| My Space | `/portal` | Scans, saved job descriptions, resume versions and plan. Guests keep plans in this browser only; sign in with Google to keep them. |

Catalogue counts shown in the UI are generated from the data (`src/data/meta.generated.ts`, `npm run data:meta`).

## How scoring works

- **V6** (`src/features/ats/v6/`, parameters in `V6_PARAMS`, model `6.0.0-start`, not yet calibrated) is the only live score. Each requirement is rated work, project, listed, missing or contradicted. Fit is the weighted average credit (Required 0.70, Preferred 0.20, Duties 0.10). Grades: A ≥ 75, B ≥ 55, C ≥ 35, else D; a failed eligibility check forces D.
- **V5** (`src/features/ats/engine/`) is the evidence layer: parsing, taxonomy, negation, quote checks and the AI merge.
- **V5.1** (`src/features/ats/v51/`) is shadow-only and never shown as the score.
- **AI reading** is optional and server-side (`api/ats/extract.ts`, `src/server/ai/`). Name, email, phone and links are replaced before any text is sent. Providers: Google Gemini first, then Groq, Cerebras, Mistral and OpenRouter. Every AI quote is checked word for word against the resume; without AI the rule engine scores alone.

## Setup (Windows PowerShell or Linux/macOS)

Node 22 (CI uses 22.x).

```
git clone https://github.com/Mohit-Rocky-25/HireFlow.git
cd HireFlow
npm ci
npm run dev        # http://localhost:5173
```

PowerShell 5.1 chains commands with `;`, not `&&`.

### Environment variables (names only; values never go in the repo)

Copy `.env.example` to `.env.local`.

| Name | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | browser | Supabase project (anon/publishable key only; RLS protects data) |
| `VITE_PUBLIC_SITE_URL` | browser | canonical site URL for OAuth and share tags |
| `GEMINI_API_KEYS`, `GROQ_API_KEYS`, `CEREBRAS_API_KEYS`, `MISTRAL_API_KEYS`, `OPENROUTER_API_KEYS` | server only | AI reading; never prefix with `VITE_` |
| `AI_VISITOR_SALT` | server only | required in production for AI reading (salts the anonymous daily-cap key) |
| `AI_DAILY_LIMIT`, `AI_DAILY_LIMIT_PER_VISITOR` | server only | AI caps |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server only | optional shared caps across servers |

Database schema: `supabase/migrations/0001..0005` (0005 drops the unused tailoring tables and is not yet applied to the live project).

## Checks

| Command | What |
|---|---|
| `npx tsc --noEmit` | types |
| `npm run build` | production build (also writes the service worker precache and sitemap) |
| `npx vitest run --maxWorkers=1` | unit and integration tests (run `npm run build` first: some security tests read `dist/`) |
| `npm run test:known-issues` | known-issue regression suite |
| `npx playwright test` | end-to-end tests (system Chrome) |
| `npm run verify:talentlens` | TalentLens verification suite (47 assertions) |
| `npm run golden:check` | TalentLens goldens (420 records) |
| `npm run check:claims` | no overstated claims in UI copy |
| `npm run check:bundle`, `npm run bundle:check` | first-page size and per-chunk budgets |
| `npm run data:meta:check` | generated counts and config packs are current |

Test runs rewrite `docs/baseline.md`, `docs/baseline-scores.json`, `docs/pathways/fetch-log.jsonl` and `tests/fixtures/phase16_1/*`; revert that churn before committing.

## Data

- TalentLens catalogue: `src/pages/demo/talentLensData.ts` (curated), `src/data/market/live-companies/*.json` (synced every 3 days from official job boards by `.github/workflows/sync-market-data.yml`), campus programs in `src/careers-core/data/fresherPrograms.ts`.
- Trust is per role: "Sourced" only for a page-specific link; levels come from one closed set; hiring-process text copied onto many roles is dropped.

## Contributing

See `CLAUDE.md` for working rules (branches, commit style, verification) and `docs/claude-handover/` for history.

## TalentLens Verification

HireFlow maintains an automated verification suite guarding mathematical evaluation consistency, rewrite safety, evidence grounding, domain compatibility, and output provenance.

### Verification Commands

- `npm run verify:talentlens`: Executes the end-to-end TalentLens verification suite via `scripts/runVerify.ts`. Writes complete stdout to `.verify/last-run.txt` and computes a SHA-256 provenance hash. Guards 47 deterministic assertions including AST static claim audits, substring rewrite integrity, grounding of project closes, score chain exactness, practice track sequences, and level normalization.
- `npm run golden:check`: Compares fresh engine output on 420 evaluation pairs (30 synthetic resumes across 14 pinned roles) against checked-in golden records in `tests/goldens/talentlens/records/`. Reports field-level diffs and exits non-zero if discrepancies exist.
- `npm run golden:update`: Generates proposed golden records for all 420 pairs into `tests/goldens/talentlens/pending/`. Requires `--approve-diff "<reason>"` to promote pending goldens into `records/`.
- `npm run verify:all`: Executes the full local verification pipeline in sequence: `tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run verify:talentlens`, and `npm run golden:check`.

### Golden Review and Approval

The golden records manifest is tracked at `tests/goldens/talentlens/goldenManifest.json`. When engine changes alter golden outputs, fresh candidates are written to `tests/goldens/talentlens/pending/` with status `pending-human-review`. In CI, `golden:check` is non-blocking while review is pending, and blocking once approved. Approval requires explicit human review and execution of:
```bash
npm run golden:update -- --approve-diff "<reason>"
```
This updates `tests/goldens/talentlens/records/` and updates the manifest review status.

### Baseline Metrics

Historical baseline metrics against which regression deltas and attribution toggles are measured are stored at `scripts/baselines/verifyBaseline.json`.

