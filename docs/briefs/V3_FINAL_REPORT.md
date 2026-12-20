# HireFlow Build Briefs — V3 Final Report (Phase 5)

> **Date:** 2026-12-20  
> **Branch:** `feat/briefs-v3-method` (branched from `origin/main` at `aa19a717`; `main` untouched)  
> **Method:** HireFlow Brief Method v3 (`docs/briefs/STANDARD.md`)

---

## 1. Before → After Summary

| Metric | Before (`origin/main`) | After (v3) |
|---|---:|---:|
| Published briefs | **164** | **220** (3 duplicates removed, 59 demand-backed added) |
| Canonical tracks | 12 (26 stale in old docs) | **17** canonical tracks |
| External official source links | **0** (3 localhost only) | **158 unique live official URLs** (`158/158` HTTP 200–399 verified on `2026-12-20`) |
| Duplicate legacy fields | 6 duplicate fields on all 164 | **0** (all migrated & removed) |
| Mapped `canonicalSkills` | 32.1% of prose strings (6 briefs at 0) | **100%** of briefs have **3–8** exact taxonomy canonical skills |
| Resume bullets starting with `"Built"` | 149 / 164 (**90.9%**) | **28 / 220 (12.7%)** — 8 verbs evenly rotated |
| Absolute claims / pre-filled bullet metrics | 5 absolute / 6 pre-filled | **0** (enforced by `briefs:gate -- --v3-strict`) |
| Bulk `lastReviewed` stamp | `2026-12-05` on all 164 | `provenance.lastChecked: 2026-12-20` with `method: HireFlow Brief Method v3` |
| Human reviews claimed | Implied by AI R1–R5 files | **0** (`humanReviews: []`, honestly stated in UI & method page) |
| Reference builds claimed | None | **0** (`referenceBuilds: []`, honestly stated) |
| Verification kits framing | Claimed `isSpecOnly: false` | Relabeled honestly as **self-check rubric** (student runs in own repo) |
| Demand calculation | None | Computed build-time via `scripts/briefs/build-demand.ts` → `brief-demand.generated.json` (`506` `isLiveVerified` roles / `46` companies) |
| Daily link monitoring | Opportunities & campus only | Brief source URLs registered in `scripts/daily/run-daily-check.ts` (`--briefs-only` strict mode added) |
| Methodology page | None | `/tools/build-briefs/method` (added to `App.tsx` and `SITEMAP_ROUTES`) |

---

## 2. Final Distribution by Track & Tier

Total: **220** briefs — **35** Foundation, **101** Core, **84** Signature.

| Track | Total | Foundation | Core | Signature |
|---|---:|---:|---:|---:|
| `backend-distributed` | 22 | 1 | 8 | 13 |
| `data-engineering` | 21 | 2 | 12 | 7 |
| `genai-llm` | 21 | 1 | 12 | 8 |
| `cloud-devops` | 20 | 2 | 12 | 6 |
| `fullstack-frontend` | 16 | 2 | 9 | 5 |
| `sre-observability` | 14 | 3 | 6 | 5 |
| `cs-fundamentals` | 14 | 8 | 3 | 3 |
| `fintech-payments` | 14 | 1 | 8 | 5 |
| `security-cryptography` | 13 | 1 | 8 | 4 |
| `machine-learning` | 12 | 2 | 5 | 5 |
| `mobile-development` | 12 | 2 | 7 | 3 |
| `mlops` | 11 | 3 | 4 | 4 |
| `qa-sdet` | 10 | 3 | 4 | 3 |
| `systems-performance` | 8 | 1 | 0 | 7 |
| `database-internals` | 6 | 1 | 1 | 4 |
| `computer-vision` | 4 | 1 | 2 | 1 |
| `blockchain-web3` | 2 | 1 | 0 | 1 |

---

## 3. Removals, Expansions & Demand-Gate Decisions

- **3 near-duplicates removed** (full details in `docs/briefs/V3_CHANGELOG.md`):
  - `brief-distributed-rate-limiter-redis` → merged into `brief-dist-rate-limiter`
  - `brief-k8s-crd-operator` → merged into `brief-kubernetes-operator`
  - `brief-dynamic-feature-gate` → merged into `brief-feature-flag-platform`
- **59 demand-backed briefs added** across 10 tracks (`qa-sdet` +10, `sre-observability` +8, `mlops` +8, `machine-learning` +6, `data-engineering` +6, `fullstack-frontend` +6, `cloud-devops` +5, `mobile-development` +4, `database-internals` +3, `computer-vision` +3).
- **Stopped at 220 (30 below ~250 target) by the demand gate** (details in `docs/briefs/V3_DEMAND_GATE.md`): `Power BI`/`Tableau`/`Excel`/`Looker`/`Metabase`, `Embedded C`/`RTOS`/`STM32`/`IoT`/`MQTT`, and extra `Solidity`/`Blockchain`/`Web3` briefs all had **0** taxonomy entries and **0** live-role mentions in the current 46-company product-tech feed, so they were held back honestly rather than padded.

---

## 4. Link Health, Demand Distribution & Known Limits

- **Link health (`npx tsx scripts/daily/run-daily-check.ts --briefs-only`):** **158 / 158 live, 0 failed** (verified `2026-12-20`, same/related official domain, HTTP 200–399).
- **Demand distribution across 220 briefs (computed from 506 live roles):** min **8**, median **235**, max **388**.
  - Evidence badge counts: `anchored-demand-backed`: **219**, `anchored`: **1**, `human-reviewed`: **0**, `reference-build`: **0**.
- **File sizes:**
  - `src/data/suite/project-briefs.json`: **2.90 MB** (lazy-loaded on brief open/download only)
  - `src/data/suite/project-briefs.index.json`: **655 KB** (list/search/path view)
  - `src/data/suite/brief-demand.generated.json`: **50.7 KB**

### Honest Known Limits
1. **0 briefs human-reviewed yet:** `provenance.humanReviews` is empty across all 220 briefs; AI-assisted drafting is disclosed openly in the UI footer and `/tools/build-briefs/method`.
2. **0 public reference builds yet:** `provenance.referenceBuilds` is empty across all 220 briefs.
3. **Self-check rubric only:** Legacy kits in `tests/fixtures/briefs-kits/` check self-reported JSON, not student repositories; the UI honestly labels rubric items as self-checks.
4. **Union-skill demand inflation:** `liveRoleCount` counts live roles matching *any* of a brief's `canonicalSkills`. When a niche track's core tools (e.g., `Solidity`, `Web3`) are absent from `skills-taxonomy.json`, broader canonical skills (`Cybersecurity`, `Algorithms`) inflate its headline badge count (`219/220` demand-backed).
5. **No manual cross-theme visual screenshot pass run yet** in this terminal session (Classic, Spruce Light, Spruce Dark, 375 px mobile); `check:design` (0 violations) and `noYellowButtons.test.ts` (3/3 passed) both passed.
6. **Pre-existing out-of-scope issue:** `npm run privacy:check` flagged 1 untouched file (`src/lib/monitoring/errorReporter.ts:36`).

---

## 5. Exact Verification Results

- `npx tsx scripts/briefs/gate.ts --v3-strict`: **PASSED (6/6 checks)** on all 220 briefs
- `npx tsx scripts/daily/run-daily-check.ts --briefs-only`: **158/158 live, 0 failed**
- `npm run briefs:demand:check`: **up to date (220 briefs)**
- `npx tsc --noEmit`: **exit 0** (0 errors)
- `npm run check:design`: **0 violations** (673 files audited)
- `npm run check:claims`: **0 banned claims**
- `npm run build`: **exit 0** (8.82s)
- `npm run check:bundle`: **PASS** (first-page JS `135.7 KB` gzip / `183.8 KB` budget)
- `npm run privacy:check`: **exit 1** (1 pre-existing finding in untouched `src/lib/monitoring/errorReporter.ts:36`)
- Vitest (briefs + UI guards + data validation): **13/13** files after `briefCore.ts` empty-gaps fix and `stage1ConceptVetting.test.ts` count update (55 tests; `noYellowButtons` 3/3, `briefSchemaV3` 3/3, `briefIndex` 1/1, `catalogCounts` 8/8, `validateData` 7/7, `bundler` 5/5, `bundleBriefs` 6/6)

---

## 6. Suggested Follow-Ups (Not Started)

1. Recruit real named engineers to review briefs and populate `provenance.humanReviews`.
2. Build public starter/reference repositories for top foundation briefs and link them in `provenance.referenceBuilds`.
3. Refine `build-demand.ts` to separate **primary/differentiating** skill demand from broad language/CS skills (`Algorithms`, `Python`) so `blockchain-web3` isn't inflated to `demand-backed`.
4. Add service-company / BI / ECE live job feeds before expanding `Data Analytics & BI` (`Power BI`/`Tableau`/`Excel`) or `Embedded & IoT` (`Embedded C`/`RTOS`/`STM32`).
5. Update `scripts/check-bundle-size.ts` chunk regex from `project-briefs-` to `bundleBriefs-` (and trim `index.json` by dropping `problemStatement` if you want it smaller than 655 KB).
6. Check `JobRoleProjectBridge.tsx` wording (`"Verified"` → `"Found on resume"`).
7. Resolve the pre-existing `privacy:check` entry for `src/lib/monitoring/errorReporter.ts:36`.
8. Run Playwright + visual screenshot review across Classic, Spruce Light, Spruce Dark, and 375 px mobile before merging.
