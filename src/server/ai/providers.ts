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
}

/** Gemini's default model when GEMINI_MODEL is unset or unsafe. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const BUILT_IN_PROVIDERS: readonly AiProviderSpec[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    envPrefix: 'GEMINI',
    kind: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
    defaultModels: [DEFAULT_GEMINI_MODEL],
    defaultRpm: 15,
    defaultRpd: 0,
    maxRequestTokens: 250_000,
    dailyResetTimeZone: 'America/Los_Angeles',
  },
  {
    id: 'groq',
    label: 'Groq',
    envPrefix: 'GROQ',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModels: ['openai/gpt-oss-120b'],
    defaultRpm: 30,
    defaultRpd: 1000,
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
