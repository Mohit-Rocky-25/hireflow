// ============================================================
// HireFlow — AI pipeline configuration from server environment variables.
// Turns keys and models into "slots" (one provider + model + key each). Keys are never logged,
// returned or put in error text: a slot is known outside this file only by a short fingerprint.
// Full list of variables: docs/AI_PIPELINE.md and .env.example.
// ============================================================

import { createHash } from 'node:crypto';
import { AI_PIPELINE } from '../../config/aiPipeline.js';
import type { DailyLimits } from '../aiQuota.js';
import { BUILT_IN_PROVIDERS, DEFAULT_PROVIDER_ORDER, type AiProviderSpec } from './providers.js';

export type AiEnv = Record<string, string | number | null | undefined>;

export interface AiSlot {
  /** provider:model:fingerprint. Safe to log and to use as a Redis key part. */
  id: string;
  provider: AiProviderSpec;
  model: string;
  /** The secret. Only callProvider.ts reads it, to send it to its own provider. */
  key: string;
  /** First 10 hex chars of SHA-256(key); empty for a keyless local endpoint. */
  keyFingerprint: string;
  rpm: number;
  rpd: number;
  /** What this slot adds to the daily limits, and the longest request it takes (model limits applied). */
  readingsPerDay: number;
  maxRequestTokens: number;
}

export interface AiPipelineConfig {
  slots: AiSlot[];
  /** Providers with at least one slot, in the order they are tried. */
  providers: string[];
  maxAttempts: number;
  totalBudgetMs: number;
  attemptTimeoutMs: number;
  retryDelayMs: number;
  instanceCallsPerMinute: number;
  /** AI calls a day for the whole site, sized from the keys that are set, and what one person may use. */
  daily: DailyLimits;
  /** Plain notes about ignored settings (never contain key text). */
  warnings: string[];
}

const MAX_NUMBERED_KEYS = 20;
const KEY_SHAPE = /^[A-Za-z0-9_\-.:+/=]{1,512}$/;
const MODEL_SHAPE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{1,99}$/;
const CUSTOM_BASE_URL = /^AI_PROVIDER_([A-Z0-9]{2,20})_BASE_URL$/;

function text(env: AiEnv, name: string): string {
  const v = env[name];
  return v === undefined || v === null ? '' : String(v).trim();
}

function list(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function int(env: AiEnv, name: string, fallback: number, min: number, max: number): number {
  const raw = text(env, name);
  if (raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

export function keyFingerprint(key: string): string {
  return key ? createHash('sha256').update(key).digest('hex').slice(0, 10) : '';
}

/** Every key for a provider: <P>_API_KEY, <P>_API_KEYS (comma, space or newline separated) and <P>_API_KEY_1.._20. */
function readKeys(env: AiEnv, prefix: string, warnings: string[]): string[] {
  const raw: string[] = [];
  raw.push(...list(text(env, `${prefix}_API_KEY`)));
  raw.push(...list(text(env, `${prefix}_API_KEYS`)));
  for (let i = 1; i <= MAX_NUMBERED_KEYS; i++) raw.push(...list(text(env, `${prefix}_API_KEY_${i}`)));
  const out: string[] = [];
  let bad = 0;
  for (const k of raw) {
    if (!KEY_SHAPE.test(k)) {
      bad += 1;
      continue;
    }
    if (!out.includes(k)) out.push(k);
  }
  if (bad > 0) warnings.push(`${prefix}: ignored ${bad} value(s) that do not look like an API key.`);
  return out;
}

function readModels(env: AiEnv, spec: AiProviderSpec, warnings: string[]): string[] {
  const asked = [...list(text(env, `${spec.envPrefix}_MODELS`)), ...list(text(env, `${spec.envPrefix}_MODEL`))];
  const ok: string[] = [];
  for (const m of asked) {
    if (!MODEL_SHAPE.test(m) || m.includes('..')) {
      warnings.push(`${spec.envPrefix}: ignored a model name with unsupported characters.`);
      continue;
    }
    if (spec.modelGuard && !spec.modelGuard.test(m)) {
      warnings.push(`${spec.envPrefix}: ignored model "${m}" because only free models are allowed for ${spec.label}.`);
      continue;
    }
    if (!ok.includes(m)) ok.push(m);
  }
  return ok.length > 0 ? ok : [...spec.defaultModels];
}

function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

/** Any other OpenAI-compatible endpoint: AI_PROVIDER_<NAME>_BASE_URL, _API_KEY(S), _MODEL(S), _RPM, _RPD, _MAX_TOKENS. */
function customProviders(env: AiEnv, warnings: string[]): AiProviderSpec[] {
  const out: AiProviderSpec[] = [];
  for (const name of Object.keys(env).sort()) {
    const m = name.match(CUSTOM_BASE_URL);
    if (!m) continue;
    const id = m[1].toLowerCase();
    if (BUILT_IN_PROVIDERS.some((p) => p.id === id)) {
      warnings.push(`AI_PROVIDER_${m[1]}: "${id}" is a built-in provider; use its own ${id.toUpperCase()}_ variables.`);
      continue;
    }
    let url: URL;
    try {
      url = new URL(text(env, name));
    } catch {
      warnings.push(`AI_PROVIDER_${m[1]}_BASE_URL is not a valid URL.`);
      continue;
    }
    const local = isLocalHost(url.hostname);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
      warnings.push(`AI_PROVIDER_${m[1]}_BASE_URL must use https (plain http is allowed only for localhost).`);
      continue;
    }
    if (url.username || url.password || url.search || url.hash) {
      warnings.push(`AI_PROVIDER_${m[1]}_BASE_URL must not contain credentials, a query or a fragment.`);
      continue;
    }
    const prefix = `AI_PROVIDER_${m[1]}`;
    out.push({
      id,
      label: m[1],
      envPrefix: prefix,
      kind: 'openai',
      baseUrl: url.toString().replace(/\/+$/, ''),
      defaultModels: [],
      defaultRpm: 0,
      defaultRpd: 0,
      readingsPerDay: 0,
      maxRequestTokens: int(env, `${prefix}_MAX_TOKENS`, 100_000, 2_000, 2_000_000),
      dailyResetTimeZone: 'UTC',
    });
  }
  return out;
}

const cache = new Map<string, AiPipelineConfig>();

function signature(env: AiEnv): string {
  const relevant = Object.keys(env)
    .filter((k) => /^(?:AI_|GEMINI_|GROQ_|CEREBRAS_|MISTRAL_|OPENROUTER_)/.test(k))
    .sort();
  return relevant.map((k) => `${k}=${text(env, k)}`).join('\n');
}

/** Builds (and memoises) the slot list for an environment. */
export function readAiPipelineConfig(env: AiEnv): AiPipelineConfig {
  const sig = signature(env);
  const hit = cache.get(sig);
  if (hit) return hit;

  const warnings: string[] = [];
  const specs = [...BUILT_IN_PROVIDERS, ...customProviders(env, warnings)];
  const disabled = new Set(list(text(env, 'AI_PROVIDERS_DISABLED').toLowerCase()));
  const asked = list(text(env, 'AI_PROVIDER_ORDER').toLowerCase());
  for (const id of asked) {
    if (!specs.some((s) => s.id === id)) warnings.push(`AI_PROVIDER_ORDER: unknown provider "${id}" ignored.`);
  }
  const order = [...asked, ...DEFAULT_PROVIDER_ORDER, ...specs.map((s) => s.id)].filter(
    (id, i, all) => all.indexOf(id) === i && specs.some((s) => s.id === id) && !disabled.has(id)
  );

  const slots: AiSlot[] = [];
  for (const id of order) {
    const spec = specs.find((s) => s.id === id)!;
    let keys = readKeys(env, spec.envPrefix, warnings);
    if (keys.length === 0 && spec.envPrefix.startsWith('AI_PROVIDER_') && isLocalHost(new URL(spec.baseUrl).hostname)) {
      keys = ['']; // a local endpoint such as Ollama needs no key
    }
    if (keys.length === 0) continue;
    const models = readModels(env, spec, warnings);
    if (models.length === 0) {
      warnings.push(`${spec.envPrefix}: keys are set but no model is named (set ${spec.envPrefix}_MODEL), so ${spec.label} is skipped.`);
      continue;
    }
    const rpm = int(env, `${spec.envPrefix}_RPM`, spec.defaultRpm, 0, 10_000);
    const rpd = int(env, `${spec.envPrefix}_RPD`, spec.defaultRpd, 0, 10_000_000);
    const ownRpd = text(env, `${spec.envPrefix}_RPD`) !== '' && rpd > 0;
    for (const model of models) {
      // A model with tighter free limits keeps them even when the provider-wide numbers are raised.
      const lim = spec.modelLimits?.find((m) => m.match.test(model));
      const slotRpm = lim ? (rpm > 0 ? Math.min(rpm, lim.rpm) : lim.rpm) : rpm;
      const slotRpd = lim ? (rpd > 0 ? Math.min(rpd, lim.rpd) : lim.rpd) : rpd;
      const readings = lim ? (ownRpd ? Math.min(rpd, lim.readingsPerDay) : lim.readingsPerDay) : ownRpd ? rpd : spec.readingsPerDay;
      const maxTokens = lim ? Math.min(spec.maxRequestTokens, lim.maxRequestTokens) : spec.maxRequestTokens;
      for (const key of keys) {
        const fp = keyFingerprint(key);
        slots.push({ id: `${spec.id}:${model}:${fp || 'local'}`, provider: spec, model, key, keyFingerprint: fp, rpm: slotRpm, rpd: slotRpd, readingsPerDay: readings, maxRequestTokens: maxTokens });
      }
    }
  }

  // What the free tiers can give in a day. A per-day limit the owner sets for a provider is trusted over the estimate.
  const { siteShare, siteMin, scans, spareRewrites, lines } = AI_PIPELINE.dailyLimits;
  const capacity = slots.reduce((n, s) => n + s.readingsPerDay, 0);
  const site = Math.max(siteMin, Math.floor(capacity * siteShare));
  const personScans = int(env, 'AI_SCANS_PER_PERSON', scans, 1, 1_000);
  if (text(env, 'AI_DAILY_LIMIT_PER_VISITOR') !== '') warnings.push('AI_DAILY_LIMIT_PER_VISITOR is no longer used. One person gets AI_SCANS_PER_PERSON scans a day (5 when unset).');

  const retryRaw = text(env, 'AI_RETRY_DELAY_MS') || text(env, 'GEMINI_RETRY_DELAY_MS');
  const config: AiPipelineConfig = {
    slots,
    providers: order.filter((id) => slots.some((s) => s.provider.id === id)),
    maxAttempts: int(env, 'AI_MAX_ATTEMPTS', 6, 1, 12),
    totalBudgetMs: int(env, 'AI_TOTAL_TIMEOUT_MS', 25_000, 3_000, 55_000),
    attemptTimeoutMs: int(env, 'AI_ATTEMPT_TIMEOUT_MS', 20_000, 2_000, 55_000),
    retryDelayMs: retryRaw === '' ? 1_500 : Math.min(10_000, Math.max(0, Number(retryRaw) || 0)),
    // Default: about 80% of the summed per-minute limits of every slot, kept between 12 and 120.
    instanceCallsPerMinute: int(
      env,
      'AI_INSTANCE_CALLS_PER_MINUTE',
      Math.min(120, Math.max(12, Math.floor(slots.reduce((n, s) => n + (s.rpm > 0 ? s.rpm : 30), 0) * 0.8))),
      1,
      600
    ),
    // A number here is the owner's own limit; unset or "auto" follows the keys.
    daily: { site: int(env, 'AI_DAILY_LIMIT', site, 1, 10_000_000), person: { scan: personScans, rewrite: personScans + spareRewrites, line: lines } },
    warnings,
  };
  if (cache.size > 20) cache.clear();
  cache.set(sig, config);
  return config;
}

/** The same keys in the order that suits writing: the named writers first, then every other model as set. */
export function writerConfig(config: AiPipelineConfig, env: AiEnv): AiPipelineConfig {
  const asked = list(text(env, 'AI_WRITER_ORDER').toLowerCase());
  const order: readonly string[] = asked.length > 0 ? asked : AI_PIPELINE.writers;
  const rank = (s: AiSlot) => {
    const i = order.indexOf(`${s.provider.id}:${s.model}`.toLowerCase());
    return i < 0 ? order.length : i;
  };
  const slots = config.slots
    .map((s) => (/^gemma-/.test(s.model) ? { ...s, rpm: AI_PIPELINE.gemmaWritesPerMinute } : s))
    .sort((a, b) => rank(a) - rank(b));
  return { ...config, slots, totalBudgetMs: AI_PIPELINE.writeBudgetMs, attemptTimeoutMs: AI_PIPELINE.writeAttemptMs };
}

/** A redacted summary for scripts and logs: no key text, only counts and fingerprints. */
export function describeAiPipelineConfig(config: AiPipelineConfig): string[] {
  if (config.slots.length === 0) return ['No AI keys are configured: every scan uses the rule engine alone.'];
  const lines: string[] = [];
  for (const id of config.providers) {
    const slots = config.slots.filter((s) => s.provider.id === id);
    const keys = new Set(slots.map((s) => s.keyFingerprint));
    const models = [...new Set(slots.map((s) => s.model))];
    lines.push(`${slots[0].provider.label}: ${keys.size} key(s) [${[...keys].map((k) => k || 'local').join(', ')}], model(s) ${models.join(', ')}`);
  }
  lines.push(`Daily limits: ${config.daily.site} AI calls for the site, ${config.daily.person.scan} scans for one person`);
  return [...lines, ...config.warnings];
}
