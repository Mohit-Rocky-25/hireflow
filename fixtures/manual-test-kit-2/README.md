# HireFlow manual test kit 2

Five fictional job descriptions and resumes. Paste each pair into **ATS Resume Roaster**
(`/tools/resume-checker`). Scores are from the engine on 2026-12-04; "should" lines are what to check.
"Must-haves met" counts verified evidence only; inferred skills are shown but not counted as met.

## Pair 4: JD4_SRE_Platform_Engineer + Resume4_Karthik_Menon_SRE (about 80, Strong)
- "3+ years in an SRE, DevOps or production operations role" is a tenure requirement, not a skill.
- SRE is evidenced by "Ran the on-call rotation ... led 14 blameless postmortems".
- "AWS or GCP" and "Python or Bash" are each one either/or requirement; Azure is excluded.
- "Cut the monthly AWS bill by 18%" is an improvement.
- "Set up Prometheus and Grafana ..." is not sent for rewriting.
- Tenure: "2019 – 2021" has no months, so total experience is an upper-bound estimate (about 8 years).

## Pair 5: JD5_Android_Developer + Resume5_Divya_Nair_Android (about 77, Competitive)
- Everything under "Must-have skills:" is a must-have; "(Java is a plus)" makes only Java optional.
- MVVM, Coroutines/Flow, Retrofit and Room are recognised; Room satisfies "Room or SQLite".
- iOS and Flutter are excluded.
- "Crash rate dropped from 2.1% to 0.4%" and "rating went from 3.9 to 4.6" are improvements.
- The rewrite for "Crash rate dropped ..." reads "[What you did] → Crash rate dropped ...".

## Pair 6: JD6_Product_Manager_Payments + Resume6_Arjun_Kapoor_PM (about 72, Competitive)
- The role is not classified as Backend Engineer, even though "About" mentions Java and Kafka.
- "SQL and dashboards in Metabase or Looker": SQL is required on its own.
- PRDs/roadmap, A/B testing, Jira and stakeholder communication are must-haves and all evidenced.
- Payments domain is a nice-to-have (from "Bonus:") and is evidenced by the KYC and settlement work.
- "An MBA is not mandatory." is not listed as any kind of requirement.
- "Settlement-failure tickets fell 30%" is an improvement.

## Pair 7: JD7_ML_Engineer_NLP + Resume7_Neha_Reddy_ML (about 79, Competitive)
- FastAPI and TorchServe in "(FastAPI, TorchServe or similar)" are examples, not must-haves.
- Python is inferred from the FastAPI deployment (the skills list alone would be weak).
- Claim check flags "10 years of Python experience" against about 4 dated years, and the unproven
  computer-vision and LLM expertise; NLP is not flagged because the NLP work is shown.
- "F1 improved from 0.81 to 0.89" is an improvement; "false positive rate went up from 3% to 5%" is a regression.

## Pair 8: JD8_Embedded_Firmware_Fresher + Resume8_Pooja_Iyer_Embedded (about 64, Needs work)
- Not classified as Backend; firmware work (drivers, FreeRTOS, CAN, PWM) counts toward project depth.
- "INDUSTRIAL TRAINING" and "(Dec'25 – Jan'26)" are parsed.
- C is inferred from the Embedded C drivers; MATLAB is excluded; the CGPA line is eligibility, not a skill.
- "Reduced balancing time by 22%" is an improvement.
- The score is held down by Git listed without use and no measured results in the training bullets.
