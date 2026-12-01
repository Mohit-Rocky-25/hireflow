# HireFlow v3 Baseline Performance Report (Stage 0.6)

> Recorded on: 2026-12-01
> Status: Baseline measurements before any engine changes or refactoring.

## Baseline Evaluation Matrix

| Test Pair | Candidate & Role | Overall ATS Score | Hard Skills Met | Evidence Score | Seniority / Readiness | Format Safety | Top Warnings / Findings |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Pair 1** | Strong CS B.Tech, 8.64 CGPA, Node/React/PG, Internship | **67 / 100** | 1/6 | N/A | N/A | N/A | None |
| **Pair 2** | ECE B.E., Embedded C, FreeRTOS, STM32/ESP32, No internship | **42 / 100** | 4/9 | N/A | N/A | N/A | None |
| **Pair 3** | Tier-3 IT B.Tech, 7.15 CGPA, weak verbs, no metrics | **30 / 100** | 1/6 | N/A | N/A | N/A | None |
| **Pair 4** | Two-column interleaved paste, React/TS/Next, FinTech intern | **0 / 100** | 0/18 | N/A | N/A | N/A | None |
| **Pair 5** | Mechanical B.Tech switcher, Django/Python/SQL projects | **29 / 100** | 1/19 | N/A | N/A | N/A | None |
| **Pair 6** | 40+ buzzwords listed, only 1 basic portfolio project | **24 / 100** | 1/19 | N/A | N/A | N/A | Extreme Keyword Stuffing (-10) |

## Detailed Fixture Outputs

### Pair 1: Strong CS Fresher vs Campus SDE Drive
- **Resume Fixture:** `resume_01_strong_cs.txt`
- **JD Fixture:** `jd_01_campus_sde_fresher.txt`
- **ATS Overall Score:** 67
- **Band:** Competitive
- **Confidence:** High
- **Headline:** Low Core Coverage (1/6 must-haves met)
- **Must Haves Met:** 1/6
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** None
- **Skills Detected (7):** java, dsa, sql, git, linux, html, rest_apis
- **Missing Sections:** None
- **Weak Bullets Count:** 0
- **Metrics Ratio:** 44%

### Pair 2: ECE Embedded Fresher vs Embedded Firmware GET
- **Resume Fixture:** `resume_02_ece_embedded.txt`
- **JD Fixture:** `jd_05_embedded_firmware_engineer.txt`
- **ATS Overall Score:** 42
- **Band:** Weak match
- **Confidence:** Medium
- **Headline:** Low Core Coverage (4/9 must-haves met)
- **Must Haves Met:** 4/9
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** None
- **Skills Detected (7):** embedded_c, iot, rtos, hardware_protocols, c, cpp, python
- **Missing Sections:** experience
- **Weak Bullets Count:** 4
- **Metrics Ratio:** 0%

### Pair 3: Sparse Bullets Fresher vs Campus SDE Drive
- **Resume Fixture:** `resume_03_sparse_bullets.txt`
- **JD Fixture:** `jd_01_campus_sde_fresher.txt`
- **ATS Overall Score:** 30
- **Band:** Weak match
- **Confidence:** Medium
- **Headline:** Low Core Coverage (1/6 must-haves met)
- **Must Haves Met:** 1/6
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** None
- **Skills Detected (5):** java, sql, git, linux, html
- **Missing Sections:** experience
- **Weak Bullets Count:** 8
- **Metrics Ratio:** 0%

### Pair 4: Two-Column Paste Fresher vs Junior Frontend Startup
- **Resume Fixture:** `resume_04_twocolumn_raw_paste.txt`
- **JD Fixture:** `jd_02_startup_frontend_fresher.txt`
- **ATS Overall Score:** 0
- **Band:** Weak match
- **Confidence:** Low
- **Headline:** 0% ATS Fit — No evidenced skills or bullets detected
- **Must Haves Met:** 0/18
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** None
- **Skills Detected (3):** css, react, javascript
- **Missing Sections:** experience, education, skills
- **Weak Bullets Count:** 0
- **Metrics Ratio:** 0%

### Pair 5: Mechanical Switcher vs Fintech Backend SDE 1
- **Resume Fixture:** `resume_05_career_switcher_mech.txt`
- **JD Fixture:** `jd_03_backend_intern_to_fte.txt`
- **ATS Overall Score:** 29
- **Band:** Weak match
- **Confidence:** Low
- **Headline:** Low Core Coverage (1/19 must-haves met)
- **Must Haves Met:** 1/19
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** None
- **Skills Detected (7):** rest_apis, postgresql, sql, application_deployment, node_js, git, linux
- **Missing Sections:** experience, skills
- **Weak Bullets Count:** 1
- **Metrics Ratio:** 14%

### Pair 6: Overstuffed Skills Fresher vs Fintech Backend SDE 1
- **Resume Fixture:** `resume_06_overstuffed_skills.txt`
- **JD Fixture:** `jd_03_backend_intern_to_fte.txt`
- **ATS Overall Score:** 24
- **Band:** Weak match
- **Confidence:** Medium
- **Headline:** Low Core Coverage (1/19 must-haves met)
- **Must Haves Met:** 1/19
- **Subscores:** Hard Skills: undefined, Evidence: undefined, Seniority: undefined, Format Safety: undefined
- **Penalties:** Extreme Keyword Stuffing (-10)
- **Skills Detected (13):** rest_apis, postgresql, sql, caching_strategies, redis, application_deployment, aws, docker, node_js, mysql, kafka, message_queues, rabbitmq
- **Missing Sections:** experience
- **Weak Bullets Count:** 1
- **Metrics Ratio:** 0%

