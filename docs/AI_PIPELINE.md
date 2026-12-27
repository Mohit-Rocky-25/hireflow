# AI reading pipeline (free tiers only)

HireFlow's AI reading runs on the server route `POST /api/ats/extract`: on every ATS Resume Roaster
check (owner decision, 24 Dec 2026), and in TalentLens when the person asks for it. It is built to run
on free API keys only and to take any number of keys across several providers. When no key can answer
(daily limit used up, busy, down), a Roaster check stops and the person chooses: try the AI again, or
run that check on the rule engine alone (`src/features/ats/aiPause.ts`). There is no AI off switch. Both
tools score through the same engine and the same checks. Every quote the AI returns is checked
word for word against the resume and JD before it is used.

## The AI reads, the rules check

Owner decision, 22 Dec 2026. `src/features/ats/v6/aiRows.ts` lets a checked reading do two things:

1. **Raise a row the rules left low**, when the quoted line shows the skill in other words
   ("Carry the pager and write the review after each outage" for incident response).
2. **Add a row for a requirement the skill list has no entry for**, so a pastry chef or a pharma QA
   officer can be scored too. Owner decision, 25 Dec 2026: the AI reads the whole post, so every
   requirement line it reads that the rules did not gets a row, up to `maxAiRows` (15), whether or not
   the rules read other rows. Lines neither reads are listed under "The post also asks for", never scored.

What it can never do, whatever the AI says:

- use a quote that is not in the resume, or a requirement that is not in the post;
- credit a **tool** the resume never names. Only ways of working can be shown in other words;
- count a line that says "not", "learning" or "planned", or a line written as an instruction;
- give more than project-level credit when the quoted line does not name the skill;
- back more than `maxLineReuse` rows with one resume line, or use more than `maxWordFree` links that
  share no words;
- lower or remove anything the rules found.

Every AI-read row is marked "read by AI" and "unsure", so the score range shows the result without it.
The older **evidence lock** in `src/features/ats/v6/levels.ts` still guards the rules' own path: an AI quote
there counts only when the engine finds the skill's name in it. Limits are in `src/config/aiPipeline.ts`;
tests are `tests/ats/v6/aiReading.test.ts` and `tests/ats/v6/aiEvidenceLock.test.ts`.

When a check runs on the rule engine alone, a job that is mostly described in a person's own words (nursing, teaching,
site work) shows "Not scored" with the reason, instead of a low number built from names alone.

Only signed-in users can use AI reading; the server verifies the Supabase access token on every request.

## How a request flows

1. The browser removes name, email, phone and links, then posts the resume and JD text.
2. The server removes contact details again, builds one prompt, and checks its cache (the same
   resume + JD is never sent twice per server instance).
3. The per-server scans-per-minute guard and the optional daily caps (Upstash) are checked once.
4. The **router** (`src/server/ai/router.ts`) walks the configured **slots** in order. A slot is
   one provider + one model + one key. For each slot it skips it when:
   - it is resting after a failure (see below), here or on another server (Upstash);
   - it has used its own per-minute (`<P>_RPM`) or per-day (`<P>_RPD`) allowance;
   - the prompt is too long for that provider's free tier (Groq's 8K tokens per minute).
5. The first answer that parses and passes quote verification is returned, with the provider and
   model that produced it. The UI names that provider.
6. If nothing answers, the response is `available: false` with a reason, and the scan runs on the
   rule engine alone. Nothing crashes and nothing is guessed.

Keys of one provider and model rotate: every request starts at the next key, so quota is used
evenly. Providers are tried in `AI_PROVIDER_ORDER` (default `gemini, groq, cerebras, mistral,
openrouter`, then any custom providers).

### What happens after each failure

| Provider answer | What the router does |
| --- | --- |
| 429 rate limit | Rests that key for the provider's `Retry-After` (or 60 s), moves to the next key |
| 429 daily quota | Rests that key until the provider's quota day ends (midnight Pacific for Gemini) |
| 401 / 403 / invalid key | Rests the key for 6 hours, moves on |
| 402 payment required | Rests the key for 24 hours (never pays) |
| 404 unknown model | Skips that model on every key for 6 hours |
| 413 / prompt too long | Skips that model for this request |
| 400 bad request | Retries once in a plainer request format, then rests the key for 10 minutes |
| 500 / 503 / network error | Moves on; retries the same key once only when no other key is left; rests it 30 s |
| Timeout | Moves on |
| Unreadable or unverifiable answer | Moves on (no rest) |

Limits on one scan: at most `AI_MAX_ATTEMPTS` calls (6) and `AI_TOTAL_TIMEOUT_MS` (25 s) in all.
The browser waits 30 s for a reading. The Vercel function may run 60 s (`vercel.json`), because rewrites come after the reading and may take longer
(`writeBudgetMs`).

## Free providers and why

All five are free without a card (as of December 2026; check each provider's limits page, they
change). Keys from the **same** account or project share one quota, so adding a second key from
the same Google project adds nothing; extra capacity comes from separate projects/accounts and
from other providers.

| Provider | Variables | Default model(s) | Free limits (approx.) | Notes |
| --- | --- | --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY(S)`, `GEMINI_MODEL(S)` | `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`, then `gemma-4-31b-it` and `gemma-4-26b-a4b-it` | Flash Lite: 15 requests/min and 500/day for each model, per project. Gemma 4: 30 requests/min and 14,400/day, but 16K input tokens/min, so about 2 readings a minute (AI Studio, 24 Dec 2026) | Native JSON schema output for Flash Lite; Gemma gets the schema in the prompt. Gemma uses the same keys and takes over when Flash Lite is busy or used up. Free tier may use content to improve Google products. |
| Groq | `GROQ_API_KEY(S)`, `GROQ_MODELS` | `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b` | 10 requests/min, 100/day, 8K tokens/min, 200K tokens/day for each model, per org (cut in December 2026) | Very fast; long resume + JD pairs skip it (token limit). |
| Cerebras | `CEREBRAS_API_KEY(S)`, `CEREBRAS_MODELS` | `qwen-3.8-27b`, `gpt-oss-120b` | Free trial; per-model limits per org | Large context. |
| Mistral | `MISTRAL_API_KEY(S)`, `MISTRAL_MODELS` | `mistral-small-latest` | ~1 request/s, large monthly token budget | Free "Experiment" plan may use requests for training. |
| OpenRouter | `OPENROUTER_API_KEY(S)`, `OPENROUTER_MODELS` | none (you name them) | 20 requests/min, 50/day for free models | Only model ids ending in `:free` are accepted, so it can never bill. Some free models' hosts log prompts. |

Any other OpenAI-compatible endpoint (a different free API, or Ollama on your own machine):

```
AI_PROVIDER_OLLAMA_BASE_URL=http://localhost:11434/v1
AI_PROVIDER_OLLAMA_MODEL=qwen3:8b
```

The name (`OLLAMA` here) becomes the provider id. `https://` is required except for localhost,
and only localhost may run without a key. `_API_KEY(S)`, `_MODELS`, `_RPM`, `_RPD` and
`_MAX_TOKENS` work the same as for built-in providers.

## Every setting

Keys, for any provider prefix `<P>` (`GEMINI`, `GROQ`, `CEREBRAS`, `MISTRAL`, `OPENROUTER`,
`AI_PROVIDER_<NAME>`):

- `<P>_API_KEY`: one key.
- `<P>_API_KEYS`: several keys, separated by commas, spaces or new lines.
- `<P>_API_KEY_1` ... `<P>_API_KEY_20`: numbered keys (easier to manage in Vercel).
- `<P>_MODEL` / `<P>_MODELS`: model(s) to try in order. Unsafe names are ignored.
- `<P>_RPM` / `<P>_RPD`: per-key pacing under the provider's free limits (0 = no local cap).

Routing:

- `AI_PROVIDER_ORDER` (default `gemini,groq,cerebras,mistral,openrouter`)
- `AI_PROVIDERS_DISABLED` (comma list)
- `AI_MAX_ATTEMPTS` (6, 1 to 12), `AI_TOTAL_TIMEOUT_MS` (25000), `AI_ATTEMPT_TIMEOUT_MS` (20000)
- `AI_RETRY_DELAY_MS` (1500; `GEMINI_RETRY_DELAY_MS` also accepted)
- `AI_INSTANCE_CALLS_PER_MINUTE` (default: 80% of the summed per-minute limits, 12 to 120)

Shared state (optional, Upstash Redis free tier: 500K commands/month, no card):

- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or Vercel KV's `KV_REST_API_URL`,
  `KV_REST_API_TOKEN`). With these, every server shares key rests and daily counts, and the
  daily caps below apply. Without them, each server keeps its own.
- `AI_DAILY_LIMIT` (AI calls for the whole site per UTC day). Leave it unset, or set `auto`, and it follows the keys: 90% of
  what they can give (never under 400). A number here is used as it is, so an old number keeps the limit low after keys are added.
- `AI_SCANS_PER_PERSON` (5): AI scans one signed-in person gets a day, across ATS Resume Roaster and TalentLens together. The same
  resume and job counts once, and a scan no AI read is given back. Rewrites (scans + 5 a day) and "Improve with AI" (10 lines a day)
  have their own counts and never use up a scan. `AI_DAILY_LIMIT_PER_VISITOR` is no longer read.
- `AI_WRITER_ORDER`: which model writes the rewrites, as `provider:model` in order (default in `AI_PIPELINE.writers`).

What one key counts for: Gemini 3,000 readings a day (two Flash Lite models x 500, plus two Gemma models counted at 1,000 each, less than their 2,880 at two a minute because people do not scan evenly through the day), Groq 105 (three models x
35, from the 200K tokens a day), OpenRouter 45 per named model. Cerebras and Mistral publish no
daily request figure, so they add nothing unless `<P>_RPD` is set. Examples: 1 Gemini key = 2,700
calls for the site; 3 Gemini keys + 1 Groq key = 8,194. A Roaster scan uses two calls (reading and rewrites, sometimes a third for a second try), a TalentLens reading one.

The server cannot tell when two keys share a project, so keys of one project are counted twice.
Nothing breaks: the provider refuses, the router moves on, and at the end the rules do the scan.
A scan that no AI service answered is not counted.

All of these are server-side only. Never prefix them with `VITE_`. The server reads only these
prefixes (`src/server/ai/env.ts`); other secrets are never passed to the AI code. Keys are never
logged or returned: logs and Redis use a 10-character SHA-256 fingerprint.

## Rewriting the weak lines for this job

Once the score is worked out, the browser asks the same endpoint for rewrites (`task: rewrite_lines`, `src/server/rewriteHandler.ts`).
One request holds up to ten weak lines, the job or project title above each, the job title and the skills the post asks for; never the
whole resume, and never a name or contact detail. AI returns the clearest way to say each line, a second one where a tool the job wants can lead, and one question where a line says too little.

`checkVersion` in `src/lib/ai/rewriteContract.ts` then checks every version word by word, on the server and again in the browser. A version is
dropped when it holds a tool, number, result, benefit, adjective or bigger role the person did not write, or loses a number or tool they did.
Two things are allowed but shown with a note to confirm: a plain action verb the line did not use ("built" for "worked on") and a tool from the
title above the line. Rewrites never change a score. If AI cannot answer, the lines are listed with a "Get rewrites" button; no rule-made line
takes their place. The rules come from a 45-resume trial (26 Dec 2026).

The writer thinks before it answers (`AI_PIPELINE.writeThinking`, Gemini only). A line whose every version was dropped gets one more try, with the
reasons, when the first answer came within `repairStartMs`; that is a third call for the scan and is not counted against anyone. The report waits up
to `reportHoldMs` (10 s) so that it opens with its rewrites; slower ones arrive on the open report.

To compare the writing models on your own computer: `npm run ai:trial -- <cases.json>`.

## Improving one line

"Improve with AI" on a rewrite card sends one resume line, the answer the person typed and the job title, nothing else, to
the same endpoint and under the same sign-in, with its own small daily limit (`src/server/improveLineHandler.ts`). The reply may only rearrange
those words: `addsNothing` in `src/lib/ai/improveLineContract.ts` drops any version that adds a tool, number or claim,
on the server and again in the browser. It never changes a score.

## Checking your keys

```
npm run ai:check            # lists providers, models and key fingerprints, no requests
npm run ai:check -- --ping  # one tiny real request per key (uses one free request each)
npm run ai:eval             # with npm run dev running: full eval over the synthetic pairs
```

## Code map

- `src/server/ai/providers.ts`: built-in providers, endpoints, default models and limits.
- `src/server/ai/config.ts`: environment → slots; free-only rules; redacted summary.
- `src/server/ai/slotState.ts`: per-key pacing, rests, rotation, shared Upstash state.
- `src/server/ai/callProvider.ts`: one call (Gemini API or OpenAI-compatible chat), failure types.
- `src/server/ai/router.ts`: the fallback loop and the final reason.
- `src/server/atsExtractHandler.ts`: validation, redaction, cache, daily caps, verification.
- `api/ats/extract.ts`: Vercel function; `vite.config.ts`: the same route in `npm run dev`.
