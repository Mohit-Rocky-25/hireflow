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
- V5 `CANONICAL_SCORING_SPEC` (spec `3.0.0` / engine `5.0.0`) is the only live numeric scoring authority.
  Do not change its weights, penalties, caps, bands or Model A/B coefficients without an approved V6 milestone.
- `src/features/ats/v51/` is opt-in and shadow-only. It must never override or pose as V5 output.
- Keep the 4 Truth Gates, deterministic evidence matching and the AI/deterministic boundary intact.
  Label heuristic/local estimates as such.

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
