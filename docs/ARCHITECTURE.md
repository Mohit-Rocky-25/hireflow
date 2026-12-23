# HireFlow architecture

HireFlow is a single-page React application served as static files from Vercel, with two small serverless
functions and a Supabase backend. Everything that scores a resume runs in the browser; the server only
reads text with AI (optional) and stores data for signed-in users.

## Runtime components

| Component | Where | Responsibility |
|---|---|---|
| SPA | `src/`, built by Vite | All tools, parsing, scoring, exports, offline shell |
| AI reading | `api/ats/extract.ts`, `src/server/` | Verifies the Supabase session, enforces daily caps, routes the prompt across free AI providers, verifies quotes |
| Error log | `api/log-error.ts` | Writes short, scrubbed client error lines to the Vercel function log |
| Database | Supabase Postgres, `supabase/migrations/` | User data, every table under row-level security on `auth.uid()` |
| File storage | Supabase Storage (private bucket) | Uploaded resumes, per-user folders |
| Shared caps | Upstash Redis | Per-account AI counters and provider cool-downs across function instances |
| Data jobs | `.github/workflows/sync-market-data.yml`, `discover-job-boards.yml` | Refresh live openings every 3 days; rediscover employer job boards monthly |

## Source layout

| Path | Contents |
|---|---|
| `src/App.tsx` | Routes, lazy page loading, app-wide sign-in sheet and phone tab bar |
| `src/features/ats/` | ATS Resume Roaster: `v6/` (live scorer), `engine/` (V5 evidence layer), `v51/` (shadow), report components |
| `src/features/auth/` | Google sign-in, guest allowance (`src/config/guestAccess.ts`), sign-in gates |
| `src/features/landing/`, `my-space/`, `career-path/`, `suite/`, `dossier/` | Landing page, saved work, career tools, briefs and opportunities, PDF/DOCX/Markdown exports |
| `src/pages/` | Route pages; TalentLens lives under `pages/demo/` |
| `src/pathways/` | Offer calculator: tax and pay rules, engine, pages |
| `src/features/suggest/` | Projects, certificates and open source for one job post and one resume; reads the V6 requirements, never changes a score |
| `src/careers-core/` | Company and role catalogue schema, registry and derivations |
| `src/server/` | AI provider router, quotas, Supabase user verification (imported by `api/`) |
| `src/sync/` | Supabase gateway, cloud sync, account erasure |
| `src/lib/` | Parsers, security helpers, Supabase client, PWA, theme |
| `src/data/` | Catalogues and generated metadata (`meta.generated.ts`) |
| `src/designs/spruce/` | Alternate design system and its page variants |
| `src/config/` | Tunable values (AI pipeline, guest access, precache); no magic numbers in code |

## Scoring flow

```
resume file ──► parse (pdf.js / Mammoth) ──► sections + lines
job post    ──► tag sentences: Required / Preferred / Duty / Eligibility / Context
                    │
                    ▼
        V5 evidence layer: taxonomy (517 skills), aliases, OR groups,
        negation, bare-list detection, quote checks
                    │            ▲
                    │            └── optional AI reading ──► checked in V6 (aiRows.ts)
                    ▼
        V6: evidence level per requirement → Fit, grade, range, Fix first
```

The AI reading (`src/features/ats/v6/aiRows.ts`) may raise a row shown in other words, or add a requirement the
skill list does not know. Its quote must be verbatim in the resume, a tool must be named, and AI-read rows are
always marked unsure. See [`AI_PIPELINE.md`](AI_PIPELINE.md).

V6 parameters live in `V6_PARAMS` (`src/features/ats/v6/params.ts`). They change only with calibration
results from `scripts/v6/fit-params.ts` or explicit owner approval.

## Access and data

- Guests can browse everything and run two Roaster scans; their work stays in this browser only.
- Signing in (Google via Supabase Auth) enables unlimited scans, AI reading, TalentLens scoring and sync.
- The AI endpoint rejects requests without a valid Supabase access token in production (`AI_REQUIRE_SIGN_IN`).
- Daily AI caps are keyed by a salted hash of the user id and the date; the id itself is not stored.
- `erase_my_data()` deletes every row the user owns; the client also removes their Storage objects.

## Build and delivery

- `npm run build` produces the static site, injects the service-worker precache (shell chunks only) and writes the sitemap.
- Vercel serves `dist/` with a strict CSP and security headers (`vercel.json`); every pull request gets a preview deployment.
- CI (`.github/workflows/ci.yml`) runs secret scanning, type checks, data checks, the build and tests on every push and pull request. `verify.yml` runs the TalentLens suite on `main` and on pull requests that touch scoring.
