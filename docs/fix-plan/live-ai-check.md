# Live AI check (for Mohit)

Needs real keys, so it cannot run in CI. About 10 minutes.

1. In `.env.local` (never committed) set `GEMINI_API_KEYS` (and optionally `GROQ_API_KEYS`) and `AI_VISITOR_SALT` to any long random string.
2. `npm run dev`, open http://localhost:5173/tools/resume-checker, turn AI reading on.
3. Paste `src/features/ats/__tests__/fixtures/fresher-india/R1_strong_cse.txt` and `J2_startup_sde1.txt`, run the check. Expect "AI (…) read your whole resume" in "How we read your resume", and every AI-backed row quoting a line that is really in the resume.
4. Remove the keys (or set a wrong one) and run again. Expect "Rule engine only for this scan: …" in the score header, and the same Fit as a rules-only run.
5. In production (Vercel), add `AI_VISITOR_SALT` before or with the merge of #39: without it, production AI reading stays off and the scan says so.
