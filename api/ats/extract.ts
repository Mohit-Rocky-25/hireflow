// ============================================================
// Vercel serverless function: POST /api/ats/extract
// Thin transport wrapper around src/server/atsExtractHandler.ts.
// AI keys (GEMINI_API_KEY, GROQ_API_KEYS, ...) come from Vercel environment
// variables (server-side only; never a VITE_ variable). See docs/AI_PIPELINE.md.
// ============================================================

import { createHash } from 'node:crypto';
// Explicit .js extensions: the project is an ES module package, and Node's ESM loader on Vercel
// does not add extensions to relative imports.
import { handleAtsExtract, ATS_EXTRACT_MAX_BODY_BYTES } from '../../src/server/atsExtractHandler.js';
import { utcDay } from '../../src/server/aiQuota.js';
import { pickAiEnv } from '../../src/server/ai/env.js';
import { verifySupabaseUser } from '../../src/server/supabaseUser.js';

/** AI reading answers only for signed-in users in production (owner decision, 16 Dec 2026). */
export function signInRequired(env: Record<string, string | undefined>): boolean {
  if (env.AI_REQUIRE_SIGN_IN === '0') return false;
  if (env.AI_REQUIRE_SIGN_IN === '1') return true;
  return env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production';
}

/**
 * Salt for the anonymous per-visitor key. Production must set AI_VISITOR_SALT (a constant fallback
 * would make every visitor key guessable); outside production a fixed dev salt is fine.
 */
export function visitorSalt(env: Record<string, string | undefined>): string | null {
  if (env.AI_VISITOR_SALT) return env.AI_VISITOR_SALT;
  const production = env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production';
  return production ? null : 'hireflow-dev-only-salt';
}

const DANGEROUS_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function headerValue(headers: Record<string, string | string[] | undefined>, name: string): string {
  const value = headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function sameOrigin(headers: Record<string, string | string[] | undefined>): boolean {
  const origin = headerValue(headers, 'origin');
  if (!origin) return true; // same-origin fetches from some browsers omit Origin on POST; CORS is not enabled.
  const host = headerValue(headers, 'x-forwarded-host') || headerValue(headers, 'host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function send(res: any, status: number, body: unknown, extra: Record<string, string> = {}): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

export default async function handler(req: any, res: any): Promise<void> {
  if (req.method !== 'POST') {
    send(res, 405, { available: false, reason: 'bad_request', message: 'Only POST is supported.' }, { Allow: 'POST' });
    return;
  }
  if (!sameOrigin(req.headers || {})) {
    send(res, 403, { available: false, reason: 'bad_request', message: 'Origin is not allowed.' });
    return;
  }
  const mediaType = headerValue(req.headers || {}, 'content-type').split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    send(res, 415, { available: false, reason: 'bad_request', message: 'Content-Type must be application/json.' });
    return;
  }
  const declared = Number(headerValue(req.headers || {}, 'content-length'));
  if (Number.isFinite(declared) && declared > ATS_EXTRACT_MAX_BODY_BYTES) {
    send(res, 413, { available: false, reason: 'bad_request', message: 'Request payload exceeds maximum allowed size.' });
    return;
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body, (key, value) => (DANGEROUS_JSON_KEYS.has(key) ? undefined : value));
    } catch {
      send(res, 400, { available: false, reason: 'bad_request', message: 'Invalid JSON request body.' });
      return;
    }
  }

  try {
    // Anonymous visitor key for the per-visitor daily cap: a salted hash of IP + day, never the IP.
    const ip = headerValue(req.headers || {}, 'x-forwarded-for').split(',')[0].trim() || headerValue(req.headers || {}, 'x-real-ip');
    const salt = visitorSalt(process.env);
    if (salt === null) {
      console.error('[api/ats/extract] AI_VISITOR_SALT is not set; AI reading is off until it is.');
      send(res, 200, { available: false, reason: 'server_misconfigured', message: 'AI reading is not configured on this server yet. The rule engine still scores your resume.' });
      return;
    }
    let visitorKey = ip ? createHash('sha256').update(`${salt}|${utcDay()}|${ip}`).digest('hex').slice(0, 24) : null;
    if (signInRequired(process.env)) {
      const who = await verifySupabaseUser(headerValue(req.headers || {}, 'authorization'), process.env);
      if (!who.ok) {
        send(res, 200, {
          available: false,
          reason: who.reason,
          message:
            who.reason === 'sign_in_required'
              ? 'Sign in with Google to use AI reading. The rule engine still scores your resume.'
              : 'AI reading is not configured on this server yet. The rule engine still scores your resume.',
        });
        return;
      }
      // The daily cap follows the person, not the network they are on.
      visitorKey = createHash('sha256').update(`${salt}|${utcDay()}|user:${who.userId}`).digest('hex').slice(0, 24);
    }
    const result = await handleAtsExtract(body, { ...pickAiEnv(process.env), VISITOR_KEY: visitorKey });
    send(res, result.status, result.body);
  } catch {
    send(res, 200, { available: false, reason: 'upstream_error', message: 'AI extraction failed unexpectedly.' });
  }
}
