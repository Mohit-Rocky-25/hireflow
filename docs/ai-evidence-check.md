# AI reading pipeline

Changed 2026-12-09 (owner decision): the AI reading is no longer a side panel. When the user turns it on
(one-time consent above the scan button), one Gemini call reads the whole resume against every JD line and
that checked reading feeds the real V5 score. V5 weights, penalties and bands are unchanged; only the evidence
source changes. With it off, nothing leaves the browser and the scan runs on the rule engine alone.

## How it works

1. **Browser** (`src/lib/ai/aiExtractionClient.ts`): replaces name, email, phone and links with placeholders,
   calls `POST /api/ats/extract` once per resume + JD (session cache, 30 s timeout from `src/config/aiPipeline.ts`).
2. **Server** (`src/server/atsExtractHandler.ts`): redacts again, one Gemini request, typed JSON
   (`resume-jd-extraction.v1`), first quote check.
3. **Engine** (`src/features/ats/engine/aiEvidenceMerge.ts`), with rules the AI cannot bend:
   - every quote is checked again against the original resume / JD;
   - a skills-list quote is "listed", never "shown in your work";
   - a skill shown only through wording becomes **inferred** (partial credit), never verified;
   - AI evidence only adds support: rule evidence is never removed, and rule verdicts of "negated" or
     "a different skill" win (recorded as disagreements);
   - JD requirements the parser missed are added only when the skill is named in the quoted JD line
     (at most 6 per JD); other requirements, such as soft skills, are shown beside the score, not scored.
4. **Report** (`AiEvidencePanel.tsx`, "How we read your resume"): the evidence source, skills shown through
   wording, added JD lines, unscored requirements, overrulings, and how many AI claims were thrown out.

If the key is missing, the quota is used up, the call times out or Gemini fails, the scan runs on rules and
the report says why. Tests: `src/features/ats/__tests__/aiEvidencePipeline.test.ts`, `e2e/aiReadingPipeline.spec.ts`.

## Setup

1. Create a free key at <https://aistudio.google.com/apikey>.
2. Local: add to `.env` (or `.env.local`) in the project root, then restart `npm run dev`:

   ```
   GEMINI_API_KEY=your-key
   ```

   Optional: `GEMINI_MODEL=gemini-3.8-flash` (default `gemini-3.5-flash-lite`).
3. Vercel: Project → Settings → Environment Variables → add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`),
   then redeploy. The function lives at `api/ats/extract.ts`.

Never prefix these with `VITE_`: that would ship the key to every browser.

## Limits and terms to keep in mind

- Free-tier rate limits are shown per project in AI Studio; Google's pricing page does not publish them.
- Gemini API terms: unpaid-tier content may be used to improve Google products and may be read by human
  reviewers; users must be 18+. That is why contact details are removed and why this is labelled beta.
  Move to a paid tier before opening HireFlow to the public.
