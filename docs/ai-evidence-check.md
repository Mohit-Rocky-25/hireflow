# AI evidence check (beta)

A second opinion next to the ATS Roaster score. Gemini reads the resume and JD so that differently worded
experience and soft skills are recognised. It runs only when the user clicks **Run AI check**, and it never
changes the V5 score.

## How it works

1. **Browser** (`src/lib/ai/aiExtractionClient.ts`): replaces the candidate's name, email, phone and links with
   placeholders such as `[NAME]` and `[EMAIL_1]`, then calls `POST /api/ats/extract`.
2. **Server** (`src/server/atsExtractHandler.ts`): redacts again, sends one request to Gemini with the
   documents fenced as untrusted data, and asks for typed JSON (`resume-jd-extraction.v1`).
3. **Quote check** (`src/lib/ai/extractionContract.ts`): every requirement, verdict and skill must quote the
   source text word for word. Anything it cannot quote is dropped; a verdict without a quote becomes "Not found".
4. **Display** (`src/features/ats/components/AiEvidencePanel.tsx`): placeholders are swapped back for on-screen
   quotes only. Reports and the V5 score are untouched.

If the key is missing, the quota is used up or Gemini fails, the panel says so and the rule-based report stays as is.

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
