# HIREFLOW — PHASE 16.2.4 CLOSURE REPORT
**Evidence Attribution, Provenance Integrity & Competency Matching Audit**

---

## 1. Repository Baseline and Preserved Workspace Changes
- **Git HEAD / Branch:** `79bb307172d9787665cf3be87987c15e6c60c350` on `main` (matches `origin/main`; zero commits or pushes made).
- **Preserved Unrelated Changes:** `src/pages/demo/engine/reportValidator.ts`, `src/pages/demo/engine/skillStateEngine.ts`, `docs/baseline-scores.json`, `docs/baseline.md`, `docs/library_growth_plan.md`, `docs/pathways/fetch-log.jsonl`.

---

## 2. Exact Files Changed (Phase 16.2.4)
- [softwareLanguages.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/knowledge/taxonomy/softwareLanguages.ts): Added `'Java8'`, `'Java11'`, `'Java17'`, `'Java21'` to `java.aliases`.
- [experienceParser.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/engine/experienceParser.ts): Removed `trainee` from `INTERNSHIP` detection (`detectEmploymentType` returns `'UNKNOWN'` for `trainee`/`apprentice`); preserved `currentHeaderRaw` in [projectParser.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/engine/projectParser.ts) so `— (Academic Capstone Project)` is not stripped before `classifyProjectOrigin`.
- [evidenceExtractor.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/engine/evidenceExtractor.ts): Mapped `trainee`/`apprentice` roles to `sourceType: 'UNKNOWN'` instead of `'INTERNSHIP'` or `'PROFESSIONAL_EXPERIENCE'`.
- [skillMatcher.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/engine/skillMatcher.ts): Removed `trainee` from `isInternship` regex in `matchSingleSkillInSections`.
- [cloudDevopsInfra.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/knowledge/taxonomy/cloudDevopsInfra.ts) & [competencies.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/knowledge/ontology/competencies.ts): Removed broad `'Socket Programming'` and `'HTTP/TCP'` aliases from `tcp_ip`.
- [backendFrameworks.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/knowledge/taxonomy/backendFrameworks.ts), [software.json](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/config/skills/software.json), & [competencies.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/knowledge/ontology/competencies.ts): Removed `'Spring Core'` from `spring_framework` aliases.
- [phase16_2_4EvidenceProvenanceAudit.test.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/tests/phase16_2_4EvidenceProvenanceAudit.test.ts) & [phase16_2_4_benchmark_results.json](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/tests/fixtures/phase16_1/phase16_2_4_benchmark_results.json): Added 6 Workstream 1–5 tests and exported the versioned Phase 16.2.4 benchmark artifact.
- [golden_engine_outputs.json](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/tests/__goldens__/golden_engine_outputs.json): Updated for `Trainee -> UNKNOWN` provenance calibration.

---

## 3. Root Cause & Before/After Java Matching (A & B)
- **Root Cause 1 (Fixture Text):** In Phase 16.2.3, Aarav's and Riya's Experience/Project bullets only mentioned `Spring Boot` (`Java` only appeared in `Summary` and `Skills`), so `java` legitimately fell back to `SKILLS_SECTION` (`weak`).
- **Root Cause 2 (Project Header Split Bug):** In [projectParser.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/src/features/ats/engine/projectParser.ts), `currentTitle = parts[0]` split on `— ` and dropped `"(Academic Capstone Project)"` from `"CampusBooking — University Room & Lab Scheduler (Academic Capstone Project)"`, causing Riya's academic project to be classified as `PERSONAL_PROJECT`. Preserving `currentHeaderRaw` for `classifyProjectOrigin` restored `ACADEMIC_PROJECT`.
- **Before (16.2.3) -> After (16.2.4):**
  - **Aarav `java`:** `weak` (`SKILLS_SECTION`) → **`verified` (`INTERNSHIP`, `STAGING`)** via `"Built and maintained Java 17/Spring Boot REST API endpoints..."`.
  - **Riya `java`:** `weak` (`SKILLS_SECTION`) → **`verified` (`ACADEMIC_PROJECT`, `COURSEWORK_ENVIRONMENT`)** via `"Implemented a Java 17 and Spring Boot REST API..."`.
  - All 10 Workstream 1 Java cases (`Java 17 Spring Boot`, `Java 17/Spring Boot`, `Used Java 17 to implement`, skills-only, familiarity, `Worked on`, Spring Boot without Java, cross-section, coursework, personal project) verified in [phase16_2_4EvidenceProvenanceAudit.test.ts](file:///c:/Users/yadav/.gemini/antigravity-ide/scratch/hireflow/tests/phase16_2_4EvidenceProvenanceAudit.test.ts).

---

## 4. Root Cause & Before/After Provenance (Candidate C — Karan)
- **Root Cause:** `experienceParser.ts:41` (`detectEmploymentType`) and `skillMatcher.ts:225` matched `\btrainee\b` as `INTERNSHIP`, turning `"Backend Trainee, CloudMock Solutions"` into `INTERNSHIP` across 12 skills for a fresher without an internship.
- **After Fix:** `Backend Trainee` is classified as `employmentType: 'UNKNOWN'` (`sourceType: 'UNKNOWN'`), yielding **0 `INTERNSHIP` skills** (`internCount: 12 -> 0`) and `weak` (`GENERIC_ASSERTION` / `PERSONAL_PROJECT` / `SKILLS_SECTION`) status.

---

## 5. Alias Precision & Regression Results
- **TCP/IP:** Removed `'Socket Programming'` and `'HTTP/TCP'` from `tcp_ip.aliases`; verified neither triggers `tcp_ip` alone.
- **Spring Framework:** Removed `'Spring Core'` from `spring_framework.aliases`; verified `'Spring Core'` alone does not satisfy `spring_framework`.

---

## 6. Candidate A/B/C Score Comparison

| Candidate | Phase 16.2.3 Score | Phase 16.2.4 Score | MUST Met | Java Status & Provenance | `INTERNSHIP` Count |
|---|---|---|---|---|---|
| **A — AARAV MEHTA** | `93` | **`94`** | `10/10` (`+1`) | `verified` (`INTERNSHIP`) | `10` |
| **B — RIYA SHARMA** | `87` | **`89`** | `9/10` (`+1`) | `verified` (`ACADEMIC_PROJECT`) | `0` |
| **C — KARAN VERMA** | `39` | **`39`** | `0/10` (`0`) | `weak` (`PERSONAL_PROJECT` / `UNKNOWN`) | `0` (`-12`) |

**Ordering:** `Aarav (94) > Riya (89) > Karan (39)`.

---

## 7. Verification Results & Verdict
- `npm run golden:check`: **PASS** (`420/420` records, `0` diffs, exit `0`).
- `npm run verify`: **PASS** (`tsc --noEmit` PASS, `privacy:check` `0` violations, Vite `build` PASS, Vitest `441/441` test files, `2,874/2,874` tests PASS, exit `0`).
- `npm run verify:talentlens` (clean disposable worktree `temp/a37-verify`): **PASS** (`47/47` assertions PASS, including `A37` and `A40`, SHA-256 `57e7bb8f0c4d4e218329fb48f9c2898bf7e51f819f0b3289bf39b974bd7b2e94`, exit `0`; disposable worktree removed cleanly).
- **Verdict:** **PASS**
