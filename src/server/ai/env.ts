// ============================================================
// HireFlow — which server environment variables the AI route may see.
// Used by the Vercel function and the Vite dev middleware, so both read the same settings.
// Anything else in process.env (other secrets) is never passed into the AI code.
// ============================================================

const ALLOWED = /^(?:GEMINI_|GROQ_|CEREBRAS_|MISTRAL_|OPENROUTER_|AI_|UPSTASH_REDIS_REST_|KV_REST_API_)[A-Z0-9_]*$/;

export function pickAiEnv(source: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === 'string' && v !== '' && ALLOWED.test(k)) out[k] = v;
  }
  return out;
}
