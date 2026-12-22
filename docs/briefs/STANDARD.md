# HireFlow Brief Method v3 (Project Brief Standard)

> **Version:** 3.0.0  
> **Status:** Active Standard  
> **Scope:** All project briefs published in HireFlow Build Briefs (`/tools/build-briefs`).  
> **Core Principle:** Every brief must earn its place with checkable evidence, not with who wrote the draft.

---

## 1. The 6 Gates (All Required to Publish)

A brief is published only when it passes **all 6 gates**:

| Gate | Question the student has | Requirement |
|---|---|---|
| **G1. Real-world anchor** | "Does anything like this exist in the real world?" | Name the real system, product, spec, or open-source project this brief is a small version of (`realWorldAnchor.system`), explain honestly what you rebuild and what you deliberately leave out (`realWorldAnchor.howThisMirrorsIt`), and include **2–4 official live source links** (official docs, project repo/design docs, original paper, RFC/spec, university course, or the organisation's own engineering blog). Every anchor source must be **about that anchor**, not a generic home page: `RULE-V3-RELEVANCE` fails a brief whose anchor shares no terms with its title and stack, or whose anchor source shares no terms with the anchor. A top-level page cited by more than 8 briefs fails `RULE-V3-FILLER-LINKS`. Template anchor sentences are rejected. |
| **G2. Job demand** | "Do companies actually want these skills?" | Map **3–8 core skills** (`canonicalSkills`) to exact canonical names in `src/data/ats/skills-taxonomy.json`. Demand counts (`liveRoleCount`, `employerCount`, `topMatchedSkills`) are **computed at build time** by `scripts/briefs/build-demand.ts` from HireFlow's `isLiveVerified` roles. Never type demand numbers by hand. Only a brief's **specific** skills count: programming languages, cloud providers and broad areas (`GENERAL_SKILLS` in `build-demand.ts`, e.g. Python, AWS, SQL, Docker) appear in a large share of all roles, so they are listed for context but never counted. A skill is tagged only if the brief's own text names the tool or clearly teaches the concept. The count per skill is stored in `skillRoleCounts` and shown on the brief. |
| **G3. Concept references** | "Where do I learn the hard parts?" | Every hard part in `hardParts` / `conceptReferences` must have at least one **official** learning reference (language/framework docs, RFCs, specs, original papers, university course pages). No random blogs, Medium posts, YouTube videos, or SEO sites as primary sources. |
| **G4. Interview value** | "Will this help me in interviews?" | Include **4–6 concrete interview concepts** (`interviewConcepts`) the project forces the student to understand, each linked to a milestone ID (`m1`–`mN`). Never make company-specific claims such as "asked at Google/Amazon". |
| **G5. Buildable by a student** | "Can I actually finish this?" | Free tools only (or documented free tier / local emulator / CPU fallback). Must run on a **4 vCPU / 8 GB RAM** laptop. Include realistic `estimatedHours` consistent with 4–8 ordered, testable `milestones`, concrete `prerequisites`, pinned current LTS tool versions in `techStack`, and Windows/WSL2/Docker notes wherever Linux-only primitives are used. Synthetic data only and explicit lawful-use scope for security, scraping, or finance briefs. |
| **G6. Honest proof** | "What can I honestly claim?" | Provide a **self-check rubric** (`selfChecks`) whose items are observable outcomes the student runs in their own repo (never claim HireFlow runs or verifies their code), plus a `portfolioBulletFormula` with **blanks for the student's own measured numbers** (never pre-filled results, never "100%", "zero downtime", "zero data loss", or "never fails"). |

---

## 2. Evidence Levels (Computed, Never Hand-Set)

Evidence badges are computed from provenance and demand data—never typed manually:

- **`anchored-demand-backed`**: G1 passes and computed `liveRoleCount` meets the demand-backed threshold (≥ 10 live-verified roles). Normal target.
- **`anchored`**: G1 passes, G2 demand is below threshold. Still publishable when educationally valuable, with an honest badge stating demand is lower in the current snapshot.
- **`human-reviewed`** *(reserved, 0 entries today)*: Displayed **only** when a real named human reviewer signs off (`name`, `role`, `date`). Never populated from AI role-play outputs.
- **`reference-build`** *(reserved, 0 entries today)*: Displayed **only** when a working, verified public repository exists (`url`, `author`, `checkedAt`).

---

## 3. Honesty & Attribution Rules (P-1)

1. **No fabricated URLs:** Every URL must be fetched directly with HTTP 200 (or documented 301/302 redirecting to a matching 200 page) and verified to match the claim it supports. Record `checkedAt` (ISO date) and `httpStatus` on every `SourceLink`.
2. **No fabricated numbers:** Demand counts are generated only by `scripts/briefs/build-demand.ts`. Link status (`httpStatus`, `checkedAt`) is recorded only from a real run of the `Brief source links` workflow (`.github/workflows/brief-links.yml`), which prints one `BRIEF_LINK_RESULT` line per URL.
3. **No implied endorsement:** Write "A small version of how X works (source)", never "This is what X uses" or "Endorsed by X". Do not display company logos on briefs.
4. **Honest naming of drafts & checks:**
   - AI-assisted drafts say `Drafted with AI assistance, checked against the HireFlow Brief Method v3 on <lastChecked>`.
   - Legacy `docs/briefs/reviews/<briefId>/R1..R5_*.json` files are **automated heuristic QA history**, never human or expert reviews.
   - Legacy `tests/fixtures/briefs-kits/<briefId>/` fixtures validate a self-reported JSON schema, **not** student code. Always describe rubric checks as a **self-check rubric**.
5. **No global 1–N "best project" ranking:** Within each track, briefs follow a **Foundation → Core → Signature** path with explicit `prerequisiteBriefIds`. Sorting uses checkable facts shown on screen (missing resume skills when a scan exists, computed live-role count, hours, difficulty). Every recommendation must show its reason.
6. **Safety, privacy & legal boundaries:** Security/networking/scraping briefs mandate local loopback, isolated containers, or synthetic fixtures only. Finance/health/user-data briefs require synthetic data with zero real PII.

---

## 4. Technical Hygiene (Carried Over from v2)

- **Version pinning:** Pin minimum supported LTS/major versions in `techStack` (e.g. `Go 1.23`, `Python 3.12`, `Node.js 22 LTS`, `PostgreSQL 16`).
- **Bounded scale targets:** Every quantitative target in `suggestedTargets` specifies a unit, measurement method/tool, and baseline hardware (e.g. 4-core / 8 GB laptop).
- **Single canonical schema:** No duplicate legacy fields (`useCases`, `recruiterSignal`, `problemItSolves`, `architecture`, `scaleTargets`, `verificationRubric`). Canonical fields are `useCaseList`, `recruiterSignalList`, `hardParts`, `architectureDetail`, `suggestedTargets`, and `selfChecks`.
- **Daily link monitoring:** Brief source URLs are registered in HireFlow's daily link-health job (`scripts/daily/run-daily-check.ts`).
- **Verb diversity:** No single starting verb may exceed 40% of `portfolioBulletFormula` entries across the catalogue.

---

## 5. Removals, Merges & Changelog

If a brief cannot pass G1, is a near-duplicate at the same tier, or is infeasible for a student laptop, it is **rewritten around a real anchor, merged, or removed**. Every merge or removal is logged with its reason in `docs/briefs/V3_CHANGELOG.md`.
