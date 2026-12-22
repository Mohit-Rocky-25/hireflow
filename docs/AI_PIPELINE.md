# AI reading pipeline (free tiers only)

HireFlow's optional AI reading (ATS Resume Roaster and TalentLens) runs on the server route
`POST /api/ats/extract`. It is built to run on free API keys only, to take any number of keys
across several providers, and to fall back to the rule engine whenever no key can answer. The
rule engine is always the score of record; the AI only adds evidence, and every quote it returns
is checked word for word against the resume and JD before it is used.

## Evidence lock

AI answers are treated as suggestions. Before an AI quote can raise a requirement's evidence level, V6
(`src/features/ats/v6/levels.ts`) checks that:

1. the quote appears verbatim within a single line of the resume;
2. the rule engine's own skill scan finds the requirement's skill (or an accepted alternative or child skill) in that quote;
3. the quote has at least `minQuoteChars` characters and `minQuoteWords` words (`src/config/aiPipeline.ts`).

A quote that fails any check is dropped and the requirement shows that an AI reading was not counted.
`tests/ats/v6/aiEvidenceLock.test.ts` feeds the engine fabricated and loosely worded AI answers to keep this true.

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
The browser waits 30 s and the Vercel function may run 30 s (`vercel.json`).

## Free providers and why

All five are free without a card (as of December 2026; check each provider's limits page, they
change). Keys from the **same** account or project share one quota, so adding a second key from
the same Google project adds nothing; extra capacity comes from separate projects/accounts and
from other providers.

| Provider | Variables | Default model(s) | Free limits (approx.) | Notes |
| --- | --- | --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY(S)`, `GEMINI_MODEL(S)` | `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite` | ~15 requests/min and ~500/day for each model, per project | Native JSON schema output. Free tier may use content to improve Google products. |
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
- `AI_DAILY_LIMIT` (whole site) and `AI_DAILY_LIMIT_PER_VISITOR` (one signed-in person), per UTC
  day. Leave them unset, or set `auto`, and they follow the keys (`AI_PIPELINE.dailyLimits`): the
  site gets 90% of what the keys can give (never under 400) and one person gets 5% of that (40 to
  100). A number here is used as it is, so an old number keeps the limits low after keys are added.

What one key counts for: Gemini 1,000 readings a day (two models x 500), Groq 105 (three models x
35, from the 200K tokens a day), OpenRouter 45 per named model. Cerebras and Mistral publish no
daily request figure, so they add nothing unless `<P>_RPD` is set. Examples: 1 Gemini key = 900
for the site and 45 a person; 3 Gemini keys + 1 Groq key = 2,794 and 100.

The server cannot tell when two keys share a project, so keys of one project are counted twice.
Nothing breaks: the provider refuses, the router moves on, and at the end the rules do the scan.
A scan that no AI service answered is not counted.

All of these are server-side only. Never prefix them with `VITE_`. The server reads only these
prefixes (`src/server/ai/env.ts`); other secrets are never passed to the AI code. Keys are never
logged or returned: logs and Redis use a 10-character SHA-256 fingerprint.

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
