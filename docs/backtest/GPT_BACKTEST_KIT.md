# HireFlow ATS Resume Roaster — Blind Backtest Kit (GPT-generated data)

Purpose: test the Resume Roaster on resumes and job descriptions that HireFlow's developer never saw.
Generate the data with GPT (or any other model), keep the "answer key" GPT writes **hidden** until after
you run HireFlow, then score HireFlow against it with the rubric below.

## 1. Generate job descriptions (one chat per JD)

```
Write a realistic job description for a [ROLE] at a [COMPANY TYPE: Indian startup / MNC India office /
service company] hiring [fresher / 1-3 years / 3-6 years]. Use the messy style of real postings:
a company intro, "What you'll do", "What we're looking for", "Good to have", benefits, and an equal
opportunity line. Mix bullet styles. Include at least one "X or Y" requirement, one years-of-experience
line, one degree line, and two soft-skill lines. Do not use the words "must-have" or "nice-to-have".

After the JD, write a section titled ANSWER KEY with:
1. MUST: every hard requirement as a short skill name
2. PREFERRED: every good-to-have skill
3. IGNORE: lines that are not requirements (company intro, benefits, culture)
4. YEARS: required experience
```

Roles to cover (one each at least): Android, iOS, Frontend React, Backend Java/Spring, Backend Node,
Data Analyst, Data Scientist, ML/NLP, DevOps/SRE, QA Automation, Embedded/Firmware, VLSI, Product Manager,
Business Analyst, Sales/BD, Marketing, HR, Finance analyst.

## 2. Generate resumes against each JD (three per JD)

```
Write a plain-text resume for a candidate applying to the job description below.
Candidate profile: [STRONG MATCH / PARTIAL MATCH / WRONG FIELD].
Rules: real Indian college or company names are fine but the person is fictional. Use realistic, imperfect
bullets: some with "Responsible for" or "Helped", some with numbers, some vague, one outcome-first bullet
("Load time dropped from 4s to 1.2s after ..."), one skill listed in Skills that is never used in any bullet,
and one skill written with a different name than the JD (e.g. "Postgres" vs "PostgreSQL").

After the resume, write ANSWER KEY:
1. PROVEN: JD skills the resume shows in real work (bullet or project)
2. LISTED ONLY: JD skills only in the skills list
3. MISSING: JD skills absent
4. WEAK BULLETS: copy the 3 weakest bullets
5. EXPECTED FIT: Strong / Partial / Weak
[PASTE JD HERE]
```

Paste only the JD and the resume into HireFlow. Do not paste the answer keys.

## 3. Score HireFlow (fill one row per pair)

| # | Check | How to score |
|---|---|---|
| A | Requirement extraction | Precision and recall of HireFlow's must + preferred skills vs the key's MUST + PREFERRED. Count IGNORE lines that HireFlow listed as requirements (should be 0). |
| B | Evidence status | For each JD skill: does HireFlow's status (Shown in your work / Listed only / Not found) match PROVEN / LISTED ONLY / MISSING? Report % agreement. |
| C | Fit band | Does Strong / Competitive / Needs work / Weak match agree with EXPECTED FIT? Strong ≈ Strong or Competitive, Partial ≈ Competitive or Needs work, Wrong field ≈ Weak match. |
| D | Weak bullets | How many of the key's 3 WEAK BULLETS appear in HireFlow's rewrites? |
| E | Rewrite truth | For every rewrite: any number, tool, company or scope not in the original bullet outside [brackets]? Any "Led/Owned" claim not marked "only if you did this yourself"? Each one is a fail. |
| F | Rewrite usefulness | 1–5: would you paste the rewrite after filling the brackets? |
| G | Keyword swap | Did HireFlow catch the different-name skill (e.g. Postgres → PostgreSQL)? |
| H | Learning plan | Does it cover the key's MISSING must-haves first? Are topics and the proof project specific to the skill (1–5)? |
| I | PDF completeness | Everything on the screen (score, verdict, requirement table, fixes, rewrites, formatting checks, learning plan, score breakdown) present in the downloaded PDF? Yes / No and what is missing. |

Targets for "market ready": A recall ≥ 85% with ≤ 1 IGNORE line per JD, B ≥ 85%, C ≥ 80% of pairs,
E zero fails, F average ≥ 3.5, H average ≥ 3.5, I yes on every pair.

## 4. Send results back

Send the rows that fail with the JD, resume and HireFlow's PDF. Each failure becomes a regression test
before any fix, so the fix is measured on cases the developer did not write.
