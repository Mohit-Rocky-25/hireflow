<div align="center">

# HireFlow

**An evidence-first resume checker and career platform for India's students and early-career professionals.**

Check a resume against a real job post, see how it fits roles at specific employers,
and get a ranked plan for what to fix, build and learn next. Every verdict points to a line in the resume itself.

[**Open HireFlow**](https://hireflowco.vercel.app) &nbsp;·&nbsp; [Scoring method](https://hireflowco.vercel.app/methodology) &nbsp;·&nbsp; [Architecture](docs/ARCHITECTURE.md) &nbsp;·&nbsp; [Changelog](CHANGELOG.md)

[![CI](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/ci.yml)
[![TalentLens verification](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/verify.yml)
[![Market data sync](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/sync-market-data.yml/badge.svg?branch=main)](https://github.com/Mohit-Rocky-25/hireflow/actions/workflows/sync-market-data.yml)
![Version: hireflow@2027](https://img.shields.io/badge/version-hireflow%402027-d4ff00.svg)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<img src="docs/images/landing.webp" alt="HireFlow landing page with an example resume scan" width="100%">

</div>

## Contents

- [Overview](#overview)
- [What is inside](#what-is-inside)
- [How scoring works](#how-scoring-works)
- [Where AI fits](#where-ai-fits)
- [Architecture](#architecture)
- [Engineering](#engineering)
- [Getting started](#getting-started)
- [Quality gates](#quality-gates)
- [TalentLens Verification](#talentlens-verification)
- [Repository layout](#repository-layout)
- [Documentation](#documentation)
- [Limits and roadmap](#limits-and-roadmap)
- [Contact](#contact)

## Overview

Many early-career resumes fall short on proof, not skill: the work was done, but the resume does not show it in
the words the job uses. Most resume checkers answer with an unexplained number and advice to add keywords.

HireFlow is built on four rules instead:

| Rule | In practice |
|---|---|
| **No score without proof** | Each requirement in a job post is matched to a quoted line from the resume, or reported as not found. |
| **Work counts more than a skills list** | A skill used in a job or project earns far more credit than one that is only listed. |
| **Nothing is invented** | Rewrites use the person's own facts. Anything only they know is left as a question. |
| **AI reads, rules decide** | AI points at lines and suggests wording. Fixed rules check every quote and give the score. |

### The platform in numbers

| Employers | Roles | Live openings | Skills recognised | Project briefs | Opportunities |
|:---:|:---:|:---:|:---:|:---:|:---:|
| 282 | 2,987 | 1,336 | 2,395 | 220 | 202 |

<sub>Snapshot of 27 December 2026. Openings refresh daily, so current figures live in
[`src/data/meta.generated.ts`](src/data/meta.generated.ts), which is generated from the data and checked in CI.</sub>

## What is inside

| Tool | What it does |
|---|---|
| **[ATS Resume Roaster](https://hireflowco.vercel.app/tools/resume-checker)** (coming soon) | Scores a resume against any job post: a Fit score with a grade and range, a separate Resume quality score, eligibility checks, a quoted line for each requirement, a "Fix first" order and rewrites of weak lines. A post that names too little to judge is marked "Not scored", with the reason. Downloads as PDF, Word and Markdown. |
| **[TalentLens](https://hireflowco.vercel.app/demo)** (coming soon) | Scores your resume against roles at specific employers with the same rules and the same report. Roles come from live job boards, campus programs and typical role profiles. |
| **[Build Briefs](https://hireflowco.vercel.app/tools/build-briefs)** | Portfolio projects across 17 engineering tracks, with milestones, self-checks and a resume line. Each brief must pass [six publication gates](https://hireflowco.vercel.app/tools/build-briefs/method). |
| **[Opportunities](https://hireflowco.vercel.app/tools/credential-engine)** | Certifications, competitions, open-source programs and fellowships with official links, filtered by skill, role and cost in INR. |
| **[Careers](https://hireflowco.vercel.app/tools/career-path)** | Open tech jobs in India read from the companies’ own job pages: who is hiring, what each role and level asks for, and the way in for freshers. |
| **[Offer](https://hireflowco.vercel.app/tools/offer-calculator) and [CGPA](https://hireflowco.vercel.app/tools/cgpa-calculator) calculators** | Estimated monthly take-home from a CTC, a two-offer comparison, and the average needed to reach a cut-off. |
| **My Space** | A signed-in workspace for scans, saved job posts, resume versions and the action plan, synced across devices. |

The tools are connected. A gap found in a scan leads to projects, certifications and open-source work chosen for that
job post and that resume, which can be saved to the plan and checked again with a new scan.

**Access.** Browsing is open to everyone. Scanning a resume, scoring a role, AI reading and saving work need a free
Google sign-in. A wrong result or an outdated company page can be reported by email from the page itself. On phones, HireFlow uses an app-style layout with a bottom tab bar and can be installed as a PWA.

<table>
  <tr>
    <td width="50%"><img src="docs/images/build-briefs.webp" alt="Build Briefs: project catalogue with tracks, filters and job demand"></td>
    <td width="50%"><img src="docs/images/career-path.webp" alt="Careers: open jobs, companies, roles and fresher hiring"></td>
  </tr>
  <tr>
    <td align="center"><sub>Build Briefs</sub></td>
    <td align="center"><sub>Careers</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/scoring.webp" alt="How scoring works: groups, evidence levels and credits"></td>
    <td width="50%" align="center"><img src="docs/images/phone-report.webp" alt="A resume report on a phone: Fit score 88, Grade A" width="280"></td>
  </tr>
  <tr>
    <td align="center"><sub>How scoring works</sub></td>
    <td align="center"><sub>A report on a phone</sub></td>
  </tr>
</table>

## How scoring works

The current rules are **hireflow@2027**. The resume checker, TalentLens and every download use the same ones.

<img src="docs/images/sample-report.webp" alt="Sample report: requirements with quoted evidence and a rewrite" width="640">

<sub>A shortened sample for a fictional candidate, scored by the real engine.</sub>

1. **Read.** PDF, Word and text resumes are read in the browser into sections and lines.
2. **Understand the job.** The post is split into Required, Preferred and Duties. Eligibility is checked separately, and company background is not scored.
3. **Find the proof.** Each skill is matched to a resume line that names it, in any common spelling. "Any one of" lists and lists of examples take the best one shown, "or similar" also accepts another tool of the same kind, and lines such as "no experience with" earn nothing. On a computer science job a skill counts only when it is named; the one exception is JSON and HTTP, which REST API work shows as listed.
4. **Give each skill a level.** Where and how it is shown decides the credit.
5. **Score.** Fit is the weighted result: Required 70%, Preferred up to 20%, Duties up to 10%. Neither a nice-to-have nor a duty ever weighs more than a required skill.

| Evidence | Credit | Credit on fresher roles |
|---|:---:|:---:|
| Shown at work | up to 1.00 | up to 1.00 |
| Shown in a project, by depth of the work | 0.60 to 0.90 | 0.55 to 0.95 |
| Named, but not what was done with it ("Worked on ...") | up to 0.60 | up to 0.60 |
| Only listed | 0.35 | 0.40 |
| Being learned | 0.15 | 0.15 |
| A certificate the post asks for, passed | 1.00 | 1.00 |
| Not found | 0 | 0 |

**Grades:** A from 75, B from 55, C from 35, D below that. A failed eligibility check sets the grade to D; a gap in
years does so only when it is large and certain, and is otherwise shown beside the score.

Four safeguards keep the score honest:

- **Keyword stuffing does not pay.** Credit for listed-only skills is capped, and capped harder when a long list has no work behind it.
- **Percentages are not required.** The engine looks for what was done, how, at what scale, how it was checked and what came of it. "Improved by 50%" with nothing behind it earns nothing.
- **Unclear lines become a question.** Outside computer science, a line that may show a skill without naming it becomes a Yes / No question, and the answer updates the score.
- **No score is better than a wrong one.** A tech job that names no skill or only one, or a post that could not be read well enough, is marked "Not scored", with the reason.

Every value is shown on the [How scoring works](https://hireflowco.vercel.app/methodology) page, which reads it from
[the scoring parameters](src/features/ats/v6/params.ts). The values are **provisional** until they are checked against
decisions by human screeners. Scans saved before 11 December 2026 keep the score from the older rules.

## Where AI fits

AI reads every Resume Roaster check, and a TalentLens role when the person asks for it: 5 AI scans a day for each account,
shared by both tools. When AI is busy or the limit is used up, the check stops and offers the choice to try again or run on
the rules alone. AI never gives the score.

| AI may | AI may not |
|---|---|
| Point to a line that shows a skill in different words | Use a quote that is not in the resume, word for word |
| Add a requirement the skill list does not know | Credit a tool the resume never names |
| Suggest clearer wording for weak lines | Add a tool, number or claim the person did not write |
| | Lower or remove anything the rules found |

Names, emails, phone numbers and links are removed in the browser and again on the server before any text is sent.
Requests go to Google Gemini's free tier. The router can also rotate keys and fall back to other free providers when their
keys are set. Details are in [`docs/AI_PIPELINE.md`](docs/AI_PIPELINE.md).

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React single-page app"]
    UI["Tools and pages"] --> EV["Evidence layer<br/>parse, match, check quotes"]
    EV --> SCORE["hireflow@2027 scorer<br/>Fit, grade, quality"]
    SCORE --> UI
    UI <--> SYNC["Cloud sync"]
  end

  subgraph Server["Vercel serverless"]
    API["AI reading endpoint<br/>sign-in, redaction, limits"]
  end

  UI -- "redacted text" --> API
  API --> ROUTER["Free AI provider<br/>Gemini by default"]
  API -- "checked quotes" --> SCORE
  API <--> REDIS[("Upstash Redis<br/>usage limits")]
  SYNC <--> DB[("Supabase<br/>Auth, Postgres, Storage")]
  BOARDS["Employer job boards"] --> GHA["GitHub Actions<br/>daily sync and checks"]
  GHA --> DATA["Versioned catalogue data"]
  DATA --> UI
```

Scoring runs entirely in the browser. The server only handles AI reading and error logs; Supabase stores what signed-in
users save.

| Layer | Technology |
|---|---|
| Interface | React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 7, Motion |
| State and validation | Zustand, Zod |
| Documents | pdf.js, Mammoth, pdf-lib, docx |
| Backend | Supabase (Google sign-in, Postgres, private Storage), Vercel Functions, Upstash Redis |
| Testing | Vitest, Playwright, axe |
| Automation | GitHub Actions |

## Engineering

**Verification.** The suite has more than 520 test files and 4,700 tests, plus 22 Playwright specs. It includes property
and metamorphic tests on scoring, 420 golden records for TalentLens (30 synthetic resumes against 14 fixed roles), and
tests that feed the engine false AI output to confirm it is rejected. The rules are also tried on real public job posts
and resumes, which are never stored in this repository.

**Privacy.** Resumes are read and scored on the user's device. Row-level security limits every user table to its owner,
uploaded files sit in a private bucket, and one database function erases everything an account owns.

**Security.** The site ships a strict Content Security Policy and security headers. AI keys exist only on the server. A
pre-commit hook scans for secrets, and `npm run security:check` adds a dependency audit, a bundle scan and AI red-team tests.
See [`SECURITY.md`](SECURITY.md).

**Data that stays current.** Every morning, GitHub Actions sync openings from public employer job boards (including
Greenhouse, Lever, Workday, SmartRecruiters, Ashby and Oracle), check opportunity links and watch official pages for
new dates. A weekly job looks for new boards. Proposed date changes reach the site only after a reviewed pull request.

**Performance.** Pages load as separate chunks, the app shell is cached for offline use, and `npm run check:bundle`
holds the first page to a fixed JavaScript budget.

## Getting started

**Requirements:** Node.js 22 and npm.

```bash
git clone https://github.com/Mohit-Rocky-25/hireflow.git
cd hireflow
npm ci
npm run dev
```

The app opens at `http://localhost:5173` and needs no keys to start. Without Supabase keys, a development build offers a
local demo sign-in; without AI keys, scans use the rule engine alone.

To connect real services, copy `.env.example` to `.env.local` and fill in what you need:

| Variable | Scope | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Browser | Supabase project address and public key |
| `VITE_PUBLIC_SITE_URL` | Browser | Site address used for sign-in redirects |
| `GEMINI_API_KEYS`, `GROQ_API_KEYS`, `CEREBRAS_API_KEYS`, `MISTRAL_API_KEYS`, `OPENROUTER_API_KEYS` | Server | AI reading providers; any one is enough |
| `AI_VISITOR_SALT` | Server | Salt for usage-limit keys; required in production for AI reading |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server | Usage limits shared across servers |

Apply the files in `supabase/migrations/` in order to create the database. Never commit real keys, and never give a
server key the `VITE_` prefix. Every AI setting is described in [`docs/AI_PIPELINE.md`](docs/AI_PIPELINE.md).

## Quality gates

| Command | What it checks |
|---|---|
| `npm run typecheck` | Types |
| `npm run build` | Production build, offline cache and sitemap |
| `npm test` | Unit, integration and property tests (build first; some tests read `dist/`) |
| `npm run test:e2e` | Browser tests in Chrome |
| `npm run verify:talentlens` | TalentLens rules, from evidence grounding to rewrite integrity |
| `npm run golden:check` | TalentLens output against the 420 golden records |
| `npm run data:meta:check` | Generated counts match the data |
| `npm run check:claims` | No overstated claims in the interface |
| `npm run security:check` | Secrets, dependencies, bundle and AI red-team tests |
| `npm run check:bundle` | JavaScript size budget |

Every push and pull request to `main` runs type checks, data validation, the production build and the full test suite. A
second workflow runs the TalentLens suite on `main` and on pull requests that affect scoring or data. Golden records change
only after review, with `npm run golden:update -- --approve-diff "<reason>"`.

## TalentLens Verification

`npm run verify:talentlens` runs the whole TalentLens suite and saves its output, with a SHA-256 hash, in
`.verify/last-run.txt`. `npm run verify:all` runs the type check, lint, tests, that suite and `golden:check` in order.
Baseline metrics are kept in `scripts/baselines/verifyBaseline.json`.

## Repository layout

```
api/                   Vercel functions: AI reading and error log
src/
  features/ats/        Resume Roaster: live scorer (v6/), reading and evidence (engine/), report components
  features/suggest/    Projects, certifications and open source chosen for a job and a resume
  features/suite/      Build Briefs and Opportunities
  features/my-space/   Signed-in workspace
  features/mobile/     Phone layout
  features/dossier/    PDF, DOCX and Markdown exports
  pages/               Route pages, including TalentLens (pages/demo)
  pathways/            Offer calculator: tax and pay rules
  careers-core/        Company and role catalogue
  server/              AI router, limits and session checks
  sync/                Cloud sync and account erasure
  config/  data/       Tunable settings; catalogues and generated counts
supabase/migrations/   Database schema and access policies
tests/  e2e/           Vitest suites and golden records; Playwright specs
scripts/               Data sync, verification, security and calibration tools
docs/                  Reference documentation; earlier versions in docs/archive/
```

## Documentation

| Document | Covers |
|---|---|
| [Documentation index](docs/README.md) | Every current document, by area |
| [Architecture](docs/ARCHITECTURE.md) | Components, data flow and delivery |
| [AI pipeline](docs/AI_PIPELINE.md) | Providers, routing, checks and settings |
| [Daily data check](docs/DAILY_DATA_CHECK.md) | How openings, links and dates stay current |
| [Known limitations](docs/known-limitations.md) | What HireFlow does not do, and its current limits |
| [Security policy](SECURITY.md) | Security model and private vulnerability reporting |
| [Changelog](CHANGELOG.md) | Release history |

## Limits and roadmap

HireFlow measures how clearly a resume shows what a job post asks for. It does not reproduce any employer's ATS or predict
interviews. Pay figures are estimates labelled by source, and calculator results are not tax or legal advice.

HireFlow is in soft launch, with the public launch planned for **9 January 2027**. Next:

- Check the scoring values against labelled decisions by human screeners, and publish the results
- Deepen skill coverage for computer science roles first, then the other engineering branches
- Continue checking company data against its original sources

## Contact

Questions, corrections and privacy requests: [hireflowco@gmail.com](mailto:hireflowco@gmail.com).

## Author

Designed and built by **Y. Mohit Sai** ([@Mohit-Rocky-25](https://github.com/Mohit-Rocky-25)), B.Tech student, India.

## License

Released under the [MIT License](LICENSE). Company names and logos belong to their owners and are used only to identify
employers.
