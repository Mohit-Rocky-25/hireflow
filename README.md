<div align="center">

# HireFlow

**A free, evidence-first career platform for Indian engineering freshers.**

Check your resume against a real job post, see how you fit roles at 231 employers,
and get a ranked plan for what to fix, build and learn next. Every score points to a line in your own resume.

[**hireflowco.vercel.app**](https://hireflowco.vercel.app)

[![CI](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/ci.yml)
[![TalentLens verification](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/verify.yml/badge.svg)](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/verify.yml)
[![Market data sync](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/sync-market-data.yml/badge.svg)](https://github.com/Mohit-Rocky-25/HireFlow/actions/workflows/sync-market-data.yml)

![React 19](https://img.shields.io/badge/React-19-20232a?logo=react)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000?logo=vercel)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

## Why HireFlow exists

Most freshers are not rejected for lack of skill. They are rejected because their resume does not *show* the skill,
in the words the job uses, within the few seconds a screener spends on it. Commercial ATS checkers answer this with
an opaque number and keyword stuffing advice.

HireFlow takes the opposite position:

- **No score without proof.** Each requirement in a job post is matched to a quoted line from your resume, or marked missing.
- **Work beats a skills list.** A skill shown in a job or project bullet earns far more credit than a skill that is only listed.
- **AI can read, but cannot invent.** AI extraction is optional, and any quote it returns that is not in your resume is thrown away.
- **Honest labels.** The scoring model is marked *provisional* until it is calibrated against human screeners; unaudited company data says so.

## Product

| Tool | Route | What you get |
|---|---|---|
| **ATS Resume Roaster** | `/tools/resume-checker` | Fit score (0–100) with an A–D grade and a score range, a separate resume-quality score, eligibility checks, requirement-by-requirement evidence quoted from your resume, a ranked "Fix first" list and grounded rewrites. Export to PDF, DOCX or Markdown. |
| **TalentLens** | `/demo`, `/demo/company/:slug` | Your resume scored against 2,173 roles at 231 employers (live job-board openings, campus programs and representative role profiles) with the same V6 engine as the Roaster. |
| **Calculators** | `/tools/offer-calculator`, `/tools/cgpa-calculator` | Estimated take-home pay from any CTC, and the average needed to reach a CGPA cut-off. |
| **Career Path** | `/tools/career-path/*` | Company levels, role ladders, switch paths and a dream-job roadmap; pay figures are labelled by how well they are sourced. |
| **Build Briefs** | `/tools/build-briefs` | 164 portfolio project briefs, filterable by skill and matched to the gaps in your resume. |
| **Opportunities** | `/tools/credential-engine` | Certifications, hackathons, fellowships and programs with official links; closed windows are hidden by default. |
| **My Space** | `/portal` | Saved scans, job descriptions, resume versions and your plan, synced to your account. |

**Access model.** Browsing is open. Guests get two free Roaster scans; signing in with Google unlocks unlimited scans,
AI reading and TalentLens scoring. The server, not just the UI, enforces sign-in for AI.

The interface is built mobile-first as well as desktop-first: phones get an app-style shell with a bottom tab bar,
paged lists and sheet navigation, and the app installs as a PWA.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React 19 SPA)"]
    UI[Tools and pages] --> ENG[Deterministic engine<br/>parse, taxonomy, negation, quotes]
    ENG --> V6[V6 scorer<br/>evidence levels, Fit, grade]
    UI --> SYNC[Sync layer]
  end

  subgraph Vercel["Vercel"]
    STATIC[Static build + service worker]
    API["/api/ats/extract<br/>AI reading (serverless)"]
    LOG["/api/log-error"]
  end

  subgraph AI["AI providers (free tiers)"]
    G[Gemini] -.fallback.-> Q[Groq] -.-> C[Cerebras / Mistral / OpenRouter]
  end

  SYNC <--> SB[(Supabase<br/>Postgres + RLS + Storage)]
  UI -- "redacted text + Supabase JWT" --> API
  API --> AI
  API <--> R[(Upstash Redis<br/>per-account daily caps)]
  API -- "candidate quotes" --> LOCK{{Evidence lock}}
  LOCK --> V6
  GH[GitHub Actions] -- "job boards every 3 days" --> DATA[(Market data JSON)]
  DATA --> STATIC
```

### Scoring pipeline

1. **Parse.** PDF (pdf.js) and DOCX (Mammoth) are read in the browser into sections and lines.
2. **Tag the job post.** Each sentence becomes a *Required*, *Preferred*, *Duty*, *Eligibility* or *Context* requirement.
3. **Find evidence.** The rule engine maps 388 recognised skills (with aliases, OR groups and parent/child skills) to resume lines, handling negation ("no experience with…") and bare skill lists.
4. **Optional AI reading.** Server-side, after names, emails, phone numbers and links are replaced. The AI proposes quotes; it never sets a score.
5. **Evidence lock.** An AI quote counts only if it appears verbatim on a single resume line, the engine itself finds the skill in that line, and it is long enough to be meaningful. Anything else is dropped and reported.
6. **V6 score.** Each requirement gets an evidence level — work (1.0), project (0.75), listed (0.35), missing (0) — and Fit is the weighted average: Required 70%, Preferred 20%, Duties 10%. Listed-only credit is capped so a long skills list cannot inflate the score. Grades: A ≥ 75, B ≥ 55, C ≥ 35, otherwise D; a failed eligibility check forces D.

Model parameters live in one place (`V6_PARAMS`, model `6.0.0-start`) and change only with calibration results from
`scripts/v6/fit-params.ts` on a labelled set.

### Engine layers

| Layer | Path | Role |
|---|---|---|
| V6 | `src/features/ats/v6/` | The only live score shown for new scans |
| V5 evidence layer | `src/features/ats/engine/` | Parsing, taxonomy, negation, quote checks, AI merge; legacy numbers kept only for old saved scans |
| V5.1 | `src/features/ats/v51/` | Opt-in shadow diagnostics; never shown as the score |

## Engineering

- **Stack:** React 19, TypeScript 6, Vite 8, Tailwind CSS 4, Zustand, Zod, React Router 7; Supabase (Auth with Google, Postgres, private Storage); Vercel serverless functions; Upstash Redis.
- **Privacy by design:** resume parsing and scoring run in the browser. Only redacted text goes to the AI endpoint, and only for signed-in users. Every Postgres table has row-level security scoped to `auth.uid()`, and one RPC (`erase_my_data`) erases everything a user owns.
- **Security:** strict Content-Security-Policy and security headers (`vercel.json`), secret scanning, dependency audit, bundle scan for leaked keys and an AI red-team suite (`npm run security:check`). AI keys are server-only and never use the `VITE_` prefix.
- **Verification:** 440+ Vitest test files and 18 Playwright end-to-end specs, metamorphic and property tests on the scorer (removing a skill can never raise Fit), 420 TalentLens golden records, a "lying AI" suite for the evidence lock, and a claims linter that blocks overstated UI copy.
- **Live data:** GitHub Actions sync openings from official job boards every three days and rediscover employer boards monthly; catalogue counts in the UI are generated from the data, never typed by hand.
- **Performance:** route-level code splitting, a lazy-loaded data layer, a precached app shell and per-chunk bundle budgets enforced in CI.

## Repository layout

```
api/                  Vercel serverless functions (AI reading, error logging)
src/
  features/ats/       Roaster: V6 scorer, V5 evidence engine, report UI
  features/auth/      Google sign-in, guest allowance, sign-in gates
  features/…          landing, my-space, career-path, suite (briefs, credentials), dossier exports
  pages/              Route pages (TalentLens under pages/demo, tools, legal, methodology)
  pathways/           Offer calculator: tax and pay rules, engine, pages
  features/suggest/   Projects, certificates and open source picked for one job post and one resume
  server/             Server-side AI router, provider fallback, quotas, Supabase user check
  sync/               Supabase gateway and cloud sync
  data/               Catalogues and generated metadata
  designs/            Alternate design system (Spruce)
supabase/migrations/  Database schema, RLS policies and storage rules (source of truth)
tests/  e2e/          Vitest suites, goldens and fixtures; Playwright specs
scripts/              Data builds, verification, security and calibration tooling
config/  data/        Taxonomy and rule configs; research ledgers and calibration sets
docs/                 Current reference docs; history in docs/archive/
```

## Getting started

Requires Node 22.

```bash
git clone https://github.com/Mohit-Rocky-25/HireFlow.git
cd HireFlow
npm ci
cp .env.example .env.local   # fill in values; never commit them
npm run dev                  # http://localhost:5173
```

The app runs without any environment variables (sign-in and AI reading switch off). On Windows PowerShell 5.1, chain commands with `;` instead of `&&`.

### Environment variables

| Name | Scope | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | browser | Supabase project (publishable key; RLS protects data) |
| `VITE_PUBLIC_SITE_URL` | browser | Canonical site URL for OAuth redirects and share tags |
| `GEMINI_API_KEYS`, `GROQ_API_KEYS`, `CEREBRAS_API_KEYS`, `MISTRAL_API_KEYS`, `OPENROUTER_API_KEYS` | server | AI reading providers, tried in that order |
| `AI_VISITOR_SALT` | server | Required in production; salts the hashed daily-cap key |
| `AI_DAILY_LIMIT`, `AI_DAILY_LIMIT_PER_VISITOR` | server | AI usage caps |
| `AI_REQUIRE_SIGN_IN` | server | Defaults to on in production |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) | server | Shared caps across serverless instances |

Apply the database schema from `supabase/migrations/` in order.

## Quality gates

| Command | Checks |
|---|---|
| `npx tsc --noEmit` | Types |
| `npm run build` | Production build, service-worker precache and sitemap |
| `npx vitest run --maxWorkers=1` | Unit and integration tests (build first; some security tests read `dist/`) |
| `npx playwright test` | End-to-end tests on system Chrome |
| `npm run test:known-issues` | Known-issue regression suite |
| `npm run verify:talentlens` · `npm run golden:check` | TalentLens assertions and 420 golden records |
| `npm run security:check` | Secrets, dependency audit, bundle scan, AI red-team |
| `npm run check:claims` | No overstated claims in UI copy |
| `npm run check:bundle` | Bundle size budgets |
| `npm run data:meta:check` | Generated counts match the data |

CI runs the core pipeline on every push and pull request; the long TalentLens suite runs on `main` and on pull requests that touch scoring.

## TalentLens Verification

TalentLens has its own verification suite guarding score consistency, rewrite safety, evidence grounding, domain compatibility and output provenance. CI runs it in `.github/workflows/verify.yml`.

### Verification commands

- `npm run verify:talentlens` runs the end-to-end suite (`scripts/runVerify.ts`): deterministic assertions covering static claim audits, rewrite integrity, grounding of project matches, score-chain exactness, practice tracks and level normalisation. Output goes to `.verify/last-run.txt` with a SHA-256 provenance hash.
- `npm run golden:check` compares fresh engine output on 420 pairs (30 synthetic resumes × 14 pinned roles) with the checked-in records in `tests/goldens/talentlens/records/`, reports field-level diffs and exits non-zero on any difference.
- `npm run golden:update` writes proposed records to `tests/goldens/talentlens/pending/`; promoting them needs `--approve-diff "<reason>"`.
- `npm run verify:all` runs `tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run verify:talentlens` and `npm run golden:check` in sequence.

### Golden review and approval

The records manifest is `tests/goldens/talentlens/goldenManifest.json`. When an engine change alters outputs, candidates land in `pending/` with status `pending-human-review`; in CI `golden:check` is non-blocking while review is pending and blocking once approved. After a human review:

```bash
npm run golden:update -- --approve-diff "<reason>"
```

### Baseline metrics

Baseline metrics for regression deltas and attribution toggles live in `scripts/baselines/verifyBaseline.json`.

## Documentation

- [`docs/README.md`](docs/README.md) — index of current docs
- [`docs/AI_PIPELINE.md`](docs/AI_PIPELINE.md) — AI reading, providers, redaction and the evidence lock
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system architecture
- [`SECURITY.md`](SECURITY.md) — security model and how to report a vulnerability
- [`CHANGELOG.md`](CHANGELOG.md) — release history
- `/methodology` on the live site — the scoring method in plain language

## Status and roadmap

HireFlow is live and in soft launch. Next up:

- Calibrate V6 against labelled screener decisions and publish the results
- Error monitoring and uptime alerts
- Source-audit the remaining company statistics

## Author

Built by **Y. Mohit Sai** ([@Mohit-Rocky-25](https://github.com/Mohit-Rocky-25)), B.Tech, India.

## License

Released under the [MIT License](LICENSE). Company names and logos belong to their owners and are used only to identify employers; catalogue data comes from public sources listed in the app.
