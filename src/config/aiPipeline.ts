// ============================================================
// AI evidence pipeline settings (the AI reading feeds the real V5 score).
// V5 weights, penalties and bands are untouched: the AI only supplies evidence, and every piece of it
// is re-checked against the original resume and JD text before the engine uses it.
// ============================================================

export const AI_PIPELINE = {
  /** Weight for a must-have the AI found in the JD that the rule parser missed (V5 role weights run 3 to 5). */
  addedMustWeight: 3,
  /** Weight for an AI-found nice-to-have the rule parser missed. */
  addedNiceWeight: 2,
  /** At most this many AI-found requirements are added to one JD, so the AI can never reshape a JD. */
  maxAddedRequirements: 6,
  /**
   * Soft skills the JD itself asks for (communication, documentation, ...): a separate bonus line on top
   * of the unchanged V5 pillars. Each soft must-have shown in your own lines adds softMustPoints, each
   * soft nice-to-have softNicePoints, capped at softMaxBonus. Never a deduction. At most
   * maxSoftRequirements per JD are read.
   */
  softMustPoints: 1,
  softNicePoints: 0.5,
  softMaxBonus: 2,
  maxSoftRequirements: 4,
  /**
   * AI evidence lock (owner decision, 16 Dec 2026: no AI guesses in the score). A line the AI quotes
   * counts only when the engine finds the skill named in it and the line is in the resume. Quotes
   * shorter than this cannot be located reliably and never count.
   */
  minQuoteChars: 12,
  minQuoteWords: 2,
  /** Client timeout for the AI call; after it the scan runs on rules alone. */
  requestTimeoutMs: 30_000,
  /** Successful AI readings kept per browser session, keyed by resume + JD. */
  cacheEntries: 20,
  /** Server: successful readings kept per server instance (same resume + JD answered without a new call). */
  serverCacheEntries: 200,
  /** Server: Gemini calls allowed per minute per instance, under the free tier's limit, so a burst of
   *  users gets a clear "busy, rules used" answer instead of a provider error for everyone. */
  serverCallsPerMinute: 12,
  /**
   * Daily AI readings, shared across all servers (Upstash Redis). They follow the free keys that are set
   * (src/server/ai/config.ts), so adding a key raises them without a code change. The site may use
   * siteShare of what the keys can give; one person may use personShare of that, between the two bounds.
   * AI_DAILY_LIMIT and AI_DAILY_LIMIT_PER_VISITOR replace them with a fixed number.
   */
  dailyLimits: { siteShare: 0.9, siteMin: 400, personShare: 0.05, personMin: 40, personMax: 100 },
} as const;
