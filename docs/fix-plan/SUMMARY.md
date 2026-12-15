# Fix plan summary (15 Dec 2026)

Source: "HireFlow: fix-everything prompt" (decisions D1–D13). One branch and PR per phase, stacked, so
merge in order: #33 → #34 → #35 → #36 → #37 → #38 → #39. Phase 4 has a pushed branch and no PR (see below).

| # | Issue | Phase / PR | Test |
|---|---|---|---|
| 1 | Hand-typed counts drift after every job sync | 1 / #33 | `catalogCounts.test.ts`, `data:meta:check` |
| 2 | Catalogue script invented offices, packages, locations | 1 / #33 | `catalogCounts.test.ts` |
| 3 | "Open its Project Brief" advice with no link | 1 / #33, links back in 6 / #37 | `screensAndExports.test.tsx` |
| 4 | Redis caching marked missing | 2 / #34 | `fresherIndia.test.tsx` |
| 5 | MySQL not counted as SQL (D1) | 2 / #34 | `fresherIndia.test.tsx` |
| 6 | OR requirements split into two rows | 2 / #34 | `fresherIndia.test.tsx`, `jdTagger.test.ts` |
| 7 | "1 active backlog" not read | 2 / #34 | `eligibility.test.ts` |
| 8 | OOPS dropped silently | 2 / #34 | `fresherIndia.test.tsx` |
| 9 | Communication read as Stakeholder Management | 2 / #34 | `fresherIndia.test.tsx` |
| 10 | Mass-recruiter posts too harsh | 2 / #34 | `fresherIndia.test.tsx` (18-pair table in PR) |
| 11 | Career Objective / Declaration not flagged | 2 / #34 | `v6/quality.test.ts` |
| 12 | Hiring process copied onto ~1,300 roles (D3) | 3 / #35 | `sharedHiringProcess.test.ts` |
| 13 | Level field dirty | 3 / #35 | `displayLevel.test.ts` |
| 14 | Company-wide "verified" on unsourced roles | 3 / #35 | `trustPerRole.test.ts` |
| 15 | Unsourced packages on live employers | 3 / #35 | `trustPerRole.test.ts` |
| 16 | Fresher roles buried; fake progress delay | 3 / #35 | `roleOrder.test.ts` |
| 17 | TCS duplicate; same-title roles lost | 3 / #35 | `duplicateEmployers.test.ts` |
| 18 | Live roles default to Mid (D12) | 3 / #35 | `seniorityLevel.test.ts` |
| 19 | Zero-role companies shown as verified | 3 / #35 | `trustPerRole.test.ts` |
| 20 | Two engines disagree (D2) | 4 / branch `feat/talentlens-v6`, **no PR** | `talentLensV6.test.ts` |
| 21 | Pay shown precisely for needs-recheck levels (D4) | 5 / #36 | `sourceQuality.test.ts` |
| 22 | Synthesiser invents ladder facts | 5 / #36 (time-in-level left) | `sourceQuality.test.ts` |
| 23 | Google searches shown as Official / Verified | 5 / #36 | `searchNotSource.test.tsx` |
| 24 | Pathways unreachable (D5) | 6 / #37 | `discoverability.test.ts`, `pathways/ui.test.ts` |
| 25 | Landing over-promises | 6 / #37 | `discoverability.test.ts`, `check:claims` |
| 26 | Spruce hub missing TalentLens, wrong brief copy | 6 / #37 | `discoverability.test.ts` |
| 27 | Closed opportunities look open (D10); broken .ics | 6 / #37 | `windowStatusAndTrust.test.ts` |
| 28 | Guest saves without notice | 6 / #37 | `localSaveNotice.test.tsx` |
| 29 | /register developer jargon | **not done**: Antigravity owns sign-in | — |
| 30 | AI fallback notice too low | 6 / #37 | `screensAndExports.test.tsx` |
| 31 | Whole app precached on first visit | 7 / #38 | `csp-and-dev-api.test.ts` |
| 32 | Bundle checks never fail | 7 / #38 | `bundleBudgets.test.ts` |
| 33 | v51 in the Roaster chunk (D11) | **not done** (needs async shadow path) | — |
| 34 | Unused tailoring tables (D9) | 8 / #39 (migration not applied) | `supabase/tests/migration0005.test.ts` |
| 35 | Visitor salt falls back to a constant | 8 / #39 | `csp-and-dev-api.test.ts` |
| 36 | Stale README and handover docs | 8 / #39 | — |

## Phase 4 blockers (owner decisions)

1. **Intent 3 golden test**: a keyword-stuffed resume scores at or below the honest average student on 90.5% of roles (the test asks for 98%). The 4 misses are senior/staff/manager roles where both resumes are grade D; V6 gives "listed" skills 0.35 credit. Fixing it changes V6 scoring (e.g. capping listed credit when the skills list dwarfs the evidence), which needs approval.
2. **verify:talentlens A24**: TalentLens "what-if" projections are still computed in old-engine units while the shown score is V6. They need V6 re-scoring per step.

## Left for Mohit (never faked)

- Add `AI_VISITOR_SALT` in Vercel before merging #39, or production AI reading stays off (scans still work).
- Apply migration 0005 to the live Supabase project after checking the three tables are empty.
- Live AI check: `docs/fix-plan/live-ai-check.md`.
- Re-source pay for the first two levels at the ~50 companies freshers target.
- Grade-band calibration: no labelled set exists, `V6_PARAMS` unchanged.
- Real student resumes (PDF/DOCX, two-column, scanned) for parsing checks.
- Merge the PRs in order and check the Vercel deploy.
