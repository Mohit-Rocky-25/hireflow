// ============================================================
// HireFlow — free AI providers the evidence pipeline can use.
// Every provider here has a free tier that needs no card. Keys and models come from
// server environment variables only (see docs/AI_PIPELINE.md); nothing here is a secret.
//
// Free-tier limits apply per Google Cloud project (Gemini) or per organization/account
// (Groq, Cerebras, Mistral, OpenRouter), not per key. Two keys from the same project or
// account share one limit, so extra capacity needs keys from separate projects or providers.
// The per-key numbers below only pace calls locally; the provider's own 429 is the final word.
// ============================================================

export type AiProviderKind = 'gemini' | 'openai';

export interface AiProviderSpec {
  /** Lower-case id used in AI_PROVIDER_ORDER and in responses ("gemini", "groq", ...). */
  id: string;
  /** Plain name for messages. */
  label: string;
  /** Env var prefix: GEMINI -> GEMINI_API_KEY, GEMINI_API_KEYS, GEMINI_MODEL, GEMINI_MODELS, GEMINI_RPM ... */
  envPrefix: string;
  kind: AiProviderKind;
  /** OpenAI-compatible base URL (without /chat/completions). Unused for Gemini. */
  baseUrl: string;
  /** Models tried in order when <PREFIX>_MODEL(S) is not set. Empty means the provider needs a model set. */
  defaultModels: string[];
  /** Local pacing per key and model. 0 means "no local cap; rely on the provider's 429". */
  defaultRpm: number;
  defaultRpd: number;
  /**
   * Resume readings one key can give per model per day on the free tier (0 = unknown, so not counted).
   * Only sizes HireFlow's own daily limits (config.ts); the provider's 429 still decides.
   */
  readingsPerDay: number;
  /**
   * Rough upper bound of tokens (prompt + answer) one request may use on this provider's free tier.
   * Requests estimated above it are not sent there (Groq's free tier allows about 8K tokens a minute).
   */
  maxRequestTokens: number;
  /** Daily quotas reset at this time zone's midnight. */
  dailyResetTimeZone: string;
  /** Only models matching this are ever called, so a typo can never select a paid model. */
  modelGuard?: RegExp;
  /** Extra headers some providers ask apps to send (never secrets). */
  extraHeaders?: Record<string, string>;
  /** Models whose free limits differ from the provider's defaults (the first match applies). */
  modelLimits?: readonly ModelLimits[];
}

export interface ModelLimits {
  match: RegExp;
  rpm: number;
  rpd: number;
  readingsPerDay: number;
  maxRequestTokens: number;
}

/**
 * Gemma 4 on the Gemini API (free tier, read in AI Studio on 24 Dec 2026): 30 requests a minute and 14,400 a
 * day per project, but only 16,000 input tokens a minute. One resume + job post reading is about 5,500 tokens,
 * so a key gets about two readings a minute from each Gemma model. They come after the Flash Lite models and
 * take over when those are busy or used up for the day. Counted as 1,000 readings a day each, not the
 * 2,880 that two a minute would allow, because people do not scan evenly through the day.
 */
export const GEMMA_MODELS = ['gemma-4-31b-it', 'gemma-4-26b-a4b-it'] as const;
const GEMMA_LIMITS: ModelLimits = { match: /^gemma-/, rpm: 2, rpd: 14_400, readingsPerDay: 1_000, maxRequestTokens: 15_000 };

/** Gemini's default model when GEMINI_MODEL is unset or unsafe. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const BUILT_IN_PROVIDERS: readonly AiProviderSpec[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    envPrefix: 'GEMINI',
    kind: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
    // Each model has its own free quota, so the second one doubles what a key can do.
    defaultModels: [DEFAULT_GEMINI_MODEL, 'gemini-3.1-flash-lite', ...GEMMA_MODELS],
    defaultRpm: 15,
    defaultRpd: 0,
    readingsPerDay: 500,
    maxRequestTokens: 250_000,
    dailyResetTimeZone: 'America/Los_Angeles',
    modelLimits: [GEMMA_LIMITS],
  },
  {
    id: 'groq',
    label: 'Groq',
    envPrefix: 'GROQ',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModels: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
    // Groq cut its free plan in December 2026: 10 requests a minute, 100 a day, 200K tokens a day per model.
    defaultRpm: 10,
    defaultRpd: 100,
    // 200K tokens at roughly 5,500 tokens a reading.
    readingsPerDay: 35,
    maxRequestTokens: 8_000,
    dailyResetTimeZone: 'UTC',
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    envPrefix: 'CEREBRAS',
    kind: 'openai',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModels: ['qwen-3.8-27b', 'gpt-oss-120b'],
    defaultRpm: 30,
    defaultRpd: 0,
    readingsPerDay: 0,
    maxRequestTokens: 60_000,
    dailyResetTimeZone: 'UTC',
  },
  {
    id: 'mistral',
    label: 'Mistral',
    envPrefix: 'MISTRAL',
    kind: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModels: ['mistral-small-latest'],
    defaultRpm: 50,
    defaultRpd: 0,
    readingsPerDay: 0,
    maxRequestTokens: 100_000,
    dailyResetTimeZone: 'UTC',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    envPrefix: 'OPENROUTER',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    // No default: free model names change often, so the owner names one (it must end in ":free").
    defaultModels: [],
    defaultRpm: 18,
    defaultRpd: 45,
    readingsPerDay: 45,
    maxRequestTokens: 60_000,
    dailyResetTimeZone: 'UTC',
    modelGuard: /:free$/,
    extraHeaders: { 'X-Title': 'HireFlow' },
  },
];

/** Default order: the providers with the most generous free quota first. */
export const DEFAULT_PROVIDER_ORDER = ['gemini', 'groq', 'cerebras', 'mistral', 'openrouter'];

export function builtInProvider(id: string): AiProviderSpec | undefined {
  return BUILT_IN_PROVIDERS.find((p) => p.id === id);
}
