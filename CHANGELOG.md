# Changelog

All notable changes to the **HireFlow** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

From 27 December 2026 the product has one public version name, **hireflow@2027**, on every page, report and download.
Internal model numbers stay in code and saved data only.

---

## hireflow@2027 - 2026-12-27

### Changed
- **ATS Roaster and TalentLens are held back** with a "Coming soon" page that says why: on real resumes and job posts they read about 8 in 10 skills correctly. Home, menus, the phone app's tabs and every other page now lead to Build Briefs, Opportunities and Career Path. Saved scans can still be opened. One switch in `src/config/heldTools.ts` opens both tools again.
- **One version name.** Internal numbers no longer show on any page, report or download. Results saved before the current rules are marked as such.
- **How scoring works** describes only the current rules, including the limit on skills that are only listed, when there is no score and what AI does. The older rules and their live demo were removed from the page.
- **TalentLens downloads** are now the same report as the resume checker's. The older one showed market-fit and readiness figures that disagreed with the score on screen.
- **TalentLens results** show the current grade instead of the older label beside it, and "Why this score" no longer opens the older breakdown.
- **Corrected text:** AI reading has no off switch, AI also suggests rewrites, a college name never adds to a score, and employer type does not change it.
- **Computer science jobs:** a skill counts only when the resume names it. "Worked on ..." lines earn partial credit, and problems solved on practice sites count as listed.
- A tech job that names no skill or only one is "Not scored", with the reason.
- **Choices in a job post** are read from the whole line. "Jenkins, TeamCity or similar" and "frameworks such as React and Angular" are one ask, "HTML, CSS, JavaScript" is three, and each AWS service in a list gets its own row.
- **A duty or a nice-to-have never weighs more than a required skill.** A single one could count more than a must-have before.
- **Certificates:** when a post asks for one and the resume says it was passed, it counts in full. A course about it, or an exam still to come, does not.
- **Products are met by themselves.** BigQuery no longer answers a post that asks for Redshift, nor ASP.NET Core one that asks for Entity Framework.
- **The report opens with its AI rewrites in place.** It waits up to ten seconds for them. The AI now thinks about each line first, and a line whose rewrites were rejected gets a second try.
- **An open tab notices a new version.** It looks for one when you come back to it and when you start a check, and offers to reload.
- **Job posts:** headings such as "Your day", "What you'll work on" and "You must bring" are read for what they are, so a duty is no longer counted as a must-have. AI can no longer add a requirement under a name the post does not use.
- **Resumes:** Word files keep the gap between a job title and its dates, and a project title that runs over two lines is one project.
- **Salesforce posts:** Flows, Lightning Web Components, Salesforce DX and Platform Developer I are asked for by their own names.
- **JSON and HTTP** count as listed when the resume shows REST API work. The report says which line they count through.
- **PDF report:** the first five learning plans are complete and the rest are one row each, so the report is shorter.

### Added
- AI rewrites for weak lines, checked word by word so that nothing is added to them.
- "Report an error" on company pages and scan results opens an email to HireFlow.

### Fixed
- Skills missing from a resume were left out of the score when their line also asked for years of experience.
- Job text after an empty pay field, and duties written as one paragraph, are read.
- "Salesforce Apex" asks for both Salesforce and Apex.
- Tools in a project heading count as project work, also when the project's name has a comma in it.
- Short names are read (Sec+, W&B, AD, Lambda), and look-alikes are kept apart (SOC the team and SoC the chip, Active Directory and Entra ID).
- A finished course no longer counts as work, and an exam not taken yet counts as learning.
- The name and GitHub link are found in two-column resumes, also when the link is broken over two lines.
- Advice no longer asks "what did you do" of a line in the present tense that says it, and does not remove an objective that holds the only word on shifts or relocation.
- Quotes in the report end at a whole word.
- "Strong Excel" asks for Excel, "Play Store release" is one skill, and "Room for offline storage" asks for Room.
- "Statistics graduate" names a subject and is no longer read as work done.
- The learning plan and suggested projects name the option the resume shows: learning React is no longer called learning Angular.
- "From 4 seconds to under 1" is read as a result, and "Schedule 40 pipelines" as something done.
- "Replaced fixed waits" on a line about TestNG no longer reads as having dropped TestNG.

---

## [4.1.1] - 2026-12-24

### Changed
- **Rewrite questions by kind of work:** 139 kinds in 28 sectors (31 before), each with its own question on method, size, check and result.
- **How the kind is picked:** the line itself must name the work, the job heading decides between two, and a line that fits none or several gets a question true of any job. "Engineer" is no longer read as "engine".
- A few bare words ("Handled Tally work") are now asked about. Languages, hobbies, aims, courses and declarations are not, and no longer count in the quality score.
- An answer that starts with its own verb ("reduced the waste") joins the line as a full sentence.

---

## [4.1.0] - 2026-12-24

### Changed
- **Fit model `6.1.0-start`.** Years are read from the requirement only (never the company's age), trainee jobs count, related work counts, and only a large, certain gap forces grade D. Other gaps are shown beside the score.
- **Work is judged by what the lines say, not the heading above them:** training, internship, apprenticeship and in-plant sections are read for every branch.
- **Fresher roles** give strong projects more credit and names-only projects less.
- **Resume quality** looks for any three of: what you did, how, size or place, a check, and what came of it. A percentage is a bonus, never a condition, and one with nothing behind it earns nothing.
- **"Unsure" is now a Yes / No question** that updates the score. "Missing" reads "Not found".
- **Rewrites** keep the person's own words and ask one question chosen for their field.
- 57 skills added for healthcare, pharma, teaching, hotels, tax, insurance, trades and farming (1,080 in all).

### Added
- "Improve with AI" for one line, on click and signed in only. A version that adds a fact, tool or number the person did not give is dropped.
- A 48-field test pack for headings, years and experience types.

### Fixed
- A bullet that a PDF breaks over two rows is read as one line in the quality score and rewrites.

---

## [4.0.0] - 2026-12-16

### Changed
- **V6 scoring is the only live score** (`src/features/ats/v6/`, model `6.0.0-start`, provisional): evidence levels per requirement (work, project, listed, missing), Fit 0–100 weighted Required 70% / Preferred 20% / Duties 10%, A–D grade with a score range and a separate resume-quality score. TalentLens uses the same engine, with a monotonic cap on listed-only credit.
- **TalentLens results show one scoring system.** The old 6-layer, pillar and market-fit panels render only for results saved before V6.
- **Neon Volt app shell for phones:** bottom tab bar, More sheet, paged lists and compact cards across Build Briefs, Opportunities, Pathways and company pages.

### Added
- **AI evidence lock:** AI quotes count only when verbatim on one resume line, confirmed by the rule engine and long enough to be meaningful; covered by a "lying AI" test suite.
- **Google sign-in gates:** open browsing, two free guest Roaster scans; AI reading and TalentLens scoring require sign-in, enforced on the server.
- Per-account AI daily caps backed by Upstash Redis.

### Removed
- Demo Mode and demo accounts.
- Overstated copy ("6-Layer", "Calibrated") and stale public download files.
- Generated reports, one-off patch scripts and duplicate root specs; historical docs moved to `docs/archive/`.

### Fixed
- Sign-in redirect after the production domain moved to `hireflowco.vercel.app`.
- Security scan false positives, CI path filters and phone layout issues on long pages.

---

## [3.0.0] - 2026-12-01

### Changed (Canonical 5-Pillar Scoring Unification)
- **Canonical Spec `3.0.0` & Engine `5.0.0` (`canonicalSpec.ts`, `versions.ts`):** Unified ATS Resume Roaster (`runAtsEngine`) on the canonical 5-pillar methodology (`role_requirements` 35%, `evidence_quality` 25%, `experience_depth` 15%, `parser_friendliness` 10%, `role_alignment` 15%) shared with TalentLens and MethodologyPage.
- **Roaster Evidence Adapter (`pillarAdapter.ts`, `calculators/index.ts`):** Connected Roaster's evidence layer (`skillMatcher`, `competencyMatcher`, `statementExtractor`, `impactEval`, `seniorityMatcher`) to the canonical calculators via `ResolvedRoasterEvidence`, preserving negation/learning guards, `0.75` composite inference credit, `0.5` skills-only partial cap, and non-punitive `overqualified` / `borderline` indicators.
- **Legacy Quarantine & Shadow Migration:** Quarantined the retired 7-dimension scorer in `src/features/ats/engine/legacy/scorerV4.ts` and generated the 65-pair shadow migration report in `docs/score-migration-ats-v5.md`.

---

## [2.2.0] - 2026-11-30

### Fixed & Hardened (ATS Resume Roaster General Accuracy)
- **JD Title & Level Extraction (`jdAnalyzer.ts`):** Added data-driven generic JD heading filter (`GENERIC_JD_HEADINGS`), labeled title prefix stripping, and explicit Level -> Title Seniority -> Years Range precedence.
- **Section & Project Provenance (`sectionSplitter.ts`):** Added singular and common variant headings (`Personal Project`, `Selected Work`, `Additional Exposure`) mapped cleanly to `projects`.
- **Negation & Learning Polarity (`statementExtractor.ts`, `competencyMatcher.ts`, `skillMatcher.ts`):** Extended `NEGATED_USAGE_REGEX`, `LEARNING_REGEX`, and `NOT_DEMONSTRATED` handling so negated, learning-only, and tutorial mentions resolve to `missing` while preserving positive controls (`No downtime during migration`, `No more than 2 retries`).
- **Conservative Composite Competency Inference (`compositeInferenceRules.json`, `competencyMatcher.ts`):** Added table-driven multi-atom inference rules across distributed systems, async processing, application deployment, web performance, data pipelines, and model deployment, emitting `INFERRED` status only from non-negated experience/project evidence.
- **Role-Typical vs. Stated JD Skills (`dossierModel.ts`, `SkillsTab.tsx`, `exportPdf.ts`, `exportDocx.ts`, `exportDossier.ts`):** Separated archetype-inferred skills under `Role-typical, not stated in this JD`, excluded from `Target JD skills`.

---

## [2.1.0] - 2026-09-24

### Added
- **Matching Engine Specification (ADR-0924):** Defined the 4-dimensional weighted scoring framework (Hard Skills 40%, Experience Calibration 25%, Domain Relevance 20%, Credentials & Education 15%).
- **Deterministic Role Ladders:** Drafted preliminary taxonomy matrices for Indian tech ecosystem leaders (CRED, Razorpay, Swiggy, Flipkart, Zepto) and IT service enterprise tiers.
- **Privacy Policy Core:** Hardened client-side execution boundaries guaranteeing 100% in-browser resume evaluation with zero remote telemetry.

### Changed
- Refactored company workflow interfaces and job marketplace candidate filtering logic.
- Standardized candidate journey stages across application tracker and interview simulator.

---

## [2.0.0] - 2026-09-23

### Added
- Multi-tenant company dashboard and candidate application portal scaffolding.
- Candidate role-aware navigation and responsive layout foundations.
- LocalStorage state persistence layer for deterministic evaluation sessions.

---

## [1.0.0] - 2026-09-19

### Initial Release
- Initial project scaffolding with React 19, TypeScript, and Tailwind CSS.
- Basic ATS resume roaster and keyword overlap scoring engine.
