# 10 — Git & Working State

> **Audit Baseline:** Verified read-only against `c:\Users\yadav\.gemini\antigravity-ide\scratch\hireflow` (`Mohit-Rocky-25/hireflow`).  
> **Safety Note:** No Git mutations (`commit`, `push`, `reset`, `rebase`, `merge`, `checkout`, `clean`, `restore`) were executed during this audit.

---

## 1. Repository Identity & Head State

| Field | Verified Value |
| :--- | :--- |
| **Workspace Path** | `c:\Users\yadav\.gemini\antigravity-ide\scratch\hireflow` |
| **Remote (`origin`)** | `https://github.com/Mohit-Rocky-25/hireflow.git` |
| **Current Branch** | `main` |
| **Local `HEAD`** | `d7d5622a3a09358ea37847680f808f0e5cc3b0c4` |
| **`origin/main`** | `d7d5622a3a09358ea37847680f808f0e5cc3b0c4` (in sync at commit level) |
| **Git Hooks Path** | `core.hooksPath=.githooks` (includes `.githooks/pre-commit`) |
| **Working Tree Status** | **DIRTY** — 6 modified tracked files (`133 insertions(+), 46 deletions(-)`), 0 pre-audit untracked non-ignored files, plus new audit handover files under `docs/claude-handover/` |

---

## 2. Recent Commit History (`main`)

| Commit | Date | Summary / Context |
| :--- | :--- | :--- |
| `d7d5622a` | `2026-12-03` | Modules 2–11 + engineering hardening & integration updates |
| `e66d613c` | `2026-12-02` | V5.1 shadow foundation + P2.0 + knowledge base |
| `243a9d6c` | `2026-12-01` | Automated live-companies sync (`github-actions[bot]`) |
| `d4d4f9f8` | `2026-12-01` | Pre-V5.1 integration checkpoint |
| `c853c869` | `2026-12-01` | Pre-merge checkpoint |
| `5f33ffd1` | `2026-12-01` | V5 canonical 5-pillar merge |

---

## 3. Uncommitted Modified Tracked Files (`d7d5622a + dirty`)

Six tracked source files carry uncommitted edits (`+133 / -46` lines total) from fixing uploaded document/resume/JD preview rendering ("black screen / paper format visibility"):

1. `src/components/common/ResumePreviewModal.tsx`
2. `src/designs/spruce/pages/ResumeChecker/ResumeCheckerPage.tsx` *(Note: lines `265` and `274` contain an open contrast defect where `bg-white` + `text-sp-ink` breaks legibility in Spruce Dark Mode — see `09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md`)*
3. `src/features/ats/components/FileDropzone.tsx`
4. `src/pages/demo/MatchingDemo.tsx`
5. `src/pages/demo/components/AnalysisResultView.tsx`
6. `src/pages/tools/ResumeChecker.tsx`

### Action Required Before Migration / Branch Switching
- Do **not** run `git checkout -- .`, `git restore`, or `git reset --hard`.
- Review these 6 diffs, fix the Spruce Dark Mode contrast bug on `ResumeCheckerPage.tsx:265,274`, run the full verification suite (`vitest --maxWorkers=1`, `npm run build`, Playwright E2E), and commit cleanly or extract a patch backup before cloning on another machine.

---

## 4. Branch & Tag Inventory

- **Total Local Branches:** `54` (`26` tracking `origin/*` + `28` local-only)
- **Remote Tracking Branches (`origin/*`):** `27` (`26` checked out locally + `1` remote-only)
- **Tags (`10`):** `pw-stage-3` .. `pw-stage-9`, `v-design-1`, `v-original-ui`, `v1.0.0-honest`

### Local-Only Branches Not Pushed to `origin` (`28`)
A fresh `git clone` from GitHub will **not** include the following `28` local-only branches unless explicitly pushed or archived:

- `,` *(stray single-comma branch name — inspect before deleting)*
- `backup-main`
- `backup/design-5-state`
- `backup/pre-revert-state`
- `design-2`
- `design-3-ink-ember`
- `design-4-terminal-mint`
- `design-5-cobalt-blueprint`
- `feat/ats-pillar-scoring-v5`
- `feat/companies-100-v1`
- `feat/data-provenance-and-transparency`
- `feat/design-intercom-v1`
- `feat/design-system-v2`
- `feat/global-nav`
- `feat/integrity-v2`
- `feat/talentlens-bullet-rewrites`
- `feat/talentlens-evidence-transparency`
- `feat/talentlens-project-match-scorepath`
- `feature/candidate-os-v5`
- `feature/design-2-slush`
- `feature/hub-cleanup-and-nav`
- `feature/my-space-v2`
- `feature/talentlens-v5`
- `fix/briefs-complete`
- `fix/honesty-and-completion`
- `fix/talentlens-report-integrity`
- `refactor/ui-design-system`
- `security/hardening-audit`

*(Warning: Always inspect commit ancestry via `git log origin/main..<branch>` before pruning any branch.)*

---

## 5. Git Stashes (`6` Preserved Locally)

Stashes are purely local in `.git/refs/stash` and will be **lost** in a fresh clone:

| Ref | Recorded Context / Message | Date |
| :--- | :--- | :--- |
| `stash@{0}` | On `main`: `pre-pillar-v5-untracked-pdfs` | `2026-12-01` |
| `stash@{1}` | On `fix/ats-p1-training-evidence`: `pre-existing-user-changes-before-ats-accuracy-general` | `2026-11-30` |
| `stash@{2}` | On `feat/talentlens-bullet-rewrites`: `stage1-wip` | `2026-11-22` |
| `stash@{3}` | Checkpoint stage 2 | `2026-11-11` |
| `stash@{4}` | Checkpoint stage 1 | `2026-11-11` |
| `stash@{5}` | Checkpoint stage 0 | `2026-11-11` |

---

## 6. Tracked vs Ignored / Local-Only Artifact Footprint

- **Tracked Files:** `6,634`
- **Ignored Files (`git status --ignored`):** `20,385`

Critical ignored files/directories that exist **only in this workspace** and will be absent on a clean clone:
- **Runtime Configuration:** `.env` (`569` bytes — untracked, contains local toggles such as `VITE_DEMO_LOGIN=1` & `VITE_ENABLE_LOCAL_AI_FALLBACK`; Supabase credentials commented out locally)
- **Prior Agent Handoffs & Prompts:** `HANDOFF_PHASE{1,2,25,3A,3B,3B1,3B2}.txt`, `final_prompt*.txt`
- **Agent State & Verification Logs:** `.agent-notes/` (`5` files, incl. `KNOWN_ISSUES.md`, `PROGRESS.md`), `.agent-progress.md`, `.progress/` (`8` files), `.snapshots/` (`12` files), `.verify/` (`482` files), `.evidence-cache/` (`1` file)
- **Working Scratch / Generated Outputs:** `scratch/` (`24` files), `docs/level_normalization_impact.csv`, `tools/__pycache__/` (`18` `.pyc` files), `dist/` (`185` files), `node_modules/` (`19,637` files), `test-results/` (`1` file)

---

## 7. Known Test-Generated File Mutation Risk

Running full `vitest run` without cleanup can dirty tracked files:
- `recordBaseline.test.ts` / `validatorAndCanaries.test.ts` write to `docs/baseline*` (`docs/baseline.md`) and `docs/pathways/fetch-log.jsonl`.
- Always check `git status --short` after any Vitest run before staging or committing, and be mindful of `.githooks/pre-commit` active via `core.hooksPath=.githooks`.
