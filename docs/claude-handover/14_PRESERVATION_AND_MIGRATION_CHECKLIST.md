# 14 — Preservation & Migration Checklist

Use this step-by-step checklist when transferring HireFlow to **Claude Code** (either in-place on this Windows machine or onto another workstation).

---

## 1. Pre-Migration Verification (In-Place on Current Machine)

- [x] Verify `HEAD` (`d7d5622a3a09358ea37847680f808f0e5cc3b0c4`) matches `origin/main` (`https://github.com/Mohit-Rocky-25/hireflow.git`).
- [x] Verify `core.hooksPath=.githooks` is active.
- [x] Verify zero pre-audit untracked non-ignored files were lost and all 6 uncommitted UI edits are preserved intact.
- [x] Verify all 14 handover files are generated cleanly inside `docs/claude-handover/` without modifying existing source files, configs, lockfiles, or DB schemas.
- [ ] **Owner Action:** Fix Spruce Dark Mode contrast bug in `src/designs/spruce/pages/ResumeChecker/ResumeCheckerPage.tsx` (lines `265`, `274`) where `bg-white` + `text-sp-ink` impairs contrast.
- [ ] **Owner Action:** Run full post-edit verification (`npm run typecheck`, `npx vitest run --maxWorkers=1`, `npm run test:known-issues`, `npm run build`, Playwright E2E) and revert any unwanted `docs/baseline*` / `docs/pathways/fetch-log.jsonl` test writes.
- [ ] **Owner Action:** Commit or patch-export the 6 modified UI files once verified.
- [ ] **Owner Action:** Inspect `manage_task` / running Node processes (`task-1603`, `npm run dev` on port `5173` / bridge `5176`) and stop cleanly when ready to switch sessions.

---

## 2. Off-Machine / Fresh Clone Migration Risks & Actions

If cloning `https://github.com/Mohit-Rocky-25/hireflow.git` onto a new machine or container, the following **local-only assets do NOT transfer via Git `main`** unless explicitly backed up or pushed:

| Category | Count / Assets | Preservation Action |
| :--- | :--- | :--- |
| **Uncommitted Tracked Edits** | `6` UI files (`+133 / -46` lines) | Commit to a branch or save `git diff > pending-preview-fix.patch`. |
| **Local-Only Branches** | `28` branch names not on `origin` (incl. `,`, `backup-main`, `design-2..5`, `feat/*`, `feature/*`, `fix/*`, `refactor/*`, `security/*`) | Run `git bundle create hireflow-local-refs.bundle --all` (or push needed branches to `origin`) before discarding this clone. |
| **Git Stashes** | `6` stashes (`stash@{0}`..`stash@{5}`) | Inspect via `git stash show -p stash@{N}` or bundle/apply intentionally; bundles don't automatically preserve all reflogs cleanly without exporting stash commits. |
| **Untracked `.env`** | `.env` (`569` bytes; `VITE_DEMO_LOGIN=1`, `VITE_ENABLE_LOCAL_AI_FALLBACK`, etc.) | Recreate from `.env.example` or transfer securely via password manager / encrypted store (**never commit to Git**). |
| **Prior Handover & Prompt Logs** | `HANDOFF_PHASE{1,2,25,3A,3B,3B1,3B2}.txt`, `final_prompt*.txt`, `.agent-notes/*` (`5`), `.agent-progress.md`, `.progress/*` (`8`), `.snapshots/*` (`12`), `.verify/*` (`482`), `scratch/*` (`24`) | Archive `.agent-notes/`, `HANDOFF_PHASE*.txt`, and `.snapshots/` separately if historical audit trail is desired. |
| **Cloned Git Hooks & Full History** | `.githooks/pre-commit` + full Git ancestry | Clone with full history (never `--depth=1` — `.github/workflows/verify.yml` verifies historical SHAs `0e923b80...` / `3f418cc6...`), then run `git config core.hooksPath .githooks`. |
| **New Claude Handover Pack** | `docs/claude-handover/01..14` | Commit `docs/claude-handover/` (or copy directory) so Claude Code can read it immediately in the target environment. |

---

## 3. Claude Code Day-1 Kickoff Prompt Template

Once migration prerequisites above are settled, point Claude Code to:
1. `docs/claude-handover/13_CLAUDE_CODE_HANDOVER.md`
2. `docs/claude-handover/12_DEVELOPMENT_ROADMAP.md`
3. `docs/claude-handover/09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md`
4. `.agent/rules/hireflow.md` and `.agent/rules/hireflow-v4.md`

And optionally request creation of a concise root `CLAUDE.md` derived strictly from `docs/claude-handover/13_CLAUDE_CODE_HANDOVER.md` so every future Claude Code session auto-loads HireFlow's V5 invariants, Vitest `--maxWorkers=1` command, Supabase RLS authority, and dual-theme rules.
