# HireFlow manual test kit

Three fictional job descriptions and three fictional resumes. Paste or upload each pair into
**ATS Resume Roaster** (`/tools/resume-checker`) in Classic, Spruce Light and Spruce Dark.
Scores below are from the engine on 2026-12-04; the "should" lines are what to check by eye.

## Every report (any pair)
- No "+N PTS GAIN" chips anywhere: fixes are labelled Must-have gap, Preferred gap, Evidence gap or Wording fix.
- Bullet rewrites keep your words: no extra verb glued on ("Engineered cut ..."), no "monthly" turned into
  "periodic", no new claims like "Containerized".
- Learning steps never say "process [N] requests with [X%] latency reduction" for skills like A/B testing or Tailwind.
- Quote Validity shows whether the quote matched; the engine's full verdict appears as Citation Status.

## Pair 1: JD1_Backend_Engineer_Fintech + Resume1_Ananya_Rao_Backend (about 93, Strong)
- Kubernetes appears under **excluded** ("NOT required"). It is never listed as missing.
- "Java or Kotlin" and "PostgreSQL or MySQL" each show as **one either/or requirement**.
- "Redis caching" is **one** requirement (Redis), not Redis plus Caching Strategies.
- Tech in "About Us" (Snowflake, Terraform, Spark, React) is **not** a requirement.
- "Jul'22 – Till Date" is parsed. Total tenure is about 6 years 7 months against 3 required.
- Kafka (nice-to-have) is the only gap.
- "N+1 PostgreSQL queries" is not read as a count of 1; "Cut false-positive fraud flags by 35%" is an improvement.

## Pair 2: JD2_Data_Analyst_Product + Resume2_Rohit_Verma_Analyst (about 68, Competitive)
- "Python (pandas) or R" is **one** either/or requirement. R is **not** a missing must.
- Machine learning and deep learning are **excluded** ("Not required").
- "Analysed 12 pricing A/B tests" is cited as evidence for **A/B Testing**.
- **Claim integrity** flags all three of these:
  - "6+ years" when the dated roles add up to about 3.5 years.
  - "Led a team of 10" during an internship.
  - "expert in machine learning" with no supporting work.
- "Customer churn rose 3 points" is a negative movement and should never be shown as an achievement;
  "lifted repeat-order rate by 8%" is an improvement.
- The score is held down by the fixed V5 project-readiness pillar, because this resume has no Projects
  section. That is expected under the frozen V5 weights, not a parsing error.

## Pair 3: JD3_Frontend_Intern_Fresher + Resume3_Sneha_Iyer_Fresher (about 69, Competitive)
- The singular **INTERNSHIP** heading is read as experience, and the "05/26 – 07/26" dates are parsed.
  The tenure line mentions about 3 months of internship.
- "HTML/CSS" is **two** requirements (both needed), not either/or.
- React, TypeScript, HTML and JavaScript are **verified** from the internship bullets and project stack lines.
- "No hands-on AWS work yet." makes AWS **missing**, never weak evidence.
- "Currently learning Rust" is not counted as Rust experience.
- "AWS certification is NOT required" excludes AWS from the requirements.
