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
   - wording-only credit is given for the practice, never for tools listed as examples:
     "CI/CD (GitHub Actions, Jenkins)" + "set up pipelines that deploy on merge" → CI/CD only;
   - "listed only" needs the skill's name in the quote; short all-caps aliases (CAN, REST) match in caps only;
   - soft skills the JD asks for add a separate bonus line: +1 per soft must-have shown, +0.5 per soft
     nice-to-have, capped at +2, never a deduction (`src/config/aiPipeline.ts`). V5 pillars are unchanged.
4. **Server guard** (`atsExtractHandler.ts`): same resume + JD answered from a per-instance cache; at most
   12 Gemini calls per minute per instance, after which the scan runs on rules and says "busy".
5. **Live eval**: `npm run dev`, then `npm run ai:eval` sends every pair in
   `src/features/ats/__tests__/fixtures/eval-pairs` through the real key and saves `ai-eval-results.json`.
6. **Report** (`AiEvidencePanel.tsx`, "How we read your resume"): the evidence source, skills shown through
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

## Not in the pipeline yet
- **TalentLens** still scores with rules only. It matches one resume against many company roles at once;
  one AI call per role would use the free quota within minutes. Planned for the paid key, reusing
  `aiEvidenceMerge.ts` unchanged.
