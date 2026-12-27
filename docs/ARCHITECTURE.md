# HireFlow architecture

HireFlow is a single-page React application served as static files from Vercel, with two small serverless
functions and a Supabase backend. Everything that scores a resume runs in the browser; the server only
reads text with AI and stores data for signed-in users.

## Runtime components

| Component | Where | Responsibility |
|---|---|---|
| SPA | `src/`, built by Vite | All tools, parsing, scoring, exports, offline shell |
| AI reading | `api/ats/extract.ts`, `src/server/` | Verifies the Supabase session, enforces daily caps, routes the prompt across free AI providers, verifies quotes |
| Error log | `api/log-error.ts` | Writes short, scrubbed client error lines to the Vercel function log |
| Database | Supabase Postgres, `supabase/migrations/` | User data, every table under row-level security on `auth.uid()` |
| File storage | Supabase Storage (private bucket) | Uploaded resumes, per-user folders |
| Shared caps | Upstash Redis | Per-account AI counters and provider cool-downs across function instances |
| Data jobs | `.github/workflows/sync-market-data.yml`, `daily-data-check.yml`, `discover-job-boards.yml` | Every day: refresh live openings, check links and watch official pages for dates. Every week: look for new employer job boards |

## Source layout

| Path | Contents |
|---|---|
| `src/App.tsx` | Routes, lazy page loading, app-wide sign-in sheet and phone tab bar |
| `src/features/ats/` | ATS Resume Roaster: `v6/` (the live hireflow@2027 scorer), `engine/` (reading and evidence), `v51/` (internal experiment, never shown), report components. Folder names keep the internal model numbers; people only ever see `HIREFLOW_VERSION` (`src/config/release.ts`) |
| `src/features/auth/` | Google sign-in and sign-in gates (what needs an account: `src/config/guestAccess.ts`) |
| `src/features/landing/`, `my-space/`, `career-path/`, `suite/`, `dossier/` | Landing page, saved work, career tools, briefs and opportunities, PDF/DOCX/Markdown exports |
| `src/pages/` | Route pages; TalentLens lives under `pages/demo/` |
| `src/pathways/` | Offer calculator: tax and pay rules, engine, pages |
| `src/features/suggest/` | Projects, certificates and open source for one job post and one resume; reads the scored requirements, never changes a score |
| `src/careers-core/` | Company and role catalogue schema, registry and derivations |
| `src/server/` | AI provider router, quotas, Supabase user verification (imported by `api/`) |
| `src/sync/` | Supabase gateway, cloud sync, account erasure |
| `src/lib/` | Parsers, security helpers, Supabase client, PWA, theme |
| `src/data/` | Catalogues and generated metadata (`meta.generated.ts`) |
| `src/features/mobile/` | App-style layout for phones |
| `src/config/` | Tunable values (AI pipeline, sign-in gates, experience rules, precache); no magic numbers in code |

## Scoring flow

```
resume file ──► parse (pdf.js / Mammoth) ──► sections + lines
job post    ──► tag sentences: Required / Preferred / Duty / Eligibility / Context
                    │
                    ▼
        Evidence layer: skill list, spellings, OR groups,
        negation, bare-list detection, quote checks
                    │            ▲
                    │            └── optional AI reading ──► checked by the rules (aiRows.ts)
                    ▼
        hireflow@2027: evidence level per requirement → Fit, grade, range, Fix first
```

The AI reading (`src/features/ats/v6/aiRows.ts`) may raise a row shown in other words, or add a requirement the
skill list does not know. Its quote must be verbatim in the resume, a tool must be named, and AI-read rows are
labelled "read by AI" and counted cautiously in the score range. On a computer science job a skill counts only when the
resume names it. On other jobs a line that may show a skill without naming it becomes a Yes / No question, and the answer
updates the score. TalentLens uses the same scorer, the same report and the same downloads. See [`AI_PIPELINE.md`](AI_PIPELINE.md).

The parameters live in `V6_PARAMS` (`src/features/ats/v6/params.ts`). They change only with calibration
results from `scripts/v6/fit-params.ts` or explicit owner approval.

## Access and data

- Browsing is open: landing page, companies, roles, briefs, opportunities, career paths and calculators need no account.
- Resume scans, TalentLens scoring, AI reading and saving need a Google sign-in (Supabase Auth). There are no guest scans.
- The AI endpoint rejects requests without a valid Supabase access token in production (`AI_REQUIRE_SIGN_IN`).
- Daily AI caps are keyed by a salted hash of the user id and the date; the id itself is not stored.
- `erase_my_data()` deletes every row the user owns; the client also removes their Storage objects.

## Build and delivery

- `npm run build` produces the static site, injects the service-worker precache (shell chunks only) and writes the sitemap.
- Vercel serves `dist/` with a strict CSP and security headers (`vercel.json`); every pull request gets a preview deployment.
- CI (`.github/workflows/ci.yml`) runs secret scanning, type checks, data checks, the build and tests on every push and pull request. `verify.yml` runs the TalentLens suite on `main` and on pull requests that touch scoring.
