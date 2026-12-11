// ============================================================
// Vercel serverless function: POST /api/ats/extract
// Thin transport wrapper around src/server/atsExtractHandler.ts.
// GEMINI_API_KEY / GEMINI_MODEL come from Vercel environment
// variables (server-side only; never a VITE_ variable).
// ============================================================

import { createHash } from 'node:crypto';
import { handleAtsExtract, ATS_EXTRACT_MAX_BODY_BYTES } from '../../src/server/atsExtractHandler';
import { utcDay } from '../../src/server/aiQuota';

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
    const salt = process.env.AI_VISITOR_SALT || process.env.VERCEL_PROJECT_ID || 'hireflow';
    const visitorKey = ip ? createHash('sha256').update(`${salt}|${utcDay()}|${ip}`).digest('hex').slice(0, 24) : null;
    const result = await handleAtsExtract(body, {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
      UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
      KV_REST_API_URL: process.env.KV_REST_API_URL,
      KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN,
      AI_DAILY_LIMIT: process.env.AI_DAILY_LIMIT,
      AI_DAILY_LIMIT_PER_VISITOR: process.env.AI_DAILY_LIMIT_PER_VISITOR,
      VISITOR_KEY: visitorKey,
    });
    send(res, result.status, result.body);
  } catch {
    send(res, 200, { available: false, reason: 'upstream_error', message: 'AI extraction failed unexpectedly.' });
  }
}
