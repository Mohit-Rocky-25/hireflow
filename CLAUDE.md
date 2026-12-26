# HireFlow — Working Rules

Candidate-side career platform (Vite + React + TypeScript + Supabase). Full handover context lives in
`docs/claude-handover/` — start with `13_CLAUDE_CODE_HANDOVER.md`, `12_DEVELOPMENT_ROADMAP.md`,
and `09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md`. Older principles in `.agent/rules/` still apply
(P-1 never fabricate, deterministic engines, privacy, config not magic numbers, scope, honest naming)
except where this file overrides them.

## Git
- Commits are authored as `Mohit-Rocky-25 <yadavmohit12243@gmail.com>`.
- Commit messages: single-line conventional commits, e.g. `fix(spruce): ...`, `feat(ats): ...`.
  No body, no `Co-Authored-By` or tool attribution trailers.
- Work on feature branches and push them; `main` is merged by the owner.
- Never `reset --hard`, `clean -fd`, `checkout -- .`, `restore .`, force-push, squash history,
  or shallow-clone (`verify.yml` checks historical SHAs).
- Keep `core.hooksPath=.githooks`.
- Never delete local-only branches or stashes without inspecting their diffs.

## Scoring
- V6 (`src/features/ats/v6/`, parameters in `V6_PARAMS`, model `6.1.0-start`) is the only live scoring authority:
  Fit score (0-100) from evidence levels per job-post tag, A-D grade, score range, separate Resume quality score.
  Approved by the owner on 11 Dec 2026 (plan: "ATS Resume Roaster evaluation redesign plan").
- Owner decisions of 24 Dec 2026: the job post decides which experience counts, `src/config/experienceRules.ts` holds the defaults
  (trainee, apprenticeship, internship, training, course, visit); a years gap is shown beside the score and forces a D only when large and
  certain; fresher posts use `V6_PARAMS.fresher`; a number is a bonus in the quality score, never a requirement (`v6/bulletProof.ts`);
  no "unsure" label, the report asks a Yes / No question instead (`v6/questions.ts`); rewrites use the person's own words and one field
  question (`src/config/fieldProof/`, one rubric per kind of work; `v6/fieldOfLine.ts` picks it and asks a neutral question when unsure), and AI may only rearrange them (`src/lib/ai/improveLineContract.ts`).
- Change `V6_PARAMS` only with calibration results from `scripts/v6/fit-params.ts` on the labelled set, or owner approval.
- The V5 engine (`src/features/ats/engine/`) is the evidence layer: parsing, taxonomy, negation, quote checks, AI merge.
  Its `score`/`band`/pillar numbers remain for old saved scans and internal comparison only; never show them for new scans.
- `src/features/ats/v51/` is opt-in and shadow-only. It must never override or pose as V6 output.
- Computer science posts (owner decisions, 26 Dec 2026): CS is the focus. `v6/csPost.ts` decides whether a post is CS.
  On these posts one function, `v6/named.ts`, sets every level, and a skill counts only where the resume names it
  (any common spelling, short form or version; a name that contains another skill counts, "MySQL" is SQL).
  Work described without the name earns nothing and becomes advice ("If you used X here, name it").
  Listed and learning earn part of the points (`thetaListed`, `thetaLearning`); listed past the cap earns the learning part,
  except on stuffed lists, where it earns 0. No Yes/No questions on these posts. Other posts keep the older reading and say so.
- AI on CS posts (`v6/csAi.ts`) may add an ask it read in the post and may point at a line. It never sets a level or adds points.
- Rewrites (owner decision, 26 Dec 2026): AI (Flash Lite; Gemma 4 failed every trial call) writes them at scan time for that job post, one clear version per weak line and a second only when it differs (`src/server/rewriteHandler.ts`,
  loaded after the score). Every version must pass `checkVersion` in `src/lib/ai/rewriteContract.ts`: nothing the person did not write, and never
  a hint at work they did not mention. Do not loosen it to make more versions pass; test changes on real lines first. Without AI there is a
  "Get rewrites" button, not a rule-made line. One person gets 5 AI scans a day across the Roaster and TalentLens (`AI_PIPELINE.dailyLimits`).
- Learning plans, projects, certificates and open source come from one card per skill (`knowledge/cards/skills/`), checked by
  `tests/ats/v6/skillCards.test.ts`. No day, week or hour promises; free links only.
  Done: backend and CS basics, frontend and full stack. Next: data and ML, cloud and DevOps, testing, mobile, security.
- Any name a CS post asks for gets a row, whatever the field (`v6/askedNames.ts`). Names come from `knowledge/names/wideNames.ts`; a name
  on no list needs company (a list with known tools, or "Experience with X"). Never add whole fields ("Web Development") to the list.
  Products that share an entry of the skill list are matched by their own name (`config/productGroups.ts`): Nagios is not Zabbix.
- India is the market: test with Indian resumes and Naukri-style posts first. The form around a post (pay, `UG:`/`PG:` codes, `Current CTC:`) is
  removed in `engine/jobBoardForm.ts`; a job's `Environment:` lines, employer lines ("Oracle - Hyderabad") and arrow bullets are read in
  `v6/lineContext.ts`. A post's title asks for the products and languages it names (`titleAsk`), never for the company or the kind of work.
- Accuracy is measured on public resumes and posts kept outside the repo, split into a half to learn from and a half opened once.
  Never put their text in the repo, and never quote a score from resumes that were used to fix the engine.
- Measure on new pairs written before the engine sees them; a set that was used to fix mistakes is a regression test, not a score.
- `tests/fixtures/cs-pack/pairs.locked.json` is for the last check of a release only. Never tune on it.
- Keep the 4 Truth Gates, deterministic evidence matching and the AI/deterministic boundary intact.
  The boundary (owner decision, 22 Dec 2026): the AI may raise or add rows only through `v6/aiRows.ts` and its checks;
  a tool must be named in the resume, quotes must be verbatim, AI-read rows stay marked unsure. See `docs/AI_PIPELINE.md`.
  Owner decision, 25 Dec 2026: the AI reads the whole post. Every requirement line it reads that the rules did not gets its own row
  (`AI_PIPELINE.maxAiRows`, 15, whether or not the rules read other rows); the rules still decide evidence and the score.
  Post lines no skill was read from are listed, never scored (`v6/unrecognized.ts`, `uncheckedAsks`).
  Label provisional or heuristic estimates as such.

## Data
- `supabase/migrations/0001..0004` is the schema source of truth; `sql/0001_candidate_os.sql` is stale.
- Guard cloud mutations with `!isDemo`.
- Never read, print or commit `.env` or API keys. Never expose `GEMINI_API_KEY` as a `VITE_` var.

## Verification (report exact post-edit scope)
- `npx tsc --noEmit`
- `npx vitest run --maxWorkers=1` (needs `npm run build` first: some security tests read `dist/`)
- `npm run test:known-issues` (do not weaken assertions to make it green)
- `npm run build`
- `npx playwright test` (uses system Chrome via `channel: 'chrome'`)
- Test runs rewrite `docs/baseline.md` and `docs/pathways/fetch-log.jsonl`; revert that churn before committing.

## UI
- Check every shared UI change in Classic, Spruce Light and Spruce Dark.
- In Spruce, use theme tokens (`bg-sp-surface`, `text-sp-ink`, ...). Never pair `bg-white` with `sp-*` ink tokens;
  intentional "paper" previews use `bg-white text-neutral-900`.

## Environment
- Owner works on Windows / PowerShell 5.1 (`;` not `&&`). CI runs Linux, Node 22.
